import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPipelineStore } from "@/lib/pipeline/store";
import { buildGuidesCollectionJsonLd, resolveGuideCanonicalUrl } from "@/lib/seo/jsonld";
import { buildGuideCtaUrl, getProductSeoPolicy } from "@/lib/seo/policies";
import { pageMetadata, SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ appSlug: string }>;
}): Promise<Metadata> {
  const { appSlug } = await params;
  const store = getPipelineStore();
  const [app, guides] = await Promise.all([
    store.getApp(appSlug),
    store.listGuides({ appSlug, status: "published" }),
  ]);
  if (!app && guides.length === 0) {
    return { title: "Product guides not found" };
  }
  const policy = getProductSeoPolicy(appSlug);
  const name = app?.name ?? policy.productName;
  return pageMetadata(
    `${name} How-To Guides & Setup Instructions`,
    `Step-by-step operational guides, troubleshooting checklists, and honest limits for ${name}.`,
    `/guides/${appSlug}`,
  );
}

export default async function ProductGuidesClusterPage({
  params,
}: {
  params: Promise<{ appSlug: string }>;
}) {
  const { appSlug } = await params;
  const store = getPipelineStore();
  const [app, guides] = await Promise.all([
    store.getApp(appSlug),
    store.listGuides({ appSlug, status: "published" }),
  ]);

  if (!app && guides.length === 0) {
    notFound();
  }

  const policy = getProductSeoPolicy(appSlug);
  const productName = app?.name ?? policy.productName;
  const localGuides = guides.filter((g) => g.publishMode !== "synced-external");
  const syncedGuides = guides.filter((g) => g.publishMode === "synced-external");
  const primaryCtaHref = buildGuideCtaUrl({
    appSlug,
    baseUrl: policy.primaryActionUrl,
    utmCampaign: `guides_cluster_${appSlug}`,
  });

  const jsonLd = buildGuidesCollectionJsonLd({
    name: `${productName} How-To Guides`,
    description: app?.tagline ?? `Operational how-to guides for ${productName}.`,
    url: `${SITE_URL}/guides/${appSlug}`,
    breadcrumbs: [
      { name: "Guides", item: `${SITE_URL}/guides` },
      { name: productName, item: `${SITE_URL}/guides/${appSlug}` },
    ],
    items: guides.map((g) => ({
      name: g.title,
      url: resolveGuideCanonicalUrl(g),
    })),
    makerName: policy.makerName,
  });

  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-neutral-500">
            <Link href="/guides" className="font-semibold text-neutral-800 hover:underline">
              All Guides
            </Link>
            <span aria-hidden>/</span>
            <span className="font-medium text-neutral-900">{productName}</span>
          </nav>
          <a
            href={primaryCtaHref}
            target={primaryCtaHref.startsWith("http") ? "_blank" : undefined}
            rel={primaryCtaHref.startsWith("http") ? "noopener noreferrer" : undefined}
            className="rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800"
          >
            Open {productName} {primaryCtaHref.startsWith("http") ? "↗" : "→"}
          </a>
        </div>
      </header>

      <section className="border-b border-neutral-200 bg-white">
        <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            {productName} · Topic Cluster ({guides.length} guides)
          </p>
          <h1 className="mt-2 text-balance text-3xl font-bold tracking-tight text-neutral-900 sm:text-4xl">
            {productName} how-to guides &amp; setup instructions
          </h1>
          {app?.tagline && (
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-neutral-600">
              {app.tagline}
            </p>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-neutral-600">
            {app?.offerPriceLabel && (
              <span className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 font-medium">
                {app.offerPriceLabel}
              </span>
            )}
            {app?.targetAudience && (
              <span className="text-neutral-500">Built for: {app.targetAudience}</span>
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-5xl space-y-10 px-4 py-10 sm:px-6">
        {localGuides.length > 0 && (
          <section aria-labelledby="hosted-guides-heading">
            <h2 id="hosted-guides-heading" className="text-lg font-bold text-neutral-900">
              Step-by-step guides ({localGuides.length})
            </h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {localGuides.map((guide) => (
                <article
                  key={guide.id}
                  className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-5 transition hover:border-neutral-300 hover:shadow-sm"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-neutral-500">
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold uppercase tracking-wide text-emerald-800">
                        {guide.category}
                      </span>
                      <span>{guide.estimatedMinutes} min</span>
                      <span>·</span>
                      <span>{guide.difficulty}</span>
                      <span>·</span>
                      <span>Verified {guide.verifiedAsOf}</span>
                    </div>
                    <h3 className="mt-2.5 text-base font-semibold leading-snug text-neutral-900">
                      <Link
                        href={`/guides/${guide.appSlug}/${guide.slug}`}
                        className="hover:text-emerald-800 hover:underline"
                      >
                        {guide.title}
                      </Link>
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-neutral-600">{guide.excerpt}</p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-neutral-100 pt-3 text-xs">
                    <span className="text-neutral-500">
                      {guide.steps.length} steps · {guide.faqs.length} FAQs
                    </span>
                    <Link
                      href={`/guides/${guide.appSlug}/${guide.slug}`}
                      className="font-semibold text-emerald-700 hover:underline"
                    >
                      Read guide →
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {syncedGuides.length > 0 && (
          <section aria-labelledby="companion-guides-heading">
            <h2 id="companion-guides-heading" className="text-lg font-bold text-neutral-900">
              Companion guides hosted on {policy.siteOrigin.replace(/^https?:\/\//, "")} ({syncedGuides.length})
            </h2>
            <p className="mt-1 text-xs text-neutral-500">
              Linked directly to their canonical product URLs so search engines see one authoritative copy per topic.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {syncedGuides.map((guide) => (
                <article
                  key={guide.id}
                  className="rounded-xl border border-neutral-200 bg-white p-4"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-neutral-500">
                    <span className="uppercase tracking-wide font-semibold">{guide.category}</span>
                    <span>{guide.estimatedMinutes} min</span>
                  </div>
                  <h3 className="mt-1.5 text-sm font-semibold text-neutral-900">
                    <a
                      href={guide.canonicalUrl ?? guide.ctaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-emerald-800 hover:underline"
                    >
                      {guide.title} ↗
                    </a>
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
                    {guide.metaDescription}
                  </p>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>

      <footer className="border-t border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-8 text-xs text-neutral-500 sm:px-6">
          <p>{policy.makerName} · Every guide checked for accuracy and honest limits.</p>
          <Link href="/guides" className="font-medium text-neutral-700 hover:underline">
            ← Back to all product guides
          </Link>
        </div>
      </footer>
    </main>
  );
}
