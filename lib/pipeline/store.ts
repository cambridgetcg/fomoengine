/**
 * Hybrid persistence adapter for the Conversion Pipeline & Marketing Hub.
 *
 * Resolution rules (explicit & substrate-honest):
 *  1. If DATABASE_URL is configured AND PIPELINE_STORAGE_MODE !== "file",
 *     reads/writes go to PostgreSQL via Prisma (dynamically imported so zero-DB
 *     environments never initialize a pg Pool).
 *  2. If Prisma fails because Pipeline* tables haven't been pushed/migrated yet
 *     (or DB is unreachable in dev), we fall back cleanly to the local JSON file
 *     store AND expose an explicit `file-fallback` diagnostic notice in the Hub UI.
 *  3. Without DATABASE_URL (default local dev), uses FilePipelineStore at
 *     `.data/pipeline-store.json` (atomic temp-file rename, serialized writes)
 *     seeded once from `createInitialPipelineSeed()`.
 */
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Prisma } from "@prisma/client";
import { createInitialSeoGuidesSeed } from "@/lib/seo/seed-guides";
import type {
  GuideCategory,
  GuideDifficulty,
  GuideIntent,
  GuidePublishMode,
  GuideStatus,
  SeoAuditSnapshot,
  SeoGuideFaq,
  SeoGuideRecord,
  SeoGuideStep,
} from "@/lib/seo/types";
import { createInitialPipelineSeed } from "./seed";
import {
  DEFAULT_KILL_RULES,
  type AppStatus,
  type CampaignStage,
  type CopyGateSnapshot,
  type FunnelEventType,
  type KillRules,
  type LeadStatus,
  type OfferStatus,
  type PipelineAppRecord,
  type PipelineCampaignRecord,
  type PipelineEventRecord,
  type PipelineLeadRecord,
  type PipelineLinkRecord,
  type PipelineOfferRecord,
  type PipelineSnapshotData,
  type ShieldVerdict,
  type StorageDiagnostics,
} from "./types";

const MAX_STORED_EVENTS = 25_000;

export interface CreateAppInput {
  slug: string;
  name: string;
  tagline: string;
  category?: string;
  status?: AppStatus;
  repoPath?: string | null;
  primaryUrl: string;
  ownedSurface: string;
  targetAudience: string;
  primaryOffer: string;
  offerPriceLabel: string;
  currency?: string;
  leadMagnetTitle?: string | null;
  leadMagnetUrl?: string | null;
  beehiivTag?: string | null;
  killRules?: KillRules;
}

export type UpdateAppInput = Partial<Omit<CreateAppInput, "slug">>;

export interface CreateOfferInput {
  slug: string;
  appSlug: string;
  title: string;
  headline: string;
  subheadline: string;
  priceLabel: string;
  priceCents?: number;
  currency?: string;
  ctaLabel: string;
  ctaUrl: string;
  leadMagnetTitle?: string | null;
  leadMagnetDeliverable?: string | null;
  valueProps?: string[];
  honestLimits?: string[];
  status?: OfferStatus;
}

export interface CreateLinkInput {
  slug: string;
  appSlug: string;
  offerSlug?: string | null;
  label: string;
  destinationUrl: string;
  channel?: string;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  utmContent?: string | null;
  isActive?: boolean;
}

export type UpdateLinkInput = Partial<Omit<CreateLinkInput, "slug" | "appSlug">>;

export interface CreateCampaignInput {
  appSlug: string;
  offerSlug?: string | null;
  linkSlug?: string | null;
  title: string;
  channel: string;
  stage?: CampaignStage;
  hook: string;
  body: string;
  ctaText: string;
  publishedUrl?: string | null;
  notes?: string | null;
  shieldSnapshot?: CopyGateSnapshot | null;
}

export interface UpdateCampaignInput {
  appSlug?: string;
  offerSlug?: string | null;
  linkSlug?: string | null;
  title?: string;
  channel?: string;
  stage?: CampaignStage;
  hook?: string;
  body?: string;
  ctaText?: string;
  publishedUrl?: string | null;
  publishedAt?: string | null;
  notes?: string | null;
  shieldSnapshot?: CopyGateSnapshot | null;
}

export interface CaptureLeadInput {
  appSlug: string;
  offerSlug?: string | null;
  email: string;
  name?: string | null;
  source?: string;
  medium?: string | null;
  campaign?: string | null;
  linkSlug?: string | null;
  forwardedTo?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface RecordEventInput {
  appSlug: string;
  offerSlug?: string | null;
  linkSlug?: string | null;
  campaignId?: string | null;
  type: FunnelEventType;
  valueCents?: number;
  currency?: string;
  source?: string;
  medium?: string | null;
  campaign?: string | null;
  referrer?: string | null;
  path?: string | null;
  externalId?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface CreateGuideInput {
  slug: string;
  appSlug: string;
  title: string;
  shortTitle?: string;
  metaTitle: string;
  metaDescription: string;
  excerpt: string;
  category?: GuideCategory;
  intent?: GuideIntent;
  difficulty?: GuideDifficulty;
  estimatedMinutes?: number;
  primaryKeyword: string;
  secondaryKeywords?: string[];
  audience: string;
  publishMode?: GuidePublishMode;
  status?: GuideStatus;
  canonicalUrl?: string | null;
  sourceRef?: string | null;
  prerequisites?: string[];
  steps?: SeoGuideStep[];
  faqs?: SeoGuideFaq[];
  honestLimits?: string[];
  evidenceSources?: string[];
  relatedSlugs?: string[];
  ctaLabel: string;
  ctaUrl: string;
  offerSlug?: string | null;
  linkSlug?: string | null;
  utmCampaign?: string | null;
  verifiedAsOf?: string;
  shieldSnapshot?: CopyGateSnapshot | null;
  seoAuditSnapshot?: SeoAuditSnapshot | null;
}

export type UpdateGuideInput = Partial<Omit<CreateGuideInput, "slug" | "appSlug">> & {
  publishedAt?: string | null;
};

export interface PipelineStore {
  getDiagnostics(): StorageDiagnostics;
  getSnapshot(): Promise<PipelineSnapshotData>;
  getApp(slug: string): Promise<PipelineAppRecord | null>;
  createApp(input: CreateAppInput): Promise<PipelineAppRecord>;
  updateApp(slug: string, input: UpdateAppInput): Promise<PipelineAppRecord | null>;
  getOffer(slug: string): Promise<PipelineOfferRecord | null>;
  createOffer(input: CreateOfferInput): Promise<PipelineOfferRecord>;
  getLink(slug: string): Promise<PipelineLinkRecord | null>;
  createLink(input: CreateLinkInput): Promise<PipelineLinkRecord>;
  updateLink(slug: string, input: UpdateLinkInput): Promise<PipelineLinkRecord | null>;
  recordLinkClick(slug: string, meta: { source?: string; medium?: string | null; campaign?: string | null; referrer?: string | null }): Promise<PipelineLinkRecord | null>;
  getCampaign(id: string): Promise<PipelineCampaignRecord | null>;
  createCampaign(input: CreateCampaignInput): Promise<PipelineCampaignRecord>;
  updateCampaign(id: string, input: UpdateCampaignInput): Promise<PipelineCampaignRecord | null>;
  deleteCampaign(id: string): Promise<boolean>;
  listGuides(filter?: { appSlug?: string | null; status?: GuideStatus | null; publishMode?: GuidePublishMode | null }): Promise<SeoGuideRecord[]>;
  getGuide(appSlug: string, slug: string): Promise<SeoGuideRecord | null>;
  createGuide(input: CreateGuideInput): Promise<SeoGuideRecord>;
  updateGuide(appSlug: string, slug: string, input: UpdateGuideInput): Promise<SeoGuideRecord | null>;
  deleteGuide(appSlug: string, slug: string): Promise<boolean>;
  captureLead(input: CaptureLeadInput): Promise<{ lead: PipelineLeadRecord; created: boolean }>;
  updateLeadStatus(id: string, status: LeadStatus): Promise<PipelineLeadRecord | null>;
  updateLeadForwarding(id: string, forwardedTo: string): Promise<void>;
  recordEvent(input: RecordEventInput): Promise<PipelineEventRecord>;
}

function makeId(prefix: string): string {
  return `${prefix}_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

function normalizeKillRules(raw: unknown): KillRules {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_KILL_RULES };
  const obj = raw as Partial<KillRules>;
  return {
    hookViewsThreshold: Number(obj.hookViewsThreshold) || DEFAULT_KILL_RULES.hookViewsThreshold,
    hookMinLeads: Number(obj.hookMinLeads) || DEFAULT_KILL_RULES.hookMinLeads,
    offerLeadsThreshold: Number(obj.offerLeadsThreshold) || DEFAULT_KILL_RULES.offerLeadsThreshold,
    offerMinConversions: Number(obj.offerMinConversions) || DEFAULT_KILL_RULES.offerMinConversions,
  };
}

function asStringArray(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === "string") : [];
}

function asRecord(raw: unknown): Record<string, unknown> | null {
  return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;
}

function asGuideSteps(raw: unknown): SeoGuideStep[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((v): v is Record<string, unknown> => Boolean(v && typeof v === "object"))
    .map((v) => ({
      title: typeof v.title === "string" ? v.title : "",
      instruction: typeof v.instruction === "string" ? v.instruction : "",
      adminPath: typeof v.adminPath === "string" ? v.adminPath : null,
      tip: typeof v.tip === "string" ? v.tip : null,
      verify: typeof v.verify === "string" ? v.verify : null,
    }))
    .filter((s) => s.title.length > 0 && s.instruction.length > 0);
}

function asGuideFaqs(raw: unknown): SeoGuideFaq[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((v): v is Record<string, unknown> => Boolean(v && typeof v === "object"))
    .map((v) => ({
      question: typeof v.question === "string" ? v.question : "",
      answer: typeof v.answer === "string" ? v.answer : "",
    }))
    .filter((f) => f.question.length > 0 && f.answer.length > 0);
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function asJsonValue(raw: unknown): Prisma.InputJsonValue | undefined {
  if (raw === null || raw === undefined) return undefined;
  return raw as Prisma.InputJsonValue;
}

export class FilePipelineStore implements PipelineStore {
  private readonly filePath: string;
  private readonly notice: string | null;
  private readonly mode: "file" | "file-fallback";
  private writeChain: Promise<unknown> = Promise.resolve();

  constructor(filePath?: string, options?: { mode?: "file" | "file-fallback"; notice?: string | null }) {
    const isVercelServerless = process.env.VERCEL === "1";
    const defaultPath = isVercelServerless
      ? "/tmp/fomoengine-pipeline-store.json"
      : path.join(process.cwd(), ".data", "pipeline-store.json");
    this.filePath = filePath || process.env.PIPELINE_DATA_FILE || defaultPath;
    this.mode = options?.mode ?? "file";
    this.notice =
      options?.notice ??
      (isVercelServerless && !filePath && !process.env.PIPELINE_DATA_FILE
        ? "Running on ephemeral Vercel /tmp storage (DATABASE_URL not set). Configure DATABASE_URL and run `npx prisma migrate deploy` for durable cross-invocation persistence."
        : null);
  }

  getDiagnostics(): StorageDiagnostics {
    return {
      mode: this.mode,
      location: this.filePath,
      notice: this.notice,
    };
  }

  private async readOrSeed(): Promise<PipelineSnapshotData> {
    try {
      const raw = await readFile(this.filePath, "utf8");
      const parsed = JSON.parse(raw) as PipelineSnapshotData;
      if (parsed && parsed.version === 1 && Array.isArray(parsed.apps)) {
        if (!Array.isArray(parsed.guides)) {
          parsed.guides = createInitialSeoGuidesSeed();
        }
        return parsed;
      }
    } catch {
      // Missing or unreadable file: seed cleanly below.
    }
    const seeded = createInitialPipelineSeed();
    await this.persist(seeded);
    return seeded;
  }

  private async persist(data: PipelineSnapshotData): Promise<void> {
    data.updatedAt = new Date().toISOString();
    const dir = path.dirname(this.filePath);
    await mkdir(dir, { recursive: true });
    const tmp = `${this.filePath}.${randomUUID().slice(0, 8)}.tmp`;
    await writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
    await rename(tmp, this.filePath);
  }

  private runMutating<T>(fn: (data: PipelineSnapshotData) => Promise<T> | T): Promise<T> {
    const task = this.writeChain.then(async () => {
      const data = await this.readOrSeed();
      const result = await fn(data);
      await this.persist(data);
      return result;
    });
    this.writeChain = task.catch(() => {});
    return task;
  }

  async getSnapshot(): Promise<PipelineSnapshotData> {
    return this.readOrSeed();
  }

  async getApp(slug: string): Promise<PipelineAppRecord | null> {
    const data = await this.readOrSeed();
    return data.apps.find((a) => a.slug === slug) ?? null;
  }

  async createApp(input: CreateAppInput): Promise<PipelineAppRecord> {
    return this.runMutating((data) => {
      if (data.apps.some((a) => a.slug === input.slug)) {
        throw new Error(`CONFLICT:App slug "${input.slug}" already exists.`);
      }
      const now = new Date().toISOString();
      const record: PipelineAppRecord = {
        id: makeId("app"),
        slug: input.slug,
        name: input.name,
        tagline: input.tagline,
        category: input.category ?? "saas",
        status: input.status ?? "active",
        repoPath: input.repoPath ?? null,
        primaryUrl: input.primaryUrl,
        ownedSurface: input.ownedSurface,
        targetAudience: input.targetAudience,
        primaryOffer: input.primaryOffer,
        offerPriceLabel: input.offerPriceLabel,
        currency: input.currency ?? "GBP",
        leadMagnetTitle: input.leadMagnetTitle ?? null,
        leadMagnetUrl: input.leadMagnetUrl ?? null,
        beehiivTag: input.beehiivTag ?? null,
        killRules: input.killRules ?? { ...DEFAULT_KILL_RULES },
        createdAt: now,
        updatedAt: now,
      };
      data.apps.push(record);
      return record;
    });
  }

  async updateApp(slug: string, input: UpdateAppInput): Promise<PipelineAppRecord | null> {
    return this.runMutating((data) => {
      const app = data.apps.find((a) => a.slug === slug);
      if (!app) return null;
      if (input.name !== undefined) app.name = input.name;
      if (input.tagline !== undefined) app.tagline = input.tagline;
      if (input.category !== undefined) app.category = input.category;
      if (input.status !== undefined) app.status = input.status;
      if (input.repoPath !== undefined) app.repoPath = input.repoPath;
      if (input.primaryUrl !== undefined) app.primaryUrl = input.primaryUrl;
      if (input.ownedSurface !== undefined) app.ownedSurface = input.ownedSurface;
      if (input.targetAudience !== undefined) app.targetAudience = input.targetAudience;
      if (input.primaryOffer !== undefined) app.primaryOffer = input.primaryOffer;
      if (input.offerPriceLabel !== undefined) app.offerPriceLabel = input.offerPriceLabel;
      if (input.currency !== undefined) app.currency = input.currency;
      if (input.leadMagnetTitle !== undefined) app.leadMagnetTitle = input.leadMagnetTitle;
      if (input.leadMagnetUrl !== undefined) app.leadMagnetUrl = input.leadMagnetUrl;
      if (input.beehiivTag !== undefined) app.beehiivTag = input.beehiivTag;
      if (input.killRules !== undefined) app.killRules = input.killRules;
      app.updatedAt = new Date().toISOString();
      return app;
    });
  }

  async getOffer(slug: string): Promise<PipelineOfferRecord | null> {
    const data = await this.readOrSeed();
    return data.offers.find((o) => o.slug === slug) ?? null;
  }

  async createOffer(input: CreateOfferInput): Promise<PipelineOfferRecord> {
    return this.runMutating((data) => {
      if (data.offers.some((o) => o.slug === input.slug)) {
        throw new Error(`CONFLICT:Offer slug "${input.slug}" already exists.`);
      }
      const now = new Date().toISOString();
      const record: PipelineOfferRecord = {
        id: makeId("offer"),
        slug: input.slug,
        appSlug: input.appSlug,
        title: input.title,
        headline: input.headline,
        subheadline: input.subheadline,
        priceLabel: input.priceLabel,
        priceCents: input.priceCents ?? 0,
        currency: input.currency ?? "GBP",
        ctaLabel: input.ctaLabel,
        ctaUrl: input.ctaUrl,
        leadMagnetTitle: input.leadMagnetTitle ?? null,
        leadMagnetDeliverable: input.leadMagnetDeliverable ?? null,
        valueProps: input.valueProps ?? [],
        honestLimits: input.honestLimits ?? [],
        status: input.status ?? "active",
        createdAt: now,
        updatedAt: now,
      };
      data.offers.push(record);
      return record;
    });
  }

  async getLink(slug: string): Promise<PipelineLinkRecord | null> {
    const data = await this.readOrSeed();
    return data.links.find((l) => l.slug === slug) ?? null;
  }

  async createLink(input: CreateLinkInput): Promise<PipelineLinkRecord> {
    return this.runMutating((data) => {
      if (data.links.some((l) => l.slug === input.slug)) {
        throw new Error(`CONFLICT:Short link "/go/${input.slug}" already exists.`);
      }
      const now = new Date().toISOString();
      const record: PipelineLinkRecord = {
        id: makeId("link"),
        slug: input.slug,
        appSlug: input.appSlug,
        offerSlug: input.offerSlug ?? null,
        label: input.label,
        destinationUrl: input.destinationUrl,
        channel: input.channel ?? "direct",
        utmSource: input.utmSource ?? null,
        utmMedium: input.utmMedium ?? null,
        utmCampaign: input.utmCampaign ?? null,
        utmContent: input.utmContent ?? null,
        isActive: input.isActive ?? true,
        clickCount: 0,
        createdAt: now,
        updatedAt: now,
      };
      data.links.unshift(record);
      return record;
    });
  }

  async updateLink(slug: string, input: UpdateLinkInput): Promise<PipelineLinkRecord | null> {
    return this.runMutating((data) => {
      const link = data.links.find((l) => l.slug === slug);
      if (!link) return null;
      if (input.label !== undefined) link.label = input.label;
      if (input.destinationUrl !== undefined) link.destinationUrl = input.destinationUrl;
      if (input.channel !== undefined) link.channel = input.channel;
      if (input.utmSource !== undefined) link.utmSource = input.utmSource;
      if (input.utmMedium !== undefined) link.utmMedium = input.utmMedium;
      if (input.utmCampaign !== undefined) link.utmCampaign = input.utmCampaign;
      if (input.utmContent !== undefined) link.utmContent = input.utmContent;
      if (input.isActive !== undefined) link.isActive = input.isActive;
      link.updatedAt = new Date().toISOString();
      return link;
    });
  }

  async recordLinkClick(
    slug: string,
    meta: { source?: string; medium?: string | null; campaign?: string | null; referrer?: string | null },
  ): Promise<PipelineLinkRecord | null> {
    return this.runMutating((data) => {
      const link = data.links.find((l) => l.slug === slug && l.isActive);
      if (!link) return null;
      const now = new Date().toISOString();
      link.clickCount += 1;
      link.updatedAt = now;
      const ev: PipelineEventRecord = {
        id: makeId("evt"),
        appSlug: link.appSlug,
        offerSlug: link.offerSlug,
        linkSlug: link.slug,
        campaignId: null,
        type: "click",
        valueCents: 0,
        currency: "GBP",
        source: meta.source || link.utmSource || link.channel || "direct",
        medium: meta.medium ?? link.utmMedium ?? "shortlink",
        campaign: meta.campaign ?? link.utmCampaign ?? null,
        referrer: meta.referrer ?? null,
        path: `/go/${link.slug}`,
        externalId: null,
        metadata: null,
        createdAt: now,
      };
      data.events.unshift(ev);
      if (data.events.length > MAX_STORED_EVENTS) data.events.length = MAX_STORED_EVENTS;
      return link;
    });
  }

  async getCampaign(id: string): Promise<PipelineCampaignRecord | null> {
    const data = await this.readOrSeed();
    return data.campaigns.find((c) => c.id === id) ?? null;
  }

  async createCampaign(input: CreateCampaignInput): Promise<PipelineCampaignRecord> {
    return this.runMutating((data) => {
      const now = new Date().toISOString();
      const snap = input.shieldSnapshot ?? null;
      const record: PipelineCampaignRecord = {
        id: makeId("camp"),
        appSlug: input.appSlug,
        offerSlug: input.offerSlug ?? null,
        linkSlug: input.linkSlug ?? null,
        title: input.title,
        channel: input.channel,
        stage: input.stage ?? "draft",
        hook: input.hook,
        body: input.body,
        ctaText: input.ctaText,
        shieldVerdict: snap?.verdict ?? "unchecked",
        shieldFlagCount: snap?.flagCount ?? 0,
        shieldSummary: snap?.summary ?? null,
        shieldSnapshot: snap,
        publishedUrl: input.publishedUrl ?? null,
        publishedAt: input.stage === "published" ? now : null,
        notes: input.notes ?? null,
        createdAt: now,
        updatedAt: now,
      };
      data.campaigns.unshift(record);
      return record;
    });
  }

  async updateCampaign(id: string, input: UpdateCampaignInput): Promise<PipelineCampaignRecord | null> {
    return this.runMutating((data) => {
      const camp = data.campaigns.find((c) => c.id === id);
      if (!camp) return null;
      const now = new Date().toISOString();
      if (input.appSlug !== undefined) camp.appSlug = input.appSlug;
      if (input.offerSlug !== undefined) camp.offerSlug = input.offerSlug;
      if (input.linkSlug !== undefined) camp.linkSlug = input.linkSlug;
      if (input.title !== undefined) camp.title = input.title;
      if (input.channel !== undefined) camp.channel = input.channel;
      if (input.hook !== undefined) camp.hook = input.hook;
      if (input.body !== undefined) camp.body = input.body;
      if (input.ctaText !== undefined) camp.ctaText = input.ctaText;
      if (input.publishedUrl !== undefined) camp.publishedUrl = input.publishedUrl;
      if (input.notes !== undefined) camp.notes = input.notes;
      if (input.shieldSnapshot !== undefined) {
        camp.shieldSnapshot = input.shieldSnapshot;
        camp.shieldVerdict = input.shieldSnapshot?.verdict ?? "unchecked";
        camp.shieldFlagCount = input.shieldSnapshot?.flagCount ?? 0;
        camp.shieldSummary = input.shieldSnapshot?.summary ?? null;
      }
      if (input.stage !== undefined) {
        camp.stage = input.stage;
        if (input.stage === "published" && !camp.publishedAt) {
          camp.publishedAt = input.publishedAt ?? now;
        }
      }
      camp.updatedAt = now;
      return camp;
    });
  }

  async deleteCampaign(id: string): Promise<boolean> {
    return this.runMutating((data) => {
      const idx = data.campaigns.findIndex((c) => c.id === id);
      if (idx === -1) return false;
      data.campaigns.splice(idx, 1);
      return true;
    });
  }

  async listGuides(filter?: {
    appSlug?: string | null;
    status?: GuideStatus | null;
    publishMode?: GuidePublishMode | null;
  }): Promise<SeoGuideRecord[]> {
    const data = await this.readOrSeed();
    return data.guides.filter((g) => {
      if (filter?.appSlug && g.appSlug !== filter.appSlug) return false;
      if (filter?.status && g.status !== filter.status) return false;
      if (filter?.publishMode && g.publishMode !== filter.publishMode) return false;
      return true;
    });
  }

  async getGuide(appSlug: string, slug: string): Promise<SeoGuideRecord | null> {
    const data = await this.readOrSeed();
    return data.guides.find((g) => g.appSlug === appSlug && g.slug === slug) ?? null;
  }

  async createGuide(input: CreateGuideInput): Promise<SeoGuideRecord> {
    return this.runMutating((data) => {
      if (data.guides.some((g) => g.appSlug === input.appSlug && g.slug === input.slug)) {
        throw new Error(`CONFLICT:Guide "${input.appSlug}/${input.slug}" already exists.`);
      }
      const now = new Date().toISOString();
      const status = input.status ?? "draft";
      const shield = input.shieldSnapshot ?? null;
      const audit = input.seoAuditSnapshot ?? null;
      const record: SeoGuideRecord = {
        id: makeId("guide"),
        slug: input.slug,
        appSlug: input.appSlug,
        title: input.title,
        shortTitle: input.shortTitle?.trim() || input.title.slice(0, 60),
        metaTitle: input.metaTitle,
        metaDescription: input.metaDescription,
        excerpt: input.excerpt,
        category: input.category ?? "how-to",
        intent: input.intent ?? "how-to",
        difficulty: input.difficulty ?? "beginner",
        estimatedMinutes: input.estimatedMinutes ?? 5,
        primaryKeyword: input.primaryKeyword,
        secondaryKeywords: input.secondaryKeywords ?? [],
        audience: input.audience,
        publishMode: input.publishMode ?? "hosted",
        status,
        canonicalUrl: input.canonicalUrl ?? null,
        sourceRef: input.sourceRef ?? null,
        prerequisites: input.prerequisites ?? [],
        steps: input.steps ?? [],
        faqs: input.faqs ?? [],
        honestLimits: input.honestLimits ?? [],
        evidenceSources: input.evidenceSources ?? [],
        relatedSlugs: input.relatedSlugs ?? [],
        ctaLabel: input.ctaLabel,
        ctaUrl: input.ctaUrl,
        offerSlug: input.offerSlug ?? null,
        linkSlug: input.linkSlug ?? null,
        utmCampaign: input.utmCampaign ?? null,
        shieldVerdict: shield?.verdict ?? "unchecked",
        shieldFlagCount: shield?.flagCount ?? 0,
        shieldSummary: shield?.summary ?? null,
        shieldSnapshot: shield,
        seoScore: audit?.score ?? 0,
        seoAuditSnapshot: audit,
        verifiedAsOf: input.verifiedAsOf ?? todayIsoDate(),
        publishedAt: status === "published" ? now : null,
        createdAt: now,
        updatedAt: now,
      };
      data.guides.unshift(record);
      return record;
    });
  }

  async updateGuide(
    appSlug: string,
    slug: string,
    input: UpdateGuideInput,
  ): Promise<SeoGuideRecord | null> {
    return this.runMutating((data) => {
      const guide = data.guides.find((g) => g.appSlug === appSlug && g.slug === slug);
      if (!guide) return null;
      const now = new Date().toISOString();
      if (input.title !== undefined) guide.title = input.title;
      if (input.shortTitle !== undefined) guide.shortTitle = input.shortTitle;
      if (input.metaTitle !== undefined) guide.metaTitle = input.metaTitle;
      if (input.metaDescription !== undefined) guide.metaDescription = input.metaDescription;
      if (input.excerpt !== undefined) guide.excerpt = input.excerpt;
      if (input.category !== undefined) guide.category = input.category;
      if (input.intent !== undefined) guide.intent = input.intent;
      if (input.difficulty !== undefined) guide.difficulty = input.difficulty;
      if (input.estimatedMinutes !== undefined) guide.estimatedMinutes = input.estimatedMinutes;
      if (input.primaryKeyword !== undefined) guide.primaryKeyword = input.primaryKeyword;
      if (input.secondaryKeywords !== undefined) guide.secondaryKeywords = input.secondaryKeywords;
      if (input.audience !== undefined) guide.audience = input.audience;
      if (input.publishMode !== undefined) guide.publishMode = input.publishMode;
      if (input.canonicalUrl !== undefined) guide.canonicalUrl = input.canonicalUrl;
      if (input.sourceRef !== undefined) guide.sourceRef = input.sourceRef;
      if (input.prerequisites !== undefined) guide.prerequisites = input.prerequisites;
      if (input.steps !== undefined) guide.steps = input.steps;
      if (input.faqs !== undefined) guide.faqs = input.faqs;
      if (input.honestLimits !== undefined) guide.honestLimits = input.honestLimits;
      if (input.evidenceSources !== undefined) guide.evidenceSources = input.evidenceSources;
      if (input.relatedSlugs !== undefined) guide.relatedSlugs = input.relatedSlugs;
      if (input.ctaLabel !== undefined) guide.ctaLabel = input.ctaLabel;
      if (input.ctaUrl !== undefined) guide.ctaUrl = input.ctaUrl;
      if (input.offerSlug !== undefined) guide.offerSlug = input.offerSlug;
      if (input.linkSlug !== undefined) guide.linkSlug = input.linkSlug;
      if (input.utmCampaign !== undefined) guide.utmCampaign = input.utmCampaign;
      if (input.verifiedAsOf !== undefined) guide.verifiedAsOf = input.verifiedAsOf;
      if (input.shieldSnapshot !== undefined) {
        guide.shieldSnapshot = input.shieldSnapshot;
        guide.shieldVerdict = input.shieldSnapshot?.verdict ?? "unchecked";
        guide.shieldFlagCount = input.shieldSnapshot?.flagCount ?? 0;
        guide.shieldSummary = input.shieldSnapshot?.summary ?? null;
      }
      if (input.seoAuditSnapshot !== undefined) {
        guide.seoAuditSnapshot = input.seoAuditSnapshot;
        guide.seoScore = input.seoAuditSnapshot?.score ?? 0;
      }
      if (input.status !== undefined) {
        guide.status = input.status;
        if (input.status === "published" && !guide.publishedAt) {
          guide.publishedAt = input.publishedAt ?? now;
        }
      }
      guide.updatedAt = now;
      return guide;
    });
  }

  async deleteGuide(appSlug: string, slug: string): Promise<boolean> {
    return this.runMutating((data) => {
      const idx = data.guides.findIndex((g) => g.appSlug === appSlug && g.slug === slug);
      if (idx === -1) return false;
      data.guides.splice(idx, 1);
      return true;
    });
  }

  async captureLead(input: CaptureLeadInput): Promise<{ lead: PipelineLeadRecord; created: boolean }> {
    return this.runMutating((data) => {
      const now = new Date().toISOString();
      const email = input.email.trim().toLowerCase();
      const existing = data.leads.find((l) => l.appSlug === input.appSlug && l.email === email);
      if (existing) {
        if (input.name && !existing.name) existing.name = input.name;
        if (input.offerSlug && !existing.offerSlug) existing.offerSlug = input.offerSlug;
        existing.updatedAt = now;
        return { lead: existing, created: false };
      }

      const lead: PipelineLeadRecord = {
        id: makeId("lead"),
        appSlug: input.appSlug,
        offerSlug: input.offerSlug ?? null,
        email,
        name: input.name ?? null,
        source: input.source || "direct",
        medium: input.medium ?? null,
        campaign: input.campaign ?? null,
        linkSlug: input.linkSlug ?? null,
        status: "captured",
        forwardedTo: input.forwardedTo ?? null,
        metadata: input.metadata ?? null,
        createdAt: now,
        updatedAt: now,
      };
      data.leads.unshift(lead);

      // Automatically log the matching funnel "lead" event so funnel counts stay authoritative.
      const ev: PipelineEventRecord = {
        id: makeId("evt"),
        appSlug: lead.appSlug,
        offerSlug: lead.offerSlug,
        linkSlug: lead.linkSlug,
        campaignId: null,
        type: "lead",
        valueCents: 0,
        currency: "GBP",
        source: lead.source,
        medium: lead.medium,
        campaign: lead.campaign,
        referrer: null,
        path: lead.offerSlug ? `/offers/${lead.offerSlug}` : null,
        externalId: lead.id,
        metadata: null,
        createdAt: now,
      };
      data.events.unshift(ev);
      if (data.events.length > MAX_STORED_EVENTS) data.events.length = MAX_STORED_EVENTS;

      return { lead, created: true };
    });
  }

  async updateLeadStatus(id: string, status: LeadStatus): Promise<PipelineLeadRecord | null> {
    return this.runMutating((data) => {
      const lead = data.leads.find((l) => l.id === id);
      if (!lead) return null;
      lead.status = status;
      lead.updatedAt = new Date().toISOString();
      return lead;
    });
  }

  async updateLeadForwarding(id: string, forwardedTo: string): Promise<void> {
    await this.runMutating((data) => {
      const lead = data.leads.find((l) => l.id === id);
      if (lead) {
        lead.forwardedTo = forwardedTo;
        lead.updatedAt = new Date().toISOString();
      }
    });
  }

  async recordEvent(input: RecordEventInput): Promise<PipelineEventRecord> {
    return this.runMutating((data) => {
      const now = new Date().toISOString();
      const ev: PipelineEventRecord = {
        id: makeId("evt"),
        appSlug: input.appSlug,
        offerSlug: input.offerSlug ?? null,
        linkSlug: input.linkSlug ?? null,
        campaignId: input.campaignId ?? null,
        type: input.type,
        valueCents: Math.max(0, input.valueCents ?? 0),
        currency: input.currency ?? "GBP",
        source: input.source || "direct",
        medium: input.medium ?? null,
        campaign: input.campaign ?? null,
        referrer: input.referrer ?? null,
        path: input.path ?? null,
        externalId: input.externalId ?? null,
        metadata: input.metadata ?? null,
        createdAt: now,
      };
      data.events.unshift(ev);
      if (data.events.length > MAX_STORED_EVENTS) data.events.length = MAX_STORED_EVENTS;
      return ev;
    });
  }
}

class PrismaPipelineStore implements PipelineStore {
  private seeded = false;

  getDiagnostics(): StorageDiagnostics {
    return {
      mode: "prisma",
      location: "PostgreSQL (DATABASE_URL)",
      notice: null,
    };
  }

  private async db() {
    const { prisma } = await import("@/lib/prisma");
    return prisma;
  }

  private async ensureSeeded(): Promise<void> {
    if (this.seeded) return;
    const prisma = await this.db();
    const count = await prisma.pipelineApp.count();
    if (count === 0) {
      const seed = createInitialPipelineSeed();
      for (const app of seed.apps) {
        await prisma.pipelineApp.upsert({
          where: { slug: app.slug },
          create: {
            slug: app.slug,
            name: app.name,
            tagline: app.tagline,
            category: app.category,
            status: app.status,
            repoPath: app.repoPath,
            primaryUrl: app.primaryUrl,
            ownedSurface: app.ownedSurface,
            targetAudience: app.targetAudience,
            primaryOffer: app.primaryOffer,
            offerPriceLabel: app.offerPriceLabel,
            currency: app.currency,
            leadMagnetTitle: app.leadMagnetTitle,
            leadMagnetUrl: app.leadMagnetUrl,
            beehiivTag: app.beehiivTag,
            killRulesJson: asJsonValue(app.killRules),
          },
          update: {},
        });
      }
      for (const offer of seed.offers) {
        await prisma.pipelineOffer.upsert({
          where: { slug: offer.slug },
          create: {
            slug: offer.slug,
            appSlug: offer.appSlug,
            title: offer.title,
            headline: offer.headline,
            subheadline: offer.subheadline,
            priceLabel: offer.priceLabel,
            priceCents: offer.priceCents,
            currency: offer.currency,
            ctaLabel: offer.ctaLabel,
            ctaUrl: offer.ctaUrl,
            leadMagnetTitle: offer.leadMagnetTitle,
            leadMagnetDeliverable: offer.leadMagnetDeliverable,
            valuePropsJson: asJsonValue(offer.valueProps),
            honestLimitsJson: asJsonValue(offer.honestLimits),
            status: offer.status,
          },
          update: {},
        });
      }
      for (const link of seed.links) {
        await prisma.pipelineLink.upsert({
          where: { slug: link.slug },
          create: {
            slug: link.slug,
            appSlug: link.appSlug,
            offerSlug: link.offerSlug,
            label: link.label,
            destinationUrl: link.destinationUrl,
            channel: link.channel,
            utmSource: link.utmSource,
            utmMedium: link.utmMedium,
            utmCampaign: link.utmCampaign,
            utmContent: link.utmContent,
            isActive: link.isActive,
          },
          update: {},
        });
      }
      const existingCampaigns = await prisma.pipelineCampaign.count();
      if (existingCampaigns === 0) {
        for (const c of seed.campaigns) {
          await prisma.pipelineCampaign.create({
            data: {
              appSlug: c.appSlug,
              offerSlug: c.offerSlug,
              linkSlug: c.linkSlug,
              title: c.title,
              channel: c.channel,
              stage: c.stage,
              hook: c.hook,
              body: c.body,
              ctaText: c.ctaText,
              shieldVerdict: c.shieldVerdict,
              shieldFlagCount: c.shieldFlagCount,
              shieldSummary: c.shieldSummary,
              notes: c.notes,
            },
          });
        }
      }
    }
    const existingGuides = await prisma.pipelineGuide.count();
    if (existingGuides === 0) {
      for (const g of createInitialSeoGuidesSeed()) {
        await prisma.pipelineGuide.upsert({
          where: { appSlug_slug: { appSlug: g.appSlug, slug: g.slug } },
          create: {
            appSlug: g.appSlug,
            slug: g.slug,
            title: g.title,
            shortTitle: g.shortTitle,
            metaTitle: g.metaTitle,
            metaDescription: g.metaDescription,
            excerpt: g.excerpt,
            category: g.category,
            intent: g.intent,
            difficulty: g.difficulty,
            estimatedMinutes: g.estimatedMinutes,
            primaryKeyword: g.primaryKeyword,
            secondaryKeywords: asJsonValue(g.secondaryKeywords),
            audience: g.audience,
            publishMode: g.publishMode,
            status: g.status,
            canonicalUrl: g.canonicalUrl,
            sourceRef: g.sourceRef,
            prerequisitesJson: asJsonValue(g.prerequisites),
            stepsJson: asJsonValue(g.steps),
            faqsJson: asJsonValue(g.faqs),
            honestLimitsJson: asJsonValue(g.honestLimits),
            evidenceSourcesJson: asJsonValue(g.evidenceSources),
            relatedSlugsJson: asJsonValue(g.relatedSlugs),
            ctaLabel: g.ctaLabel,
            ctaUrl: g.ctaUrl,
            offerSlug: g.offerSlug,
            linkSlug: g.linkSlug,
            utmCampaign: g.utmCampaign,
            shieldVerdict: g.shieldVerdict,
            shieldFlagCount: g.shieldFlagCount,
            shieldSummary: g.shieldSummary,
            shieldSnapshotJson: asJsonValue(g.shieldSnapshot),
            seoScore: g.seoScore,
            seoAuditJson: asJsonValue(g.seoAuditSnapshot),
            verifiedAsOf: g.verifiedAsOf,
            publishedAt: g.publishedAt ? new Date(g.publishedAt) : null,
          },
          update: {},
        });
      }
    }
    this.seeded = true;
  }

  private mapApp(row: {
    id: string;
    slug: string;
    name: string;
    tagline: string;
    category: string;
    status: string;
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
    killRulesJson: unknown;
    createdAt: Date;
    updatedAt: Date;
  }): PipelineAppRecord {
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      tagline: row.tagline,
      category: row.category,
      status: row.status as AppStatus,
      repoPath: row.repoPath,
      primaryUrl: row.primaryUrl,
      ownedSurface: row.ownedSurface,
      targetAudience: row.targetAudience,
      primaryOffer: row.primaryOffer,
      offerPriceLabel: row.offerPriceLabel,
      currency: row.currency,
      leadMagnetTitle: row.leadMagnetTitle,
      leadMagnetUrl: row.leadMagnetUrl,
      beehiivTag: row.beehiivTag,
      killRules: normalizeKillRules(row.killRulesJson),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private mapOffer(row: {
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
    valuePropsJson: unknown;
    honestLimitsJson: unknown;
    status: string;
    createdAt: Date;
    updatedAt: Date;
  }): PipelineOfferRecord {
    return {
      id: row.id,
      slug: row.slug,
      appSlug: row.appSlug,
      title: row.title,
      headline: row.headline,
      subheadline: row.subheadline,
      priceLabel: row.priceLabel,
      priceCents: row.priceCents,
      currency: row.currency,
      ctaLabel: row.ctaLabel,
      ctaUrl: row.ctaUrl,
      leadMagnetTitle: row.leadMagnetTitle,
      leadMagnetDeliverable: row.leadMagnetDeliverable,
      valueProps: asStringArray(row.valuePropsJson),
      honestLimits: asStringArray(row.honestLimitsJson),
      status: row.status as OfferStatus,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private mapLink(row: {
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
    createdAt: Date;
    updatedAt: Date;
  }): PipelineLinkRecord {
    return {
      ...row,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private mapCampaign(row: {
    id: string;
    appSlug: string;
    offerSlug: string | null;
    linkSlug: string | null;
    title: string;
    channel: string;
    stage: string;
    hook: string;
    body: string;
    ctaText: string;
    shieldVerdict: string;
    shieldFlagCount: number;
    shieldSummary: string | null;
    shieldSnapshotJson: unknown;
    publishedUrl: string | null;
    publishedAt: Date | null;
    notes: string | null;
    createdAt: Date;
    updatedAt: Date;
  }): PipelineCampaignRecord {
    return {
      id: row.id,
      appSlug: row.appSlug,
      offerSlug: row.offerSlug,
      linkSlug: row.linkSlug,
      title: row.title,
      channel: row.channel,
      stage: row.stage as CampaignStage,
      hook: row.hook,
      body: row.body,
      ctaText: row.ctaText,
      shieldVerdict: row.shieldVerdict as ShieldVerdict,
      shieldFlagCount: row.shieldFlagCount,
      shieldSummary: row.shieldSummary,
      shieldSnapshot: (row.shieldSnapshotJson as CopyGateSnapshot | null) ?? null,
      publishedUrl: row.publishedUrl,
      publishedAt: row.publishedAt?.toISOString() ?? null,
      notes: row.notes,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private mapLead(row: {
    id: string;
    appSlug: string;
    offerSlug: string | null;
    email: string;
    name: string | null;
    source: string;
    medium: string | null;
    campaign: string | null;
    linkSlug: string | null;
    status: string;
    forwardedTo: string | null;
    metadataJson: unknown;
    createdAt: Date;
    updatedAt: Date;
  }): PipelineLeadRecord {
    return {
      id: row.id,
      appSlug: row.appSlug,
      offerSlug: row.offerSlug,
      email: row.email,
      name: row.name,
      source: row.source,
      medium: row.medium,
      campaign: row.campaign,
      linkSlug: row.linkSlug,
      status: row.status as LeadStatus,
      forwardedTo: row.forwardedTo,
      metadata: asRecord(row.metadataJson),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private mapEvent(row: {
    id: string;
    appSlug: string;
    offerSlug: string | null;
    linkSlug: string | null;
    campaignId: string | null;
    type: string;
    valueCents: number;
    currency: string;
    source: string;
    medium: string | null;
    campaign: string | null;
    referrer: string | null;
    path: string | null;
    externalId: string | null;
    metadataJson: unknown;
    createdAt: Date;
  }): PipelineEventRecord {
    return {
      id: row.id,
      appSlug: row.appSlug,
      offerSlug: row.offerSlug,
      linkSlug: row.linkSlug,
      campaignId: row.campaignId,
      type: row.type as FunnelEventType,
      valueCents: row.valueCents,
      currency: row.currency,
      source: row.source,
      medium: row.medium,
      campaign: row.campaign,
      referrer: row.referrer,
      path: row.path,
      externalId: row.externalId,
      metadata: asRecord(row.metadataJson),
      createdAt: row.createdAt.toISOString(),
    };
  }

  private mapGuide(row: {
    id: string;
    appSlug: string;
    slug: string;
    title: string;
    shortTitle: string;
    metaTitle: string;
    metaDescription: string;
    excerpt: string;
    category: string;
    intent: string;
    difficulty: string;
    estimatedMinutes: number;
    primaryKeyword: string;
    secondaryKeywords: unknown;
    audience: string;
    publishMode: string;
    status: string;
    canonicalUrl: string | null;
    sourceRef: string | null;
    prerequisitesJson: unknown;
    stepsJson: unknown;
    faqsJson: unknown;
    honestLimitsJson: unknown;
    evidenceSourcesJson: unknown;
    relatedSlugsJson: unknown;
    ctaLabel: string;
    ctaUrl: string;
    offerSlug: string | null;
    linkSlug: string | null;
    utmCampaign: string | null;
    shieldVerdict: string;
    shieldFlagCount: number;
    shieldSummary: string | null;
    shieldSnapshotJson: unknown;
    seoScore: number;
    seoAuditJson: unknown;
    verifiedAsOf: string;
    publishedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }): SeoGuideRecord {
    return {
      id: row.id,
      appSlug: row.appSlug,
      slug: row.slug,
      title: row.title,
      shortTitle: row.shortTitle,
      metaTitle: row.metaTitle,
      metaDescription: row.metaDescription,
      excerpt: row.excerpt,
      category: row.category as GuideCategory,
      intent: row.intent as GuideIntent,
      difficulty: row.difficulty as GuideDifficulty,
      estimatedMinutes: row.estimatedMinutes,
      primaryKeyword: row.primaryKeyword,
      secondaryKeywords: asStringArray(row.secondaryKeywords),
      audience: row.audience,
      publishMode: row.publishMode as GuidePublishMode,
      status: row.status as GuideStatus,
      canonicalUrl: row.canonicalUrl,
      sourceRef: row.sourceRef,
      prerequisites: asStringArray(row.prerequisitesJson),
      steps: asGuideSteps(row.stepsJson),
      faqs: asGuideFaqs(row.faqsJson),
      honestLimits: asStringArray(row.honestLimitsJson),
      evidenceSources: asStringArray(row.evidenceSourcesJson),
      relatedSlugs: asStringArray(row.relatedSlugsJson),
      ctaLabel: row.ctaLabel,
      ctaUrl: row.ctaUrl,
      offerSlug: row.offerSlug,
      linkSlug: row.linkSlug,
      utmCampaign: row.utmCampaign,
      shieldVerdict: row.shieldVerdict as ShieldVerdict,
      shieldFlagCount: row.shieldFlagCount,
      shieldSummary: row.shieldSummary,
      shieldSnapshot: (asRecord(row.shieldSnapshotJson) as CopyGateSnapshot | null) ?? null,
      seoScore: row.seoScore,
      seoAuditSnapshot: (asRecord(row.seoAuditJson) as SeoAuditSnapshot | null) ?? null,
      verifiedAsOf: row.verifiedAsOf,
      publishedAt: row.publishedAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async getSnapshot(): Promise<PipelineSnapshotData> {
    await this.ensureSeeded();
    const prisma = await this.db();
    const [apps, offers, links, campaigns, guides, leads, events] = await Promise.all([
      prisma.pipelineApp.findMany({ orderBy: { createdAt: "asc" } }),
      prisma.pipelineOffer.findMany({ orderBy: { createdAt: "asc" } }),
      prisma.pipelineLink.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.pipelineCampaign.findMany({ orderBy: { updatedAt: "desc" } }),
      prisma.pipelineGuide.findMany({ orderBy: { updatedAt: "desc" } }),
      prisma.pipelineLead.findMany({ orderBy: { createdAt: "desc" }, take: 5000 }),
      prisma.pipelineEvent.findMany({ orderBy: { createdAt: "desc" }, take: MAX_STORED_EVENTS }),
    ]);

    return {
      version: 1,
      updatedAt: new Date().toISOString(),
      apps: apps.map((r) => this.mapApp(r)),
      offers: offers.map((r) => this.mapOffer(r)),
      links: links.map((r) => this.mapLink(r)),
      campaigns: campaigns.map((r) => this.mapCampaign(r)),
      guides: guides.map((r) => this.mapGuide(r)),
      leads: leads.map((r) => this.mapLead(r)),
      events: events.map((r) => this.mapEvent(r)),
    };
  }

  async getApp(slug: string): Promise<PipelineAppRecord | null> {
    await this.ensureSeeded();
    const prisma = await this.db();
    const row = await prisma.pipelineApp.findUnique({ where: { slug } });
    return row ? this.mapApp(row) : null;
  }

  async createApp(input: CreateAppInput): Promise<PipelineAppRecord> {
    await this.ensureSeeded();
    const prisma = await this.db();
    const row = await prisma.pipelineApp.create({
      data: {
        slug: input.slug,
        name: input.name,
        tagline: input.tagline,
        category: input.category ?? "saas",
        status: input.status ?? "active",
        repoPath: input.repoPath ?? null,
        primaryUrl: input.primaryUrl,
        ownedSurface: input.ownedSurface,
        targetAudience: input.targetAudience,
        primaryOffer: input.primaryOffer,
        offerPriceLabel: input.offerPriceLabel,
        currency: input.currency ?? "GBP",
        leadMagnetTitle: input.leadMagnetTitle ?? null,
        leadMagnetUrl: input.leadMagnetUrl ?? null,
        beehiivTag: input.beehiivTag ?? null,
        killRulesJson: asJsonValue(input.killRules ?? DEFAULT_KILL_RULES),
      },
    });
    return this.mapApp(row);
  }

  async updateApp(slug: string, input: UpdateAppInput): Promise<PipelineAppRecord | null> {
    await this.ensureSeeded();
    const prisma = await this.db();
    const existing = await prisma.pipelineApp.findUnique({ where: { slug } });
    if (!existing) return null;
    const row = await prisma.pipelineApp.update({
      where: { slug },
      data: {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.tagline !== undefined && { tagline: input.tagline }),
        ...(input.category !== undefined && { category: input.category }),
        ...(input.status !== undefined && { status: input.status }),
        ...(input.repoPath !== undefined && { repoPath: input.repoPath }),
        ...(input.primaryUrl !== undefined && { primaryUrl: input.primaryUrl }),
        ...(input.ownedSurface !== undefined && { ownedSurface: input.ownedSurface }),
        ...(input.targetAudience !== undefined && { targetAudience: input.targetAudience }),
        ...(input.primaryOffer !== undefined && { primaryOffer: input.primaryOffer }),
        ...(input.offerPriceLabel !== undefined && { offerPriceLabel: input.offerPriceLabel }),
        ...(input.currency !== undefined && { currency: input.currency }),
        ...(input.leadMagnetTitle !== undefined && { leadMagnetTitle: input.leadMagnetTitle }),
        ...(input.leadMagnetUrl !== undefined && { leadMagnetUrl: input.leadMagnetUrl }),
        ...(input.beehiivTag !== undefined && { beehiivTag: input.beehiivTag }),
        ...(input.killRules !== undefined && { killRulesJson: asJsonValue(input.killRules) }),
      },
    });
    return this.mapApp(row);
  }

  async getOffer(slug: string): Promise<PipelineOfferRecord | null> {
    await this.ensureSeeded();
    const prisma = await this.db();
    const row = await prisma.pipelineOffer.findUnique({ where: { slug } });
    return row ? this.mapOffer(row) : null;
  }

  async createOffer(input: CreateOfferInput): Promise<PipelineOfferRecord> {
    await this.ensureSeeded();
    const prisma = await this.db();
    const row = await prisma.pipelineOffer.create({
      data: {
        slug: input.slug,
        appSlug: input.appSlug,
        title: input.title,
        headline: input.headline,
        subheadline: input.subheadline,
        priceLabel: input.priceLabel,
        priceCents: input.priceCents ?? 0,
        currency: input.currency ?? "GBP",
        ctaLabel: input.ctaLabel,
        ctaUrl: input.ctaUrl,
        leadMagnetTitle: input.leadMagnetTitle ?? null,
        leadMagnetDeliverable: input.leadMagnetDeliverable ?? null,
        valuePropsJson: asJsonValue(input.valueProps ?? []),
        honestLimitsJson: asJsonValue(input.honestLimits ?? []),
        status: input.status ?? "active",
      },
    });
    return this.mapOffer(row);
  }

  async getLink(slug: string): Promise<PipelineLinkRecord | null> {
    await this.ensureSeeded();
    const prisma = await this.db();
    const row = await prisma.pipelineLink.findUnique({ where: { slug } });
    return row ? this.mapLink(row) : null;
  }

  async createLink(input: CreateLinkInput): Promise<PipelineLinkRecord> {
    await this.ensureSeeded();
    const prisma = await this.db();
    const row = await prisma.pipelineLink.create({
      data: {
        slug: input.slug,
        appSlug: input.appSlug,
        offerSlug: input.offerSlug ?? null,
        label: input.label,
        destinationUrl: input.destinationUrl,
        channel: input.channel ?? "direct",
        utmSource: input.utmSource ?? null,
        utmMedium: input.utmMedium ?? null,
        utmCampaign: input.utmCampaign ?? null,
        utmContent: input.utmContent ?? null,
        isActive: input.isActive ?? true,
      },
    });
    return this.mapLink(row);
  }

  async updateLink(slug: string, input: UpdateLinkInput): Promise<PipelineLinkRecord | null> {
    await this.ensureSeeded();
    const prisma = await this.db();
    const existing = await prisma.pipelineLink.findUnique({ where: { slug } });
    if (!existing) return null;
    const row = await prisma.pipelineLink.update({
      where: { slug },
      data: {
        ...(input.label !== undefined && { label: input.label }),
        ...(input.destinationUrl !== undefined && { destinationUrl: input.destinationUrl }),
        ...(input.channel !== undefined && { channel: input.channel }),
        ...(input.utmSource !== undefined && { utmSource: input.utmSource }),
        ...(input.utmMedium !== undefined && { utmMedium: input.utmMedium }),
        ...(input.utmCampaign !== undefined && { utmCampaign: input.utmCampaign }),
        ...(input.utmContent !== undefined && { utmContent: input.utmContent }),
        ...(input.isActive !== undefined && { isActive: input.isActive }),
      },
    });
    return this.mapLink(row);
  }

  async recordLinkClick(
    slug: string,
    meta: { source?: string; medium?: string | null; campaign?: string | null; referrer?: string | null },
  ): Promise<PipelineLinkRecord | null> {
    await this.ensureSeeded();
    const prisma = await this.db();
    const existing = await prisma.pipelineLink.findUnique({ where: { slug } });
    if (!existing || !existing.isActive) return null;

    const [updated] = await prisma.$transaction([
      prisma.pipelineLink.update({
        where: { slug },
        data: { clickCount: { increment: 1 } },
      }),
      prisma.pipelineEvent.create({
        data: {
          appSlug: existing.appSlug,
          offerSlug: existing.offerSlug,
          linkSlug: existing.slug,
          type: "click",
          valueCents: 0,
          currency: "GBP",
          source: meta.source || existing.utmSource || existing.channel || "direct",
          medium: meta.medium ?? existing.utmMedium ?? "shortlink",
          campaign: meta.campaign ?? existing.utmCampaign ?? null,
          referrer: meta.referrer ?? null,
          path: `/go/${existing.slug}`,
        },
      }),
    ]);
    return this.mapLink(updated);
  }

  async getCampaign(id: string): Promise<PipelineCampaignRecord | null> {
    await this.ensureSeeded();
    const prisma = await this.db();
    const row = await prisma.pipelineCampaign.findUnique({ where: { id } });
    return row ? this.mapCampaign(row) : null;
  }

  async createCampaign(input: CreateCampaignInput): Promise<PipelineCampaignRecord> {
    await this.ensureSeeded();
    const prisma = await this.db();
    const snap = input.shieldSnapshot ?? null;
    const row = await prisma.pipelineCampaign.create({
      data: {
        appSlug: input.appSlug,
        offerSlug: input.offerSlug ?? null,
        linkSlug: input.linkSlug ?? null,
        title: input.title,
        channel: input.channel,
        stage: input.stage ?? "draft",
        hook: input.hook,
        body: input.body,
        ctaText: input.ctaText,
        shieldVerdict: snap?.verdict ?? "unchecked",
        shieldFlagCount: snap?.flagCount ?? 0,
        shieldSummary: snap?.summary ?? null,
        shieldSnapshotJson: asJsonValue(snap),
        publishedUrl: input.publishedUrl ?? null,
        publishedAt: input.stage === "published" ? new Date() : null,
        notes: input.notes ?? null,
      },
    });
    return this.mapCampaign(row);
  }

  async updateCampaign(id: string, input: UpdateCampaignInput): Promise<PipelineCampaignRecord | null> {
    await this.ensureSeeded();
    const prisma = await this.db();
    const existing = await prisma.pipelineCampaign.findUnique({ where: { id } });
    if (!existing) return null;
    const snap = input.shieldSnapshot;
    const row = await prisma.pipelineCampaign.update({
      where: { id },
      data: {
        ...(input.appSlug !== undefined && { appSlug: input.appSlug }),
        ...(input.offerSlug !== undefined && { offerSlug: input.offerSlug }),
        ...(input.linkSlug !== undefined && { linkSlug: input.linkSlug }),
        ...(input.title !== undefined && { title: input.title }),
        ...(input.channel !== undefined && { channel: input.channel }),
        ...(input.stage !== undefined && { stage: input.stage }),
        ...(input.hook !== undefined && { hook: input.hook }),
        ...(input.body !== undefined && { body: input.body }),
        ...(input.ctaText !== undefined && { ctaText: input.ctaText }),
        ...(input.publishedUrl !== undefined && { publishedUrl: input.publishedUrl }),
        ...(input.notes !== undefined && { notes: input.notes }),
        ...(input.stage === "published" && !existing.publishedAt && { publishedAt: new Date() }),
        ...(snap !== undefined && {
          shieldVerdict: snap?.verdict ?? "unchecked",
          shieldFlagCount: snap?.flagCount ?? 0,
          shieldSummary: snap?.summary ?? null,
          shieldSnapshotJson: asJsonValue(snap),
        }),
      },
    });
    return this.mapCampaign(row);
  }

  async deleteCampaign(id: string): Promise<boolean> {
    await this.ensureSeeded();
    const prisma = await this.db();
    try {
      await prisma.pipelineCampaign.delete({ where: { id } });
      return true;
    } catch {
      return false;
    }
  }

  async listGuides(filter?: {
    appSlug?: string | null;
    status?: GuideStatus | null;
    publishMode?: GuidePublishMode | null;
  }): Promise<SeoGuideRecord[]> {
    await this.ensureSeeded();
    const prisma = await this.db();
    const rows = await prisma.pipelineGuide.findMany({
      where: {
        ...(filter?.appSlug && { appSlug: filter.appSlug }),
        ...(filter?.status && { status: filter.status }),
        ...(filter?.publishMode && { publishMode: filter.publishMode }),
      },
      orderBy: { updatedAt: "desc" },
    });
    return rows.map((r) => this.mapGuide(r));
  }

  async getGuide(appSlug: string, slug: string): Promise<SeoGuideRecord | null> {
    await this.ensureSeeded();
    const prisma = await this.db();
    const row = await prisma.pipelineGuide.findUnique({
      where: { appSlug_slug: { appSlug, slug } },
    });
    return row ? this.mapGuide(row) : null;
  }

  async createGuide(input: CreateGuideInput): Promise<SeoGuideRecord> {
    await this.ensureSeeded();
    const prisma = await this.db();
    const status = input.status ?? "draft";
    const shield = input.shieldSnapshot ?? null;
    const audit = input.seoAuditSnapshot ?? null;
    const row = await prisma.pipelineGuide.create({
      data: {
        appSlug: input.appSlug,
        slug: input.slug,
        title: input.title,
        shortTitle: input.shortTitle?.trim() || input.title.slice(0, 60),
        metaTitle: input.metaTitle,
        metaDescription: input.metaDescription,
        excerpt: input.excerpt,
        category: input.category ?? "how-to",
        intent: input.intent ?? "how-to",
        difficulty: input.difficulty ?? "beginner",
        estimatedMinutes: input.estimatedMinutes ?? 5,
        primaryKeyword: input.primaryKeyword,
        secondaryKeywords: asJsonValue(input.secondaryKeywords ?? []),
        audience: input.audience,
        publishMode: input.publishMode ?? "hosted",
        status,
        canonicalUrl: input.canonicalUrl ?? null,
        sourceRef: input.sourceRef ?? null,
        prerequisitesJson: asJsonValue(input.prerequisites ?? []),
        stepsJson: asJsonValue(input.steps ?? []),
        faqsJson: asJsonValue(input.faqs ?? []),
        honestLimitsJson: asJsonValue(input.honestLimits ?? []),
        evidenceSourcesJson: asJsonValue(input.evidenceSources ?? []),
        relatedSlugsJson: asJsonValue(input.relatedSlugs ?? []),
        ctaLabel: input.ctaLabel,
        ctaUrl: input.ctaUrl,
        offerSlug: input.offerSlug ?? null,
        linkSlug: input.linkSlug ?? null,
        utmCampaign: input.utmCampaign ?? null,
        shieldVerdict: shield?.verdict ?? "unchecked",
        shieldFlagCount: shield?.flagCount ?? 0,
        shieldSummary: shield?.summary ?? null,
        shieldSnapshotJson: asJsonValue(shield),
        seoScore: audit?.score ?? 0,
        seoAuditJson: asJsonValue(audit),
        verifiedAsOf: input.verifiedAsOf ?? todayIsoDate(),
        publishedAt: status === "published" ? new Date() : null,
      },
    });
    return this.mapGuide(row);
  }

  async updateGuide(
    appSlug: string,
    slug: string,
    input: UpdateGuideInput,
  ): Promise<SeoGuideRecord | null> {
    await this.ensureSeeded();
    const prisma = await this.db();
    const existing = await prisma.pipelineGuide.findUnique({
      where: { appSlug_slug: { appSlug, slug } },
    });
    if (!existing) return null;
    const shield = input.shieldSnapshot;
    const audit = input.seoAuditSnapshot;
    const row = await prisma.pipelineGuide.update({
      where: { appSlug_slug: { appSlug, slug } },
      data: {
        ...(input.title !== undefined && { title: input.title }),
        ...(input.shortTitle !== undefined && { shortTitle: input.shortTitle }),
        ...(input.metaTitle !== undefined && { metaTitle: input.metaTitle }),
        ...(input.metaDescription !== undefined && { metaDescription: input.metaDescription }),
        ...(input.excerpt !== undefined && { excerpt: input.excerpt }),
        ...(input.category !== undefined && { category: input.category }),
        ...(input.intent !== undefined && { intent: input.intent }),
        ...(input.difficulty !== undefined && { difficulty: input.difficulty }),
        ...(input.estimatedMinutes !== undefined && { estimatedMinutes: input.estimatedMinutes }),
        ...(input.primaryKeyword !== undefined && { primaryKeyword: input.primaryKeyword }),
        ...(input.secondaryKeywords !== undefined && { secondaryKeywords: asJsonValue(input.secondaryKeywords) }),
        ...(input.audience !== undefined && { audience: input.audience }),
        ...(input.publishMode !== undefined && { publishMode: input.publishMode }),
        ...(input.status !== undefined && { status: input.status }),
        ...(input.canonicalUrl !== undefined && { canonicalUrl: input.canonicalUrl }),
        ...(input.sourceRef !== undefined && { sourceRef: input.sourceRef }),
        ...(input.prerequisites !== undefined && { prerequisitesJson: asJsonValue(input.prerequisites) }),
        ...(input.steps !== undefined && { stepsJson: asJsonValue(input.steps) }),
        ...(input.faqs !== undefined && { faqsJson: asJsonValue(input.faqs) }),
        ...(input.honestLimits !== undefined && { honestLimitsJson: asJsonValue(input.honestLimits) }),
        ...(input.evidenceSources !== undefined && { evidenceSourcesJson: asJsonValue(input.evidenceSources) }),
        ...(input.relatedSlugs !== undefined && { relatedSlugsJson: asJsonValue(input.relatedSlugs) }),
        ...(input.ctaLabel !== undefined && { ctaLabel: input.ctaLabel }),
        ...(input.ctaUrl !== undefined && { ctaUrl: input.ctaUrl }),
        ...(input.offerSlug !== undefined && { offerSlug: input.offerSlug }),
        ...(input.linkSlug !== undefined && { linkSlug: input.linkSlug }),
        ...(input.utmCampaign !== undefined && { utmCampaign: input.utmCampaign }),
        ...(input.verifiedAsOf !== undefined && { verifiedAsOf: input.verifiedAsOf }),
        ...(input.status === "published" && !existing.publishedAt && { publishedAt: new Date() }),
        ...(shield !== undefined && {
          shieldVerdict: shield?.verdict ?? "unchecked",
          shieldFlagCount: shield?.flagCount ?? 0,
          shieldSummary: shield?.summary ?? null,
          shieldSnapshotJson: asJsonValue(shield),
        }),
        ...(audit !== undefined && {
          seoScore: audit?.score ?? 0,
          seoAuditJson: asJsonValue(audit),
        }),
      },
    });
    return this.mapGuide(row);
  }

  async deleteGuide(appSlug: string, slug: string): Promise<boolean> {
    await this.ensureSeeded();
    const prisma = await this.db();
    try {
      await prisma.pipelineGuide.delete({ where: { appSlug_slug: { appSlug, slug } } });
      return true;
    } catch {
      return false;
    }
  }

  async captureLead(input: CaptureLeadInput): Promise<{ lead: PipelineLeadRecord; created: boolean }> {
    await this.ensureSeeded();
    const prisma = await this.db();
    const email = input.email.trim().toLowerCase();
    const existing = await prisma.pipelineLead.findUnique({
      where: { appSlug_email: { appSlug: input.appSlug, email } },
    });
    if (existing) {
      const updated = await prisma.pipelineLead.update({
        where: { id: existing.id },
        data: {
          ...(input.name && !existing.name && { name: input.name }),
          ...(input.offerSlug && !existing.offerSlug && { offerSlug: input.offerSlug }),
        },
      });
      return { lead: this.mapLead(updated), created: false };
    }

    const lead = await prisma.pipelineLead.create({
      data: {
        appSlug: input.appSlug,
        offerSlug: input.offerSlug ?? null,
        email,
        name: input.name ?? null,
        source: input.source || "direct",
        medium: input.medium ?? null,
        campaign: input.campaign ?? null,
        linkSlug: input.linkSlug ?? null,
        status: "captured",
        forwardedTo: input.forwardedTo ?? null,
        metadataJson: asJsonValue(input.metadata),
      },
    });

    await prisma.pipelineEvent.create({
      data: {
        appSlug: lead.appSlug,
        offerSlug: lead.offerSlug,
        linkSlug: lead.linkSlug,
        type: "lead",
        valueCents: 0,
        currency: "GBP",
        source: lead.source,
        medium: lead.medium,
        campaign: lead.campaign,
        path: lead.offerSlug ? `/offers/${lead.offerSlug}` : null,
        externalId: lead.id,
      },
    });

    return { lead: this.mapLead(lead), created: true };
  }

  async updateLeadStatus(id: string, status: LeadStatus): Promise<PipelineLeadRecord | null> {
    await this.ensureSeeded();
    const prisma = await this.db();
    const existing = await prisma.pipelineLead.findUnique({ where: { id } });
    if (!existing) return null;
    const row = await prisma.pipelineLead.update({
      where: { id },
      data: { status },
    });
    return this.mapLead(row);
  }

  async updateLeadForwarding(id: string, forwardedTo: string): Promise<void> {
    await this.ensureSeeded();
    const prisma = await this.db();
    await prisma.pipelineLead.update({
      where: { id },
      data: { forwardedTo },
    });
  }

  async recordEvent(input: RecordEventInput): Promise<PipelineEventRecord> {
    await this.ensureSeeded();
    const prisma = await this.db();
    const row = await prisma.pipelineEvent.create({
      data: {
        appSlug: input.appSlug,
        offerSlug: input.offerSlug ?? null,
        linkSlug: input.linkSlug ?? null,
        campaignId: input.campaignId ?? null,
        type: input.type,
        valueCents: Math.max(0, input.valueCents ?? 0),
        currency: input.currency ?? "GBP",
        source: input.source || "direct",
        medium: input.medium ?? null,
        campaign: input.campaign ?? null,
        referrer: input.referrer ?? null,
        path: input.path ?? null,
        externalId: input.externalId ?? null,
        metadataJson: asJsonValue(input.metadata),
      },
    });
    return this.mapEvent(row);
  }
}

/**
 * Resilience wrapper: prefers Prisma when DATABASE_URL is present, and falls back
 * transparently (with an explicit operator notice) to FilePipelineStore if the
 * Postgres tables haven't been migrated yet or DB is unreachable.
 */
class HybridPipelineStore implements PipelineStore {
  private prismaStore = new PrismaPipelineStore();
  private fileStore = new FilePipelineStore(undefined, { mode: "file" });
  private fallbackNotice: string | null = null;
  private usingFallback = false;

  private shouldUsePrisma(): boolean {
    const forced = (process.env.PIPELINE_STORAGE_MODE || "").trim().toLowerCase();
    if (forced === "file") return false;
    if (forced === "prisma") return true;
    return Boolean(process.env.DATABASE_URL?.trim());
  }

  getDiagnostics(): StorageDiagnostics {
    if (!this.shouldUsePrisma()) {
      return this.fileStore.getDiagnostics();
    }
    if (this.usingFallback) {
      return {
        mode: "file-fallback",
        location: this.fileStore.getDiagnostics().location,
        notice:
          this.fallbackNotice ||
          "DATABASE_URL is set, but Postgres Pipeline tables were unreachable. Using local file fallback until `npx prisma db push` succeeds.",
      };
    }
    return this.prismaStore.getDiagnostics();
  }

  private async run<T>(op: (store: PipelineStore) => Promise<T>): Promise<T> {
    if (!this.shouldUsePrisma()) {
      return op(this.fileStore);
    }
    try {
      const result = await op(this.prismaStore);
      this.usingFallback = false;
      this.fallbackNotice = null;
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "unknown database error";
      // Never swallow explicit domain conflict errors as a DB fallback!
      if (msg.startsWith("CONFLICT:") || msg.includes("Unique constraint")) {
        throw err;
      }
      this.usingFallback = true;
      this.fallbackNotice = `Postgres unavailable (${msg.slice(0, 120)}); serving from local file fallback. Run \`npx prisma db push\` to activate Postgres persistence.`;
      return op(this.fileStore);
    }
  }

  getSnapshot() {
    return this.run((s) => s.getSnapshot());
  }
  getApp(slug: string) {
    return this.run((s) => s.getApp(slug));
  }
  createApp(input: CreateAppInput) {
    return this.run((s) => s.createApp(input));
  }
  updateApp(slug: string, input: UpdateAppInput) {
    return this.run((s) => s.updateApp(slug, input));
  }
  getOffer(slug: string) {
    return this.run((s) => s.getOffer(slug));
  }
  createOffer(input: CreateOfferInput) {
    return this.run((s) => s.createOffer(input));
  }
  getLink(slug: string) {
    return this.run((s) => s.getLink(slug));
  }
  createLink(input: CreateLinkInput) {
    return this.run((s) => s.createLink(input));
  }
  updateLink(slug: string, input: UpdateLinkInput) {
    return this.run((s) => s.updateLink(slug, input));
  }
  recordLinkClick(slug: string, meta: { source?: string; medium?: string | null; campaign?: string | null; referrer?: string | null }) {
    return this.run((s) => s.recordLinkClick(slug, meta));
  }
  getCampaign(id: string) {
    return this.run((s) => s.getCampaign(id));
  }
  createCampaign(input: CreateCampaignInput) {
    return this.run((s) => s.createCampaign(input));
  }
  updateCampaign(id: string, input: UpdateCampaignInput) {
    return this.run((s) => s.updateCampaign(id, input));
  }
  deleteCampaign(id: string) {
    return this.run((s) => s.deleteCampaign(id));
  }
  listGuides(filter?: { appSlug?: string | null; status?: GuideStatus | null; publishMode?: GuidePublishMode | null }) {
    return this.run((s) => s.listGuides(filter));
  }
  getGuide(appSlug: string, slug: string) {
    return this.run((s) => s.getGuide(appSlug, slug));
  }
  createGuide(input: CreateGuideInput) {
    return this.run((s) => s.createGuide(input));
  }
  updateGuide(appSlug: string, slug: string, input: UpdateGuideInput) {
    return this.run((s) => s.updateGuide(appSlug, slug, input));
  }
  deleteGuide(appSlug: string, slug: string) {
    return this.run((s) => s.deleteGuide(appSlug, slug));
  }
  captureLead(input: CaptureLeadInput) {
    return this.run((s) => s.captureLead(input));
  }
  updateLeadStatus(id: string, status: LeadStatus) {
    return this.run((s) => s.updateLeadStatus(id, status));
  }
  updateLeadForwarding(id: string, forwardedTo: string) {
    return this.run((s) => s.updateLeadForwarding(id, forwardedTo));
  }
  recordEvent(input: RecordEventInput) {
    return this.run((s) => s.recordEvent(input));
  }
}

const globalForPipeline = globalThis as unknown as {
  pipelineStore?: PipelineStore;
};

export function getPipelineStore(): PipelineStore {
  if (!globalForPipeline.pipelineStore) {
    globalForPipeline.pipelineStore = new HybridPipelineStore();
  }
  return globalForPipeline.pipelineStore;
}
