/**
 * Cryptographically verified provider webhook adapters for Stripe, Shopify, and Polar.
 *
 * Design rules:
 *  - Pure Node `node:crypto` — zero extra SDK dependencies.
 *  - Fail-honest: if a provider's webhook secret env var is unset, the route returns 501
 *    ("not configured") instead of silently accepting unsigned requests.
 *  - Timing-safe HMAC comparisons and replay timestamp windows (Stripe & Polar: 5 min).
 *  - Every normalized conversion carries a deterministic `externalId` so provider
 *    webhook retries are idempotent and never double-count revenue.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { slugSchema } from "./types";

const encoder = new TextEncoder();
const MAX_REPLAY_AGE_SEC = 300;

export interface NormalizedProviderConversion {
  provider: "stripe" | "shopify" | "polar";
  eventType: string;
  externalId: string;
  appSlug: string;
  offerSlug: string | null;
  email: string | null;
  valueCents: number;
  currency: string;
  source: string;
  campaign: string | null;
  metadata: Record<string, unknown>;
}

export type WebhookParseOutcome =
  | { kind: "conversion"; data: NormalizedProviderConversion }
  | { kind: "ignored"; eventType: string; reason: string }
  | { kind: "invalid-signature"; reason: string }
  | { kind: "invalid-payload"; reason: string };

function safeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.byteLength !== b.byteLength) return false;
  return timingSafeEqual(a, b);
}

function safeEqualText(a: string, b: string): boolean {
  return safeEqualBytes(encoder.encode(a), encoder.encode(b));
}

function cleanSlug(candidate: unknown, fallback: string): string {
  if (typeof candidate === "string") {
    const parsed = slugSchema.safeParse(candidate);
    if (parsed.success) return parsed.data;
  }
  return fallback;
}

function cleanOptionalSlug(candidate: unknown): string | null {
  if (typeof candidate !== "string") return null;
  const parsed = slugSchema.safeParse(candidate);
  return parsed.success ? parsed.data : null;
}

function cleanEmail(candidate: unknown): string | null {
  if (typeof candidate !== "string") return null;
  const v = candidate.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? v : null;
}

function cleanCurrency(candidate: unknown, fallback = "USD"): string {
  if (typeof candidate === "string" && candidate.trim().length >= 3) {
    return candidate.trim().toUpperCase().slice(0, 6);
  }
  return fallback;
}

export function getProviderWebhookStatus(): {
  stripeConfigured: boolean;
  shopifyConfigured: boolean;
  polarConfigured: boolean;
  ingestKeyConfigured: boolean;
} {
  return {
    stripeConfigured: Boolean(process.env.STRIPE_WEBHOOK_SECRET?.trim()),
    shopifyConfigured: Boolean(process.env.SHOPIFY_WEBHOOK_SECRET?.trim()),
    polarConfigured: Boolean(process.env.POLAR_WEBHOOK_SECRET?.trim()),
    ingestKeyConfigured: Boolean(process.env.PIPELINE_INGEST_KEY?.trim()),
  };
}

// ── Stripe (`Stripe-Signature: t=...,v1=...`) ──────────────────────────────

export function verifyStripeSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string,
  nowSec = Math.floor(Date.now() / 1000),
): { ok: boolean; reason?: string } {
  if (!signatureHeader) return { ok: false, reason: "Missing Stripe-Signature header." };
  let timestamp: number | null = null;
  const signatures: string[] = [];

  for (const part of signatureHeader.split(",")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k === "t") {
      const n = Number(v);
      if (Number.isFinite(n)) timestamp = n;
    } else if (k === "v1" && v) {
      signatures.push(v);
    }
  }

  if (timestamp === null || signatures.length === 0) {
    return { ok: false, reason: "Malformed Stripe-Signature header." };
  }
  if (Math.abs(nowSec - timestamp) > MAX_REPLAY_AGE_SEC) {
    return { ok: false, reason: "Stripe webhook timestamp outside 5-minute replay window." };
  }

  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
  const matched = signatures.some((sig) => safeEqualText(sig, expected));
  return matched ? { ok: true } : { ok: false, reason: "Stripe signature mismatch." };
}

export function parseStripeWebhook(
  rawBody: string,
  headers: Headers,
  secret: string,
  options?: { defaultAppSlug?: string; nowSec?: number },
): WebhookParseOutcome {
  const sig = verifyStripeSignature(rawBody, headers.get("stripe-signature"), secret, options?.nowSec);
  if (!sig.ok) return { kind: "invalid-signature", reason: sig.reason || "Invalid Stripe signature." };

  let event: Record<string, unknown>;
  try {
    event = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return { kind: "invalid-payload", reason: "Invalid JSON payload." };
  }

  const eventType = typeof event.type === "string" ? event.type : "unknown";
  const eventId = typeof event.id === "string" ? event.id : "";
  const obj = (event.data as { object?: Record<string, unknown> } | undefined)?.object;
  if (!eventId || !obj || typeof obj !== "object") {
    return { kind: "invalid-payload", reason: "Missing Stripe event id or data.object." };
  }

  const fallbackApp = cleanSlug(
    options?.defaultAppSlug ?? process.env.STRIPE_DEFAULT_APP_SLUG,
    "agenttool",
  );
  const meta = (obj.metadata as Record<string, unknown> | undefined) ?? {};

  if (eventType === "checkout.session.completed") {
    const paymentStatus = typeof obj.payment_status === "string" ? obj.payment_status : "paid";
    if (paymentStatus !== "paid" && paymentStatus !== "no_payment_required") {
      return { kind: "ignored", eventType, reason: `Payment status is "${paymentStatus}", not paid.` };
    }
    const customerDetails = (obj.customer_details as Record<string, unknown> | undefined) ?? {};
    return {
      kind: "conversion",
      data: {
        provider: "stripe",
        eventType,
        externalId: `stripe:${eventId}`,
        appSlug: cleanSlug(meta.appSlug ?? meta.app_slug, fallbackApp),
        offerSlug: cleanOptionalSlug(meta.offerSlug ?? meta.offer_slug),
        email: cleanEmail(customerDetails.email ?? obj.customer_email),
        valueCents: Math.max(0, Math.round(Number(obj.amount_total) || 0)),
        currency: cleanCurrency(obj.currency, "USD"),
        source: typeof meta.utm_source === "string" && meta.utm_source ? meta.utm_source : "stripe",
        campaign: typeof meta.utm_campaign === "string" ? meta.utm_campaign : null,
        metadata: { stripeEventId: eventId, sessionId: obj.id ?? null },
      },
    };
  }

  if (eventType === "invoice.paid") {
    const subDetails = (obj.subscription_details as { metadata?: Record<string, unknown> } | undefined)?.metadata ?? {};
    const mergedMeta = { ...subDetails, ...meta };
    return {
      kind: "conversion",
      data: {
        provider: "stripe",
        eventType,
        externalId: `stripe:${eventId}`,
        appSlug: cleanSlug(mergedMeta.appSlug ?? mergedMeta.app_slug, fallbackApp),
        offerSlug: cleanOptionalSlug(mergedMeta.offerSlug ?? mergedMeta.offer_slug),
        email: cleanEmail(obj.customer_email),
        valueCents: Math.max(0, Math.round(Number(obj.amount_paid) || 0)),
        currency: cleanCurrency(obj.currency, "USD"),
        source: typeof mergedMeta.utm_source === "string" && mergedMeta.utm_source ? mergedMeta.utm_source : "stripe",
        campaign: typeof mergedMeta.utm_campaign === "string" ? mergedMeta.utm_campaign : null,
        metadata: { stripeEventId: eventId, invoiceId: obj.id ?? null },
      },
    };
  }

  return { kind: "ignored", eventType, reason: `Stripe event "${eventType}" does not represent a paid conversion.` };
}

// ── Shopify (`X-Shopify-Hmac-Sha256` base64 HMAC-SHA256) ───────────────────

export function verifyShopifySignature(
  rawBody: string,
  hmacHeader: string | null,
  secret: string,
): { ok: boolean; reason?: string } {
  if (!hmacHeader) return { ok: false, reason: "Missing X-Shopify-Hmac-Sha256 header." };
  const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest("base64");
  return safeEqualText(hmacHeader.trim(), expected)
    ? { ok: true }
    : { ok: false, reason: "Shopify HMAC signature mismatch." };
}

export function parseShopifyWebhook(
  rawBody: string,
  headers: Headers,
  secret: string,
  options?: { defaultAppSlug?: string },
): WebhookParseOutcome {
  const sig = verifyShopifySignature(rawBody, headers.get("x-shopify-hmac-sha256"), secret);
  if (!sig.ok) return { kind: "invalid-signature", reason: sig.reason || "Invalid Shopify signature." };

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return { kind: "invalid-payload", reason: "Invalid JSON payload." };
  }

  const topic = (headers.get("x-shopify-topic") || "orders/paid").trim().toLowerCase();
  const webhookId = headers.get("x-shopify-webhook-id")?.trim();
  const shopDomain = headers.get("x-shopify-shop-domain")?.trim() || null;
  const fallbackApp = cleanSlug(
    options?.defaultAppSlug ?? process.env.SHOPIFY_DEFAULT_APP_SLUG,
    "rewardspro",
  );

  if (topic === "orders/paid") {
    const orderId = String(payload.id ?? webhookId ?? "");
    if (!orderId) return { kind: "invalid-payload", reason: "Missing Shopify order id." };
    const totalFloat = Number(payload.total_price ?? payload.current_total_price ?? 0);
    const customer = (payload.customer as Record<string, unknown> | undefined) ?? {};
    return {
      kind: "conversion",
      data: {
        provider: "shopify",
        eventType: topic,
        externalId: `shopify:order:${orderId}`,
        appSlug: fallbackApp,
        offerSlug: null,
        email: cleanEmail(payload.email ?? payload.contact_email ?? customer.email),
        valueCents: Number.isFinite(totalFloat) ? Math.max(0, Math.round(totalFloat * 100)) : 0,
        currency: cleanCurrency(payload.currency, "USD"),
        source: shopDomain || "shopify",
        campaign: typeof payload.referring_site === "string" ? payload.referring_site.slice(0, 120) : null,
        metadata: { shopDomain, orderNumber: payload.order_number ?? null, webhookId: webhookId ?? null },
      },
    };
  }

  if (topic === "app_subscriptions/update") {
    const sub = (payload.app_subscription as Record<string, unknown> | undefined) ?? payload;
    const status = String(sub.status ?? "").toUpperCase();
    if (status !== "ACTIVE") {
      return { kind: "ignored", eventType: topic, reason: `Subscription status is "${status}", not ACTIVE.` };
    }
    const subId = String(sub.admin_graphql_api_id ?? sub.id ?? webhookId ?? "");
    if (!subId) return { kind: "invalid-payload", reason: "Missing Shopify subscription id." };
    const priceFloat = Number(sub.price ?? 0);
    return {
      kind: "conversion",
      data: {
        provider: "shopify",
        eventType: topic,
        externalId: `shopify:sub:${subId}`,
        appSlug: fallbackApp,
        offerSlug: "rewardspro-loyalty",
        email: cleanEmail(sub.email),
        valueCents: Number.isFinite(priceFloat) ? Math.max(0, Math.round(priceFloat * 100)) : 0,
        currency: cleanCurrency(sub.currency, "USD"),
        source: shopDomain || "shopify-app-store",
        campaign: typeof sub.name === "string" ? sub.name.slice(0, 120) : null,
        metadata: { shopDomain, planName: sub.name ?? null, webhookId: webhookId ?? null },
      },
    };
  }

  return { kind: "ignored", eventType: topic, reason: `Shopify topic "${topic}" is not mapped to a paid conversion.` };
}

// ── Polar / Standard Webhooks (`webhook-id`, `webhook-timestamp`, `webhook-signature`) ──

export function verifyStandardWebhookSignature(
  rawBody: string,
  headers: Headers,
  secret: string,
  nowSec = Math.floor(Date.now() / 1000),
): { ok: boolean; webhookId?: string; reason?: string } {
  const webhookId = headers.get("webhook-id")?.trim();
  const timestampStr = headers.get("webhook-timestamp")?.trim();
  const sigHeader = headers.get("webhook-signature")?.trim();
  if (!webhookId || !timestampStr || !sigHeader) {
    return { ok: false, reason: "Missing Standard Webhooks headers (webhook-id/timestamp/signature)." };
  }

  const timestamp = Number(timestampStr);
  if (!Number.isFinite(timestamp) || Math.abs(nowSec - timestamp) > MAX_REPLAY_AGE_SEC) {
    return { ok: false, reason: "Polar webhook timestamp outside 5-minute replay window." };
  }

  // Standard Webhooks secrets may carry `whsec_` prefix with base64 body, or raw UTF-8 string.
  const keyBytes = Uint8Array.from(
    secret.startsWith("whsec_")
      ? Buffer.from(secret.slice("whsec_".length), "base64")
      : encoder.encode(secret),
  );

  const expected = createHmac("sha256", keyBytes)
    .update(`${webhookId}.${timestampStr}.${rawBody}`, "utf8")
    .digest("base64");

  const candidates = sigHeader
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.startsWith("v1,"))
    .map((token) => token.slice(3));

  if (candidates.length === 0) {
    return { ok: false, reason: "No v1 signature found in webhook-signature header." };
  }

  const matched = candidates.some((c) => safeEqualText(c, expected));
  return matched ? { ok: true, webhookId } : { ok: false, reason: "Polar webhook signature mismatch." };
}

export function parsePolarWebhook(
  rawBody: string,
  headers: Headers,
  secret: string,
  options?: { defaultAppSlug?: string; nowSec?: number },
): WebhookParseOutcome {
  const sig = verifyStandardWebhookSignature(rawBody, headers, secret, options?.nowSec);
  if (!sig.ok) return { kind: "invalid-signature", reason: sig.reason || "Invalid Polar signature." };

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return { kind: "invalid-payload", reason: "Invalid JSON payload." };
  }

  const eventType = typeof payload.type === "string" ? payload.type : "unknown";
  const data = (payload.data as Record<string, unknown> | undefined) ?? {};
  const meta = (data.metadata as Record<string, unknown> | undefined) ?? {};
  const customer = (data.customer as Record<string, unknown> | undefined) ?? {};
  const fallbackApp = cleanSlug(
    options?.defaultAppSlug ?? process.env.POLAR_DEFAULT_APP_SLUG,
    "mindicraft",
  );

  if (eventType === "order.paid" || eventType === "order.created" || eventType === "subscription.active") {
    const extId = String(data.id ?? sig.webhookId ?? "");
    if (!extId) return { kind: "invalid-payload", reason: "Missing Polar order/subscription id." };
    const amountCents = Math.max(
      0,
      Math.round(Number(data.net_amount ?? data.total_amount ?? data.amount ?? 0) || 0),
    );
    return {
      kind: "conversion",
      data: {
        provider: "polar",
        eventType,
        externalId: `polar:${eventType}:${extId}`,
        appSlug: cleanSlug(meta.appSlug ?? meta.app_slug, fallbackApp),
        offerSlug: cleanOptionalSlug(meta.offerSlug ?? meta.offer_slug),
        email: cleanEmail(customer.email ?? data.customer_email ?? data.email),
        valueCents: amountCents,
        currency: cleanCurrency(data.currency, "USD"),
        source: typeof meta.utm_source === "string" && meta.utm_source ? meta.utm_source : "polar",
        campaign: typeof meta.utm_campaign === "string" ? meta.utm_campaign : null,
        metadata: { polarId: extId, productId: data.product_id ?? null, webhookId: sig.webhookId ?? null },
      },
    };
  }

  return { kind: "ignored", eventType, reason: `Polar event "${eventType}" is not mapped to a paid conversion.` };
}
