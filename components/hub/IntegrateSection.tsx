"use client";

import { useState } from "react";
import { Check, Copy, Database, Download, ShieldCheck, Webhook } from "lucide-react";
import type { HubPayload } from "./types";

interface IntegrateSectionProps {
  data: HubPayload;
  selectedAppSlug: string | null;
}

export function IntegrateSection({ data, selectedAppSlug }: IntegrateSectionProps) {
  const [targetApp, setTargetApp] = useState(
    selectedAppSlug || data.apps[0]?.slug || "agenttool",
  );
  const [copiedBlock, setCopiedBlock] = useState<string | null>(null);

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://fomoengine.io";

  const scriptSnippet = `<script src="${origin}/api/v1/pipeline/snippet.js?app=${targetApp}" defer></script>`;
  const customCallSnippet = `// Track explicit signup or capture a lead from ${targetApp}
window.FomoPipeline?.track("signup", { campaign: "launch-week" });
window.FomoPipeline?.captureLead("founder@example.com", { offerSlug: "${targetApp}" });`;

  const conversionWebhookSnippet = `curl -X POST ${origin}/api/v1/pipeline/webhooks/conversion \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer $PIPELINE_INGEST_KEY" \\
  -d '{
    "appSlug": "${targetApp}",
    "email": "customer@example.com",
    "valueCents": 2900,
    "currency": "USD",
    "provider": "stripe",
    "source": "hackernews",
    "externalId": "evt_example_001"
  }'`;

  function copy(id: string, text: string) {
    void navigator.clipboard.writeText(text);
    setCopiedBlock(id);
    setTimeout(() => setCopiedBlock(null), 1800);
  }

  return (
    <div className="space-y-6">
      {/* Diagnostics Row */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-neutral-200 bg-white p-5">
          <div className="flex items-center gap-2 text-neutral-900">
            <Database className="h-4 w-4 text-emerald-700" />
            <h3 className="text-sm font-semibold">Storage Backend</h3>
          </div>
          <p className="mt-2 font-mono text-xs font-semibold text-neutral-900">
            mode: {data.storage.mode}
          </p>
          <p className="mt-1 break-all text-xs text-neutral-500">{data.storage.location}</p>
          {data.storage.notice && (
            <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">
              {data.storage.notice}
            </p>
          )}
          <a
            href="/api/v1/pipeline/export"
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-neutral-50 px-3 py-1.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-100"
          >
            <Download className="h-3.5 w-3.5" /> Export JSON Backup
          </a>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5">
          <div className="flex items-center gap-2 text-neutral-900">
            <Webhook className="h-4 w-4 text-emerald-700" />
            <h3 className="text-sm font-semibold">Lead Forwarding</h3>
          </div>
          <ul className="mt-2 space-y-1.5 text-xs text-neutral-700">
            <li>
              Beehiiv API:{" "}
              <strong>{data.forwarding.beehiivConfigured ? "Configured" : "Not configured"}</strong>
            </li>
            <li>
              Custom webhook:{" "}
              <strong>{data.forwarding.webhookConfigured ? "Configured" : "Not configured"}</strong>
            </li>
            <li className="text-neutral-500">
              All leads persist locally/Postgres regardless of external forwarding.
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5">
          <div className="flex items-center gap-2 text-emerald-950">
            <ShieldCheck className="h-4 w-4 text-emerald-700" />
            <h3 className="text-sm font-semibold">PLEDGE.md Isolation</h3>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-emerald-900/90">
            <code className="font-mono">/check</code>, <code className="font-mono">/audit</code>, and{" "}
            <code className="font-mono">/api/v1/check</code> never load this snippet, cookies, or hub storage.
            All tracking stays strictly inside opted-in apps, <code className="font-mono">/go/</code>, and{" "}
            <code className="font-mono">/offers/</code>.
          </p>
        </div>
      </div>

      {/* Provider Revenue Webhook Adapters */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-neutral-900">
              Provider Revenue Webhooks (Signature-Verified &amp; Idempotent)
            </h2>
            <p className="text-xs text-neutral-500">
              Point Stripe, Shopify, or Polar straight here to log paid conversions and mark matching leads converted automatically. Unconfigured routes fail honestly with HTTP 501.
            </p>
          </div>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {[
            {
              id: "wh-stripe",
              name: "Stripe",
              path: "/api/v1/pipeline/webhooks/stripe",
              env: "STRIPE_WEBHOOK_SECRET",
              events: "checkout.session.completed · invoice.paid",
              ready: data.webhooks.stripeConfigured,
            },
            {
              id: "wh-shopify",
              name: "Shopify (RewardsPro / TCG)",
              path: "/api/v1/pipeline/webhooks/shopify",
              env: "SHOPIFY_WEBHOOK_SECRET",
              events: "orders/paid · app_subscriptions/update",
              ready: data.webhooks.shopifyConfigured,
            },
            {
              id: "wh-polar",
              name: "Polar / Merchant of Record",
              path: "/api/v1/pipeline/webhooks/polar",
              env: "POLAR_WEBHOOK_SECRET",
              events: "order.paid · subscription.active",
              ready: data.webhooks.polarConfigured,
            },
          ].map((wh) => {
            const fullUrl = `${origin}${wh.path}`;
            return (
              <div key={wh.id} className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-neutral-900">{wh.name}</p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                      wh.ready
                        ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border border-neutral-200 bg-white text-neutral-500"
                    }`}
                  >
                    {wh.ready ? "Configured" : "501 · Unset"}
                  </span>
                </div>
                <p className="mt-1.5 break-all font-mono text-[11px] text-neutral-700">{wh.path}</p>
                <p className="mt-1 text-[11px] text-neutral-500">{wh.events}</p>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-neutral-600">
                    {wh.env}
                  </code>
                  <button
                    type="button"
                    onClick={() => copy(wh.id, fullUrl)}
                    className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-white px-2 py-1 text-[11px] font-medium text-neutral-700 hover:bg-neutral-50"
                  >
                    {copiedBlock === wh.id ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-600" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Copy URL
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* App Wiring Snippets */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-neutral-900">Wire Any App to FOMO Engine</h2>
            <p className="text-xs text-neutral-500">
              Zero cookies · respects Do Not Track · CORS-enabled · takes 30 seconds per app
            </p>
          </div>
          <select
            value={targetApp}
            onChange={(e) => setTargetApp(e.target.value)}
            className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm font-medium text-neutral-900"
          >
            {data.apps.map((a) => (
              <option key={a.slug} value={a.slug}>
                {a.name} ({a.slug})
              </option>
            ))}
          </select>
        </div>

        <div className="mt-5 space-y-5">
          {[
            {
              id: "script",
              title: "1. Drop-in attribution snippet (auto-tracks page views + UTM params)",
              code: scriptSnippet,
            },
            {
              id: "js",
              title: "2. Track signups & capture emails from your app UI",
              code: customCallSnippet,
            },
            {
              id: "webhook",
              title: "3. Server-to-server conversion & revenue webhook (Stripe / Polar / Paddle / Shopify)",
              code: conversionWebhookSnippet,
            },
          ].map((block) => (
            <div key={block.id}>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-neutral-800">{block.title}</p>
                <button
                  type="button"
                  onClick={() => copy(block.id, block.code)}
                  className="inline-flex items-center gap-1 rounded-md border border-neutral-200 px-2 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
                >
                  {copiedBlock === block.id ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> Copy
                    </>
                  )}
                </button>
              </div>
              <pre className="overflow-x-auto rounded-xl bg-neutral-900 p-4 text-xs leading-relaxed text-neutral-100">
                <code>{block.code}</code>
              </pre>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
