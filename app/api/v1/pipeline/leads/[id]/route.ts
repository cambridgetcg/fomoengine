import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk } from "@/lib/api/envelope";
import { requireOperator } from "@/lib/pipeline/http";
import { getPipelineStore } from "@/lib/pipeline/store";
import { updateLeadSchema } from "@/lib/pipeline/types";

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
    const parsed = updateLeadSchema.parse(await req.json());
    const lead = await getPipelineStore().updateLeadStatus(id, parsed.status);
    if (!lead) return jsonError("NOT_FOUND", "Lead not found.", 404);
    return jsonOk({ lead });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return jsonError("INVALID_INPUT", err.issues[0]?.message ?? "Invalid status.", 400);
    }
    return jsonError("LEAD_UPDATE_FAILED", "Could not update lead status.", 500);
  }
}
