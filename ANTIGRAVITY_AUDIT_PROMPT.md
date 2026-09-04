# Antigravity Audit Prompt — Slatebase (full-site audit + fix pass)

Paste this into Antigravity. This is a different kind of task than the infra handoff in `ANTIGRAVITY_PROMPT.md`
(that one is still pending — DNS is mid-migration to Cloudflare, not done yet, don't start on it from this prompt).
This one is: audit the actual product — frontend, backend, pricing — for missing wiring, dead logic, and
inconsistencies, and fix what you find.

---

## Context: what's true right now

The repo is at `https://github.com/ZestSlash1/slatebase` (private, `master`), CI green (typecheck, lint, build,
test). Billing was just migrated from Stripe to Razorpay (Stripe account approval doesn't work reliably from
India) — `apps/provisioning-svc/src/index.ts` has `/api/webhooks/razorpay` (signature-verified) and
`/api/billing/create-order` (creates a real Razorpay order, converting the site's USD-denominated plan prices to
INR via a fixed `USD_TO_INR_RATE` env var — that conversion was a real bug until just now, it's fixed, but the
rate is static and needs periodic review, not a permanent solution).

## The central problem: the frontend and backend are not connected at all

Every page under `apps/web/src` was checked for `fetch(` calls — there are **zero**. The entire dashboard
(`apps/web/src/app/dashboard/**`) and the signup flow (`apps/web/src/app/dashboard/new`) render entirely from
hardcoded mock data and client-side animation. None of it calls `apps/provisioning-svc`. Concretely:

- `dashboard/new/page.tsx` has a polished animated "provisioning sequence" (pod constellation, cgroup gauges,
  streaming logs) but never calls `/api/billing/create-order`, never loads Razorpay's checkout script, and never
  calls `/api/tenants/provision`. A user completing this flow today provisions nothing and pays nothing — the
  animation just plays and stops.
- `dashboard/[slug]/*` pages (auth, database, functions, logs, settings, storage) all render fixed mock arrays
  instead of fetching the tenant's real state from `/api/tenants/:slug/status`, `/metrics`, `/logs`.
- There is no `NEXT_PUBLIC_*` env var anywhere for the provisioning-svc base URL — the frontend has no
  configured way to reach the backend even if someone added a fetch call.

**This is the priority fix.** Specifically:

1. Add a `NEXT_PUBLIC_PROVISIONING_API_URL` env var to `apps/web` (default `http://localhost:4050` for dev,
   `https://api.slatebase.dev` in production), and use it everywhere the dashboard needs to talk to the backend.
2. Wire `dashboard/new` for real: call `POST /api/billing/create-order` with the selected plan/tenant details,
   load Razorpay's checkout script (`https://checkout.razorpay.com/v1/checkout.js`), open the Razorpay Checkout
   modal with the returned `orderId`/`keyId`/`amount`, and only start the "provisioning" animation after Razorpay
   confirms payment success client-side (the actual tenant creation still happens server-side, driven by the
   `order.paid` webhook — the frontend's job is just to collect payment and then poll
   `/api/tenants/:slug/status` until the backend confirms the tenant exists, before declaring success).
3. Wire the tenant dashboard pages to fetch real data from the corresponding provisioning-svc endpoints, with
   actual loading and error states (currently there are none anywhere — every page assumes the data is always
   present, because it's hardcoded).
4. For the Starter (free, $0) plan, there's no payment step needed — `create-order` already rejects $0 plans, so
   that path should call `/api/tenants/provision` directly instead of going through Razorpay at all. Make sure
   the frontend branches on this correctly rather than trying to open a ₹0 Razorpay order.

## Pricing consistency — audit every place a price appears

Check these are all showing the same numbers and the same story, end to end:
- `packages/db/src/schema.ts` `PLAN_TIERS` (source of truth, USD)
- `apps/web/src/components/PricingCalculator.tsx` (marketing site pricing display)
- `apps/web/src/app/page.tsx` pricing section copy
- The actual amount Razorpay charges (`priceMonthly * USD_TO_INR_RATE`, in `apps/provisioning-svc/src/index.ts`)
- Any pricing mentioned in `apps/web/src/app/dashboard/[slug]/settings/page.tsx` (billing tab) or elsewhere in
  the dashboard

If you find any hardcoded price that isn't reading from `PLAN_TIERS`, fix it to read from there instead — a
duplicated number is a future bug. If the INR amount isn't shown anywhere on the actual Razorpay checkout step
(customers should see the ₹ they're about to be charged, not just the $ price), fix that too — surprise currency
conversion at checkout is a bad, and probably illegal-in-some-jurisdictions, pattern.

## General audit — go through every page

- Every dashboard page has unused-import lint warnings (run `npm run lint` from repo root — currently ~40
  warnings, 0 errors). Most are dead imports left over from earlier iterations; some might indicate a
  half-built feature (e.g. an unused `search`/`setSearch` state in `storage/page.tsx`, an unused
  `isDomainSaved` in `settings/page.tsx`) — figure out which are genuinely dead code to delete vs. which are a
  feature that got wired halfway and should be finished.
- Check every button/link actually goes somewhere real. `Navbar.tsx`, the marketing page CTAs, and the dashboard
  sidebar are the places to check first.
- Check `docker-driver.ts` and the tenant provisioning flow end to end against what the dashboard now expects
  once you've wired real fetches — resource limits, endpoint URLs, container status shapes.

## Report back

Same format as before: what's fixed vs. still open, any product decisions you made that need a human sign-off
(especially anything about how payment failure/retry should behave, and whether the fixed USD_TO_INR_RATE should
become a live rate lookup), and a punch list of anything you found but didn't fix because it needed a decision
rather than a bug fix.
