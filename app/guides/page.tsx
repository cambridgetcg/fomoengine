import type { Metadata } from "next";
import Link from "next/link";
import { getPipelineStore } from "@/lib/pipeline/store";
import { buildGuidesCollectionJsonLd, resolveGuideCanonicalUrl } from "@/lib/seo/jsonld";
import { getProductSeoPolicy } from "@/lib/seo/policies";
import { pageMetadata, SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata(
  "Product How-To Guides & Operational Playbooks",
  "Practical, code-verified how-to guides and step-by-step instructions for RewardsPro (Shopify store credit), TaxSorted (UK VAT/HMRC), Cambridge TCG, and AgentTool.",
  "/guides",
);

export default async function GuidesHubPage() {
  const store = getPipelineStore();
  const snapshot = await store.getSnapshot();
  const published = snapshot.guides.filter((g) => g.status === "published");

  const appMap = new Map(snapshot.apps.map((a) => [a.slug, a]));
  const grouped = new Map<string, typeof published>();
  for (const guide of published) {
    const bucket = grouped.get(guide.appSlug) ?? [];
    bucket.push(guide);
    grouped.set(guide.appSlug, bucket);
  }

  // Lead with RewardsPro first, then remaining products alphabetically
  const orderedAppSlugs = [...grouped.keys()].sort((a, b) => {
    if (a === "rewardspro") return -1;
    if (b === "rewardspro") return 1;
    return a.localeCompare(b);
  });

  const hostedGuides = published.filter((g) => g.publishMode === "hosted");
  const jsonLd = buildGuidesCollectionJsonLd({
    name: "Product How-To Guides & Operational Playbooks",
    description:
      "Step-by-step, code-verified how-to guides across RewardsPro, TaxSorted, Cambridge TCG, and AgentTool.",
    url: `${SITE_URL}/guides`,
    breadcrumbs: [{ name: "Guides", item: `${SITE_URL}/guides` }],
    items: hostedGuides.map((g) => ({
      name: g.title,
      url: resolveGuideCanonicalUrl(g),
    })),
  });

  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/guides"
              className="inline-flex items-center gap-2 text-sm font-bold tracking-tight text-neutral-900"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-neutral-900 text-xs font-bold text-white">
                HG
              </span>
              <span>How-To Guides</span>
            </Link>
            <span className="hidden text-xs text-neutral-400 sm:inline">·</span>
            <span className="hidden text-xs text-neutral-500 sm:inline">
              Code-verified instructions · zero dark patterns
            </span>
          </div>
          <nav className="flex items-center gap-4 text-xs font-medium text-neutral-600">
            <Link href="/guides/rewardspro" className="hover:text-neutral-900">
              RewardsPro
            </Link>
            <Link href="/guides/taxsorted" className="hover:text-neutral-900">
              TaxSorted
            </Link>
            <Link href="/guides/cambridgetcg" className="hover:text-neutral-900">
              Cambridge TCG
            </Link>
            <Link href="/guides/agenttool" className="hover:text-neutral-900">
              AgentTool
            </Link>
          </nav>
        </div>
      </header>

      <section className="border-b border-neutral-200 bg-white">
        <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Organic Knowledge Library
          </p>
          <h1 className="mt-2 max-w-3xl text-balance text-3xl font-bold tracking-tight text-neutral-900 sm:text-4xl">
            Practical how-to guides for every product we build.
          </h1>
          <p className="mt-4 max-w-2xl text-pretty text-base leading-relaxed text-neutral-600">
            Click-by-click setup walkthroughs, troubleshooting checklists, and honest product limits—verified directly against live source code and checked by our Authenticity Shield so you never get hype or filler.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            {orderedAppSlugs.map((appSlug) => {
              const app = appMap.get(appSlug);
              const count = grouped.get(appSlug)?.length ?? 0;
              return (
                <Link
                  key={appSlug}
                  href={`/guides/${appSlug}`}
                  className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-1.5 text-xs font-semibold text-neutral-800 transition hover:border-neutral-400 hover:bg-white"
                >
                  <span>{app?.name ?? getProductSeoPolicy(appSlug).productName}</span>
                  <span className="rounded-full bg-neutral-200/80 px-1.5 py-0.5 text-[10px] text-neutral-700">
                    {count}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-5xl space-y-12 px-4 py-12 sm:px-6">
        {orderedAppSlugs.map((appSlug) => {
          const app = appMap.get(appSlug);
          const policy = getProductSeoPolicy(appSlug);
          const guides = grouped.get(appSlug) ?? [];
          const localGuides = guides.filter((g) => g.publishMode !== "synced-external");
          const syncedGuides = guides.filter((g) => g.publishMode === "synced-external");

          return (
            <section key={appSlug} aria-labelledby={`cluster-${appSlug}`}>
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-neutral-200 pb-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                    {app?.category ?? "Product"} · {guides.length} guide{guides.length === 1 ? "" : "s"}
                  </p>
                  <h2 id={`cluster-${appSlug}`} className="mt-1 text-2xl font-bold text-neutral-900">
                    <Link href={`/guides/${appSlug}`} className="hover:underline">
                      {app?.name ?? policy.productName}
                    </Link>
                  </h2>
                  {app?.tagline && (
                    <p className="mt-1 max-w-2xl text-sm text-neutral-600">{app.tagline}</p>
                  )}
                </div>
                <Link
                  href={`/guides/${appSlug}`}
                  className="text-xs font-semibold text-emerald-700 hover:underline"
                >
                  View {app?.name ?? policy.productName} hub →
                </Link>
              </div>

              <div className="mt-5 grid gap-4 md:grid-cols-2">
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

              {syncedGuides.length > 0 && (
                <div className="mt-4 rounded-xl border border-neutral-200 bg-white p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                    Companion guides on {policy.siteOrigin.replace(/^https?:\/\//, "")}
                  </p>
                  <ul className="mt-2.5 grid gap-2 sm:grid-cols-2">
                    {syncedGuides.map((guide) => (
                      <li key={guide.id} className="text-sm">
                        <a
                          href={guide.canonicalUrl ?? guide.ctaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-neutral-800 hover:text-emerald-800 hover:underline"
                        >
                          {guide.shortTitle} ↗
                        </a>
                        <span className="block text-xs text-neutral-500">{guide.metaDescription}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          );
        })}
      </div>

      <footer className="border-t border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-8 text-xs text-neutral-500 sm:px-6">
          <p>
            Operated by Cambridge TCG Limited · Cookieless guides, verified against real product code.
          </p>
          <div className="flex items-center gap-4">
            <Link href="/llms.txt" className="hover:text-neutral-900 hover:underline">
              llms.txt
            </Link>
            <Link href="/check" className="hover:text-neutral-900 hover:underline">
              Authenticity Shield
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
