"use client";

import { useState, type FormEvent } from "react";
import { Check, Copy, ExternalLink, Link2, Plus } from "lucide-react";
import type { HubPayload } from "./types";

interface LinksSectionProps {
  data: HubPayload;
  selectedAppSlug: string | null;
  onMutated: (message: string) => Promise<void>;
}

const CHANNELS = [
  "short-video",
  "hacker-news",
  "reddit",
  "twitter",
  "linkedin",
  "seo",
  "newsletter",
  "affiliate-bridge",
  "b2b-outreach",
  "product-footer",
  "direct",
];

export function LinksSection({ data, selectedAppSlug, onMutated }: LinksSectionProps) {
  const [slug, setSlug] = useState("");
  const [appSlug, setAppSlug] = useState(selectedAppSlug || data.apps[0]?.slug || "mindicraft");
  const [offerSlug, setOfferSlug] = useState("");
  const [label, setLabel] = useState("");
  const [destinationUrl, setDestinationUrl] = useState("");
  const [channel, setChannel] = useState("short-video");
  const [utmSource, setUtmSource] = useState("");
  const [utmMedium, setUtmMedium] = useState("");
  const [utmCampaign, setUtmCampaign] = useState("");
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const origin = typeof window !== "undefined" ? window.location.origin : "";

  async function handleCreateLink(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/v1/pipeline/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: slug.trim().toLowerCase(),
          appSlug,
          offerSlug: offerSlug || null,
          label: label.trim(),
          destinationUrl: destinationUrl.trim(),
          channel,
          utmSource: utmSource.trim() || channel,
          utmMedium: utmMedium.trim() || "shortlink",
          utmCampaign: utmCampaign.trim() || null,
        }),
      });
      const json = (await res.json()) as { success: boolean; error?: { message?: string } };
      if (!res.ok || !json.success) {
        setError(json.error?.message || "Could not create short link.");
      } else {
        setSlug("");
        setLabel("");
        setDestinationUrl("");
        setUtmSource("");
        setUtmMedium("");
        setUtmCampaign("");
        await onMutated(`Created /go/${slug.trim().toLowerCase()}.`);
      }
    } catch {
      setError("Network error while creating link.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(linkSlug: string, current: boolean) {
    const res = await fetch(`/api/v1/pipeline/links/${encodeURIComponent(linkSlug)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !current }),
    });
    if (res.ok) {
      await onMutated(`${!current ? "Activated" : "Paused"} /go/${linkSlug}.`);
    }
  }

  function copyLink(linkSlug: string) {
    const url = `${origin}/go/${linkSlug}`;
    void navigator.clipboard.writeText(url);
    setCopiedSlug(linkSlug);
    setTimeout(() => setCopiedSlug(null), 1800);
  }

  return (
    <div className="space-y-6">
      {/* Create Link Form */}
      <form onSubmit={handleCreateLink} className="rounded-2xl border border-neutral-200 bg-white p-5">
        <div className="flex items-center gap-2">
          <Link2 className="h-4 w-4 text-emerald-700" />
          <h2 className="text-base font-semibold text-neutral-900">Create Branded /go/ Short Link</h2>
        </div>
        <p className="mt-0.5 text-xs text-neutral-500">
          Every click logs an attributed funnel event and forwards UTM tags to the destination cleanly (307, zero cookies).
        </p>

        {error && (
          <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {error}
          </p>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-xs">
            <span className="font-medium text-neutral-700">Short Slug (/go/...) *</span>
            <input
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="e.g. drop01-tiktok"
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-xs">
            <span className="font-medium text-neutral-700">App *</span>
            <select
              value={appSlug}
              onChange={(e) => {
                setAppSlug(e.target.value);
                const app = data.apps.find((a) => a.slug === e.target.value);
                if (app && !destinationUrl) setDestinationUrl(app.primaryUrl);
              }}
              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
            >
              {data.apps.map((a) => (
                <option key={a.slug} value={a.slug}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs">
            <span className="font-medium text-neutral-700">Offer (optional)</span>
            <select
              value={offerSlug}
              onChange={(e) => {
                setOfferSlug(e.target.value);
                if (e.target.value) setDestinationUrl(`/offers/${e.target.value}`);
              }}
              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">None</option>
              {data.offers
                .filter((o) => o.appSlug === appSlug)
                .map((o) => (
                  <option key={o.slug} value={o.slug}>
                    {o.slug}
                  </option>
                ))}
            </select>
          </label>
          <label className="block text-xs">
            <span className="font-medium text-neutral-700">Channel</span>
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
            >
              {CHANNELS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs sm:col-span-2">
            <span className="font-medium text-neutral-700">Label *</span>
            <input
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Drop 01 TikTok Bio Link"
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-xs sm:col-span-2">
            <span className="font-medium text-neutral-700">Destination URL *</span>
            <input
              required
              value={destinationUrl}
              onChange={(e) => setDestinationUrl(e.target.value)}
              placeholder="https://... or /offers/..."
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-xs">
            <span className="font-medium text-neutral-700">utm_source</span>
            <input
              value={utmSource}
              onChange={(e) => setUtmSource(e.target.value)}
              placeholder="e.g. tiktok, hn"
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-xs">
            <span className="font-medium text-neutral-700">utm_medium</span>
            <input
              value={utmMedium}
              onChange={(e) => setUtmMedium(e.target.value)}
              placeholder="e.g. video, post, bio"
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-xs">
            <span className="font-medium text-neutral-700">utm_campaign</span>
            <input
              value={utmCampaign}
              onChange={(e) => setUtmCampaign(e.target.value)}
              placeholder="e.g. drop-01"
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" /> {busy ? "Creating…" : "Create Link"}
            </button>
          </div>
        </div>
      </form>

      {/* Links Table */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5">
        <h3 className="text-base font-semibold text-neutral-900">
          Active &amp; Routed Short Links ({data.links.length})
        </h3>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-xs text-neutral-500">
                <th className="pb-2.5 font-medium">Short Link</th>
                <th className="pb-2.5 font-medium">App / Channel</th>
                <th className="pb-2.5 font-medium">Destination &amp; UTM</th>
                <th className="pb-2.5 text-right font-medium">Clicks</th>
                <th className="pb-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {data.links.map((link) => (
                <tr key={link.slug} className={!link.isActive ? "opacity-55" : undefined}>
                  <td className="py-3 pr-3">
                    <div className="font-mono text-xs font-semibold text-neutral-900">
                      /go/{link.slug}
                    </div>
                    <div className="text-xs text-neutral-500">{link.label}</div>
                  </td>
                  <td className="py-3 pr-3 text-xs">
                    <div className="font-medium text-neutral-800">{link.appSlug}</div>
                    <div className="text-neutral-500">{link.channel}</div>
                  </td>
                  <td className="max-w-xs py-3 pr-3 text-xs">
                    <div className="truncate font-mono text-neutral-800">{link.destinationUrl}</div>
                    <div className="mt-0.5 truncate text-[11px] text-neutral-500">
                      {[
                        link.utmSource && `src=${link.utmSource}`,
                        link.utmMedium && `med=${link.utmMedium}`,
                        link.utmCampaign && `cmp=${link.utmCampaign}`,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "no utm"}
                    </div>
                  </td>
                  <td className="py-3 text-right font-semibold tabular-nums text-neutral-900">
                    {link.clickCount.toLocaleString()}
                  </td>
                  <td className="py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => copyLink(link.slug)}
                        className="inline-flex items-center gap-1 rounded-md border border-neutral-200 px-2 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
                      >
                        {copiedSlug === link.slug ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-600" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" /> Copy
                          </>
                        )}
                      </button>
                      <a
                        href={`/go/${link.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-neutral-200 px-2 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
                      >
                        Test <ExternalLink className="h-3 w-3" />
                      </a>
                      <button
                        type="button"
                        onClick={() => toggleActive(link.slug, link.isActive)}
                        className="rounded-md border border-neutral-200 px-2 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
                      >
                        {link.isActive ? "Pause" : "Enable"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
