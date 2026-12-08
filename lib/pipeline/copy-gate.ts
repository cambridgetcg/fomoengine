/**
 * Ethical Copy Gate — runs our own marketing hooks, campaign bodies, and CTAs
 * through the Authenticity Shield engine before anything ships.
 *
 * Weapon turned to armor, turned into our own mirror:
 *  - 0 flags                 → "clean"   (ready for human review & publish)
 *  - caution / info flags    → "caution" (inspect flagged spans & rewrite or justify)
 *  - scamWarning or danger   → "blocked" (cannot be marked published until resolved)
 */
import { detectionService } from "@/lib/services/detection/detection.service";
import type { CopyGateSnapshot, ShieldVerdict } from "./types";

export interface CopyGateInput {
  hook?: string;
  body?: string;
  ctaText?: string;
  rawText?: string;
}

export function composeCopyGateText(input: CopyGateInput): string {
  if (input.rawText && input.rawText.trim().length > 0) {
    return input.rawText.trim();
  }
  return [input.hook, input.body, input.ctaText]
    .map((part) => (part ?? "").trim())
    .filter((part) => part.length > 0)
    .join("\n\n");
}

export async function runCopyGate(input: CopyGateInput): Promise<CopyGateSnapshot> {
  const combined = composeCopyGateText(input);
  if (!combined) {
    return {
      verdict: "unchecked",
      flagCount: 0,
      scamWarning: false,
      summary: "Add hook, body, or CTA copy before running the Shield Copy Gate.",
      checkedBy: "not run",
      checkedAt: new Date().toISOString(),
      rulesetVersion: "none",
      flags: [],
    };
  }

  const result = await detectionService.analyze(combined, { tier: "free" });
  const hasDanger = result.scamWarning || result.flags.some((f) => f.severity === "danger");

  let verdict: ShieldVerdict = "clean";
  if (hasDanger) {
    verdict = "blocked";
  } else if (result.flags.length > 0) {
    verdict = "caution";
  }

  return {
    verdict,
    flagCount: result.flags.length,
    scamWarning: result.scamWarning,
    summary: result.summary,
    checkedBy: result.checkedBy,
    checkedAt: new Date().toISOString(),
    rulesetVersion: result.ruleset.version,
    flags: result.flags.map((f) => ({
      categoryId: f.categoryId,
      label: f.label,
      principle: f.principle,
      severity: f.severity,
      evidence: f.evidence,
      why: f.why,
      emotion: f.emotion,
      truth: f.truth,
      whatToDo: f.whatToDo,
      source: f.source,
    })),
  };
}
