import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk } from "@/lib/api/envelope";
import { requireOperator } from "@/lib/pipeline/http";
import { getPipelineStore } from "@/lib/pipeline/store";
import { updateLinkSchema } from "@/lib/pipeline/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const auth = requireOperator(req);
  if (!auth.ok) return auth.response;
  const { slug } = await context.params;

  try {
    const parsed = updateLinkSchema.parse(await req.json());
    const link = await getPipelineStore().updateLink(slug, parsed);
    if (!link) return jsonError("NOT_FOUND", `Short link "/go/${slug}" not found.`, 404);
    return jsonOk({ link });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return jsonError("INVALID_INPUT", err.issues[0]?.message ?? "Invalid link update.", 400);
    }
    return jsonError("LINK_UPDATE_FAILED", "Could not update short link.", 500);
  }
}
