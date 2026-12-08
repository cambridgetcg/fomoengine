import { NextRequest, NextResponse } from "next/server";
import { requireOperator } from "@/lib/pipeline/http";
import { getPipelineStore } from "@/lib/pipeline/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = requireOperator(req);
  if (!auth.ok) return auth.response;

  const store = getPipelineStore();
  const snapshot = await store.getSnapshot();
  const stamp = new Date().toISOString().slice(0, 10);

  return new NextResponse(
    JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        storage: store.getDiagnostics(),
        snapshot,
      },
      null,
      2,
    ),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="fomoengine-hub-backup-${stamp}.json"`,
        "Cache-Control": "no-store",
      },
    },
  );
}
