import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk } from "@/lib/api/envelope";
import { checkRateLimit, clientIp } from "@/lib/middleware/rate-limit";
import { verifyConversionIngestAuth } from "@/lib/pipeline/auth";
import { corsPreflight, requireOperator, withCors } from "@/lib/pipeline/http";
import { getPipelineStore } from "@/lib/pipeline/store";
import { ingestEventSchema } from "@/lib/pipeline/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return corsPreflight();
}

export async function GET(req: NextRequest) {
  const auth = requireOperator(req);
  if (!auth.ok) return auth.response;

  const appSlug = req.nextUrl.searchParams.get("app")?.trim() || null;
  const limit = Math.min(Math.max(Number(req.nextUrl.searchParams.get("limit")) || 100, 1), 500);
  const snapshot = await getPipelineStore().getSnapshot();
  const events = appSlug
    ? snapshot.events.filter((e) => e.appSlug === appSlug)
    : snapshot.events;
  return jsonOk({ events: events.slice(0, limit) });
}

export async function POST(req: NextRequest) {
  const ip = clientIp(req.headers);
  const rl = checkRateLimit(`pipeline:events:${ip}`, 120, 60_000);
  if (!rl.ok) {
    return withCors(jsonError("RATE_LIMITED", "Too many funnel events from this client.", 429));
  }

  try {
    const parsed = ingestEventSchema.parse(await req.json());

    // Prevent unauthenticated browsers from spoofing monetary conversion revenue.
    if (parsed.type === "conversion" || (parsed.valueCents ?? 0) > 0) {
      const verified = verifyConversionIngestAuth(req);
      if (!verified.ok) {
        return withCors(
          jsonError(
            "CONVERSION_AUTH_REQUIRED",
            "Recording conversion/revenue events requires PIPELINE_INGEST_KEY or operator auth.",
            401,
          ),
        );
      }
    }

    const store = getPipelineStore();
    const app = await store.getApp(parsed.appSlug);
    if (!app) {
      return withCors(jsonError("UNKNOWN_APP", `Unknown app "${parsed.appSlug}".`, 404));
    }

    const event = await store.recordEvent({
      ...parsed,
      currency: parsed.currency || app.currency,
      referrer: parsed.referrer ?? req.headers.get("referer")?.slice(0, 500) ?? null,
    });

    return withCors(jsonOk({ event }, { status: 201 }));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return withCors(jsonError("INVALID_INPUT", err.issues[0]?.message ?? "Invalid event payload.", 400));
    }
    return withCors(jsonError("EVENT_RECORD_FAILED", "Could not record event.", 500));
  }
}
