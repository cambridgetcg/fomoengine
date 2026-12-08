delete process.env.OPENAI_API_KEY;
delete process.env.ANTHROPIC_API_KEY;

import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { buildPortfolioAnalytics } from "./analytics";
import {
  evaluateOperatorCookieValue,
  mintOperatorSessionToken,
  verifyOperatorSecretCandidate,
  verifyOperatorSessionToken,
} from "./auth";
import { KINGDOM_EXPANSION_CATALOG } from "./catalog";
import { runCopyGate } from "./copy-gate";
import { buildTrackedRedirectUrl } from "./http";
import { createInitialPipelineSeed } from "./seed";
import { FilePipelineStore } from "./store";
import { createAppSchema } from "./types";
import {
  parsePolarWebhook,
  parseShopifyWebhook,
  parseStripeWebhook,
} from "./webhooks";

async function withTempStore(fn: (store: FilePipelineStore, filePath: string) => Promise<void>) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "fomoengine-pipeline-test-"));
  const filePath = path.join(dir, "store.json");
  try {
    const store = new FilePipelineStore(filePath);
    await fn(store, filePath);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test("initial seed covers all 7 active revenue apps with zero fabricated metrics", () => {
  const seed = createInitialPipelineSeed();
  const slugs = seed.apps.map((a) => a.slug).sort();
  assert.deepEqual(slugs, [
    "agenttool",
    "authenticity-shield",
    "cambridgetcg",
    "mindicraft",
    "rewardspro",
    "signal-rig",
    "taxsorted",
  ]);
  assert.equal(seed.leads.length, 0, "seed must never invent fake leads");
  assert.equal(seed.events.length, 0, "seed must never invent fake funnel events");
  assert.ok(seed.links.every((l) => l.clickCount === 0), "seed link click counts must start at 0");
  assert.ok(seed.offers.length >= 7, "each seeded app should have a starter offer");
});

test("FilePipelineStore persists apps, link clicks, deduplicated leads, and conversions across reloads", async () => {
  await withTempStore(async (store, filePath) => {
    const created = await store.createApp({
      slug: "cashloom",
      name: "CashLoom",
      tagline: "Read-only personal finance observations with source receipts",
      primaryUrl: "https://cashloom.example",
      ownedSurface: "https://cashloom.example",
      targetAudience: "Individuals tracking net cashflow",
      primaryOffer: "Pro Plan (£9/mo)",
      offerPriceLabel: "£9/mo",
    });
    assert.equal(created.slug, "cashloom");

    await assert.rejects(
      () =>
        store.createApp({
          slug: "cashloom",
          name: "Duplicate",
          tagline: "Duplicate slug",
          primaryUrl: "https://cashloom.example",
          ownedSurface: "https://cashloom.example",
          targetAudience: "Everyone",
          primaryOffer: "Dup",
          offerPriceLabel: "£0",
        }),
      /CONFLICT:/,
    );

    const clicked = await store.recordLinkClick("mindicraft-drop-01", {
      source: "tiktok",
      medium: "video",
      campaign: "drop-01",
    });
    assert.ok(clicked);
    assert.equal(clicked.clickCount, 1);

    const firstLead = await store.captureLead({
      appSlug: "mindicraft",
      offerSlug: "mindicraft-drop-01",
      email: "Reader@Example.com",
      name: "Ada",
      source: "tiktok",
      linkSlug: "mindicraft-drop-01",
    });
    assert.equal(firstLead.created, true);
    assert.equal(firstLead.lead.email, "reader@example.com");

    const dupLead = await store.captureLead({
      appSlug: "mindicraft",
      offerSlug: "mindicraft-drop-01",
      email: "reader@example.com",
      source: "tiktok",
    });
    assert.equal(dupLead.created, false);

    await store.recordEvent({
      appSlug: "mindicraft",
      type: "conversion",
      valueCents: 1200,
      currency: "GBP",
      source: "tiktok",
    });

    // Reload from disk with a brand-new store instance
    const reloaded = new FilePipelineStore(filePath);
    const snap = await reloaded.getSnapshot();
    assert.ok(snap.apps.some((a) => a.slug === "cashloom"));
    assert.equal(snap.leads.length, 1);
    const clickEvents = snap.events.filter((e) => e.type === "click");
    const leadEvents = snap.events.filter((e) => e.type === "lead");
    const convEvents = snap.events.filter((e) => e.type === "conversion");
    assert.equal(clickEvents.length, 1);
    assert.equal(leadEvents.length, 1, "duplicate email capture must not double-count funnel lead events");
    assert.equal(convEvents.length, 1);
    assert.equal(convEvents[0]!.valueCents, 1200);
  });
});

test("buildTrackedRedirectUrl preserves defaults, attaches via slug, and forwards incoming UTMs", () => {
  const seed = createInitialPipelineSeed();
  const link = seed.links.find((l) => l.slug === "agenttool-hn")!;
  const reqUrl = new URL("https://fomoengine.io/go/agenttool-hn?utm_source=reddit&ref=launch&ignored=1");
  const out = new URL(buildTrackedRedirectUrl(link, reqUrl));

  assert.equal(out.origin, "https://agenttool.dev");
  assert.equal(out.searchParams.get("utm_source"), "reddit", "incoming utm_source overrides default");
  assert.equal(out.searchParams.get("utm_medium"), "post", "default utm_medium preserved");
  assert.equal(out.searchParams.get("utm_campaign"), "first-customer-push");
  assert.equal(out.searchParams.get("via"), "agenttool-hn");
  assert.equal(out.searchParams.get("ref"), "launch");
  assert.equal(out.searchParams.get("ignored"), null, "non-UTM arbitrary query params are not forwarded");
});

test("Authenticity Shield Copy Gate classifies clean, caution, and blocked campaign drafts", async () => {
  const clean = await runCopyGate({
    hook: "We built a plain-English UK VAT checklist from 68 HMRC filing guides.",
    body: "Read the exact deadlines by entity type before submitting your return.",
    ctaText: "Download the checklist at /go/taxsorted-vat.",
  });
  assert.equal(clean.verdict, "clean");
  assert.equal(clean.flagCount, 0);

  const caution = await runCopyGate({
    hook: "Only 2 left in stock! Offer ends in 04:59.",
    body: "Join 50,000+ happy customers before the timer hits zero.",
    ctaText: "Buy right now!",
  });
  assert.equal(caution.verdict, "caution");
  assert.ok(caution.flagCount >= 2);
  assert.ok(caution.flags.every((f) => f.truth.length > 0 && f.emotion.length > 0));

  const blocked = await runCopyGate({
    hook: "Microsoft Security: your account has been compromised.",
    body: "Call this number immediately to verify your identity. Do not tell anyone.",
    ctaText: "Act immediately.",
  });
  assert.equal(blocked.verdict, "blocked");
  assert.equal(blocked.scamWarning, true);
});

test("buildPortfolioAnalytics computes funnel ratios and fires Playbook kill criteria accurately", () => {
  const seed = createInitialPipelineSeed();
  const now = Date.parse("2026-12-08T12:00:00.000Z");
  const recent = "2026-12-07T12:00:00.000Z";

  // Lower Mindicraft thresholds for a clean unit test of kill rules without looping 20k times
  const mindi = seed.apps.find((a) => a.slug === "mindicraft")!;
  mindi.killRules = {
    hookViewsThreshold: 100,
    hookMinLeads: 10,
    offerLeadsThreshold: 5,
    offerMinConversions: 1,
  };

  const events = [
    ...Array.from({ length: 120 }, (_, i) => ({
      id: `v_${i}`,
      appSlug: "mindicraft",
      offerSlug: "mindicraft-drop-01",
      linkSlug: "mindicraft-drop-01",
      campaignId: null,
      type: "view" as const,
      valueCents: 0,
      currency: "GBP",
      source: "tiktok",
      medium: "video",
      campaign: "drop-01",
      referrer: null,
      path: "/offers/mindicraft-drop-01",
      externalId: null,
      metadata: null,
      createdAt: recent,
    })),
    ...Array.from({ length: 6 }, (_, i) => ({
      id: `l_${i}`,
      appSlug: "mindicraft",
      offerSlug: "mindicraft-drop-01",
      linkSlug: "mindicraft-drop-01",
      campaignId: null,
      type: "lead" as const,
      valueCents: 0,
      currency: "GBP",
      source: "tiktok",
      medium: "video",
      campaign: "drop-01",
      referrer: null,
      path: "/offers/mindicraft-drop-01",
      externalId: null,
      metadata: null,
      createdAt: recent,
    })),
  ];

  const report = buildPortfolioAnalytics({
    apps: seed.apps,
    links: seed.links,
    campaigns: seed.campaigns,
    leads: [],
    events,
    window: "30d",
    appSlugFilter: "mindicraft",
    nowMs: now,
  });

  assert.equal(report.totals.views, 120);
  assert.equal(report.totals.leads, 6);
  assert.equal(report.totals.conversions, 0);
  const rules = report.alerts.map((a) => a.rule);
  assert.ok(rules.includes("hook-failure"), "120 views with 6 leads (<10) must trigger hook-failure");
  assert.ok(rules.includes("offer-failure"), "6 leads with 0 sales must trigger offer-failure");
  assert.equal(report.byApp[0]!.healthStatus, "kill-signal");
  assert.equal(report.bySource[0]!.source, "tiktok");
});

test("operator auth fails closed in production without key and validates signed session tokens when configured", () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevKey = process.env.HUB_OPERATOR_KEY;
  const mutableEnv = process.env as Record<string, string | undefined>;
  try {
    delete mutableEnv.HUB_OPERATOR_KEY;
    mutableEnv.NODE_ENV = "development";
    const devStatus = evaluateOperatorCookieValue(undefined);
    assert.equal(devStatus.mode, "local-dev");
    assert.equal(devStatus.authenticated, true);

    mutableEnv.NODE_ENV = "production";
    const prodUnconfigured = evaluateOperatorCookieValue(undefined);
    assert.equal(prodUnconfigured.mode, "unconfigured-production");
    assert.equal(prodUnconfigured.authenticated, false, "production without HUB_OPERATOR_KEY must fail closed");

    mutableEnv.HUB_OPERATOR_KEY = "test-super-secret-operator-key";
    assert.equal(verifyOperatorSecretCandidate("test-super-secret-operator-key"), true);
    assert.equal(verifyOperatorSecretCandidate("wrong-key"), false);

    const token = mintOperatorSessionToken(1_700_000_000_000);
    assert.ok(token);
    assert.equal(verifyOperatorSessionToken(token, 1_700_000_001_000), true);
    assert.equal(verifyOperatorSessionToken(`${token}x`, 1_700_000_001_000), false);
    assert.equal(verifyOperatorSessionToken(token, 1_800_000_000_000), false, "expired session token must fail");
  } finally {
    if (prevNodeEnv === undefined) delete mutableEnv.NODE_ENV;
    else mutableEnv.NODE_ENV = prevNodeEnv;
    if (prevKey === undefined) delete mutableEnv.HUB_OPERATOR_KEY;
    else mutableEnv.HUB_OPERATOR_KEY = prevKey;
  }
});

test("Stripe webhook verifies HMAC signature, enforces replay window, and normalizes paid checkouts", () => {
  const secret = "whsec_test_stripe_secret";
  const nowSec = 1_765_200_000;
  const rawBody = JSON.stringify({
    id: "evt_stripe_1001",
    type: "checkout.session.completed",
    data: {
      object: {
        id: "cs_test_1",
        payment_status: "paid",
        amount_total: 2900,
        currency: "usd",
        customer_details: { email: "Founder@Example.com" },
        metadata: { appSlug: "agenttool", offerSlug: "agenttool-quickstart", utm_source: "hackernews" },
      },
    },
  });
  const sig = createHmac("sha256", secret).update(`${nowSec}.${rawBody}`).digest("hex");
  const headers = new Headers({ "stripe-signature": `t=${nowSec},v1=${sig}` });

  const ok = parseStripeWebhook(rawBody, headers, secret, { nowSec });
  assert.equal(ok.kind, "conversion");
  assert.equal(ok.data.appSlug, "agenttool");
  assert.equal(ok.data.email, "founder@example.com");
  assert.equal(ok.data.valueCents, 2900);
  assert.equal(ok.data.currency, "USD");
  assert.equal(ok.data.externalId, "stripe:evt_stripe_1001");

  const tampered = parseStripeWebhook(rawBody, new Headers({ "stripe-signature": `t=${nowSec},v1=${"0".repeat(64)}` }), secret, { nowSec });
  assert.equal(tampered.kind, "invalid-signature");

  const stale = parseStripeWebhook(rawBody, headers, secret, { nowSec: nowSec + 600 });
  assert.equal(stale.kind, "invalid-signature");
});

test("Shopify webhook verifies base64 HMAC and normalizes orders/paid and app subscriptions", () => {
  const secret = "shopify_test_secret";
  const orderBody = JSON.stringify({
    id: 998877,
    total_price: "49.50",
    currency: "GBP",
    email: "shop@example.com",
  });
  const orderHmac = createHmac("sha256", secret).update(orderBody, "utf8").digest("base64");
  const orderRes = parseShopifyWebhook(
    orderBody,
    new Headers({
      "x-shopify-hmac-sha256": orderHmac,
      "x-shopify-topic": "orders/paid",
      "x-shopify-shop-domain": "demo.myshopify.com",
    }),
    secret,
  );
  assert.equal(orderRes.kind, "conversion");
  assert.equal(orderRes.data.appSlug, "rewardspro");
  assert.equal(orderRes.data.valueCents, 4950);
  assert.equal(orderRes.data.externalId, "shopify:order:998877");

  const badHmac = parseShopifyWebhook(
    orderBody,
    new Headers({ "x-shopify-hmac-sha256": "invalid==", "x-shopify-topic": "orders/paid" }),
    secret,
  );
  assert.equal(badHmac.kind, "invalid-signature");
});

test("Polar Standard Webhooks adapter verifies whsec_ base64 signature and normalizes order.paid", () => {
  const rawKey = Uint8Array.from(Buffer.from("polar-test-signing-key-32-bytes!", "utf8"));
  const secret = `whsec_${Buffer.from(rawKey).toString("base64")}`;
  const nowSec = 1_765_200_000;
  const webhookId = "msg_polar_001";
  const body = JSON.stringify({
    type: "order.paid",
    data: {
      id: "ord_polar_777",
      net_amount: 1200,
      currency: "gbp",
      customer: { email: "collector@example.com" },
      metadata: { appSlug: "mindicraft", offerSlug: "mindicraft-drop-01", utm_source: "short-video" },
    },
  });
  const sig = createHmac("sha256", rawKey)
    .update(`${webhookId}.${nowSec}.${body}`, "utf8")
    .digest("base64");
  const headers = new Headers({
    "webhook-id": webhookId,
    "webhook-timestamp": String(nowSec),
    "webhook-signature": `v1,${sig}`,
  });

  const ok = parsePolarWebhook(body, headers, secret, { nowSec });
  assert.equal(ok.kind, "conversion");
  assert.equal(ok.data.appSlug, "mindicraft");
  assert.equal(ok.data.valueCents, 1200);
  assert.equal(ok.data.currency, "GBP");
  assert.equal(ok.data.externalId, "polar:order.paid:ord_polar_777");

  const bad = parsePolarWebhook(
    body,
    new Headers({
      "webhook-id": webhookId,
      "webhook-timestamp": String(nowSec),
      "webhook-signature": "v1,not-valid-sig",
    }),
    secret,
    { nowSec },
  );
  assert.equal(bad.kind, "invalid-signature");
});

test("Kingdom expansion catalog candidates all validate and never collide with core seeded slugs", () => {
  const coreSlugs = new Set(createInitialPipelineSeed().apps.map((a) => a.slug));
  const seen = new Set<string>();
  for (const item of KINGDOM_EXPANSION_CATALOG) {
    assert.ok(!coreSlugs.has(item.slug), `catalog slug ${item.slug} collides with core seed`);
    assert.ok(!seen.has(item.slug), `duplicate catalog slug ${item.slug}`);
    seen.add(item.slug);
    const { catalogNote: _note, ...payload } = item;
    void _note;
    assert.doesNotThrow(() => createAppSchema.parse(payload), `catalog item ${item.slug} failed schema`);
  }
});

test("FilePipelineStore uses writable /tmp path with explicit ephemeral notice on Vercel serverless", () => {
  const prevVercel = process.env.VERCEL;
  const prevDataFile = process.env.PIPELINE_DATA_FILE;
  try {
    process.env.VERCEL = "1";
    delete process.env.PIPELINE_DATA_FILE;
    const store = new FilePipelineStore();
    const diag = store.getDiagnostics();
    assert.equal(diag.location, "/tmp/fomoengine-pipeline-store.json");
    assert.match(diag.notice ?? "", /ephemeral/i);
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
    if (prevDataFile === undefined) delete process.env.PIPELINE_DATA_FILE;
    else process.env.PIPELINE_DATA_FILE = prevDataFile;
  }
});
