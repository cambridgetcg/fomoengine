/**
 * GET /api/v1/pipeline/snippet.js?app=<slug>
 *
 * Lightweight, honest, zero-cookie attribution snippet for Yu's apps & bridge pages.
 *  - Respects navigator.doNotTrack === "1"
 *  - Sets NO cookies, stores NO fingerprints, reads NO personal text
 *  - Exposes window.FomoPipeline.track(type, extra) & captureLead(email, extra)
 *  - NEVER loaded on /check or /audit (those remain strictly zero-tracking per PLEDGE.md)
 */
import { NextRequest, NextResponse } from "next/server";
import { slugSchema } from "@/lib/pipeline/types";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const rawApp = req.nextUrl.searchParams.get("app") || "";
  const parsed = slugSchema.safeParse(rawApp);
  const appSlug = parsed.success ? parsed.data : "";
  const origin = req.nextUrl.origin;

  const js = `(function(){
  if (typeof window === "undefined") return;
  if (navigator.doNotTrack === "1" || window.doNotTrack === "1") return;
  var ORIGIN = ${JSON.stringify(origin)};
  var DEFAULT_APP = ${JSON.stringify(appSlug)};
  var q = new URLSearchParams(window.location.search || "");
  function ctx(extra) {
    extra = extra || {};
    return {
      appSlug: extra.appSlug || DEFAULT_APP,
      offerSlug: extra.offerSlug || q.get("offer") || undefined,
      linkSlug: extra.linkSlug || q.get("via") || undefined,
      source: extra.source || q.get("utm_source") || (document.referrer ? "referral" : "direct"),
      medium: extra.medium || q.get("utm_medium") || undefined,
      campaign: extra.campaign || q.get("utm_campaign") || undefined,
      path: window.location.pathname,
      referrer: document.referrer || undefined
    };
  }
  function post(path, payload) {
    if (!payload.appSlug) return Promise.resolve(null);
    return fetch(ORIGIN + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true
    }).then(function(r){ return r.json().catch(function(){ return null; }); }).catch(function(){ return null; });
  }
  window.FomoPipeline = {
    track: function(type, extra) {
      var p = ctx(extra);
      p.type = type || "view";
      return post("/api/v1/pipeline/events", p);
    },
    captureLead: function(email, extra) {
      var p = ctx(extra);
      p.email = email;
      if (extra && extra.name) p.name = extra.name;
      return post("/api/v1/pipeline/leads", p);
    }
  };
  if (DEFAULT_APP && !q.get("fomo_no_auto")) {
    window.FomoPipeline.track("view");
  }
})();`;

  return new NextResponse(js, {
    status: 200,
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
