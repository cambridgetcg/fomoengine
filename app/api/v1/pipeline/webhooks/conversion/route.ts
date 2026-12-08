/**
 * POST /api/v1/pipeline/webhooks/conversion
 *
 * Server-to-server conversion & revenue recorder for Stripe, Polar, Paddle,
 * Shopify, or manual operator reconciliation across any registered app.
 *
 * Protected by PIPELINE_INGEST_KEY (or HUB_OPERATOR_KEY in operator sessions).
 */
import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk } from "@/lib/api/envelope";
import { verifyConversionIngestAuth } from "@/lib/pipeline/auth";
import { getPipelineStore } from "@/lib/pipeline/store";
import { slugSchema } from "@/lib/pipeline/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const conversionWebhookSchema = z.object({
  appSlug: slugSchema,
  offerSlug: slugSchema.nullable().optional(),
  email: z.string().trim().toLowerCase().email().nullable().optional(),
  valueCents: z.number().int().min(0).max(100_000_000),
  currency: z.string().trim().toUpperCase().min(3).max(6).default("GBP"),
  provider: z.string().trim().max(40).default("manual"),
  source: z.string().trim().max(80).default("direct"),
  medium: z.string().trim().max(80).nullable().optional(),
  campaign: z.string().trim().max(120).nullable().optional(),
  externalId: z.string().trim().max(120).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).nullable().optional(),
});

export async function POST(req: NextRequest) {
  const auth = verifyConversionIngestAuth(req);
  if (!auth.ok) {
    return jsonError("UNAUTHORIZED", auth.reason, 401);
  }

  try {
    const parsed = conversionWebhookSchema.parse(await req.json());
    const store = getPipelineStore();
    const app = await store.getApp(parsed.appSlug);
    if (!app) {
      return jsonError("UNKNOWN_APP", `Unknown app "${parsed.appSlug}".`, 404);
    }

    const snapshot = await store.getSnapshot();
    // Idempotency guard when externalId is supplied (e.g. Stripe/Polar event ID).
    if (parsed.externalId) {
      const duplicate = snapshot.events.find(
        (e) => e.type === "conversion" && e.appSlug === parsed.appSlug && e.externalId === parsed.externalId,
      );
      if (duplicate) {
        return jsonOk({ event: duplicate, duplicate: true });
      }
    }

    let matchedLeadId: string | null = null;
    if (parsed.email) {
      const existingLead = snapshot.leads.find(
        (l) => l.appSlug === parsed.appSlug && l.email === parsed.email,
      );
      if (existingLead) {
        matchedLeadId = existingLead.id;
        await store.updateLeadStatus(existingLead.id, "converted");
      }
    }

    const event = await store.recordEvent({
      appSlug: parsed.appSlug,
      offerSlug: parsed.offerSlug ?? null,
      type: "conversion",
      valueCents: parsed.valueCents,
      currency: parsed.currency || app.currency,
      source: parsed.source,
      medium: parsed.medium ?? parsed.provider,
      campaign: parsed.campaign ?? null,
      externalId: parsed.externalId ?? null,
      metadata: {
        provider: parsed.provider,
        matchedLeadId,
        ...(parsed.metadata ?? {}),
      },
    });

    return jsonOk({ event, matchedLeadId, duplicate: false }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return jsonError("INVALID_INPUT", err.issues[0]?.message ?? "Invalid conversion payload.", 400);
    }
    return jsonError("CONVERSION_RECORD_FAILED", "Could not record conversion.", 500);
  }
}
