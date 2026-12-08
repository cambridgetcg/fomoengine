/**
 * GET /go/[slug] — Unified branded short-link router & UTM attribution engine.
 *
 * Absorbs Signal Rig's /go/<slug> pattern across all portfolio apps:
 *  - Looks up the active short link in the hybrid PipelineStore
 *  - Increments clickCount and records a real "click" funnel event
 *  - Merges configured UTM tags with incoming query params
 *  - Redirects cleanly (307, no-store) without cookies or fingerprinting
 */
import { NextRequest, NextResponse } from "next/server";
import { buildTrackedRedirectUrl } from "@/lib/pipeline/http";
import { getPipelineStore } from "@/lib/pipeline/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const normalized = slug.trim().toLowerCase();
  const store = getPipelineStore();

  const link = await store.recordLinkClick(normalized, {
    source: req.nextUrl.searchParams.get("utm_source") || undefined,
    medium: req.nextUrl.searchParams.get("utm_medium"),
    campaign: req.nextUrl.searchParams.get("utm_campaign"),
    referrer: req.headers.get("referer")?.slice(0, 500) ?? null,
  });

  if (!link) {
    return new NextResponse(
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Link not found</title></head><body style="font-family:system-ui,sans-serif;max-width:520px;margin:4rem auto;padding:0 1.25rem;color:#171717"><h1 style="font-size:1.5rem">This link is inactive or doesn't exist.</h1><p style="color:#525252;line-height:1.6">The short link <code>/go/${normalized.replace(/[^a-z0-9-_]/g, "")}</code> is not currently active.</p><p><a href="/check" style="color:#047857">Go to the Authenticity Shield →</a></p></body></html>`,
      {
        status: 404,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        },
      },
    );
  }

  const destination = buildTrackedRedirectUrl(link, req.nextUrl);
  const res = NextResponse.redirect(destination, 307);
  res.headers.set("Cache-Control", "no-store, max-age=0");
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}
