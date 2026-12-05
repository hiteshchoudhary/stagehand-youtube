# Invoice Run

Five Browser Agents log into five client portals at the same time, find the
November 2026 invoice on each, download the PDF, and report back to one admin
dashboard. Built with [Stagehand](https://stagehand.dev) and
[Browserbase](https://browserbase.com) for a YouTube demo.

```
portals/        5 fictional client portals (static HTML), each deployed to Vercel
  CONTRACT.md   the rules every portal follows
scripts/        portals.data.mjs (all fake data) · generate.mjs · serve-portals.mjs
app/server/     local orchestrator: agent.ts (the agent), index.ts (API + SSE)
app/web/        admin dashboard (React + Vite)
invoices/       downloaded PDFs land here (git-ignored)
```

## The five portals

| Portal | What makes it tricky |
|---|---|
| Lumen & Leaf | Nothing: Billing → Download. The baseline. |
| Northgrid | Two-step login; invoices buried under Account menu → Settings → Documents → Finance tab |
| Haulwise Logistics | Vendor ID + PIN; table sorted oldest first, 5 per page, November on page 3 |
| Kitebird Media | One-time code after login. The agent pauses and **you** type it in Live View (code `428913`, shown on the dashboard). Its trusted-device cookie means the next run skips the code. |
| Tamarind & Co. | Cookie banner (agent rejects non-essential cookies); Download hidden behind a "⋯" row menu |

## Run it

```bash
npm install
```

**Rehearse with no keys** (scripted run, real PDFs, no browsers):

```bash
npm run demo        # dashboard on http://localhost:5173
npm run portal      # optional: preview the portals on :5101–5105
```

**Real run:**

1. Deploy the portals (below) and copy `.env.example` to `.env`.
2. Fill in `BROWSERBASE_API_KEY`, `BROWSERBASE_PROJECT_ID` and the five `PORTAL_URL_*` values.
   The Browserbase key also covers the Stagehand Model Gateway, so no LLM key is needed.
   To pin a model instead, set `STAGEHAND_MODEL=anthropic/claude-opus-5-5` and `ANTHROPIC_API_KEY`.
3. `npm run dev` and open http://localhost:5173 → **Collect invoices**. (`npm run dev:watch` restarts the server on code changes; avoid it while recording, since a restart ends the current run.)

Five concurrent sessions need a plan with at least 5 concurrent browsers
(the brief's STARTERPACK Developer Plan has 25).

## Deploy the portals to Vercel

Each folder in `portals/` is its own Vercel project with no build step.

```bash
npm i -g vercel
vercel login
cd portals/lumen-leaf && vercel --prod   # repeat for each portal folder
```

Or, from the GitHub repo in the Vercel dashboard: **Add New → Project**, pick the
repo, set **Root Directory** to `portals/<id>`, Framework Preset **Other**, deploy.
Do this five times. Rename each project (e.g. `lumen-leaf-portal`) to get a clean
`*.vercel.app` URL, then paste the URLs into `.env`.

Changing invoice data: edit `scripts/portals.data.mjs`, run `npm run gen`, redeploy.

## How the agent works (`app/server/agent.ts`)

1. `browserbase.launch()` starts a cloud browser with a **persistent context**,
   so cookies survive between runs (second run: "Saved login" on the tiles).
2. `sessions.debug()` returns the **Live View** URL the dashboard embeds.
3. A small loop: `stagehand.extract()` describes the page (sign-in form? code
   prompt? is the November invoice visible?), then the agent either signs in,
   waits for a human, or runs `stagehand.act(nextStep)`.
4. Credentials are typed with `act("type %value% …", { variables })`, so the
   model never sees them.
5. On the code screen the agent pauses with status **Needs you** and resumes
   when the page moves on.
6. It clicks Download, saves the PDF bytes to `invoices/november-2026/`, and
   `extract()`s the invoice number, amount and status.

Use **Forget saved logins** on the dashboard to reset contexts before a take.

## Recording tips

- First take: Forget saved logins → Collect invoices. Kitebird asks for the code; click its tile and type it.
- Second take: run again to show saved logins (faster, no code prompt).
- Every session has a replay link in its detail view for B-roll.

All companies, people, credentials and amounts are fictional.
