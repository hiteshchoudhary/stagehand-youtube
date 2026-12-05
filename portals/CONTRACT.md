# Portal contract

Each folder in `portals/` is one fictional client's vendor portal. A freelancer
(Rohan Verma) logs in to download the invoice for **November 2026**. In the
video, a Browser Agent does this, so the portals must behave like real websites
and look like real, distinct products.

## Hard rules (all portals)

1. **Static and self-contained.** Plain HTML + CSS + vanilla JS. No build step,
   no frameworks, no npm. Every path is relative (`assets/app.css`, `files/x.pdf`)
   so the folder works from any static root (Vercel deploys the folder as is).
   Google Fonts via `<link>` is fine. No other external requests.
2. **Data comes from `assets/data.js`** (generated, do not edit). It defines
   `window.PORTAL` = `{ id, company, descriptor, freelancer, targetPeriod, login, invoices[] }`
   and `window.PORTAL_HASH(str)`. Each invoice:
   `{ number, period, issueDate, dueDate, lineItems[{description, amount}], subtotal, tax, total, status, file }`.
   Amounts are INR integers; format with `toLocaleString("en-IN")` and a ₹ sign.
   Render invoice lists from this data; never hard-code invoice values.
3. **Login is a dummy client-side check** against `PORTAL.login`. Show a clear
   inline error on wrong credentials. On success set a cookie
   `<id>_session=1; path=/; max-age=2592000` (30 days) and go to the app page.
   Every app page checks that cookie on load and redirects to `index.html` if
   missing. Provide a working "Sign out" that clears it.
   Never print credentials or hints on the page.
4. **Download links** are real anchors: `<a href="{invoice.file}" download>`
   with an `aria-label` like `Download invoice LL-2026-011 (November 2026)`.
5. **Accessible markup** (this is also what the agent reads): every input has a
   `<label>`, buttons are `<button>`, nav is `<nav>`, tables are `<table>` with
   `<th>`. Meaningful page `<title>`s.
6. **Desktop-first at 1280×800** (that is the agent's browser size and what is
   recorded). Must not break at 1024 wide. Mobile is nice-to-have.
7. `index.html` is the login page.

## Design bar: no "AI slop"

These sites appear on screen in a YouTube video, so each must look like a real
company's product with its own identity, not a template.

- **Each portal has its own visual language**: type pairing, palette, density,
  layout. They must not look like siblings.
- **Avoid:** purple/blue gradients, glassmorphism, emoji as icons, giant
  rounded cards floating on gradients, "Welcome back 👋", generic hero
  illustrations, drop shadows on everything, lorem ipsum, centred everything.
- **Do:** a believable logo mark (simple inline SVG or typographic wordmark),
  real-feeling navigation with a few non-functional sections (they can be
  simple placeholder pages or disabled links), sensible empty states, consistent
  spacing scale, tabular numerals for money, clear status badges,
  a footer with a fictional address/legal line, focus states.
- Small inline SVG icons are fine (hand-drawn simple paths). No icon CDNs.

## Per-portal twist

| id | Company | Login | Where the invoice is |
|---|---|---|---|
| `lumen-leaf` | Lumen & Leaf, brand & editorial design studio | email + password | App home has a "Billing" nav item → list → Download. The straightforward baseline. |
| `northgrid` | Northgrid, energy-grid analytics platform | **two-step**: email → Continue → password | Buried: no billing in main nav. Avatar menu → Account settings → Documents → "Finance" tab (other tabs: Contracts, Tax forms). |
| `haulwise` | Haulwise Logistics, freight & fleet operations | Vendor ID + 6-digit PIN | A dense vendor table sorted **oldest first**, **5 rows per page** with Prev/Next + page numbers, so November is on page 3. |
| `kitebird` | Kitebird Media, podcast & video network | username + password, then a **6-digit OTP** screen | After OTP, Payments → Invoices. OTP is verified with `PORTAL_HASH(code) === PORTAL.login.otpHash`. Copy says "Enter the 6-digit code sent to your phone". After a correct OTP also set `kitebird_trusted=1; max-age=2592000` and skip the OTP step on later logins when that cookie exists. The OTP page URL must be `verify.html`. |
| `tamarind` | Tamarind & Co., regional restaurant group | email + password | A **cookie consent banner** on every page until dismissed (stored in a cookie). Invoices page lists rows where Download is hidden behind a **"⋯" row actions menu** (a `<button aria-label="More actions for …">` that opens a small menu with "View details", "Download PDF", "Report an issue"). |
