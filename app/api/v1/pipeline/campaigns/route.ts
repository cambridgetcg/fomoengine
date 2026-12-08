import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk } from "@/lib/api/envelope";
import { runCopyGate } from "@/lib/pipeline/copy-gate";
import { requireOperator } from "@/lib/pipeline/http";
import { getPipelineStore } from "@/lib/pipeline/store";
import { createCampaignSchema } from "@/lib/pipeline/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = requireOperator(req);
  if (!auth.ok) return auth.response;
  const snapshot = await getPipelineStore().getSnapshot();
  return jsonOk({ campaigns: snapshot.campaigns });
}

export async function POST(req: NextRequest) {
  const auth = requireOperator(req);
  if (!auth.ok) return auth.response;

  try {
    const raw = await req.json();
    const parsed = createCampaignSchema.parse(raw);
    const store = getPipelineStore();
    const app = await store.getApp(parsed.appSlug);
    if (!app) {
      return jsonError("UNKNOWN_APP", `App "${parsed.appSlug}" does not exist.`, 404);
    }

    // Always run the Authenticity Shield Copy Gate on creation so every draft carries an honest check.
    const shieldSnapshot = await runCopyGate({
      hook: parsed.hook,
      body: parsed.body,
      ctaText: parsed.ctaText,
    });

    if (parsed.stage === "published" && shieldSnapshot.verdict === "blocked") {
      return jsonError(
        "COPY_GATE_BLOCKED",
        "Campaign copy triggered a danger-level Shield flag and cannot be published until rewritten.",
        422,
      );
    }

    const campaign = await store.createCampaign({
      ...parsed,
      shieldSnapshot,
    });
    return jsonOk({ campaign }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return jsonError("INVALID_INPUT", err.issues[0]?.message ?? "Invalid campaign input.", 400);
    }
    return jsonError("CAMPAIGN_CREATE_FAILED", "Could not create campaign.", 500);
  }
}
