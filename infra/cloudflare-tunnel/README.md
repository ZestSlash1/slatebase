# Cloudflare Tunnel Setup Guide for Slatebase

This guide walks you through connecting your residential server to Cloudflare's Edge without port forwarding or exposing your home IP.

---

## 1. Create Tunnel in Cloudflare Zero Trust (Free Tier)

1. Go to [Cloudflare Zero Trust Dashboard](https://one.dash.cloudflare.com/).
2. Navigate to **Networks** $\rightarrow$ **Tunnels** $\rightarrow$ **Create a Tunnel**.
3. Select **Cloudflare Tunnel (cloudflared)** and name it `slatebase-production`.
4. Cloudflare will generate a **Docker Run Command** containing your unique token:
   ```bash
   docker run cloudflare/cloudflared:latest tunnel --no-autoupdate run --token <YOUR_TUNNEL_TOKEN>
   ```
5. Copy the `<YOUR_TUNNEL_TOKEN>` string.

---

## 2. Configure Local Environment

Create an `.env` file in `infra/cloudflare-tunnel/.env`:
```env
CLOUDFLARE_TUNNEL_TOKEN=eyJhIjoi...<your-token-here>...
```

---

## 3. Configure Public Hostnames in Cloudflare Dashboard

Under the **Public Hostname** tab for your tunnel in Cloudflare Zero Trust, configure:

| Public Hostname | Service Type | URL | Description |
|---|---|---|---|
| `slatebase.dev` | HTTP | `traefik:80` | Marketing page and dashboard |
| `app.slatebase.dev` | HTTP | `traefik:80` | Dashboard portal |
| `*.slatebase.dev` | HTTP | `traefik:80` | Wildcard tenant subdomains |
| `s3.slatebase.dev` | HTTP | `minio:9000` | S3 API endpoint for file storage |
| `s3-console.slatebase.dev` | HTTP | `minio:9001` | MinIO web management console |

*Note: For the wildcard rule, in your Cloudflare DNS tab add a CNAME record with name `*` pointing to `<tunnel-id>.cfargotunnel.com`.*

---

## 4. Start the Tunnel

Ensure the `traefik-public` Docker bridge network exists:
```bash
docker network create traefik-public
```

Then start the tunnel container:
```bash
docker compose -f infra/cloudflare-tunnel/docker-compose.tunnel.yml --env-file infra/cloudflare-tunnel/.env up -d
```

Your physical server is now securely routed through Cloudflare's global edge network!
