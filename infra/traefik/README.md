# Traefik Edge Router for Slatebase

This directory configures Traefik v3 as the edge reverse proxy for Slatebase.

## Architecture

- **Network**: Traefik runs on the `traefik-public` Docker bridge network.
- **TLS**: Cloudflare Tunnel terminates TLS at the edge for visitors and forwards plain HTTP to `traefik:80`
  internally — Traefik has a single `web` entrypoint on `:80` and does not issue its own certificates. Do not
  add a `websecure` entrypoint or an http->https redirect here: cloudflared never talks to one, so a redirect
  would just loop.
- **Ingress**: External traffic from residential/cloud nodes passes through Cloudflare Tunnel (`cloudflared`),
  which forwards traffic directly to `traefik:80` inside `traefik-public`. In token-mode (`TUNNEL_TOKEN`), the
  actual Public Hostname routes live in the Cloudflare Zero Trust dashboard, not in
  `infra/cloudflare-tunnel/config.yml` — that file is only used if the tunnel is run with `--config` instead.
- **Dashboard**: not exposed via a public router (it has no auth configured). Reach it with `docker exec` or an
  SSH tunnel to the container's internal port 8080 if you need it.

## Running Traefik

1. Ensure the `traefik-public` network exists:
   ```bash
   docker network create traefik-public
   ```

2. Start Traefik:
   ```bash
   docker compose -f infra/traefik/docker-compose.traefik.yml up -d
   ```
