/**
 * Optional outbound lead forwarding (Beehiiv API or custom webhook).
 *
 * Honesty & resilience:
 *  - Only executes when env vars are explicitly configured.
 *  - Never blocks local lead persistence if an external email provider fails.
 *  - Returns a factual label ("beehiiv", "webhook", "beehiiv+webhook", or null)
 *    describing what actually succeeded.
 */
import type { PipelineAppRecord, PipelineLeadRecord } from "./types";

export interface ForwardLeadResult {
  forwardedTo: string | null;
  errors: string[];
}

export function getForwardingConfigStatus(): {
  beehiivConfigured: boolean;
  webhookConfigured: boolean;
} {
  return {
    beehiivConfigured: Boolean(process.env.BEEHIIV_API_KEY?.trim() && process.env.BEEHIIV_PUBLICATION_ID?.trim()),
    webhookConfigured: Boolean(process.env.PIPELINE_LEAD_WEBHOOK_URL?.trim()),
  };
}

export async function forwardCapturedLead(
  lead: PipelineLeadRecord,
  app: PipelineAppRecord | undefined,
): Promise<ForwardLeadResult> {
  const succeeded: string[] = [];
  const errors: string[] = [];

  const beehiivKey = process.env.BEEHIIV_API_KEY?.trim();
  const beehiivPub = process.env.BEEHIIV_PUBLICATION_ID?.trim();
  if (beehiivKey && beehiivPub) {
    try {
      const res = await fetch(
        `https://api.beehiiv.com/v2/publications/${encodeURIComponent(beehiivPub)}/subscriptions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${beehiivKey}`,
          },
          body: JSON.stringify({
            email: lead.email,
            reactivate_existing: false,
            send_welcome_email: true,
            utm_source: lead.source,
            utm_medium: lead.medium || "fomoengine-hub",
            utm_campaign: lead.campaign || lead.offerSlug || lead.appSlug,
            referring_site: app?.primaryUrl || undefined,
            custom_fields: [
              { name: "app_slug", value: lead.appSlug },
              ...(app?.beehiivTag ? [{ name: "tag", value: app.beehiivTag }] : []),
            ],
          }),
          signal: AbortSignal.timeout(5000),
        },
      );
      if (res.ok) {
        succeeded.push("beehiiv");
      } else {
        errors.push(`beehiiv HTTP ${res.status}`);
      }
    } catch (err) {
      errors.push(`beehiiv: ${err instanceof Error ? err.message : "request failed"}`);
    }
  }

  const webhookUrl = process.env.PIPELINE_LEAD_WEBHOOK_URL?.trim();
  if (webhookUrl) {
    try {
      const parsed = new URL(webhookUrl);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        const res = await fetch(webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            event: "pipeline.lead.captured",
            lead,
            app: app ? { slug: app.slug, name: app.name, beehiivTag: app.beehiivTag } : null,
          }),
          signal: AbortSignal.timeout(5000),
        });
        if (res.ok) {
          succeeded.push("webhook");
        } else {
          errors.push(`webhook HTTP ${res.status}`);
        }
      }
    } catch (err) {
      errors.push(`webhook: ${err instanceof Error ? err.message : "request failed"}`);
    }
  }

  return {
    forwardedTo: succeeded.length > 0 ? succeeded.join("+") : null,
    errors,
  };
}
