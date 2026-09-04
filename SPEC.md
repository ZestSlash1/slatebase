# Slatebase — Product & Technical Spec v1.0

> "A clean slate for your backend." A premium, self-hosted Backend-as-a-Service (BaaS) — auth, database, storage, realtime, and functions — wrapped in a faster, simpler, more polished experience than the incumbents. Built on Appwrite's open-source core, delivered as a fully branded, multi-tenant SaaS.

---

## 1. Positioning

| | |
|---|---|
| **Category** | Backend-as-a-Service / Firebase & Supabase alternative |
| **Wedge** | Same core capabilities as the category leaders, radically simpler onboarding, faster time-to-first-query, and pricing 30–50% below AWS-native competitors because infra runs on wholesale European compute (Hetzner/OVH) instead of hyperscaler list prices |
| **Target customer** | Indie developers, small dev agencies, early-stage startups who want Firebase-simplicity with SQL-adjacent power and no vendor lock-in dread |
| **Tagline candidates** | "Ship your backend before your coffee's cold." / "The backend that gets out of your way." |

**Domain note:** "Slatebase" returned no conflicting active product, company, or trademark in name search — recommend confirming exact availability directly with a registrar (Namecheap/Porkbun) and a trademark search (India: IP India; US: USPTO/TESS) before committing, since search absence isn't proof of registration status.

---

## 2. Core Tech Stack

### Backend platform (the product being resold)
- **Appwrite (self-hosted, latest stable)** — Auth, Database, Storage, Realtime, Functions, Messaging
- **Docker + Docker Compose** for single-tenant-per-project isolation; **Kubernetes (k3s)** once tenant count justifies orchestration overhead
- **Traefik** as edge reverse proxy — automatic TLS via Let's Encrypt, per-tenant subdomain routing (`{tenant}.slatebase.io`)
- **MariaDB** (Appwrite's internal metadata store) + **Appwrite's own DB abstraction** for tenant data

### Control plane (your product — the thing that makes this a business)
- **Framework:** Next.js 15 (App Router, React Server Components, Server Actions)
- **Language:** TypeScript end-to-end, strict mode
- **API layer:** tRPC for type-safe internal APIs between dashboard and control plane; REST/webhook layer for Appwrite orchestration calls
- **Provisioning service:** Node.js (Fastify) microservice that talks to the Docker Engine API / Kubernetes API to spin up, suspend, resize, and tear down tenant stacks
- **Queue/jobs:** BullMQ + Redis for provisioning jobs, backup jobs, usage-metering jobs
- **Billing:** Razorpay (subscriptions, one-time plan orders, webhook-driven provisioning)
- **Control-plane database:** PostgreSQL (Neon or self-hosted) — stores tenant metadata, billing state, usage metrics; deliberately separate from customer-facing Appwrite instances
- **Auth (for your dashboard, not tenant apps):** Appwrite itself, dogfooded — proves the product and saves a second auth system

### Frontend / Dashboard UI
- **UI primitives:** Radix UI (unstyled, accessible) + shadcn/ui as the component base
- **Styling:** Tailwind CSS v4 with a custom design token layer (see §5)
- **Animation/motion:** Framer Motion for component-level transitions and gestures; GSAP + ScrollTrigger for landing-page storytelling and complex choreographed sequences; Lenis for buttery smooth-scroll
- **Charts/telemetry:** Visx (low-level, fully custom) or Tremor for the metrics dashboard (query volume, storage usage, active connections)
- **Icons:** Phosphor Icons or Lucide (consistent stroke weight, matches shadcn conventions)
- **Fonts:** Geist (UI) + Geist Mono (code/API keys/logs) — modern, premium, excellent variable-font rendering
- **State:** Zustand for local UI state, TanStack Query for server state/caching
- **Code editor embed:** Monaco Editor (same engine as VS Code) for the Functions editor and SQL/query console

### Infrastructure — Self-Hosted (own hardware, residential connection)
- **Compute:** Own physical server(s)/PC running the Docker/K8s host layer. Single box = single point of failure for every tenant on it; plan redundancy as tenant count grows
- **Connectivity — Cloudflare Tunnel (required, not optional):** On a regular home connection you're almost certainly behind CGNAT or a dynamic IP with no reliable inbound path, so port-forwarding and even Dynamic DNS aren't dependable. Cloudflare Tunnel (`cloudflared`) opens an **outbound-only** connection from your server to Cloudflare's edge — works behind CGNAT, needs no forwarded ports, and never exposes your home IP publicly. Free tier is sufficient at this stage. Run `cloudflared` as a container alongside the tenant stack; route each tenant subdomain (`tenant1.slatebase.io`) through the tunnel by hostname; Cloudflare terminates TLS at the edge, so no manual Let's Encrypt management needed
- **DDoS/traffic protection:** Cloudflare's free-tier proxying gives baseline protection you'd otherwise have zero defense against on a home line
- **ISP terms:** Confirm in writing whether your ISP's ToS permits commercial/server traffic on a residential plan — Cloudflare Tunnel hides your IP but not your traffic pattern from ISP-side inspection. This is a real business risk, not just a technicality, since a throttled or terminated connection takes the whole platform down with no notice
- **Power/uptime:** A UPS is close to mandatory once you have paying customers — a single power cut otherwise takes down every tenant simultaneously
- **Uptime honesty:** Publish a status page and be explicit in your ToS that this is an early-stage/beta service without a formal uptime SLA until infra migrates off residential — sets correct customer expectations and limits your liability exposure
- **Physical security:** Server needs to be in a space with restricted physical access — matters for your DPA/compliance story too
- **Object storage:** Self-hosted **MinIO** (S3-compatible, open source) for tenant file storage — same API surface as cloud object storage, so a later migration to a hosted provider doesn't require rewriting anything
- **DNS:** Cloudflare DNS with wildcard `*.slatebase.io`, routed through the Tunnel
- **Monitoring:** Prometheus + Grafana (infra metrics) + Loki (log aggregation) + Uptime Kuma (public status page) — especially important here since you don't have a cloud provider's monitoring as a backstop
- **Backups:** Automated off-site backups are non-negotiable when the primary copy lives on hardware in your home — sync nightly to a cheap off-site target (Backblaze B2 or a second physical location) so a hardware failure or, say, a burglary isn't also a data-loss event
- **Error tracking:** Sentry (self-hosted or cloud free tier initially)
- **CI/CD:** GitHub Actions → build → push to private registry → deploy via Watchtower/ArgoCD
- **Growth path:** Treat this as the validated-launch stage, not the permanent home. Set a concrete migration trigger (e.g., "when paid tenant count crosses N, or first customer asks for an SLA") to move to a colo rack or hybrid cloud burst capacity — the multi-tenancy architecture doesn't change, only where the containers physically run

---

## 3. Multi-Tenancy Architecture

Chosen model: **container-per-tenant on shared compute pools**, graduating heavy customers to dedicated nodes.

```
                         ┌─────────────────────────┐
                         │   slatebase.io (Next.js) │
                         │   Marketing + Dashboard  │
                         └────────────┬─────────────┘
                                      │
                         ┌────────────▼─────────────┐
                         │      Control Plane API    │
                         │  (Fastify + tRPC + Redis) │
                         └──┬──────────────────────┬─┘
                            │                      │
                 ┌──────────▼─────────┐  ┌─────────▼──────────┐
                 │   Razorpay          │  │  Provisioning Svc   │
                 │  (subs + metering)  │  │ (Docker/K8s driver) │
                 └──────────────────────┘  └─────────┬──────────┘
                                                       │
                        ┌──────────────────────────────┼──────────────────────────────┐
                        │                              │                              │
              ┌─────────▼─────────┐         ┌──────────▼─────────┐        ┌──────────▼─────────┐
              │  Tenant Stack #1   │         │  Tenant Stack #2    │        │  Tenant Stack #N    │
              │  Appwrite instance │         │  Appwrite instance  │        │  Appwrite instance  │
              │  tenant1.slatebase │         │  tenant2.slatebase  │        │  tenantN.slatebase  │
              └────────────────────┘         └──────────────────────┘        └──────────────────────┘
                        │                              │                              │
                        └──────────────── Traefik (TLS + routing) ─────────────────────┘
```

**Provisioning flow (signup → live backend in under 90 seconds):**
1. Customer signs up on the marketing site → Razorpay order/checkout for plan selection
2. Webhook fires → Provisioning Service pulls tenant config → deploys isolated Appwrite Docker Compose stack (or K8s namespace) with resource limits matched to plan tier
3. Traefik dynamic config picks up new container labels → auto-issues TLS cert → subdomain live
4. Dashboard polls provisioning status via WebSocket → shows animated "your backend is spinning up" progress state → redirects to live project dashboard on completion

**Resource tiers (example):**
| Plan | vCPU | RAM | Storage | Concurrent connections | Price target |
|---|---|---|---|---|---|
| Starter | 0.5 shared | 512MB | 1GB | 50 | Free / $0 |
| Builder | 1 dedicated | 2GB | 10GB | 500 | ~$15/mo |
| Pro | 2 dedicated | 4GB | 50GB | 2,000 | ~$35/mo |
| Scale | Custom | Custom | Custom | Custom | Custom / dedicated node |

---

## 4. Feature Scope (v1)

**Included at launch:**
- Auth (email/password, magic link, OAuth: Google/GitHub/Apple)
- Database (document-style collections, permissions, indexes, relationships)
- Storage (file upload/serve, image transformations, access rules)
- Realtime subscriptions (websocket channel per collection)
- Serverless Functions (Node.js, Python, Deno runtimes to start)
- Dashboard: project overview, usage graphs, API key management, logs, team roles

**Deferred to v1.1+:**
- Messaging/push notifications
- Edge function geo-distribution
- Point-in-time backup restore self-service (v1 ships manual backup export only)
- Marketplace of pre-built templates/starters

---

## 5. Design System — "Premium, Enterprise-Grade, Kinetic"

Goal: feel like Linear × Vercel × a modern billing dashboard — not a generic admin template.

### Visual language
- **Palette:** Near-black canvas (`#0A0A0B`) for dashboard dark mode (default), warm off-white (`#FAFAF9`) for light mode; single confident accent color (deep indigo `#4F46E5` or a custom "slate teal" `#0EA5A0`) used sparingly for primary actions only
- **Typography scale:** Geist Sans, modular scale (1.25 ratio), tight letter-spacing on headings, generous line-height (1.6) on body copy
- **Elevation:** Soft, multi-layer shadows (never harsh drop-shadows) + 1px hairline borders at low opacity for card separation — no heavy skeuomorphism, no glassmorphism overuse (subtle backdrop-blur only on modals/command palette)
- **Grid:** 8px base spacing unit throughout, 12-column responsive grid, max content width 1280px on dashboard, full-bleed hero sections on marketing site
- **Corner radius:** Consistent 8px on inputs/buttons, 12–16px on cards, 24px+ on modals — never mix radii within one component family

### Motion principles
- **Physics-based, not duration-based:** Framer Motion spring configs (`stiffness: 300, damping: 30`) as default for all interactive elements — no linear/ease-in-out on anything the user directly touches
- **Page transitions:** Shared-element transitions between dashboard sections (e.g., clicking a project card morphs into the project detail header) via Framer Motion `layoutId`
- **Micro-interactions:** Button press = scale to 0.97 + subtle shadow compression; toggle switches = spring-driven thumb with slight overshoot; form validation = shake on error (small, restrained — 2 cycles max, not cartoonish)
- **Loading states:** Skeleton screens with shimmer sweep (not spinners) for anything over 300ms; the provisioning flow gets a bespoke animated sequence (containers assembling, a subtle progress constellation) — this is a key "wow" moment, worth disproportionate design investment
- **Scroll storytelling (marketing site only):** GSAP ScrollTrigger for pinned sections showing the architecture diagram assembling itself as the user scrolls, staggered fade/slide-up on feature grids, parallax depth on hero background
- **Realtime data:** Live metrics (requests/sec, active connections) animate with number-count-up transitions and smoothly interpolating chart lines — never jump-cut a number change
- **Reduced motion:** Full `prefers-reduced-motion` support — all spring/scroll animations degrade gracefully to instant or fade-only

### Responsiveness
- Mobile-first breakpoints: 375 / 640 / 768 / 1024 / 1280 / 1536
- Dashboard is fully usable down to tablet width (713px+); below that, gracefully degrades to a read-only mobile summary view with a "full dashboard on desktop" nudge — most BaaS dashboards are desktop-primary tools, don't over-invest in mobile parity for v1
- Marketing site is fully responsive and touch-optimized at every breakpoint, since that's the conversion surface

### Component inventory (build via shadcn/ui + custom)
Command palette (Cmd+K), data table with virtualized scrolling for large collections, code block with syntax highlighting + copy button, API key reveal-on-hover component, live log stream viewer, resource usage gauge/ring charts, empty states with illustrated SVGs (not generic icons), toast notification system, multi-step onboarding wizard with animated progress rail.

---

## 6. Legal & Compliance Checklist (do not skip)

- [ ] Business entity registration (Pvt Ltd / LLP recommended over sole proprietorship given data-hosting liability)
- [ ] Terms of Service + Acceptable Use Policy (prohibit abuse, define resource limits, define your liability caps)
- [ ] Privacy Policy + Data Processing Agreement template for customers (India DPDP Act; GDPR if any EU signups)
- [ ] Confirm your ISP's Terms of Service permit running a commercial/business server on your connection — this is the most likely early blocker on a self-hosted setup and worth checking in writing before public launch
- [ ] Data residency disclosure — tell customers exactly which country their data physically lives in
- [ ] Backup/SLA policy in writing, matched to what you can actually deliver at each tier
- [ ] Payment/subscription auto-renewal disclosure compliance for your billing region
- [ ] Trademark search on final chosen name before spending on branding/domain

*(Not legal advice — a short paid consult with a startup lawyer before public launch is the cheap insurance here.)*

---

## 7. Suggested Repo Structure

```
slatebase/
├── apps/
│   ├── web/                # Next.js marketing site + dashboard
│   └── provisioning-svc/   # Fastify service, Docker/K8s orchestration
├── packages/
│   ├── ui/                 # shared shadcn/ui + design tokens
│   ├── db/                 # control-plane Postgres schema (Drizzle/Prisma)
│   └── config/              # shared eslint/tsconfig
├── infra/
│   ├── docker-compose.tenant-template.yml
│   ├── traefik/
│   └── k8s/                # manifests, once past Docker Compose scale
├── docs/
│   └── SPEC.md              # this file
└── design/
    └── tokens.json          # exported design tokens for Tailwind config
```

---

## 8. Milestones

1. **Week 1–2:** Self-host Appwrite, validate single-tenant provisioning by hand (manual Docker Compose), confirm resource footprint per tenant
2. **Week 3–4:** Build provisioning service + automate spin-up/teardown
3. **Week 5–7:** Dashboard UI — auth, project list, project detail, usage graphs (static data first, wire up real metrics after)
4. **Week 8:** Razorpay billing integration, plan tiers, metered overages
5. **Week 9:** Marketing site with full motion/animation pass
6. **Week 10:** Closed beta with 5–10 real users, monitor resource isolation under real load
7. **Week 11–12:** Legal checklist completion, public launch prep

---

## 9. On "Antigravity"

I don't have the ability to directly invoke or hand this off to Antigravity (or any external IDE/agent) myself — I can't launch or control tools outside this environment. This spec and folder are structured so you can paste `SPEC.md` in as the project brief the moment you open Antigravity, and it should have everything it needs — tech stack, architecture, design direction, and milestones — to start scaffolding without back-and-forth. If you paste it in and want a second pass on whatever it generates, bring it back here.
