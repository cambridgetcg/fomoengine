import type { PortfolioAnalytics } from "@/lib/pipeline/analytics";
import type { OperatorAuthStatus } from "@/lib/pipeline/auth";
import type { SeoGuideRecord } from "@/lib/seo/types";
import type {
  PipelineAppRecord,
  PipelineCampaignRecord,
  PipelineEventRecord,
  PipelineLeadRecord,
  PipelineLinkRecord,
  PipelineOfferRecord,
  StorageDiagnostics,
} from "@/lib/pipeline/types";

export interface HubPayload {
  auth: OperatorAuthStatus;
  storage: StorageDiagnostics;
  forwarding: {
    beehiivConfigured: boolean;
    webhookConfigured: boolean;
  };
  webhooks: {
    stripeConfigured: boolean;
    shopifyConfigured: boolean;
    polarConfigured: boolean;
    ingestKeyConfigured: boolean;
  };
  lastEventByApp: Record<string, string | null>;
  analytics: PortfolioAnalytics;
  apps: PipelineAppRecord[];
  offers: PipelineOfferRecord[];
  links: PipelineLinkRecord[];
  campaigns: PipelineCampaignRecord[];
  guides: SeoGuideRecord[];
  leads: PipelineLeadRecord[];
  totalLeadCount: number;
  recentEvents: PipelineEventRecord[];
}

export type HubTab =
  | "overview"
  | "apps"
  | "links"
  | "campaigns"
  | "guides"
  | "leads"
  | "integrate";

export function formatMoney(cents: number, currency = "GBP"): string {
  const symbol = currency === "USD" ? "$" : currency === "EUR" ? "€" : "£";
  const amount = cents / 100;
  return `${symbol}${amount.toLocaleString("en-GB", {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatPercent(ratio: number | null): string {
  if (ratio === null) return "—";
  return `${(ratio * 100).toFixed(1)}%`;
}

export function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-GB", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}
