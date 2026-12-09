import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { MECHANISMS } from "@/lib/attention/mechanisms";
import { getPipelineStore } from "@/lib/pipeline/store";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // 冇可信嘅逐頁修改日期，所以 Attention Lab 頁唔用 build 時間扮 lastModified；
  // /guides 頁只用有實證嘅 verifiedAsOf，而且只收錄 self-canonical hosted 指南。
  const staticPaths = [
    "",
    "/atlas",
    "/platforms",
    "/lab",
    "/trends",
    "/check",
    "/audit",
    "/sources",
    "/methodology",
    "/privacy",
    "/guides",
  ];

  const publishedGuides = await getPipelineStore().listGuides({ status: "published" });
  const hostedGuides = publishedGuides.filter((g) => g.publishMode === "hosted");
  const clusterAppSlugs = [...new Set(publishedGuides.map((g) => g.appSlug))].sort();

  return [
    ...staticPaths.map((path) => ({ url: `${SITE_URL}${path}` })),
    ...MECHANISMS.map((mechanism) => ({ url: `${SITE_URL}/atlas/${mechanism.id}` })),
    ...clusterAppSlugs.map((appSlug) => ({ url: `${SITE_URL}/guides/${appSlug}` })),
    ...hostedGuides.map((guide) => ({
      url: `${SITE_URL}/guides/${guide.appSlug}/${guide.slug}`,
      lastModified: guide.verifiedAsOf,
    })),
  ];
}
