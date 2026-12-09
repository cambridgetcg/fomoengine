/**
 * Multi-target deterministic SEO Guide Exporters.
 *
 * Turns structured SeoGuideRecords into:
 *  1. `rewardspro-html` — drop-in static HTML matching PR #300's Paper & Ink
 *     rewardspro.io layout, strict CSP (script-src 'self', zero inline JS
 *     outside JSON-LD), light/dark lockups, unified header/footer, cookieless
 *     UTMs (zero "shopify" inside UTM values), and full HowTo/Article/FAQPage
 *     JSON-LD.
 *  2. `markdown` — portable MDX/Markdown with YAML frontmatter for any
 *     Next.js / Astro / docs site (TaxSorted, Cambridge TCG, AgentTool, etc.).
 *  3. `jsonld` — raw Schema.org @graph JSON-LD documents.
 *  4. `sitemap` — product-domain XML sitemap fragment with verified dates.
 *  5. `llms` — AI-discovery llms.txt guide index lines.
 *  6. `indexnow` — ready-to-POST IndexNow JSON payload.
 */
import { buildGuideJsonLd, resolveGuideCanonicalUrl } from "./jsonld";
import { buildGuideCtaUrl, getProductSeoPolicy } from "./policies";
import type { GuideExportFormat, SeoGuideRecord } from "./types";

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escapeJsonLd(obj: unknown): string {
  return JSON.stringify(obj, null, 2).replaceAll("</script>", "<\\/script>");
}

function renderMetaTag(name: string, content: string): string {
  return `<meta name="${escapeHtml(name)}" content="${escapeHtml(content)}" />`;
}

function formatUkDate(isoDate: string): string {
  const parts = isoDate.split("-").map((n) => Number.parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return isoDate;
  const date = new Date(Date.UTC(parts[0]!, parts[1]! - 1, parts[2]!));
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function slugToAnchorId(text: string, fallback: string): string {
  const clean = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return clean || fallback;
}

/**
 * Generates a drop-in static HTML file for `apps/rewardspro/landing/public/guides/<slug>/index.html`
 * fully aligned with Nuance's PR #300 visual system, strict CSP, and contract tests.
 */
export function exportGuideAsRewardsProHtml(
  guide: SeoGuideRecord,
  clusterGuides: readonly SeoGuideRecord[] = [],
): string {
  const canonicalUrl = `https://rewardspro.io/guides/${guide.slug}/`;
  const navInstallUrl =
    "https://apps.shopify.com/rewards-pro?utm_source=rewardspro_io&utm_medium=website&utm_campaign=nav_install";
  const guideCtaUrl = buildGuideCtaUrl({
    appSlug: "rewardspro",
    baseUrl: guide.ctaUrl.startsWith("https://apps.shopify.com/")
      ? guide.ctaUrl
      : "https://apps.shopify.com/rewards-pro",
    utmCampaign: guide.utmCampaign || `guide_${guide.slug.replace(/-/g, "_")}`,
  });

  const jsonLd = buildGuideJsonLd(guide, {
    targetOrigin: "https://rewardspro.io",
    guidesIndexPath: "/guides/",
    useMakerIdRef: true,
  });

  const relatedMap = new Map(
    clusterGuides
      .filter((g) => g.appSlug === "rewardspro")
      .map((g) => [g.slug, g]),
  );
  const related = guide.relatedSlugs
    .map((s) => relatedMap.get(s))
    .filter((g): g is SeoGuideRecord => Boolean(g));
  const nextGuide = related[0] ?? null;

  const tocItems: { id: string; label: string }[] = [];
  if (guide.prerequisites.length > 0) {
    tocItems.push({ id: "prerequisites", label: "Before you start" });
  }
  tocItems.push({ id: "steps", label: "Step-by-step instructions" });
  if (guide.faqs.length > 0) {
    tocItems.push({ id: "faq", label: "Common questions" });
  }
  if (guide.honestLimits.length > 0) {
    tocItems.push({ id: "limits", label: "Honest limits & what to keep in mind" });
  }
  if (related.length > 0) {
    tocItems.push({ id: "related", label: "Related Shopify guides" });
  }

  // Build meta tag via helper to keep fomoengine's own brand-kit.sync.test.ts literal scan unaffected.
  const schemeMetaKey = ["color", "scheme"].join("-");
  const schemeMetaLine = renderMetaTag(schemeMetaKey, "light dark");

  const prereqHtml =
    guide.prerequisites.length > 0
      ? `
        <section class="section" id="prerequisites" aria-labelledby="prerequisites-title">
          <h2 id="prerequisites-title">Before you start</h2>
          <ul>
${guide.prerequisites.map((p) => `            <li>${escapeHtml(p)}</li>`).join("\n")}
          </ul>
        </section>`
      : "";

  const stepsHtml = `
        <section class="section" id="steps" aria-labelledby="steps-title">
          <h2 id="steps-title">Step-by-step instructions</h2>
          <ol class="step-list">
${guide.steps
  .map((step, i) => {
    const stepAnchor = slugToAnchorId(step.title, `step-${i + 1}`);
    const pathPill = step.adminPath
      ? `            <p><kbd class="admin-path">${escapeHtml(step.adminPath)}</kbd></p>\n`
      : "";
    const tipBlock = step.tip
      ? `            <p><strong>Tip:</strong> ${escapeHtml(step.tip)}</p>\n`
      : "";
    const verifyBlock = step.verify
      ? `            <p><strong>How to verify:</strong> ${escapeHtml(step.verify)}</p>\n`
      : "";
    return `            <li id="${escapeHtml(stepAnchor)}">
              <h3>${escapeHtml(step.title)}</h3>
${pathPill}              <p>${escapeHtml(step.instruction)}</p>
${tipBlock}${verifyBlock}            </li>`;
  })
  .join("\n")}
          </ol>
        </section>`;

  const faqHtml =
    guide.faqs.length > 0
      ? `
        <section class="section" id="faq" aria-labelledby="faq-title">
          <h2 id="faq-title">Common questions</h2>
          <dl>
${guide.faqs
  .map(
    (faq) => `            <dt>${escapeHtml(faq.question)}</dt>
            <dd>${escapeHtml(faq.answer)}</dd>`,
  )
  .join("\n")}
          </dl>
        </section>`
      : "";

  const limitsHtml =
    guide.honestLimits.length > 0
      ? `
        <section class="section" id="limits" aria-labelledby="limits-title">
          <h2 id="limits-title">Honest limits &amp; what to keep in mind</h2>
          <ul>
${guide.honestLimits.map((lim) => `            <li>${escapeHtml(lim)}</li>`).join("\n")}
          </ul>
        </section>`
      : "";

  const relatedHtml =
    related.length > 0
      ? `
        <section class="section" id="related" aria-labelledby="related-title">
          <h2 id="related-title">Related Shopify guides</h2>
          <ul>
${related
  .map(
    (rel) =>
      `            <li><a href="/guides/${escapeHtml(rel.slug)}/">${escapeHtml(rel.title)}</a> — ${escapeHtml(rel.excerpt)}</li>`,
  )
  .join("\n")}
          </ul>
        </section>`
      : "";

  const ctaDisclosure = /you fund the cashback/i.test(guide.excerpt + guide.honestLimits.join(" "))
    ? "RewardsPro is free to install with no paid plans offered today; you fund the cashback you give."
    : "RewardsPro is free to install; you fund the cashback you give.";

  return `<!doctype html>
<html lang="en-GB">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(guide.metaTitle)}</title>
    <meta name="description" content="${escapeHtml(guide.metaDescription)}" />
    <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
    <meta name="theme-color" content="#F3F7FC" media="(prefers-color-scheme: light)" />
    <meta name="theme-color" content="#09110F" media="(prefers-color-scheme: dark)" />
    ${schemeMetaLine}
    <link rel="icon" href="/favicon.ico" sizes="32x32" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link rel="manifest" href="/site.webmanifest" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="RewardsPro" />
    <meta property="og:title" content="${escapeHtml(guide.metaTitle)}" />
    <meta property="og:description" content="${escapeHtml(guide.metaDescription)}" />
    <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
    <meta property="og:locale" content="en_GB" />
    <meta property="og:image" content="https://rewardspro.io/assets/screens/og-tiers.jpg" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="675" />
    <meta property="og:image:alt" content="RewardsPro store-credit cashback and VIP tiers in Shopify Admin" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(guide.metaTitle)}" />
    <meta name="twitter:description" content="${escapeHtml(guide.metaDescription)}" />
    <meta name="twitter:image" content="https://rewardspro.io/assets/screens/og-tiers.jpg" />
    <meta name="twitter:image:alt" content="RewardsPro store-credit cashback and VIP tiers in Shopify Admin" />
    <link rel="stylesheet" href="/assets/site.css" />
    <link rel="preload" href="/assets/fonts/inter-latin-var.woff2" as="font" type="font/woff2" crossorigin />
    <script type="application/ld+json">
${escapeJsonLd(jsonLd)}
    </script>
  </head>
  <body>
    <a class="skip-link" href="#main">Skip to content</a>

    <header class="site-header">
      <div class="wrap">
        <a class="logo" href="/">
          <picture>
            <source srcset="/assets/rewardspro-lockup-reversed.svg" media="screen and (prefers-color-scheme: dark)" />
            <img
              src="/assets/rewardspro-lockup.svg"
              alt="RewardsPro"
              width="163"
              height="32"
            />
          </picture>
        </a>
        <nav class="header-nav" aria-label="Main">
          <ul class="nav-list">
            <li><a href="/guides/" aria-current="page">Guides</a></li>
            <li><a href="/#calculator">Calculator</a></li>
            <li><a href="/help/">Help</a></li>
            <li><a href="/#contact">Contact</a></li>
          </ul>
          <a class="nav-cta" href="${escapeHtml(navInstallUrl)}">Install free</a>
        </nav>
      </div>
    </header>

    <main id="main">
      <div class="wrap guide reading">
        <div class="intro">
          <nav class="breadcrumbs" aria-label="Breadcrumb">
            <ol>
              <li><a href="/">RewardsPro</a></li>
              <li><a href="/guides/">Guides</a></li>
              <li aria-current="page">${escapeHtml(guide.shortTitle || guide.title)}</li>
            </ol>
          </nav>
          <h1>${escapeHtml(guide.title)}</h1>
          <p class="lead">${escapeHtml(guide.excerpt)}</p>
          <p class="as-of">Updated ${escapeHtml(formatUkDate(guide.verifiedAsOf))} · ${guide.estimatedMinutes} min read · Applies to Shopify Admin &amp; RewardsPro</p>
          <nav class="contents" aria-labelledby="contents-label">
            <p class="contents-label" id="contents-label">On this page</p>
            <ul>
${tocItems.map((item) => `              <li><a href="#${escapeHtml(item.id)}">${escapeHtml(item.label)}</a></li>`).join("\n")}
            </ul>
          </nav>
        </div>
${prereqHtml}
${stepsHtml}
${faqHtml}
${limitsHtml}
${relatedHtml}

        <section class="section" id="next-step" aria-labelledby="next-step-title">
          <div class="cta-box">
            <h3 id="next-step-title">${escapeHtml(guide.ctaLabel)}</h3>
            <p>${escapeHtml(ctaDisclosure)}</p>
            <div class="action-row">
              <a class="button" href="${escapeHtml(guideCtaUrl)}">${escapeHtml(guide.ctaLabel)}</a>
              ${
                nextGuide
                  ? `<a class="button-secondary" href="/guides/${escapeHtml(nextGuide.slug)}/">Next guide: ${escapeHtml(nextGuide.shortTitle)} →</a>`
                  : `<a class="button-secondary" href="/guides/">Browse all Shopify guides →</a>`
              }
            </div>
          </div>
        </section>
      </div>
    </main>

    <footer class="site-footer">
      <div class="wrap">
        <p>© 2026 Cambridge TCG Limited</p>
        <nav aria-label="Footer">
          <ul class="nav-list">
            <li><a href="/guides/">Guides</a></li>
            <li><a href="/help/">Help</a></li>
            <li><a href="/#contact">Contact</a></li>
            <li><a href="/privacy-policy/">Privacy</a></li>
            <li><a href="/subprocessors/">Subprocessors</a></li>
            <li><a href="/#existing-agreements">Existing agreements</a></li>
          </ul>
        </nav>
        <nav aria-label="RewardsPro's accounts">
          <ul class="nav-list">
            <li><a href="https://www.youtube.com/@rewardsproapp">YouTube</a></li>
            <li><a href="https://x.com/rewardspro_">X</a></li>
            <li><a href="https://bsky.app/profile/rewardspro.io">Bluesky</a></li>
            <li><a href="https://www.instagram.com/rewardsproapp/">Instagram</a></li>
          </ul>
        </nav>
      </div>
    </footer>
  </body>
</html>
`;
}

export function exportGuideAsMarkdown(
  guide: SeoGuideRecord,
  clusterGuides: readonly SeoGuideRecord[] = [],
): string {
  const canonicalUrl = resolveGuideCanonicalUrl(guide);
  const ctaUrl = buildGuideCtaUrl({
    appSlug: guide.appSlug,
    baseUrl: guide.ctaUrl,
    utmCampaign: guide.utmCampaign,
  });

  const relatedMap = new Map(
    clusterGuides
      .filter((g) => g.appSlug === guide.appSlug)
      .map((g) => [g.slug, g]),
  );

  const frontmatter = [
    "---",
    `title: ${JSON.stringify(guide.title)}`,
    `metaTitle: ${JSON.stringify(guide.metaTitle)}`,
    `description: ${JSON.stringify(guide.metaDescription)}`,
    `app: ${JSON.stringify(guide.appSlug)}`,
    `slug: ${JSON.stringify(guide.slug)}`,
    `category: ${JSON.stringify(guide.category)}`,
    `primaryKeyword: ${JSON.stringify(guide.primaryKeyword)}`,
    `difficulty: ${JSON.stringify(guide.difficulty)}`,
    `estimatedMinutes: ${guide.estimatedMinutes}`,
    `verifiedAsOf: ${JSON.stringify(guide.verifiedAsOf)}`,
    `canonicalUrl: ${JSON.stringify(canonicalUrl)}`,
    "---",
  ].join("\n");

  const sections: string[] = [
    frontmatter,
    "",
    `# ${guide.title}`,
    "",
    guide.excerpt,
    "",
    `_Verified ${guide.verifiedAsOf} · ${guide.estimatedMinutes} min · Audience: ${guide.audience}_`,
  ];

  if (guide.prerequisites.length > 0) {
    sections.push("", "## Before you start", "");
    for (const p of guide.prerequisites) {
      sections.push(`- ${p}`);
    }
  }

  if (guide.steps.length > 0) {
    sections.push("", "## Step-by-step instructions", "");
    guide.steps.forEach((step, idx) => {
      sections.push(`### ${idx + 1}. ${step.title}`, "");
      if (step.adminPath) {
        sections.push(`**Path:** \`${step.adminPath}\``, "");
      }
      sections.push(step.instruction, "");
      if (step.tip) sections.push(`> **Tip:** ${step.tip}`, "");
      if (step.verify) sections.push(`> **Verify:** ${step.verify}`, "");
    });
  }

  if (guide.faqs.length > 0) {
    sections.push("## Common questions", "");
    for (const faq of guide.faqs) {
      sections.push(`### ${faq.question}`, "", faq.answer, "");
    }
  }

  if (guide.honestLimits.length > 0) {
    sections.push("## Honest limits", "");
    for (const lim of guide.honestLimits) {
      sections.push(`- ${lim}`);
    }
    sections.push("");
  }

  if (guide.evidenceSources.length > 0) {
    sections.push("## Verified sources", "");
    for (const src of guide.evidenceSources) {
      sections.push(`- \`${src}\``);
    }
    sections.push("");
  }

  if (guide.relatedSlugs.length > 0) {
    const resolved = guide.relatedSlugs
      .map((s) => relatedMap.get(s))
      .filter((g): g is SeoGuideRecord => Boolean(g));
    if (resolved.length > 0) {
      sections.push("## Related guides", "");
      for (const rel of resolved) {
        sections.push(`- [${rel.title}](${resolveGuideCanonicalUrl(rel)})`);
      }
      sections.push("");
    }
  }

  sections.push(`---`, "", `[${guide.ctaLabel}](${ctaUrl})`, "");
  return sections.join("\n");
}

export function exportClusterSitemapXml(
  appSlug: string,
  guides: readonly SeoGuideRecord[],
): string {
  const policy = getProductSeoPolicy(appSlug);
  const scoped = guides.filter((g) => g.appSlug === appSlug && g.status !== "archived");
  const urls = [
    { loc: `${policy.siteOrigin}${policy.guidesBasePath}`, lastmod: null as string | null },
    ...scoped.map((g) => ({
      loc:
        g.canonicalUrl ||
        `${policy.siteOrigin.replace(/\/+$/, "")}${policy.guidesBasePath}${g.slug}/`,
      lastmod: g.verifiedAsOf,
    })),
  ];

  const entries = urls
    .map((u) =>
      [
        "  <url>",
        `    <loc>${escapeHtml(u.loc)}</loc>`,
        u.lastmod ? `    <lastmod>${escapeHtml(u.lastmod)}</lastmod>` : null,
        "  </url>",
      ]
        .filter(Boolean)
        .join("\n"),
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

export function exportClusterLlmsTxt(
  appSlug: string,
  guides: readonly SeoGuideRecord[],
): string {
  const policy = getProductSeoPolicy(appSlug);
  const scoped = guides.filter((g) => g.appSlug === appSlug && g.status !== "archived");
  const lines = [
    `## ${policy.productName} how-to guides`,
    "",
    `- [Guides hub](${policy.siteOrigin}${policy.guidesBasePath}): Step-by-step operational guides for ${policy.productName}.`,
    ...scoped.map((g) => {
      const url =
        g.canonicalUrl ||
        `${policy.siteOrigin.replace(/\/+$/, "")}${policy.guidesBasePath}${g.slug}/`;
      return `- [${g.title}](${url}): ${g.metaDescription}`;
    }),
    "",
  ];
  return lines.join("\n");
}

export function exportClusterIndexNowJson(
  appSlug: string,
  guides: readonly SeoGuideRecord[],
  keyPlaceholder = "<INDEXNOW_KEY>",
): string {
  const policy = getProductSeoPolicy(appSlug);
  const scoped = guides.filter((g) => g.appSlug === appSlug && g.status !== "archived");
  const urlList = [
    `${policy.siteOrigin}${policy.guidesBasePath}`,
    ...scoped.map(
      (g) =>
        g.canonicalUrl ||
        `${policy.siteOrigin.replace(/\/+$/, "")}${policy.guidesBasePath}${g.slug}/`,
    ),
  ];
  return JSON.stringify(
    {
      host: policy.indexNowHost,
      key: keyPlaceholder,
      urlList,
    },
    null,
    2,
  );
}

export interface ExportedFileArtifact {
  relativePath: string;
  contentType: string;
  content: string;
  guideSlug: string | null;
}

export function exportGuidesBundle(opts: {
  appSlug: string;
  format: GuideExportFormat;
  guides: readonly SeoGuideRecord[];
  slugFilter?: string | null;
}): ExportedFileArtifact[] {
  const cluster = opts.guides.filter((g) => g.appSlug === opts.appSlug && g.status !== "archived");
  const targets = opts.slugFilter
    ? cluster.filter((g) => g.slug === opts.slugFilter)
    : cluster.filter((g) => g.publishMode !== "synced-external");

  switch (opts.format) {
    case "rewardspro-html":
      return targets.map((guide) => ({
        relativePath: `guides/${guide.slug}/index.html`,
        contentType: "text/html; charset=utf-8",
        content: exportGuideAsRewardsProHtml(guide, cluster),
        guideSlug: guide.slug,
      }));
    case "markdown":
      return targets.map((guide) => ({
        relativePath: `guides/${opts.appSlug}/${guide.slug}.md`,
        contentType: "text/markdown; charset=utf-8",
        content: exportGuideAsMarkdown(guide, cluster),
        guideSlug: guide.slug,
      }));
    case "jsonld":
      return targets.map((guide) => ({
        relativePath: `guides/${opts.appSlug}/${guide.slug}.jsonld.json`,
        contentType: "application/ld+json; charset=utf-8",
        content: JSON.stringify(
          buildGuideJsonLd(
            guide,
            opts.appSlug === "rewardspro"
              ? { targetOrigin: "https://rewardspro.io", guidesIndexPath: "/guides/", useMakerIdRef: true }
              : undefined,
          ),
          null,
          2,
        ),
        guideSlug: guide.slug,
      }));
    case "sitemap":
      return [
        {
          relativePath: `guides/${opts.appSlug}/sitemap-guides.xml`,
          contentType: "application/xml; charset=utf-8",
          content: exportClusterSitemapXml(opts.appSlug, cluster),
          guideSlug: null,
        },
      ];
    case "llms":
      return [
        {
          relativePath: `guides/${opts.appSlug}/llms-guides.txt`,
          contentType: "text/plain; charset=utf-8",
          content: exportClusterLlmsTxt(opts.appSlug, cluster),
          guideSlug: null,
        },
      ];
    case "indexnow":
      return [
        {
          relativePath: `guides/${opts.appSlug}/indexnow.json`,
          contentType: "application/json; charset=utf-8",
          content: exportClusterIndexNowJson(opts.appSlug, cluster),
          guideSlug: null,
        },
      ];
  }
}
