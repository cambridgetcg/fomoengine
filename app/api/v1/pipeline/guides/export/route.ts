import { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/api/envelope";
import { requireOperator } from "@/lib/pipeline/http";
import { getPipelineStore } from "@/lib/pipeline/store";
import { exportGuidesBundle } from "@/lib/seo/exporters";
import { GUIDE_EXPORT_FORMATS, type GuideExportFormat } from "@/lib/seo/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = requireOperator(req);
  if (!auth.ok) return auth.response;

  const appSlug = req.nextUrl.searchParams.get("app")?.trim() || "rewardspro";
  const rawFormat = req.nextUrl.searchParams.get("format")?.trim() || "rewardspro-html";
  const slugFilter = req.nextUrl.searchParams.get("slug")?.trim() || null;

  if (!(GUIDE_EXPORT_FORMATS as readonly string[]).includes(rawFormat)) {
    return jsonError(
      "INVALID_FORMAT",
      `Unsupported export format "${rawFormat}". Use one of: ${GUIDE_EXPORT_FORMATS.join(", ")}.`,
      400,
    );
  }

  const format = rawFormat as GuideExportFormat;
  const guides = await getPipelineStore().listGuides({ appSlug });
  const files = exportGuidesBundle({
    appSlug,
    format,
    guides,
    slugFilter,
  });

  return jsonOk({
    appSlug,
    format,
    fileCount: files.length,
    files,
  });
}
