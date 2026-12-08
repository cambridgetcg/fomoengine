import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk } from "@/lib/api/envelope";
import { requireOperator } from "@/lib/pipeline/http";
import { getPipelineStore } from "@/lib/pipeline/store";
import { updateAppSchema } from "@/lib/pipeline/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const auth = requireOperator(req);
  if (!auth.ok) return auth.response;
  const { slug } = await context.params;
  const app = await getPipelineStore().getApp(slug);
  if (!app) return jsonError("NOT_FOUND", `App "${slug}" not found.`, 404);
  return jsonOk({ app });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const auth = requireOperator(req);
  if (!auth.ok) return auth.response;
  const { slug } = await context.params;

  try {
    const parsed = updateAppSchema.parse(await req.json());
    const updated = await getPipelineStore().updateApp(slug, parsed);
    if (!updated) return jsonError("NOT_FOUND", `App "${slug}" not found.`, 404);
    return jsonOk({ app: updated });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return jsonError("INVALID_INPUT", err.issues[0]?.message ?? "Invalid update payload.", 400);
    }
    return jsonError("APP_UPDATE_FAILED", "Could not update app.", 500);
  }
}
