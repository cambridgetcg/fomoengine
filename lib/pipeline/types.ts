import { z } from "zod";
import type { SeoGuideRecord } from "@/lib/seo/types";

export const APP_STATUSES = ["active", "pilot", "paused", "archived"] as const;
export type AppStatus = (typeof APP_STATUSES)[number];

export const OFFER_STATUSES = ["active", "draft", "paused", "archived"] as const;
export type OfferStatus = (typeof OFFER_STATUSES)[number];

export const CAMPAIGN_STAGES = [
  "research",
  "draft",
  "shield_check",
  "ready",
  "published",
  "measured",
  "killed",
  "scaled",
] as const;
export type CampaignStage = (typeof CAMPAIGN_STAGES)[number];

export const SHIELD_VERDICTS = ["unchecked", "clean", "caution", "blocked"] as const;
export type ShieldVerdict = (typeof SHIELD_VERDICTS)[number];

export const LEAD_STATUSES = ["captured", "nurturing", "qualified", "converted", "unsubscribed"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const FUNNEL_EVENT_TYPES = [
  "view",
  "profile_visit",
  "click",
  "lead",
  "signup",
  "conversion",
] as const;
export type FunnelEventType = (typeof FUNNEL_EVENT_TYPES)[number];

export interface KillRules {
  /** Minimum views in 14d window before evaluating hook failure. */
  hookViewsThreshold: number;
  /** Minimum leads required once hookViewsThreshold is reached. */
  hookMinLeads: number;
  /** Minimum leads in 30d window before evaluating offer failure. */
  offerLeadsThreshold: number;
  /** Minimum conversions required once offerLeadsThreshold is reached. */
  offerMinConversions: number;
}

export const DEFAULT_KILL_RULES: KillRules = {
  hookViewsThreshold: 20_000,
  hookMinLeads: 50,
  offerLeadsThreshold: 200,
  offerMinConversions: 1,
};

export interface PipelineAppRecord {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  category: string;
  status: AppStatus;
  repoPath: string | null;
  primaryUrl: string;
  ownedSurface: string;
  targetAudience: string;
  primaryOffer: string;
  offerPriceLabel: string;
  currency: string;
  leadMagnetTitle: string | null;
  leadMagnetUrl: string | null;
  beehiivTag: string | null;
  killRules: KillRules;
  createdAt: string;
  updatedAt: string;
}

export interface PipelineOfferRecord {
  id: string;
  slug: string;
  appSlug: string;
  title: string;
  headline: string;
  subheadline: string;
  priceLabel: string;
  priceCents: number;
  currency: string;
  ctaLabel: string;
  ctaUrl: string;
  leadMagnetTitle: string | null;
  leadMagnetDeliverable: string | null;
  valueProps: string[];
  honestLimits: string[];
  status: OfferStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PipelineLinkRecord {
  id: string;
  slug: string;
  appSlug: string;
  offerSlug: string | null;
  label: string;
  destinationUrl: string;
  channel: string;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  isActive: boolean;
  clickCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CopyGateFlagSummary {
  categoryId: string;
  label: string;
  principle: string;
  severity: "info" | "caution" | "danger";
  evidence: string | null;
  why: string;
  emotion: string;
  truth: string;
  whatToDo: string;
  source: "rules" | "ai" | "rules+ai";
}

export interface CopyGateSnapshot {
  verdict: ShieldVerdict;
  flagCount: number;
  scamWarning: boolean;
  summary: string;
  checkedBy: string;
  checkedAt: string;
  rulesetVersion: string;
  flags: CopyGateFlagSummary[];
}

export interface PipelineCampaignRecord {
  id: string;
  appSlug: string;
  offerSlug: string | null;
  linkSlug: string | null;
  title: string;
  channel: string;
  stage: CampaignStage;
  hook: string;
  body: string;
  ctaText: string;
  shieldVerdict: ShieldVerdict;
  shieldFlagCount: number;
  shieldSummary: string | null;
  shieldSnapshot: CopyGateSnapshot | null;
  publishedUrl: string | null;
  publishedAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PipelineLeadRecord {
  id: string;
  appSlug: string;
  offerSlug: string | null;
  email: string;
  name: string | null;
  source: string;
  medium: string | null;
  campaign: string | null;
  linkSlug: string | null;
  status: LeadStatus;
  forwardedTo: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export interface PipelineEventRecord {
  id: string;
  appSlug: string;
  offerSlug: string | null;
  linkSlug: string | null;
  campaignId: string | null;
  type: FunnelEventType;
  valueCents: number;
  currency: string;
  source: string;
  medium: string | null;
  campaign: string | null;
  referrer: string | null;
  path: string | null;
  externalId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface PipelineSnapshotData {
  version: 1;
  updatedAt: string;
  apps: PipelineAppRecord[];
  offers: PipelineOfferRecord[];
  links: PipelineLinkRecord[];
  campaigns: PipelineCampaignRecord[];
  guides: SeoGuideRecord[];
  leads: PipelineLeadRecord[];
  events: PipelineEventRecord[];
}

export type StorageMode = "prisma" | "file" | "file-fallback";

export interface StorageDiagnostics {
  mode: StorageMode;
  location: string;
  notice: string | null;
}

// ── Validation schemas ─────────────────────────────────────────────────────

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, "Slug must be at least 2 characters.")
  .max(64, "Slug must be 64 characters or fewer.")
  .regex(slugRegex, "Use lowercase letters, numbers, and hyphens only.");

export const safeDestinationUrlSchema = z
  .string()
  .trim()
  .min(1, "URL is required.")
  .max(2048, "URL is too long.")
  .refine((val) => {
    if (val.startsWith("/") && !val.startsWith("//")) return true;
    try {
      const u = new URL(val);
      return u.protocol === "https:" || u.protocol === "http:";
    } catch {
      return false;
    }
  }, "URL must be a relative path (/...) or an http(s) URL.");

export const createAppSchema = z.object({
  slug: slugSchema,
  name: z.string().trim().min(2).max(80),
  tagline: z.string().trim().min(4).max(200),
  category: z.string().trim().min(2).max(40).default("saas"),
  status: z.enum(APP_STATUSES).default("active"),
  repoPath: z.string().trim().max(240).nullable().optional(),
  primaryUrl: safeDestinationUrlSchema,
  ownedSurface: z.string().trim().min(2).max(240),
  targetAudience: z.string().trim().min(2).max(240),
  primaryOffer: z.string().trim().min(2).max(200),
  offerPriceLabel: z.string().trim().min(1).max(60),
  currency: z.string().trim().toUpperCase().min(3).max(6).default("GBP"),
  leadMagnetTitle: z.string().trim().max(160).nullable().optional(),
  leadMagnetUrl: safeDestinationUrlSchema.nullable().optional(),
  beehiivTag: z.string().trim().max(64).nullable().optional(),
  killRules: z
    .object({
      hookViewsThreshold: z.number().int().min(100).max(10_000_000),
      hookMinLeads: z.number().int().min(1).max(1_000_000),
      offerLeadsThreshold: z.number().int().min(5).max(1_000_000),
      offerMinConversions: z.number().int().min(1).max(100_000),
    })
    .optional(),
});

export const updateAppSchema = createAppSchema.partial().omit({ slug: true });

export const createOfferSchema = z.object({
  slug: slugSchema,
  appSlug: slugSchema,
  title: z.string().trim().min(2).max(120),
  headline: z.string().trim().min(4).max(200),
  subheadline: z.string().trim().min(4).max(600),
  priceLabel: z.string().trim().min(1).max(60),
  priceCents: z.number().int().min(0).max(100_000_000).default(0),
  currency: z.string().trim().toUpperCase().min(3).max(6).default("GBP"),
  ctaLabel: z.string().trim().min(2).max(80),
  ctaUrl: safeDestinationUrlSchema,
  leadMagnetTitle: z.string().trim().max(160).nullable().optional(),
  leadMagnetDeliverable: z.string().trim().max(400).nullable().optional(),
  valueProps: z.array(z.string().trim().min(2).max(240)).max(8).default([]),
  honestLimits: z.array(z.string().trim().min(2).max(240)).max(8).default([]),
  status: z.enum(OFFER_STATUSES).default("active"),
});

export const createLinkSchema = z.object({
  slug: slugSchema,
  appSlug: slugSchema,
  offerSlug: slugSchema.nullable().optional(),
  label: z.string().trim().min(2).max(120),
  destinationUrl: safeDestinationUrlSchema,
  channel: z.string().trim().min(2).max(40).default("direct"),
  utmSource: z.string().trim().max(80).nullable().optional(),
  utmMedium: z.string().trim().max(80).nullable().optional(),
  utmCampaign: z.string().trim().max(120).nullable().optional(),
  utmContent: z.string().trim().max(120).nullable().optional(),
  isActive: z.boolean().default(true),
});

export const updateLinkSchema = z.object({
  label: z.string().trim().min(2).max(120).optional(),
  destinationUrl: safeDestinationUrlSchema.optional(),
  channel: z.string().trim().min(2).max(40).optional(),
  utmSource: z.string().trim().max(80).nullable().optional(),
  utmMedium: z.string().trim().max(80).nullable().optional(),
  utmCampaign: z.string().trim().max(120).nullable().optional(),
  utmContent: z.string().trim().max(120).nullable().optional(),
  isActive: z.boolean().optional(),
});

export const createCampaignSchema = z.object({
  appSlug: slugSchema,
  offerSlug: slugSchema.nullable().optional(),
  linkSlug: slugSchema.nullable().optional(),
  title: z.string().trim().min(2).max(140),
  channel: z.string().trim().min(2).max(40),
  stage: z.enum(CAMPAIGN_STAGES).default("draft"),
  hook: z.string().trim().min(2).max(600),
  body: z.string().trim().min(1).max(8000),
  ctaText: z.string().trim().min(1).max(200),
  publishedUrl: safeDestinationUrlSchema.nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export const updateCampaignSchema = createCampaignSchema.partial().extend({
  runShieldCheck: z.boolean().optional(),
});

export const ingestEventSchema = z.object({
  appSlug: slugSchema,
  offerSlug: slugSchema.nullable().optional(),
  linkSlug: slugSchema.nullable().optional(),
  campaignId: z.string().trim().max(80).nullable().optional(),
  type: z.enum(FUNNEL_EVENT_TYPES),
  valueCents: z.number().int().min(0).max(100_000_000).default(0),
  currency: z.string().trim().toUpperCase().min(3).max(6).default("GBP"),
  source: z.string().trim().max(80).default("direct"),
  medium: z.string().trim().max(80).nullable().optional(),
  campaign: z.string().trim().max(120).nullable().optional(),
  referrer: z.string().trim().max(500).nullable().optional(),
  path: z.string().trim().max(500).nullable().optional(),
  externalId: z.string().trim().max(120).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).nullable().optional(),
});

export const captureLeadSchema = z.object({
  appSlug: slugSchema,
  offerSlug: slugSchema.nullable().optional(),
  email: z.string().trim().toLowerCase().email("Please enter a valid email address.").max(254),
  name: z.string().trim().max(120).nullable().optional(),
  source: z.string().trim().max(80).default("direct"),
  medium: z.string().trim().max(80).nullable().optional(),
  campaign: z.string().trim().max(120).nullable().optional(),
  linkSlug: slugSchema.nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).nullable().optional(),
});

export const updateLeadSchema = z.object({
  status: z.enum(LEAD_STATUSES),
});
