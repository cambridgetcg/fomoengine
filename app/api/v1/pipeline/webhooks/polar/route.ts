import { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/api/envelope";
import { persistProviderConversion } from "@/lib/pipeline/webhook-ingest";
import { parsePolarWebhook } from "@/lib/pipeline/webhooks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const secret = process.env.POLAR_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return jsonError(
      "POLAR_WEBHOOK_NOT_CONFIGURED",
      "Polar webhook secret is not configured (set POLAR_WEBHOOK_SECRET).",
      501,
    );
  }

  const rawBody = await req.text();
  const parsed = parsePolarWebhook(rawBody, req.headers, secret);

  switch (parsed.kind) {
    case "invalid-signature":
      return jsonError("INVALID_SIGNATURE", parsed.reason, 400);
    case "invalid-payload":
      return jsonError("INVALID_PAYLOAD", parsed.reason, 400);
    case "ignored":
      return jsonOk({ ignored: true, eventType: parsed.eventType, reason: parsed.reason });
    case "conversion":
      return persistProviderConversion(parsed.data);
  }
}
