// DEMO=1: a scripted run with no API keys, for building and rehearsing the dashboard.
// It copies the real PDFs from portals/<id>/files so the output folder looks real.
import { copyFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import type { AgentHooks } from "./agent.js";
// @ts-ignore: shared .mjs data file
import { PORTALS, TARGET_PERIOD } from "../../scripts/portals.data.mjs";
import type { PortalTarget } from "./portals.js";

const SCRIPTS: Record<string, string[]> = {
  "lumen-leaf": ["Typing the email address", "Typing the password", "Submitting the sign-in form", "Click Billing in the top navigation"],
  northgrid: [
    "Typing the email address",
    "Submitting the sign-in form",
    "Typing the password",
    "Submitting the sign-in form",
    "Open the account menu in the top right",
    "Click Account settings",
    "Click Documents in the settings menu",
    "Click the Finance tab",
  ],
  haulwise: ["Typing the Vendor ID", "Typing the PIN", "Submitting the sign-in form", "Click Vendor invoices in the sidebar", "Click Next to go to page 2", "Click Next to go to page 3"],
  kitebird: ["Typing the username", "Typing the password", "Submitting the sign-in form", "HUMAN", "Click Payments in the navigation", "Click the Invoices tab"],
  tamarind: ["Dismissing the cookie banner (rejecting non-essential cookies)", "Typing the email address", "Typing the password", "Submitting the sign-in form", "Click Invoices in the top navigation", "Open the more actions menu for the November 2026 invoice"],
};

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => (clearTimeout(t), reject(new Error("Stopped"))), { once: true });
  });

export async function simulateAgent(portal: PortalTarget, { log, update, signal }: AgentHooks) {
  try {
    update({ status: "starting" });
    log("Starting a fresh browser");
    await sleep(900 + Math.random() * 900, signal);
    update({ status: "working", sessionId: `demo-${portal.id}` });
    log(`Opening ${portal.company}`);
    for (const step of SCRIPTS[portal.id] ?? []) {
      await sleep(1100 + Math.random() * 1600, signal);
      if (step === "HUMAN") {
        log("Verification code required. Waiting for you in Live View");
        update({ status: "needs_human" });
        await sleep(6000, signal);
        log("Code accepted. Taking over again");
        update({ status: "working" });
        continue;
      }
      log(step);
    }
    await sleep(900, signal);
    log(`Downloading the ${TARGET_PERIOD} invoice`);
    const source = (PORTALS as any[]).find((p) => p.id === portal.id);
    const inv = source.invoices.find((i: any) => i.period === TARGET_PERIOD);
    const outDir = join(process.cwd(), "invoices", TARGET_PERIOD.toLowerCase().replace(/\s+/g, "-"));
    await mkdir(outDir, { recursive: true });
    const fileName = `${portal.id}_${inv.number.replace(/[^A-Za-z0-9-]/g, "-")}.pdf`;
    await copyFile(join(process.cwd(), "portals", portal.id, inv.file), join(outDir, fileName));
    await sleep(700, signal);
    log(`Saved ${fileName}`);
    update({
      status: "done",
      invoice: { number: inv.number, period: inv.period, issueDate: inv.issueDate, amount: inv.total, status: inv.status },
      file: `invoices/${outDir.split("/").pop()}/${fileName}`,
    });
  } catch {
    update({ status: "stopped" });
  }
}
