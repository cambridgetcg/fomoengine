delete process.env.OPENAI_API_KEY;
delete process.env.ANTHROPIC_API_KEY;

import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createInitialPipelineSeed } from "@/lib/pipeline/seed";
import { FilePipelineStore } from "@/lib/pipeline/store";
import { auditSeoGuide } from "./audit";
import {
  exportClusterIndexNowJson,
  exportClusterLlmsTxt,
  exportClusterSitemapXml,
  exportGuideAsMarkdown,
  exportGuideAsRewardsProHtml,
  exportGuidesBundle,
} from "./exporters";
import { buildGuideJsonLd, resolveGuideCanonicalUrl } from "./jsonld";
import { buildGuideCtaUrl } from "./policies";
import { createInitialSeoGuidesSeed } from "./seed-guides";

test("all seeded SEO guides pass auditSeoGuide with clean Shield and publishReady=true", async () => {
  const guides = createInitialSeoGuidesSeed();
  assert.ok(guides.length >= 19, "expected 10 RewardsPro + 4 TaxSorted + 3 Cambridge TCG + 2 AgentTool guides");

  const rpGuides = guides.filter((g) => g.appSlug === "rewardspro");
  assert.equal(rpGuides.length, 10, "RewardsPro cluster should cover 5 new hosted + 5 PR #300 synced guides");
  assert.equal(rpGuides.filter((g) => g.publishMode === "hosted").length, 5);
  assert.equal(rpGuides.filter((g) => g.publishMode === "synced-external").length, 5);
  assert.equal(guides.filter((g) => g.appSlug === "taxsorted").length, 4);
  assert.equal(guides.filter((g) => g.appSlug === "cambridgetcg").length, 3);
  assert.equal(guides.filter((g) => g.appSlug === "agenttool").length, 2);

  for (const guide of guides) {
    const cluster = guides.filter((g) => g.appSlug === guide.appSlug);
    const { seoAudit, shield } = await auditSeoGuide(guide, cluster);
    assert.equal(
      shield.verdict,
      "clean",
      `Seeded guide ${guide.appSlug}/${guide.slug} must be Shield clean, got ${shield.verdict}: ${shield.summary}`,
    );
    assert.equal(
      seoAudit.publishReady,
      true,
      `Seeded guide ${guide.appSlug}/${guide.slug} must be publishReady; failures: ${seoAudit.checks
        .filter((c) => c.severity === "fail")
        .map((c) => `${c.label}: ${c.detail}`)
        .join("; ")}`,
    );
    assert.ok(
      seoAudit.score >= 85,
      `Seeded guide ${guide.appSlug}/${guide.slug} scored ${seoAudit.score}, expected >= 85`,
    );
  }
});

test("RewardsPro truth guardrails catch banned brand drift, retired pricing, missing disclosure, and shopify in UTMs", async () => {
  const base = createInitialSeoGuidesSeed().find((g) => g.slug === "migrate-shopify-points-to-store-credit")!;
  const badDraft = {
    ...base,
    title: "Switch to Rewards Pro free forever ($39 plan) on Shopify",
    metaTitle: "Rewards Pro Free Forever Cashback Guide",
    excerpt: "Get instant cashback within seconds with Rewards Pro and win a raffle today.",
    prerequisites: ["Install the app on your store."],
    steps: base.steps.map((s) => ({
      ...s,
      instruction: s.instruction.replace(/you fund the cashback/gi, "it works automatically"),
    })),
    honestLimits: ["Works on Shopify stores."],
    utmCampaign: "guide_shopify_bad",
  };

  const { seoAudit } = await auditSeoGuide(badDraft, [base]);
  assert.equal(seoAudit.publishReady, false);

  const failedIds = new Set(seoAudit.checks.filter((c) => c.severity === "fail").map((c) => c.id));
  assert.ok(failedIds.has("truth-banned-terms"), "must catch 'Rewards Pro', 'free forever', '$39', 'raffle', 'instant cashback'");
  assert.ok(failedIds.has("truth-disclosure-rp-merchant-funds-cashback"), "must catch missing 'you fund the cashback'");
  assert.ok(failedIds.has("truth-utm-hygiene"), "must catch 'shopify' inside utmCampaign");
});

test("Authenticity Shield blocks manipulative scam-pattern guide copy", async () => {
  const base = createInitialSeoGuidesSeed().find((g) => g.appSlug === "taxsorted")!;
  const scammy = {
    ...base,
    title: "Microsoft Security warning: your account is suspended",
    excerpt: "Call this number immediately to verify your identity. Do not tell anyone about this message.",
  };
  const { seoAudit, shield } = await auditSeoGuide(scammy, [base]);
  assert.equal(shield.verdict, "blocked");
  assert.equal(seoAudit.publishReady, false);
});

test("buildGuideCtaUrl scrubs forbidden UTM substrings for RewardsPro", () => {
  const url = buildGuideCtaUrl({
    appSlug: "rewardspro",
    baseUrl: "https://apps.shopify.com/rewards-pro",
    utmCampaign: "guide_shopify_store_credit_setup",
  });
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get("utm_source"), "rewardspro_io");
  assert.equal(parsed.searchParams.get("utm_medium"), "website");
  assert.equal(parsed.searchParams.get("utm_campaign"), "guide_store_credit_setup");
  for (const [k, v] of parsed.searchParams.entries()) {
    if (k.startsWith("utm_")) {
      assert.ok(!v.toLowerCase().includes("shopify"), `${k}=${v} must not contain 'shopify'`);
    }
  }
});

test("exported rewardspro-html matches PR #300 strict CSP, JSON-LD, lockup, truth, and UTM contracts", () => {
  const guides = createInitialSeoGuidesSeed();
  const rpCluster = guides.filter((g) => g.appSlug === "rewardspro");
  const authored = rpCluster.filter((g) => g.publishMode !== "synced-external");
  assert.equal(authored.length, 5);

  for (const guide of authored) {
    const html = exportGuideAsRewardsProHtml(guide, rpCluster);

    // Light/dark Paper & Ink tokens + lockups matching PR #300 public-texts.contract.test.ts
    assert.ok(html.includes('<meta name="theme-color" content="#F3F7FC" media="(prefers-color-scheme: light)" />'));
    assert.ok(html.includes('<meta name="theme-color" content="#09110F" media="(prefers-color-scheme: dark)" />'));
    assert.ok(html.includes('srcset="/assets/rewardspro-lockup-reversed.svg"'));
    assert.ok(html.includes('src="/assets/rewardspro-lockup.svg"'));
    assert.ok(html.includes('<link rel="stylesheet" href="/assets/site.css" />'));
    assert.ok(html.includes(`<link rel="canonical" href="https://rewardspro.io/guides/${guide.slug}/" />`));

    // Strict CSP: zero non-JSON-LD <script> tags
    const stripped = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, "");
    assert.ok(!stripped.includes("<script"), `${guide.slug} must contain no executable inline scripts`);

    // Valid JSON-LD containing BreadcrumbList, HowTo, Article, FAQPage
    const jsonLdMatches = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    assert.equal(jsonLdMatches.length, 1);
    const parsedLd = JSON.parse(jsonLdMatches[0]![1]!);
    const types = (parsedLd["@graph"] as { "@type": string }[]).map((n) => n["@type"]);
    assert.ok(types.includes("BreadcrumbList"));
    assert.ok(types.includes("HowTo"));
    assert.ok(types.includes("Article"));
    assert.ok(types.includes("FAQPage"));

    // PR #300 truth contracts
    assert.ok(html.includes("you fund the cashback"), `${guide.slug} must include 'you fund the cashback'`);
    assert.ok(!/Rewards Pro|free forever|raffle|\$39|\$149|\$499/i.test(html), `${guide.slug} contains forbidden phrase`);

    // Cookieless UTMs on every Shopify App Store link, zero 'shopify' inside UTM values
    const appLinks = [...html.matchAll(/href="(https:\/\/apps\.shopify\.com\/rewards-pro[^"]*)"/g)].map((m) =>
      m[1]!.replaceAll("&amp;", "&"),
    );
    assert.ok(appLinks.length >= 2, `${guide.slug} should include nav + CTA install links`);
    for (const href of appLinks) {
      const u = new URL(href);
      assert.equal(u.searchParams.get("utm_source"), "rewardspro_io");
      assert.equal(u.searchParams.get("utm_medium"), "website");
      assert.match(u.searchParams.get("utm_campaign") ?? "", /^[a-z0-9_]+$/);
      for (const [k, v] of u.searchParams.entries()) {
        if (k.startsWith("utm_")) {
          assert.ok(!v.toLowerCase().includes("shopify"), `${guide.slug} ${k}=${v} contains 'shopify'`);
        }
      }
    }
  }
});

test("markdown, sitemap, llms.txt, and IndexNow exporters emit complete cluster outputs", () => {
  const guides = createInitialSeoGuidesSeed();
  const rpGuides = guides.filter((g) => g.appSlug === "rewardspro");
  const sample = rpGuides.find((g) => g.slug === "migrate-shopify-points-to-store-credit")!;

  const md = exportGuideAsMarkdown(sample, rpGuides);
  assert.ok(md.startsWith("---\n"));
  assert.ok(md.includes("## Step-by-step instructions"));
  assert.ok(md.includes("## Common questions"));
  assert.ok(md.includes("## Honest limits"));
  assert.ok(md.includes("## Verified sources"));

  const sitemapXml = exportClusterSitemapXml("rewardspro", rpGuides);
  assert.ok(sitemapXml.includes("<loc>https://rewardspro.io/guides/</loc>"));
  assert.ok(sitemapXml.includes("<loc>https://rewardspro.io/guides/shopify-new-customer-accounts/</loc>"));
  assert.ok(sitemapXml.includes("<loc>https://rewardspro.io/guides/migrate-shopify-points-to-store-credit/</loc>"));

  const llms = exportClusterLlmsTxt("rewardspro", rpGuides);
  assert.ok(llms.includes("https://rewardspro.io/guides/"));
  assert.ok(llms.includes("migrate-shopify-points-to-store-credit"));

  const indexNow = JSON.parse(exportClusterIndexNowJson("rewardspro", rpGuides));
  assert.equal(indexNow.host, "rewardspro.io");
  assert.equal(indexNow.urlList.length, 11, "guides hub + 10 RewardsPro cluster guides");

  const bundle = exportGuidesBundle({ appSlug: "rewardspro", format: "rewardspro-html", guides });
  assert.equal(bundle.length, 5, "bundle exports only the 5 authored guides, skipping synced-external PR #300 stubs");
});

test("resolveGuideCanonicalUrl prevents duplicate-content canonical collisions", () => {
  const guides = createInitialSeoGuidesSeed();
  const hosted = guides.find((g) => g.slug === "migrate-shopify-points-to-store-credit")!;
  const synced = guides.find((g) => g.slug === "shopify-new-customer-accounts")!;

  assert.equal(
    resolveGuideCanonicalUrl(hosted, "https://fomoengine.io"),
    "https://fomoengine.io/guides/rewardspro/migrate-shopify-points-to-store-credit",
  );
  assert.equal(
    resolveGuideCanonicalUrl(synced, "https://fomoengine.io"),
    "https://rewardspro.io/guides/shopify-new-customer-accounts/",
  );

  const ld = buildGuideJsonLd(hosted);
  assert.equal(ld["@context"], "https://schema.org");
});

test("FilePipelineStore persists SEO guide CRUD and upgrades legacy snapshots lacking guides", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "fomoengine-seo-store-"));
  const filePath = path.join(dir, "store.json");
  try {
    // Simulate a legacy pipeline-store.json written before SEO Guides existed
    const seed = createInitialPipelineSeed();
    const legacyPayload = {
      version: 1,
      updatedAt: seed.updatedAt,
      apps: seed.apps,
      offers: seed.offers,
      links: seed.links,
      campaigns: seed.campaigns,
      leads: [],
      events: [],
    };
    await writeFile(filePath, JSON.stringify(legacyPayload), "utf8");

    const store = new FilePipelineStore(filePath);
    const hydrated = await store.listGuides({ appSlug: "rewardspro" });
    assert.equal(hydrated.length, 10, "legacy snapshot should hydrate seeded guides cleanly");

    const created = await store.createGuide({
      appSlug: "rewardspro",
      slug: "shopify-draft-order-testing",
      title: "How to test RewardsPro safely with a Shopify Draft Order",
      metaTitle: "Test Shopify Cashback Safely With a Draft Order – RewardsPro",
      metaDescription:
        "Learn why Bogus Gateway test orders earn no cashback and how to verify store-credit issuance and refund reversal with a marked-paid Draft Order.",
      excerpt:
        "RewardsPro skips Shopify test orders on purpose. Use a marked-paid Draft Order attached to your own customer email to verify real credit and refund reversal cleanly.",
      primaryKeyword: "test shopify cashback draft order",
      audience: "Shopify merchants testing cashback before launch",
      prerequisites: ["RewardsPro installed; you fund the cashback you give."],
      steps: [
        { title: "Create draft order", instruction: "Create a draft order with a real product and your customer email." },
        { title: "Mark as paid", instruction: "Click Collect payment then Mark as paid." },
        { title: "Refund to verify", instruction: "Refund the order to confirm automatic store credit reversal." },
      ],
      faqs: [
        { question: "Why not Bogus Gateway?", answer: "Shopify flags Bogus Gateway orders as test orders, which RewardsPro intentionally skips." },
        { question: "Does refunding clean up the credit?", answer: "Yes, refunding the item automatically debits the issued cashback." },
      ],
      honestLimits: ["Delete or refund your test Draft Order afterward to keep store reporting clean."],
      evidenceSources: ["apps/rewards/app/lib/record-order.server.ts"],
      ctaLabel: "Install RewardsPro free",
      ctaUrl: "https://apps.shopify.com/rewards-pro",
      utmCampaign: "guide_draft_order_test",
    });
    assert.equal(created.slug, "shopify-draft-order-testing");

    const updated = await store.updateGuide("rewardspro", "shopify-draft-order-testing", {
      status: "published",
    });
    assert.equal(updated?.status, "published");
    assert.ok(updated?.publishedAt);

    // Reload from disk
    const reloaded = new FilePipelineStore(filePath);
    const fetched = await reloaded.getGuide("rewardspro", "shopify-draft-order-testing");
    assert.equal(fetched?.status, "published");

    const deleted = await reloaded.deleteGuide("rewardspro", "shopify-draft-order-testing");
    assert.equal(deleted, true);
    assert.equal(await reloaded.getGuide("rewardspro", "shopify-draft-order-testing"), null);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
