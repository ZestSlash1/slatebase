# Slatebase — Premium Multi-Tenant BaaS Platform

> "A clean slate for your backend." A premium, self-hosted Backend-as-a-Service (BaaS) — auth, database, storage, realtime, and functions — built on Appwrite's open-source core, delivered as a fully branded, multi-tenant SaaS on European wholesale compute (Hetzner / OVH).

---

## 🏛️ Architecture & Repositories

```
slatebase/
├── apps/
│   ├── web/                # Next.js 15 marketing landing page + complete SaaS dashboard
│   └── provisioning-svc/   # Fastify microservice, Docker & K8s tenant stack orchestration
├── packages/
│   ├── ui/                 # Shared design tokens & Radix + Tailwind components
│   ├── db/                 # Control-plane PostgreSQL schema, types & client store
│   └── config/             # Shared TypeScript compiler configurations
├── infra/
│   ├── docker-compose.tenant-template.yml  # Single-tenant isolated Appwrite stack
│   ├── traefik/            # Traefik v3 static & dynamic configs for TLS & routing
│   └── k8s/                # Kubernetes manifests for scaling past Docker Compose
├── docs/
│   └── SPEC.md             # Full product and technical specification
└── design/
    └── tokens.json         # Exported design tokens (Linear × Vercel aesthetic)
```

---

## ⚡ Quickstart

### Prerequisites
- Node.js `v20+` or `v24+`
- npm `10+`
- Docker Engine (for provisioning live tenant containers)

### 1. Install Dependencies
```bash
npm install
```

### 2. Run Quality Checks
```bash
# Typecheck all workspaces in strict mode
npm run typecheck

# Run unit and integration tests
npm run test

# Build production artifacts for all packages and web app
npm run build
```

### 3. Launch Development Environments
```bash
# Start Next.js marketing site and console on http://localhost:3005
npm run dev

# Start Fastify provisioning microservice on http://localhost:4050
npm run dev:provisioning
```

---

## 🚀 Key Modules

1. **Next.js 15 Web Platform (`apps/web`)**:
   - **Marketing Site (`/`)**: Kinetic Hero, interactive container-per-tenant architecture visualizer, interactive wholesale pricing calculator showing 30–50% savings vs AWS/Firebase/Supabase, and interactive SDK playground (TypeScript, Python, Flutter, cURL).
   - **Kinetic Provisioning Wizard (`/dashboard/new`)**: 4-stage wizard with animated progress constellation and live Docker engine log streaming.
   - **Project Console (`/dashboard/[slug]`)**:
     - **Overview**: Real-time telemetry sparklines, resource meters (vCPU, RAM, storage, connections), API credentials with reveal/copy.
     - **Database**: Collections browser, document table with inline editing, search/filters, and insert modal.
     - **Auth**: User directory, OAuth provider toggles (GitHub, Google, Apple, Magic Link), session policies.
     - **Storage**: S3-compatible buckets, drag-and-drop file upload, file size & preview explorer.
     - **Functions**: Serverless functions editor, runtime selector (Node.js 22, Python 3.12, Deno), environment variables, and sandbox execution test runner.
     - **Live Logs**: Streaming container stdout/stderr pipe with filter by service and log level.
     - **Settings & Billing**: Custom domain CNAME DNS setup, plan tier upgrades, and stack lifecycle controls (suspend/resume/delete).
   - **Command Palette (`Cmd+K` / `Ctrl+K`)**: Universal instant keyboard navigation anywhere in the console.

2. **Provisioning Microservice (`apps/provisioning-svc`)**:
   - Fastify service managing tenant container lifecycles via `dockerode` / Docker Engine API.
   - Endpoints for `POST /api/tenants/provision`, `GET /api/tenants/:slug/status`, `POST /api/tenants/:slug/suspend`, `POST /api/tenants/:slug/resume`, `DELETE /api/tenants/:slug`, `GET /api/tenants/:slug/metrics`, and `GET /api/tenants/:slug/logs`.

3. **Infrastructure (`infra/`)**:
   - `docker-compose.tenant-template.yml`: Fully isolated single-tenant Appwrite stack with MariaDB 10.11, Redis cache, and OpenRuntimes executor.
   - `traefik/`: Edge reverse proxy configuration with automatic Let's Encrypt wildcard certificates and per-tenant subdomain routing (`{tenant}.slatebase.dev`).
   - `k8s/`: Kubernetes namespace isolation and ResourceQuota manifests.

---

## ⚖️ License
Apache-2.0
