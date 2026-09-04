# Traefik Edge Router for Slatebase

This directory configures Traefik v3 as the edge reverse proxy for Slatebase.

## Architecture

- **Network**: Traefik runs on the `traefik-public` Docker bridge network.
- **TLS / ACME**: Let's Encrypt certificates are acquired via Cloudflare DNS-01 challenge (`CF_DNS_API_TOKEN`). Certificates are stored in the Docker volume `traefik-acme` (`/etc/traefik/acme/acme.json`).
- **Ingress**: External traffic from residential/cloud nodes passes through Cloudflare Tunnel (`cloudflared`), which forwards traffic directly to `traefik:80` inside `traefik-public`.

## Running Traefik

1. Ensure the `traefik-public` network exists:
   ```bash
   docker network create traefik-public
   ```

2. Set `CF_DNS_API_TOKEN` in `infra/traefik/.env` or shell environment.

3. Start Traefik:
   ```bash
   docker compose -f infra/traefik/docker-compose.traefik.yml up -d
   ```
