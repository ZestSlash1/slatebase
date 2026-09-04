# Slatebase — Marketing Site Copy (v1 draft)

## Hero
**Headline:** A clean slate for your backend.
**Subhead:** Auth, database, storage, and realtime — provisioned in under 90 seconds. No AWS console, no DevOps team, no surprise bill.
**Primary CTA:** Start building free
**Secondary CTA:** View pricing

## Social proof strip (placeholder — fill once you have real users)
"Backed by builders, not buzzwords." — swap for actual logos/testimonials once available. Don't ship a fake logo strip.

## Section: How it works (3-step, animate as user scrolls per SPEC.md §5 GSAP direction)
1. **Sign up** — pick a plan, no credit card required for Starter
2. **Watch it provision** — your isolated backend spins up live, in view
3. **Connect your app** — copy your API key, ship

## Section: What you get
- **Auth** — email/password, magic link, Google/GitHub/Apple OAuth, out of the box
- **Database** — structured collections with permissions and relationships, no schema migrations to hand-write
- **Storage** — file upload, serving, and image transforms with access rules
- **Realtime** — subscribe to changes as they happen, no polling
- **Functions** — run your own logic in Node, Python, or Deno

## Section: Why Slatebase (differentiation — keep honest, don't overclaim)
**Faster to first query.** Most backends make you configure before you can build. We flip that — you're querying real data in your first session.
**Fair pricing.** No surprise egress bills. Plans are flat and predictable, and you'll see exactly what you're paying for before you commit.
**No lock-in.** Standard REST/realtime APIs. Export your data whenever you want.

*(Note: avoid direct "vs Supabase/Firebase" comparison copy on the public site until you have the feature parity and reliability track record to back it up — comparison marketing invites scrutiny you don't want during beta.)*

## Section: Pricing preview (pull live from your Stripe-driven pricing page — don't hardcode prices twice)
Point to `/pricing` — see SPEC.md §3 resource tiers for the source numbers once finalized.

## Footer CTA
**Headline:** Ship your backend before your coffee's cold.
**CTA:** Start building free

## Status/trust note (required — ties to Beta SLA notice from Antigravity prompt §3)
Small, honest line near the footer or on a dedicated status page:
> Slatebase is in public beta. We're transparent about it: [status.slatebase.dev](#) shows real uptime, and we don't yet offer a formal SLA. Early users get grandfathered pricing when that changes.

---
**Tone check:** Every line above avoids specific uptime %, specific customer counts, or specific performance benchmarks you can't currently back up — nothing here should need a correction once real users show up. Update the honesty-sensitive lines (social proof, SLA notice) the moment real data exists.
