import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/api/envelope";
import { evaluateOperatorRequest, type OperatorAuthStatus } from "./auth";
import type { PipelineLinkRecord } from "./types";

export const PUBLIC_INGEST_CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Pipeline-Key",
  "Access-Control-Max-Age": "86400",
};

export function withCors(res: NextResponse): NextResponse {
  for (const [k, v] of Object.entries(PUBLIC_INGEST_CORS_HEADERS)) {
    res.headers.set(k, v);
  }
  return res;
}

export function corsPreflight(): NextResponse {
  return new NextResponse(null, { status: 204, headers: PUBLIC_INGEST_CORS_HEADERS });
}

export function requireOperator(
  req: NextRequest,
): { ok: true; status: OperatorAuthStatus } | { ok: false; response: NextResponse } {
  const status = evaluateOperatorRequest(req);
  if (status.authenticated) {
    return { ok: true, status };
  }
  const httpStatus = status.mode === "unconfigured-production" ? 503 : 401;
  const code = status.mode === "unconfigured-production" ? "HUB_NOT_CONFIGURED" : "UNAUTHORIZED";
  return {
    ok: false,
    response: jsonError(code, status.reason, httpStatus),
  };
}

/**
 * Resolve a short-link destination URL and merge default UTM parameters with
 * any incoming query parameters (incoming query overrides defaults except link_slug).
 */
export function buildTrackedRedirectUrl(
  link: PipelineLinkRecord,
  requestUrl: URL,
): string {
  const target = link.destinationUrl.startsWith("/")
    ? new URL(link.destinationUrl, requestUrl.origin)
    : new URL(link.destinationUrl);

  const defaults: Record<string, string | null> = {
    utm_source: link.utmSource,
    utm_medium: link.utmMedium,
    utm_campaign: link.utmCampaign,
    utm_content: link.utmContent,
    via: link.slug,
  };

  for (const [key, value] of Object.entries(defaults)) {
    if (value && !target.searchParams.has(key)) {
      target.searchParams.set(key, value);
    }
  }

  // Forward incoming UTM / ref params cleanly.
  requestUrl.searchParams.forEach((value, key) => {
    if (key.startsWith("utm_") || key === "ref") {
      target.searchParams.set(key, value);
    }
  });

  return target.toString();
}
