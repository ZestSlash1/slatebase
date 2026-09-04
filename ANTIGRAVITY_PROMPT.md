# Antigravity Build Prompt — Slatebase (v3: code is pushed, your turn is physical infra + deploy)

Paste this into Antigravity. It picks up after the previous session's brand-asset/control-plane work and after a
separate Claude Code session did a repo + CI + Docker readiness pass. Your job now is everything that requires
hands on the actual server: pulling the code down, filling in real secrets, bringing the stack up, and verifying
the hardware/DR checklist that can't be confirmed from a repo diff.

---

## Context: what changed since your last session

**The repo is now on GitHub:** `https://github.com/ZestSlash1/slatebase` (private, `master` branch). It was not a
git repo before — it is now, with a GitHub Actions CI workflow (`.github/workflows/ci.yml`) that runs
typecheck → lint → build on every push, currently green.

**Marketing copy was rewritten** on `apps/web/src/app/page.tsx` per `marketing-copy-v1.md` — honest tone, no
uptime/customer-count claims we can't back up yet, and the direct Supabase/Firebase comparison table was removed
(premature for beta, per that doc's own guidance). A `/status` route was added
(`apps/web/src/app/status/page.tsx`) with the beta/no-formal-SLA notice, and a placeholder "Live metrics" section
that explicitly does not fabricate uptime numbers — that's your section to fill in once real monitoring exists
(see §3 below).

**Docker/CI readiness landed:**
- `apps/web/Dockerfile` (Next.js `standalone` output, verified it traces the npm-workspace deps correctly)
- `apps/provisioning-svc/Dockerfile` (needs the host Docker socket mounted at runtime — it orchestrates tenant
  containers via `dockerode`)
- `infra/docker-compose.control-plane.yml` — brings up both services on the existing `traefik-public` network
  with Traefik routing labels for `slatebase.dev` / `www.slatebase.dev` (web) and `api.slatebase.dev`
  (provisioning). No changes needed to `infra/cloudflare-tunnel/config.yml` — its existing `*.slatebase.dev`
  wildcard ingress already covers `api.slatebase.dev`, confirm this is still true rather than re-adding it.
- `apps/provisioning-svc/.env.example` — flags that `STRIPE_WEBHOOK_SECRET` is required and not yet wired up

**A real security gap was found and left for you, not silently patched:** `POST /api/webhooks/stripe` in
`apps/provisioning-svc/src/index.ts` currently provisions a live tenant container on any
`checkout.session.completed` payload with **no Stripe signature verification**. As written, anyone who finds that
URL can POST a forged event and get a free backend provisioned. This must be fixed before that endpoint is
reachable from the public internet — see §1.

---

## 1. Fix the Stripe webhook signature verification (do this before anything is exposed publicly)

- Add the `stripe` npm package to `apps/provisioning-svc`
- Fastify parses JSON bodies by default; you need the **raw** request body to verify a Stripe signature. Register
  a `content-type` parser for `application/json` on this route (or globally with `rawBody: true` via
  `@fastify/rawbody` — either is fine, pick whichever is less invasive) so you can call
  `stripe.webhooks.constructEvent(rawBody, signatureHeader, STRIPE_WEBHOOK_SECRET)` before trusting `event.type`
- Reject with 400 on a signature mismatch or missing `stripe-signature` header — do not fall through to
  provisioning
- Read `STRIPE_WEBHOOK_SECRET` from `process.env` (already referenced in `.env.example`) — get the real value from
  the Stripe Dashboard's webhook endpoint config once the endpoint is live at `https://api.slatebase.dev`

## 2. Pull the repo and deploy the control plane

- On the physical server: clone or pull `https://github.com/ZestSlash1/slatebase` (private repo — you'll need
  access; ask the human operator for a deploy key or PAT if the host isn't already authenticated as ZestSlash1)
- Reconcile with whatever is currently running on that host from the earlier session — diff before overwriting
  anything that isn't in git yet
- Populate real secrets on the host (not committed): `STRIPE_WEBHOOK_SECRET`, `CLOUDFLARE_TUNNEL_TOKEN`, MinIO/B2
  credentials per `infra/minio/.env.example` and `infra/backups/rclone.conf.example`
- Bring up the control plane:
  ```
  docker compose -f infra/docker-compose.control-plane.yml up -d --build
  ```
- Confirm `slatebase-web` and `slatebase-provisioning` are both healthy behind Traefik, and that TLS certs
  actually issue for `slatebase.dev`, `www.slatebase.dev`, and `api.slatebase.dev` (Let's Encrypt DNS challenge —
  check Traefik logs for ACME errors, don't just assume it worked)

## 3. Hardware/DR checklist — still pending from before, confirm with the human operator, don't guess

- UPS is physically connected to server + router
- `infra/backups/backup-to-b2.sh` has actually run via cron and produced a non-zero-byte archive in the B2 bucket
  — verify the object exists, don't just confirm the script and cron entry exist
- Uptime Kuma or BetterStack has an active monitor actually pinging `https://slatebase.dev/health` and
  `https://api.slatebase.dev/health`
- Once that monitor is live and has real data: replace the "Live metrics" placeholder text in
  `apps/web/src/app/status/page.tsx` with the real embed/numbers. Keep the honesty bar from
  `marketing-copy-v1.md` — no rounding up, no invented history predating when the monitor actually went live

## 4. Report back

Same format as before: what's now live vs. still pending from this list, any deviations and why, and anything
that needs a decision from the human operator rather than a guess — particularly repo access on the server and
where the real Stripe/B2/Cloudflare secrets are meant to live long-term (a secrets manager vs. a `.env` file on
the host).
