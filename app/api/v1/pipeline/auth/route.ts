import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk } from "@/lib/api/envelope";
import {
  HUB_SESSION_COOKIE,
  evaluateOperatorRequest,
  getOperatorAuthMode,
  mintOperatorSessionToken,
  verifyOperatorSecretCandidate,
} from "@/lib/pipeline/auth";

export const runtime = "nodejs";

const loginSchema = z.object({
  key: z.string().min(1, "Operator key is required."),
});

export async function GET(req: NextRequest) {
  return jsonOk(evaluateOperatorRequest(req));
}

export async function POST(req: NextRequest) {
  const mode = getOperatorAuthMode();
  if (mode === "local-dev") {
    return jsonOk(evaluateOperatorRequest(req));
  }
  if (mode === "unconfigured-production") {
    return jsonError(
      "HUB_NOT_CONFIGURED",
      "Set HUB_OPERATOR_KEY in the deployment environment before signing in.",
      503,
    );
  }

  let key: string;
  try {
    const parsed = loginSchema.parse(await req.json());
    key = parsed.key;
  } catch {
    return jsonError("INVALID_INPUT", "Provide an operator key.", 400);
  }

  if (!verifyOperatorSecretCandidate(key)) {
    return jsonError("INVALID_CREDENTIALS", "Operator key did not match.", 401);
  }

  const token = mintOperatorSessionToken();
  if (!token) {
    return jsonError("HUB_NOT_CONFIGURED", "Could not mint operator session.", 503);
  }

  const res = jsonOk({
    mode,
    authenticated: true,
    reason: "Signed in.",
  });
  res.cookies.set(HUB_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}

export async function DELETE() {
  const res = jsonOk({ signedOut: true });
  res.cookies.set(HUB_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}
