// One Browser Agent: opens a portal in a Browserbase session, signs in,
// finds the invoice for TARGET_PERIOD, downloads it and reads its details.
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { browserbase, Stagehand } from "@browserbasehq/stagehand";
import { z } from "zod";
import { bbClient, getContextId } from "./browserbase.js";
import { TARGET_PERIOD, type PortalTarget } from "./portals.js";

export type AgentUpdate = {
  status?: "queued" | "starting" | "working" | "needs_human" | "done" | "failed" | "stopped";
  sessionId?: string;
  liveViewUrl?: string;
  replayUrl?: string;
  usedSavedLogin?: boolean;
  invoice?: { number: string; period: string; issueDate: string; amount: number; status: string };
  file?: string;
  error?: string;
};

export type AgentHooks = {
  log: (message: string) => void;
  update: (patch: AgentUpdate) => void;
  signal: AbortSignal;
};

const MAX_STEPS = 12;
const SESSION_TIMEOUT_S = 20 * 60;
const HUMAN_WAIT_MS = 10 * 60_000;
const OUTPUT_DIR = join(process.cwd(), "invoices", TARGET_PERIOD.toLowerCase().replace(/\s+/g, "-"));

// What the agent sees on every step. Stagehand fills this from the live page.
const PageState = z.object({
  pageKind: z
    .enum(["sign_in", "verification_code", "invoice_list", "other"])
    .describe("sign_in: a login form. verification_code: asks for a one-time code. invoice_list: a table or list of invoices."),
  emptyLoginFields: z
    .array(z.string())
    .describe("Labels of empty sign-in inputs visible right now, e.g. 'Email', 'Password', 'Vendor ID', 'PIN'. Empty if none."),
  cookieBannerVisible: z.boolean().describe("A cookie consent banner or panel is visible."),
  targetInvoiceVisible: z.boolean().describe(`A row or item for the ${TARGET_PERIOD} invoice is visible on screen.`),
  downloadUrl: z
    .url()
    .nullable()
    .describe(`URL of the visible link that downloads the ${TARGET_PERIOD} invoice PDF, or null if no such link is visible.`),
  nextStep: z
    .string()
    .describe(`One concrete click that gets closer to downloading the ${TARGET_PERIOD} invoice, e.g. "click Billing in the top navigation".`),
});

const InvoiceDetails = z.object({
  number: z.string().describe("Invoice number"),
  period: z.string().describe("Billing period, e.g. November 2026"),
  issueDate: z.string().describe("Issue or submitted date"),
  amount: z.number().describe("Total amount as a plain number, no currency symbol or commas"),
  status: z.string().describe("Payment status, e.g. Paid, Unpaid, Processing"),
});

export async function collectInvoice(portal: PortalTarget, { log, update, signal }: AgentHooks) {
  update({ status: "starting" });

  // 1. A cloud browser with a persistent context, so logins survive between runs.
  const { contextId, isNew } = await getContextId(portal.id);
  log(isNew ? "Starting a fresh browser" : "Starting a browser with the saved login");
  const browser = await browserbase.launch({
    apiKey: process.env.BROWSERBASE_API_KEY!,
    ...(process.env.BROWSERBASE_PROJECT_ID ? { projectId: process.env.BROWSERBASE_PROJECT_ID } : {}),
    browserSettings: {
      context: { id: contextId, persist: true },
      viewport: { width: 1280, height: 800 },
    },
    // The project default (often 5 min) is too short when a human has to type a code.
    // Sessions are released as soon as the agent finishes, so this is only a ceiling.
    api_timeout: SESSION_TIMEOUT_S,
  });
  const stop = () => browser.close().catch(() => {});
  signal.addEventListener("abort", stop, { once: true });

  try {
    const sessionId = browser.sessionId!;
    const live = await bbClient().sessions.debug(sessionId);
    update({
      sessionId,
      liveViewUrl: live.debuggerFullscreenUrl,
      replayUrl: `https://www.browserbase.com/sessions/${sessionId}`,
      status: "working",
    });

    const model = process.env.STAGEHAND_MODEL
      ? { modelName: process.env.STAGEHAND_MODEL as `anthropic/${string}`, apiKey: process.env.ANTHROPIC_API_KEY }
      : undefined; // no model set: Browserbase Model Gateway picks one
    const stagehand = await Stagehand.create({ browser, ...(model ? { model } : {}) });
    const page = (await browser.context.pages())[0] ?? (await browser.context.newPage());

    log(`Opening ${portal.company}`);
    await page.goto(portal.url);
    await page.waitForLoadState("domcontentloaded");

    let signedIn = false;
    let reportedLogin = false;
    let cookieHandled = false;
    let downloadUrl: string | null = null;
    const history: string[] = [];

    // 2. A small agent loop: look at the page, decide, act. Repeat.
    for (let step = 1; step <= MAX_STEPS && !downloadUrl; step++) {
      if (signal.aborted) throw new Error("Stopped");

      // Cheap check first, no model call: is a PDF link for this period already on screen?
      downloadUrl = await findPdfLink(page, TARGET_PERIOD);
      if (downloadUrl) break;

      const { data: state } = await stagehand.extract(
        [
          `You are helping a freelancer download their ${TARGET_PERIOD} invoice from this client portal. Describe the current page.`,
          history.length ? `Steps already taken, oldest first: ${history.map((h, i) => `${i + 1}. ${h}`).join(" ")}` : "",
          "For nextStep: never repeat the last step. If a menu, dropdown or popover is open, pick an item inside it instead of clicking the button that opened it.",
        ].join("\n"),
        PageState,
      );

      if (state.cookieBannerVisible && !cookieHandled) {
        log("Dismissing the cookie banner (rejecting non-essential cookies)");
        await stagehand.act("reject non-essential cookies in the cookie consent banner, or close the banner");
        cookieHandled = true;
        continue;
      }

      if (state.pageKind === "sign_in" && state.emptyLoginFields.length > 0) {
        await signIn(stagehand, portal, state.emptyLoginFields, log);
        signedIn = true;
        continue;
      }

      if (state.pageKind === "verification_code") {
        await waitForHuman(page, portal, log, update, signal);
        continue;
      }

      if (!signedIn && !reportedLogin) update({ usedSavedLogin: true });
      reportedLogin = true;

      if (state.targetInvoiceVisible && state.downloadUrl) {
        downloadUrl = new URL(state.downloadUrl, await page.url()).href;
        break;
      }

      log(capitalize(state.nextStep));
      history.push(state.nextStep);
      await stagehand.act(state.nextStep);
      await page.waitForTimeout(600);
    }

    if (!downloadUrl) throw new Error(`Could not find the ${TARGET_PERIOD} invoice after ${MAX_STEPS} steps`);

    // 3. Click Download like a person would, then save the exact bytes locally.
    log(`Downloading the ${TARGET_PERIOD} invoice`);
    await stagehand.act(`click the link that downloads the ${TARGET_PERIOD} invoice PDF`).catch(() => {});
    const base64 = await page.evaluate(async (url: string) => {
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error(`Download failed: ${res.status}`);
      const bytes = new Uint8Array(await res.arrayBuffer());
      let bin = "";
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return btoa(bin);
    }, downloadUrl);

    // 4. Read the invoice details straight off the page.
    const { data: invoice } = await stagehand.extract(
      `Extract the details of the ${TARGET_PERIOD} invoice shown on this page.`,
      InvoiceDetails,
    );

    await mkdir(OUTPUT_DIR, { recursive: true });
    const fileName = `${portal.id}_${invoice.number.replace(/[^A-Za-z0-9-]/g, "-")}.pdf`;
    await writeFile(join(OUTPUT_DIR, fileName), Buffer.from(base64, "base64"));
    const relative = `invoices/${OUTPUT_DIR.split("/").pop()}/${fileName}`;

    log(`Saved ${fileName}`);
    update({ status: "done", invoice, file: relative });
    await stagehand.close();
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    const message = /CDP connection closed/i.test(raw)
      ? "The browser session ended early (Browserbase session timeout or connection loss)"
      : raw;
    if (signal.aborted) {
      update({ status: "stopped" });
    } else {
      log(`Failed: ${message}`);
      update({ status: "failed", error: message });
    }
  } finally {
    signal.removeEventListener("abort", stop);
    await stop();
  }
}

// Credentials go in through Stagehand variables: the model sees %value%, never the secret.
async function signIn(stagehand: Stagehand, portal: PortalTarget, emptyFields: string[], log: (m: string) => void) {
  const visible = emptyFields.map((f) => f.toLowerCase());
  const toFill = portal.credentials.filter((c) => visible.some((v) => c.matchers.some((m) => v.includes(m))));
  for (const field of toFill) {
    log(`Typing the ${field.label}`);
    await stagehand.act(`type %value% into the ${field.label} input`, { variables: { value: field.value } });
  }
  log("Submitting the sign-in form");
  await stagehand.act("click the button that continues or signs in");
}

// Human-in-the-loop: the agent pauses and the person types the code in Live View.
async function waitForHuman(
  page: { url(): Promise<string>; waitForTimeout(ms: number): Promise<void> },
  portal: PortalTarget,
  log: (m: string) => void,
  update: (p: AgentUpdate) => void,
  signal: AbortSignal,
) {
  log("Verification code required. Waiting for you in Live View");
  update({ status: "needs_human" });
  const startUrl = await page.url();
  const deadline = Date.now() + HUMAN_WAIT_MS;
  while ((await page.url()) === startUrl) {
    if (signal.aborted) throw new Error("Stopped");
    if (Date.now() > deadline) throw new Error("Timed out waiting for the verification code");
    await page.waitForTimeout(1500);
  }
  log("Code accepted. Taking over again");
  update({ status: "working" });
}

// Finds a visible link to a PDF whose text, label or table row mentions the period.
// Works on any site that lists PDFs, and catches links inside menus the moment they open.
async function findPdfLink(page: { evaluate<R, A>(fn: (arg: A) => R, arg: A): Promise<R> }, period: string) {
  return page.evaluate((target: string) => {
    const want = target.toLowerCase();
    const links = Array.from(document.querySelectorAll<HTMLAnchorElement>("a[href]")).filter(
      (a) =>
        (a.hasAttribute("download") || /\.pdf($|[?#])/i.test(a.getAttribute("href") ?? "")) &&
        a.getClientRects().length > 0 &&
        getComputedStyle(a).visibility !== "hidden",
    );
    // Prefer the link's own label; fall back to the first cell of its row (usually the period).
    const own = links.find((a) => [a.textContent, a.getAttribute("aria-label"), a.title].join(" ").toLowerCase().includes(want));
    if (own) return own.href;
    const byRow = links.find((a) => {
      const row = a.closest("tr");
      const firstCells = row ? Array.from(row.cells).slice(0, 2).map((c) => c.textContent).join(" ") : "";
      return firstCells.toLowerCase().includes(want);
    });
    return byRow?.href ?? null;
  }, period);
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
