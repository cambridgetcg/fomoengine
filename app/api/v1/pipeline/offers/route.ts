import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk } from "@/lib/api/envelope";
import { requireOperator } from "@/lib/pipeline/http";
import { getPipelineStore } from "@/lib/pipeline/store";
import { createOfferSchema } from "@/lib/pipeline/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = requireOperator(req);
  if (!auth.ok) return auth.response;
  const snapshot = await getPipelineStore().getSnapshot();
  return jsonOk({ offers: snapshot.offers });
}

export async function POST(req: NextRequest) {
  const auth = requireOperator(req);
  if (!auth.ok) return auth.response;

  try {
    const parsed = createOfferSchema.parse(await req.json());
    const store = getPipelineStore();
    const app = await store.getApp(parsed.appSlug);
    if (!app) {
      return jsonError("UNKNOWN_APP", `App "${parsed.appSlug}" does not exist.`, 404);
    }
    const offer = await store.createOffer(parsed);
    return jsonOk({ offer }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return jsonError("INVALID_INPUT", err.issues[0]?.message ?? "Invalid offer details.", 400);
    }
    const msg = err instanceof Error ? err.message : "Could not create offer.";
    if (msg.startsWith("CONFLICT:") || msg.includes("Unique constraint")) {
      return jsonError("CONFLICT", msg.replace(/^CONFLICT:/, ""), 409);
    }
    return jsonError("OFFER_CREATE_FAILED", msg, 500);
  }
}
