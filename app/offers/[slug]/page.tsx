import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPipelineStore } from "@/lib/pipeline/store";
import { OfferCaptureForm } from "./offer-capture-form";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const offer = await getPipelineStore().getOffer(slug);
  if (!offer) {
    return { title: "Offer not found" };
  }
  return {
    title: offer.title,
    description: offer.subheadline,
  };
}

export default async function OfferBridgePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const store = getPipelineStore();
  const offer = await store.getOffer(slug);

  if (!offer || offer.status === "archived") {
    notFound();
  }

  const app = await store.getApp(offer.appSlug);
  const hasExternalDestination =
    offer.ctaUrl &&
    offer.ctaUrl !== `/offers/${offer.slug}` &&
    (offer.ctaUrl.startsWith("http://") ||
      offer.ctaUrl.startsWith("https://") ||
      offer.ctaUrl.startsWith("/"));

  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-neutral-900 text-xs font-bold text-white">
              {(app?.name ?? offer.appSlug).slice(0, 2).toUpperCase()}
            </span>
            <span className="font-semibold text-neutral-900">{app?.name ?? offer.appSlug}</span>
          </div>
          <span className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-xs font-medium text-neutral-600">
            {offer.priceLabel}
          </span>
        </div>
      </header>

      <section className="border-b border-neutral-200 bg-white">
        <div className="mx-auto max-w-4xl px-4 py-14 sm:py-20">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            {offer.title}
          </p>
          <h1 className="mt-3 max-w-3xl text-balance text-3xl font-bold tracking-tight text-neutral-900 sm:text-5xl">
            {offer.headline}
          </h1>
          <p className="mt-5 max-w-2xl text-pretty text-base leading-relaxed text-neutral-600 sm:text-lg">
            {offer.subheadline}
          </p>

          {hasExternalDestination && (
            <div className="mt-7 flex flex-wrap items-center gap-3">
              {offer.ctaUrl.startsWith("/") ? (
                <Link
                  href={offer.ctaUrl}
                  className="inline-flex items-center rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
                >
                  {offer.ctaLabel} →
                </Link>
              ) : (
                <a
                  href={offer.ctaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
                >
                  {offer.ctaLabel} ↗
                </a>
              )}
              <a
                href="#join-list"
                className="inline-flex items-center rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-sm font-medium text-neutral-800 transition hover:bg-neutral-50"
              >
                Get the free checklist / updates
              </a>
            </div>
          )}
        </div>
      </section>

      <section id="join-list" className="mx-auto -mt-6 max-w-4xl px-4">
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-lg shadow-neutral-900/5 sm:p-8">
          <OfferCaptureForm
            appSlug={offer.appSlug}
            offerSlug={offer.slug}
            leadMagnetTitle={offer.leadMagnetTitle}
            deliverable={offer.leadMagnetDeliverable}
            ctaLabel={hasExternalDestination ? "Send me the resource" : offer.ctaLabel}
          />
        </div>
      </section>

      {(offer.valueProps.length > 0 || offer.honestLimits.length > 0) && (
        <section className="mx-auto grid max-w-4xl gap-6 px-4 py-12 md:grid-cols-2">
          {offer.valueProps.length > 0 && (
            <article className="rounded-2xl border border-neutral-200 bg-white p-6">
              <h2 className="text-lg font-semibold text-neutral-900">What is included</h2>
              <ul className="mt-4 space-y-3 text-sm leading-relaxed text-neutral-700">
                {offer.valueProps.map((item) => (
                  <li key={item} className="flex gap-2.5">
                    <span className="mt-0.5 text-emerald-700" aria-hidden>
                      ✓
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>
          )}

          {offer.honestLimits.length > 0 && (
            <article className="rounded-2xl border border-neutral-200 bg-white p-6">
              <h2 className="text-lg font-semibold text-neutral-900">Honest limits &amp; skip if</h2>
              <ul className="mt-4 space-y-3 text-sm leading-relaxed text-neutral-700">
                {offer.honestLimits.map((item) => (
                  <li key={item} className="flex gap-2.5">
                    <span className="mt-0.5 text-neutral-400" aria-hidden>
                      —
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>
          )}
        </section>
      )}

      <footer className="mx-auto max-w-4xl px-4 pb-14 pt-2 text-xs leading-relaxed text-neutral-500">
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-6">
          <p>
            Operated by Yu / Cambridge TCG · Honest offers, no fake countdowns or engineered FOMO.
          </p>
          <Link href="/check" className="font-medium text-neutral-700 underline underline-offset-2">
            Check any copy with the free Authenticity Shield
          </Link>
        </div>
      </footer>
    </main>
  );
}
