/**
 * Schema.org JSON-LD builders for how-to guides and product guide hubs.
 *
 * Keeps structured data strictly faithful to visible rendered content:
 *  - BreadcrumbList matches visible breadcrumbs
 *  - HowTo is emitted only when concrete numbered steps are rendered
 *  - Article records the real verifiedAsOf date (never fabricated build time)
 *  - FAQPage is emitted only when matching Q&A pairs are rendered
 */
import { SITE_URL } from "@/lib/site";
import { getProductSeoPolicy } from "./policies";
import type { SeoGuideRecord } from "./types";

export function resolveGuideCanonicalUrl(
  guide: Pick<SeoGuideRecord, "appSlug" | "slug" | "publishMode" | "canonicalUrl">,
  hubOrigin: string = SITE_URL,
): string {
  if ((guide.publishMode === "export-canonical" || guide.publishMode === "synced-external") && guide.canonicalUrl) {
    return guide.canonicalUrl;
  }
  const cleanOrigin = hubOrigin.replace(/\/+$/, "");
  return `${cleanOrigin}/guides/${guide.appSlug}/${guide.slug}`;
}

export function buildGuideJsonLd(
  guide: SeoGuideRecord,
  opts?: {
    /** Override URL base when emitting for the product's own domain (e.g. https://rewardspro.io). */
    targetOrigin?: string;
    guidesIndexPath?: string;
    useMakerIdRef?: boolean;
  },
): Record<string, unknown> {
  const policy = getProductSeoPolicy(guide.appSlug);
  const isProductDomain = Boolean(opts?.targetOrigin);
  const origin = (opts?.targetOrigin ?? SITE_URL).replace(/\/+$/, "");
  const guidesIndexUrl = isProductDomain
    ? `${origin}${opts?.guidesIndexPath ?? policy.guidesBasePath}`
    : `${origin}/guides/${guide.appSlug}`;
  const pageUrl = isProductDomain
    ? `${origin}${policy.guidesBasePath}${guide.slug}/`
    : resolveGuideCanonicalUrl(guide, origin);

  const publisher = opts?.useMakerIdRef
    ? { "@id": `${origin}/#maker` }
    : {
        "@type": "Organization",
        name: policy.makerName,
        url: origin,
      };

  const breadcrumbs = isProductDomain
    ? [
        { "@type": "ListItem", position: 1, name: policy.productName, item: `${origin}/` },
        { "@type": "ListItem", position: 2, name: "Guides", item: guidesIndexUrl },
        { "@type": "ListItem", position: 3, name: guide.shortTitle || guide.title, item: pageUrl },
      ]
    : [
        { "@type": "ListItem", position: 1, name: "Guides", item: `${origin}/guides` },
        { "@type": "ListItem", position: 2, name: policy.productName, item: guidesIndexUrl },
        { "@type": "ListItem", position: 3, name: guide.shortTitle || guide.title, item: pageUrl },
      ];

  const graph: Record<string, unknown>[] = [
    {
      "@type": "BreadcrumbList",
      itemListElement: breadcrumbs,
    },
  ];

  if (guide.steps.length > 0) {
    graph.push({
      "@type": "HowTo",
      name: guide.title,
      description: guide.metaDescription,
      totalTime: `PT${Math.max(1, guide.estimatedMinutes)}M`,
      step: guide.steps.map((step, index) => ({
        "@type": "HowToStep",
        position: index + 1,
        name: step.title,
        text: step.adminPath ? `${step.adminPath} — ${step.instruction}` : step.instruction,
      })),
    });
  }

  graph.push({
    "@type": "Article",
    headline: guide.title,
    description: guide.metaDescription,
    datePublished: guide.verifiedAsOf,
    dateModified: guide.verifiedAsOf,
    author: publisher,
    publisher,
    mainEntityOfPage: pageUrl,
  });

  if (guide.faqs.length > 0) {
    graph.push({
      "@type": "FAQPage",
      mainEntity: guide.faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: faq.answer,
        },
      })),
    });
  }

  return {
    "@context": "https://schema.org",
    "@graph": graph,
  };
}

export function buildGuidesCollectionJsonLd(opts: {
  name: string;
  description: string;
  url: string;
  breadcrumbs: { name: string; item: string }[];
  items: { name: string; url: string }[];
  makerName?: string;
}): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: opts.breadcrumbs.map((b, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: b.name,
          item: b.item,
        })),
      },
      {
        "@type": "CollectionPage",
        name: opts.name,
        url: opts.url,
        description: opts.description,
        publisher: {
          "@type": "Organization",
          name: opts.makerName ?? "Cambridge TCG Limited",
          url: SITE_URL,
        },
        mainEntity: {
          "@type": "ItemList",
          itemListElement: opts.items.map((item, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: item.name,
            url: item.url,
          })),
        },
      },
    ],
  };
}
