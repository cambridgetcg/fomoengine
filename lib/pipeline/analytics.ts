/**
 * Funnel Analytics & Attention-Playbook Kill-Criteria Evaluator.
 *
 * Pure functions over observed pipeline records — zero invented numbers.
 * Directly implements the funnel arithmetic and kill thresholds documented in
 * attention-playbook/PLAYBOOK.md (§2 & §6):
 *   views → profile_visit → click → lead (email) → signup → conversion (revenue)
 *   + emailsPerPublishedAsset (Playbook north-star)
 */
import type {
  PipelineAppRecord,
  PipelineCampaignRecord,
  PipelineEventRecord,
  PipelineLeadRecord,
  PipelineLinkRecord,
} from "./types";

export type AnalyticsWindow = "7d" | "14d" | "30d" | "60d" | "all";

export interface FunnelCounts {
  views: number;
  profileVisits: number;
  clicks: number;
  leads: number;
  signups: number;
  conversions: number;
  revenueCents: number;
}

export interface FunnelRates {
  viewToClickRate: number | null;
  clickToLeadRate: number | null;
  leadToSignupRate: number | null;
  leadToConversionRate: number | null;
  overallConversionRate: number | null;
  emailsPerPublishedAsset: number | null;
}

export type KillAlertSeverity = "ok" | "info" | "warn" | "kill";

export interface KillAlert {
  id: string;
  appSlug: string;
  appName: string;
  rule: "hook-failure" | "offer-failure" | "production-trap" | "copy-gate" | "pre-signal";
  severity: KillAlertSeverity;
  headline: string;
  detail: string;
  action: string;
}

export interface AppFunnelScorecard {
  app: PipelineAppRecord;
  counts: FunnelCounts;
  rates: FunnelRates;
  publishedCampaigns: number;
  draftCampaigns: number;
  activeLinks: number;
  totalLeadsAllTime: number;
  healthStatus: "insufficient-data" | "healthy" | "watch" | "kill-signal";
  alerts: KillAlert[];
}

export interface SourceAttributionRow {
  source: string;
  views: number;
  clicks: number;
  leads: number;
  conversions: number;
  revenueCents: number;
}

export interface DailySeriesPoint {
  date: string; // YYYY-MM-DD (UTC)
  views: number;
  clicks: number;
  leads: number;
  signups: number;
  conversions: number;
  revenueCents: number;
}

export interface PortfolioAnalytics {
  window: AnalyticsWindow;
  windowDays: number | null;
  generatedAt: string;
  totals: FunnelCounts;
  rates: FunnelRates;
  publishedCampaigns: number;
  draftCampaigns: number;
  activeApps: number;
  totalLinks: number;
  byApp: AppFunnelScorecard[];
  bySource: SourceAttributionRow[];
  dailySeries: DailySeriesPoint[];
  alerts: KillAlert[];
}

export function windowToDays(window: AnalyticsWindow): number | null {
  switch (window) {
    case "7d":
      return 7;
    case "14d":
      return 14;
    case "30d":
      return 30;
    case "60d":
      return 60;
    case "all":
      return null;
  }
}

function emptyCounts(): FunnelCounts {
  return {
    views: 0,
    profileVisits: 0,
    clicks: 0,
    leads: 0,
    signups: 0,
    conversions: 0,
    revenueCents: 0,
  };
}

function safeRatio(num: number, denom: number): number | null {
  if (denom <= 0) return null;
  return Math.round((num / denom) * 10000) / 10000;
}

export function computeRates(counts: FunnelCounts, publishedCampaigns: number): FunnelRates {
  const topFunnel = counts.views > 0 ? counts.views : counts.clicks;
  return {
    viewToClickRate: safeRatio(counts.clicks, counts.views),
    clickToLeadRate: safeRatio(counts.leads, counts.clicks),
    leadToSignupRate: safeRatio(counts.signups, counts.leads),
    leadToConversionRate: safeRatio(counts.conversions, counts.leads),
    overallConversionRate: safeRatio(counts.conversions, topFunnel),
    emailsPerPublishedAsset:
      publishedCampaigns > 0 ? Math.round((counts.leads / publishedCampaigns) * 10) / 10 : null,
  };
}

function isWithinDays(iso: string, days: number | null, nowMs: number): boolean {
  if (days === null) return true;
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return false;
  return ts >= nowMs - days * 24 * 60 * 60 * 1000;
}

function accumulateEvent(target: FunnelCounts, ev: PipelineEventRecord): void {
  switch (ev.type) {
    case "view":
      target.views += 1;
      break;
    case "profile_visit":
      target.profileVisits += 1;
      break;
    case "click":
      target.clicks += 1;
      break;
    case "lead":
      target.leads += 1;
      break;
    case "signup":
      target.signups += 1;
      break;
    case "conversion":
      target.conversions += 1;
      target.revenueCents += Math.max(0, ev.valueCents || 0);
      break;
  }
}

export function evaluateAppKillCriteria(params: {
  app: PipelineAppRecord;
  events14d: FunnelCounts;
  events30d: FunnelCounts;
  windowCounts: FunnelCounts;
  campaigns: PipelineCampaignRecord[];
}): { healthStatus: AppFunnelScorecard["healthStatus"]; alerts: KillAlert[] } {
  const { app, events14d, events30d, windowCounts, campaigns } = params;
  const alerts: KillAlert[] = [];

  if (app.status === "archived" || app.status === "paused") {
    return { healthStatus: "insufficient-data", alerts };
  }

  const published = campaigns.filter((c) => c.stage === "published" || c.stage === "measured" || c.stage === "scaled");
  const drafts = campaigns.filter((c) => c.stage === "research" || c.stage === "draft" || c.stage === "shield_check" || c.stage === "ready");
  const blockedOrUncheckedReady = campaigns.filter(
    (c) =>
      (c.stage === "ready" || c.stage === "published") &&
      (c.shieldVerdict === "blocked" || c.shieldVerdict === "unchecked"),
  );

  // 1. Playbook 14-day Hook Kill Rule: high views, low email capture
  if (events14d.views >= app.killRules.hookViewsThreshold && events14d.leads < app.killRules.hookMinLeads) {
    alerts.push({
      id: `kill-hook-${app.slug}`,
      appSlug: app.slug,
      appName: app.name,
      rule: "hook-failure",
      severity: "kill",
      headline: `${app.name}: Hook failing (14d)`,
      detail: `${events14d.views.toLocaleString()} views produced only ${events14d.leads} leads (threshold: ≥${app.killRules.hookMinLeads} per ${app.killRules.hookViewsThreshold.toLocaleString()} views).`,
      action: "Change the hook or lead magnet — not the tool or distribution channel.",
    });
  }

  // 2. Playbook 30-day Offer Kill Rule: growing list, zero sales
  if (events30d.leads >= app.killRules.offerLeadsThreshold && events30d.conversions < app.killRules.offerMinConversions) {
    alerts.push({
      id: `kill-offer-${app.slug}`,
      appSlug: app.slug,
      appName: app.name,
      rule: "offer-failure",
      severity: "kill",
      headline: `${app.name}: Offer not converting (30d)`,
      detail: `${events30d.leads.toLocaleString()} leads captured with ${events30d.conversions} conversions (threshold: ≥${app.killRules.offerMinConversions} by ${app.killRules.offerLeadsThreshold} leads).`,
      action: "Change the offer framing or consequence — do not just discount the price.",
    });
  }

  // 3. Copy Gate check on ready/published campaigns
  if (blockedOrUncheckedReady.length > 0) {
    const hasBlocked = blockedOrUncheckedReady.some((c) => c.shieldVerdict === "blocked");
    alerts.push({
      id: `copy-gate-${app.slug}`,
      appSlug: app.slug,
      appName: app.name,
      rule: "copy-gate",
      severity: hasBlocked ? "kill" : "warn",
      headline: `${app.name}: ${blockedOrUncheckedReady.length} campaign(s) need Shield Copy Gate review`,
      detail: hasBlocked
        ? "One or more campaigns triggered a danger-level manipulation pattern."
        : "Ready/published campaign copy has not yet passed the Authenticity Shield check.",
      action: "Open Campaigns & Copy Gate and run the Shield check before shipping.",
    });
  }

  // 4. Playbook Production Trap: drafting more than publishing & measuring
  if (drafts.length > published.length && published.length === 0 && drafts.length >= 1) {
    alerts.push({
      id: `prod-trap-${app.slug}`,
      appSlug: app.slug,
      appName: app.name,
      rule: "production-trap",
      severity: "warn",
      headline: `${app.name}: ${drafts.length} draft(s), 0 published`,
      detail: "Drafting without publishing leaves the funnel unmeasured.",
      action: "Pass one campaign through the Shield Copy Gate and publish to a single /go/ link.",
    });
  }

  const totalSignal =
    windowCounts.views + windowCounts.clicks + windowCounts.leads + windowCounts.signups + windowCounts.conversions;

  if (alerts.some((a) => a.severity === "kill")) {
    return { healthStatus: "kill-signal", alerts };
  }
  if (totalSignal === 0) {
    return { healthStatus: "insufficient-data", alerts };
  }
  if (alerts.some((a) => a.severity === "warn")) {
    return { healthStatus: "watch", alerts };
  }
  return { healthStatus: "healthy", alerts };
}

export function buildPortfolioAnalytics(params: {
  apps: PipelineAppRecord[];
  links: PipelineLinkRecord[];
  campaigns: PipelineCampaignRecord[];
  leads: PipelineLeadRecord[];
  events: PipelineEventRecord[];
  window?: AnalyticsWindow;
  appSlugFilter?: string | null;
  nowMs?: number;
}): PortfolioAnalytics {
  const window = params.window ?? "30d";
  const nowMs = params.nowMs ?? Date.now();
  const windowDays = windowToDays(window);

  const scopedApps = params.appSlugFilter
    ? params.apps.filter((a) => a.slug === params.appSlugFilter)
    : params.apps;
  const scopedSlugSet = new Set(scopedApps.map((a) => a.slug));

  const windowEvents = params.events.filter(
    (ev) => scopedSlugSet.has(ev.appSlug) && isWithinDays(ev.createdAt, windowDays, nowMs),
  );
  const events14dList = params.events.filter(
    (ev) => scopedSlugSet.has(ev.appSlug) && isWithinDays(ev.createdAt, 14, nowMs),
  );
  const events30dList = params.events.filter(
    (ev) => scopedSlugSet.has(ev.appSlug) && isWithinDays(ev.createdAt, 30, nowMs),
  );

  const totals = emptyCounts();
  const sourceMap = new Map<string, SourceAttributionRow>();

  for (const ev of windowEvents) {
    accumulateEvent(totals, ev);

    const srcKey = (ev.source || "direct").toLowerCase();
    let row = sourceMap.get(srcKey);
    if (!row) {
      row = { source: srcKey, views: 0, clicks: 0, leads: 0, conversions: 0, revenueCents: 0 };
      sourceMap.set(srcKey, row);
    }
    if (ev.type === "view") row.views += 1;
    if (ev.type === "click") row.clicks += 1;
    if (ev.type === "lead") row.leads += 1;
    if (ev.type === "conversion") {
      row.conversions += 1;
      row.revenueCents += Math.max(0, ev.valueCents || 0);
    }
  }

  const byApp: AppFunnelScorecard[] = [];
  const allAlerts: KillAlert[] = [];

  for (const app of scopedApps) {
    const appWindowCounts = emptyCounts();
    const app14dCounts = emptyCounts();
    const app30dCounts = emptyCounts();

    for (const ev of windowEvents) {
      if (ev.appSlug === app.slug) accumulateEvent(appWindowCounts, ev);
    }
    for (const ev of events14dList) {
      if (ev.appSlug === app.slug) accumulateEvent(app14dCounts, ev);
    }
    for (const ev of events30dList) {
      if (ev.appSlug === app.slug) accumulateEvent(app30dCounts, ev);
    }

    const appCampaigns = params.campaigns.filter((c) => c.appSlug === app.slug);
    const publishedCampaigns = appCampaigns.filter(
      (c) => c.stage === "published" || c.stage === "measured" || c.stage === "scaled",
    ).length;
    const draftCampaigns = appCampaigns.filter(
      (c) => c.stage === "research" || c.stage === "draft" || c.stage === "shield_check" || c.stage === "ready",
    ).length;
    const activeLinks = params.links.filter((l) => l.appSlug === app.slug && l.isActive).length;
    const totalLeadsAllTime = params.leads.filter((l) => l.appSlug === app.slug).length;

    const { healthStatus, alerts } = evaluateAppKillCriteria({
      app,
      events14d: app14dCounts,
      events30d: app30dCounts,
      windowCounts: appWindowCounts,
      campaigns: appCampaigns,
    });

    allAlerts.push(...alerts);
    byApp.push({
      app,
      counts: appWindowCounts,
      rates: computeRates(appWindowCounts, publishedCampaigns),
      publishedCampaigns,
      draftCampaigns,
      activeLinks,
      totalLeadsAllTime,
      healthStatus,
      alerts,
    });
  }

  // Daily series over the last N days (14 days default for "all" so chart stays readable)
  const seriesDays = Math.min(windowDays ?? 14, 30);
  const dailyMap = new Map<string, DailySeriesPoint>();
  for (let i = seriesDays - 1; i >= 0; i--) {
    const d = new Date(nowMs - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    dailyMap.set(d, {
      date: d,
      views: 0,
      clicks: 0,
      leads: 0,
      signups: 0,
      conversions: 0,
      revenueCents: 0,
    });
  }

  for (const ev of windowEvents) {
    const day = ev.createdAt.slice(0, 10);
    const point = dailyMap.get(day);
    if (!point) continue;
    if (ev.type === "view") point.views += 1;
    if (ev.type === "click") point.clicks += 1;
    if (ev.type === "lead") point.leads += 1;
    if (ev.type === "signup") point.signups += 1;
    if (ev.type === "conversion") {
      point.conversions += 1;
      point.revenueCents += Math.max(0, ev.valueCents || 0);
    }
  }

  const scopedCampaigns = params.campaigns.filter((c) => scopedSlugSet.has(c.appSlug));
  const publishedCampaigns = scopedCampaigns.filter(
    (c) => c.stage === "published" || c.stage === "measured" || c.stage === "scaled",
  ).length;
  const draftCampaigns = scopedCampaigns.filter(
    (c) => c.stage === "research" || c.stage === "draft" || c.stage === "shield_check" || c.stage === "ready",
  ).length;

  const severityOrder: Record<KillAlertSeverity, number> = { kill: 0, warn: 1, info: 2, ok: 3 };
  allAlerts.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  const bySource = Array.from(sourceMap.values()).sort(
    (a, b) => b.conversions - a.conversions || b.leads - a.leads || b.clicks - a.clicks,
  );

  return {
    window,
    windowDays,
    generatedAt: new Date(nowMs).toISOString(),
    totals,
    rates: computeRates(totals, publishedCampaigns),
    publishedCampaigns,
    draftCampaigns,
    activeApps: scopedApps.filter((a) => a.status === "active" || a.status === "pilot").length,
    totalLinks: params.links.filter((l) => scopedSlugSet.has(l.appSlug)).length,
    byApp,
    bySource,
    dailySeries: Array.from(dailyMap.values()),
    alerts: allAlerts,
  };
}
