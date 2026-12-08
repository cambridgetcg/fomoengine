import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk } from "@/lib/api/envelope";
import { requireOperator } from "@/lib/pipeline/http";
import { getPipelineStore } from "@/lib/pipeline/store";
import { createAppSchema } from "@/lib/pipeline/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = requireOperator(req);
  if (!auth.ok) return auth.response;
  const snapshot = await getPipelineStore().getSnapshot();
  return jsonOk({ apps: snapshot.apps });
}

export async function POST(req: NextRequest) {
  const auth = requireOperator(req);
  if (!auth.ok) return auth.response;

  try {
    const parsed = createAppSchema.parse(await req.json());
    const store = getPipelineStore();
    const app = await store.createApp(parsed);

    // Automatically create a starter /go/<slug> link if not taken so the app is immediately routable.
    const existingLink = await store.getLink(app.slug);
    let starterLink = null;
    if (!existingLink) {
      starterLink = await store.createLink({
        slug: app.slug,
        appSlug: app.slug,
        label: `${app.name} Primary Route`,
        destinationUrl: app.primaryUrl,
        channel: "direct",
        utmSource: "fomoengine",
        utmMedium: "hub",
        utmCampaign: `${app.slug}-launch`,
      });
    }

    return jsonOk({ app, starterLink }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return jsonError("INVALID_INPUT", err.issues[0]?.message ?? "Invalid app details.", 400);
    }
    const msg = err instanceof Error ? err.message : "Could not create app.";
    if (msg.startsWith("CONFLICT:") || msg.includes("Unique constraint")) {
      return jsonError("CONFLICT", msg.replace(/^CONFLICT:/, ""), 409);
    }
    return jsonError("APP_CREATE_FAILED", msg, 500);
  }
}
