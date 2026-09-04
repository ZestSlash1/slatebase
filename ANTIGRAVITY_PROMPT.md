# Antigravity Build Prompt — Slatebase (continuation)

Paste this into Antigravity. It picks up exactly where your last session left off — infra is already scaffolded, this covers what's still missing: brand asset integration, and finishing the control-plane build per SPEC.md.

---

## Context: what's already done

The Cloudflare Tunnel + Traefik + MinIO infrastructure is live per the architecture below. Domain is **slatebase.dev** (confirm this is final — earlier planning docs referenced slatebase.io, standardize on .dev going forward unless told otherwise).

```
Cloudflare Anycast Edge (DNS: *.slatebase.dev + slatebase.dev, Edge TLS 1.3)
        │ Outbound Tunnel (CGNAT Traversal)
        ▼
Physical Server (Docker Host)
  cloudflared → Traefik v3 Reverse Proxy
        │
        ├── Tenant Pod A (Appwrite+DB)
        ├── Tenant Pod B (Appwrite+DB)
        │
        └── Local MinIO S3 (NVMe)
                │ Nightly AES-256 encrypted sync
                ▼
        Off-Site DR: Backblaze B2
```

**Already running:**
- Cloudflare Tunnel (`slatebase-prod`) routing `slatebase.dev` and `*.slatebase.dev` to Traefik
- Traefik v3 reverse proxy on `traefik-public` Docker network
- MinIO S3 for local object storage
- Next.js control plane dev server (port 3005, since 3000/3001 are occupied on this host)
- Fastify provisioning microservice (port 4050)
- rclone config staged for nightly Backblaze B2 backup sync

**Still needed from this session onward:**

## 1. Brand asset integration (do this first — it's small and unblocks UI work)

Five SVG files are provided alongside this prompt (in `design/brand/`):
- `Slatebase_Mark.svg` — indigo icon mark, standalone
- `Slatebase_White_Mark.svg` — white icon mark, for dark backgrounds
- `Slatebase_App_Icon.svg` — 1024×1024 rounded-square app icon, indigo bg + white mark baked in
- `Slatebase_Lockup.svg` — horizontal mark + wordmark lockup (primary logo)
- `Slatebase_Vector_Logo_Sheet.svg` — reference only, do not ship in production

Wire these in as follows:
- Copy all five into `apps/web/public/brand/`
- Generate favicon set (`favicon.ico`, `apple-touch-icon.png`, standard PNG sizes) from `Slatebase_App_Icon.svg` using `@resvg/resvg-js` or `sharp` at build time — don't hand-export these, script it so it regenerates if the source SVG changes
- Header component: use `Slatebase_Lockup.svg` at full width when the viewport allows, collapse to `Slatebase_Mark.svg` alone below the `sm` breakpoint (matches the responsiveness rules in SPEC.md §5)
- Dark-mode dashboard (default per SPEC.md §5): swap to `Slatebase_White_Mark.svg` — never render the indigo mark against the near-black canvas background, contrast fails
- Do not modify, recolor, skew, or add effects to any of these files — usage rules are documented in SPEC.md §5.5, follow them exactly

## 2. Continue control-plane build per SPEC.md

Reference the attached `SPEC.md` in full — sections most relevant to remaining work:
- **§2** — confirm current scaffold matches the stack exactly (Next.js 15 App Router, tRPC, Zustand, TanStack Query, Radix/shadcn, Framer Motion, GSAP)
- **§3** — the provisioning service on port 4050 should implement the signup → Stripe webhook → Docker Compose spin-up flow described here; confirm resource tiers (Starter/Builder/Pro/Scale) are enforced as container resource limits, not just billing metadata
- **§4** — build toward the v1 feature scope only; explicitly do not start on v1.1+ items (Messaging, edge geo-distribution, self-service restore, template marketplace)
- **§5** — this is the one to not shortcut: dark-mode-default, Geist typography, 8px grid, Framer Motion spring configs (`stiffness: 300, damping: 30`), GSAP ScrollTrigger on the marketing site only, skeleton-shimmer loading states, and the bespoke animated provisioning-progress sequence called out as a "worth disproportionate design investment" moment — build that one with real care, it's the first impression of the product working
- **§6** — do not add any auto-renewal/billing UI copy or ToS text yet; that's being drafted separately and will be handed to you once ready

## 3. Hardware/DR hardening — confirm these are actually done, not just scripted

- UPS is physically connected to server + router (can't verify this from code — confirm with the human operator)
- `infra/backups/backup-to-b2.sh` cron job is actually enabled and has run at least once successfully — verify a real backup exists in the B2 bucket, don't just confirm the script exists
- Uptime Kuma or BetterStack is actually pinging `slatebase.dev` and a public status page is live
- Publish the "Beta — no formal uptime SLA yet" notice on the status page per SPEC.md §Infrastructure — this needs real copy, flag if you need it drafted

## 4. Report back

When you've made progress, produce a short status note covering: what's now live vs. still pending from the list above, any deviations from SPEC.md and why, and any blockers that need a decision from the human operator (not something you should guess past).
