// Local orchestrator: runs one agent per portal in parallel and streams
// their state to the admin dashboard over Server-Sent Events.
import "dotenv/config";
import { existsSync } from "node:fs";
import { join } from "node:path";
import express from "express";
import { collectInvoice, type AgentUpdate } from "./agent.js";
import { resetContexts } from "./browserbase.js";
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
  agents: [] as AgentState[],
};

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

async function runAll() {
  controller = new AbortController();
  const { signal } = controller;
  state.agents = freshAgents();
  state.running = true;
  state.startedAt = Date.now();
  state.finishedAt = undefined;
  broadcast();

  await Promise.allSettled(
    portals.map((portal) => {
      const agent = state.agents.find((a) => a.id === portal.id)!;
      agent.startedAt = Date.now();
      const hooks = {
        signal,
        log: (m: string) => {
          agent.logs.push({ t: Date.now(), m });
          broadcast();
        },
        update: (patch: AgentUpdate) => {
          Object.assign(agent, patch);
          agent.humanHint = patch.status === "needs_human" ? portal.humanHint : undefined;
          if (patch.status && ["done", "failed", "stopped"].includes(patch.status)) agent.finishedAt = Date.now();
          broadcast();
        },
      };
      return (DEMO ? simulateAgent : collectInvoice)(portal as PortalTarget, hooks);
    }),
  );

  state.running = false;
  state.finishedAt = Date.now();
  broadcast();
}

// --- HTTP ----------------------------------------------------------------
const app = express();
app.use(express.json());

app.get("/api/events", (req, res) => {
  res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
  res.flushHeaders();
  res.write(`data: ${JSON.stringify(state)}\n\n`);
  clients.add(res);
  const ping = setInterval(() => res.write(": ping\n\n"), 20_000);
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
  res.json({ ok: true });
});

app.post("/api/stop", (_req, res) => {
  controller?.abort();
  res.json({ ok: true });
});

app.post("/api/reset-logins", async (_req, res) => {
  if (state.running) return res.status(409).json({ error: "Stop the run first" });
  await resetContexts();
  res.json({ ok: true });
});

app.use("/invoices", express.static(join(process.cwd(), "invoices")));

// In production the dashboard is served from the build; in dev Vite proxies here.
const webDist = join(process.cwd(), "dist", "web");
if (existsSync(webDist)) {
  app.use(express.static(webDist));
  app.get("/{*any}", (_req, res) => res.sendFile(join(webDist, "index.html")));
}

app.listen(PORT, () => {
  console.log(`Invoice agents server on http://localhost:${PORT} (${DEMO ? "demo mode" : "live mode"})`);
  if (state.missingConfig.length) console.log(`Missing config: ${state.missingConfig.join(", ")}`);
});
