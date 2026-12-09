-- Additive SEO How-To Guide Engine table inside the isolated Conversion Pipeline & Marketing Hub.
-- Public Authenticity Shield (/check, /audit, /api/v1/check) never reads or writes this table.

CREATE TABLE "PipelineGuide" (
    "id" TEXT NOT NULL,
    "appSlug" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "shortTitle" TEXT NOT NULL,
    "metaTitle" TEXT NOT NULL,
    "metaDescription" TEXT NOT NULL,
    "excerpt" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'how-to',
    "intent" TEXT NOT NULL DEFAULT 'how-to',
    "difficulty" TEXT NOT NULL DEFAULT 'beginner',
    "estimatedMinutes" INTEGER NOT NULL DEFAULT 5,
    "primaryKeyword" TEXT NOT NULL,
    "secondaryKeywords" JSONB,
    "audience" TEXT NOT NULL,
    "publishMode" TEXT NOT NULL DEFAULT 'hosted',
    "status" TEXT NOT NULL DEFAULT 'draft',
    "canonicalUrl" TEXT,
    "sourceRef" TEXT,
    "prerequisitesJson" JSONB,
    "stepsJson" JSONB,
    "faqsJson" JSONB,
    "honestLimitsJson" JSONB,
    "evidenceSourcesJson" JSONB,
    "relatedSlugsJson" JSONB,
    "ctaLabel" TEXT NOT NULL,
    "ctaUrl" TEXT NOT NULL,
    "offerSlug" TEXT,
    "linkSlug" TEXT,
    "utmCampaign" TEXT,
    "shieldVerdict" TEXT NOT NULL DEFAULT 'unchecked',
    "shieldFlagCount" INTEGER NOT NULL DEFAULT 0,
    "shieldSummary" TEXT,
    "shieldSnapshotJson" JSONB,
    "seoScore" INTEGER NOT NULL DEFAULT 0,
    "seoAuditJson" JSONB,
    "verifiedAsOf" TEXT NOT NULL,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PipelineGuide_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PipelineGuide_appSlug_slug_key" ON "PipelineGuide"("appSlug", "slug");
CREATE INDEX "PipelineGuide_appSlug_status_idx" ON "PipelineGuide"("appSlug", "status");
CREATE INDEX "PipelineGuide_publishMode_status_idx" ON "PipelineGuide"("publishMode", "status");
