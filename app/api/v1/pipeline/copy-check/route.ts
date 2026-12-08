import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk } from "@/lib/api/envelope";
import { runCopyGate } from "@/lib/pipeline/copy-gate";
import { requireOperator } from "@/lib/pipeline/http";

export const runtime = "nodejs";

const copyCheckSchema = z.object({
  hook: z.string().max(1000).optional(),
  body: z.string().max(12000).optional(),
  ctaText: z.string().max(500).optional(),
  rawText: z.string().max(20000).optional(),
});

export async function POST(req: NextRequest) {
  const auth = requireOperator(req);
  if (!auth.ok) return auth.response;

  try {
    const parsed = copyCheckSchema.parse(await req.json());
    const result = await runCopyGate(parsed);
    return jsonOk(result);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return jsonError("INVALID_INPUT", err.issues[0]?.message ?? "Invalid copy input.", 400);
    }
    return jsonError("COPY_CHECK_FAILED", "Could not run the Shield Copy Gate.", 500);
  }
}
