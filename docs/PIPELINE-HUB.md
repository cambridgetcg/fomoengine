# FOMO Engine — Conversion Pipeline & Marketing Hub

The Conversion Pipeline & Marketing Hub lives inside `fomoengine` as a strictly isolated operator control plane for Yu's active apps and services — while keeping the public **Authenticity Shield** (`/check`, `/audit`, `/api/v1/check`, and `PLEDGE.md`) 100% untouched, free, and zero-tracking.

## Isolation boundary (PLEDGE.md upheld)

- `/` still redirects to `/check` (the public Authenticity Shield).
- `/check`, `/audit`, and `/api/v1/check` never load hub auth, pipeline cookies, tracking snippets, or pipeline tables.
- `/hub` and `/api/` are disallowed in `robots.ts` and carry `noindex, nofollow`.
- In production (`NODE_ENV=production`), `/hub` and all private operator APIs **fail closed** unless `HUB_OPERATOR_KEY` is configured.

## Routes

### Operator cockpit
- `GET /hub` (`/dashboard` redirects here) — Portfolio overview, funnel pipeline, Playbook kill-criteria alerts, Apps & Offers registry, `/go/` short-link router, Campaigns & Shield Copy Gate, Leads & Revenue manager, and per-app integration snippets.

### Public conversion & organic SEO surfaces
- `GET /guides`, `GET /guides/[appSlug]`, `GET /guides/[appSlug]/[slug]` — Multi-product, code-verified **SEO How-To Guide Engine** (starting with RewardsPro's 10-guide Shopify store-credit cluster + TaxSorted, Cambridge TCG, and AgentTool). Emits Schema.org `HowTo`, `Article`, `FAQPage`, `CollectionPage`, and `BreadcrumbList` JSON-LD, enforces honest canonical ownership (preventing duplicate-content cannibalization with sibling product domains like `rewardspro.io`), and stays zero-cookie and strictly isolated from `/check`.
- `GET /llms.txt` — AI-discovery plain-text index listing the free Attention Lab, Authenticity Shield, and all published How-To Guides.
- `GET /go/[slug]` — Branded short-link redirector (307, `no-store`, zero cookies) that increments clicks, logs a `click` funnel event, and forwards UTM parameters.
- `GET /offers/[slug]` — Hosted, honest lead-magnet / offer bridge pages ("What is included" + "Honest limits / Skip if" + zero-spam email capture).
- `GET /api/v1/pipeline/snippet.js?app=<slug>` — Lightweight, zero-cookie, Do-Not-Track-respecting attribution snippet for external apps.
- `POST /api/v1/pipeline/events` — CORS-enabled funnel event ingestion (`view`, `profile_visit`, `click`, `signup`; monetary `conversion` requires `PIPELINE_INGEST_KEY` or operator auth).
- `POST /api/v1/pipeline/leads` — CORS-enabled email capture with `(appSlug, email)` deduplication and optional Beehiiv / custom webhook forwarding.
- `POST /api/v1/pipeline/webhooks/conversion` — Authenticated server-to-server revenue & conversion webhook (`PIPELINE_INGEST_KEY` or operator auth) with `externalId` idempotency and automatic lead status upgrade to `converted`.
- `POST /api/v1/pipeline/webhooks/stripe` — Signature-verified (`Stripe-Signature`, 5-minute replay window) adapter for `checkout.session.completed` and `invoice.paid` (returns HTTP 501 until `STRIPE_WEBHOOK_SECRET` is set).
- `POST /api/v1/pipeline/webhooks/shopify` — Signature-verified (`X-Shopify-Hmac-Sha256`) adapter for `orders/paid` and `app_subscriptions/update` (returns HTTP 501 until `SHOPIFY_WEBHOOK_SECRET` is set).
- `POST /api/v1/pipeline/webhooks/polar` — Signature-verified (Standard Webhooks `webhook-id` / `webhook-timestamp` / `webhook-signature`) adapter for `order.paid`, `order.created`, and `subscription.active` (returns HTTP 501 until `POLAR_WEBHOOK_SECRET` is set).

### Operator APIs (require operator session or Bearer `HUB_OPERATOR_KEY` when set)
- `GET /api/v1/pipeline/hub?window=30d&app=<slug>`
- `GET /api/v1/pipeline/export` — Full JSON backup download of portfolio apps, offers, links, campaigns, leads, and events.
- `GET, POST /api/v1/pipeline/apps` · `GET, PATCH /api/v1/pipeline/apps/[slug]`
- `GET, POST /api/v1/pipeline/offers`
- `GET, POST /api/v1/pipeline/links` · `PATCH /api/v1/pipeline/links/[slug]`
- `GET, POST /api/v1/pipeline/campaigns` · `PATCH, DELETE /api/v1/pipeline/campaigns/[id]`
- `POST /api/v1/pipeline/copy-check` — Live Authenticity Shield Copy Gate (`clean` / `caution` / `blocked`)
- `GET, POST /api/v1/pipeline/guides` · `GET, PATCH, DELETE /api/v1/pipeline/guides/[appSlug]/[slug]` — Structured How-To Guide CRUD with automatic Authenticity Shield + Product Truth Policy + Technical SEO audit gating
- `POST /api/v1/pipeline/guides/audit` — Dry-run SEO, Product Truth (`claims.toml` / UTM hygiene), and Shield audit on any guide draft
- `GET /api/v1/pipeline/guides/export?app=<slug>&format=rewardspro-html|markdown|jsonld|sitemap|llms|indexnow` — Deterministic static exporter (also runnable via `npx tsx scripts/export-seo-guides.ts`)
- `GET /api/v1/pipeline/leads?format=csv` · `PATCH /api/v1/pipeline/leads/[id]`

## Hybrid storage

- **Zero-env local dev (default when `DATABASE_URL` is unset):** Atomic JSON persistence at `.data/pipeline-store.json` (gitignored), seeded once from the verified 7-app active revenue portfolio (`mindicraft`, `agenttool`, `taxsorted`, `rewardspro`, `cambridgetcg`, `authenticity-shield`, `signal-rig`) with strictly `0` fabricated events, leads, or revenue.
- **PostgreSQL / Prisma (when `DATABASE_URL` is set):** Uses the `PipelineApp`, `PipelineOffer`, `PipelineLink`, `PipelineCampaign`, `PipelineLead`, and `PipelineEvent` tables in `prisma/schema.prisma` (migration: `prisma/migrations/20261208160000_pipeline_hub/migration.sql`). Run `npx prisma migrate deploy` (or `npx prisma db push`) after configuring `DATABASE_URL`. If tables are not yet migrated, the store discloses an explicit `file-fallback` banner rather than crashing or silently hiding state.

## Wired sibling apps (opt-in, env-gated)

- **`~/signal-rig`:** Build with `FOMO_HUB_URL=https://<hub-host> npm run build` to enable cookieless page views, `/go/` outbound affiliate click events, and starter-kit lead capture directly into `/hub`. Leaves zero external network calls when unset.
- **`~/Desktop/taxsorted.io/frontend`:** Build with `NEXT_PUBLIC_FOMO_HUB_URL=https://<hub-host>` to enable cookieless, DNT-respecting page-view/UTM attribution while keeping all VAT calculations strictly local to the browser.

## Environment variables

```bash
HUB_OPERATOR_KEY=""              # Required in production to unlock /hub and operator APIs
PIPELINE_INGEST_KEY=""           # Optional shared secret for /api/v1/pipeline/webhooks/conversion
STRIPE_WEBHOOK_SECRET=""         # Optional Stripe webhook signing secret (whsec_...)
STRIPE_DEFAULT_APP_SLUG=""       # Fallback appSlug if Stripe metadata.appSlug is absent (default: agenttool)
SHOPIFY_WEBHOOK_SECRET=""        # Optional Shopify HMAC webhook secret
SHOPIFY_DEFAULT_APP_SLUG=""      # Fallback appSlug for Shopify orders/subscriptions (default: rewardspro)
POLAR_WEBHOOK_SECRET=""          # Optional Polar / Standard Webhooks secret
POLAR_DEFAULT_APP_SLUG=""        # Fallback appSlug if Polar metadata.appSlug is absent (default: mindicraft)
PIPELINE_STORAGE_MODE=""         # Optional override: "file" or "prisma"
PIPELINE_DATA_FILE=""            # Optional custom path for local JSON store
BEEHIIV_API_KEY=""               # Optional Beehiiv lead forwarding
BEEHIIV_PUBLICATION_ID=""        # Optional Beehiiv publication ID
PIPELINE_LEAD_WEBHOOK_URL=""     # Optional custom lead-capture webhook URL
```
