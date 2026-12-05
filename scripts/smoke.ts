// Quick check that Browserbase + Stagehand + Model Gateway work with your .env.
import "dotenv/config";
import { browserbase, Stagehand } from "@browserbasehq/stagehand";
import Browserbase from "@browserbasehq/sdk";
import { z } from "zod";

const t0 = Date.now();
const step = (m: string) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${m}`);

const bb = new Browserbase({ apiKey: process.env.BROWSERBASE_API_KEY });
step("Creating a context");
const ctx = await bb.contexts.create((process.env.BROWSERBASE_PROJECT_ID ? { projectId: process.env.BROWSERBASE_PROJECT_ID } : {}) as any);
step(`Context ok`);

step("Launching a Browserbase session");
const browser = await browserbase.launch({
  apiKey: process.env.BROWSERBASE_API_KEY!,
  browserSettings: { context: { id: ctx.id, persist: true }, viewport: { width: 1280, height: 800 } },
});
try {
  step(`Session ${browser.sessionId}`);
  const live = await bb.sessions.debug(browser.sessionId!);
  step(`Live View url ok: ${live.debuggerFullscreenUrl.slice(0, 40)}…`);
  const stagehand = await Stagehand.create({ browser });
  const page = (await browser.context.pages())[0] ?? (await browser.context.newPage());
  await page.goto("https://example.com");
  const { data } = await stagehand.extract(
    "Extract the main heading and the URL of the link on the page",
    z.object({ heading: z.string(), link: z.url().nullable() }),
  );
  step(`extract() → ${JSON.stringify(data)}`);
  await stagehand.close();
} finally {
  await browser.close();
  step("Closed");
}
