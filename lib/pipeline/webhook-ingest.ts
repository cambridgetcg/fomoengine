/**
 * Shared ingestion helper for provider webhooks (Stripe / Shopify / Polar).
 * Handles idempotency via externalId and upgrades matching leads to "converted".
 */
import { jsonError, jsonOk } from "@/lib/api/envelope";
import { getPipelineStore } from "./store";
import type { NormalizedProviderConversion } from "./webhooks";

export async function persistProviderConversion(conv: NormalizedProviderConversion) {
  const store = getPipelineStore();
  const app = await store.getApp(conv.appSlug);
  if (!app) {
    return jsonError(
      "UNKNOWN_APP",
      `Conversion targeted unregistered app "${conv.appSlug}". Register it in /hub first.`,
      422,
    );
  }

  const snapshot = await store.getSnapshot();
  const duplicate = snapshot.events.find(
    (e) => e.type === "conversion" && e.appSlug === conv.appSlug && e.externalId === conv.externalId,
  );
  if (duplicate) {
    return jsonOk({ received: conv.eventType, duplicate: true, eventId: duplicate.id });
  }

  let matchedLeadId: string | null = null;
  if (conv.email) {
    const lead = snapshot.leads.find((l) => l.appSlug === conv.appSlug && l.email === conv.email);
    if (lead) {
      matchedLeadId = lead.id;
      await store.updateLeadStatus(lead.id, "converted");
    }
  }

  const event = await store.recordEvent({
    appSlug: conv.appSlug,
    offerSlug: conv.offerSlug,
    type: "conversion",
    valueCents: conv.valueCents,
    currency: conv.currency || app.currency,
    source: conv.source,
    medium: conv.provider,
    campaign: conv.campaign,
    externalId: conv.externalId,
    metadata: {
      provider: conv.provider,
      eventType: conv.eventType,
      matchedLeadId,
      ...conv.metadata,
    },
  });

  return jsonOk(
    {
      received: conv.eventType,
      duplicate: false,
      eventId: event.id,
      appSlug: conv.appSlug,
      valueCents: conv.valueCents,
      currency: event.currency,
      matchedLeadId,
    },
    { status: 201 },
  );
}
