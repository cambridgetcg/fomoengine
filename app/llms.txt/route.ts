import { NextResponse } from "next/server";
import { getPipelineStore } from "@/lib/pipeline/store";
import { resolveGuideCanonicalUrl } from "@/lib/seo/jsonld";
import { getProductSeoPolicy } from "@/lib/seo/policies";
import { SITE_URL } from "@/lib/site";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const store = getPipelineStore();
  const snapshot = await store.getSnapshot();
  const published = snapshot.guides.filter((g) => g.status === "published");
  const appMap = new Map(snapshot.apps.map((a) => [a.slug, a]));

  const byApp = new Map<string, typeof published>();
  for (const g of published) {
    const list = byApp.get(g.appSlug) ?? [];
    list.push(g);
    byApp.set(g.appSlug, list);
  }

  const lines: string[] = [
    "# FOMOengine — Attention Lab & Product How-To Guides",
    "",
    "> Free public Attention Lab and Authenticity Shield dark-pattern checker, alongside code-verified operational how-to guides for RewardsPro, TaxSorted, Cambridge TCG, and AgentTool.",
    "",
    "## Attention Lab & Authenticity Shield (free forever, zero tracking)",
    "",
    `- [Home](${SITE_URL}/): The Attention Lab overview.`,
    `- [Mechanism Atlas](${SITE_URL}/atlas): Evidence-backed attention mechanisms with citations and limits.`,
    `- [Authenticity Shield Checker](${SITE_URL}/check): Free dark-pattern and pressure-tactic decoder.`,
    `- [Strategy Lab](${SITE_URL}/lab): Deterministic, single-variable honest experiment briefs.`,
    `- [Guides Hub](${SITE_URL}/guides): All product how-to guides and operational walkthroughs.`,
    "",
  ];

  const orderedApps = [...byApp.keys()].sort((a, b) => {
    if (a === "rewardspro") return -1;
    if (b === "rewardspro") return 1;
    return a.localeCompare(b);
  });

  for (const appSlug of orderedApps) {
    const app = appMap.get(appSlug);
    const policy = getProductSeoPolicy(appSlug);
    const guides = byApp.get(appSlug) ?? [];
    lines.push(`## ${app?.name ?? policy.productName} guides`, "");
    lines.push(`- [${app?.name ?? policy.productName} guides hub](${SITE_URL}/guides/${appSlug})`);
    for (const g of guides) {
      const url = resolveGuideCanonicalUrl(g, SITE_URL);
      lines.push(`- [${g.title}](${url}): ${g.metaDescription}`);
    }
    lines.push("");
  }

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
