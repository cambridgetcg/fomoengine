import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPipelineStore } from "@/lib/pipeline/store";
import { buildGuideJsonLd, resolveGuideCanonicalUrl } from "@/lib/seo/jsonld";
import { buildGuideCtaUrl, getProductSeoPolicy } from "@/lib/seo/policies";
import { SHARE_CARD } from "@/lib/share-card";
import { SITE_NAME } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ appSlug: string; slug: string }>;
}): Promise<Metadata> {
  const { appSlug, slug } = await params;
  const guide = await getPipelineStore().getGuide(appSlug, slug);
  if (!guide || guide.status !== "published") {
    return { title: "Guide not found" };
  }

  const canonical = resolveGuideCanonicalUrl(guide);
  const isSyncedStub = guide.publishMode === "synced-external";

  return {
    title: guide.metaTitle,
    description: guide.metaDescription,
    alternates: { canonical },
    robots: isSyncedStub ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      type: "article",
      siteName: SITE_NAME,
      title: guide.metaTitle,
      description: guide.metaDescription,
      url: canonical,
      images: [SHARE_CARD],
    },
    twitter: {
      card: "summary_large_image",
      title: guide.metaTitle,
      description: guide.metaDescription,
    },
  };
}

export default async function GuideDetailPage({
  params,
}: {
  params: Promise<{ appSlug: string; slug: string }>;
}) {
  const { appSlug, slug } = await params;
  const store = getPipelineStore();
  const [guide, app, clusterGuides] = await Promise.all([
    store.getGuide(appSlug, slug),
    store.getApp(appSlug),
    store.listGuides({ appSlug, status: "published" }),
  ]);

  if (!guide || guide.status !== "published") {
    notFound();
  }

  const policy = getProductSeoPolicy(appSlug);
  const productName = app?.name ?? policy.productName;
  const resolvedCtaUrl = buildGuideCtaUrl({
    appSlug,
    baseUrl: guide.ctaUrl,
    utmCampaign: guide.utmCampaign,
  });

  const clusterBySlug = new Map(clusterGuides.map((g) => [g.slug, g]));
  const related = guide.relatedSlugs
    .map((relSlug) => clusterBySlug.get(relSlug))
    .filter((g): g is NonNullable<typeof g> => Boolean(g && g.slug !== guide.slug));

  const jsonLd = buildGuideJsonLd(guide);

  // Synced external guide (e.g. Nuance PR #300 guide whose canonical full text lives on rewardspro.io)
  if (guide.publishMode === "synced-external" && guide.canonicalUrl) {
    return (
      <main className="min-h-screen bg-neutral-50 text-neutral-900">
        <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-neutral-500">
            <Link href="/guides" className="hover:underline">
              Guides
            </Link>
            <span>/</span>
            <Link href={`/guides/${appSlug}`} className="hover:underline">
              {productName}
            </Link>
          </nav>
          <div className="mt-6 rounded-2xl border border-neutral-200 bg-white p-8">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Canonical guide on {policy.siteOrigin.replace(/^https?:\/\//, "")}
            </p>
            <h1 className="mt-2 text-2xl font-bold text-neutral-900">{guide.title}</h1>
            <p className="mt-3 text-sm leading-relaxed text-neutral-600">{guide.excerpt}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={guide.canonicalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                Read canonical guide ↗
              </a>
              <Link
                href={`/guides/${appSlug}`}
                className="inline-flex items-center rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-sm font-medium text-neutral-800 hover:bg-neutral-50"
              >
                ← Back to {productName} guides
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
            <Link href="/guides" className="font-semibold text-neutral-800 hover:underline">
              Guides
            </Link>
            <span aria-hidden>/</span>
            <Link href={`/guides/${appSlug}`} className="hover:underline">
              {productName}
            </Link>
            <span aria-hidden>/</span>
            <span className="text-neutral-900">{guide.shortTitle}</span>
          </nav>
          <a
            href={resolvedCtaUrl}
            target={resolvedCtaUrl.startsWith("http") ? "_blank" : undefined}
            rel={resolvedCtaUrl.startsWith("http") ? "noopener noreferrer" : undefined}
            className="shrink-0 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            {guide.ctaLabel}
          </a>
        </div>
      </header>

      <article className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        {/* Intro */}
        <header className="rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-neutral-500">
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold uppercase tracking-wide text-emerald-800">
              {guide.category}
            </span>
            <span>{guide.estimatedMinutes} min read</span>
            <span>·</span>
            <span>{guide.difficulty}</span>
            <span>·</span>
            <span>Verified {guide.verifiedAsOf}</span>
          </div>
          <h1 className="mt-3 text-balance text-3xl font-bold tracking-tight text-neutral-900 sm:text-4xl">
            {guide.title}
          </h1>
          <p className="mt-4 text-pretty text-base leading-relaxed text-neutral-600">
            {guide.excerpt}
          </p>
          <p className="mt-4 text-xs text-neutral-500">
            Audience: <strong className="font-medium text-neutral-700">{guide.audience}</strong>
          </p>

          {/* On this page */}
          <nav
            aria-label="On this page"
            className="mt-6 flex flex-wrap gap-2 border-t border-neutral-100 pt-4 text-xs font-medium"
          >
            {guide.prerequisites.length > 0 && (
              <a href="#before-you-start" className="rounded-md bg-neutral-100 px-2.5 py-1 text-neutral-700 hover:bg-neutral-200">
                Before you start
              </a>
            )}
            <a href="#steps" className="rounded-md bg-neutral-100 px-2.5 py-1 text-neutral-700 hover:bg-neutral-200">
              Steps ({guide.steps.length})
            </a>
            {guide.faqs.length > 0 && (
              <a href="#faq" className="rounded-md bg-neutral-100 px-2.5 py-1 text-neutral-700 hover:bg-neutral-200">
                FAQs ({guide.faqs.length})
              </a>
            )}
            {guide.honestLimits.length > 0 && (
              <a href="#limits" className="rounded-md bg-neutral-100 px-2.5 py-1 text-neutral-700 hover:bg-neutral-200">
                Honest limits
              </a>
            )}
            {related.length > 0 && (
              <a href="#related" className="rounded-md bg-neutral-100 px-2.5 py-1 text-neutral-700 hover:bg-neutral-200">
                Related guides
              </a>
            )}
          </nav>
        </header>

        {/* Prerequisites */}
        {guide.prerequisites.length > 0 && (
          <section
            id="before-you-start"
            className="mt-8 rounded-2xl border border-neutral-200 bg-white p-6"
          >
            <h2 className="text-lg font-bold text-neutral-900">Before you start</h2>
            <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-neutral-700">
              {guide.prerequisites.map((item) => (
                <li key={item} className="flex gap-2.5">
                  <span className="mt-0.5 text-emerald-700" aria-hidden>
                    ✓
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Steps */}
        <section id="steps" className="mt-8 space-y-4">
          <h2 className="text-xl font-bold text-neutral-900">Step-by-step instructions</h2>
          <ol className="space-y-4">
            {guide.steps.map((step, index) => (
              <li
                key={step.title}
                className="rounded-2xl border border-neutral-200 bg-white p-6"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-xs font-bold text-white">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-bold text-neutral-900">{step.title}</h3>
                    {step.adminPath && (
                      <p className="mt-1.5">
                        <kbd className="inline-block rounded-md border border-neutral-200 bg-neutral-100 px-2 py-0.5 font-mono text-xs text-neutral-800">
                          {step.adminPath}
                        </kbd>
                      </p>
                    )}
                    <p className="mt-3 text-sm leading-relaxed text-neutral-700">
                      {step.instruction}
                    </p>
                    {step.tip && (
                      <p className="mt-3 rounded-lg border border-sky-200 bg-sky-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-sky-950">
                        <strong>Tip:</strong> {step.tip}
                      </p>
                    )}
                    {step.verify && (
                      <p className="mt-2.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-950">
                        <strong>How to verify:</strong> {step.verify}
                      </p>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* FAQs */}
        {guide.faqs.length > 0 && (
          <section id="faq" className="mt-10 rounded-2xl border border-neutral-200 bg-white p-6">
            <h2 className="text-xl font-bold text-neutral-900">Common questions</h2>
            <dl className="mt-4 divide-y divide-neutral-100">
              {guide.faqs.map((faq) => (
                <div key={faq.question} className="py-4 first:pt-0 last:pb-0">
                  <dt className="text-sm font-semibold text-neutral-900">{faq.question}</dt>
                  <dd className="mt-1.5 text-sm leading-relaxed text-neutral-600">{faq.answer}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {/* Honest limits + Evidence */}
        <section id="limits" className="mt-8 grid gap-4 md:grid-cols-2">
          {guide.honestLimits.length > 0 && (
            <div className="rounded-2xl border border-neutral-200 bg-white p-6">
              <h2 className="text-base font-bold text-neutral-900">Honest limits &amp; caveats</h2>
              <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-neutral-700">
                {guide.honestLimits.map((lim) => (
                  <li key={lim} className="flex gap-2">
                    <span className="text-neutral-400" aria-hidden>
                      —
                    </span>
                    <span>{lim}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {guide.evidenceSources.length > 0 && (
            <div className="rounded-2xl border border-neutral-200 bg-white p-6">
              <h2 className="text-base font-bold text-neutral-900">Code &amp; source provenance</h2>
              <p className="mt-1 text-xs text-neutral-500">
                Verified on {guide.verifiedAsOf} against live repository files:
              </p>
              <ul className="mt-3 space-y-1.5 font-mono text-xs text-neutral-700">
                {guide.evidenceSources.map((src) => (
                  <li key={src} className="break-all rounded bg-neutral-50 px-2 py-1">
                    {src}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* CTA Box */}
        <section className="mt-8 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-6 sm:p-8">
          <h2 className="text-lg font-bold text-neutral-900">Ready to put this into practice?</h2>
          <p className="mt-2 text-sm leading-relaxed text-neutral-700">
            {appSlug === "rewardspro"
              ? "RewardsPro is free to install with no paid plans offered today; you fund the cashback you give."
              : app?.tagline ?? `Explore ${productName} directly with honest limits and zero pressure.`}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <a
              href={resolvedCtaUrl}
              target={resolvedCtaUrl.startsWith("http") ? "_blank" : undefined}
              rel={resolvedCtaUrl.startsWith("http") ? "noopener noreferrer" : undefined}
              className="inline-flex items-center rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
            >
              {guide.ctaLabel} {resolvedCtaUrl.startsWith("http") ? "↗" : "→"}
            </a>
            {guide.offerSlug && (
              <Link
                href={`/offers/${guide.offerSlug}`}
                className="inline-flex items-center rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-sm font-medium text-neutral-800 hover:bg-neutral-50"
              >
                See full offer &amp; honest limits
              </Link>
            )}
          </div>
        </section>

        {/* Related Guides */}
        {related.length > 0 && (
          <section id="related" className="mt-10">
            <h2 className="text-lg font-bold text-neutral-900">
              Related {productName} guides
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {related.map((rel) => {
                const isExternal = rel.publishMode === "synced-external" && Boolean(rel.canonicalUrl);
                return (
                  <div
                    key={rel.id}
                    className="rounded-xl border border-neutral-200 bg-white p-4"
                  >
                    {isExternal ? (
                      <a
                        href={rel.canonicalUrl!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-semibold text-neutral-900 hover:text-emerald-800 hover:underline"
                      >
                        {rel.title} ↗
                      </a>
                    ) : (
                      <Link
                        href={`/guides/${rel.appSlug}/${rel.slug}`}
                        className="text-sm font-semibold text-neutral-900 hover:text-emerald-800 hover:underline"
                      >
                        {rel.title} →
                      </Link>
                    )}
                    <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                      {rel.metaDescription}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </article>

      <footer className="border-t border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-8 text-xs text-neutral-500 sm:px-6">
          <p>{policy.makerName} · Checked by the Authenticity Shield for honest, pressure-free copy.</p>
          <Link href={`/guides/${appSlug}`} className="font-medium text-neutral-700 hover:underline">
            All {productName} guides →
          </Link>
        </div>
      </footer>
    </main>
  );
}
