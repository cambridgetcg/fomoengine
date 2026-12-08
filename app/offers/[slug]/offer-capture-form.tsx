"use client";

import { useEffect, useState, type FormEvent } from "react";

interface OfferCaptureFormProps {
  appSlug: string;
  offerSlug: string;
  leadMagnetTitle: string | null;
  deliverable: string | null;
  ctaLabel: string;
}

export function OfferCaptureForm({
  appSlug,
  offerSlug,
  leadMagnetTitle,
  deliverable,
  ctaLabel,
}: OfferCaptureFormProps) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Honest, zero-cookie view attribution on hosted offer bridge pages (never mounted on /check).
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (navigator.doNotTrack === "1") return;
    const params = new URLSearchParams(window.location.search);
    void fetch("/api/v1/pipeline/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        appSlug,
        offerSlug,
        linkSlug: params.get("via") || undefined,
        type: "view",
        source: params.get("utm_source") || (document.referrer ? "referral" : "direct"),
        medium: params.get("utm_medium") || "bridge",
        campaign: params.get("utm_campaign") || offerSlug,
        path: window.location.pathname,
        referrer: document.referrer || undefined,
      }),
      keepalive: true,
    }).catch(() => {});
  }, [appSlug, offerSlug]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const params = new URLSearchParams(window.location.search);
      const res = await fetch("/api/v1/pipeline/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appSlug,
          offerSlug,
          email: email.trim(),
          name: name.trim() || undefined,
          source: params.get("utm_source") || (document.referrer ? "referral" : "direct"),
          medium: params.get("utm_medium") || "bridge",
          campaign: params.get("utm_campaign") || offerSlug,
          linkSlug: params.get("via") || undefined,
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: { message?: string };
        error?: { message?: string };
      };
      if (!res.ok || !json.success) {
        setError(json.error?.message || "Please check your email address and try again.");
      } else {
        setDoneMessage(json.data?.message || "You're on the list.");
        setEmail("");
        setName("");
      }
    } catch {
      setError("Network error while saving your email. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (doneMessage) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 text-emerald-950">
        <p className="font-semibold">{doneMessage}</p>
        {deliverable && (
          <p className="mt-1.5 text-sm leading-relaxed text-emerald-900/80">{deliverable}</p>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      {leadMagnetTitle && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            Owned list · Zero spam
          </p>
          <p className="mt-1 text-base font-semibold text-neutral-900">{leadMagnetTitle}</p>
          {deliverable && (
            <p className="mt-1 text-sm text-neutral-600">{deliverable}</p>
          )}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs font-medium text-neutral-700">Email address *</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@domain.com"
            className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-neutral-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
          />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-neutral-700">Name (optional)</span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="First name or handle"
            className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-neutral-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
          />
        </label>
      </div>

      {error && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:opacity-50"
        >
          {submitting ? "Saving…" : ctaLabel}
        </button>
        <span className="text-xs text-neutral-500">
          Direct updates for this product only. Unsubscribe anytime.
        </span>
      </div>
    </form>
  );
}
