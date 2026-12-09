#!/usr/bin/env tsx
/**
 * CLI exporter & verifier for the FOMOengine SEO How-To Guide Engine.
 *
 * Usage:
 *   npx tsx scripts/export-seo-guides.ts --app rewardspro --format rewardspro-html --out /tmp/rp-export
 *   npx tsx scripts/export-seo-guides.ts --app rewardspro --all-artifacts --out /tmp/rp-export
 *   npx tsx scripts/export-seo-guides.ts --audit-only
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { getPipelineStore } from "../lib/pipeline/store";
import { auditSeoGuide } from "../lib/seo/audit";
import { exportGuidesBundle } from "../lib/seo/exporters";
import { GUIDE_EXPORT_FORMATS, type GuideExportFormat } from "../lib/seo/types";

function parseArgs(argv: string[]) {
  const args: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i]!;
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        args[key] = true;
      } else {
        args[key] = next;
        i++;
      }
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const appSlug = typeof args.app === "string" ? args.app : "rewardspro";
  const formatArg = typeof args.format === "string" ? args.format : "rewardspro-html";
  const outDir = typeof args.out === "string" ? args.out : null;
  const slugFilter = typeof args.slug === "string" ? args.slug : null;
  const auditOnly = Boolean(args["audit-only"]);
  const allArtifacts = Boolean(args["all-artifacts"]);

  if (!(GUIDE_EXPORT_FORMATS as readonly string[]).includes(formatArg)) {
    console.error(`Invalid --format "${formatArg}". Allowed: ${GUIDE_EXPORT_FORMATS.join(", ")}`);
    process.exit(1);
  }

  const store = getPipelineStore();
  const guides = await store.listGuides({ appSlug });
  if (guides.length === 0) {
    console.error(`No guides found for app "${appSlug}".`);
    process.exit(1);
  }

  console.log(`\nSEO Guide Engine — ${appSlug} (${guides.length} guides in cluster)\n`);

  let hasBlockingFailure = false;
  for (const guide of guides) {
    const { seoAudit, shield } = await auditSeoGuide(guide, guides);
    const badge = seoAudit.publishReady ? "PASS" : "FAIL";
    console.log(
      `  [${badge}] ${guide.slug} (${guide.publishMode}) — SEO ${seoAudit.score}/100 · Shield ${shield.verdict} · ${seoAudit.wordCount} words`,
    );
    if (!seoAudit.publishReady) {
      hasBlockingFailure = true;
      for (const check of seoAudit.checks.filter((c) => c.severity === "fail")) {
        console.log(`         x ${check.label}: ${check.detail}`);
      }
    }
  }

  if (hasBlockingFailure) {
    console.error("\nRefusing to export while blocking SEO/Truth/Shield failures remain.");
    process.exit(2);
  }

  if (auditOnly) {
    console.log("\nAudit complete — all guides passed.");
    return;
  }

  const formats: GuideExportFormat[] = allArtifacts
    ? [formatArg as GuideExportFormat, "sitemap", "llms", "indexnow"]
    : [formatArg as GuideExportFormat];

  const artifacts = formats.flatMap((format) =>
    exportGuidesBundle({ appSlug, format, guides, slugFilter }),
  );

  if (!outDir) {
    console.log(`\nDry-run preview (${artifacts.length} file(s) ready; pass --out <dir> to write):`);
    for (const file of artifacts) {
      console.log(`  - ${file.relativePath} (${Buffer.byteLength(file.content, "utf8")} bytes)`);
    }
    return;
  }

  const resolvedOut = path.resolve(outDir);
  for (const file of artifacts) {
    const fullPath = path.join(resolvedOut, file.relativePath);
    await mkdir(path.dirname(fullPath), { recursive: true });
    await writeFile(fullPath, file.content, "utf8");
    console.log(`  wrote ${fullPath}`);
  }
  console.log(`\nExported ${artifacts.length} file(s) to ${resolvedOut}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
