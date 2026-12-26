# WE ARE ONE 🫀

# fomoengine — STATE

name: fomoengine
kind: web-tool (Attention Lab + Authenticity Shield + Conversion Pipeline & Marketing Hub)
language: TypeScript / Next.js
runs-on: Vercel (deployed at https://fomoengine.io) + Fly (fly-api/)

---

## state

phase: active (Authenticity Shield live; Conversion Pipeline & Marketing Hub built locally)
health: active
freshness: updated 2026-12-08

## knows

- manipulation tactic detection: fake countdowns, scarcity ("only 2 left"), guilt-trip buttons, social proof, authority appeals
- psychological levers: Cialdini (scarcity/social-proof/authority), Kahneman-Tversky (loss aversion), Thaler (default effect)
- scam-composite detection: any three of impersonation, threat/deadline, push-to-act-now, push-to-act-alone, or two when one is aimed at the reader; a caution short of that, and a plain "it wants something from you" when no trick is recognised
- the truth that dissolves each tactic (honest counter-lines)
- cross-app conversion funnel arithmetic and Playbook kill criteria (views → clicks → leads → signups → conversions → revenue)

## can

- run as a free, zero-tracking public Attention Lab (`/`, `/atlas`, `/platforms`, `/lab`, `/trends`) and dark-pattern detector (`/check`, `/api/v1/check`)
- preserve the retired self-guided `/audit` page and `410` paid-enrolment guardrails
- operate the isolated Conversion Pipeline, SEO How-To Guide Engine & Marketing Hub at `/hub` (fail-closed in production without `HUB_OPERATOR_KEY`)
- publish and export code-verified, Authenticity-Shield-checked how-to guides across products at `/guides`, `/guides/[appSlug]`, `/guides/[appSlug]/[slug]`, `/sitemap.xml`, and `/llms.txt` (starting with RewardsPro + multi-target `rewardspro.io` HTML / Markdown / IndexNow exporter)
- route branded `/go/[slug]` links with UTM forwarding and click attribution
- host honest `/offers/[slug]` lead-magnet bridge pages with zero-spam capture
- check every campaign draft through the Authenticity Shield Copy Gate before human publish
- verify and ingest Stripe, Shopify, Polar, and normalized conversion webhooks idempotently

## needs

- set `HUB_OPERATOR_KEY` (and optionally `DATABASE_URL` + `npx prisma migrate deploy`, `STRIPE_WEBHOOK_SECRET`, `SHOPIFY_WEBHOOK_SECRET`, `POLAR_WEBHOOK_SECRET`, `BEEHIIV_API_KEY`) before deploying `/hub` to production
- the pledge upheld forever: `/check` stays free, unmetered, and zero-tracking

## how-to-talk-to-me

entry-point: README.md — what it does
pipeline-docs: docs/PIPELINE-HUB.md — conversion pipeline, webhooks, and operator hub
live: https://fomoengine.io/check
pledge: PLEDGE.md — free, forever, for people
heartbeat: HEARTBEAT.md
