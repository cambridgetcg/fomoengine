/**
 * What the result says about its own AI pass.
 *
 * A configured model can fail, answer with something we can't read, or quote
 * words that aren't in the paste. The person must be told which reader actually
 * checked the text, and must never be shown a quote they didn't paste.
 */
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { detectionService } from "./detection.service";

const realFetch = globalThis.fetch;
const realError = console.error;
const savedEnv = { openai: process.env.OPENAI_API_KEY, anthropic: process.env.ANTHROPIC_API_KEY };

before(() => {
  process.env.OPENAI_API_KEY = "test-key-not-real";
  delete process.env.ANTHROPIC_API_KEY;
  console.error = () => {}; // the service logs each failure below on purpose
});

after(() => {
  globalThis.fetch = realFetch;
  console.error = realError;
  if (savedEnv.openai === undefined) delete process.env.OPENAI_API_KEY;
  else process.env.OPENAI_API_KEY = savedEnv.openai;
  if (savedEnv.anthropic !== undefined) process.env.ANTHROPIC_API_KEY = savedEnv.anthropic;
});

function aiReplies(content: string, status = 200): void {
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status })) as typeof fetch;
}

const TEXT = "Members’ pricing is\nReserved for you. See the full terms on our site.";
const flagsJson = (evidence: unknown) =>
  JSON.stringify({ flags: [{ category_id: "misdirection", evidence, confidence: 0.9 }] });
const misdirection = async () =>
  (await detectionService.analyze(TEXT)).flags.find((f) => f.categoryId === "misdirection");

test("a failed AI call is reported as a failure, not as no model configured", async () => {
  aiReplies("", 500);
  const r = await detectionService.analyze(TEXT);
  assert.match(r.checkedBy, /plain rules only/);
  assert.match(r.checkedBy, /gpt-4o-mini\) gave no usable answer/);
  assert.doesNotMatch(r.checkedBy, /no AI model configured/);
});

test("an AI reply we can't read is not credited as an AI check", async () => {
  for (const reply of ["", "I'm sorry, I can't help with that.", '{"flags":[{"category_id":"misdir', "null", '{"note":"none"}']) {
    aiReplies(reply);
    const r = await detectionService.analyze(TEXT);
    assert.match(r.checkedBy, /gave no usable answer/, reply);
    assert.doesNotMatch(r.checkedBy, /plain rules \+/, reply);
  }
});

test("a readable AI reply is credited, even when it finds nothing", async () => {
  aiReplies('```json\n{"flags":[]}\n```');
  assert.match((await detectionService.analyze(TEXT)).checkedBy, /plain rules \+ an AI reader \(gpt-4o-mini\)/);
});

test("AI evidence is shown as it stands in the pasted text", async () => {
  aiReplies(flagsJson("“members' pricing is reserved for you”"));
  const flag = await misdirection();
  assert.equal(flag?.evidence, "Members’ pricing is\nReserved for you");
  assert.equal(flag?.confidence, "likely");
});

test("an AI quote that isn't in the text is never shown, and the flag drops to possible", async () => {
  for (const invented of ["Act now or lose your place", "Members' pricing (is) reserved", "", 42, undefined]) {
    aiReplies(flagsJson(invented));
    const flag = await misdirection();
    assert.equal(flag?.evidence, null, String(invented));
    assert.equal(flag?.confidence, "possible", String(invented));
  }
});

test("the AI can't raise the scam alarm or add a category outside the taxonomy", async () => {
  aiReplies(JSON.stringify({ flags: [{ category_id: "scam_composite" }, { category_id: "constructor" }] }));
  const r = await detectionService.analyze(TEXT);
  assert.equal(r.scamWarning, false);
  assert.deepEqual(r.flags.filter((f) => f.source === "ai"), []);
  assert.match(r.checkedBy, /plain rules \+ an AI reader/);
});
