import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk } from "@/lib/api/envelope";
import { requireOperator } from "@/lib/pipeline/http";
import { getPipelineStore } from "@/lib/pipeline/store";
import { auditSeoGuide } from "@/lib/seo/audit";
import { updateGuideSchema } from "@/lib/seo/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ appSlug: string; slug: string }> },
) {
  const auth = requireOperator(req);
  if (!auth.ok) return auth.response;

  const { appSlug, slug } = await context.params;
  const guide = await getPipelineStore().getGuide(appSlug, slug);
  if (!guide) {
    return jsonError("NOT_FOUND", "Guide not found.", 404);
  }
  return jsonOk({ guide });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ appSlug: string; slug: string }> },
) {
  const auth = requireOperator(req);
  if (!auth.ok) return auth.response;
  const { appSlug, slug } = await context.params;

  try {
    const parsed = updateGuideSchema.parse(await req.json());
    const store = getPipelineStore();
    const existing = await store.getGuide(appSlug, slug);
    if (!existing) {
      return jsonError("NOT_FOUND", "Guide not found.", 404);
    }

    const { runAudit, ...rest } = parsed;
    const merged = {
      ...existing,
      ...rest,
    };

    const contentChanged =
      rest.title !== undefined ||
      rest.metaTitle !== undefined ||
      rest.metaDescription !== undefined ||
      rest.excerpt !== undefined ||
      rest.primaryKeyword !== undefined ||
      rest.publishMode !== undefined ||
      rest.canonicalUrl !== undefined ||
      rest.prerequisites !== undefined ||
      rest.steps !== undefined ||
      rest.faqs !== undefined ||
      rest.honestLimits !== undefined ||
      rest.evidenceSources !== undefined ||
      rest.relatedSlugs !== undefined ||
      rest.ctaLabel !== undefined ||
      rest.ctaUrl !== undefined ||
      rest.utmCampaign !== undefined;

    let shieldSnapshot = existing.shieldSnapshot;
    let seoAuditSnapshot = existing.seoAuditSnapshot;

    if (runAudit || contentChanged || (rest.status === "published" && !existing.seoAuditSnapshot)) {
      const cluster = await store.listGuides({ appSlug });
      const result = await auditSeoGuide(merged, cluster);
      shieldSnapshot = result.shield;
      seoAuditSnapshot = result.seoAudit;
    }

    if (rest.status === "published" && seoAuditSnapshot && !seoAuditSnapshot.publishReady) {
      const reasons = seoAuditSnapshot.checks
        .filter((c) => c.severity === "fail")
        .map((c) => `${c.label}: ${c.detail}`)
        .join(" | ");
      return jsonError(
        "GUIDE_AUDIT_BLOCKED",
        `Guide failed publish readiness checks and cannot be published until fixed: ${reasons}`,
        422,
      );
    }

    const updated = await store.updateGuide(appSlug, slug, {
      ...rest,
      ...(shieldSnapshot !== existing.shieldSnapshot ? { shieldSnapshot } : {}),
      ...(seoAuditSnapshot !== existing.seoAuditSnapshot ? { seoAuditSnapshot } : {}),
    });

    return jsonOk({ guide: updated, audit: seoAuditSnapshot, shield: shieldSnapshot });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return jsonError("INVALID_INPUT", err.issues[0]?.message ?? "Invalid guide update.", 400);
    }
    return jsonError("GUIDE_UPDATE_FAILED", "Could not update SEO guide.", 500);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ appSlug: string; slug: string }> },
) {
  const auth = requireOperator(req);
  if (!auth.ok) return auth.response;

  const { appSlug, slug } = await context.params;
  const deleted = await getPipelineStore().deleteGuide(appSlug, slug);
  if (!deleted) {
    return jsonError("NOT_FOUND", "Guide not found.", 404);
  }
  return jsonOk({ deleted: true });
}
