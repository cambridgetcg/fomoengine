import { NextRequest } from "next/server";
import { jsonOk } from "@/lib/api/envelope";
import { buildPortfolioAnalytics, type AnalyticsWindow } from "@/lib/pipeline/analytics";
import { getForwardingConfigStatus } from "@/lib/pipeline/forward";
import { requireOperator } from "@/lib/pipeline/http";
import { getPipelineStore } from "@/lib/pipeline/store";
import { getProviderWebhookStatus } from "@/lib/pipeline/webhooks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_WINDOWS = new Set<AnalyticsWindow>(["7d", "14d", "30d", "60d", "all"]);

export async function GET(req: NextRequest) {
  const auth = requireOperator(req);
  if (!auth.ok) return auth.response;

  const rawWindow = (req.nextUrl.searchParams.get("window") || "30d") as AnalyticsWindow;
  const window: AnalyticsWindow = ALLOWED_WINDOWS.has(rawWindow) ? rawWindow : "30d";
  const appSlugFilter = req.nextUrl.searchParams.get("app")?.trim() || null;

  const store = getPipelineStore();
  const snapshot = await store.getSnapshot();
  const analytics = buildPortfolioAnalytics({
    apps: snapshot.apps,
    links: snapshot.links,
    campaigns: snapshot.campaigns,
    leads: snapshot.leads,
    events: snapshot.events,
    window,
    appSlugFilter,
  });

  const scopedLeads = appSlugFilter
    ? snapshot.leads.filter((l) => l.appSlug === appSlugFilter)
    : snapshot.leads;
  const scopedEvents = appSlugFilter
    ? snapshot.events.filter((e) => e.appSlug === appSlugFilter)
    : snapshot.events;
  const scopedLinks = appSlugFilter
    ? snapshot.links.filter((l) => l.appSlug === appSlugFilter)
    : snapshot.links;
  const scopedCampaigns = appSlugFilter
    ? snapshot.campaigns.filter((c) => c.appSlug === appSlugFilter)
    : snapshot.campaigns;
  const scopedOffers = appSlugFilter
    ? snapshot.offers.filter((o) => o.appSlug === appSlugFilter)
    : snapshot.offers;
  const scopedGuides = appSlugFilter
    ? snapshot.guides.filter((g) => g.appSlug === appSlugFilter)
    : snapshot.guides;

  const lastEventByApp: Record<string, string | null> = {};
  for (const app of snapshot.apps) {
    const latest = snapshot.events.find((e) => e.appSlug === app.slug);
    lastEventByApp[app.slug] = latest?.createdAt ?? null;
  }

  return jsonOk({
    auth: auth.status,
    storage: store.getDiagnostics(),
    forwarding: getForwardingConfigStatus(),
    webhooks: getProviderWebhookStatus(),
    lastEventByApp,
    analytics,
    apps: snapshot.apps,
    offers: scopedOffers,
    links: scopedLinks,
    campaigns: scopedCampaigns,
    guides: scopedGuides,
    leads: scopedLeads.slice(0, 250),
    totalLeadCount: scopedLeads.length,
    recentEvents: scopedEvents.slice(0, 150),
  });
}
