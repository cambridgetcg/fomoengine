"use client";

import { useState, type FormEvent } from "react";
import { ExternalLink, Plus, Layers, Sparkles } from "lucide-react";
import { KINGDOM_EXPANSION_CATALOG, type KingdomCatalogCandidate } from "@/lib/pipeline/catalog";
import { APP_STATUSES, type AppStatus } from "@/lib/pipeline/types";
import { formatShortDate, type HubPayload } from "./types";

interface AppsOffersSectionProps {
  data: HubPayload;
  onMutated: (message: string) => Promise<void>;
}

export function AppsOffersSection({ data, onMutated }: AppsOffersSectionProps) {
  const [showAddApp, setShowAddApp] = useState(false);
  const [showAddOffer, setShowAddOffer] = useState(false);
  const [showCatalog, setShowCatalog] = useState(false);
  const [addingCatalogSlug, setAddingCatalogSlug] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const registeredSlugs = new Set(data.apps.map((a) => a.slug));
  const availableCatalog = KINGDOM_EXPANSION_CATALOG.filter((c) => !registeredSlugs.has(c.slug));

  async function handleQuickAddCatalog(candidate: KingdomCatalogCandidate) {
    setError(null);
    setAddingCatalogSlug(candidate.slug);
    try {
      const { catalogNote: _note, ...payload } = candidate;
      void _note;
      const res = await fetch("/api/v1/pipeline/apps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { success: boolean; error?: { message?: string } };
      if (!res.ok || !json.success) {
        setError(json.error?.message || `Could not add ${candidate.name}.`);
      } else {
        await onMutated(`Added ${candidate.name} (+ /go/${candidate.slug}) from Kingdom Catalog.`);
      }
    } catch {
      setError("Network error while adding catalog app.");
    } finally {
      setAddingCatalogSlug(null);
    }
  }

  // Add App state
  const [slug, setSlug] = useState("");
  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [category, setCategory] = useState("saas");
  const [primaryUrl, setPrimaryUrl] = useState("");
  const [ownedSurface, setOwnedSurface] = useState("");
  const [targetAudience, setTargetAudience] = useState("");
  const [primaryOffer, setPrimaryOffer] = useState("");
  const [offerPriceLabel, setOfferPriceLabel] = useState("");
  const [currency, setCurrency] = useState("GBP");

  // Add Offer state
  const [offerAppSlug, setOfferAppSlug] = useState(data.apps[0]?.slug || "mindicraft");
  const [offerSlug, setOfferSlug] = useState("");
  const [offerTitle, setOfferTitle] = useState("");
  const [offerHeadline, setOfferHeadline] = useState("");
  const [offerSubheadline, setOfferSubheadline] = useState("");
  const [offerPrice, setOfferPrice] = useState("£19");
  const [offerCtaLabel, setOfferCtaLabel] = useState("Join Early Access");
  const [offerCtaUrl, setOfferCtaUrl] = useState("");
  const [offerLeadMagnet, setOfferLeadMagnet] = useState("");
  const [offerValueProps, setOfferValueProps] = useState("");
  const [offerHonestLimits, setOfferHonestLimits] = useState("");

  async function handleCreateApp(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/v1/pipeline/apps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: slug.trim().toLowerCase(),
          name: name.trim(),
          tagline: tagline.trim(),
          category: category.trim(),
          primaryUrl: primaryUrl.trim(),
          ownedSurface: ownedSurface.trim() || primaryUrl.trim(),
          targetAudience: targetAudience.trim(),
          primaryOffer: primaryOffer.trim(),
          offerPriceLabel: offerPriceLabel.trim(),
          currency,
        }),
      });
      const json = (await res.json()) as { success: boolean; error?: { message?: string } };
      if (!res.ok || !json.success) {
        setError(json.error?.message || "Could not add app.");
      } else {
        setShowAddApp(false);
        setSlug("");
        setName("");
        setTagline("");
        setPrimaryUrl("");
        setOwnedSurface("");
        setTargetAudience("");
        setPrimaryOffer("");
        setOfferPriceLabel("");
        await onMutated(`Added ${name.trim()} to portfolio registry.`);
      }
    } catch {
      setError("Network error while adding app.");
    } finally {
      setBusy(false);
    }
  }

  async function handleStatusChange(appSlug: string, status: AppStatus) {
    setError(null);
    const res = await fetch(`/api/v1/pipeline/apps/${encodeURIComponent(appSlug)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await onMutated(`Updated ${appSlug} status to ${status}.`);
    }
  }

  async function handleCreateOffer(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const normalizedSlug = offerSlug.trim().toLowerCase();
      const res = await fetch("/api/v1/pipeline/offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: normalizedSlug,
          appSlug: offerAppSlug,
          title: offerTitle.trim(),
          headline: offerHeadline.trim(),
          subheadline: offerSubheadline.trim(),
          priceLabel: offerPrice.trim(),
          ctaLabel: offerCtaLabel.trim(),
          ctaUrl: offerCtaUrl.trim() || `/offers/${normalizedSlug}`,
          leadMagnetTitle: offerLeadMagnet.trim() || null,
          valueProps: offerValueProps
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
          honestLimits: offerHonestLimits
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      const json = (await res.json()) as { success: boolean; error?: { message?: string } };
      if (!res.ok || !json.success) {
        setError(json.error?.message || "Could not create hosted offer.");
      } else {
        setShowAddOffer(false);
        setOfferSlug("");
        setOfferTitle("");
        setOfferHeadline("");
        setOfferSubheadline("");
        setOfferCtaUrl("");
        setOfferLeadMagnet("");
        setOfferValueProps("");
        setOfferHonestLimits("");
        await onMutated(`Created hosted offer page /offers/${normalizedSlug}.`);
      }
    } catch {
      setError("Network error while creating offer.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-neutral-900">Apps &amp; Services Portfolio</h2>
          <p className="text-xs text-neutral-500">
            Every active product, its owned surface, primary offer, and hosted bridge page
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {availableCatalog.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setShowCatalog((v) => !v);
                setShowAddApp(false);
                setShowAddOffer(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
            >
              <Sparkles className="h-3.5 w-3.5" /> Kingdom Catalog ({availableCatalog.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setShowAddOffer((v) => !v);
              setShowAddApp(false);
              setShowCatalog(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-50"
          >
            <Layers className="h-3.5 w-3.5" /> New Hosted Offer Page
          </button>
          <button
            type="button"
            onClick={() => {
              setShowAddApp((v) => !v);
              setShowAddOffer(false);
              setShowCatalog(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-neutral-800"
          >
            <Plus className="h-3.5 w-3.5" /> Register App / Service
          </button>
        </div>
      </div>

      {error && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">
          {error}
        </p>
      )}

      {showCatalog && availableCatalog.length > 0 && (
        <section className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-neutral-900">
                Quick-Add from Verified KINGDOM-OS Catalog
              </h3>
              <p className="mt-0.5 text-xs text-neutral-500">
                Promote any other public/commercial Kingdom project into FOMO Engine in one click (creates app + starter /go/ link).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCatalog(false)}
              className="text-xs font-medium text-neutral-500 hover:text-neutral-800"
            >
              Close
            </button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {availableCatalog.map((item) => (
              <div
                key={item.slug}
                className="flex flex-col justify-between rounded-xl border border-neutral-200 bg-neutral-50/70 p-3.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-neutral-900">{item.name}</p>
                    <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-neutral-600">
                      {item.offerPriceLabel}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-600">{item.tagline}</p>
                  <p className="mt-1.5 text-[11px] text-neutral-500">{item.catalogNote}</p>
                </div>
                <button
                  type="button"
                  disabled={addingCatalogSlug === item.slug}
                  onClick={() => handleQuickAddCatalog(item)}
                  className="mt-3 inline-flex items-center justify-center gap-1 rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {addingCatalogSlug === item.slug ? "Adding…" : "Add to Hub"}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {showAddApp && (
        <form
          onSubmit={handleCreateApp}
          className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm"
        >
          <h3 className="text-sm font-semibold text-neutral-900">Register an app or service</h3>
          <p className="mt-0.5 text-xs text-neutral-500">
            Also auto-creates a starter <code className="font-mono">/go/&lt;slug&gt;</code> redirect.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block text-xs">
              <span className="font-medium text-neutral-700">Slug *</span>
              <input
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="e.g. cashloom"
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-medium text-neutral-700">Display Name *</span>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. CashLoom"
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-medium text-neutral-700">Category</span>
              <input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="saas, digital-product, commerce"
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs sm:col-span-2">
              <span className="font-medium text-neutral-700">Tagline *</span>
              <input
                required
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="One plain sentence explaining what it does"
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-medium text-neutral-700">Currency</span>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
              >
                <option value="GBP">GBP (£)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
              </select>
            </label>
            <label className="block text-xs">
              <span className="font-medium text-neutral-700">Primary URL *</span>
              <input
                required
                value={primaryUrl}
                onChange={(e) => setPrimaryUrl(e.target.value)}
                placeholder="https://... or /offers/..."
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-medium text-neutral-700">Owned Surface</span>
              <input
                value={ownedSurface}
                onChange={(e) => setOwnedSurface(e.target.value)}
                placeholder="Domain, list, or bridge surface"
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-medium text-neutral-700">Offer Price Label *</span>
              <input
                required
                value={offerPriceLabel}
                onChange={(e) => setOfferPriceLabel(e.target.value)}
                placeholder="e.g. £12/mo or £49 one-off"
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs sm:col-span-2">
              <span className="font-medium text-neutral-700">Primary Offer *</span>
              <input
                required
                value={primaryOffer}
                onChange={(e) => setPrimaryOffer(e.target.value)}
                placeholder="Exact paid offer or conversion action"
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-medium text-neutral-700">Target Audience *</span>
              <input
                required
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                placeholder="Who this is specifically for"
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddApp(false)}
              className="rounded-lg border border-neutral-300 px-3.5 py-2 text-xs font-medium text-neutral-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-neutral-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              {busy ? "Saving…" : "Save App"}
            </button>
          </div>
        </form>
      )}

      {showAddOffer && (
        <form
          onSubmit={handleCreateOffer}
          className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm"
        >
          <h3 className="text-sm font-semibold text-neutral-900">
            Create Hosted Offer / Lead-Magnet Bridge Page
          </h3>
          <p className="mt-0.5 text-xs text-neutral-500">
            Publishes immediately at <code className="font-mono">/offers/&lt;slug&gt;</code> with built-in email capture.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="font-medium text-neutral-700">App *</span>
              <select
                value={offerAppSlug}
                onChange={(e) => setOfferAppSlug(e.target.value)}
                className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
              >
                {data.apps.map((a) => (
                  <option key={a.slug} value={a.slug}>
                    {a.name} ({a.slug})
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs">
              <span className="font-medium text-neutral-700">Offer URL Slug *</span>
              <input
                required
                value={offerSlug}
                onChange={(e) => setOfferSlug(e.target.value)}
                placeholder="e.g. mindicraft-drop-02"
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-medium text-neutral-700">Title *</span>
              <input
                required
                value={offerTitle}
                onChange={(e) => setOfferTitle(e.target.value)}
                placeholder="Drop 02 — The Return Pack"
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-medium text-neutral-700">Price Label *</span>
              <input
                required
                value={offerPrice}
                onChange={(e) => setOfferPrice(e.target.value)}
                placeholder="£12 launch"
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs sm:col-span-2">
              <span className="font-medium text-neutral-700">Headline *</span>
              <input
                required
                value={offerHeadline}
                onChange={(e) => setOfferHeadline(e.target.value)}
                placeholder="Specific claim — no hype"
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs sm:col-span-2">
              <span className="font-medium text-neutral-700">Subheadline *</span>
              <textarea
                required
                rows={2}
                value={offerSubheadline}
                onChange={(e) => setOfferSubheadline(e.target.value)}
                placeholder="Plain-language explanation of what they receive"
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-medium text-neutral-700">CTA Button Label *</span>
              <input
                required
                value={offerCtaLabel}
                onChange={(e) => setOfferCtaLabel(e.target.value)}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-medium text-neutral-700">Destination CTA URL (optional)</span>
              <input
                value={offerCtaUrl}
                onChange={(e) => setOfferCtaUrl(e.target.value)}
                placeholder="Leave blank for email-capture bridge"
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs sm:col-span-2">
              <span className="font-medium text-neutral-700">Lead Magnet Title (optional)</span>
              <input
                value={offerLeadMagnet}
                onChange={(e) => setOfferLeadMagnet(e.target.value)}
                placeholder="Specific checklist, sheet, or preview kit"
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-medium text-neutral-700">What is included (one per line)</span>
              <textarea
                rows={3}
                value={offerValueProps}
                onChange={(e) => setOfferValueProps(e.target.value)}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-medium text-neutral-700">Honest limits / Skip if (one per line)</span>
              <textarea
                rows={3}
                value={offerHonestLimits}
                onChange={(e) => setOfferHonestLimits(e.target.value)}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddOffer(false)}
              className="rounded-lg border border-neutral-300 px-3.5 py-2 text-xs font-medium text-neutral-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-neutral-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              {busy ? "Publishing…" : "Create Offer Page"}
            </button>
          </div>
        </form>
      )}

      {/* App Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {data.apps.map((app) => {
          const appOffers = data.offers.filter((o) => o.appSlug === app.slug);
          return (
            <article key={app.slug} className="rounded-2xl border border-neutral-200 bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-neutral-900">{app.name}</h3>
                    <span className="rounded bg-neutral-100 px-2 py-0.5 font-mono text-[11px] text-neutral-600">
                      {app.slug}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-600">{app.tagline}</p>
                </div>
                <select
                  aria-label={`Status for ${app.name}`}
                  value={app.status}
                  onChange={(e) => handleStatusChange(app.slug, e.target.value as AppStatus)}
                  className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-xs font-medium text-neutral-700"
                >
                  {APP_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <dl className="mt-4 space-y-1.5 border-t border-neutral-100 pt-3 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-neutral-500">Primary offer</dt>
                  <dd className="text-right font-medium text-neutral-900">{app.primaryOffer}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-neutral-500">Owned surface</dt>
                  <dd className="truncate text-right text-neutral-700">{app.ownedSurface}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-neutral-500">Kill thresholds</dt>
                  <dd className="text-right font-mono text-[11px] text-neutral-600">
                    14d &lt;{app.killRules.hookMinLeads}L / {app.killRules.hookViewsThreshold.toLocaleString()}V ·
                    30d &lt;{app.killRules.offerMinConversions}S / {app.killRules.offerLeadsThreshold}L
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-neutral-500">Live signal</dt>
                  <dd className="text-right">
                    {data.lastEventByApp[app.slug] ? (
                      <span className="font-medium text-emerald-700">
                        Active · {formatShortDate(data.lastEventByApp[app.slug]!)}
                      </span>
                    ) : (
                      <span className="text-neutral-400">No events logged yet</span>
                    )}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-neutral-100 pt-3">
                <a
                  href={app.primaryUrl}
                  target={app.primaryUrl.startsWith("http") ? "_blank" : undefined}
                  rel={app.primaryUrl.startsWith("http") ? "noopener noreferrer" : undefined}
                  className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-xs font-medium text-neutral-800 hover:bg-neutral-100"
                >
                  Open primary URL <ExternalLink className="h-3 w-3" />
                </a>
                {appOffers.map((offer) => (
                  <a
                    key={offer.slug}
                    href={`/offers/${offer.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-xs font-medium text-emerald-900 hover:bg-emerald-100/70"
                  >
                    /offers/{offer.slug} <ExternalLink className="h-3 w-3" />
                  </a>
                ))}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
