"use client";

import { AlertTriangle, CheckCircle2, Clock, Flame, TrendingUp } from "lucide-react";
import type { AppFunnelScorecard, KillAlert } from "@/lib/pipeline/analytics";
import { formatMoney, formatPercent, type HubPayload } from "./types";

interface OverviewSectionProps {
  data: HubPayload;
  onSelectApp: (slug: string | null) => void;
  onNavigateTab: (tab: "apps" | "links" | "campaigns" | "leads" | "integrate") => void;
}

function HealthBadge({ status }: { status: AppFunnelScorecard["healthStatus"] }) {
  switch (status) {
    case "kill-signal":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-800">
          <Flame className="h-3 w-3" /> Kill signal
        </span>
      );
    case "watch":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
          <AlertTriangle className="h-3 w-3" /> Watch
        </span>
      );
    case "healthy":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-3 w-3" /> Healthy
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-neutral-100 px-2.5 py-0.5 text-xs font-medium text-neutral-600">
          <Clock className="h-3 w-3" /> Pre-signal
        </span>
      );
  }
}

function AlertCard({ alert }: { alert: KillAlert }) {
  const styles =
    alert.severity === "kill"
      ? "border-rose-200 bg-rose-50/70 text-rose-950"
      : "border-amber-200 bg-amber-50/70 text-amber-950";
  return (
    <div className={`rounded-xl border p-4 ${styles}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold">{alert.headline}</p>
        <span className="shrink-0 rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide">
          {alert.rule}
        </span>
      </div>
      <p className="mt-1 text-xs leading-relaxed opacity-90">{alert.detail}</p>
      <p className="mt-2 text-xs font-medium">Next move: {alert.action}</p>
    </div>
  );
}

export function OverviewSection({
  data,
  onSelectApp,
  onNavigateTab,
}: OverviewSectionProps) {
  const { analytics } = data;
  const { totals, rates } = analytics;

  const funnelStages = [
    { label: "Views", value: totals.views, rate: null, color: "bg-neutral-800" },
    { label: "Clicks", value: totals.clicks, rate: rates.viewToClickRate, color: "bg-sky-600" },
    { label: "Leads (Emails)", value: totals.leads, rate: rates.clickToLeadRate, color: "bg-emerald-600" },
    { label: "Signups", value: totals.signups, rate: rates.leadToSignupRate, color: "bg-indigo-600" },
    { label: "Conversions", value: totals.conversions, rate: rates.leadToConversionRate, color: "bg-amber-600" },
  ];
  const maxFunnel = Math.max(...funnelStages.map((s) => s.value), 1);
  const maxDaily = Math.max(
    ...analytics.dailySeries.map((d) => d.views + d.clicks + d.leads + d.conversions),
    1,
  );
  const hasAnyEvents =
    totals.views + totals.clicks + totals.leads + totals.signups + totals.conversions > 0;

  return (
    <div className="space-y-6">
      {/* KPI strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {[
          { label: "Views", value: totals.views.toLocaleString(), sub: `${analytics.window} observed` },
          { label: "Link Clicks", value: totals.clicks.toLocaleString(), sub: `CTR ${formatPercent(rates.viewToClickRate)}` },
          { label: "Owned Leads", value: totals.leads.toLocaleString(), sub: `Click→Lead ${formatPercent(rates.clickToLeadRate)}` },
          { label: "Signups", value: totals.signups.toLocaleString(), sub: `Lead→Signup ${formatPercent(rates.leadToSignupRate)}` },
          { label: "Conversions", value: totals.conversions.toLocaleString(), sub: `Lead→Sale ${formatPercent(rates.leadToConversionRate)}` },
          {
            label: "Revenue",
            value: formatMoney(totals.revenueCents),
            sub:
              rates.emailsPerPublishedAsset !== null
                ? `${rates.emailsPerPublishedAsset} emails / asset`
                : `${analytics.publishedCampaigns} published assets`,
          },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-neutral-200 bg-white p-4">
            <p className="text-xs font-medium text-neutral-500">{kpi.label}</p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums text-neutral-900">
              {kpi.value}
            </p>
            <p className="mt-1 text-xs text-neutral-500">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Funnel + Daily Activity + Kill Criteria */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Funnel Pipeline */}
        <section className="rounded-2xl border border-neutral-200 bg-white p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-neutral-900">Conversion Pipeline</h2>
              <p className="text-xs text-neutral-500">
                Rented attention → owned list → revenue (observed events only, zero mock metrics)
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-xs font-medium text-neutral-600">
              <TrendingUp className="h-3.5 w-3.5 text-emerald-600" />
              Overall {formatPercent(rates.overallConversionRate)}
            </span>
          </div>

          <div className="mt-5 space-y-3.5">
            {funnelStages.map((stage) => {
              const pct = hasAnyEvents ? Math.max((stage.value / maxFunnel) * 100, stage.value > 0 ? 4 : 0) : 0;
              return (
                <div key={stage.label}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-neutral-700">{stage.label}</span>
                    <span className="tabular-nums text-neutral-600">
                      <strong className="font-semibold text-neutral-900">
                        {stage.value.toLocaleString()}
                      </strong>
                      {stage.rate !== null && (
                        <span className="ml-2 text-neutral-500">({formatPercent(stage.rate)})</span>
                      )}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-neutral-100">
                    <div
                      className={`h-full rounded-full transition-all ${stage.color}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Daily Activity Bars */}
          <div className="mt-7 border-t border-neutral-100 pt-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
                Daily Funnel Activity ({analytics.dailySeries.length}d)
              </p>
              <div className="flex items-center gap-3 text-[11px] text-neutral-500">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-sky-500" /> Clicks/Views
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-emerald-600" /> Leads/Sales
                </span>
              </div>
            </div>

            {!hasAnyEvents ? (
              <div className="mt-3 rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-4 text-xs text-neutral-600">
                No funnel events observed in this window yet. Test any{" "}
                <button
                  type="button"
                  onClick={() => onNavigateTab("links")}
                  className="font-semibold text-neutral-900 underline underline-offset-2"
                >
                  /go/ short link
                </button>
                , share a hosted{" "}
                <button
                  type="button"
                  onClick={() => onNavigateTab("apps")}
                  className="font-semibold text-neutral-900 underline underline-offset-2"
                >
                  /offers/ bridge page
                </button>
                , or embed the{" "}
                <button
                  type="button"
                  onClick={() => onNavigateTab("integrate")}
                  className="font-semibold text-neutral-900 underline underline-offset-2"
                >
                  snippet
                </button>{" "}
                in your apps to see live funnel flow here.
              </div>
            ) : (
              <div className="mt-3 flex h-24 items-end gap-1.5">
                {analytics.dailySeries.map((day) => {
                  const top = day.views + day.clicks;
                  const bottom = day.leads + day.conversions;
                  const total = top + bottom;
                  const heightPct = total > 0 ? Math.max((total / maxDaily) * 100, 10) : 4;
                  const bottomPct = total > 0 ? (bottom / total) * 100 : 0;
                  return (
                    <div
                      key={day.date}
                      title={`${day.date}: ${day.views} views, ${day.clicks} clicks, ${day.leads} leads, ${day.conversions} conversions`}
                      className="group flex flex-1 flex-col items-center justify-end"
                    >
                      <div
                        className="flex w-full flex-col justify-end overflow-hidden rounded-t bg-neutral-100"
                        style={{ height: `${heightPct}%` }}
                      >
                        {total > 0 && (
                          <>
                            <div className="w-full flex-1 bg-sky-400/80" />
                            {bottom > 0 && (
                              <div
                                className="w-full bg-emerald-600"
                                style={{ height: `${Math.max(bottomPct, 20)}%` }}
                              />
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Playbook Kill-Criteria & Source Attribution */}
        <section className="flex flex-col gap-5 lg:col-span-5">
          <div className="rounded-2xl border border-neutral-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-neutral-900">Playbook Kill Criteria</h2>
              <span className="text-xs text-neutral-500">{analytics.alerts.length} active</span>
            </div>
            <p className="mt-0.5 text-xs text-neutral-500">
              14d hook test · 30d offer test · build-vs-publish guard · Shield copy gate
            </p>
            <div className="mt-4 space-y-3">
              {analytics.alerts.length === 0 ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs text-emerald-900">
                  No kill signals or copy-gate blocks right now.
                </div>
              ) : (
                analytics.alerts.slice(0, 4).map((alert) => <AlertCard key={alert.id} alert={alert} />)
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-neutral-200 bg-white p-5">
            <h2 className="text-base font-semibold text-neutral-900">Source Attribution</h2>
            {analytics.bySource.length === 0 ? (
              <p className="mt-2 text-xs text-neutral-500">
                Sources (HN, Reddit, short-video, SEO, referral) populate automatically as UTM clicks &amp; leads arrive.
              </p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-neutral-100 text-neutral-500">
                      <th className="pb-2 font-medium">Source</th>
                      <th className="pb-2 text-right font-medium">Clicks</th>
                      <th className="pb-2 text-right font-medium">Leads</th>
                      <th className="pb-2 text-right font-medium">Sales</th>
                      <th className="pb-2 text-right font-medium">Rev</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 tabular-nums">
                    {analytics.bySource.slice(0, 6).map((row) => (
                      <tr key={row.source}>
                        <td className="py-2 font-medium text-neutral-900">{row.source}</td>
                        <td className="py-2 text-right text-neutral-600">{row.clicks}</td>
                        <td className="py-2 text-right text-neutral-600">{row.leads}</td>
                        <td className="py-2 text-right text-neutral-600">{row.conversions}</td>
                        <td className="py-2 text-right font-medium text-neutral-900">
                          {formatMoney(row.revenueCents)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Per-App Portfolio Scorecard */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-neutral-900">Portfolio App Scorecard</h2>
            <p className="text-xs text-neutral-500">
              Click any app row to filter the entire hub to that product&apos;s funnel
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab("apps")}
            className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
          >
            Manage apps &amp; offers →
          </button>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-xs text-neutral-500">
                <th className="pb-2.5 font-medium">App / Service</th>
                <th className="pb-2.5 font-medium">Offer</th>
                <th className="pb-2.5 text-right font-medium">Views</th>
                <th className="pb-2.5 text-right font-medium">Clicks</th>
                <th className="pb-2.5 text-right font-medium">Leads</th>
                <th className="pb-2.5 text-right font-medium">Sales</th>
                <th className="pb-2.5 text-right font-medium">Revenue</th>
                <th className="pb-2.5 text-right font-medium">Signal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 tabular-nums">
              {analytics.byApp.map((row) => (
                <tr
                  key={row.app.slug}
                  onClick={() => onSelectApp(row.app.slug)}
                  className="cursor-pointer transition hover:bg-neutral-50"
                >
                  <td className="py-3 pr-3">
                    <div className="font-semibold text-neutral-900">{row.app.name}</div>
                    <div className="text-xs text-neutral-500">
                      {row.activeLinks} links · {row.publishedCampaigns} published · {row.draftCampaigns} drafts
                    </div>
                  </td>
                  <td className="py-3 pr-3">
                    <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-700">
                      {row.app.offerPriceLabel}
                    </span>
                  </td>
                  <td className="py-3 text-right text-neutral-700">{row.counts.views.toLocaleString()}</td>
                  <td className="py-3 text-right text-neutral-700">{row.counts.clicks.toLocaleString()}</td>
                  <td className="py-3 text-right font-medium text-emerald-700">
                    {row.counts.leads.toLocaleString()}
                  </td>
                  <td className="py-3 text-right text-neutral-700">{row.counts.conversions.toLocaleString()}</td>
                  <td className="py-3 text-right font-semibold text-neutral-900">
                    {formatMoney(row.counts.revenueCents, row.app.currency)}
                  </td>
                  <td className="py-3 text-right">
                    <HealthBadge status={row.healthStatus} />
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
