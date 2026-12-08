/**
 * Strictly scoped operator authentication for /hub and private pipeline APIs.
 *
 * Security & PLEDGE boundary:
 *  - NEVER mounted on /check, /audit, or /api/v1/check.
 *  - In production (NODE_ENV === "production"), fails CLOSED unless HUB_OPERATOR_KEY
 *    (or FOMO_HUB_OPERATOR_KEY) is configured.
 *  - In local development (NODE_ENV !== "production"), if no operator key is set,
 *    runs in explicit "local-dev" mode so the cockpit works immediately with zero
 *    external services — and clearly discloses that status in the UI.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

export const HUB_SESSION_COOKIE = "fomo_hub_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export type OperatorAuthMode = "key-enforced" | "local-dev" | "unconfigured-production";

export interface OperatorAuthStatus {
  mode: OperatorAuthMode;
  authenticated: boolean;
  reason: string;
}

export function getOperatorKey(): string | null {
  const key = (process.env.HUB_OPERATOR_KEY || process.env.FOMO_HUB_OPERATOR_KEY || "").trim();
  return key.length > 0 ? key : null;
}

export function getOperatorAuthMode(): OperatorAuthMode {
  if (getOperatorKey()) return "key-enforced";
  if (process.env.NODE_ENV === "production") return "unconfigured-production";
  return "local-dev";
}

const encoder = new TextEncoder();

function safeEqual(a: string, b: string): boolean {
  const bufA = encoder.encode(a);
  const bufB = encoder.encode(b);
  if (bufA.byteLength !== bufB.byteLength) return false;
  return timingSafeEqual(bufA, bufB);
}

function signSessionPayload(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(`fomo-hub:${payload}`).digest("hex");
}

export function mintOperatorSessionToken(now = Date.now()): string | null {
  const secret = getOperatorKey();
  if (!secret) return null;
  const expiresAt = String(now + SESSION_TTL_MS);
  const sig = signSessionPayload(expiresAt, secret);
  return `${expiresAt}.${sig}`;
}

export function verifyOperatorSessionToken(token: string | undefined | null, now = Date.now()): boolean {
  const secret = getOperatorKey();
  if (!secret || !token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [expiresAtStr, sig] = parts;
  const expiresAt = Number(expiresAtStr);
  if (!Number.isFinite(expiresAt) || expiresAt <= now) return false;
  const expected = signSessionPayload(expiresAtStr, secret);
  return safeEqual(sig, expected);
}

export function verifyOperatorSecretCandidate(candidate: string | undefined | null): boolean {
  const secret = getOperatorKey();
  if (!secret || !candidate) return false;
  return safeEqual(candidate.trim(), secret);
}

function extractBearer(header: string | null): string | null {
  if (!header) return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

export function evaluateOperatorRequest(req: NextRequest): OperatorAuthStatus {
  const mode = getOperatorAuthMode();
  if (mode === "local-dev") {
    return {
      mode,
      authenticated: true,
      reason: "Local operator mode (HUB_OPERATOR_KEY unset in non-production).",
    };
  }
  if (mode === "unconfigured-production") {
    return {
      mode,
      authenticated: false,
      reason: "HUB_OPERATOR_KEY must be set in production to unlock /hub.",
    };
  }

  const bearer = extractBearer(req.headers.get("authorization"));
  if (bearer && verifyOperatorSecretCandidate(bearer)) {
    return { mode, authenticated: true, reason: "Authenticated via Bearer operator key." };
  }

  const cookieVal = req.cookies.get(HUB_SESSION_COOKIE)?.value;
  if (verifyOperatorSessionToken(cookieVal)) {
    return { mode, authenticated: true, reason: "Authenticated via signed operator session." };
  }

  return { mode, authenticated: false, reason: "Operator sign-in required." };
}

export function evaluateOperatorCookieValue(cookieVal: string | undefined | null): OperatorAuthStatus {
  const mode = getOperatorAuthMode();
  if (mode === "local-dev") {
    return {
      mode,
      authenticated: true,
      reason: "Local operator mode (HUB_OPERATOR_KEY unset in non-production).",
    };
  }
  if (mode === "unconfigured-production") {
    return {
      mode,
      authenticated: false,
      reason: "HUB_OPERATOR_KEY must be set in production to unlock /hub.",
    };
  }
  if (verifyOperatorSessionToken(cookieVal)) {
    return { mode, authenticated: true, reason: "Authenticated via signed operator session." };
  }
  return { mode, authenticated: false, reason: "Operator sign-in required." };
}

/**
 * Verify optional server-to-server webhook/conversion ingest key.
 * If PIPELINE_INGEST_KEY is configured, callers must provide it via
 * Authorization: Bearer <key> or x-pipeline-key header.
 * If unset in production, conversion webhooks also accept HUB_OPERATOR_KEY,
 * and otherwise fail closed so arbitrary public callers cannot forge revenue.
 */
export function verifyConversionIngestAuth(req: NextRequest): { ok: boolean; reason: string } {
  const ingestKey = (process.env.PIPELINE_INGEST_KEY || "").trim();
  const headerKey =
    extractBearer(req.headers.get("authorization")) ||
    req.headers.get("x-pipeline-key")?.trim() ||
    null;

  if (ingestKey) {
    if (headerKey && safeEqual(headerKey, ingestKey)) {
      return { ok: true, reason: "Verified via PIPELINE_INGEST_KEY." };
    }
    if (headerKey && verifyOperatorSecretCandidate(headerKey)) {
      return { ok: true, reason: "Verified via HUB_OPERATOR_KEY." };
    }
    return { ok: false, reason: "Invalid or missing PIPELINE_INGEST_KEY." };
  }

  const op = evaluateOperatorRequest(req);
  if (op.authenticated) {
    return { ok: true, reason: op.reason };
  }

  return {
    ok: false,
    reason: "Configure PIPELINE_INGEST_KEY (or send operator auth) to record conversion webhooks.",
  };
}
