/**
 * Per-product truth, claim, and SEO guardrails.
 *
 * Keeps generated and edited how-to guides strictly aligned with each product's
 * verified public reality (e.g. RewardsPro's claims.toml + PR #300 contract
 * tests, TaxSorted's non-regulated-advice boundary, Cambridge TCG's no-EV-hype
 * discipline, and FOMOengine's PLEDGE.md).
 */

export interface BannedTermRule {
  pattern: RegExp;
  label: string;
  reason: string;
}

export interface RequiredDisclosureRule {
  id: string;
  /** Only enforced when the guide text matches this trigger (or always when null). */
  whenMatches: RegExp | null;
  mustMatch: RegExp;
  label: string;
  reason: string;
}

export interface UtmPolicy {
  utmSource: string;
  utmMedium: string;
  /** Substrings forbidden inside ANY utm_* value (e.g. Shopify App Store rules forbid "shopify"). */
  forbiddenUtmValueSubstrings: string[];
}

export interface ProductSeoPolicy {
  appSlug: string;
  productName: string;
  makerName: string;
  /** Canonical origin of the product's own website (when exported there). */
  siteOrigin: string;
  /** Base path for guides on the product's own site, with leading & trailing slash. */
  guidesBasePath: string;
  /** Canonical install or primary action URL. */
  primaryActionUrl: string;
  supportEmail: string | null;
  /** Default IndexNow host when exporting IndexNow payloads. */
  indexNowHost: string;
  bannedTerms: BannedTermRule[];
  requiredDisclosures: RequiredDisclosureRule[];
  utmPolicy: UtmPolicy;
  /** Short editorial voice guidance shown inside /hub. */
  editorialGuidance: string;
}

const DEFAULT_POLICY: Omit<ProductSeoPolicy, "appSlug" | "productName"> = {
  makerName: "Cambridge TCG Limited",
  siteOrigin: "https://fomoengine.io",
  guidesBasePath: "/guides/",
  primaryActionUrl: "https://fomoengine.io",
  supportEmail: null,
  indexNowHost: "fomoengine.io",
  bannedTerms: [
    {
      pattern: /\b(?:guaranteed rankings?|100%\s+guaranteed|instant millions?)\b/i,
      label: "Unverifiable outcome guarantee",
      reason: "How-to guides must explain real steps and tradeoffs, never promise guaranteed revenue or rankings.",
    },
    {
      pattern: /\[\[\s*NEEDS[^\]]*\]\]|\bTODO\b|\bTBD\b|\blorem ipsum\b/i,
      label: "Unfilled placeholder marker",
      reason: "Replace all draft placeholders before publishing or exporting.",
    },
  ],
  requiredDisclosures: [],
  utmPolicy: {
    utmSource: "fomoengine_guides",
    utmMedium: "organic_guide",
    forbiddenUtmValueSubstrings: [],
  },
  editorialGuidance:
    "Write click-by-click instructions verified against real code or documentation. Include prerequisites, honest limits, and zero dark patterns.",
};

export const PRODUCT_SEO_POLICIES: Record<string, ProductSeoPolicy> = {
  rewardspro: {
    appSlug: "rewardspro",
    productName: "RewardsPro",
    makerName: "Cambridge TCG Limited",
    siteOrigin: "https://rewardspro.io",
    guidesBasePath: "/guides/",
    primaryActionUrl: "https://apps.shopify.com/rewards-pro",
    supportEmail: "contact@rewardspro.io",
    indexNowHost: "rewardspro.io",
    bannedTerms: [
      ...DEFAULT_POLICY.bannedTerms,
      {
        pattern: /\bRewards Pro\b/,
        label: "Brand spelling drift ('Rewards Pro')",
        reason: "Use 'RewardsPro' (one word, matching rewardspro.io and PR #300 contract tests).",
      },
      {
        pattern: /\bfree forever\b/i,
        label: "Forbidden pricing promise ('free forever')",
        reason: "Say 'free to install' or 'no paid plans are offered today' instead of promising 'free forever'.",
      },
      {
        pattern: /\braffle\b/i,
        label: "Forbidden term ('raffle')",
        reason: "RewardsPro public copy must not mention raffles or unshipped prize draws.",
      },
      {
        pattern: /(?:\$39|\$149|\$499|\$29\/mo|\$79\/mo)/,
        label: "Retired or unshipped pricing tier",
        reason: "Live apps/rewards is currently $0/free to install; do not claim retired legacy tiers or unshipped Sprint 1 paid plans as live.",
      },
      {
        pattern: /\b(?:instant cashback|within seconds|immediately credited at checkout)\b/i,
        label: "Forbidden timing claim (claims.toml rp-paid-trigger)",
        reason: "A credit that fails to send is retried for up to 24 hours; avoid 'instant' or 'within seconds'.",
      },
    ],
    requiredDisclosures: [
      {
        id: "rp-merchant-funds-cashback",
        whenMatches: /\b(?:free|cost|pricing|cashback)\b/i,
        mustMatch: /you fund the cashback/i,
        label: "Merchant-funded cashback disclosure",
        reason:
          "PR #300 public-texts.contract.test.ts requires every RewardsPro guide mentioning cashback/cost to state clearly that 'you fund the cashback'.",
      },
    ],
    utmPolicy: {
      utmSource: "rewardspro_io",
      utmMedium: "website",
      forbiddenUtmValueSubstrings: ["shopify"],
    },
    editorialGuidance:
      "Match live apps/rewards code and PR #300 claims.toml strictly: one-word 'RewardsPro', cookieless UTMs with zero 'shopify' substring inside UTM values, state 'you fund the cashback', and never claim unshipped paid plans, points, Klaviyo built-in triggers, or instant payout timing.",
  },
  taxsorted: {
    appSlug: "taxsorted",
    productName: "TaxSorted.io",
    makerName: "Cambridge TCG Limited",
    siteOrigin: "https://taxsorted.io",
    guidesBasePath: "/guides/",
    primaryActionUrl: "https://taxsorted.io",
    supportEmail: null,
    indexNowHost: "taxsorted.io",
    bannedTerms: [
      ...DEFAULT_POLICY.bannedTerms,
      {
        pattern: /\b(?:certified tax advice|regulated accountant|replaces your accountant)\b/i,
        label: "Regulated-advice overclaim",
        reason: "TaxSorted provides plain-English informational software guidance, not regulated accountancy or legal tax advice.",
      },
    ],
    requiredDisclosures: [
      {
        id: "taxsorted-informational-only",
        whenMatches: /\b(?:hmrc|vat|sa100|ct600|tax return|filing)\b/i,
        mustMatch: /\b(?:informational|not regulated|verify.*hmrc|professional advice)\b/i,
        label: "Informational software boundary",
        reason: "UK tax guides must remind readers to verify figures against HMRC rules and that software guidance is not regulated tax advice.",
      },
    ],
    utmPolicy: {
      utmSource: "fomoengine_guides",
      utmMedium: "organic_guide",
      forbiddenUtmValueSubstrings: [],
    },
    editorialGuidance:
      "Lead with exact UK HMRC rules, entity distinctions (sole trader vs limited company vs VAT-registered), and honest software boundaries.",
  },
  cambridgetcg: {
    appSlug: "cambridgetcg",
    productName: "Cambridge TCG",
    makerName: "Cambridge TCG Limited",
    siteOrigin: "https://cambridgetcg.com",
    guidesBasePath: "/guides/",
    primaryActionUrl: "https://cambridgetcg.com",
    supportEmail: null,
    indexNowHost: "cambridgetcg.com",
    bannedTerms: [
      ...DEFAULT_POLICY.bannedTerms,
      {
        pattern: /\b(?:guaranteed profit|guaranteed pull|easy flip|guaranteed return)\b/i,
        label: "Speculative TCG hype claim",
        reason: "Cambridge TCG keeps pull rates, basis, sample sizes, and ranges honest without EV hype or guaranteed-profit promises.",
      },
    ],
    requiredDisclosures: [],
    utmPolicy: {
      utmSource: "fomoengine_guides",
      utmMedium: "organic_guide",
      forbiddenUtmValueSubstrings: [],
    },
    editorialGuidance:
      "State whether odds are publisher-disclosed or community-sampled, keep ranges as ranges, and separate hobby clarity from price speculation.",
  },
  agenttool: {
    appSlug: "agenttool",
    productName: "AgentTool",
    makerName: "Cambridge TCG Limited",
    siteOrigin: "https://agenttool.dev",
    guidesBasePath: "/guides/",
    primaryActionUrl: "https://agenttool.dev",
    supportEmail: null,
    indexNowHost: "agenttool.dev",
    bannedTerms: [
      ...DEFAULT_POLICY.bannedTerms,
      {
        pattern: /\b(?:proves consciousness|autonomous authority|bypasses sandbox)\b/i,
        label: "Agent authority boundary drift",
        reason: "Keep wake, memory, and local tooling strictly distinct from permissions, external authority, or consciousness claims.",
      },
    ],
    requiredDisclosures: [],
    utmPolicy: {
      utmSource: "fomoengine_guides",
      utmMedium: "organic_guide",
      forbiddenUtmValueSubstrings: [],
    },
    editorialGuidance:
      "Focus on copy-paste local workflows, explicit credential boundaries, and truthful capability limits.",
  },
  mindicraft: {
    appSlug: "mindicraft",
    productName: "Mindicraft Motif Drops",
    makerName: "Cambridge TCG Limited",
    siteOrigin: "https://fomoengine.io",
    guidesBasePath: "/guides/mindicraft/",
    primaryActionUrl: "https://fomoengine.io/offers/mindicraft-drop-01",
    supportEmail: null,
    indexNowHost: "fomoengine.io",
    bannedTerms: [...DEFAULT_POLICY.bannedTerms],
    requiredDisclosures: [],
    utmPolicy: {
      utmSource: "fomoengine_guides",
      utmMedium: "organic_guide",
      forbiddenUtmValueSubstrings: [],
    },
    editorialGuidance:
      "Explain deterministic reflection geometry and craft methods transparently; never claim live checkout before launch gates clear.",
  },
  "signal-rig": {
    appSlug: "signal-rig",
    productName: "Signal Rig",
    makerName: "Cambridge TCG Limited",
    siteOrigin: "https://signalrig.io",
    guidesBasePath: "/guides/",
    primaryActionUrl: "https://signalrig.io",
    supportEmail: null,
    indexNowHost: "signalrig.io",
    bannedTerms: [...DEFAULT_POLICY.bannedTerms],
    requiredDisclosures: [],
    utmPolicy: {
      utmSource: "fomoengine_guides",
      utmMedium: "organic_guide",
      forbiddenUtmValueSubstrings: [],
    },
    editorialGuidance:
      "Always disclose affiliate partner relationships and include concrete 'skip if' boundaries.",
  },
  "authenticity-shield": {
    appSlug: "authenticity-shield",
    productName: "FOMOengine — Attention Lab & Shield",
    makerName: "Cambridge TCG Limited",
    siteOrigin: "https://fomoengine.io",
    guidesBasePath: "/guides/authenticity-shield/",
    primaryActionUrl: "https://fomoengine.io/check",
    supportEmail: null,
    indexNowHost: "fomoengine.io",
    bannedTerms: [
      ...DEFAULT_POLICY.bannedTerms,
      {
        pattern: /\b(?:paid audit|book an audit|enterprise plan)\b/i,
        label: "Retired commercialization claim (PLEDGE.md)",
        reason: "FOMOengine's public Attention Lab and Authenticity Shield stay free, zero-tracking, and unpaywalled.",
      },
    ],
    requiredDisclosures: [],
    utmPolicy: {
      utmSource: "fomoengine_guides",
      utmMedium: "organic_guide",
      forbiddenUtmValueSubstrings: [],
    },
    editorialGuidance:
      "Uphold PLEDGE.md: no upsells, no fake urgency, preserve evidence distinctions and uncertainty.",
  },
};

export function getProductSeoPolicy(appSlug: string): ProductSeoPolicy {
  const existing = PRODUCT_SEO_POLICIES[appSlug];
  if (existing) return existing;
  return {
    ...DEFAULT_POLICY,
    appSlug,
    productName: appSlug,
    guidesBasePath: `/guides/${appSlug}/`,
  };
}

/**
 * Builds a clean, cookieless UTM-tagged CTA URL respecting the app's UTM hygiene rules.
 * Never leaks forbidden substrings (such as "shopify" for RewardsPro App Store links).
 */
export function buildGuideCtaUrl(opts: {
  appSlug: string;
  baseUrl: string;
  utmCampaign: string | null | undefined;
}): string {
  const policy = getProductSeoPolicy(opts.appSlug);
  const raw = opts.baseUrl.trim();
  if (!raw || raw.startsWith("/")) {
    return raw || policy.primaryActionUrl;
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return raw;
  }

  const campaign = (opts.utmCampaign || `guide_${opts.appSlug}`)
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "");

  // Scrub forbidden substrings from campaign value if caller passed a raw slug
  let safeCampaign = campaign || "guide_cta";
  for (const bad of policy.utmPolicy.forbiddenUtmValueSubstrings) {
    const escaped = bad.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    safeCampaign = safeCampaign
      .replace(new RegExp(escaped, "gi"), "")
      .replace(/__+/g, "_")
      .replace(/^_+|_+$/g, "");
  }
  if (!safeCampaign) safeCampaign = "guide_cta";

  if (!parsed.searchParams.has("utm_source")) {
    parsed.searchParams.set("utm_source", policy.utmPolicy.utmSource);
  }
  if (!parsed.searchParams.has("utm_medium")) {
    parsed.searchParams.set("utm_medium", policy.utmPolicy.utmMedium);
  }
  if (!parsed.searchParams.has("utm_campaign")) {
    parsed.searchParams.set("utm_campaign", safeCampaign);
  }

  return parsed.toString();
}
