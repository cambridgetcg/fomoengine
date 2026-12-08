"use client";

import { useState, type FormEvent } from "react";
import { Download, DollarSign, Search } from "lucide-react";
import { LEAD_STATUSES, type LeadStatus } from "@/lib/pipeline/types";
import { formatMoney, formatShortDate, type HubPayload } from "./types";

interface LeadsEventsSectionProps {
  data: HubPayload;
  selectedAppSlug: string | null;
  onMutated: (message: string) => Promise<void>;
}

export function LeadsEventsSection({
  data,
  selectedAppSlug,
  onMutated,
}: LeadsEventsSectionProps) {
  const [query, setQuery] = useState("");

  // Record Conversion / Revenue form
  const [convAppSlug, setConvAppSlug] = useState(
    selectedAppSlug || data.apps[0]?.slug || "mindicraft",
  );
  const [convEmail, setConvEmail] = useState("");
  const [convAmount, setConvAmount] = useState("12");
  const [convCurrency, setConvCurrency] = useState("GBP");
  const [convProvider, setConvProvider] = useState("manual");
  const [convSource, setConvSource] = useState("direct");
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredLeads = data.leads.filter((lead) => {
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      lead.email.toLowerCase().includes(q) ||
      (lead.name ?? "").toLowerCase().includes(q) ||
      lead.appSlug.toLowerCase().includes(q) ||
      lead.source.toLowerCase().includes(q)
    );
  });

  async function handleLeadStatusChange(id: string, status: LeadStatus) {
    const res = await fetch(`/api/v1/pipeline/leads/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await onMutated(`Updated lead status to ${status}.`);
    }
  }

  async function handleRecordConversion(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const amountNum = Number(convAmount);
    if (!Number.isFinite(amountNum) || amountNum < 0) {
      setError("Enter a valid non-negative amount.");
      return;
    }
    setRecording(true);
    try {
      const res = await fetch("/api/v1/pipeline/webhooks/conversion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appSlug: convAppSlug,
          email: convEmail.trim() || null,
          valueCents: Math.round(amountNum * 100),
          currency: convCurrency,
          provider: convProvider,
          source: convSource.trim() || "direct",
        }),
      });
      const json = (await res.json()) as { success: boolean; error?: { message?: string } };
      if (!res.ok || !json.success) {
        setError(json.error?.message || "Could not record conversion.");
      } else {
        setConvEmail("");
        await onMutated(
          `Recorded ${formatMoney(Math.round(amountNum * 100), convCurrency)} conversion for ${convAppSlug}.`,
        );
      }
    } catch {
      setError("Network error while recording conversion.");
    } finally {
      setRecording(false);
    }
  }

  const csvUrl = `/api/v1/pipeline/leads?format=csv${selectedAppSlug ? `&app=${encodeURIComponent(selectedAppSlug)}` : ""}`;

  return (
    <div className="space-y-6">
      {/* Record Conversion / Revenue */}
      <form
        onSubmit={handleRecordConversion}
        className="rounded-2xl border border-neutral-200 bg-white p-5"
      >
        <div className="flex items-center gap-2">
          <DollarSign className="h-4 w-4 text-emerald-700" />
          <h2 className="text-base font-semibold text-neutral-900">
            Record Conversion / Revenue
          </h2>
        </div>
        <p className="mt-0.5 text-xs text-neutral-500">
          Log a paid audit, wholesale invoice, Shopify subscription, or test sale. Matching a captured lead email marks that lead as converted automatically.
        </p>

        {error && (
          <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {error}
          </p>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <label className="block text-xs">
            <span className="font-medium text-neutral-700">App *</span>
            <select
              value={convAppSlug}
              onChange={(e) => {
                setConvAppSlug(e.target.value);
                const app = data.apps.find((a) => a.slug === e.target.value);
                if (app) setConvCurrency(app.currency);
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
            <span className="font-medium text-neutral-700">Amount *</span>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={convAmount}
              onChange={(e) => setConvAmount(e.target.value)}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-xs">
            <span className="font-medium text-neutral-700">Currency</span>
            <select
              value={convCurrency}
              onChange={(e) => setConvCurrency(e.target.value)}
              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
            >
              <option value="GBP">GBP (£)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
            </select>
          </label>
          <label className="block text-xs">
            <span className="font-medium text-neutral-700">Customer Email (opt.)</span>
            <input
              type="email"
              value={convEmail}
              onChange={(e) => setConvEmail(e.target.value)}
              placeholder="matches lead"
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-xs">
            <span className="font-medium text-neutral-700">Provider / Source</span>
            <div className="mt-1 grid grid-cols-2 gap-1.5">
              <select
                value={convProvider}
                onChange={(e) => setConvProvider(e.target.value)}
                className="rounded-lg border border-neutral-300 bg-white px-2 py-2 text-xs"
              >
                <option value="manual">manual</option>
                <option value="stripe">stripe</option>
                <option value="polar">polar</option>
                <option value="paddle">paddle</option>
                <option value="shopify">shopify</option>
                <option value="invoice">invoice</option>
              </select>
              <input
                value={convSource}
                onChange={(e) => setConvSource(e.target.value)}
                placeholder="source"
                className="rounded-lg border border-neutral-300 px-2 py-2 text-xs"
              />
            </div>
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={recording}
              className="w-full rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {recording ? "Logging…" : "Log Sale"}
            </button>
          </div>
        </div>
      </form>

      {/* Captured Leads Table */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-neutral-900">
              Owned Email List ({data.totalLeadCount})
            </h3>
            <p className="text-xs text-neutral-500">
              Every email captured from /offers/ bridge pages or external app forms
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-neutral-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter leads…"
                className="rounded-lg border border-neutral-300 py-1.5 pl-8 pr-3 text-xs outline-none focus:border-neutral-900"
              />
            </div>
            <a
              href={csvUrl}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-50"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </a>
          </div>
        </div>

        {filteredLeads.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-4 text-xs text-neutral-600">
            No leads captured yet. Open any <code className="font-mono">/offers/&lt;slug&gt;</code> page or POST to{" "}
            <code className="font-mono">/api/v1/pipeline/leads</code> to capture your first email.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-200 text-neutral-500">
                  <th className="pb-2 font-medium">Lead</th>
                  <th className="pb-2 font-medium">App / Offer</th>
                  <th className="pb-2 font-medium">Attribution</th>
                  <th className="pb-2 font-medium">Synced</th>
                  <th className="pb-2 font-medium">Captured</th>
                  <th className="pb-2 text-right font-medium">Stage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredLeads.map((lead) => (
                  <tr key={lead.id}>
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-neutral-900">{lead.email}</div>
                      {lead.name && <div className="text-neutral-500">{lead.name}</div>}
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-mono text-neutral-800">{lead.appSlug}</div>
                      {lead.offerSlug && <div className="text-neutral-500">{lead.offerSlug}</div>}
                    </td>
                    <td className="py-2.5 pr-3 text-neutral-600">
                      {lead.source}
                      {lead.campaign ? ` · ${lead.campaign}` : ""}
                      {lead.linkSlug ? ` (/go/${lead.linkSlug})` : ""}
                    </td>
                    <td className="py-2.5 pr-3 text-neutral-600">
                      {lead.forwardedTo || "hub store"}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums text-neutral-500">
                      {formatShortDate(lead.createdAt)}
                    </td>
                    <td className="py-2.5 text-right">
                      <select
                        aria-label={`Lead stage for ${lead.email}`}
                        value={lead.status}
                        onChange={(e) => handleLeadStatusChange(lead.id, e.target.value as LeadStatus)}
                        className="rounded-md border border-neutral-200 bg-neutral-50 px-2 py-1 text-xs font-medium text-neutral-800"
                      >
                        {LEAD_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Recent Funnel Events */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5">
        <h3 className="text-base font-semibold text-neutral-900">
          Recent Funnel Events ({data.recentEvents.length})
        </h3>
        {data.recentEvents.length === 0 ? (
          <p className="mt-3 text-xs text-neutral-500">No funnel events recorded yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-200 text-neutral-500">
                  <th className="pb-2 font-medium">Time</th>
                  <th className="pb-2 font-medium">Event</th>
                  <th className="pb-2 font-medium">App</th>
                  <th className="pb-2 font-medium">Source / Path</th>
                  <th className="pb-2 text-right font-medium">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 tabular-nums">
                {data.recentEvents.slice(0, 40).map((ev) => (
                  <tr key={ev.id}>
                    <td className="py-2 pr-3 text-neutral-500">{formatShortDate(ev.createdAt)}</td>
                    <td className="py-2 pr-3">
                      <span className="rounded bg-neutral-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-neutral-800">
                        {ev.type}
                      </span>
                    </td>
                    <td className="py-2 pr-3 font-mono text-neutral-800">{ev.appSlug}</td>
                    <td className="py-2 pr-3 text-neutral-600">
                      {ev.source}
                      {ev.path ? ` · ${ev.path}` : ""}
                    </td>
                    <td className="py-2 text-right font-medium text-neutral-900">
                      {ev.valueCents > 0 ? formatMoney(ev.valueCents, ev.currency) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
