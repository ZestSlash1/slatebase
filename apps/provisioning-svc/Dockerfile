# Build from the monorepo root: docker build -f apps/provisioning-svc/Dockerfile -t slatebase-provisioning .
# Needs access to the host Docker socket at runtime (mount /var/run/docker.sock) to provision tenant stacks.
FROM node:20-slim AS base

FROM base AS deps
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json
COPY apps/provisioning-svc/package.json apps/provisioning-svc/package.json
COPY packages/ui/package.json packages/ui/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/config/package.json packages/config/package.json
RUN npm ci

FROM base AS builder
WORKDIR /repo
COPY --from=deps /repo/node_modules ./node_modules
COPY . .
RUN npm run build --workspace=@slatebase/provisioning-svc

FROM base AS runner
WORKDIR /repo
ENV NODE_ENV=production
ENV PORT=4050
ENV HOST=0.0.0.0

COPY --from=builder /repo/node_modules ./node_modules
COPY --from=builder /repo/package.json ./package.json
COPY --from=builder /repo/apps/provisioning-svc/dist ./apps/provisioning-svc/dist
COPY --from=builder /repo/apps/provisioning-svc/package.json ./apps/provisioning-svc/package.json
COPY --from=builder /repo/packages ./packages

EXPOSE 4050
CMD ["node", "apps/provisioning-svc/dist/index.js"]
