// Local orchestrator: runs one agent per portal in parallel and streams
// their state to the admin dashboard over Server-Sent Events.
import "dotenv/config";
import { existsSync } from "node:fs";
import { join } from "node:path";
import express from "express";
import { collectInvoice, type AgentUpdate } from "./agent.js";
import { bbClient, resetContexts, savedLoginCount } from "./browserbase.js";
import { loadPortals, missingUrls, TARGET_PERIOD, type PortalTarget } from "./portals.js";
import { simulateAgent } from "./simulate.js";

const PORT = Number(process.env.AGENT_PORT ?? 8787);
const DEMO = process.env.DEMO === "1";

type AgentState = Omit<AgentUpdate, "status"> & {
  id: string;
  company: string;
  url: string;
  status: "idle" | NonNullable<AgentUpdate["status"]>;
  logs: { t: number; m: string }[];
  humanHint?: string;
  startedAt?: number;
  finishedAt?: number;
};

const portals = loadPortals();
const state = {
  mode: DEMO ? "demo" : "live",
  period: TARGET_PERIOD,
  running: false,
  startedAt: undefined as number | undefined,
  finishedAt: undefined as number | undefined,
  missingConfig: [] as string[],
  savedLogins: 0,
  agents: [] as AgentState[],
};

async function refreshSavedLogins() {
  state.savedLogins = await savedLoginCount();
  broadcast();
}

function freshAgents(): AgentState[] {
  return portals.map((p) => ({ id: p.id, company: p.company, url: p.url, status: "idle", logs: [] }));
}
state.agents = freshAgents();

function configProblems(): string[] {
  if (DEMO) return [];
  const missing = missingUrls(portals);
  if (!process.env.BROWSERBASE_API_KEY) missing.unshift("BROWSERBASE_API_KEY");
  return missing;
}
state.missingConfig = configProblems();

// --- SSE broadcast -------------------------------------------------------
const clients = new Set<express.Response>();
let pending: NodeJS.Timeout | undefined;
function broadcast() {
  if (pending) return;
  pending = setTimeout(() => {
    pending = undefined;
    const payload = `data: ${JSON.stringify(state)}\n\n`;
    for (const res of clients) res.write(payload);
  }, 80);
}

// --- Runs ----------------------------------------------------------------
let controller: AbortController | undefined;
let currentRun = 0;
// Hard ceiling per agent (includes up to 10 min waiting for a human), so a stuck
// browser can never leave the run "running" forever.
const AGENT_TIMEOUT_MS = 15 * 60_000;
const FINAL = ["done", "failed", "stopped"];

async function runAll() {
  const runId = ++currentRun;
  controller = new AbortController();
  const { signal } = controller;
  state.agents = freshAgents();
  state.running = true;
  state.startedAt = Date.now();
  state.finishedAt = undefined;
  broadcast();

  // Run as many agents at once as the Browserbase plan allows; the rest wait in line.
  const limit = await sessionLimit();
  const slots = { free: limit, waiting: [] as (() => void)[] };
  const acquire = () => (slots.free > 0 ? (slots.free--, Promise.resolve()) : new Promise<void>((r) => slots.waiting.push(r)));
  const release = () => (slots.waiting.length ? slots.waiting.shift()!() : slots.free++);

  await Promise.allSettled(
    portals.map(async (portal) => {
      const agent = state.agents.find((a) => a.id === portal.id)!;
      if (slots.free === 0) {
        agent.status = "queued";
        agent.logs.push({ t: Date.now(), m: `Queued: your plan runs ${limit} browsers at once` });
        broadcast();
      }
      await acquire();
      if (signal.aborted) {
        agent.status = "stopped";
        release();
        return;
      }
      agent.startedAt = Date.now();
      const hooks = {
        signal,
        log: (m: string) => {
          if (runId !== currentRun) return; // stopped run: ignore stragglers
          agent.logs.push({ t: Date.now(), m });
          broadcast();
        },
        update: (patch: AgentUpdate) => {
          if (runId !== currentRun) return;
          Object.assign(agent, patch);
          agent.humanHint = patch.status === "needs_human" ? portal.humanHint : undefined;
          if (patch.status && ["done", "failed", "stopped"].includes(patch.status)) agent.finishedAt = Date.now();
          broadcast();
        },
      };
      let timer: NodeJS.Timeout | undefined;
      const timedOut = new Promise<"timeout">((r) => (timer = setTimeout(() => r("timeout"), AGENT_TIMEOUT_MS)));
      try {
        const result = await Promise.race([(DEMO ? simulateAgent : collectInvoice)(portal as PortalTarget, hooks), timedOut]);
        if (result === "timeout" && !FINAL.includes(agent.status)) {
          hooks.update({ status: "failed", error: "Took too long and was stopped" });
        }
      } finally {
        clearTimeout(timer);
        release();
      }
    }),
  );

  await refreshSavedLogins();
  if (runId !== currentRun) return; // a newer run (or a Stop) already took over
  state.running = false;
  state.finishedAt = Date.now();
  broadcast();
}

/** Stop right away: the dashboard is free for the next take even if a browser is slow to close. */
function stopRun() {
  controller?.abort();
  currentRun++;
  for (const a of state.agents) {
    if (!FINAL.includes(a.status) && a.status !== "idle") {
      a.status = "stopped";
      a.finishedAt = Date.now();
    }
  }
  state.running = false;
  state.finishedAt = Date.now();
  broadcast();
}

async function sessionLimit(): Promise<number> {
  if (process.env.MAX_SESSIONS) return Number(process.env.MAX_SESSIONS);
  if (DEMO) return portals.length;
  try {
    const projects = (await bbClient().projects.list()) as unknown as { id: string; concurrency: number }[];
    const project = projects.find((p) => p.id === process.env.BROWSERBASE_PROJECT_ID) ?? projects[0];
    return Math.max(1, project?.concurrency ?? 3);
  } catch {
    return 3;
  }
}

// --- HTTP ----------------------------------------------------------------
const app = express();
app.use(express.json());

app.get("/api/events", (req, res) => {
  res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
  res.flushHeaders();
  res.write(`data: ${JSON.stringify(state)}\n\n`);
  clients.add(res);
  // Named ping so the dashboard can tell a quiet stream from a dead one.
  const ping = setInterval(() => res.write("event: ping\ndata: 1\n\n"), 5_000);
  req.on("close", () => {
    clearInterval(ping);
    clients.delete(res);
  });
});

app.post("/api/run", (_req, res) => {
  state.missingConfig = configProblems();
  if (state.running) return res.status(409).json({ error: "Already running" });
  if (state.missingConfig.length) return res.status(400).json({ error: "Missing config", missing: state.missingConfig });
  runAll().catch((e) => console.error(e));
  res.json({ ok: true, message: "Run started" });
});

app.post("/api/stop", (_req, res) => {
  stopRun();
  res.json({ ok: true, message: "Stopped all agents" });
});

// Clear the screen for the next take: activity, tiles and results. PDFs on disk stay.
app.post("/api/clear", (_req, res) => {
  if (state.running) return res.status(409).json({ error: "Stop the run first" });
  state.agents = freshAgents();
  state.startedAt = undefined;
  state.finishedAt = undefined;
  broadcast();
  res.json({ ok: true, message: "Cleared. PDFs on disk are untouched." });
});

app.post("/api/reset-logins", async (_req, res) => {
  if (state.running) return res.status(409).json({ error: "Stop the run first" });
  const cleared = await savedLoginCount();
  await resetContexts();
  await refreshSavedLogins();
  res.json({ ok: true, message: cleared ? `Forgot ${cleared} saved login${cleared === 1 ? "" : "s"}. Next run signs in fresh.` : "No saved logins to forget." });
});

app.use("/invoices", express.static(join(process.cwd(), "invoices")));

// In production the dashboard is served from the build; in dev Vite proxies here.
const webDist = join(process.cwd(), "dist", "web");
if (existsSync(webDist)) {
  app.use(express.static(webDist));
  app.get("/{*any}", (_req, res) => res.sendFile(join(webDist, "index.html")));
}

refreshSavedLogins().catch(() => {});
app.listen(PORT, () => {
  console.log(`Invoice agents server on http://localhost:${PORT} (${DEMO ? "demo mode" : "live mode"})`);
  if (state.missingConfig.length) console.log(`Missing config: ${state.missingConfig.join(", ")}`);
});
