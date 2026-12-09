/**
 * Unified SEO, Product Truth, and Authenticity Shield auditor for how-to guides.
 *
 * Every guide passes three orthogonal gates before it can be marked published:
 *  1. Authenticity Shield Copy Gate — catches fake urgency, scarcity pressure,
 *     guilt-trip CTAs, and scam patterns.
 *  2. Product Truth Policy — enforces per-app verified claims, banned terms,
 *     required disclosures (e.g. RewardsPro "you fund the cashback"), and UTM
 *     hygiene (no "shopify" inside RewardsPro UTM values).
 *  3. Technical SEO & Answer-Engine Structure — title/description budgets,
 *     primary keyword alignment, HowTo step depth, FAQPage Q&As, honest limits,
 *     evidence provenance, and internal cluster link resolution.
 */
import { runCopyGate } from "@/lib/pipeline/copy-gate";
import type { CopyGateSnapshot } from "@/lib/pipeline/types";
import { buildGuideCtaUrl, getProductSeoPolicy } from "./policies";
import type {
  SeoAuditCheck,
  SeoAuditSnapshot,
  SeoGuideRecord,
} from "./types";

export type AuditableGuideInput = Pick<
  SeoGuideRecord,
  | "slug"
  | "appSlug"
  | "title"
  | "metaTitle"
  | "metaDescription"
  | "excerpt"
  | "primaryKeyword"
  | "secondaryKeywords"
  | "publishMode"
  | "canonicalUrl"
  | "prerequisites"
  | "steps"
  | "faqs"
  | "honestLimits"
  | "evidenceSources"
  | "relatedSlugs"
  | "ctaLabel"
  | "ctaUrl"
  | "utmCampaign"
>;

export function composeGuideReadableText(guide: AuditableGuideInput): string {
  const parts: string[] = [
    guide.title,
    guide.metaTitle,
    guide.metaDescription,
    guide.excerpt,
    ...guide.prerequisites,
    ...guide.steps.flatMap((s) => [s.title, s.instruction, s.tip ?? "", s.verify ?? ""]),
    ...guide.faqs.flatMap((f) => [f.question, f.answer]),
    ...guide.honestLimits,
    guide.ctaLabel,
  ];
  return parts
    .map((p) => p.trim())
    .filter((p) => p.length > 0)
    .join("\n\n");
}

export function countWords(text: string): number {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  return tokens.length;
}

function keywordCoverageRatio(keyword: string, haystack: string): number {
  const stopWords = new Set(["how", "to", "a", "an", "the", "on", "in", "for", "and", "of", "with", "vs"]);
  const words = keyword
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2 && !stopWords.has(w));
  if (words.length === 0) return 1;
  const lower = haystack.toLowerCase();
  const matched = words.filter((w) => lower.includes(w)).length;
  return matched / words.length;
}

export interface FullGuideAuditResult {
  seoAudit: SeoAuditSnapshot;
  shield: CopyGateSnapshot;
}

export function composeGuideScanBlocks(guide: AuditableGuideInput): string[] {
  const blocks: string[] = [];
  const hero = [guide.title, guide.metaTitle, guide.metaDescription, guide.excerpt, guide.ctaLabel]
    .map((p) => p.trim())
    .filter(Boolean)
    .join("\n\n");
  if (hero) blocks.push(hero);

  for (const prereq of guide.prerequisites) {
    if (prereq.trim()) blocks.push(prereq.trim());
  }
  for (const step of guide.steps) {
    const text = [step.title, step.instruction, step.tip ?? "", step.verify ?? ""]
      .map((p) => p.trim())
      .filter(Boolean)
      .join("\n\n");
    if (text) blocks.push(text);
  }
  for (const faq of guide.faqs) {
    const text = [faq.question, faq.answer]
      .map((p) => p.trim())
      .filter(Boolean)
      .join("\n\n");
    if (text) blocks.push(text);
  }
  for (const lim of guide.honestLimits) {
    if (lim.trim()) blocks.push(lim.trim());
  }
  return blocks;
}

async function runLongFormGuideCopyGate(guide: AuditableGuideInput): Promise<CopyGateSnapshot> {
  const blocks = composeGuideScanBlocks(guide);
  if (blocks.length === 0) {
    return runCopyGate({ rawText: "" });
  }

  const results = await Promise.all(blocks.map((block) => runCopyGate({ rawText: block })));
  const seenKeys = new Set<string>();
  const mergedFlags: CopyGateSnapshot["flags"] = [];
  let scamWarning = false;
  let checkedBy = results[0]!.checkedBy;
  let rulesetVersion = results[0]!.rulesetVersion;

  for (const res of results) {
    if (res.scamWarning) scamWarning = true;
    checkedBy = res.checkedBy;
    rulesetVersion = res.rulesetVersion;
    for (const flag of res.flags) {
      const key = `${flag.categoryId}:${(flag.evidence ?? "").toLowerCase()}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        mergedFlags.push(flag);
      }
    }
  }

  const hasDanger = scamWarning || mergedFlags.some((f) => f.severity === "danger");
  const hasCaution = mergedFlags.some((f) => f.severity === "caution");

  let verdict: CopyGateSnapshot["verdict"] = "clean";
  let summary = "Clean — zero manipulative pressure tactics detected across guide sections.";
  if (hasDanger) {
    verdict = "blocked";
    summary =
      results.find((r) => r.verdict === "blocked")?.summary ??
      "Blocked — a section matched a high-risk pressure or scam pattern.";
  } else if (hasCaution) {
    verdict = "caution";
    summary = `${mergedFlags.filter((f) => f.severity === "caution").length} caution pressure signal(s) worth reviewing.`;
  } else if (mergedFlags.length > 0) {
    // Info-only mentions (e.g. naming "VIP" inside a Shopify VIP tier guide) stay visible without marking the guide deceptive.
    verdict = "clean";
    summary = `Clean (${mergedFlags.length} informational note(s): ${mergedFlags.map((f) => f.label).join(", ")}).`;
  }

  return {
    verdict,
    flagCount: mergedFlags.length,
    scamWarning,
    summary,
    checkedBy,
    checkedAt: new Date().toISOString(),
    rulesetVersion,
    flags: mergedFlags,
  };
}

export async function auditSeoGuide(
  guide: AuditableGuideInput,
  clusterGuides: readonly Pick<SeoGuideRecord, "slug" | "appSlug">[] = [],
): Promise<FullGuideAuditResult> {
  const policy = getProductSeoPolicy(guide.appSlug);
  const fullText = composeGuideReadableText(guide);
  const wordCount = countWords(fullText);
  const checks: SeoAuditCheck[] = [];
  const isSyncedExternal = guide.publishMode === "synced-external";

  // 1. Authenticity Shield Copy Gate (evaluated per coherent section to prevent cross-paragraph false scam alerts)
  const shield = await runLongFormGuideCopyGate(guide);
  if (shield.verdict === "blocked") {
    checks.push({
      id: "shield-copy-gate",
      group: "shield",
      label: "Authenticity Shield Copy Gate",
      severity: "fail",
      detail: `Blocked by Shield (${shield.flagCount} flag${shield.flagCount === 1 ? "" : "s"}): ${shield.summary}`,
    });
  } else if (shield.verdict === "caution") {
    checks.push({
      id: "shield-copy-gate",
      group: "shield",
      label: "Authenticity Shield Copy Gate",
      severity: "warn",
      detail: `Caution (${shield.flagCount} pressure signal${shield.flagCount === 1 ? "" : "s"}): ${shield.flags.map((f) => f.label).join(", ")}`,
    });
  } else {
    checks.push({
      id: "shield-copy-gate",
      group: "shield",
      label: "Authenticity Shield Copy Gate",
      severity: "pass",
      detail: "Clean — zero dark-pattern or manipulative FOMO triggers detected.",
    });
  }

  // 2. Product Truth Policy — Banned terms
  const bannedHits = policy.bannedTerms.filter((rule) => rule.pattern.test(fullText));
  if (bannedHits.length > 0) {
    checks.push({
      id: "truth-banned-terms",
      group: "truth",
      label: `${policy.productName} banned-term guardrail`,
      severity: "fail",
      detail: bannedHits.map((b) => `${b.label}: ${b.reason}`).join(" | "),
    });
  } else {
    checks.push({
      id: "truth-banned-terms",
      group: "truth",
      label: `${policy.productName} banned-term guardrail`,
      severity: "pass",
      detail: `No retired pricing, brand-spelling drift, or forbidden phrases found for ${policy.productName}.`,
    });
  }

  // 3. Product Truth Policy — Required disclosures (skipped for thin external index stubs)
  if (!isSyncedExternal) {
    for (const disclosure of policy.requiredDisclosures) {
      const triggered = disclosure.whenMatches === null || disclosure.whenMatches.test(fullText);
      if (!triggered) continue;
      const present = disclosure.mustMatch.test(fullText);
      checks.push({
        id: `truth-disclosure-${disclosure.id}`,
        group: "truth",
        label: disclosure.label,
        severity: present ? "pass" : "fail",
        detail: present ? "Required truthful disclosure is present." : disclosure.reason,
      });
    }
  }

  // 4. UTM & Canonical Hygiene
  const resolvedCta = buildGuideCtaUrl({
    appSlug: guide.appSlug,
    baseUrl: guide.ctaUrl,
    utmCampaign: guide.utmCampaign,
  });
  const forbiddenUtmHits: string[] = [];
  if (resolvedCta.startsWith("http://") || resolvedCta.startsWith("https://")) {
    try {
      const parsed = new URL(resolvedCta);
      for (const [k, v] of parsed.searchParams.entries()) {
        if (!k.startsWith("utm_")) continue;
        for (const bad of policy.utmPolicy.forbiddenUtmValueSubstrings) {
          if (v.toLowerCase().includes(bad.toLowerCase())) {
            forbiddenUtmHits.push(`${k}=${v} contains forbidden token '${bad}'`);
          }
        }
      }
    } catch {
      forbiddenUtmHits.push("CTA URL is not a valid URL.");
    }
  }
  if (guide.utmCampaign) {
    for (const bad of policy.utmPolicy.forbiddenUtmValueSubstrings) {
      if (guide.utmCampaign.toLowerCase().includes(bad.toLowerCase())) {
        forbiddenUtmHits.push(`utmCampaign '${guide.utmCampaign}' contains forbidden token '${bad}'`);
      }
    }
  }
  checks.push({
    id: "truth-utm-hygiene",
    group: "truth",
    label: "Cookieless UTM hygiene",
    severity: forbiddenUtmHits.length === 0 ? "pass" : "fail",
    detail:
      forbiddenUtmHits.length === 0
        ? "CTA parameters follow product UTM policy with zero forbidden tokens."
        : forbiddenUtmHits.join("; "),
  });

  if (guide.publishMode === "export-canonical" || guide.publishMode === "synced-external") {
    const validCanonical =
      Boolean(guide.canonicalUrl) &&
      (guide.canonicalUrl!.startsWith("https://") || guide.canonicalUrl!.startsWith("http://"));
    checks.push({
      id: "seo-canonical-ownership",
      group: "seo",
      label: "External canonical URL declared",
      severity: validCanonical ? "pass" : "fail",
      detail: validCanonical
        ? `Canonical points cleanly to ${guide.canonicalUrl} (prevents duplicate-content split).`
        : `Publish mode '${guide.publishMode}' requires a full https:// canonicalUrl on the target product domain.`,
    });
  } else {
    checks.push({
      id: "seo-canonical-ownership",
      group: "seo",
      label: "Self-canonical hosted route",
      severity: "pass",
      detail: `Hosted directly at /guides/${guide.appSlug}/${guide.slug} with self-canonical and sitemap entry.`,
    });
  }

  // 5. Technical SEO: Meta title & description budgets
  const metaTitleLen = guide.metaTitle.trim().length;
  checks.push({
    id: "seo-meta-title-length",
    group: "seo",
    label: "Meta title length (35–68 chars)",
    severity: metaTitleLen >= 35 && metaTitleLen <= 68 ? "pass" : metaTitleLen >= 25 && metaTitleLen <= 80 ? "warn" : "fail",
    detail: `${metaTitleLen} characters (${metaTitleLen < 35 ? "too short for clear SERP intent" : metaTitleLen > 68 ? "likely to truncate in Google SERPs" : "ideal SERP width"}).`,
  });

  const metaDescLen = guide.metaDescription.trim().length;
  checks.push({
    id: "seo-meta-description-length",
    group: "seo",
    label: "Meta description length (110–160 chars)",
    severity: metaDescLen >= 110 && metaDescLen <= 160 ? "pass" : metaDescLen >= 80 && metaDescLen <= 185 ? "warn" : "fail",
    detail: `${metaDescLen} characters (${metaDescLen < 110 ? "add concrete details to raise organic CTR" : metaDescLen > 160 ? "may truncate in SERP snippets" : "ideal SERP snippet length"}).`,
  });

  // 6. Primary keyword coverage across title, metaTitle, and excerpt
  const titleCov = keywordCoverageRatio(guide.primaryKeyword, `${guide.title} ${guide.metaTitle}`);
  const bodyCov = keywordCoverageRatio(guide.primaryKeyword, `${guide.slug.replace(/-/g, " ")} ${guide.excerpt}`);
  checks.push({
    id: "seo-keyword-alignment",
    group: "seo",
    label: "Primary search-query alignment",
    severity: titleCov >= 0.75 && bodyCov >= 0.6 ? "pass" : titleCov >= 0.5 ? "warn" : "fail",
    detail: `Core terms from "${guide.primaryKeyword}" matched ${Math.round(titleCov * 100)}% in headings and ${Math.round(bodyCov * 100)}% in slug/lead.`,
  });

  // 7. How-To instructional depth, FAQs, honest limits, and evidence (full guides)
  if (!isSyncedExternal) {
    checks.push({
      id: "structure-howto-steps",
      group: "structure",
      label: "Actionable HowTo steps (≥ 3)",
      severity: guide.steps.length >= 3 ? "pass" : guide.steps.length >= 1 ? "warn" : "fail",
      detail: `${guide.steps.length} numbered step${guide.steps.length === 1 ? "" : "s"} structured for Schema.org HowTo JSON-LD.`,
    });

    checks.push({
      id: "structure-word-depth",
      group: "structure",
      label: "Instructional depth (≥ 350 words)",
      severity: wordCount >= 350 ? "pass" : wordCount >= 200 ? "warn" : "fail",
      detail: `${wordCount} words across intro, steps, troubleshooting FAQs, and honest limits.`,
    });

    checks.push({
      id: "structure-faqs",
      group: "structure",
      label: "FAQPage answer coverage (≥ 2 Q&As)",
      severity: guide.faqs.length >= 2 ? "pass" : guide.faqs.length === 1 ? "warn" : "fail",
      detail: `${guide.faqs.length} verified Q&A entr${guide.faqs.length === 1 ? "y" : "ies"} for FAQPage JSON-LD and AI answer engines.`,
    });

    checks.push({
      id: "structure-honest-limits",
      group: "structure",
      label: "Honest limits & skip-if boundaries",
      severity: guide.honestLimits.length >= 1 ? "pass" : "warn",
      detail:
        guide.honestLimits.length >= 1
          ? `${guide.honestLimits.length} explicit limit${guide.honestLimits.length === 1 ? "" : "s"} disclosed up front.`
          : "Add at least one honest limit or prerequisite caveat so the guide earns reader trust.",
    });

    checks.push({
      id: "structure-evidence-sources",
      group: "truth",
      label: "Code / documentation provenance",
      severity: guide.evidenceSources.length >= 1 ? "pass" : "warn",
      detail:
        guide.evidenceSources.length >= 1
          ? `${guide.evidenceSources.length} source locator${guide.evidenceSources.length === 1 ? "" : "s"} attached.`
          : "Cite code files or official docs that verify these steps.",
    });
  }

  // 8. Internal cluster cross-link check
  const knownSlugs = new Set(
    clusterGuides
      .filter((g) => g.appSlug === guide.appSlug)
      .map((g) => g.slug),
  );
  if (guide.relatedSlugs.length === 0) {
    checks.push({
      id: "links-internal-cluster",
      group: "links",
      label: "Internal topic-cluster cross-links",
      severity: "warn",
      detail: "No related guides linked yet — link 1–3 sibling guides in the same product cluster to strengthen crawlability.",
    });
  } else {
    const missing = clusterGuides.length > 0
      ? guide.relatedSlugs.filter((slug) => slug !== guide.slug && !knownSlugs.has(slug))
      : [];
    const selfRef = guide.relatedSlugs.includes(guide.slug);
    checks.push({
      id: "links-internal-cluster",
      group: "links",
      label: "Internal topic-cluster cross-links",
      severity: missing.length === 0 && !selfRef ? "pass" : "warn",
      detail:
        missing.length === 0 && !selfRef
          ? `${guide.relatedSlugs.length} internal cluster link${guide.relatedSlugs.length === 1 ? "" : "s"} resolved cleanly.`
          : [
              selfRef ? "Contains self-link." : null,
              missing.length > 0 ? `Unresolved sibling slug(s): ${missing.join(", ")}.` : null,
            ]
              .filter(Boolean)
              .join(" "),
    });
  }

  const passCount = checks.filter((c) => c.severity === "pass").length;
  const warnCount = checks.filter((c) => c.severity === "warn").length;
  const failCount = checks.filter((c) => c.severity === "fail").length;

  const rawPoints = passCount * 1 + warnCount * 0.5;
  const score = checks.length === 0 ? 0 : Math.round((rawPoints / checks.length) * 100);

  // Publish gate: never publish if Shield blocks or ANY truth/canonical fail exists
  const blockingFails = checks.filter(
    (c) => c.severity === "fail" && (c.group === "shield" || c.group === "truth" || c.id === "seo-canonical-ownership"),
  );
  const publishReady = blockingFails.length === 0 && failCount === 0;

  return {
    shield,
    seoAudit: {
      score,
      publishReady,
      wordCount,
      checkedAt: new Date().toISOString(),
      failCount,
      warnCount,
      passCount,
      checks,
    },
  };
}
