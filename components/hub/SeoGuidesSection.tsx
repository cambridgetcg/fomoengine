"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  Plus,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { getProductSeoPolicy } from "@/lib/seo/policies";
import {
  GUIDE_CATEGORIES,
  GUIDE_DIFFICULTIES,
  GUIDE_EXPORT_FORMATS,
  GUIDE_PUBLISH_MODES,
  type GuideCategory,
  type GuideDifficulty,
  type GuideExportFormat,
  type GuidePublishMode,
  type SeoAuditSnapshot,
  type SeoGuideRecord,
} from "@/lib/seo/types";
import type { HubPayload } from "./types";

interface SeoGuidesSectionProps {
  data: HubPayload;
  selectedAppSlug: string | null;
  onMutated: (message: string) => Promise<void>;
}

interface ExportArtifact {
  relativePath: string;
  contentType: string;
  content: string;
  guideSlug: string | null;
}

const MODE_LABELS: Record<GuidePublishMode, string> = {
  hosted: "Hosted on /guides",
  "export-canonical": "Export Canonical",
  "synced-external": "Synced External (PR/Site)",
};

export function SeoGuidesSection({
  data,
  selectedAppSlug,
  onMutated,
}: SeoGuidesSectionProps) {
  const [appFilter, setAppFilter] = useState<string>(selectedAppSlug ?? "all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [expandedAuditId, setExpandedAuditId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Exporter panel state
  const [exportApp, setExportApp] = useState<string>(selectedAppSlug ?? "rewardspro");
  const [exportFormat, setExportFormat] = useState<GuideExportFormat>("rewardspro-html");
  const [exportSlug, setExportSlug] = useState<string>("");
  const [exporting, setExporting] = useState(false);
  const [exportFiles, setExportFiles] = useState<ExportArtifact[]>([]);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  // Composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [auditingDraft, setAuditingDraft] = useState(false);
  const [draftAudit, setDraftAudit] = useState<SeoAuditSnapshot | null>(null);
  const [formApp, setFormApp] = useState<string>(selectedAppSlug ?? "rewardspro");
  const [formSlug, setFormSlug] = useState("");
  const [formTitle, setFormTitle] = useState("");
  const [formMetaTitle, setFormMetaTitle] = useState("");
  const [formMetaDesc, setFormMetaDesc] = useState("");
  const [formExcerpt, setFormExcerpt] = useState("");
  const [formKeyword, setFormKeyword] = useState("");
  const [formAudience, setFormAudience] = useState("Shopify store owners");
  const [formCategory, setFormCategory] = useState<GuideCategory>("how-to");
  const [formDifficulty, setFormDifficulty] = useState<GuideDifficulty>("beginner");
  const [formMode, setFormMode] = useState<GuidePublishMode>("hosted");
  const [formCanonical, setFormCanonical] = useState("");
  const [formPrereqs, setFormPrereqs] = useState("");
  const [formStepsText, setFormStepsText] = useState(
    "Step 1 Title | Apps → RewardsPro → Tiers | Explain the exact click path and what changes.\nStep 2 Title | Settings → Customer accounts | Explain the verification step.",
  );
  const [formFaqsText, setFormFaqsText] = useState(
    "Does this cost extra? | RewardsPro is free to install today; you fund the cashback you give.\nHow do I verify it worked? | Create a marked-paid Draft Order attached to your own customer email.",
  );
  const [formLimits, setFormLimits] = useState("");
  const [formSources, setFormSources] = useState("");
  const [formCtaLabel, setFormCtaLabel] = useState("Install RewardsPro free");
  const [formCtaUrl, setFormCtaUrl] = useState("https://apps.shopify.com/rewards-pro");
  const [formUtmCampaign, setFormUtmCampaign] = useState("guide_custom");

  const effectiveAppFilter = selectedAppSlug ?? (appFilter === "all" ? null : appFilter);

  const visibleGuides = useMemo(() => {
    return data.guides.filter((g) => !effectiveAppFilter || g.appSlug === effectiveAppFilter);
  }, [data.guides, effectiveAppFilter]);

  const stats = useMemo(() => {
    const hosted = visibleGuides.filter((g) => g.publishMode === "hosted" && g.status === "published").length;
    const synced = visibleGuides.filter((g) => g.publishMode === "synced-external").length;
    const drafts = visibleGuides.filter((g) => g.status === "draft" || g.status === "review" || g.status === "idea").length;
    const cleanCount = visibleGuides.filter((g) => g.shieldVerdict === "clean").length;
    return { total: visibleGuides.length, hosted, synced, drafts, cleanCount };
  }, [visibleGuides]);

  const activePolicy = effectiveAppFilter ? getProductSeoPolicy(effectiveAppFilter) : null;

  function parsePipeLines<T>(raw: string, map: (parts: string[]) => T | null): T[] {
    return raw
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => map(line.split("|").map((p) => p.trim())))
      .filter((item): item is T => item !== null);
  }

  function buildDraftPayload(status: "draft" | "published") {
    const steps = parsePipeLines(formStepsText, (parts) => {
      if (parts.length < 2) return null;
      if (parts.length === 2) {
        return { title: parts[0]!, instruction: parts[1]! };
      }
      return {
        title: parts[0]!,
        adminPath: parts[1] || null,
        instruction: parts.slice(2).join(" | "),
      };
    });
    const faqs = parsePipeLines(formFaqsText, (parts) =>
      parts.length >= 2 ? { question: parts[0]!, answer: parts.slice(1).join(" | ") } : null,
    );
    const toList = (val: string) =>
      val
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);

    return {
      appSlug: formApp,
      slug: formSlug.trim().toLowerCase(),
      title: formTitle.trim(),
      metaTitle: formMetaTitle.trim() || formTitle.trim(),
      metaDescription: formMetaDesc.trim(),
      excerpt: formExcerpt.trim(),
      category: formCategory,
      difficulty: formDifficulty,
      primaryKeyword: formKeyword.trim(),
      audience: formAudience.trim(),
      publishMode: formMode,
      status,
      canonicalUrl: formCanonical.trim() || null,
      prerequisites: toList(formPrereqs),
      steps,
      faqs,
      honestLimits: toList(formLimits),
      evidenceSources: toList(formSources),
      ctaLabel: formCtaLabel.trim(),
      ctaUrl: formCtaUrl.trim(),
      utmCampaign: formUtmCampaign.trim() || null,
    };
  }

  async function runAuditForGuide(guide: SeoGuideRecord) {
    setBusyId(guide.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/v1/pipeline/guides/${guide.appSlug}/${guide.slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ runAudit: true }),
      });
      const json = (await res.json()) as { success: boolean; error?: { message?: string } };
      if (!res.ok || !json.success) {
        setErrorMsg(json.error?.message ?? "Audit failed.");
        return;
      }
      setExpandedAuditId(guide.id);
      await onMutated(`Audited "${guide.shortTitle}" (SEO + Truth + Shield)`);
    } finally {
      setBusyId(null);
    }
  }

  async function togglePublishStatus(guide: SeoGuideRecord) {
    setBusyId(guide.id);
    setErrorMsg(null);
    const nextStatus = guide.status === "published" ? "draft" : "published";
    try {
      const res = await fetch(`/api/v1/pipeline/guides/${guide.appSlug}/${guide.slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus, runAudit: true }),
      });
      const json = (await res.json()) as { success: boolean; error?: { message?: string } };
      if (!res.ok || !json.success) {
        setErrorMsg(json.error?.message ?? "Could not change status.");
        return;
      }
      await onMutated(
        nextStatus === "published"
          ? `Published "${guide.shortTitle}"`
          : `Moved "${guide.shortTitle}" back to draft`,
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDryRunDraftAudit() {
    setAuditingDraft(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/pipeline/guides/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildDraftPayload("draft")),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: { audit: SeoAuditSnapshot };
        error?: { message?: string };
      };
      if (!res.ok || !json.success || !json.data) {
        setErrorMsg(json.error?.message ?? "Could not audit draft.");
        return;
      }
      setDraftAudit(json.data.audit);
    } finally {
      setAuditingDraft(false);
    }
  }

  async function handleCreateGuide(status: "draft" | "published") {
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/pipeline/guides", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildDraftPayload(status)),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: { audit?: SeoAuditSnapshot };
        error?: { message?: string };
      };
      if (!res.ok || !json.success) {
        setErrorMsg(json.error?.message ?? "Could not save guide.");
        return;
      }
      setComposerOpen(false);
      setDraftAudit(null);
      setFormSlug("");
      setFormTitle("");
      setFormMetaTitle("");
      setFormMetaDesc("");
      setFormExcerpt("");
      await onMutated(`Saved new ${formApp} guide (${status})`);
    } finally {
      setSaving(false);
    }
  }

  async function handleExport() {
    setExporting(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({ app: exportApp, format: exportFormat });
      if (exportSlug) params.set("slug", exportSlug);
      const res = await fetch(`/api/v1/pipeline/guides/export?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: { files: ExportArtifact[] };
        error?: { message?: string };
      };
      if (!res.ok || !json.success || !json.data) {
        setErrorMsg(json.error?.message ?? "Export failed.");
        return;
      }
      setExportFiles(json.data.files);
    } finally {
      setExporting(false);
    }
  }

  function copyContent(key: string, content: string) {
    void navigator.clipboard.writeText(content);
    setCopiedPath(key);
    setTimeout(() => setCopiedPath(null), 1800);
  }

  function downloadFile(artifact: ExportArtifact) {
    const blob = new Blob([artifact.content], { type: artifact.contentType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = artifact.relativePath.replaceAll("/", "_");
    a.click();
    URL.revokeObjectURL(url);
  }

  const exportAppGuides = data.guides.filter(
    (g) => g.appSlug === exportApp && g.publishMode !== "synced-external",
  );

  return (
    <div className="space-y-6">
      {/* Top KPI Row */}
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-neutral-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            Total Guides
          </p>
          <p className="mt-1 text-2xl font-bold text-neutral-900">{stats.total}</p>
          <p className="mt-0.5 text-[11px] text-neutral-500">
            {stats.hosted} hosted · {stats.synced} synced external
          </p>
        </div>
        <div className="rounded-2xl border border-neutral-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            Shield Clean
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {stats.cleanCount}/{stats.total}
          </p>
          <p className="mt-0.5 text-[11px] text-neutral-500">Zero dark patterns</p>
        </div>
        <div className="rounded-2xl border border-neutral-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            Drafts / Review
          </p>
          <p className="mt-1 text-2xl font-bold text-neutral-900">{stats.drafts}</p>
          <p className="mt-0.5 text-[11px] text-neutral-500">Gated by Truth + SEO audit</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
            Public Surfaces
          </p>
          <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
            <Link
              href="/guides"
              target="_blank"
              className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-emerald-900 hover:bg-emerald-50"
            >
              /guides <ExternalLink className="h-3 w-3" />
            </Link>
            <Link
              href="/guides/rewardspro"
              target="_blank"
              className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-emerald-900 hover:bg-emerald-50"
            >
              /guides/rewardspro <ExternalLink className="h-3 w-3" />
            </Link>
            <Link
              href="/llms.txt"
              target="_blank"
              className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-emerald-900 hover:bg-emerald-50"
            >
              /llms.txt <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-900">
          {errorMsg}
        </div>
      )}

      {/* Filter & Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <BookOpen className="h-4 w-4 text-emerald-700" />
          <h2 className="text-sm font-bold text-neutral-900">SEO How-To Guide Engine</h2>
          {!selectedAppSlug && (
            <select
              aria-label="Filter guides by app"
              value={appFilter}
              onChange={(e) => setAppFilter(e.target.value)}
              className="ml-2 rounded-lg border border-neutral-300 bg-white px-2.5 py-1 text-xs font-medium text-neutral-800"
            >
              <option value="all">All products ({data.guides.length})</option>
              {data.apps.map((app) => {
                const count = data.guides.filter((g) => g.appSlug === app.slug).length;
                return (
                  <option key={app.slug} value={app.slug}>
                    {app.name} ({count})
                  </option>
                );
              })}
            </select>
          )}
        </div>

        <button
          type="button"
          onClick={() => setComposerOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800"
        >
          <Plus className="h-3.5 w-3.5" />
          {composerOpen ? "Close Composer" : "New How-To Guide"}
        </button>
      </div>

      {/* Product Truth Guardrail Banner */}
      {activePolicy && (
        <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-3 text-xs leading-relaxed text-sky-950">
          <strong className="font-semibold">{activePolicy.productName} Truth &amp; SEO Guardrail:</strong>{" "}
          {activePolicy.editorialGuidance}
        </div>
      )}

      {/* Guide Composer */}
      {composerOpen && (
        <section className="rounded-2xl border border-neutral-200 bg-white p-5">
          <h3 className="text-sm font-bold text-neutral-900">Create Structured How-To Guide</h3>
          <p className="mt-1 text-xs text-neutral-500">
            Every guide runs through the Authenticity Shield Copy Gate, product truth checks (e.g. RewardsPro claims.toml &amp; UTM hygiene), and Schema.org HowTo/FAQ validation before publishing.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-semibold text-neutral-700">Product</label>
              <select
                value={formApp}
                onChange={(e) => setFormApp(e.target.value)}
                className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs"
              >
                {data.apps.map((a) => (
                  <option key={a.slug} value={a.slug}>
                    {a.name} ({a.slug})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-neutral-700">URL Slug</label>
              <input
                value={formSlug}
                onChange={(e) => setFormSlug(e.target.value)}
                placeholder="shopify-cashback-draft-orders"
                className="mt-1 w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-neutral-700">Publish Mode</label>
              <select
                value={formMode}
                onChange={(e) => setFormMode(e.target.value as GuidePublishMode)}
                className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs"
              >
                {GUIDE_PUBLISH_MODES.map((m) => (
                  <option key={m} value={m}>
                    {MODE_LABELS[m]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold text-neutral-700">H1 Guide Title</label>
              <input
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="How to ..."
                className="mt-1 w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-neutral-700">
                Meta Title (35–68 chars)
              </label>
              <input
                value={formMetaTitle}
                onChange={(e) => setFormMetaTitle(e.target.value)}
                placeholder="Concise SERP title..."
                className="mt-1 w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-semibold text-neutral-700">Primary Search Query</label>
              <input
                value={formKeyword}
                onChange={(e) => setFormKeyword(e.target.value)}
                placeholder="shopify store credit ..."
                className="mt-1 w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-neutral-700">Category</label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value as GuideCategory)}
                className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs"
              >
                {GUIDE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-neutral-700">Difficulty</label>
              <select
                value={formDifficulty}
                onChange={(e) => setFormDifficulty(e.target.value as GuideDifficulty)}
                className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs"
              >
                {GUIDE_DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold text-neutral-700">
                Meta Description (110–160 chars)
              </label>
              <textarea
                rows={2}
                value={formMetaDesc}
                onChange={(e) => setFormMetaDesc(e.target.value)}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-neutral-700">Intro Lead / Excerpt</label>
              <textarea
                rows={2}
                value={formExcerpt}
                onChange={(e) => setFormExcerpt(e.target.value)}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold text-neutral-700">
                Steps (one per line: Title | Admin Path | Instruction)
              </label>
              <textarea
                rows={4}
                value={formStepsText}
                onChange={(e) => setFormStepsText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 font-mono text-[11px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-neutral-700">
                FAQs (one per line: Question | Verified Answer)
              </label>
              <textarea
                rows={4}
                value={formFaqsText}
                onChange={(e) => setFormFaqsText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 font-mono text-[11px]"
              />
            </div>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-semibold text-neutral-700">
                Prerequisites (one per line)
              </label>
              <textarea
                rows={2}
                value={formPrereqs}
                onChange={(e) => setFormPrereqs(e.target.value)}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-neutral-700">
                Honest Limits (one per line)
              </label>
              <textarea
                rows={2}
                value={formLimits}
                onChange={(e) => setFormLimits(e.target.value)}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-neutral-700">
                Code / Doc Sources (one per line)
              </label>
              <textarea
                rows={2}
                value={formSources}
                onChange={(e) => setFormSources(e.target.value)}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 font-mono text-[11px]"
              />
            </div>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-[11px] font-semibold text-neutral-700">Audience</label>
              <input
                value={formAudience}
                onChange={(e) => setFormAudience(e.target.value)}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-neutral-700">CTA Label</label>
              <input
                value={formCtaLabel}
                onChange={(e) => setFormCtaLabel(e.target.value)}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-neutral-700">CTA URL</label>
              <input
                value={formCtaUrl}
                onChange={(e) => setFormCtaUrl(e.target.value)}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-neutral-700">UTM Campaign (no &apos;shopify&apos;)</label>
              <input
                value={formUtmCampaign}
                onChange={(e) => setFormUtmCampaign(e.target.value)}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>

          {formMode !== "hosted" && (
            <div className="mt-3">
              <label className="block text-[11px] font-semibold text-neutral-700">
                External Canonical URL (required for export-canonical / synced-external)
              </label>
              <input
                value={formCanonical}
                onChange={(e) => setFormCanonical(e.target.value)}
                placeholder="https://rewardspro.io/guides/..."
                className="mt-1 w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs"
              />
            </div>
          )}

          {draftAudit && (
            <div className="mt-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>
                  Draft Audit Score: {draftAudit.score}/100 · {draftAudit.wordCount} words
                </span>
                <span className={draftAudit.publishReady ? "text-emerald-700" : "text-red-700"}>
                  {draftAudit.publishReady ? "Publish Ready" : `${draftAudit.failCount} blocking failure(s)`}
                </span>
              </div>
              <ul className="mt-2 space-y-1 text-[11px]">
                {draftAudit.checks.map((c) => (
                  <li key={c.id} className="flex items-start gap-1.5">
                    {c.severity === "pass" ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    ) : c.severity === "warn" ? (
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                    ) : (
                      <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
                    )}
                    <span>
                      <strong>{c.label}:</strong> {c.detail}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDryRunDraftAudit}
              disabled={auditingDraft}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-50"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
              {auditingDraft ? "Auditing..." : "Dry-Run SEO + Shield Audit"}
            </button>
            <button
              type="button"
              onClick={() => handleCreateGuide("draft")}
              disabled={saving}
              className="rounded-lg border border-neutral-300 bg-neutral-100 px-3 py-1.5 text-xs font-semibold text-neutral-900 hover:bg-neutral-200 disabled:opacity-50"
            >
              Save as Draft
            </button>
            <button
              type="button"
              onClick={() => handleCreateGuide("published")}
              disabled={saving}
              className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              Audit &amp; Publish
            </button>
          </div>
        </section>
      )}

      {/* Guides List */}
      <section className="space-y-3">
        {visibleGuides.map((guide) => {
          const audit = guide.seoAuditSnapshot;
          const isExpanded = expandedAuditId === guide.id;
          const isBusy = busyId === guide.id;
          return (
            <article
              key={guide.id}
              className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                    <span className="rounded-full bg-neutral-900 px-2 py-0.5 text-white">
                      {guide.appSlug}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 ${
                        guide.status === "published"
                          ? "bg-emerald-100 text-emerald-900"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {guide.status}
                    </span>
                    <span className="rounded-full border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-neutral-700">
                      {MODE_LABELS[guide.publishMode]}
                    </span>
                    <span className="rounded-full border border-neutral-200 bg-white px-2 py-0.5 text-neutral-600">
                      Shield: {guide.shieldVerdict}
                    </span>
                    {audit && (
                      <span
                        className={`rounded-full px-2 py-0.5 ${
                          audit.publishReady
                            ? "bg-emerald-50 text-emerald-800"
                            : "bg-red-50 text-red-800"
                        }`}
                      >
                        SEO {audit.score}/100
                      </span>
                    )}
                  </div>

                  <h3 className="mt-2 text-sm font-bold text-neutral-900">{guide.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-600">{guide.excerpt}</p>
                  <p className="mt-1.5 text-[11px] text-neutral-500">
                    Query: <code className="rounded bg-neutral-100 px-1 py-0.5">{guide.primaryKeyword}</code>{" "}
                    · {guide.steps.length} steps · {guide.faqs.length} FAQs · Verified {guide.verifiedAsOf}
                    {guide.sourceRef ? ` · ${guide.sourceRef}` : ""}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => runAuditForGuide(guide)}
                    className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3 w-3 ${isBusy ? "animate-spin" : ""}`} />
                    Audit
                  </button>

                  {guide.publishMode !== "synced-external" && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => togglePublishStatus(guide)}
                      className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1.5 text-xs font-medium text-neutral-800 hover:bg-neutral-100 disabled:opacity-50"
                    >
                      {guide.status === "published" ? "Unpublish" : "Publish"}
                    </button>
                  )}

                  {guide.publishMode === "synced-external" && guide.canonicalUrl ? (
                    <a
                      href={guide.canonicalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                    >
                      Canonical <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <Link
                      href={`/guides/${guide.appSlug}/${guide.slug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                    >
                      View <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                </div>
              </div>

              {audit && (
                <div className="mt-3 border-t border-neutral-100 pt-2.5">
                  <button
                    type="button"
                    onClick={() => setExpandedAuditId(isExpanded ? null : guide.id)}
                    className="text-[11px] font-semibold text-neutral-600 hover:text-neutral-900"
                  >
                    {isExpanded ? "Hide audit details" : `Inspect audit (${audit.passCount} pass · ${audit.warnCount} warn · ${audit.failCount} fail)`}
                  </button>
                  {isExpanded && (
                    <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                      {audit.checks.map((c) => (
                        <li
                          key={c.id}
                          className="flex items-start gap-1.5 rounded-lg border border-neutral-100 bg-neutral-50 p-2 text-[11px]"
                        >
                          {c.severity === "pass" ? (
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          ) : c.severity === "warn" ? (
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                          ) : (
                            <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
                          )}
                          <div>
                            <p className="font-semibold text-neutral-900">{c.label}</p>
                            <p className="text-neutral-600">{c.detail}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </section>

      {/* Multi-Target Static Exporter */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <FileCode2 className="h-4 w-4 text-emerald-700" />
              <h2 className="text-sm font-bold text-neutral-900">
                Multi-Target Static Exporter (rewardspro.io HTML · Markdown · Sitemap · llms.txt · IndexNow)
              </h2>
            </div>
            <p className="mt-1 text-xs text-neutral-500">
              Generate drop-in static HTML matching Nuance PR #300&apos;s Paper &amp; Ink CSS, strict CSP, and cookieless UTMs—or export portable Markdown, Schema.org JSON-LD, XML sitemaps, and IndexNow payloads for any product.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-neutral-700">Product</label>
            <select
              value={exportApp}
              onChange={(e) => {
                setExportApp(e.target.value);
                setExportSlug("");
              }}
              className="mt-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium"
            >
              {data.apps.map((a) => (
                <option key={a.slug} value={a.slug}>
                  {a.name} ({a.slug})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-neutral-700">Format</label>
            <select
              value={exportFormat}
              onChange={(e) => setExportFormat(e.target.value as GuideExportFormat)}
              className="mt-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium"
            >
              {GUIDE_EXPORT_FORMATS.map((fmt) => (
                <option key={fmt} value={fmt}>
                  {fmt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-neutral-700">Guide Scope</label>
            <select
              value={exportSlug}
              onChange={(e) => setExportSlug(e.target.value)}
              className="mt-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium"
            >
              <option value="">All authored guides ({exportAppGuides.length})</option>
              {exportAppGuides.map((g) => (
                <option key={g.slug} value={g.slug}>
                  {g.shortTitle}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={exporting}
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            {exporting ? "Generating..." : "Generate Export"}
          </button>
        </div>

        {exportFiles.length > 0 && (
          <div className="mt-5 space-y-4">
            {exportFiles.map((file) => (
              <div
                key={file.relativePath}
                className="overflow-hidden rounded-xl border border-neutral-200"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 bg-neutral-50 px-3.5 py-2 text-xs">
                  <code className="font-mono font-semibold text-neutral-900">
                    {file.relativePath}
                  </code>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyContent(file.relativePath, file.content)}
                      className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-white px-2 py-1 text-[11px] font-medium text-neutral-700 hover:bg-neutral-100"
                    >
                      {copiedPath === file.relativePath ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copy
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadFile(file)}
                      className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-white px-2 py-1 text-[11px] font-medium text-neutral-700 hover:bg-neutral-100"
                    >
                      <Download className="h-3 w-3" /> Download
                    </button>
                  </div>
                </div>
                <pre className="max-h-72 overflow-auto bg-neutral-900 p-3.5 text-[11px] leading-relaxed text-neutral-100">
                  <code>{file.content}</code>
                </pre>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
