import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk } from "@/lib/api/envelope";
import { checkRateLimit, clientIp } from "@/lib/middleware/rate-limit";
import { forwardCapturedLead } from "@/lib/pipeline/forward";
import { corsPreflight, requireOperator, withCors } from "@/lib/pipeline/http";
import { getPipelineStore } from "@/lib/pipeline/store";
import { captureLeadSchema } from "@/lib/pipeline/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function csvCell(val: string | null | undefined): string {
  const s = (val ?? "").replace(/\r?\n/g, " ");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function OPTIONS() {
  return corsPreflight();
}

export async function GET(req: NextRequest) {
  const auth = requireOperator(req);
  if (!auth.ok) return auth.response;

  const appSlug = req.nextUrl.searchParams.get("app")?.trim() || null;
  const format = req.nextUrl.searchParams.get("format")?.trim().toLowerCase();
  const snapshot = await getPipelineStore().getSnapshot();
  const leads = appSlug ? snapshot.leads.filter((l) => l.appSlug === appSlug) : snapshot.leads;

  if (format === "csv") {
    const header = [
      "id",
      "createdAt",
      "appSlug",
      "offerSlug",
      "email",
      "name",
      "status",
      "source",
      "medium",
      "campaign",
      "linkSlug",
      "forwardedTo",
    ].join(",");
    const rows = leads.map((l) =>
      [
        l.id,
        l.createdAt,
        l.appSlug,
        l.offerSlug,
        l.email,
        l.name,
        l.status,
        l.source,
        l.medium,
        l.campaign,
        l.linkSlug,
        l.forwardedTo,
      ]
        .map(csvCell)
        .join(","),
    );
    const body = [header, ...rows].join("\n");
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="fomoengine-leads-${appSlug || "all"}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  return jsonOk({ leads, total: leads.length });
}

export async function POST(req: NextRequest) {
  const ip = clientIp(req.headers);
  const rl = checkRateLimit(`pipeline:leads:${ip}`, 25, 60_000);
  if (!rl.ok) {
    return withCors(jsonError("RATE_LIMITED", "Too many signups from this IP. Please try again shortly.", 429));
  }

  try {
    const parsed = captureLeadSchema.parse(await req.json());
    const store = getPipelineStore();
    const app = await store.getApp(parsed.appSlug);
    if (!app) {
      return withCors(jsonError("UNKNOWN_APP", `Unknown app "${parsed.appSlug}".`, 404));
    }

    const { lead, created } = await store.captureLead(parsed);

    let forwardedTo = lead.forwardedTo;
    if (created) {
      const fwd = await forwardCapturedLead(lead, app);
      if (fwd.forwardedTo) {
        forwardedTo = fwd.forwardedTo;
        await store.updateLeadForwarding(lead.id, fwd.forwardedTo);
      }
    }

    return withCors(
      jsonOk(
        {
          id: lead.id,
          appSlug: lead.appSlug,
          offerSlug: lead.offerSlug,
          created,
          forwardedTo,
          message: created
            ? "You're on the list. No dark patterns, no spam."
            : "You're already on this list.",
        },
        { status: created ? 201 : 200 },
      ),
    );
  } catch (err) {
    if (err instanceof z.ZodError) {
      return withCors(jsonError("INVALID_INPUT", err.issues[0]?.message ?? "Please enter a valid email.", 400));
    }
    return withCors(jsonError("LEAD_CAPTURE_FAILED", "Could not save your request right now.", 500));
  }
}
