-- Conversion Pipeline & Marketing Hub tables (/hub, /go/[slug], /offers/[slug], /api/v1/pipeline/*)
-- Strictly decoupled from the public Authenticity Shield (/check, /audit, /api/v1/check).

-- CreateTable
CREATE TABLE "PipelineApp" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tagline" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'saas',
    "status" TEXT NOT NULL DEFAULT 'active',
    "repoPath" TEXT,
    "primaryUrl" TEXT NOT NULL,
    "ownedSurface" TEXT NOT NULL,
    "targetAudience" TEXT NOT NULL,
    "primaryOffer" TEXT NOT NULL,
    "offerPriceLabel" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'GBP',
    "leadMagnetTitle" TEXT,
    "leadMagnetUrl" TEXT,
    "beehiivTag" TEXT,
    "killRulesJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PipelineApp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PipelineOffer" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "appSlug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "headline" TEXT NOT NULL,
    "subheadline" TEXT NOT NULL,
    "priceLabel" TEXT NOT NULL,
    "priceCents" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'GBP',
    "ctaLabel" TEXT NOT NULL,
    "ctaUrl" TEXT NOT NULL,
    "leadMagnetTitle" TEXT,
    "leadMagnetDeliverable" TEXT,
    "valuePropsJson" JSONB,
    "honestLimitsJson" JSONB,
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PipelineOffer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PipelineLink" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "appSlug" TEXT NOT NULL,
    "offerSlug" TEXT,
    "label" TEXT NOT NULL,
    "destinationUrl" TEXT NOT NULL,
    "channel" TEXT NOT NULL DEFAULT 'direct',
    "utmSource" TEXT,
    "utmMedium" TEXT,
    "utmCampaign" TEXT,
    "utmContent" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "clickCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PipelineLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PipelineCampaign" (
    "id" TEXT NOT NULL,
    "appSlug" TEXT NOT NULL,
    "offerSlug" TEXT,
    "linkSlug" TEXT,
    "title" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "stage" TEXT NOT NULL DEFAULT 'draft',
    "hook" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "ctaText" TEXT NOT NULL,
    "shieldVerdict" TEXT NOT NULL DEFAULT 'unchecked',
    "shieldFlagCount" INTEGER NOT NULL DEFAULT 0,
    "shieldSummary" TEXT,
    "shieldSnapshotJson" JSONB,
    "publishedUrl" TEXT,
    "publishedAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PipelineCampaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PipelineLead" (
    "id" TEXT NOT NULL,
    "appSlug" TEXT NOT NULL,
    "offerSlug" TEXT,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "source" TEXT NOT NULL DEFAULT 'direct',
    "medium" TEXT,
    "campaign" TEXT,
    "linkSlug" TEXT,
    "status" TEXT NOT NULL DEFAULT 'captured',
    "forwardedTo" TEXT,
    "metadataJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PipelineLead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PipelineEvent" (
    "id" TEXT NOT NULL,
    "appSlug" TEXT NOT NULL,
    "offerSlug" TEXT,
    "linkSlug" TEXT,
    "campaignId" TEXT,
    "type" TEXT NOT NULL,
    "valueCents" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'GBP',
    "source" TEXT NOT NULL DEFAULT 'direct',
    "medium" TEXT,
    "campaign" TEXT,
    "referrer" TEXT,
    "path" TEXT,
    "externalId" TEXT,
    "metadataJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PipelineEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PipelineApp_slug_key" ON "PipelineApp"("slug");

-- CreateIndex
CREATE INDEX "PipelineApp_status_idx" ON "PipelineApp"("status");

-- CreateIndex
CREATE UNIQUE INDEX "PipelineOffer_slug_key" ON "PipelineOffer"("slug");

-- CreateIndex
CREATE INDEX "PipelineOffer_appSlug_idx" ON "PipelineOffer"("appSlug");

-- CreateIndex
CREATE INDEX "PipelineOffer_status_idx" ON "PipelineOffer"("status");

-- CreateIndex
CREATE UNIQUE INDEX "PipelineLink_slug_key" ON "PipelineLink"("slug");

-- CreateIndex
CREATE INDEX "PipelineLink_appSlug_idx" ON "PipelineLink"("appSlug");

-- CreateIndex
CREATE INDEX "PipelineLink_isActive_idx" ON "PipelineLink"("isActive");

-- CreateIndex
CREATE INDEX "PipelineCampaign_appSlug_idx" ON "PipelineCampaign"("appSlug");

-- CreateIndex
CREATE INDEX "PipelineCampaign_stage_idx" ON "PipelineCampaign"("stage");

-- CreateIndex
CREATE UNIQUE INDEX "PipelineLead_appSlug_email_key" ON "PipelineLead"("appSlug", "email");

-- CreateIndex
CREATE INDEX "PipelineLead_appSlug_idx" ON "PipelineLead"("appSlug");

-- CreateIndex
CREATE INDEX "PipelineLead_status_idx" ON "PipelineLead"("status");

-- CreateIndex
CREATE INDEX "PipelineLead_createdAt_idx" ON "PipelineLead"("createdAt");

-- CreateIndex
CREATE INDEX "PipelineEvent_appSlug_type_createdAt_idx" ON "PipelineEvent"("appSlug", "type", "createdAt");

-- CreateIndex
CREATE INDEX "PipelineEvent_linkSlug_idx" ON "PipelineEvent"("linkSlug");

-- CreateIndex
CREATE INDEX "PipelineEvent_createdAt_idx" ON "PipelineEvent"("createdAt");
