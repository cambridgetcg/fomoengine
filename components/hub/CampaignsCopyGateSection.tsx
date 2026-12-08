"use client";

import { useState, type FormEvent } from "react";
import { AlertTriangle, CheckCircle2, Plus, Rocket, Shield, ShieldAlert, Trash2 } from "lucide-react";
import {
  CAMPAIGN_STAGES,
  type CampaignStage,
  type CopyGateSnapshot,
  type PipelineCampaignRecord,
  type ShieldVerdict,
} from "@/lib/pipeline/types";
import type { HubPayload } from "./types";

interface CampaignsCopyGateSectionProps {
  data: HubPayload;
  selectedAppSlug: string | null;
  onMutated: (message: string) => Promise<void>;
}

function VerdictBadge({ verdict, count }: { verdict: ShieldVerdict; count: number }) {
  switch (verdict) {
    case "clean":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-3 w-3" /> Shield clean
        </span>
      );
    case "caution":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
          <AlertTriangle className="h-3 w-3" /> Caution ({count})
        </span>
      );
    case "blocked":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
          <ShieldAlert className="h-3 w-3" /> Blocked ({count})
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-neutral-100 px-2.5 py-0.5 text-xs font-medium text-neutral-600">
          Unchecked
        </span>
      );
  }
}

function CopyGateReport({ snapshot }: { snapshot: CopyGateSnapshot }) {
  return (
    <div className="mt-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <VerdictBadge verdict={snapshot.verdict} count={snapshot.flagCount} />
        <span className="text-[11px] text-neutral-500">
          {snapshot.checkedBy} · ruleset {snapshot.rulesetVersion}
        </span>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-neutral-700">{snapshot.summary}</p>
      {snapshot.flags.length > 0 && (
        <ul className="mt-3 space-y-2">
          {snapshot.flags.map((flag) => (
            <li
              key={`${flag.categoryId}-${flag.evidence ?? ""}`}
              className="rounded-lg border border-neutral-200 bg-white p-3 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="font-semibold text-neutral-900">
                  {flag.label} <span className="font-normal text-neutral-500">({flag.principle})</span>
                </span>
                <span className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-[10px] uppercase text-neutral-600">
                  {flag.severity} · {flag.source}
                </span>
              </div>
              {flag.evidence && (
                <p className="mt-1 font-mono text-[11px] text-rose-700">
                  Matched: &ldquo;{flag.evidence}&rdquo;
                </p>
              )}
              <p className="mt-1 text-neutral-600">{flag.why}</p>
              <p className="mt-1 text-emerald-800">
                <strong>Honest counter-frame:</strong> {flag.truth}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function CampaignsCopyGateSection({
  data,
  selectedAppSlug,
  onMutated,
}: CampaignsCopyGateSectionProps) {
  const [appSlug, setAppSlug] = useState(selectedAppSlug || data.apps[0]?.slug || "mindicraft");
  const [linkSlug, setLinkSlug] = useState("");
  const [title, setTitle] = useState("");
  const [channel, setChannel] = useState("short-video");
  const [hook, setHook] = useState("");
  const [body, setBody] = useState("");
  const [ctaText, setCtaText] = useState("");
  const [notes, setNotes] = useState("");

  const [previewGate, setPreviewGate] = useState<CopyGateSnapshot | null>(null);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 2-Channel Launch Sprint Kit state (PLAYBOOK.md §4: two surfaces max, one owned URL)
  const [sprintAppSlug, setSprintAppSlug] = useState(
    selectedAppSlug || data.apps[0]?.slug || "mindicraft",
  );
  const [sprintSlug, setSprintSlug] = useState("launch-w1");
  const [surfaceA, setSurfaceA] = useState("short-video");
  const [surfaceB, setSurfaceB] = useState("reddit");
  const [generatingSprint, setGeneratingSprint] = useState(false);

  async function handleGenerateSprintKit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const cleanedSprint = sprintSlug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-|-$/g, "");
    if (cleanedSprint.length < 2) {
      setError("Sprint slug needs at least 2 alphanumeric characters.");
      return;
    }

    const app = data.apps.find((a) => a.slug === sprintAppSlug);
    if (!app) {
      setError("Select a valid app.");
      return;
    }

    const destination =
      data.offers.find((o) => o.appSlug === app.slug)?.slug
        ? `/offers/${data.offers.find((o) => o.appSlug === app.slug)!.slug}`
        : app.primaryUrl;
    const offerSlugMatch = data.offers.find((o) => o.appSlug === app.slug)?.slug ?? null;

    const surfaces = [surfaceA.trim().toLowerCase(), surfaceB.trim().toLowerCase()].filter(
      (v, idx, arr) => v.length >= 2 && arr.indexOf(v) === idx,
    );

    setGeneratingSprint(true);
    try {
      const createdSlugs: string[] = [];
      for (const surf of surfaces) {
        const cleanSurf = surf.replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "");
        const candidateSlug = `${app.slug}-${cleanedSprint}-${cleanSurf}`.slice(0, 60);
        const res = await fetch("/api/v1/pipeline/links", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            slug: candidateSlug,
            appSlug: app.slug,
            offerSlug: offerSlugMatch,
            label: `${app.name} · ${cleanedSprint} (${cleanSurf})`,
            destinationUrl: destination,
            channel: cleanSurf,
            utmSource: cleanSurf,
            utmMedium: "sprint",
            utmCampaign: cleanedSprint,
          }),
        });
        if (res.ok || res.status === 409) {
          createdSlugs.push(candidateSlug);
        }
      }

      const primaryLink = createdSlugs[0] || "";
      setAppSlug(app.slug);
      setChannel(surfaces[0] || "short-video");
      setLinkSlug(primaryLink);
      setTitle(`${app.name} — ${cleanedSprint} (${surfaces.join(" + ")})`);
      setHook(app.tagline);
      setBody(
        `One owned destination (${destination}), two surfaces max (${surfaces.join(", ")}). Primary offer: ${app.primaryOffer}.`,
      );
      setCtaText(
        primaryLink
          ? `See the exact offer and join the list at /go/${primaryLink}.`
          : `See the exact offer at ${destination}.`,
      );
      setNotes(
        `Sprint links: ${createdSlugs.map((s) => `/go/${s}`).join(" · ")} (PLAYBOOK.md 2-surface discipline)`,
      );

      await onMutated(
        `Generated ${createdSlugs.length} sprint /go/ link(s) and pre-filled the Copy Gate composer.`,
      );
    } catch {
      setError("Could not generate sprint links.");
    } finally {
      setGeneratingSprint(false);
    }
  }

  async function handleRunLivePreview() {
    setError(null);
    setChecking(true);
    try {
      const res = await fetch("/api/v1/pipeline/copy-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hook, body, ctaText }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: CopyGateSnapshot;
        error?: { message?: string };
      };
      if (!res.ok || !json.success || !json.data) {
        setError(json.error?.message || "Could not run Copy Gate.");
      } else {
        setPreviewGate(json.data);
      }
    } catch {
      setError("Network error while running Shield Copy Gate.");
    } finally {
      setChecking(false);
    }
  }

  async function handleCreateCampaign(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/v1/pipeline/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appSlug,
          linkSlug: linkSlug || null,
          title: title.trim(),
          channel,
          stage: "draft",
          hook: hook.trim(),
          body: body.trim(),
          ctaText: ctaText.trim(),
          notes: notes.trim() || null,
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: { campaign: PipelineCampaignRecord };
        error?: { message?: string };
      };
      if (!res.ok || !json.success) {
        setError(json.error?.message || "Could not create campaign.");
      } else {
        setTitle("");
        setHook("");
        setBody("");
        setCtaText("");
        setNotes("");
        setPreviewGate(null);
        await onMutated(
          `Saved "${title.trim()}" (Shield verdict: ${json.data?.campaign.shieldVerdict ?? "checked"}).`,
        );
      }
    } catch {
      setError("Network error while saving campaign.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCheckExisting(id: string) {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/v1/pipeline/campaigns/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ runShieldCheck: true }),
      });
      if (res.ok) {
        setExpandedId(id);
        await onMutated("Ran Authenticity Shield Copy Gate on campaign.");
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleStageChange(id: string, stage: CampaignStage) {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/v1/pipeline/campaigns/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage }),
      });
      const json = (await res.json()) as { success: boolean; error?: { message?: string } };
      if (!res.ok || !json.success) {
        setError(json.error?.message || "Could not update campaign stage.");
      } else {
        await onMutated(`Moved campaign to "${stage}".`);
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id: string) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/v1/pipeline/campaigns/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await onMutated("Deleted campaign draft.");
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* 2-Channel Launch Sprint Kit Generator (PLAYBOOK.md §4) */}
      <form
        onSubmit={handleGenerateSprintKit}
        className="rounded-2xl border border-neutral-200 bg-white p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Rocket className="h-4 w-4 text-emerald-700" />
            <h2 className="text-sm font-semibold text-neutral-900">
              2-Channel Launch Sprint Kit Generator
            </h2>
          </div>
          <span className="text-[11px] text-neutral-500">
            Playbook rule: one owned URL, one offer, two surfaces max
          </span>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="block text-xs">
            <span className="font-medium text-neutral-700">App</span>
            <select
              value={sprintAppSlug}
              onChange={(e) => setSprintAppSlug(e.target.value)}
              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
            >
              {data.apps.map((a) => (
                <option key={a.slug} value={a.slug}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs">
            <span className="font-medium text-neutral-700">Sprint Tag</span>
            <input
              required
              value={sprintSlug}
              onChange={(e) => setSprintSlug(e.target.value)}
              placeholder="e.g. drop01-w1"
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-xs">
            <span className="font-medium text-neutral-700">Surface 1</span>
            <input
              required
              value={surfaceA}
              onChange={(e) => setSurfaceA(e.target.value)}
              placeholder="e.g. short-video, hn"
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-xs">
            <span className="font-medium text-neutral-700">Surface 2 (opt.)</span>
            <input
              value={surfaceB}
              onChange={(e) => setSurfaceB(e.target.value)}
              placeholder="e.g. reddit, x"
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={generatingSprint}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-neutral-900 bg-neutral-900 px-3 py-2 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
            >
              {generatingSprint ? "Building…" : "Mint /go/ Links & Pre-fill"}
            </button>
          </div>
        </div>
      </form>

      {/* Campaign Composer + Live Authenticity Shield Copy Gate */}
      <form onSubmit={handleCreateCampaign} className="rounded-2xl border border-neutral-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-emerald-700" />
            <h2 className="text-base font-semibold text-neutral-900">
              Campaign Composer &amp; Authenticity Shield Copy Gate
            </h2>
          </div>
          <span className="text-xs text-neutral-500">
            Human-in-the-loop publish · Every draft checked for pressure tactics
          </span>
        </div>

        {error && (
          <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {error}
          </p>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-xs">
            <span className="font-medium text-neutral-700">App *</span>
            <select
              value={appSlug}
              onChange={(e) => setAppSlug(e.target.value)}
              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
            >
              {data.apps.map((a) => (
                <option key={a.slug} value={a.slug}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs">
            <span className="font-medium text-neutral-700">Channel *</span>
            <input
              required
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              placeholder="short-video, hacker-news, reddit, email"
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-xs">
            <span className="font-medium text-neutral-700">Target /go/ Link</span>
            <select
              value={linkSlug}
              onChange={(e) => setLinkSlug(e.target.value)}
              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">None linked yet</option>
              {data.links
                .filter((l) => l.appSlug === appSlug)
                .map((l) => (
                  <option key={l.slug} value={l.slug}>
                    /go/{l.slug}
                  </option>
                ))}
            </select>
          </label>
          <label className="block text-xs">
            <span className="font-medium text-neutral-700">Campaign Title *</span>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Specific claim or sprint name"
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-xs sm:col-span-2 lg:col-span-4">
            <span className="font-medium text-neutral-700">Hook (claim, not topic) *</span>
            <input
              required
              value={hook}
              onChange={(e) => setHook(e.target.value)}
              placeholder="Write a specific, falsifiable claim..."
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-xs sm:col-span-2 lg:col-span-4">
            <span className="font-medium text-neutral-700">Body Copy / Script *</span>
            <textarea
              required
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write the post, video script, or email body..."
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-xs sm:col-span-2">
            <span className="font-medium text-neutral-700">Call to Action *</span>
            <input
              required
              value={ctaText}
              onChange={(e) => setCtaText(e.target.value)}
              placeholder="Point to one owned URL or /go/ short link..."
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-xs sm:col-span-2">
            <span className="font-medium text-neutral-700">Operator Notes</span>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Kill rule, target audience, or swipe-file takeaway"
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </label>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={checking || (!hook && !body && !ctaText)}
            onClick={handleRunLivePreview}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
          >
            <Shield className="h-3.5 w-3.5" />
            {checking ? "Running Shield…" : "Preview Shield Copy Gate"}
          </button>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            {saving ? "Checking & Saving…" : "Save Campaign Draft (Auto-Checks Copy)"}
          </button>
        </div>

        {previewGate && <CopyGateReport snapshot={previewGate} />}
      </form>

      {/* Campaign List */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-neutral-900">
            Campaign Pipeline ({data.campaigns.length})
          </h3>
          <span className="text-xs text-neutral-500">
            Danger-flagged copy is mechanically blocked from publishing
          </span>
        </div>

        {data.campaigns.map((camp) => (
          <article key={camp.id} className="rounded-2xl border border-neutral-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-neutral-100 px-2 py-0.5 font-mono text-[11px] font-medium text-neutral-700">
                    {camp.appSlug}
                  </span>
                  <span className="rounded bg-neutral-100 px-2 py-0.5 text-[11px] text-neutral-600">
                    {camp.channel}
                  </span>
                  {camp.linkSlug && (
                    <span className="font-mono text-[11px] text-emerald-700">
                      /go/{camp.linkSlug}
                    </span>
                  )}
                  <VerdictBadge verdict={camp.shieldVerdict} count={camp.shieldFlagCount} />
                </div>
                <h4 className="mt-2 font-semibold text-neutral-900">{camp.title}</h4>
                <p className="mt-1.5 text-sm font-medium text-neutral-800">
                  &ldquo;{camp.hook}&rdquo;
                </p>
                <p className="mt-1 text-xs leading-relaxed text-neutral-600">{camp.body}</p>
                <p className="mt-1.5 text-xs text-neutral-700">
                  <strong>CTA:</strong> {camp.ctaText}
                </p>
                {camp.notes && <p className="mt-1 text-xs italic text-neutral-500">{camp.notes}</p>}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={`Stage for ${camp.title}`}
                  disabled={busyId === camp.id}
                  value={camp.stage}
                  onChange={(e) => handleStageChange(camp.id, e.target.value as CampaignStage)}
                  className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-800"
                >
                  {CAMPAIGN_STAGES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  disabled={busyId === camp.id}
                  onClick={() => handleCheckExisting(camp.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-900 hover:bg-emerald-100"
                >
                  <Shield className="h-3.5 w-3.5" /> Check Copy
                </button>

                {camp.shieldSnapshot && (
                  <button
                    type="button"
                    onClick={() => setExpandedId((cur) => (cur === camp.id ? null : camp.id))}
                    className="rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
                  >
                    {expandedId === camp.id ? "Hide report" : "View report"}
                  </button>
                )}

                <button
                  type="button"
                  disabled={busyId === camp.id}
                  onClick={() => handleDelete(camp.id)}
                  aria-label="Delete campaign"
                  className="rounded-lg border border-neutral-200 p-1.5 text-neutral-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {expandedId === camp.id && camp.shieldSnapshot && (
              <CopyGateReport snapshot={camp.shieldSnapshot} />
            )}
          </article>
        ))}
      </section>
    </div>
  );
}
