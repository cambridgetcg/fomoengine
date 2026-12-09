import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk } from "@/lib/api/envelope";
import { requireOperator } from "@/lib/pipeline/http";
import { getPipelineStore } from "@/lib/pipeline/store";
import { auditSeoGuide } from "@/lib/seo/audit";
import { auditGuideDraftSchema } from "@/lib/seo/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = requireOperator(req);
  if (!auth.ok) return auth.response;

  try {
    const raw = await req.json();
    const parsed = auditGuideDraftSchema.parse(raw);
    const appSlug = parsed.appSlug ?? "rewardspro";
    const cluster = await getPipelineStore().listGuides({ appSlug });

    const { seoAudit, shield } = await auditSeoGuide(
      {
        slug: parsed.slug ?? "draft-guide",
        appSlug,
        title: parsed.title ?? "",
        metaTitle: parsed.metaTitle ?? parsed.title ?? "",
        metaDescription: parsed.metaDescription ?? "",
        excerpt: parsed.excerpt ?? "",
        primaryKeyword: parsed.primaryKeyword ?? "",
        secondaryKeywords: parsed.secondaryKeywords ?? [],
        publishMode: parsed.publishMode ?? "hosted",
        canonicalUrl: parsed.canonicalUrl ?? null,
        prerequisites: parsed.prerequisites ?? [],
        steps: parsed.steps ?? [],
        faqs: parsed.faqs ?? [],
        honestLimits: parsed.honestLimits ?? [],
        evidenceSources: parsed.evidenceSources ?? [],
        relatedSlugs: parsed.relatedSlugs ?? [],
        ctaLabel: parsed.ctaLabel ?? "Learn more",
        ctaUrl: parsed.ctaUrl ?? "https://fomoengine.io",
        utmCampaign: parsed.utmCampaign ?? null,
      },
      cluster,
    );

    return jsonOk({ audit: seoAudit, shield });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return jsonError("INVALID_INPUT", err.issues[0]?.message ?? "Invalid guide draft.", 400);
    }
    return jsonError("GUIDE_AUDIT_FAILED", "Could not run SEO + Shield audit.", 500);
  }
}
