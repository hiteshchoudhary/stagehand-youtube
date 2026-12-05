// Browserbase SDK client plus a tiny store of one persistent context per portal.
// A context keeps cookies between sessions, so the second run skips the login.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import Browserbase from "@browserbasehq/sdk";

// Created on first use so the server (and demo mode) can start without a key.
let client: Browserbase | undefined;
export const bbClient = () => (client ??= new Browserbase({ apiKey: process.env.BROWSERBASE_API_KEY }));

const STORE = join(process.cwd(), "data", "contexts.json");

// Agents run in parallel, so every read and write goes through one queue.
let queue: Promise<unknown> = Promise.resolve();
const serial = <T>(fn: () => Promise<T>): Promise<T> => {
  const next = queue.then(fn, fn);
  queue = next.catch(() => {});
  return next;
};

async function readStore(): Promise<Record<string, string>> {
  try {
    return JSON.parse(await readFile(STORE, "utf8"));
  } catch {
    return {};
  }
}

async function writeStore(store: Record<string, string>) {
  await mkdir(dirname(STORE), { recursive: true });
  await writeFile(STORE, JSON.stringify(store, null, 2) + "\n");
}

export function getContextId(portalId: string): Promise<{ contextId: string; isNew: boolean }> {
  return serial(async () => {
    const store = await readStore();
    if (store[portalId]) return { contextId: store[portalId], isNew: false };
    const projectId = process.env.BROWSERBASE_PROJECT_ID;
    const context = await bbClient().contexts.create(projectId ? { projectId } : ({} as { projectId: string }));
    store[portalId] = context.id;
    await writeStore(store);
    return { contextId: context.id, isNew: true };
  });
}

/** How many portals currently have a saved login (shown on the dashboard button). */
export function savedLoginCount(): Promise<number> {
  return serial(async () => Object.keys(await readStore()).length);
}

/** Forget saved logins: the next run creates fresh contexts. */
export function resetContexts() {
  return serial(() => writeStore({}));
}
