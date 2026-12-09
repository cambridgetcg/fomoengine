"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AppWindow,
  BookOpen,
  Code2,
  Link2,
  LogOut,
  Megaphone,
  RefreshCw,
  Shield,
  Users,
} from "lucide-react";
import type { AnalyticsWindow } from "@/lib/pipeline/analytics";
import { AppsOffersSection } from "./AppsOffersSection";
import { CampaignsCopyGateSection } from "./CampaignsCopyGateSection";
import { IntegrateSection } from "./IntegrateSection";
import { LeadsEventsSection } from "./LeadsEventsSection";
import { LinksSection } from "./LinksSection";
import { OverviewSection } from "./OverviewSection";
import { SeoGuidesSection } from "./SeoGuidesSection";
import type { HubPayload, HubTab } from "./types";

const WINDOWS: AnalyticsWindow[] = ["7d", "14d", "30d", "60d", "all"];

const NAV_ITEMS: { id: HubTab; label: string; icon: typeof Activity }[] = [
  { id: "overview", label: "Overview", icon: Activity },
  { id: "apps", label: "Apps & Offers", icon: AppWindow },
  { id: "links", label: "Links (/go/)", icon: Link2 },
  { id: "campaigns", label: "Campaigns & Copy Gate", icon: Megaphone },
  { id: "guides", label: "SEO Guides", icon: BookOpen },
  { id: "leads", label: "Leads & Revenue", icon: Users },
  { id: "integrate", label: "Integrate", icon: Code2 },
];

export function HubWorkspace({ initialData }: { initialData: HubPayload }) {
  const [data, setData] = useState<HubPayload>(initialData);
  const [tab, setTab] = useState<HubTab>("overview");
  const [windowVal, setWindowVal] = useState<AnalyticsWindow>(initialData.analytics.window);
  const [selectedAppSlug, setSelectedAppSlug] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((current) => (current === msg ? null : current));
    }, 3200);
  }, []);

  const refreshHub = useCallback(
    async (opts?: { nextWindow?: AnalyticsWindow; nextApp?: string | null }) => {
      const w = opts?.nextWindow ?? windowVal;
      const app = opts && "nextApp" in opts ? opts.nextApp : selectedAppSlug;
      setLoading(true);
      try {
        const params = new URLSearchParams({ window: w });
        if (app) params.set("app", app);
        const res = await fetch(`/api/v1/pipeline/hub?${params.toString()}`, {
          cache: "no-store",
        });
        const json = (await res.json()) as { success: boolean; data?: HubPayload };
        if (res.ok && json.success && json.data) {
          setData(json.data);
        }
      } finally {
        setLoading(false);
      }
    },
    [windowVal, selectedAppSlug],
  );

  const handleMutated = useCallback(
    async (message: string) => {
      await refreshHub();
      showToast(message);
    },
    [refreshHub, showToast],
  );

  async function handleWindowChange(next: AnalyticsWindow) {
    setWindowVal(next);
    await refreshHub({ nextWindow: next });
  }

  async function handleAppFilterChange(nextSlug: string | null) {
    setSelectedAppSlug(nextSlug);
    await refreshHub({ nextApp: nextSlug });
  }

  async function handleSignOut() {
    await fetch("/api/v1/pipeline/auth", { method: "DELETE" });
    window.location.reload();
  }

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/hub" className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-900 text-xs font-bold text-white">
                FE
              </span>
              <div>
                <p className="text-sm font-bold leading-tight tracking-tight text-neutral-900">
                  FOMO Engine Hub
                </p>
                <p className="text-[11px] text-neutral-500">
                  Conversion Pipeline &amp; Portfolio Marketing Control Plane
                </p>
              </div>
            </Link>

            <span className="hidden rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-0.5 text-[11px] font-medium text-neutral-600 md:inline-flex">
              {data.storage.mode === "prisma" ? "PostgreSQL" : "Local File Store"} ·{" "}
              {data.auth.mode === "local-dev" ? "Local Dev" : "Operator Key"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* App scope filter */}
            <select
              aria-label="Filter portfolio by app"
              value={selectedAppSlug ?? ""}
              onChange={(e) => handleAppFilterChange(e.target.value || null)}
              className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-800"
            >
              <option value="">All apps ({data.apps.length})</option>
              {data.apps.map((app) => (
                <option key={app.slug} value={app.slug}>
                  {app.name}
                </option>
              ))}
            </select>

            {/* Window picker */}
            <div className="inline-flex rounded-lg border border-neutral-200 bg-neutral-100 p-0.5 text-xs">
              {WINDOWS.map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => handleWindowChange(w)}
                  className={`rounded-md px-2 py-1 font-medium transition ${
                    windowVal === w
                      ? "bg-white text-neutral-900 shadow-sm"
                      : "text-neutral-600 hover:text-neutral-900"
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => refreshHub()}
              disabled={loading}
              aria-label="Refresh metrics"
              className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <Link
              href="/check"
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-900 hover:bg-emerald-100"
            >
              <Shield className="h-3.5 w-3.5" /> Shield
            </Link>

            {data.auth.mode === "key-enforced" && (
              <button
                type="button"
                onClick={handleSignOut}
                title="Sign out"
                className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-50"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Honest status notices */}
      {data.storage.notice && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs text-amber-950">
          {data.storage.notice}
        </div>
      )}

      {/* Main Content Shell */}
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row">
        {/* Sidebar / Mobile Nav */}
        <aside className="lg:w-56 lg:shrink-0">
          <nav className="flex gap-1.5 overflow-x-auto pb-1 lg:sticky lg:top-20 lg:flex-col lg:overflow-visible">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                    active
                      ? "bg-neutral-900 text-white shadow-sm"
                      : "text-neutral-600 hover:bg-neutral-200/60 hover:text-neutral-900"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Workspace Panel */}
        <main className="min-w-0 flex-1">
          {selectedAppSlug && (
            <div className="mb-4 flex items-center justify-between rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-xs">
              <span>
                Filtered to{" "}
                <strong className="font-semibold text-neutral-900">
                  {data.apps.find((a) => a.slug === selectedAppSlug)?.name ?? selectedAppSlug}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => handleAppFilterChange(null)}
                className="font-semibold text-emerald-700 hover:underline"
              >
                Show all apps
              </button>
            </div>
          )}

          {tab === "overview" && (
            <OverviewSection
              data={data}
              onSelectApp={(s) => handleAppFilterChange(s)}
              onNavigateTab={(next) => setTab(next)}
            />
          )}
          {tab === "apps" && <AppsOffersSection data={data} onMutated={handleMutated} />}
          {tab === "links" && (
            <LinksSection
              data={data}
              selectedAppSlug={selectedAppSlug}
              onMutated={handleMutated}
            />
          )}
          {tab === "campaigns" && (
            <CampaignsCopyGateSection
              data={data}
              selectedAppSlug={selectedAppSlug}
              onMutated={handleMutated}
            />
          )}
          {tab === "guides" && (
            <SeoGuidesSection
              data={data}
              selectedAppSlug={selectedAppSlug}
              onMutated={handleMutated}
            />
          )}
          {tab === "leads" && (
            <LeadsEventsSection
              data={data}
              selectedAppSlug={selectedAppSlug}
              onMutated={handleMutated}
            />
          )}
          {tab === "integrate" && (
            <IntegrateSection data={data} selectedAppSlug={selectedAppSlug} />
          )}
        </main>
      </div>

      {/* Live Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
