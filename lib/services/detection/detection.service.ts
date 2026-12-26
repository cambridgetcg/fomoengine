/**
 * DetectionService — the inverted heart of the old generator.
 *
 * The old generator.service.ts used getAIProvider() + callOpenAI/callAnthropic to
 * GENERATE manipulative comments from the four FOMO triggers. This keeps that exact
 * transport and fallback chain, but flips the job: it CLASSIFIES pasted text against
 * the manipulation taxonomy and returns plain-language flags. Weapon → armor.
 *
 * Three honesty commitments are baked in here, not bolted on:
 *  1. Plain-language FIRST. The user-facing "why" and "what to do" come from our
 *     vetted taxonomy, never from free-form model text — so the model classifies,
 *     but cannot improvise something defamatory or alarmist.
 *  2. Never "this IS fake." We say patterns are "consistent with" a tactic, and we
 *     report a confidence BAND (likely / possible), never a fake grade.
 *  3. Substrate-honest provenance. The result says exactly what checked it
 *     ("rules + AI" vs "rules only"), and that we read the pasted text — we did
 *     not visit any site.
 *
 * No DB, no auth, no platform API. analyze() is a pure function of the text plus
 * whatever AI key happens to be configured. That is the whole point: it can't be
 * rate-limited or litigated to death the way scraper-based tools were.
 */
import {
  AI_CLASSIFIABLE,
  CATEGORY_BY_ID,
  EMOTIONAL_TRUTH,
  PRINCIPLES,
  type CategoryId,
  type Principle,
  type Severity,
} from "./taxonomy";
import { scanWithRules, detectScamComposite, type ScamComposite } from "./regex.service";
import { RULESET_DISCLOSURE, type RulesetDisclosure } from "./ruleset";

const MAX_CHARS = 20000;
// Free / anonymous: the fast, cheap models. Paid tiers: a stronger model for the
// nuanced classification pass. Both are env-overridable so model choice isn't hardcoded.
const OPENAI_MODEL = "gpt-4o-mini";
const OPENAI_MODEL_PAID = process.env.OPENAI_MODEL_PAID || "gpt-4o";
const ANTHROPIC_MODEL = "claude-3-haiku-20240307";
const ANTHROPIC_MODEL_PAID = process.env.ANTHROPIC_MODEL_PAID || "claude-3-5-sonnet-latest";

export type ConfidenceBand = "likely" | "possible";

/**
 * Which model tier classifies the text. Paid swaps in a stronger model; it is
 * strictly ADDITIVE — the deterministic rules pass and the scam-composite tier
 * always run regardless of tier, so a free result is never worse than today's.
 */
export type AnalyzeTier = "free" | "paid";
export interface AnalyzeOptions {
  tier?: AnalyzeTier;
}

export interface Flag {
  categoryId: CategoryId;
  label: string;
  /** The proven psychological lever this tactic pulls (Cialdini / Kahneman / Thaler). */
  principle: Principle;
  /** One plain sentence explaining that lever. */
  lever: string;
  why: string;
  whatToDo: string;
  /** The feeling this tactic hijacks — named kindly; the person is never the problem. */
  emotion: string;
  /** The honest, freeing truth that dissolves that feeling and hands clarity back. */
  truth: string;
  citation: string;
  severity: Severity;
  /** The span of the pasted text that triggered the flag, or null if the AI gave none that occurs in it. */
  evidence: string | null;
  confidence: ConfidenceBand;
  /** Substrate honesty: how this flag was found. */
  source: "rules" | "ai" | "rules+ai";
}

export interface AnalysisResult {
  flags: Flag[];
  /** One plain-language header sentence. */
  summary: string;
  /** Whether the catastrophic scam-composite tier fired. */
  scamWarning: boolean;
  /** Short of the alarm, but it asks for something the way scams do. The summary says how to check. */
  scamCaution: boolean;
  /** What the alarm or the caution rests on, in plain words. Empty when there is neither. */
  scamReasons: string[];
  /** Exactly what checked the text — substrate honesty. */
  checkedBy: string;
  /** The standing disclaimer shown with every result. */
  disclaimer: string;
  /** Version and citation limitations for this exact detector snapshot. */
  ruleset: RulesetDisclosure;
  inputChars: number;
}

type Provider = "openai" | "anthropic" | "fallback";

interface RawAiFlag {
  category_id: string;
  evidence?: string;
  confidence?: number;
  why?: string;
}

const DISCLAIMER =
  "I read only the words you pasted — I did not visit any website. I name patterns that are consistent with manipulation; I do not claim any specific person, product, or review is fraudulent. You decide.";

/**
 * The span of `text` the model quoted, as it stands in `text`, or null if it isn't there.
 * Case, whitespace and curly quotes may differ; the words may not.
 */
function findInText(text: string, quoted: unknown): string | null {
  if (typeof quoted !== "string") return null;
  const words = quoted.trim().replace(/^["'“”‘’]+|["'“”‘’]+$|(?:…|\.{3})$/g, "").trim();
  if (words.length < 2) return null;
  const pattern = words
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/['‘’]/g, "['‘’]")
    .replace(/["“”]/g, '["“”]')
    .replace(/\s+/g, "\\s+");
  return new RegExp(pattern, "i").exec(text)?.[0] ?? null;
}

export class DetectionService {
  async analyze(rawText: string, options: AnalyzeOptions = {}): Promise<AnalysisResult> {
    const text = rawText.slice(0, MAX_CHARS);
    const provider = this.getAIProvider();
    const model = this.modelFor(provider, options.tier ?? "free");

    // 1. Deterministic pass — always runs, even with no AI key.
    const ruleFlags = scanWithRules(text);
    const byId = new Map<CategoryId, Flag>();
    for (const rf of ruleFlags) {
      byId.set(rf.categoryId, this.toFlag(rf.categoryId, rf.evidence, "likely", "rules"));
    }

    // 2. AI classification pass — adds the nuanced categories the regex can't see.
    let aiUsed = false;
    if (provider !== "fallback") {
      try {
        const aiFlags = await this.classifyWithAI(provider, text, model);
        aiUsed = true;
        for (const af of aiFlags) {
          const id = af.category_id as CategoryId;
          // Ignore anything off-taxonomy, and the scam alarm: only step 3 raises that.
          if (!AI_CLASSIFIABLE.some((c) => c.id === id)) continue;
          const existing = byId.get(id);
          if (existing) {
            existing.source = "rules+ai";
            existing.confidence = "likely";
          } else {
            // Show the words from the paste, never the model's version of them. A quote
            // we can't find there isn't evidence, so the flag drops to "possible".
            const evidence = findInText(text, af.evidence);
            const band: ConfidenceBand = evidence && (af.confidence ?? 0.6) >= 0.65 ? "likely" : "possible";
            byId.set(id, this.toFlag(id, evidence, band, "ai"));
          }
        }
      } catch (err) {
        // Graceful: fall back to rules-only rather than failing the user.
        console.error("AI classification failed; serving rules-only result:", err);
        aiUsed = false;
      }
    }

    // 3. Scam-composite (catastrophic tier) — co-occurrence, computed deterministically.
    const composite = detectScamComposite(text);
    if (composite.triggered) {
      byId.set(
        "scam_composite",
        this.toFlag("scam_composite", composite.reasons.join("; "), "likely", "rules"),
      );
    }

    const flags = this.sortFlags(Array.from(byId.values()));
    return {
      flags,
      summary: this.buildSummary(flags, composite),
      scamWarning: composite.triggered,
      scamCaution: Boolean(composite.caution),
      scamReasons: composite.triggered || composite.caution ? composite.reasons : [],
      checkedBy: this.describeCheckedBy(provider, aiUsed, model),
      disclaimer: DISCLAIMER,
      ruleset: RULESET_DISCLOSURE,
      inputChars: text.length,
    };
  }

  private toFlag(
    id: CategoryId,
    evidence: string | null,
    confidence: ConfidenceBand,
    source: Flag["source"],
  ): Flag {
    const c = CATEGORY_BY_ID[id];
    const et = EMOTIONAL_TRUTH[id];
    return {
      categoryId: id,
      label: c.label,
      principle: c.principle,
      lever: PRINCIPLES[c.principle].lever,
      why: c.why,
      whatToDo: c.whatToDo,
      emotion: et.emotion,
      truth: et.truth,
      citation: c.citation,
      severity: c.severity,
      evidence,
      confidence,
      source,
    };
  }

  private sortFlags(flags: Flag[]): Flag[] {
    const sev: Record<Severity, number> = { danger: 0, caution: 1, info: 2 };
    return flags.sort((a, b) => sev[a.severity] - sev[b.severity]);
  }

  private buildSummary(flags: Flag[], scam: ScamComposite): string {
    if (scam.blackmail) {
      return "⚠ This is blackmail, and it is not your fault. Don't pay and don't send anything more. Save the messages, stop replying and block them, and tell someone you trust or the police.";
    }
    if (scam.triggered) {
      return "⚠ This matches a known scam pattern. Slow down — do not call, click, or pay anything right now.";
    }
    if (scam.caution === "family") {
      return "This may not be who it says it is. Before you do anything, ring them on the number you already had.";
    }
    if (scam.caution === "money") {
      return "This asks for money or a code the way scams do. Don't send anything yet. Check with the person or company another way, and tell someone you trust.";
    }
    if (scam.caution) {
      return "This could be a scam, or it could be genuine: the words alone can't tell. Don't use the link or number in it. Go to the company's own site or app, or call a number you already had.";
    }
    // Most scams get past a list of patterns, so silence from this one is never good news.
    const unsure = scam.wantsSomething
      ? "It does want something from you, and I miss many scams: check another way, or ask someone you trust, before you click, pay or reply."
      : "I read only these words, and I miss things. Trust your gut.";
    const n = flags.length;
    if (n === 0) return `I don't see a pressure tactic I know. ${unsure}`;
    const tactics = n === 1 ? "1 pressure tactic" : `${n} pressure tactics`;
    return `This uses ${tactics} worth knowing about. ${scam.wantsSomething ? unsure : "You still get to decide, unhurried."}`;
  }

  private describeCheckedBy(provider: Provider, aiUsed: boolean, model: string): string {
    if (provider === "fallback") {
      return "Checked by: plain rules only (no AI model configured). It still works — just less nuanced.";
    }
    if (!aiUsed) {
      return `Checked by: plain rules only. The AI reader (${model}) gave no usable answer this time, so this check is less nuanced.`;
    }
    return `Checked by: plain rules + an AI reader (${model}).`;
  }

  /**
   * Pick the classification model. Paid tiers get the stronger model; everyone
   * else gets the fast, cheap one. The deterministic rules + scam-composite passes
   * are tier-independent, so the free result is never degraded by this choice.
   */
  private modelFor(provider: Provider, tier: AnalyzeTier): string {
    if (provider === "openai") return tier === "paid" ? OPENAI_MODEL_PAID : OPENAI_MODEL;
    if (provider === "anthropic") return tier === "paid" ? ANTHROPIC_MODEL_PAID : ANTHROPIC_MODEL;
    return OPENAI_MODEL;
  }

  private getAIProvider(): Provider {
    if (process.env.OPENAI_API_KEY) return "openai";
    if (process.env.ANTHROPIC_API_KEY) return "anthropic";
    return "fallback";
  }

  private buildPrompt(text: string): { system: string; user: string } {
    const taxonomy = AI_CLASSIFIABLE.map((c) => `- ${c.id}: ${c.why}`).join("\n");
    const system =
      "You are a consumer-protection analyst who helps ordinary people spot manipulation. " +
      "You identify manipulation tactics in text the user received (an ad, message, product page, email, or reviews). " +
      "Rules you must follow: (1) Never assert that a specific person, product, claim, or review IS fake or fraudulent — only that the text shows patterns CONSISTENT WITH a tactic. " +
      "(2) Only use the category ids provided. (3) Be conservative — flag a category only when there is real textual evidence; do not invent tactics that aren't there. " +
      "(4) Output STRICT JSON only, no prose.";
    const user =
      `Tactic categories (id: what it is):\n${taxonomy}\n\n` +
      `Analyze the text below. For each tactic genuinely present, return an object with: ` +
      `"category_id" (one of the ids above), "evidence" (the short exact quoted span from the text that shows it), ` +
      `and "confidence" (0.0-1.0). Return JSON of the form {"flags": [ ... ]}. If nothing manipulative is present, return {"flags": []}.\n\n` +
      `TEXT:\n"""\n${text}\n"""`;
    return { system, user };
  }

  private async classifyWithAI(provider: Provider, text: string, model: string): Promise<RawAiFlag[]> {
    const { system, user } = this.buildPrompt(text);
    const json =
      provider === "openai" ? await this.callOpenAI(system, user, model) : await this.callAnthropic(system, user, model);
    return this.parseFlags(json);
  }

  /** Throws when the reply isn't the JSON we asked for, so analyze() never claims an AI reader checked it. */
  private parseFlags(raw: string): RawAiFlag[] {
    let s = raw.trim();
    // Strip code fences if the model wrapped its JSON.
    const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (fence) s = fence[1].trim();
    const parsed = JSON.parse(s);
    const arr = Array.isArray(parsed) ? parsed : parsed?.flags;
    if (!Array.isArray(arr)) throw new Error("AI response has no flags array");
    return arr.filter((f): f is RawAiFlag => f && typeof f.category_id === "string");
  }

  private async callOpenAI(system: string, user: string, model: string): Promise<string> {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        temperature: 0,
        max_tokens: 800,
        response_format: { type: "json_object" },
      }),
    });
    if (!response.ok) throw new Error(`OpenAI API error: ${response.statusText}`);
    const data = await response.json();
    return data.choices?.[0]?.message?.content ?? "";
  }

  private async callAnthropic(system: string, user: string, model: string): Promise<string> {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY!,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 800,
        temperature: 0,
        system,
        messages: [{ role: "user", content: `${user}\n\nRespond with JSON only.` }],
      }),
    });
    if (!response.ok) throw new Error(`Anthropic API error: ${response.statusText}`);
    const data = await response.json();
    return data.content?.[0]?.text ?? "";
  }
}

export const detectionService = new DetectionService();
