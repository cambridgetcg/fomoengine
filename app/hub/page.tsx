import { cookies } from "next/headers";
import { HubAuthGate } from "@/components/hub/HubAuthGate";
import { HubWorkspace } from "@/components/hub/HubWorkspace";
import type { HubPayload } from "@/components/hub/types";
import { buildPortfolioAnalytics } from "@/lib/pipeline/analytics";
import { evaluateOperatorCookieValue, HUB_SESSION_COOKIE } from "@/lib/pipeline/auth";
import { getForwardingConfigStatus } from "@/lib/pipeline/forward";
import { getPipelineStore } from "@/lib/pipeline/store";
import { getProviderWebhookStatus } from "@/lib/pipeline/webhooks";

export const dynamic = "force-dynamic";

export default async function HubPage() {
  const cookieStore = await cookies();
  const auth = evaluateOperatorCookieValue(cookieStore.get(HUB_SESSION_COOKIE)?.value);

  if (!auth.authenticated) {
    return <HubAuthGate status={auth} />;
  }

  const store = getPipelineStore();
  const snapshot = await store.getSnapshot();
  const analytics = buildPortfolioAnalytics({
    apps: snapshot.apps,
    links: snapshot.links,
    campaigns: snapshot.campaigns,
    leads: snapshot.leads,
    events: snapshot.events,
    window: "30d",
  });

  const lastEventByApp: Record<string, string | null> = {};
  for (const app of snapshot.apps) {
    const latest = snapshot.events.find((e) => e.appSlug === app.slug);
    lastEventByApp[app.slug] = latest?.createdAt ?? null;
  }

  const initialData: HubPayload = {
    auth,
    storage: store.getDiagnostics(),
    forwarding: getForwardingConfigStatus(),
    webhooks: getProviderWebhookStatus(),
    lastEventByApp,
    analytics,
    apps: snapshot.apps,
    offers: snapshot.offers,
    links: snapshot.links,
    campaigns: snapshot.campaigns,
    guides: snapshot.guides,
    leads: snapshot.leads.slice(0, 250),
    totalLeadCount: snapshot.leads.length,
    recentEvents: snapshot.events.slice(0, 150),
  };

  return <HubWorkspace initialData={initialData} />;
}
