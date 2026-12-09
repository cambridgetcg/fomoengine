import { z } from "zod";
import {
  safeDestinationUrlSchema,
  SHIELD_VERDICTS,
  slugSchema,
  type CopyGateSnapshot,
  type ShieldVerdict,
} from "@/lib/pipeline/types";

export const GUIDE_STATUSES = [
  "idea",
  "draft",
  "review",
  "published",
  "archived",
] as const;
export type GuideStatus = (typeof GUIDE_STATUSES)[number];

export const GUIDE_PUBLISH_MODES = [
  "hosted",
  "export-canonical",
  "synced-external",
] as const;
export type GuidePublishMode = (typeof GUIDE_PUBLISH_MODES)[number];

export const GUIDE_CATEGORIES = [
  "how-to",
  "setup",
  "troubleshooting",
  "migration",
  "comparison",
  "compliance",
  "playbook",
] as const;
export type GuideCategory = (typeof GUIDE_CATEGORIES)[number];

export const GUIDE_INTENTS = [
  "how-to",
  "troubleshooting",
  "commercial-comparison",
  "informational",
] as const;
export type GuideIntent = (typeof GUIDE_INTENTS)[number];

export const GUIDE_DIFFICULTIES = [
  "beginner",
  "intermediate",
  "advanced",
] as const;
export type GuideDifficulty = (typeof GUIDE_DIFFICULTIES)[number];

export const GUIDE_EXPORT_FORMATS = [
  "rewardspro-html",
  "markdown",
  "jsonld",
  "sitemap",
  "llms",
  "indexnow",
] as const;
export type GuideExportFormat = (typeof GUIDE_EXPORT_FORMATS)[number];

export interface SeoGuideStep {
  title: string;
  instruction: string;
  adminPath?: string | null;
  tip?: string | null;
  verify?: string | null;
}

export interface SeoGuideFaq {
  question: string;
  answer: string;
}

export type SeoCheckSeverity = "pass" | "warn" | "fail";

export interface SeoAuditCheck {
  id: string;
  group: "seo" | "truth" | "shield" | "links" | "structure";
  label: string;
  severity: SeoCheckSeverity;
  detail: string;
}

export interface SeoAuditSnapshot {
  score: number;
  publishReady: boolean;
  wordCount: number;
  checkedAt: string;
  failCount: number;
  warnCount: number;
  passCount: number;
  checks: SeoAuditCheck[];
}

export interface SeoGuideRecord {
  id: string;
  slug: string;
  appSlug: string;
  title: string;
  shortTitle: string;
  metaTitle: string;
  metaDescription: string;
  excerpt: string;
  category: GuideCategory;
  intent: GuideIntent;
  difficulty: GuideDifficulty;
  estimatedMinutes: number;
  primaryKeyword: string;
  secondaryKeywords: string[];
  audience: string;
  publishMode: GuidePublishMode;
  status: GuideStatus;
  /** Canonical URL when hosted on the product's own domain (e.g. https://rewardspro.io/guides/<slug>/). */
  canonicalUrl: string | null;
  /** Provenance note, e.g. "Cambridge-TCG-monorepo PR #300 (Nuance)" or "apps/rewards code-verified". */
  sourceRef: string | null;
  prerequisites: string[];
  steps: SeoGuideStep[];
  faqs: SeoGuideFaq[];
  honestLimits: string[];
  evidenceSources: string[];
  relatedSlugs: string[];
  ctaLabel: string;
  ctaUrl: string;
  offerSlug: string | null;
  linkSlug: string | null;
  utmCampaign: string | null;
  shieldVerdict: ShieldVerdict;
  shieldFlagCount: number;
  shieldSummary: string | null;
  shieldSnapshot: CopyGateSnapshot | null;
  seoScore: number;
  seoAuditSnapshot: SeoAuditSnapshot | null;
  /** Real verification date (YYYY-MM-DD); never fabricate build-time lastmod. */
  verifiedAsOf: string;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// ── Validation schemas ─────────────────────────────────────────────────────

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const guideStepSchema = z.object({
  title: z.string().trim().min(3).max(160),
  instruction: z.string().trim().min(12).max(3000),
  adminPath: z.string().trim().max(180).nullable().optional(),
  tip: z.string().trim().max(600).nullable().optional(),
  verify: z.string().trim().max(600).nullable().optional(),
});

export const guideFaqSchema = z.object({
  question: z.string().trim().min(8).max(220),
  answer: z.string().trim().min(16).max(2000),
});

export const createGuideSchema = z.object({
  slug: slugSchema,
  appSlug: slugSchema,
  title: z.string().trim().min(10).max(160),
  shortTitle: z.string().trim().min(3).max(70).optional(),
  metaTitle: z.string().trim().min(15).max(120),
  metaDescription: z.string().trim().min(40).max(260),
  excerpt: z.string().trim().min(20).max(600),
  category: z.enum(GUIDE_CATEGORIES).default("how-to"),
  intent: z.enum(GUIDE_INTENTS).default("how-to"),
  difficulty: z.enum(GUIDE_DIFFICULTIES).default("beginner"),
  estimatedMinutes: z.number().int().min(1).max(120).default(5),
  primaryKeyword: z.string().trim().min(3).max(120),
  secondaryKeywords: z.array(z.string().trim().min(2).max(100)).max(12).default([]),
  audience: z.string().trim().min(3).max(180),
  publishMode: z.enum(GUIDE_PUBLISH_MODES).default("hosted"),
  status: z.enum(GUIDE_STATUSES).default("draft"),
  canonicalUrl: safeDestinationUrlSchema.nullable().optional(),
  sourceRef: z.string().trim().max(240).nullable().optional(),
  prerequisites: z.array(z.string().trim().min(4).max(300)).max(10).default([]),
  steps: z.array(guideStepSchema).max(15).default([]),
  faqs: z.array(guideFaqSchema).max(12).default([]),
  honestLimits: z.array(z.string().trim().min(6).max(400)).max(10).default([]),
  evidenceSources: z.array(z.string().trim().min(3).max(240)).max(16).default([]),
  relatedSlugs: z.array(slugSchema).max(8).default([]),
  ctaLabel: z.string().trim().min(2).max(90),
  ctaUrl: safeDestinationUrlSchema,
  offerSlug: slugSchema.nullable().optional(),
  linkSlug: slugSchema.nullable().optional(),
  utmCampaign: z
    .string()
    .trim()
    .regex(/^[a-z0-9_-]{2,80}$/i, "Use letters, numbers, underscores, or hyphens for utmCampaign.")
    .nullable()
    .optional(),
  verifiedAsOf: z
    .string()
    .trim()
    .regex(isoDateRegex, "Use YYYY-MM-DD format for verifiedAsOf.")
    .optional(),
});

export const updateGuideSchema = createGuideSchema
  .partial()
  .omit({ slug: true, appSlug: true })
  .extend({
    runAudit: z.boolean().optional(),
  });

export const auditGuideDraftSchema = createGuideSchema.partial({
  slug: true,
  appSlug: true,
  ctaLabel: true,
  ctaUrl: true,
  audience: true,
  primaryKeyword: true,
  metaTitle: true,
  metaDescription: true,
  excerpt: true,
  title: true,
});

export const shieldVerdictSchema = z.enum(SHIELD_VERDICTS);
