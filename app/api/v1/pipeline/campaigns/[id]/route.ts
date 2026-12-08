import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk } from "@/lib/api/envelope";
import { runCopyGate } from "@/lib/pipeline/copy-gate";
import { requireOperator } from "@/lib/pipeline/http";
import { getPipelineStore } from "@/lib/pipeline/store";
import { updateCampaignSchema } from "@/lib/pipeline/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = requireOperator(req);
  if (!auth.ok) return auth.response;
  const { id } = await context.params;

  try {
    const parsed = updateCampaignSchema.parse(await req.json());
    const store = getPipelineStore();
    const existing = await store.getCampaign(id);
    if (!existing) {
      return jsonError("NOT_FOUND", "Campaign not found.", 404);
    }

    const nextHook = parsed.hook ?? existing.hook;
    const nextBody = parsed.body ?? existing.body;
    const nextCta = parsed.ctaText ?? existing.ctaText;
    const copyChanged =
      parsed.hook !== undefined || parsed.body !== undefined || parsed.ctaText !== undefined;

    let shieldSnapshot = existing.shieldSnapshot;
    if (parsed.runShieldCheck || copyChanged || (parsed.stage === "published" && existing.shieldVerdict === "unchecked")) {
      shieldSnapshot = await runCopyGate({
        hook: nextHook,
        body: nextBody,
        ctaText: nextCta,
      });
    }

    const effectiveVerdict = shieldSnapshot?.verdict ?? existing.shieldVerdict;
    if (parsed.stage === "published" && effectiveVerdict === "blocked") {
      return jsonError(
        "COPY_GATE_BLOCKED",
        "Campaign copy triggered a danger-level Shield flag and cannot be marked published until resolved.",
        422,
      );
    }

    const { runShieldCheck: _ignored, ...rest } = parsed;
    void _ignored;
    const updated = await store.updateCampaign(id, {
      ...rest,
      ...(shieldSnapshot !== existing.shieldSnapshot ? { shieldSnapshot } : {}),
    });

    return jsonOk({ campaign: updated });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return jsonError("INVALID_INPUT", err.issues[0]?.message ?? "Invalid campaign update.", 400);
    }
    return jsonError("CAMPAIGN_UPDATE_FAILED", "Could not update campaign.", 500);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = requireOperator(req);
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  const deleted = await getPipelineStore().deleteCampaign(id);
  if (!deleted) return jsonError("NOT_FOUND", "Campaign not found.", 404);
  return jsonOk({ deleted: true });
}
