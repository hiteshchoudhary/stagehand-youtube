// Browserbase SDK client plus a tiny store of one persistent context per portal.
// A context keeps cookies between sessions, so the second run skips the login.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import Browserbase from "@browserbasehq/sdk";

// Created on first use so the server (and demo mode) can start without a key.
let client: Browserbase | undefined;
export const bbClient = () => (client ??= new Browserbase({ apiKey: process.env.BROWSERBASE_API_KEY }));

const STORE = join(process.cwd(), "data", "contexts.json");

async function readStore(): Promise<Record<string, string>> {
  try {
    return JSON.parse(await readFile(STORE, "utf8"));
  } catch {
    return {};
  }
}

export async function getContextId(portalId: string): Promise<{ contextId: string; isNew: boolean }> {
  const store = await readStore();
  if (store[portalId]) return { contextId: store[portalId], isNew: false };
  const projectId = process.env.BROWSERBASE_PROJECT_ID;
  const context = await bbClient().contexts.create(projectId ? { projectId } : ({} as { projectId: string }));
  store[portalId] = context.id;
  await mkdir(dirname(STORE), { recursive: true });
  await writeFile(STORE, JSON.stringify(store, null, 2));
  return { contextId: context.id, isNew: true };
}

/** Forget saved logins: the next run creates fresh contexts. */
export async function resetContexts() {
  await mkdir(dirname(STORE), { recursive: true });
  await writeFile(STORE, "{}\n");
}
