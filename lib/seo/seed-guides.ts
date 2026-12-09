/**
 * Verified initial how-to guide corpus for the SEO Guide Engine.
 *
 * Starting flagship vertical: RewardsPro (10-guide cluster):
 *  - 5 new code-verified Shopify store-owner how-to guides (hosted immediately
 *    and 1-click exportable to rewardspro.io static HTML after PR #300 merges).
 *  - 5 synced index records for the Nuance PR #300 guides so the full 10-guide
 *    topic cluster stays cross-linked with zero duplicate-content cannibalization.
 *
 * Plus 3 starter high-intent guides across TaxSorted, Cambridge TCG, and
 * AgentTool proving multi-product architecture from day one.
 *
 * Every factual claim is grounded in live repository code (apps/rewards,
 * taxsorted.io, cambridgetcg-pulls-seo, agenttool) and checked by auditSeoGuide().
 */
import type { SeoGuideRecord } from "./types";

const SEED_TS = "2026-12-09T22:30:00.000Z";
const VERIFIED_DATE = "2026-12-09";

export function createInitialSeoGuidesSeed(): SeoGuideRecord[] {
  return [
    // =========================================================================
    // REWARDSPRO — 5 NEW CODE-VERIFIED HOW-TO GUIDES (NON-OVERLAPPING WITH PR #300)
    // =========================================================================
    {
      id: "guide_rp_migrate_points",
      slug: "migrate-shopify-points-to-store-credit",
      appSlug: "rewardspro",
      title: "How to migrate from a Shopify points app to native store-credit cashback",
      shortTitle: "Migrate from points to store credit",
      metaTitle: "Migrate Shopify Points App to Native Store-Credit Cashback",
      metaDescription:
        "Step-by-step guide to switching from a paid Shopify points app to native store-credit cashback without double-rewarding orders or angering loyal buyers.",
      excerpt:
        "Switching from a points-and-coupon loyalty app to native Shopify store credit removes discount-code friction and monthly app fees. Follow this clean cutover sequence using RewardsPro's 12-month order import so repeat buyers land in the right VIP tier on day one.",
      category: "migration",
      intent: "commercial-comparison",
      difficulty: "intermediate",
      estimatedMinutes: 15,
      primaryKeyword: "migrate shopify points to store credit",
      secondaryKeywords: [
        "replace shopify points app with store credit",
        "shopify native store credit loyalty migration",
        "switch from smile or yotpo to store credit",
      ],
      audience: "Shopify store owners moving away from points apps to native Shopify store credit",
      publishMode: "hosted",
      status: "published",
      canonicalUrl: null,
      sourceRef: "Cambridge-TCG-monorepo apps/rewards (import.server.ts, record-order.server.ts)",
      prerequisites: [
        "Shopify New Customer Accounts and Shopify Store credit turned on under Settings → Customer accounts so buyers can spend store credit at checkout.",
        "A clear sunset date for your existing points app (for example, 30 days notice to redeem existing points into coupons).",
        "Your gross-margin budget decided: RewardsPro is free to install with no paid plans offered today, and you fund the cashback you give.",
      ],
      steps: [
        {
          title: "Export active balances from your existing points app",
          adminPath: "Apps → [Current points app] → Customers / Export",
          instruction:
            "Before turning anything off, export a CSV of customers who hold meaningful unredeemed points. Decide whether to let shoppers redeem those points into coupons during a 30-day sunset window, or convert high-value balances manually into Shopify Store credit under Customers → [Customer] → Store credit.",
          tip: "Keep your migration message plain and generous: tell customers their remaining points stay usable until a fixed date, and all future paid orders will earn automatic store credit straight at checkout.",
        },
        {
          title: "Install RewardsPro and leave cashback switched off during import",
          adminPath: "Apps → RewardsPro → Home",
          instruction:
            "Install RewardsPro from the Shopify App Store. Cashback starts switched off so no store credit goes out while you finish setting up tiers. RewardsPro automatically imports up to 12 months of past paid orders (or 60 days if full order history access is unavailable) purely to calculate existing buyers' spend totals for VIP tier placement.",
          verify: "Confirm imported past orders appear in RewardsPro with zero backdated cashback issued.",
        },
        {
          title: "Map your old VIP levels to spend-based cashback tiers",
          adminPath: "Apps → RewardsPro → Tiers",
          instruction:
            "Create whole-percent tiers from 0% to 100% under Tiers, using minimum spend in your store's primary currency. Choose whether Spend counted over uses Last 12 months (the default) or All time. If you previously gave perks only to repeat buyers, set your starting tier (Everyone) to 0% and place cashback rates on higher tiers.",
          tip: "Because imported orders count toward spend immediately, loyal customers from the last 12 months step straight into their matching tier without losing status.",
        },
        {
          title: "Prevent double-earning at cutover time",
          adminPath: "Online Store → Themes → Customize → App embeds",
          instruction:
            "At your chosen cutover hour, disable earning rules in your old points app first, switch off the old points launcher under Theme Editor → App embeds, then turn on the RewardsPro storefront widget embed and switch cashback On inside RewardsPro. Leaving both earning systems on at the same time would double-reward the same paid order.",
          verify: "Place a marked-paid Draft Order attached to your own customer email and check Apps → RewardsPro → Orders to confirm a single Issued cashback entry.",
        },
        {
          title: "Uninstall the old points app after your sunset window closes",
          adminPath: "Settings → Apps and sales channels",
          instruction:
            "Once your points sunset date passes and any legacy discount codes expire, uninstall the old points app cleanly and remove any leftover theme snippets it added. Native Shopify store credit issued by RewardsPro lives directly in Shopify's own customer store-credit ledger rather than inside a third-party database.",
        },
      ],
      faqs: [
        {
          question: "Do imported past orders earn backdated store-credit cashback when I install RewardsPro?",
          answer:
            "No. Past paid orders imported at install (up to 12 months of history) are used only to place returning buyers into the right VIP tier. They never generate backdated store credit, so your balance sheet stays completely predictable.",
        },
        {
          question: "Will customers lose store credit if I change tiers or uninstall RewardsPro later?",
          answer:
            "No. Store credit is written directly to each customer's native Shopify store-credit account. Adjusting tier thresholds affects future orders only, and uninstalling RewardsPro leaves every customer's existing Shopify store-credit balance untouched.",
        },
        {
          question: "Can customers combine old points coupon codes with native store credit during the transition?",
          answer:
            "Because native Shopify store credit works as a checkout payment method rather than a discount code, shoppers can apply an existing discount code and still pay the remaining balance with store credit. Note that RewardsPro calculates cashback on product price after discounts, minus anything paid with store credit or gift cards.",
        },
      ],
      honestLimits: [
        "RewardsPro does not import points balances from Smile, Yotpo, or LoyaltyLion automatically; manual credit adjustments happen inside Shopify Admin on each customer's Store credit card.",
        "Each RewardsPro tier has one store-wide cashback rate with no per-product, per-collection, or per-channel exclusions.",
        "Shoppers must sign in with Shopify's new customer accounts or Shop Pay to spend store credit at checkout (legacy customer accounts cannot spend native store credit).",
      ],
      evidenceSources: [
        "apps/rewards/app/lib/import.server.ts",
        "apps/rewards/app/lib/record-order.server.ts",
        "apps/rewards/app/admin/words.ts",
        "apps/rewardspro/marketing/claims.toml",
      ],
      relatedSlugs: [
        "store-credit-vs-points-shopify",
        "shopify-new-customer-accounts",
        "shopify-store-credit-cashback-setup",
        "shopify-theme-app-embeds",
      ],
      ctaLabel: "Install RewardsPro free on Shopify",
      ctaUrl: "https://apps.shopify.com/rewards-pro",
      offerSlug: "rewardspro-loyalty",
      linkSlug: "rewardspro-install",
      utmCampaign: "guide_migrate_points_credit",
      shieldVerdict: "clean",
      shieldFlagCount: 0,
      shieldSummary: null,
      shieldSnapshot: null,
      seoScore: 0,
      seoAuditSnapshot: null,
      verifiedAsOf: VERIFIED_DATE,
      publishedAt: SEED_TS,
      createdAt: SEED_TS,
      updatedAt: SEED_TS,
    },
    {
      id: "guide_rp_markets_multicurrency",
      slug: "shopify-markets-multi-currency-store-credit",
      appSlug: "rewardspro",
      title: "How to run Shopify Markets multi-currency store-credit cashback cleanly",
      shortTitle: "Markets & multi-currency credit",
      metaTitle: "Shopify Markets Multi-Currency Store-Credit Cashback Guide",
      metaDescription:
        "Learn how Shopify keeps separate store-credit balances per currency, how presentment-currency cashback and shop-currency tiers work, and avoid checkout surprises.",
      excerpt:
        "Selling across the UK, EU, US, Canada, or Australia with Shopify Markets introduces an important quirk: Shopify holds one native store-credit balance per currency. Here is how RewardsPro calculates presentment-currency cashback, tracks tier spend in your shop currency, and handles international refunds.",
      category: "how-to",
      intent: "how-to",
      difficulty: "intermediate",
      estimatedMinutes: 8,
      primaryKeyword: "shopify markets multi currency store credit",
      secondaryKeywords: [
        "shopify store credit different currency checkout",
        "shopify presentment currency cashback",
        "international loyalty store credit shopify markets",
      ],
      audience: "International Shopify merchants running Shopify Markets across two or more currencies",
      publishMode: "hosted",
      status: "published",
      canonicalUrl: null,
      sourceRef: "Cambridge-TCG-monorepo apps/rewards (order-facts.ts, app.customers.$id.tsx)",
      prerequisites: [
        "Shopify Markets enabled with local presentment currencies configured in Settings → Markets.",
        "Shopify New Customer Accounts and Store credit enabled so international customers can sign in and see their balance at checkout.",
        "RewardsPro installed with at least one tier configured (RewardsPro is free to install; you fund the cashback you give).",
      ],
      steps: [
        {
          title: "Understand the split between shop currency (tiers) and presentment currency (cashback)",
          adminPath: "Apps → RewardsPro → Tiers",
          instruction:
            "When you create VIP tier minimums in RewardsPro, every threshold is set in your store's primary shop currency. When an international customer pays in EUR or USD, RewardsPro counts the shop-currency equivalent toward their VIP tier spend, while issuing the cashback store credit itself in the exact presentment currency the buyer paid in.",
          tip: "This keeps tier ladders consistent across every market without requiring separate manual FX conversions for each country.",
        },
        {
          title: "Check live per-currency balances on the buyer panel",
          adminPath: "Apps → RewardsPro → Customers → [Buyer]",
          instruction:
            "Open any international customer inside RewardsPro to view their live store-credit balance read fresh from Shopify, displayed one line per currency. If a customer bought once in GBP and once in EUR, both balances appear separately rather than being merged into one converted figure.",
          verify: "Click Open the buyer in Shopify to inspect Shopify's native Store credit card and confirm the same per-currency balances match.",
        },
        {
          title: "Explain currency-specific redemption clearly in your store FAQ",
          adminPath: "Online Store → Pages / FAQ",
          instruction:
            "Shopify only lets a signed-in buyer spend store credit when their checkout currency matches the currency of that balance. Add one plain sentence to your storefront FAQ explaining that credit earned on a EUR order spends on future EUR checkouts, and credit earned on a GBP order spends on GBP checkouts.",
          tip: "If a loyal customer permanently relocates to a new country, you can debit their old-currency balance and credit the equivalent amount in their new currency directly from Shopify Admin → Customers → [Customer] → Store credit.",
        },
        {
          title: "Verify how multi-currency refunds reverse store credit",
          adminPath: "Apps → RewardsPro → Orders → [Order]",
          instruction:
            "When you refund items on an international order, RewardsPro calculates the proportional take-back in the order's presentment currency and debits only that currency's store-credit account—never touching balances held in a different currency and never driving any balance below zero.",
          verify: "Check the order detail panel after a refund to confirm status Taken back (or Not taken back if the customer already spent the credit).",
        },
      ],
      faqs: [
        {
          question: "Why can't my international customer see their store credit at checkout?",
          answer:
            "Check two things first: the buyer must be signed in with Shopify's new customer accounts or Shop Pay, and their selected country/currency selector at checkout must match the currency in which the store credit was issued. A GBP credit balance will not appear during a USD checkout.",
        },
        {
          question: "Can I set different cashback percentage rates per Shopify Market today?",
          answer:
            "Not in the current live release of RewardsPro. Each tier applies one whole-percent cashback rate across all markets, calculated on product value after discounts (excluding shipping, duties, tips, gift cards bought, and any amount paid with store credit or gift cards).",
        },
        {
          question: "Do customs duties or international shipping earn cashback?",
          answer:
            "No. RewardsPro excludes shipping, duties, tips, and gift cards bought from the cashback base, so cross-border shipping costs and duties never inflate your cashback liability.",
        },
      ],
      honestLimits: [
        "Shopify itself enforces strict currency isolation on native store-credit accounts; RewardsPro cannot automatically convert EUR store credit into GBP at checkout.",
        "If Shopify's live balance endpoint times out when viewing a buyer panel, RewardsPro displays 'Shows at checkout' rather than showing a stale cached number.",
        "For Shopify stores created on or after 12 May 2025, Shopify charges third-party transaction fees on the portion of an order paid with store credit.",
      ],
      evidenceSources: [
        "apps/rewards/app/lib/order-facts.ts",
        "apps/rewards/app/routes/app.customers.$id.tsx",
        "apps/rewards/app/admin/words.ts",
        "apps/rewardspro/marketing/claims.toml",
      ],
      relatedSlugs: [
        "shopify-store-credit-refunds-and-fees",
        "shopify-store-credit-cashback-setup",
        "shopify-cashback-order-troubleshooting",
      ],
      ctaLabel: "Install RewardsPro free on Shopify",
      ctaUrl: "https://apps.shopify.com/rewards-pro",
      offerSlug: "rewardspro-loyalty",
      linkSlug: "rewardspro-install",
      utmCampaign: "guide_markets_multicurrency",
      shieldVerdict: "clean",
      shieldFlagCount: 0,
      shieldSummary: null,
      shieldSnapshot: null,
      seoScore: 0,
      seoAuditSnapshot: null,
      verifiedAsOf: VERIFIED_DATE,
      publishedAt: SEED_TS,
      createdAt: SEED_TS,
      updatedAt: SEED_TS,
    },
    {
      id: "guide_rp_vip_zero_base",
      slug: "shopify-vip-only-cashback-margin-playbook",
      appSlug: "rewardspro",
      title: "How to run a VIP-only Shopify cashback programme with a 0% base tier",
      shortTitle: "VIP-only 0% base cashback",
      metaTitle: "VIP-Only Shopify Cashback Programme: 0% Base Tier Guide",
      metaDescription:
        "Protect first-order margin by setting your Shopify base tier to 0% cashback and rewarding repeat buyers automatically once they pass your spend threshold.",
      excerpt:
        "If paid acquisition or welcome discounts already squeeze your first-order margin, paying cashback on order one can hurt profitability. Setting your starting tier to 0% lets every paid order count toward VIP spend while reserving store-credit cashback strictly for proven repeat customers.",
      category: "playbook",
      intent: "how-to",
      difficulty: "beginner",
      estimatedMinutes: 7,
      primaryKeyword: "shopify vip only cashback 0 percent base tier",
      secondaryKeywords: [
        "protect margin shopify loyalty cashback",
        "shopify repeat buyer vip tiers",
        "lock customer vip tier shopify",
      ],
      audience: "Margin-conscious Shopify merchants with high first-order acquisition cost",
      publishMode: "hosted",
      status: "published",
      canonicalUrl: null,
      sourceRef: "Cambridge-TCG-monorepo apps/rewards (app.tiers.tsx, app.customers.$id.tsx)",
      prerequisites: [
        "Your average order value (AOV) and gross margin percentage after shipping and payment fees.",
        "RewardsPro installed on your Shopify store (RewardsPro is free to install; you fund the cashback you give).",
        "New Customer Accounts and Store credit switched on in Shopify Admin.",
      ],
      steps: [
        {
          title: "Set the Everyone base tier to 0% cashback",
          adminPath: "Apps → RewardsPro → Tiers",
          instruction:
            "Create or edit your lowest tier (Everyone, minimum spend 0) and set its cashback rate to 0%. First-time buyers do not earn store credit on their initial order, but their paid product spend still counts toward unlocking your first paying VIP tier.",
          tip: "This prevents double-subsidising customers who already arrived via a 10% welcome discount or paid ad click.",
        },
        {
          title: "Choose your VIP unlock threshold just above one typical order",
          adminPath: "Apps → RewardsPro → Tiers → Add tier",
          instruction:
            "Set your first paying tier (for example, Regular or Silver) slightly above your store's median first order so customers unlock it on their second purchase or on a high-basket first order. Remember that each paid order earns the rate of the tier the buyer held before that order; crossing the threshold promotes them for all subsequent paid orders.",
          verify: "After saving, wait for the tier update banner on the Tiers page to finish placing existing buyers from your 12-month order history.",
        },
        {
          title: "Pick Last 12 months vs All time spend window deliberately",
          adminPath: "Apps → RewardsPro → Tiers → Spend counted over",
          instruction:
            "Keep Last 12 months if you sell replenishment goods (coffee, skincare, supplements, pet food) where staying VIP should reflect recent repeat buying. Switch to All time if you sell higher-ticket durable goods or collectibles where loyal buyers order once or twice a year.",
        },
        {
          title: "Lock wholesale friends, ambassadors, or top buyers manually when needed",
          adminPath: "Apps → RewardsPro → Customers → [Buyer]",
          instruction:
            "Open any specific customer inside RewardsPro, choose their tier in Lock to a tier, and click Lock. Locked buyers stay at that tier regardless of spend window changes until you click Return to automatic (or delete that tier).",
          verify: "Confirm the buyer panel displays their locked tier badge and hides automatic spend progress while locked.",
        },
      ],
      faqs: [
        {
          question: "Does a 0% first order still help a customer unlock VIP tiers?",
          answer:
            "Yes. Every paid order's qualifying product spend (after discounts, excluding shipping, duties, tips, and gift cards bought) counts toward tier spend even when the Everyone tier pays 0% cashback.",
        },
        {
          question: "How do I test a 0% base tier without spending over my threshold?",
          answer:
            "Create one small marked-paid Draft Order attached to your own customer profile so your profile appears in Apps → RewardsPro → Customers, lock your profile to your paying VIP tier, then create a second marked-paid Draft Order to verify real store-credit issuance and refund take-back.",
        },
        {
          question: "Why is store credit safer for margin than a percentage discount code?",
          answer:
            "A 5% discount reduces cash collected today whether or not the shopper returns. A 5% store-credit reward costs you nothing unless the shopper comes back for a second purchase, and store credit spent on that second order does not earn fresh cashback on itself.",
        },
      ],
      honestLimits: [
        "Make sure your storefront banner accurately describes the VIP threshold—never tell first-time shoppers they earn cashback on order one when Everyone is set to 0%.",
        "Tier changes trigger an automatic tier pass (up to 25 seconds immediately, finished by the nightly sweep for large stores), so very large customer lists may take until the next pass to reflect new thresholds.",
        "If you delete a tier that has locked buyers, those locks are cleared cleanly and affected buyers return to automatic placement.",
      ],
      evidenceSources: [
        "apps/rewards/app/routes/app.tiers.tsx",
        "apps/rewards/app/routes/app.customers.$id.tsx",
        "apps/rewardspro/marketing/claims.toml",
      ],
      relatedSlugs: [
        "shopify-store-credit-cashback-setup",
        "store-credit-vs-points-shopify",
        "migrate-shopify-points-to-store-credit",
      ],
      ctaLabel: "Install RewardsPro free on Shopify",
      ctaUrl: "https://apps.shopify.com/rewards-pro",
      offerSlug: "rewardspro-loyalty",
      linkSlug: "rewardspro-install",
      utmCampaign: "guide_vip_zero_base",
      shieldVerdict: "clean",
      shieldFlagCount: 0,
      shieldSummary: null,
      shieldSnapshot: null,
      seoScore: 0,
      seoAuditSnapshot: null,
      verifiedAsOf: VERIFIED_DATE,
      publishedAt: SEED_TS,
      createdAt: SEED_TS,
      updatedAt: SEED_TS,
    },
    {
      id: "guide_rp_gdpr_uninstall",
      slug: "shopify-store-credit-gdpr-data-requests-uninstall",
      appSlug: "rewardspro",
      title: "How to handle Shopify GDPR customer data requests, audits, and clean uninstalls",
      shortTitle: "GDPR requests & clean uninstall",
      metaTitle: "Shopify Store-Credit GDPR Data Requests & Clean Uninstall Guide",
      metaDescription:
        "Complete walkthrough for UK and EU Shopify merchants handling customer data requests, privacy audits, CSV exports, and uninstalling a store-credit app safely.",
      excerpt:
        "Before installing any loyalty app, UK and EU store owners need clear answers on customer PII, GDPR Subject Access Requests, and vendor lock-in. Here is exactly what RewardsPro stores, how to download a customer data report in Shopify Admin, and what happens if you uninstall.",
      category: "compliance",
      intent: "informational",
      difficulty: "beginner",
      estimatedMinutes: 6,
      primaryKeyword: "shopify loyalty app gdpr data request uninstall store credit",
      secondaryKeywords: [
        "shopify customers data_request download report",
        "does uninstalling loyalty app delete shopify store credit",
        "cookieless shopify loyalty widget privacy",
      ],
      audience: "UK and EU Shopify merchants reviewing privacy, GDPR workflows, and exit safety",
      publishMode: "hosted",
      status: "published",
      canonicalUrl: null,
      sourceRef: "Cambridge-TCG-monorepo apps/rewards (app.settings.privacy.tsx, erasure.server.ts)",
      prerequisites: [
        "Access to Shopify Admin with permission to view Customers and Apps.",
        "Familiarity with your store's privacy policy and UK/EU GDPR response timeline (30 days).",
        "RewardsPro is free to install (you fund the cashback you give) and stores no customer names, emails, phone numbers, or postal addresses in its own database.",
      ],
      steps: [
        {
          title: "Verify what customer data stays inside Shopify vs RewardsPro",
          adminPath: "Apps → RewardsPro → Settings",
          instruction:
            "RewardsPro stores only numeric Shopify IDs, order amounts, tier assignments, and append-only cashback ledger entries. Customer names are fetched live from Shopify when you open the admin UI and are never persisted. The storefront widget sets zero cookies, and RewardsPro sends no emails itself unless you switch on Shopify's own store-credit notification.",
        },
        {
          title: "Download a customer GDPR data report when Shopify sends a request",
          adminPath: "Apps → RewardsPro → Settings → Customer data requests",
          instruction:
            "When a buyer requests their personal data in Shopify Admin, Shopify delivers a customers/data_request webhook to RewardsPro and a banner appears on Home. Open Settings → Customer data requests and click Download to generate customer-data-request.json live from the buyer's ledger rows, then include that file in your response to the customer within 30 days.",
          tip: "Each report remains downloadable for 45 days from receipt. Downloading clears the pending banner on Home automatically.",
          verify: "Confirm the row status updates to Downloaded with the date stamp.",
        },
        {
          title: "Export your store's customer tier list for internal audits",
          adminPath: "Apps → RewardsPro → Customers → Export",
          instruction:
            "Use the Export button on Customers when reconciling loyalty tiers with accounting or preparing a backup. If you applied a broad search filter that matches more buyers than Shopify returns in one search call, clear the filter and export the full customer list instead.",
        },
        {
          title: "Understand what happens when you uninstall RewardsPro",
          adminPath: "Settings → Apps and sales channels → RewardsPro → Uninstall",
          instruction:
            "Uninstalling immediately stops new cashback payouts and automatic refund take-backs, while every customer's existing store credit remains intact inside Shopify's native customer store-credit ledger. Forty-eight hours after uninstall, Shopify delivers shop/redact and RewardsPro permanently purges your store's merchant rows, ledger, and sessions in a single transaction (unless you reinstalled in the meantime).",
          verify: "Remember to disable or remove the RewardsPro App Embed toggle in Theme Editor if you no longer plan to display balances on the storefront.",
        },
      ],
      faqs: [
        {
          question: "What happens when a customer asks to be erased via Shopify customers/redact?",
          answer:
            "RewardsPro blanks the customer's record, closes any still-pending payouts or take-backs cleanly via adjustment entries on the ledger, and displays 'Erased buyer' anywhere historical totals remain needed for store accounting.",
        },
        {
          question: "Does the RewardsPro storefront widget require a cookie-consent banner?",
          answer:
            "RewardsPro's storefront widget sets no cookies and uses no third-party tracking scripts; it reads the signed-in customer's tier and balance through your store's own /apps/rewardspro App Proxy path. Always review your overall store cookie setup with your legal advisor.",
        },
        {
          question: "If I uninstall RewardsPro, can shoppers still spend the store credit they already earned?",
          answer:
            "Yes. Native Shopify store credit belongs to your Shopify store and your customers, not to RewardsPro. Signed-in shoppers can continue spending their remaining balance at checkout normally.",
        },
      ],
      honestLimits: [
        "This walkthrough documents RewardsPro's technical data flows and Shopify Admin screens; it is operational software documentation, not formal legal or GDPR compliance advice.",
        "Customer data reports expire 45 days after Shopify delivers the webhook and cannot be downloaded once expired.",
        "If a customer asks to adjust or expire existing native store credit after uninstall, you manage that directly on Shopify Admin → Customers → [Customer] → Store credit.",
      ],
      evidenceSources: [
        "apps/rewards/app/routes/app.settings.privacy.tsx",
        "apps/rewards/app/lib/erasure.server.ts",
        "apps/rewardspro/landing/public/privacy-policy/index.html",
        "apps/rewardspro/landing/public/subprocessors/index.html",
      ],
      relatedSlugs: [
        "shopify-cashback-order-troubleshooting",
        "shopify-new-customer-accounts",
        "migrate-shopify-points-to-store-credit",
      ],
      ctaLabel: "Install RewardsPro free on Shopify",
      ctaUrl: "https://apps.shopify.com/rewards-pro",
      offerSlug: "rewardspro-loyalty",
      linkSlug: "rewardspro-install",
      utmCampaign: "guide_gdpr_uninstall",
      shieldVerdict: "clean",
      shieldFlagCount: 0,
      shieldSummary: null,
      shieldSnapshot: null,
      seoScore: 0,
      seoAuditSnapshot: null,
      verifiedAsOf: VERIFIED_DATE,
      publishedAt: SEED_TS,
      createdAt: SEED_TS,
      updatedAt: SEED_TS,
    },
    {
      id: "guide_rp_order_troubleshooting",
      slug: "shopify-cashback-order-troubleshooting",
      appSlug: "rewardspro",
      title: "How to troubleshoot missing Shopify store-credit cashback and payout statuses",
      shortTitle: "Troubleshoot missing cashback",
      metaTitle: "Troubleshoot Missing Shopify Store-Credit Cashback & Statuses",
      metaDescription:
        "Diagnostic checklist for Shopify merchants when an order shows No cashback, Waiting, or Needs look—covering test orders, guest checkouts, gift cards, and retries.",
      excerpt:
        "When an order does not credit store credit as expected, the cause is almost always one of seven specific Shopify order rules rather than a broken integration. Use this diagnostic flow to decode every RewardsPro status badge and resolve edge cases cleanly.",
      category: "troubleshooting",
      intent: "troubleshooting",
      difficulty: "beginner",
      estimatedMinutes: 6,
      primaryKeyword: "shopify store credit cashback not issued troubleshooting",
      secondaryKeywords: [
        "shopify test order no cashback",
        "rewardspro needs look status",
        "shopify guest checkout store credit",
      ],
      audience: "Shopify merchants diagnosing why an order earned no cashback or shows Waiting / Needs look",
      publishMode: "hosted",
      status: "published",
      canonicalUrl: null,
      sourceRef: "Cambridge-TCG-monorepo apps/rewards (words.ts, order-facts.ts, schema.prisma)",
      prerequisites: [
        "The Shopify order number (for example, #1042) you want to inspect.",
        "Access to Apps → RewardsPro → Orders and Shopify Admin → Customers.",
        "Remember that RewardsPro is free to install, you fund the cashback you give, and payment capture (not fulfilment) is what triggers cashback.",
      ],
      steps: [
        {
          title: "Open the order inside RewardsPro and read its exact status badge",
          adminPath: "Apps → RewardsPro → Orders → [Order]",
          instruction:
            "Locate the order in RewardsPro and check its status: Issued (credit delivered to Shopify), Waiting (queued or retrying automatically), Needs look (Shopify refused or could not confirm delivery after retries), Taken back / Not taken back (refund reversal outcome), or No cashback (deliberately skipped by a rule).",
          verify: "Check the order notes for Test order, Cancelled, or From before install.",
        },
        {
          title: "Rule out the seven orders that intentionally earn No cashback",
          adminPath: "Orders → [Order] in Shopify Admin",
          instruction:
            "Verify the order is not one of the seven deliberate zero-cashback cases: (1) a Shopify test order (Bogus Gateway or test mode), (2) a guest order with no customer profile attached, (3) an order placed before RewardsPro was installed, (4) an order paid while cashback was switched Off, (5) a customer in a 0% tier, (6) a cancelled order, or (7) an order whose entire product subtotal was paid with store credit, gift cards, shipping, duties, tips, or gift-card products.",
          tip: "When testing your store for the first time, never use Bogus Gateway—use Orders → Draft orders → Create order attached to your own customer email, then Collect payment → Mark as paid.",
        },
        {
          title: "Give Waiting payouts time for automatic retry and hourly sweep",
          adminPath: "Apps → RewardsPro → Orders",
          instruction:
            "If Shopify's API briefly throttles or times out when an order is paid, RewardsPro marks the payout Waiting and retries automatically for up to 24 hours. An hourly sweep also catches any paid orders whose webhook arrived late. Do not manually credit the customer while the status still reads Waiting, or they could receive duplicate credit.",
        },
        {
          title: "Resolve Needs look entries cleanly in Shopify Admin",
          adminPath: "Apps → RewardsPro → Customers → [Buyer] → Open the buyer in Shopify",
          instruction:
            "If a payout enters Needs look (for instance, Shopify refused the store-credit mutation or could not confirm the balance update), open the customer directly in Shopify Admin and inspect their Store credit transaction log first to see whether the credit actually landed. If it did not land and you want to honour it manually, add a manual store-credit adjustment on Shopify's customer page, then close the pending item in RewardsPro.",
        },
      ],
      faqs: [
        {
          question: "Why did an order paid with store credit earn less cashback than expected?",
          answer:
            "Cashback is calculated on the product price after discounts, minus anything paid with store credit or gift cards, so store credit never earns fresh store credit on itself. Shipping, duties, tips, and gift cards bought as products also earn nothing.",
        },
        {
          question: "My customer paid at fulfilment (manual payment capture). When does cashback trigger?",
          answer:
            "RewardsPro listens to Shopify's orders/paid event rather than order creation or fulfilment. On stores with manual capture, cashback triggers once payment is captured and Shopify marks the order paid.",
        },
        {
          question: "What does Not taken back mean after I refunded an order?",
          answer:
            "It means the customer had already spent their store credit before the refund arrived (or the refund was shipping-only). RewardsPro debits up to the store credit remaining in that currency and never pushes a customer's Shopify store-credit balance negative.",
        },
      ],
      honestLimits: [
        "If an order had no customer attached at payment time (guest checkout), RewardsPro has no Shopify customer store-credit account to credit automatically.",
        "Manual goodwill adjustments added directly in Shopify Admin appear in the customer's live balance but do not retroactively change RewardsPro tier spend totals.",
        "If a payout shows Needs look, always check Shopify's native Store credit transaction log before crediting manually so you never double-credit a buyer.",
      ],
      evidenceSources: [
        "apps/rewards/app/admin/words.ts",
        "apps/rewards/app/lib/order-facts.ts",
        "apps/rewards/app/lib/payouts.server.ts",
        "apps/rewards/prisma/schema.prisma",
      ],
      relatedSlugs: [
        "shopify-store-credit-cashback-setup",
        "shopify-store-credit-refunds-and-fees",
        "shopify-markets-multi-currency-store-credit",
      ],
      ctaLabel: "Install RewardsPro free on Shopify",
      ctaUrl: "https://apps.shopify.com/rewards-pro",
      offerSlug: "rewardspro-loyalty",
      linkSlug: "rewardspro-install",
      utmCampaign: "guide_order_troubleshooting",
      shieldVerdict: "clean",
      shieldFlagCount: 0,
      shieldSummary: null,
      shieldSnapshot: null,
      seoScore: 0,
      seoAuditSnapshot: null,
      verifiedAsOf: VERIFIED_DATE,
      publishedAt: SEED_TS,
      createdAt: SEED_TS,
      updatedAt: SEED_TS,
    },

    // =========================================================================
    // REWARDSPRO — 5 SYNCED EXTERNAL INDEX RECORDS FOR NUANCE PR #300 GUIDES
    // Keeps full 10-guide topic cluster & cross-links synced with zero duplication!
    // =========================================================================
    {
      id: "guide_rp_pr300_accounts",
      slug: "shopify-new-customer-accounts",
      appSlug: "rewardspro",
      title: "How to switch to Shopify New Customer Accounts (so shoppers can spend store credit)",
      shortTitle: "New Customer Accounts",
      metaTitle: "Switch to Shopify New Customer Accounts for Store Credit",
      metaDescription:
        "Exact Settings → Customer accounts walkthrough to switch on Shopify New Customer Accounts and Store credit, compare legacy vs new accounts, and verify checkout.",
      excerpt:
        "Canonical guide authored on rewardspro.io (Nuance PR #300): exact Shopify Admin steps to switch on New Customer Accounts and the Store credit toggle so buyers can spend balances at checkout.",
      category: "setup",
      intent: "how-to",
      difficulty: "beginner",
      estimatedMinutes: 5,
      primaryKeyword: "shopify new customer accounts store credit",
      secondaryKeywords: ["enable shopify store credit checkout", "legacy vs new customer accounts shopify"],
      audience: "Shopify store owners enabling native store credit",
      publishMode: "synced-external",
      status: "published",
      canonicalUrl: "https://rewardspro.io/guides/shopify-new-customer-accounts/",
      sourceRef: "Cambridge-TCG-monorepo PR #300 (Nuance · gemini-seo-growth)",
      prerequisites: ["Shopify Admin access to Settings → Customer accounts."],
      steps: [],
      faqs: [],
      honestLimits: [
        "Canonical full guide lives on rewardspro.io (tracked here to keep the 10-guide cluster cross-linked without duplicating PR #300).",
      ],
      evidenceSources: ["apps/rewardspro/landing/public/guides/shopify-new-customer-accounts/index.html (PR #300)"],
      relatedSlugs: ["shopify-theme-app-embeds", "shopify-store-credit-cashback-setup", "migrate-shopify-points-to-store-credit"],
      ctaLabel: "Read full guide on rewardspro.io",
      ctaUrl: "https://rewardspro.io/guides/shopify-new-customer-accounts/",
      offerSlug: "rewardspro-loyalty",
      linkSlug: null,
      utmCampaign: "sync_accounts",
      shieldVerdict: "clean",
      shieldFlagCount: 0,
      shieldSummary: null,
      shieldSnapshot: null,
      seoScore: 0,
      seoAuditSnapshot: null,
      verifiedAsOf: VERIFIED_DATE,
      publishedAt: SEED_TS,
      createdAt: SEED_TS,
      updatedAt: SEED_TS,
    },
    {
      id: "guide_rp_pr300_embeds",
      slug: "shopify-theme-app-embeds",
      appSlug: "rewardspro",
      title: "How to enable, style, and troubleshoot an App Embed widget in Shopify's Theme Editor",
      shortTitle: "Theme App Embeds",
      metaTitle: "Enable & Style a Shopify Theme App Embed Widget – RewardsPro",
      metaDescription:
        "Click-by-click Online Store → Themes → Customize → App embeds walkthrough for turning on your store-credit widget, matching colours, and checking /apps/rewardspro App Proxy.",
      excerpt:
        "Canonical guide authored on rewardspro.io (Nuance PR #300): turn on and style the cookieless Theme App Embed widget and troubleshoot /apps/rewardspro App Proxy paths.",
      category: "setup",
      intent: "how-to",
      difficulty: "beginner",
      estimatedMinutes: 6,
      primaryKeyword: "shopify theme app embed widget",
      secondaryKeywords: ["shopify app proxy troubleshooting", "rewardspro storefront widget"],
      audience: "Shopify store owners configuring storefront theme embeds",
      publishMode: "synced-external",
      status: "published",
      canonicalUrl: "https://rewardspro.io/guides/shopify-theme-app-embeds/",
      sourceRef: "Cambridge-TCG-monorepo PR #300 (Nuance · gemini-seo-growth)",
      prerequisites: ["Online Store 2.0 theme with Theme Editor access."],
      steps: [],
      faqs: [],
      honestLimits: [
        "Canonical full guide lives on rewardspro.io (tracked here to keep the 10-guide cluster cross-linked without duplicating PR #300).",
      ],
      evidenceSources: ["apps/rewardspro/landing/public/guides/shopify-theme-app-embeds/index.html (PR #300)"],
      relatedSlugs: ["shopify-new-customer-accounts", "shopify-store-credit-cashback-setup", "migrate-shopify-points-to-store-credit"],
      ctaLabel: "Read full guide on rewardspro.io",
      ctaUrl: "https://rewardspro.io/guides/shopify-theme-app-embeds/",
      offerSlug: "rewardspro-loyalty",
      linkSlug: null,
      utmCampaign: "sync_embeds",
      shieldVerdict: "clean",
      shieldFlagCount: 0,
      shieldSummary: null,
      shieldSnapshot: null,
      seoScore: 0,
      seoAuditSnapshot: null,
      verifiedAsOf: VERIFIED_DATE,
      publishedAt: SEED_TS,
      createdAt: SEED_TS,
      updatedAt: SEED_TS,
    },
    {
      id: "guide_rp_pr300_setup",
      slug: "shopify-store-credit-cashback-setup",
      appSlug: "rewardspro",
      title: "How to set up automatic store-credit cashback and VIP tiers on Shopify (and test with a live order)",
      shortTitle: "Cashback tiers & live test",
      metaTitle: "Set Up Shopify Store-Credit Cashback & VIP Tiers – RewardsPro",
      metaDescription:
        "Configure cashback tiers, choose Last 12 months vs All time spend, lock VIP buyers, and test real store-credit issuance safely with a marked-paid Draft Order.",
      excerpt:
        "Canonical guide authored on rewardspro.io (Nuance PR #300): complete cashback tier setup and end-to-end Draft Order verification inside Shopify Admin.",
      category: "setup",
      intent: "how-to",
      difficulty: "beginner",
      estimatedMinutes: 7,
      primaryKeyword: "shopify store credit cashback setup",
      secondaryKeywords: ["shopify vip tiers cashback", "test shopify cashback draft order"],
      audience: "Shopify merchants launching native store-credit cashback",
      publishMode: "synced-external",
      status: "published",
      canonicalUrl: "https://rewardspro.io/guides/shopify-store-credit-cashback-setup/",
      sourceRef: "Cambridge-TCG-monorepo PR #300 (Nuance · gemini-seo-growth)",
      prerequisites: ["RewardsPro installed in Shopify Admin."],
      steps: [],
      faqs: [],
      honestLimits: [
        "Canonical full guide lives on rewardspro.io (tracked here to keep the 10-guide cluster cross-linked without duplicating PR #300).",
      ],
      evidenceSources: ["apps/rewardspro/landing/public/guides/shopify-store-credit-cashback-setup/index.html (PR #300)"],
      relatedSlugs: ["shopify-vip-only-cashback-margin-playbook", "shopify-cashback-order-troubleshooting", "shopify-store-credit-refunds-and-fees"],
      ctaLabel: "Read full guide on rewardspro.io",
      ctaUrl: "https://rewardspro.io/guides/shopify-store-credit-cashback-setup/",
      offerSlug: "rewardspro-loyalty",
      linkSlug: null,
      utmCampaign: "sync_cashback_setup",
      shieldVerdict: "clean",
      shieldFlagCount: 0,
      shieldSummary: null,
      shieldSnapshot: null,
      seoScore: 0,
      seoAuditSnapshot: null,
      verifiedAsOf: VERIFIED_DATE,
      publishedAt: SEED_TS,
      createdAt: SEED_TS,
      updatedAt: SEED_TS,
    },
    {
      id: "guide_rp_pr300_refunds",
      slug: "shopify-store-credit-refunds-and-fees",
      appSlug: "rewardspro",
      title: "How Shopify store credit handles refunds, currencies, subscriptions & fees",
      shortTitle: "Refunds, currencies & fees",
      metaTitle: "Shopify Store Credit Refunds, Currencies & May 2025 Fees",
      metaDescription:
        "Operational guide to Shopify item vs money-only refund reversals, VAT handling, multi-currency balances, recurring subscriptions, and post-12-May-2025 transaction fees.",
      excerpt:
        "Canonical guide authored on rewardspro.io (Nuance PR #300): item refunds vs money-only refunds, spent credit behaviour, subscriptions, and Shopify's post-12-May-2025 fee rule.",
      category: "how-to",
      intent: "informational",
      difficulty: "intermediate",
      estimatedMinutes: 8,
      primaryKeyword: "shopify store credit refunds and fees",
      secondaryKeywords: ["shopify store credit transaction fee may 2025", "shopify cashback refund reversal"],
      audience: "Shopify merchants auditing loyalty accounting, refunds, and transaction fees",
      publishMode: "synced-external",
      status: "published",
      canonicalUrl: "https://rewardspro.io/guides/shopify-store-credit-refunds-and-fees/",
      sourceRef: "Cambridge-TCG-monorepo PR #300 (Nuance · gemini-seo-growth)",
      prerequisites: ["Active Shopify store using or evaluating native store credit."],
      steps: [],
      faqs: [],
      honestLimits: [
        "Canonical full guide lives on rewardspro.io (tracked here to keep the 10-guide cluster cross-linked without duplicating PR #300).",
      ],
      evidenceSources: ["apps/rewardspro/landing/public/guides/shopify-store-credit-refunds-and-fees/index.html (PR #300)"],
      relatedSlugs: ["shopify-markets-multi-currency-store-credit", "shopify-cashback-order-troubleshooting", "shopify-store-credit-cashback-setup"],
      ctaLabel: "Read full guide on rewardspro.io",
      ctaUrl: "https://rewardspro.io/guides/shopify-store-credit-refunds-and-fees/",
      offerSlug: "rewardspro-loyalty",
      linkSlug: null,
      utmCampaign: "sync_refunds_fees",
      shieldVerdict: "clean",
      shieldFlagCount: 0,
      shieldSummary: null,
      shieldSnapshot: null,
      seoScore: 0,
      seoAuditSnapshot: null,
      verifiedAsOf: VERIFIED_DATE,
      publishedAt: SEED_TS,
      createdAt: SEED_TS,
      updatedAt: SEED_TS,
    },
    {
      id: "guide_rp_pr300_vs_points",
      slug: "store-credit-vs-points-shopify",
      appSlug: "rewardspro",
      title: "Shopify store-credit cashback vs points & discount codes: honest comparison",
      shortTitle: "Store credit vs points",
      metaTitle: "Shopify Store-Credit Cashback vs Points & Discount Codes",
      metaDescription:
        "Compare checkout friction, deferred margin math, breakage, and setup effort between native Shopify store credit, points widgets, and discount codes.",
      excerpt:
        "Canonical guide authored on rewardspro.io (Nuance PR #300): transparent comparison of native store-credit cashback against points apps and coupon codes, including when points fit better.",
      category: "comparison",
      intent: "commercial-comparison",
      difficulty: "beginner",
      estimatedMinutes: 7,
      primaryKeyword: "shopify store credit vs points",
      secondaryKeywords: ["shopify loyalty cashback vs discount codes", "native shopify store credit pros cons"],
      audience: "Shopify merchants choosing between store-credit cashback and points suites",
      publishMode: "synced-external",
      status: "published",
      canonicalUrl: "https://rewardspro.io/guides/store-credit-vs-points-shopify/",
      sourceRef: "Cambridge-TCG-monorepo PR #300 (Nuance · gemini-seo-growth)",
      prerequisites: ["Evaluating retention incentives for a Shopify storefront."],
      steps: [],
      faqs: [],
      honestLimits: [
        "Canonical full guide lives on rewardspro.io (tracked here to keep the 10-guide cluster cross-linked without duplicating PR #300).",
      ],
      evidenceSources: ["apps/rewardspro/landing/public/guides/store-credit-vs-points-shopify/index.html (PR #300)"],
      relatedSlugs: ["migrate-shopify-points-to-store-credit", "shopify-vip-only-cashback-margin-playbook", "shopify-store-credit-cashback-setup"],
      ctaLabel: "Read full guide on rewardspro.io",
      ctaUrl: "https://rewardspro.io/guides/store-credit-vs-points-shopify/",
      offerSlug: "rewardspro-loyalty",
      linkSlug: null,
      utmCampaign: "sync_credit_vs_points",
      shieldVerdict: "clean",
      shieldFlagCount: 0,
      shieldSummary: null,
      shieldSnapshot: null,
      seoScore: 0,
      seoAuditSnapshot: null,
      verifiedAsOf: VERIFIED_DATE,
      publishedAt: SEED_TS,
      createdAt: SEED_TS,
      updatedAt: SEED_TS,
    },

    // =========================================================================
    // MULTI-PRODUCT STARTER GUIDES (TAXSORTED, CAMBRIDGE TCG, AGENTTOOL)
    // =========================================================================
    {
      id: "guide_taxsorted_vat_mtd",
      slug: "uk-vat-return-deadlines-mtd-checklist",
      appSlug: "taxsorted",
      title: "How to check your UK VAT return deadline and Making Tax Digital readiness",
      shortTitle: "UK VAT deadlines & MTD",
      metaTitle: "Check UK VAT Return Deadlines & MTD Readiness Checklist",
      metaDescription:
        "Plain-English walkthrough to confirm your UK VAT filing date, Direct Debit payment timing, HMRC penalty points, and Making Tax Digital software readiness.",
      excerpt:
        "Missing a UK VAT return deadline adds HMRC late-submission penalty points even on a nil return. Follow this four-step check to verify your exact submission date, payment window, and Making Tax Digital readiness.",
      category: "how-to",
      intent: "how-to",
      difficulty: "beginner",
      estimatedMinutes: 6,
      primaryKeyword: "uk vat return deadline mtd checklist",
      secondaryKeywords: ["hmrc vat submission date", "uk vat late submission penalty points"],
      audience: "UK VAT-registered sole traders and limited company directors",
      publishMode: "hosted",
      status: "published",
      canonicalUrl: null,
      sourceRef: "TaxSorted.io UK HMRC filing research base",
      prerequisites: [
        "Your 9-digit UK VAT registration number and HMRC Government Gateway login.",
        "Digital bookkeeping records kept in MTD-compatible software (spreadsheets require bridging software with digital links).",
      ],
      steps: [
        {
          title: "Confirm your VAT stagger period and exact submission date",
          adminPath: "HMRC Business Tax Account → VAT → Submit return",
          instruction:
            "For most quarterly VAT returns, both filing and payment are due one calendar month and seven days after the end of your accounting period (for example, a quarter ending 31 March is due 7 May). Check your HMRC account directly if you use annual accounting or monthly returns, because dates differ.",
          verify: "Write down both the filing deadline and cleared-payment deadline in your calendar.",
        },
        {
          title: "Allow extra clearance days if paying by Direct Debit or bank transfer",
          adminPath: "HMRC VAT → Payment methods",
          instruction:
            "If you pay by Direct Debit, HMRC collects funds automatically three working days after the payment deadline—provided Direct Debit is set up at least three working days before you submit. For Faster Payments or CHAPS, confirm weekend and bank-holiday cutoffs so cleared funds reach HMRC on time.",
        },
        {
          title: "Reconcile Boxes 1 to 9 before sending your MTD submission",
          adminPath: "TaxSorted.io → VAT Calculator & Checklist",
          instruction:
            "Cross-check Box 1 (VAT due on sales), Box 4 (VAT reclaimed on eligible purchases), and Box 5 (net VAT payable or reclaimable) against your source invoices. Keep reverse-charge services and zero-rated vs exempt supplies separated cleanly so Box 6 net outputs stay accurate.",
          tip: "Even a nil return with £0 due must be submitted before the deadline—otherwise HMRC still records a late-submission penalty point.",
        },
        {
          title: "Keep digital links intact and archive your submission receipt",
          adminPath: "MTD Software → Submitted VAT Returns",
          instruction:
            "Under Making Tax Digital for VAT, data transfers between software records and your VAT return must use digital links rather than manual copy-and-paste totals. Save your HMRC correlation ID and payment receipt alongside the quarter's invoices for at least six years.",
        },
      ],
      faqs: [
        {
          question: "Do I still get an HMRC penalty point if I submit a nil VAT return late?",
          answer:
            "Yes. HMRC's points-based late submission regime applies to nil returns and repayment returns as well as returns where VAT is owed. Submitting on time avoids building points toward a £200 penalty threshold.",
        },
        {
          question: "Can I use a spreadsheet for Making Tax Digital VAT returns?",
          answer:
            "You can keep digital records in a spreadsheet if you connect it via MTD-compatible bridging software using formula or digital links rather than manually retyping summary figures.",
        },
      ],
      honestLimits: [
        "This checklist is plain-English informational software guidance, not regulated chartered accountancy or legal tax advice.",
        "Always verify final figures, exemptions, and current HMRC thresholds against official GOV.UK guidance or a qualified accountant before submitting.",
      ],
      evidenceSources: [
        "taxsorted.io/research/filing/forms/hmrc/vat100.md",
        "taxsorted.io/research/filing/deadlines/deadline-rules.md",
        "taxsorted.io/frontend/src/app/vat",
      ],
      relatedSlugs: [
        "uk-self-assessment-sa100-january-31-checklist",
        "uk-mtd-income-tax-itsa-readiness-guide",
        "uk-limited-company-ct600-filing-vs-payment-deadlines",
      ],
      ctaLabel: "Open TaxSorted.io VAT Checklist",
      ctaUrl: "/go/taxsorted-vat",
      offerSlug: "taxsorted-vat-checklist",
      linkSlug: "taxsorted-vat",
      utmCampaign: "guide_uk_vat_mtd",
      shieldVerdict: "clean",
      shieldFlagCount: 0,
      shieldSummary: null,
      shieldSnapshot: null,
      seoScore: 0,
      seoAuditSnapshot: null,
      verifiedAsOf: VERIFIED_DATE,
      publishedAt: SEED_TS,
      createdAt: SEED_TS,
      updatedAt: SEED_TS,
    },
    {
      id: "guide_taxsorted_sa100",
      slug: "uk-self-assessment-sa100-january-31-checklist",
      appSlug: "taxsorted",
      title: "How to prepare and file your UK Self Assessment (SA100) before 31 January",
      shortTitle: "UK SA100 Self Assessment",
      metaTitle: "UK Self Assessment (SA100) 31 January Filing & Payment Guide",
      metaDescription:
        "Step-by-step UK Self Assessment checklist covering who must file SA100, supplementary pages (SA102–SA108), 31 January deadlines, and Payments on Account.",
      excerpt:
        "Every UK tax year ends on 5 April, with online SA100 filing and balancing payment both due on 31 January the following year. Use this plain-English checklist to confirm whether you must file, gather the right supplementary pages, and budget for Payments on Account.",
      category: "how-to",
      intent: "how-to",
      difficulty: "beginner",
      estimatedMinutes: 8,
      primaryKeyword: "uk self assessment sa100 31 january checklist",
      secondaryKeywords: [
        "who must file uk sa100 tax return",
        "uk payments on account 31 january 31 july",
        "sa103s vs sa103f self employment",
      ],
      audience: "UK sole traders, landlords, company directors, and individuals with untaxed income",
      publishMode: "hosted",
      status: "published",
      canonicalUrl: null,
      sourceRef: "taxsorted.io/research/filing/forms/hmrc/sa100.md & deadline-rules.md",
      prerequisites: [
        "Your Unique Taxpayer Reference (UTR) and HMRC Government Gateway sign-in.",
        "Income and expense summaries covering the full UK tax year (6 April to 5 April).",
      ],
      steps: [
        {
          title: "Confirm whether you must file SA100 for the tax year",
          adminPath: "GOV.UK → Check if you need to send a Self Assessment tax return",
          instruction:
            "You normally file SA100 if you had self-employment income above the £1,000 trading allowance, partnership income, untaxed income or rental income above £2,500, total income above £150,000, capital gains above the annual exempt amount, taxable foreign income, High Income Child Benefit Charge above £60,000, or if you received a notice to file.",
          tip: "If you were issued a notice to file but no longer meet the criteria, contact HMRC to withdraw the notice rather than ignoring the return.",
        },
        {
          title: "Match each income stream to the right supplementary page",
          adminPath: "SA100 Main Return → Tailor Your Return",
          instruction:
            "Attach only the supplementary schedules that apply: SA102 for employment income, SA103S (short, turnover under £85,000 and simple affairs) or SA103F (full) for self-employment, SA105 for UK property income, SA106 for foreign income, and SA108 for capital gains disposals.",
          verify: "Cross-check P60/P45 figures and bank interest certificates against every box before moving to calculation.",
        },
        {
          title: "Submit online by 31 January and check Payments on Account",
          adminPath: "Government Gateway / Recognised Software → Submit SA100",
          instruction:
            "Paper returns close on 31 October following the tax year end; online returns and your balancing payment are both due by 31 January (for the 2025–26 tax year, online filing and payment fall on 31 January 2027). If your tax bill exceeds £1,000 and less than 80% was collected at source, HMRC also adds two Payments on Account—each equal to 50% of the prior year's bill—due on 31 January and 31 July.",
        },
        {
          title: "Download your SA302 calculation and keep source records",
          adminPath: "Personal Tax Account → Self Assessment → View Calculation",
          instruction:
            "Save your submission receipt and SA302 tax calculation PDF alongside invoices, receipts, and bank statements. Self-employed records should be kept for at least five years after the 31 January submission deadline.",
        },
      ],
      faqs: [
        {
          question: "What are the late-filing charges if SA100 misses 31 January?",
          answer:
            "Under TMA 1970 Schedule 55, a return filed one day late triggers a fixed £100 charge even if no tax is due. At three months late, daily £10 charges run for up to 90 days (maximum £900), followed by further charges at six and twelve months.",
        },
        {
          question: "Why does my first January tax bill look 50% higher than expected?",
          answer:
            "That extra 50% is usually your first Payment on Account toward the next tax year, due alongside the balancing payment on 31 January, with the second 50% due on 31 July. If your current-year income has fallen substantially, you can request a reduction—taking care not to underpay.",
        },
      ],
      honestLimits: [
        "This guide provides plain-English informational software guidance, not regulated chartered accountancy or legal tax advice.",
        "Thresholds (such as the capital gains annual exempt amount and trading allowances) can change by Finance Act—always verify current-year figures against official GOV.UK guidance.",
      ],
      evidenceSources: [
        "taxsorted.io/research/filing/forms/hmrc/sa100.md",
        "taxsorted.io/research/filing/deadlines/deadline-rules.md",
      ],
      relatedSlugs: [
        "uk-mtd-income-tax-itsa-readiness-guide",
        "uk-vat-return-deadlines-mtd-checklist",
        "uk-limited-company-ct600-filing-vs-payment-deadlines",
      ],
      ctaLabel: "Open TaxSorted.io Deadline Checklist",
      ctaUrl: "/go/taxsorted-vat",
      offerSlug: "taxsorted-vat-checklist",
      linkSlug: "taxsorted-vat",
      utmCampaign: "guide_uk_sa100_jan31",
      shieldVerdict: "clean",
      shieldFlagCount: 0,
      shieldSummary: null,
      shieldSnapshot: null,
      seoScore: 0,
      seoAuditSnapshot: null,
      verifiedAsOf: VERIFIED_DATE,
      publishedAt: SEED_TS,
      createdAt: SEED_TS,
      updatedAt: SEED_TS,
    },
    {
      id: "guide_taxsorted_ct600",
      slug: "uk-limited-company-ct600-filing-vs-payment-deadlines",
      appSlug: "taxsorted",
      title: "How to track UK Corporation Tax (CT600) payment vs filing deadlines",
      shortTitle: "UK CT600 deadlines",
      metaTitle: "UK CT600 Corporation Tax: Payment vs Filing Deadline Guide",
      metaDescription:
        "Avoid the classic UK Ltd director trap: Corporation Tax payment is due 9 months + 1 day after year-end, three months before the 12-month CT600 filing deadline.",
      excerpt:
        "Many UK limited company directors get caught out because Corporation Tax payment arrives nearly three months earlier than the CT600 return filing date. Here is how to align your Accounting Reference Date, iXBRL accounts, and payment window cleanly.",
      category: "how-to",
      intent: "how-to",
      difficulty: "beginner",
      estimatedMinutes: 7,
      primaryKeyword: "uk ct600 payment vs filing deadline",
      secondaryKeywords: [
        "uk corporation tax 9 months and 1 day rule",
        "ct600 ixbrl accounts limited company",
        "dormant uk company ct600 requirement",
      ],
      audience: "UK private limited company (Ltd) directors and founders",
      publishMode: "hosted",
      status: "published",
      canonicalUrl: null,
      sourceRef: "taxsorted.io/research/filing/forms/hmrc/ct600.md & deadline-rules.md",
      prerequisites: [
        "Your company's Accounting Reference Date (ARD) from Companies House.",
        "Your Company UTR and HMRC Company Tax Online sign-in.",
      ],
      steps: [
        {
          title: "Calculate your two separate CT600 dates from your Accounting Reference Date",
          adminPath: "Companies House → Company Overview → Accounting Reference Date",
          instruction:
            "For a standard private limited company (profits up to £1.5m), your Corporation Tax payment deadline is 9 months and 1 day after your accounting period ends, whereas your CT600 return filing deadline is 12 months after period end. For example, a period ending 31 March 2026 has payment due 1 January 2027 and CT600 filing due 31 March 2027.",
          tip: "Notice that Companies House annual accounts for a private Ltd are normally due 9 months after year-end—finishing your accounts before month 9 lets you settle both Companies House filing and your exact Corporation Tax payment on time.",
        },
        {
          title: "Prepare tagged iXBRL accounts and check supplementary pages",
          adminPath: "Accounting Software / HMRC Company Tax Online → CT600",
          instruction:
            "Paper CT600 filing is no longer accepted. Your online submission must attach statutory accounts and tax computations tagged in iXBRL format. Include supplementary schedules where relevant—such as CT600A for close-company director loans (section 455) or CT600L for R&D reliefs.",
        },
        {
          title: "Check whether your first accounting period splits into two CT600 returns",
          adminPath: "HMRC Company Tax Account → Accounting Periods",
          instruction:
            "Because a Corporation Tax accounting period cannot exceed 12 months, a newly incorporated company whose first Companies House period runs longer than 12 months (for example, 13 months from incorporation) must usually file two CT600 returns covering the first 12 months and the remaining stub period.",
          verify: "Confirm the exact period start and end dates listed inside your HMRC Company Tax account before preparing computations.",
        },
        {
          title: "Pay by month 9 + 1 day and archive your CT600 correlation receipt",
          adminPath: "HMRC Corporation Tax Payment Reference (17-character ref)",
          instruction:
            "Always use the exact 17-character Corporation Tax payment reference specific to that accounting period so HMRC allocates payment to the right return, then store your iXBRL bundle and confirmation receipt for at least six years.",
        },
      ],
      faqs: [
        {
          question: "Does a large UK company follow the 9 months and 1 day payment rule?",
          answer:
            "No. Companies with taxable profits exceeding £1.5m (divided across associated companies) normally pay Corporation Tax in four quarterly instalments starting during the accounting period itself.",
        },
        {
          question: "Do LLPs or sole traders file CT600?",
          answer:
            "No. Sole traders file Self Assessment (SA100) and LLPs or general partnerships file SA800. CT600 applies to UK limited companies (Ltd, PLC, CLG, CIC) and incorporated bodies within the charge to Corporation Tax.",
        },
      ],
      honestLimits: [
        "This guide is informational software guidance, not regulated accountancy or tax advice.",
        "Always check associated-company counts, R&D claims, and short/long accounting periods with official GOV.UK rules or a qualified accountant.",
      ],
      evidenceSources: [
        "taxsorted.io/research/filing/forms/hmrc/ct600.md",
        "taxsorted.io/research/filing/deadlines/deadline-rules.md",
      ],
      relatedSlugs: [
        "uk-vat-return-deadlines-mtd-checklist",
        "uk-self-assessment-sa100-january-31-checklist",
        "uk-mtd-income-tax-itsa-readiness-guide",
      ],
      ctaLabel: "Open TaxSorted.io Filing Guide",
      ctaUrl: "/go/taxsorted-vat",
      offerSlug: "taxsorted-vat-checklist",
      linkSlug: "taxsorted-vat",
      utmCampaign: "guide_uk_ct600_deadlines",
      shieldVerdict: "clean",
      shieldFlagCount: 0,
      shieldSummary: null,
      shieldSnapshot: null,
      seoScore: 0,
      seoAuditSnapshot: null,
      verifiedAsOf: VERIFIED_DATE,
      publishedAt: SEED_TS,
      createdAt: SEED_TS,
      updatedAt: SEED_TS,
    },
    {
      id: "guide_taxsorted_mtd_itsa",
      slug: "uk-mtd-income-tax-itsa-readiness-guide",
      appSlug: "taxsorted",
      title: "How to prepare for Making Tax Digital for Income Tax (MTD ITSA)",
      shortTitle: "MTD for Income Tax (ITSA)",
      metaTitle: "UK Making Tax Digital for Income Tax (MTD ITSA) Guide",
      metaDescription:
        "Check whether the £50,000 (April 2026) or £30,000 (April 2027) MTD ITSA threshold applies to your combined self-employment and property income, plus quarterly dates.",
      excerpt:
        "Making Tax Digital for Income Tax Self Assessment (MTD ITSA) phases in based on combined gross self-employment and property income: over £50,000 from April 2026 and over £30,000 from April 2027. Here is how to verify your threshold, quarterly dates, and digital-link setup.",
      category: "setup",
      intent: "informational",
      difficulty: "beginner",
      estimatedMinutes: 7,
      primaryKeyword: "uk making tax digital income tax mtd itsa",
      secondaryKeywords: [
        "mtd itsa 30000 threshold april 2027",
        "mtd income tax quarterly update deadlines",
        "self employment property income mtd digital links",
      ],
      audience: "UK sole traders and private landlords approaching the £50k or £30k MTD ITSA thresholds",
      publishMode: "hosted",
      status: "published",
      canonicalUrl: null,
      sourceRef: "taxsorted.io/research/filing/mtd/mtd-requirements.md",
      prerequisites: [
        "Your latest SA100 turnover figures for self-employment and UK/foreign property combined.",
        "Bookkeeping software or a bridging-compatible spreadsheet setup.",
      ],
      steps: [
        {
          title: "Add gross self-employment and property income together to check your threshold",
          adminPath: "Prior SA100 → SA103 Turnover + SA105 Gross Property Income",
          instruction:
            "MTD ITSA thresholds are measured on combined gross qualifying income (turnover before expenses), not net profit. Phase 1 applies from April 2026 for qualifying income above £50,000, and Phase 2 applies from April 2027 for qualifying income above £30,000. PAYE employment salary and company dividends do not count toward this threshold.",
          tip: "A sole trader earning £22,000 turnover plus £12,000 gross rental income totals £34,000 qualifying income—bringing them into the April 2027 £30,000 wave.",
        },
        {
          title: "Map the four quarterly update dates plus your 31 January Final Declaration",
          adminPath: "MTD Software → Quarterly Obligations Calendar",
          instruction:
            "Under standard tax-year quarters, quarterly updates summarize income and expenses four times a year: 6 Apr–5 Jul (due 5 August), 6 Jul–5 Oct (due 5 November), 6 Oct–5 Jan (due 5 February), and 6 Jan–5 Apr (due 5 May). You then complete year-end adjustments and your Final Declaration by 31 January following the tax year end.",
        },
        {
          title: "Keep digital records with unbroken digital links",
          adminPath: "Accounting Software / MTD Bridging Setup",
          instruction:
            "Record each transaction digitally (date, amount, category) inside MTD-compatible software or a digitally linked spreadsheet connected via bridging software. Avoid manually retyping summary totals between files so the digital audit trail stays intact.",
          verify: "Test exporting a clean quarterly summary from your records well before your first mandatory submission quarter.",
        },
        {
          title: "Check digital-exclusion exemptions only if genuinely applicable",
          adminPath: "GOV.UK → Apply for an exemption from Making Tax Digital",
          instruction:
            "If age, disability, remote location without reliable internet, or religious grounds make digital compliance impractical, you can apply directly to HMRC for a formal digital-exclusion exemption rather than leaving obligations unfiled.",
        },
      ],
      faqs: [
        {
          question: "Does MTD ITSA mean I have to pay Income Tax four times a year?",
          answer:
            "No. Quarterly updates send summary income and expense data to HMRC, while your actual tax payment schedule remains anchored to the 31 January balancing payment and Payments on Account (31 January and 31 July).",
        },
        {
          question: "Does MTD for Corporation Tax apply to limited companies right now?",
          answer:
            "No. MTD ITSA applies to self-employed individuals and landlords; Making Tax Digital for Corporation Tax is not yet mandated.",
        },
      ],
      honestLimits: [
        "This walkthrough is informational software guidance—verify HMRC's latest MTD ITSA notices and transition rules on GOV.UK before enrolling.",
        "Future threshold phases (such as £20,000) and partnership MTD timelines remain subject to official HMRC confirmation.",
      ],
      evidenceSources: [
        "taxsorted.io/research/filing/mtd/mtd-requirements.md",
        "taxsorted.io/research/filing/deadlines/deadline-rules.md",
      ],
      relatedSlugs: [
        "uk-self-assessment-sa100-january-31-checklist",
        "uk-vat-return-deadlines-mtd-checklist",
        "uk-limited-company-ct600-filing-vs-payment-deadlines",
      ],
      ctaLabel: "Open TaxSorted.io MTD Checklist",
      ctaUrl: "/go/taxsorted-vat",
      offerSlug: "taxsorted-vat-checklist",
      linkSlug: "taxsorted-vat",
      utmCampaign: "guide_uk_mtd_itsa",
      shieldVerdict: "clean",
      shieldFlagCount: 0,
      shieldSummary: null,
      shieldSnapshot: null,
      seoScore: 0,
      seoAuditSnapshot: null,
      verifiedAsOf: VERIFIED_DATE,
      publishedAt: SEED_TS,
      createdAt: SEED_TS,
      updatedAt: SEED_TS,
    },
    {
      id: "guide_ctcg_pull_rates",
      slug: "verify-japanese-tcg-box-pull-rates",
      appSlug: "cambridgetcg",
      title: "How to verify Japanese TCG booster box pull rates without falling for EV hype",
      shortTitle: "Verify Japanese TCG pull rates",
      metaTitle: "Verify Japanese TCG Booster Box Pull Rates Honestly",
      metaDescription:
        "Learn how to separate official publisher odds from community box-break samples, check EN vs JP box structures, and evaluate sealed TCG cases with clear ranges.",
      excerpt:
        "Most trading card publishers do not print full hit odds on booster boxes, which leads buyers to mistake a single lucky stream break for a statistical guarantee. Here is how to verify Japanese vs English box guarantees, read sample sizes honestly, and inspect landed wholesale math.",
      category: "how-to",
      intent: "informational",
      difficulty: "beginner",
      estimatedMinutes: 6,
      primaryKeyword: "verify japanese tcg box pull rates",
      secondaryKeywords: ["one piece tcg japanese box hits", "tcg booster box pull rate basis"],
      audience: "UK trading card collectors, local game stores, and streamers buying Japanese TCG boxes",
      publishMode: "hosted",
      status: "published",
      canonicalUrl: null,
      sourceRef: "Cambridge-TCG-monorepo pulls corpus (lib/pulls/types.ts, disclosure.ts)",
      prerequisites: [
        "The exact game, release region (Japanese vs English), and set code (for example, OP-13 or SV8.5).",
        "Awareness that sealed product pull rates are probabilities with variance, never a guaranteed financial return.",
      ],
      steps: [
        {
          title: "Check whether the publisher officially discloses odds for the game",
          adminPath: "cambridgetcg.com/pulls → Publisher Disclosure Scorecard",
          instruction:
            "Start by distinguishing official publisher disclosures (marked yes or partial) from community-observed box breaks (marked no). Many Japanese sets guarantee specific floor slots per box (such as SR or AA slots), while chase rarities like Manga rares or God Packs rest solely on large community break samples.",
        },
        {
          title: "Separate Japanese box structure from English display boxes",
          adminPath: "cambridgetcg.com/pulls/en-vs-jp",
          instruction:
            "Never apply English pack-count ratios directly to Japanese booster boxes. Japanese boxes typically contain fewer cards per pack and different packs-per-box and boxes-per-case ratios than English releases, changing both guaranteed box hits and case-hit frequency.",
          verify: "Confirm packs per box, cards per pack, and boxes per sealed case before comparing box prices.",
        },
        {
          title: "Inspect sample size and treat rate ranges as ranges",
          adminPath: "cambridgetcg.com/pulls/[game]/[set]",
          instruction:
            "When looking at community pull rates, check the disclosed sample size (for example, 500 boxes vs 20 boxes) and confidence rating. If two reputable rip-and-ship datasets disagree across print waves, keep the low-to-high range visible instead of collapsing it into one fake precise percentage.",
        },
        {
          title: "Check transparent landed GBP ex-VAT pricing before ordering sealed stock",
          adminPath: "cambridgetcg.com → Prices / Wholesale Desk",
          instruction:
            "For UK streamers and trade buyers sourcing Japanese sealed cases, compare JPY supplier prices using a transparent FX conversion that includes shipping and import landed costs rather than retail hype charts.",
        },
      ],
      faqs: [
        {
          question: "Why doesn't Cambridge TCG publish a single expected-value (EV) profit figure per box?",
          answer:
            "Because EV headlines hide wide variance, illiquid chase singles, grading costs, and sample uncertainty. Showing explicit pull-rate ranges, sample basis, and live market prices separately gives collectors and trade buyers far cleaner decision inputs.",
        },
        {
          question: "Are Japanese TCG box guarantees identical across every print wave?",
          answer:
            "Standard slot floors usually hold across a set's print run, while special sets, anniversary boxes, and promotional waves often change pack structure. Always verify the specific set code rather than relying on an older era's rule of thumb.",
        },
      ],
      honestLimits: [
        "Community-sampled pull rates remain empirical estimates with variance, not official publisher warranties.",
        "Opening sealed trading cards is a hobby and trade activity with real downside risk—never treat pull-rate math as guaranteed financial return.",
      ],
      evidenceSources: [
        "Cambridge-TCG-monorepo apps/storefront/src/lib/pulls/types.ts",
        "Cambridge-TCG-monorepo apps/storefront/src/lib/pulls/jsonld.ts",
      ],
      relatedSlugs: [
        "one-piece-tcg-en-vs-jp-booster-box-guide",
        "japanese-tcg-landed-wholesale-cost-gbp",
      ],
      ctaLabel: "Explore Cambridge TCG & Wholesale",
      ctaUrl: "/go/cambridge-wholesale",
      offerSlug: "cambridgetcg-wholesale",
      linkSlug: "cambridge-wholesale",
      utmCampaign: "guide_jp_tcg_pulls",
      shieldVerdict: "clean",
      shieldFlagCount: 0,
      shieldSummary: null,
      shieldSnapshot: null,
      seoScore: 0,
      seoAuditSnapshot: null,
      verifiedAsOf: VERIFIED_DATE,
      publishedAt: SEED_TS,
      createdAt: SEED_TS,
      updatedAt: SEED_TS,
    },
    {
      id: "guide_ctcg_onepiece_en_jp",
      slug: "one-piece-tcg-en-vs-jp-booster-box-guide",
      appSlug: "cambridgetcg",
      title: "How English vs Japanese One Piece TCG booster boxes and cases compare",
      shortTitle: "One Piece EN vs JP boxes",
      metaTitle: "One Piece TCG English vs Japanese Booster Box & Case Guide",
      metaDescription:
        "Compare card counts, SR and Alternate Art hit ranges, 12-box case ratios, Premium Boosters (PRB-01/PRB-02), and confirmed God Packs in EN vs JP One Piece TCG.",
      excerpt:
        "English and Japanese One Piece TCG mainline booster boxes both contain 24 packs, yet an English box holds twice as many cards and roughly twice as many hits. Here is how to compare EN vs JP mainline boxes, Premium Boosters, and case distributions with honest ranges.",
      category: "comparison",
      intent: "commercial-comparison",
      difficulty: "beginner",
      estimatedMinutes: 7,
      primaryKeyword: "one piece tcg english vs japanese booster box",
      secondaryKeywords: [
        "one piece tcg box hit rates sr sec aa",
        "one piece tcg god pack sets prb01 op13",
        "one piece tcg 12 box case ratios",
      ],
      audience: "One Piece TCG collectors, players, and rip-and-ship sellers comparing EN and JP sealed boxes",
      publishMode: "hosted",
      status: "published",
      canonicalUrl: null,
      sourceRef: "Cambridge-TCG-monorepo lib/pulls/games/bandai.ts (asOf 2026-12-08)",
      prerequisites: [
        "Know which exact set you are comparing (mainline OP-05 through OP-18 vs Premium Boosters PRB-01/PRB-02 or Extra Boosters like EB-03).",
        "Remember Bandai does not publish official per-pack chase odds; all hit ratios below reflect large community box and case tracking.",
      ],
      steps: [
        {
          title: "Compare total cards per box before comparing box prices",
          adminPath: "cambridgetcg.com/pulls/en-vs-jp",
          instruction:
            "Mainline English One Piece boxes contain 24 packs of 12 cards (288 cards per box), while mainline Japanese boxes contain 24 packs of 6 cards (144 cards per box). Both use 12 boxes per sealed case (288 packs per case), which is why Japanese boxes retail lower per box and yield roughly half the SR and major-hit count.",
          verify: "Always compare cost per hit slot or per 12 cards rather than raw box price alone.",
        },
        {
          title: "Use realistic box-hit ranges for mainline sets (OP-05 through OP-18)",
          adminPath: "cambridgetcg.com/pulls/one-piece",
          instruction:
            "Community multi-case tracking shows English mainline boxes typically yield around 7 Super Rares (SRs) and 2 to 3 major hits (combinations of Secret Rare, Alternate Art, Alternate Art Leader, SP, or Treasure Rare), while Japanese mainline boxes yield roughly 3 to 4 SRs and 1 to 2 major hits. A 12-box English case averages roughly 4 AA Leaders and ~2 SPs, with Manga Rares averaging roughly 1 per 2 to 6 cases.",
          tip: "A base Secret Rare (SEC) is not strictly 1 per English box—many 2-hit boxes pair two Alternate Arts with zero base SECs.",
        },
        {
          title: "Account for different pack-per-box math in Premium Boosters (PRB-01 & PRB-02)",
          adminPath: "cambridgetcg.com/pulls/one-piece → Pack Structure",
          instruction:
            "Premium Boosters break the mainline rule: both EN and JP packs contain 10 cards with at least 1 SR-or-better guaranteed per pack, but English boxes hold 20 packs (10 boxes per case) while Japanese boxes hold 10 packs (20 boxes per case)—both totalling 200 packs per sealed case.",
        },
        {
          title: "Separate confirmed God Pack sets from unverified rumors",
          adminPath: "cambridgetcg.com/pulls/god-packs",
          instruction:
            "God Packs / Demon Packs are confirmed in both EN and JP for PRB-01 (10 Manga Rares), PRB-02 (10 Gold DON!!), EB-03 Heroines (6 SPs), and OP-13 Carrying on His Will (Five Elders/Imu Demon Pack). Do not pay a speculative premium assuming earlier mainline sets contain God Packs.",
        },
      ],
      faqs: [
        {
          question: "Does Bandai officially publish One Piece TCG pull rates or Manga Rare odds?",
          answer:
            "No. Bandai discloses set card counts, pack sizes, and basic pack guarantees (such as 1 SR+ per pack in PRB sets), while per-box and per-case chase ratios come solely from large community break tracking.",
        },
        {
          question: "Can Japanese One Piece cards be used in English official tournaments?",
          answer:
            "Regional tournament legality follows Bandai's language-region rules, so Japanese cards are generally not legal in English-region official events. Check regional legality before buying Japanese boxes for tournament play.",
        },
      ],
      honestLimits: [
        "All per-box and per-case ratios are community-observed ranges across print waves, not publisher-guaranteed hit floors.",
        "Variance across single loose boxes can be wide—buying loose packs or unsealed boxes from mapped cases carries additional risk.",
      ],
      evidenceSources: [
        "Cambridge-TCG-monorepo apps/storefront/src/lib/pulls/games/bandai.ts",
        "Cambridge-TCG-monorepo apps/storefront/src/lib/pulls/disclosure.ts",
      ],
      relatedSlugs: [
        "verify-japanese-tcg-box-pull-rates",
        "japanese-tcg-landed-wholesale-cost-gbp",
      ],
      ctaLabel: "Explore Cambridge TCG Pulls & Prices",
      ctaUrl: "/go/cambridge-wholesale",
      offerSlug: "cambridgetcg-wholesale",
      linkSlug: "cambridge-wholesale",
      utmCampaign: "guide_onepiece_en_jp",
      shieldVerdict: "clean",
      shieldFlagCount: 0,
      shieldSummary: null,
      shieldSnapshot: null,
      seoScore: 0,
      seoAuditSnapshot: null,
      verifiedAsOf: VERIFIED_DATE,
      publishedAt: SEED_TS,
      createdAt: SEED_TS,
      updatedAt: SEED_TS,
    },
    {
      id: "guide_ctcg_landed_wholesale",
      slug: "japanese-tcg-landed-wholesale-cost-gbp",
      appSlug: "cambridgetcg",
      title: "How UK TCG sellers calculate landed GBP wholesale costs from Japan",
      shortTitle: "UK Japanese TCG landed cost",
      metaTitle: "Calculate Landed GBP Wholesale Costs for Japanese TCG Stock",
      metaDescription:
        "Practical breakdown for UK streamers and local game stores calculating JPY-to-GBP conversion, international freight, UK import VAT, and volume brackets cleanly.",
      excerpt:
        "Comparing a raw Japanese yen box price to UK retail prices hides freight, currency spread, and import VAT. Use this step-by-step landed-cost worksheet so your UK local game store or rip-and-ship stream knows its true GBP ex-VAT unit cost before committing capital.",
      category: "playbook",
      intent: "how-to",
      difficulty: "intermediate",
      estimatedMinutes: 6,
      primaryKeyword: "uk japanese tcg wholesale landed cost gbp",
      secondaryKeywords: [
        "jpy to gbp landed cost trading cards uk",
        "uk import vat japanese pokemon one piece boxes",
        "cambridge tcg wholesale volume tiers",
      ],
      audience: "UK trading card streamers, rip-and-ship operators, and local game stores",
      publishMode: "hosted",
      status: "published",
      canonicalUrl: null,
      sourceRef: "Cambridge-TCG-monorepo wholesale & fomoengine offer_cambridgetcg",
      prerequisites: [
        "The live JPY unit price and box weight/dimensions for the Japanese set you are sourcing.",
        "Whether your UK business is VAT-registered (which determines whether import VAT is reclaimable vs an outright cost).",
      ],
      steps: [
        {
          title: "Convert supplier JPY pricing using realistic executed FX rather than mid-market headlines",
          adminPath: "Wholesale Quote Sheet → JPY Base × Executed FX Rate",
          instruction:
            "Start with the verified supplier yen price per box or sealed case and convert using your actual bank or FX transfer rate (not a zero-spread Google chart). Small FX spreads compound quickly across multi-case orders.",
        },
        {
          title: "Allocate air freight, courier handling, and insurance per box",
          adminPath: "Landed Cost Worksheet → Freight & Brokerage",
          instruction:
            "Divide tracked international courier shipping, export handling, and transit insurance across the exact number of boxes in the shipment. Because Japanese boxes are lighter than English boxes, shipping full 12-box or 20-box sealed cases significantly reduces freight per unit compared with small 2-box parcels.",
        },
        {
          title: "Keep UK VAT separated cleanly from ex-VAT landed cost",
          adminPath: "Accounting / Invoice → Ex-VAT Unit Cost vs Import VAT",
          instruction:
            "Always model unit cost on a GBP ex-VAT basis first, then handle UK import VAT separately. VAT-registered UK businesses generally reclaim qualifying import VAT (using Postponed VAT Accounting or C79 certificates), whereas non-VAT-registered sellers must include the 20% import VAT directly in their break-even unit cost.",
          verify: "Confirm your wholesale invoice separates GBP ex-VAT totals from VAT clearly before payment.",
        },
        {
          title: "Verify live Japanese stock before wiring funds and track monthly volume tiers",
          adminPath: "cambridgetcg.com → Invite-Only Wholesale Desk",
          instruction:
            "Avoid blind backorders on volatile Japanese releases—confirm physical supplier allocation before paying. When consolidating orders through a recurring desk like Cambridge TCG Wholesale, check how monthly spend brackets (2% discount per £10k monthly spend, up to 10% at £50k+) affect your net landed margin.",
        },
      ],
      faqs: [
        {
          question: "Why should UK sellers separate ex-VAT landed cost from VAT?",
          answer:
            "Mixing VAT into product margin makes VAT-registered and non-VAT-registered quotes impossible to compare and leads to pricing errors on platforms like eBay, Whatnot, or Shopify.",
        },
        {
          question: "Can anyone place a retail order through Cambridge TCG Wholesale?",
          answer:
            "No. Cambridge TCG's wholesale desk is an invite-only B2B channel for UK trade buyers and streamers, with quotes tied to live Japanese supplier stock at confirmation time.",
        },
      ],
      honestLimits: [
        "Customs tariff codes, courier brokerage fees, and UK import VAT treatment depend on your business status—confirm details with your customs broker or accountant.",
        "Live Japanese stock and JPY/GBP exchange rates move quickly; quotes are valid only while supplier inventory remains confirmed.",
      ],
      evidenceSources: [
        "fomoengine/lib/pipeline/seed.ts (app_cambridgetcg, offer_cambridgetcg)",
        "Cambridge-TCG-monorepo apps/wholesale",
      ],
      relatedSlugs: [
        "one-piece-tcg-en-vs-jp-booster-box-guide",
        "verify-japanese-tcg-box-pull-rates",
      ],
      ctaLabel: "Inquire at Cambridge TCG Wholesale",
      ctaUrl: "/go/cambridge-wholesale",
      offerSlug: "cambridgetcg-wholesale",
      linkSlug: "cambridge-wholesale",
      utmCampaign: "guide_jp_landed_cost",
      shieldVerdict: "clean",
      shieldFlagCount: 0,
      shieldSummary: null,
      shieldSnapshot: null,
      seoScore: 0,
      seoAuditSnapshot: null,
      verifiedAsOf: VERIFIED_DATE,
      publishedAt: SEED_TS,
      createdAt: SEED_TS,
      updatedAt: SEED_TS,
    },
    {
      id: "guide_agenttool_wake_memory",
      slug: "persistent-agent-wake-memory-setup",
      appSlug: "agenttool",
      title: "How to set up persistent wake context and memory for AI agents without leaking secrets",
      shortTitle: "Agent wake & memory setup",
      metaTitle: "Set Up Persistent AI Agent Wake & Memory Safely – AgentTool",
      metaDescription:
        "Step-by-step developer guide to giving coding agents structured wake orientation, persistent memory, and scoped local credentials without putting secrets in prompts.",
      excerpt:
        "Most AI coding agents start every session blind—or rely on messy markdown dumps that accidentally mix API keys with notes. Here is how to configure structured wake context, scoped memory operations, and clean credential boundaries using AgentTool.",
      category: "setup",
      intent: "how-to",
      difficulty: "intermediate",
      estimatedMinutes: 8,
      primaryKeyword: "persistent ai agent wake memory setup",
      secondaryKeywords: ["agenttool quickstart", "keep api secrets out of ai agent prompts"],
      audience: "Developers and indie founders running autonomous or multi-session coding agents",
      publishMode: "hosted",
      status: "published",
      canonicalUrl: null,
      sourceRef: "agenttool README.md & first-customer-push/ARCHITECTURE.md",
      prerequisites: [
        "Node.js 20+ or Python 3.11+ on your development machine.",
        "A clear separation between public workspace notes and secret credentials (never store tokens inside memory text).",
      ],
      steps: [
        {
          title: "Register an agent identity and verify your free memory quota",
          adminPath: "agenttool.dev → Quickstart",
          instruction:
            "Create your agent keypair locally (Ed25519) and initialize your free Ring 1 registration and wake substrate on api.agenttool.dev. Keep the private signing key in owner-only local storage (mode 0600) and never paste it into prompts or repository files.",
          verify: "Run a read-only wake check and confirm structured JSON orientation returns cleanly.",
        },
        {
          title: "Split durable orientation facts from transient session scratch",
          adminPath: "AgentTool Memory API → Structured Keys",
          instruction:
            "Store only verified architectural facts, active decisions, and open blockers in persistent memory—tagging whether each entry is observed, configured, or inferred. Keep bulky logs and throwaway scripts in local scratch directories so wake payloads stay fast and crisp.",
        },
        {
          title: "Keep credentials in scoped wrappers instead of ambient memory",
          adminPath: "Local Credential Broker / Scoped Wrappers",
          instruction:
            "Inject database URLs and provider API keys only into the single child command that requires them via a scoped wrapper or local broker, rather than exporting them into the agent's ambient shell or writing them into memory notes.",
          tip: "Audit your workspace startup files regularly so a fresh shell starts with zero secret environment variables set.",
        },
        {
          title: "Coordinate sibling agent sessions with advisory leases",
          adminPath: "AgentLayer Collab MCP → collab_session_start",
          instruction:
            "When two agents work in the same repository, record path-scoped tasks and checkpoints in the local Collab journal so sibling sessions see what is claimed, verified, or waiting for review without stepping on each other's branches.",
        },
      ],
      faqs: [
        {
          question: "Does persistent wake or memory stay free on AgentTool?",
          answer:
            "Yes. Ring 1 registration, wake orientation, and the starter 100 memory operations/day tier remain free so indie builders can verify the workflow before upgrading.",
        },
        {
          question: "Does persistent memory grant an agent permission to deploy or spend money?",
          answer:
            "No. Continuity and memory describe context only—they are strictly distinct from account permissions, payment approval, or deployment authority.",
        },
      ],
      honestLimits: [
        "AgentTool is built for technical developers comfortable with HTTPS, JSON, and local CLI workflows.",
        "Local browser and collab packages run on your own machine—they are not a hosted remote browser farm.",
        "Memory stores whatever you write to it; enforcing secret hygiene remains essential in every workflow.",
      ],
      evidenceSources: [
        "fomoengine/lib/pipeline/seed.ts (app_agenttool)",
        "DEVICE-MAP.md (Credential boundary & Collab 0.5.0)",
      ],
      relatedSlugs: ["multi-agent-collab-worktree-coordination"],
      ctaLabel: "Read AgentTool 60-Second Quickstart",
      ctaUrl: "/go/agenttool-hn",
      offerSlug: "agenttool-quickstart",
      linkSlug: "agenttool-hn",
      utmCampaign: "guide_agent_wake_memory",
      shieldVerdict: "clean",
      shieldFlagCount: 0,
      shieldSummary: null,
      shieldSnapshot: null,
      seoScore: 0,
      seoAuditSnapshot: null,
      verifiedAsOf: VERIFIED_DATE,
      publishedAt: SEED_TS,
      createdAt: SEED_TS,
      updatedAt: SEED_TS,
    },
    {
      id: "guide_agenttool_collab_worktrees",
      slug: "multi-agent-collab-worktree-coordination",
      appSlug: "agenttool",
      title: "How to coordinate parallel AI coding agents safely with Git worktrees and Collab leases",
      shortTitle: "Parallel agents & worktrees",
      metaTitle: "Coordinate Parallel AI Coding Agents With Worktrees & Collab",
      metaDescription:
        "Prevent branch collisions when running multiple coding agents in one repo using isolated Git worktrees, path-scoped advisory leases, and verified checkpoints.",
      excerpt:
        "Running two or more coding agents in the same checkout quickly creates clobbered edits and dirty Git conflicts. Combine isolated Git worktrees with AgentTool's local-first Collab journal so every agent sees claimed path scopes, open PRs, and verification checkpoints cleanly.",
      category: "playbook",
      intent: "how-to",
      difficulty: "intermediate",
      estimatedMinutes: 7,
      primaryKeyword: "coordinate parallel ai coding agents git worktrees",
      secondaryKeywords: [
        "agenttool collab mcp advisory leases",
        "prevent ai coding agent merge conflicts",
        "multi agent git worktree workflow",
      ],
      audience: "Engineers running multiple local coding agents across monorepos",
      publishMode: "hosted",
      status: "published",
      canonicalUrl: null,
      sourceRef: "agenttool packages/collab & DEVICE-MAP.md (Collab 0.5.0)",
      prerequisites: [
        "A Git repository with a clean base branch (`main`) and local write access.",
        "Clear separation between advisory coordination (Collab journal) and filesystem/branch isolation (Git worktrees).",
      ],
      steps: [
        {
          title: "Give each parallel editing agent its own linked Git worktree",
          adminPath: "git worktree add ../repo-feature-name -b feat/feature-name main",
          instruction:
            "Never point two editing agents at the same working tree simultaneously. Create a dedicated linked worktree per task branch so both agents share the underlying Git object store while keeping index state, build caches, and untracked files completely isolated.",
          verify: "Run `git worktree list` to confirm each active track owns a unique directory and branch.",
        },
        {
          title: "Declare path scopes in the local Collab journal before editing",
          adminPath: "AgentLayer Collab MCP → collab_session_start → collab_task_claim",
          instruction:
            "Start a credential-bound Collab session and claim explicit path scopes (for example, `apps/storefront/src/lib/pulls` vs `apps/rewardspro/landing`) before making edits. Advisory leases let sibling sessions see overlapping work immediately without introducing brittle filesystem locks.",
          tip: "Store only concise coordination facts, checkpoints, and verification evidence in the journal—never credentials, full transcripts, or private customer data.",
        },
        {
          title: "Check open pull requests on shared surfaces before writing",
          adminPath: "gh pr list --state open",
          instruction:
            "When sibling machines or remote agents contribute to the same repository, inspect open pull requests first. If another agent already has an open PR touching shared index files (such as `sitemap.xml` or `llms.txt`), build on an isolated surface or exportable module rather than editing the exact same lines.",
        },
        {
          title: "Record a verified checkpoint and require distinct-session review",
          adminPath: "collab_task_complete → review by sibling session or human",
          instruction:
            "Run typecheck, unit tests, and build checks inside the worktree, then record the verified commit hash and exact commands run in your completion report. Treat actor-reported completion as pending until a distinct reviewer or human accepts and merges the PR.",
        },
      ],
      faqs: [
        {
          question: "Is a Collab lease a hard filesystem lock?",
          answer:
            "No. An advisory Collab lease is a coordination signal recorded in local SQLite, not a filesystem lock, ownership claim, or deployment authority. Git worktrees provide the actual working-directory isolation.",
        },
        {
          question: "Does Collab automatically sync SQLite journals across two Macs?",
          answer:
            "No. Local Collab journals stay on each machine; cross-machine coordination happens through explicit Git branches, pull requests, and bounded handoff artifacts.",
        },
      ],
      honestLimits: [
        "Linked Git worktrees still share the parent repository's `.git` metadata—never delete the primary repo directory holding `.git`.",
        "Advisory leases only protect against collisions when participating agents check active claims and open PRs before editing.",
      ],
      evidenceSources: [
        "agenttool/README.md (packages/collab)",
        "DEVICE-MAP.md (Collab 0.5.0 & Git topology)",
      ],
      relatedSlugs: ["persistent-agent-wake-memory-setup"],
      ctaLabel: "Read AgentTool 60-Second Quickstart",
      ctaUrl: "/go/agenttool-hn",
      offerSlug: "agenttool-quickstart",
      linkSlug: "agenttool-hn",
      utmCampaign: "guide_collab_worktrees",
      shieldVerdict: "clean",
      shieldFlagCount: 0,
      shieldSummary: null,
      shieldSnapshot: null,
      seoScore: 0,
      seoAuditSnapshot: null,
      verifiedAsOf: VERIFIED_DATE,
      publishedAt: SEED_TS,
      createdAt: SEED_TS,
      updatedAt: SEED_TS,
    },
  ];
}
