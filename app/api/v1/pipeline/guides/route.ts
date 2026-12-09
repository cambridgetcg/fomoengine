import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk } from "@/lib/api/envelope";
import { requireOperator } from "@/lib/pipeline/http";
import { getPipelineStore } from "@/lib/pipeline/store";
import { auditSeoGuide } from "@/lib/seo/audit";
import {
  createGuideSchema,
  GUIDE_PUBLISH_MODES,
  GUIDE_STATUSES,
  type GuidePublishMode,
  type GuideStatus,
} from "@/lib/seo/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = requireOperator(req);
  if (!auth.ok) return auth.response;

  const appSlug = req.nextUrl.searchParams.get("app")?.trim() || null;
  const rawStatus = req.nextUrl.searchParams.get("status")?.trim() || null;
  const rawMode = req.nextUrl.searchParams.get("publishMode")?.trim() || null;

  const status =
    rawStatus && (GUIDE_STATUSES as readonly string[]).includes(rawStatus)
      ? (rawStatus as GuideStatus)
      : null;
  const publishMode =
    rawMode && (GUIDE_PUBLISH_MODES as readonly string[]).includes(rawMode)
      ? (rawMode as GuidePublishMode)
      : null;

  const guides = await getPipelineStore().listGuides({
    appSlug,
    status,
    publishMode,
  });

  return jsonOk({ guides });
}

export async function POST(req: NextRequest) {
  const auth = requireOperator(req);
  if (!auth.ok) return auth.response;

  try {
    const raw = await req.json();
    const parsed = createGuideSchema.parse(raw);
    const store = getPipelineStore();
    const app = await store.getApp(parsed.appSlug);
    if (!app) {
      return jsonError("UNKNOWN_APP", `App "${parsed.appSlug}" does not exist.`, 404);
    }

    const cluster = await store.listGuides({ appSlug: parsed.appSlug });
    const { shield, seoAudit } = await auditSeoGuide(
      {
        ...parsed,
        canonicalUrl: parsed.canonicalUrl ?? null,
        utmCampaign: parsed.utmCampaign ?? null,
      },
      cluster,
    );

    if (parsed.status === "published" && !seoAudit.publishReady) {
      const reasons = seoAudit.checks
        .filter((c) => c.severity === "fail")
        .map((c) => `${c.label}: ${c.detail}`)
        .join(" | ");
      return jsonError(
        "GUIDE_AUDIT_BLOCKED",
        `Guide failed publish readiness checks and cannot be published until fixed: ${reasons}`,
        422,
      );
    }

    const guide = await store.createGuide({
      ...parsed,
      shieldSnapshot: shield,
      seoAuditSnapshot: seoAudit,
    });

    return jsonOk({ guide, audit: seoAudit, shield }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return jsonError("INVALID_INPUT", err.issues[0]?.message ?? "Invalid guide input.", 400);
    }
    const msg = err instanceof Error ? err.message : "";
    if (msg.startsWith("CONFLICT:") || msg.includes("Unique constraint")) {
      return jsonError("CONFLICT", msg.replace(/^CONFLICT:/, "") || "Guide slug already exists for this app.", 409);
    }
    return jsonError("GUIDE_CREATE_FAILED", "Could not create SEO guide.", 500);
  }
}
