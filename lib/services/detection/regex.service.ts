/**
 * Deterministic regex pre-pass — the no-AI-key floor.
 *
 * Pure functions over the pasted text. No network, no model, no key required, so
 * the shield degrades gracefully on slow connections, old hardware, and when no
 * API key is configured — the people most targeted by manipulation get protection
 * regardless of what they can afford or install.
 *
 * These are the highest-precision, cheapest signals (countdown timers, "only N
 * left", confirmshaming opt-outs, etc.). The AI classifier (when available) adds
 * the nuanced categories the regex can't see. Regex flags carry high confidence
 * because the textual signature is unambiguous.
 */
import { DETECTION_CATEGORIES, type CategoryId } from "./taxonomy";
import { scanI18n, detectI18nScam } from "./i18n-signals";

export interface RuleFlag {
  categoryId: CategoryId;
  /** The exact substring that fired the rule — shown to the user as evidence. */
  evidence: string;
  /** Which signal matched (transparency / debugging; not necessarily user-facing). */
  signal: string;
}

/** Run every category's deterministic signals over the text. One flag per category, first match wins. */
/** Long runs of blanks say nothing, and make some of the patterns below very slow. */
const shortBlanks = (text: string) => text.replace(/[^\S\n]{4,}/g, "   ");

export function scanWithRules(rawText: string): RuleFlag[] {
  const text = shortBlanks(rawText);
  const flags: RuleFlag[] = [];
  for (const cat of DETECTION_CATEGORIES) {
    if (!cat.regexSignals) continue;
    for (const sig of cat.regexSignals) {
      const m = sig.re.exec(text);
      if (m && m[0]) {
        flags.push({
          categoryId: cat.id,
          evidence: trimEvidence(m[0]),
          signal: sig.label,
        });
        break; // one flag per category from the rules pass
      }
    }
  }

  // ── i18n layer: scan multilingual signals for categories not yet flagged. ──
  // One flag per category (first match wins), same semantics as above.
  // This means the English regex runs first; i18n fills in what English missed.
  const flaggedCategories = new Set(flags.map((f) => f.categoryId));
  const i18nResults = scanI18n(text);
  for (const r of i18nResults) {
    if (!flaggedCategories.has(r.categoryId)) {
      flags.push({
        categoryId: r.categoryId,
        evidence: trimEvidence(r.evidence),
        signal: r.label + " (" + r.lang + ")",
      });
    }
  }

  return flags;
}

/** Keep the quoted evidence short and readable. */
function trimEvidence(s: string): string {
  const clean = s.replace(/\s+/g, " ").trim();
  return clean.length > 120 ? clean.slice(0, 117) + "…" : clean;
}

// ── Scam-composite signals ────────────────────────────────────────────────
// Real scams stack a known name, a threat or a deadline, a push to act now, and a
// push to act alone. What tells them from news that uses the same words is aim:
// "police arrested a man" isn't about the reader; "you will be arrested" is.
//
// The alarm is raised on any three signals, or on two when one is aimed at the
// reader. Short of that, a known name that wants something through a link or a
// number gets a caution, never "nothing stood out": the advice in it (don't use the
// link, go there yourself) costs nothing when the message turns out to be genuine.

const IMPERSONATION =
  /\b(microsoft|apple|google|amazon|paypal|netflix|ebay|whatsapp|facebook|instagram|coinbase|binance|the irs|irs|hmrc|dvla|dwp|nhs|medicare|uscis|royal mail|evri|dpd|dhl|usps|fedex|hsbc|barclays|lloyds|natwest|santander|monzo|revolut|wells fargo|bank of america|citibank|your bank|customs|immigration|police|fbi|social security|government|tech support|support team|account team|security team|the lottery)\b/i;

// "Hi Mum, this is my new number", usually followed by a bill that can't wait.
const PARENT = "mum|mom|mummy|dad|daddy|grandma|grandpa|grandad|nan";
const NEW_NUMBER = "((this is|my|i have a|i've got a|i got a|on a) (my )?|(?<=[,.!\\s])(?<!has a |has his |has her ))(new|different|temporary) (number|phone)";
const FAMILY_NEW_NUMBER = new RegExp(
  `\\b(${PARENT})\\b[^]{0,160}?\\b${NEW_NUMBER}\\b|\\b${NEW_NUMBER}\\b[^]{0,160}?\\b(${PARENT})\\b` +
    // The same opening in Spanish, Portuguese, German, French and Italian.
    "|\\b(mam[áa]|pap[áa]|m[ãa]e|pai|mama|papa|maman)(?![\\p{L}])[^]{0,160}?(número nuevo|nuevo número|troquei de número|novo número|número novo|neue nummer|nouveau numéro|nuovo numero)",
  "iu",
);
const ASKS_FOR_MONEY =
  /\b(send|transfer|lend|pay|borrow|need|transferencia|transferência|überweis\w+|virement|bonifico)\b[^.!?\n]{0,40}([£$€]\s?\d|\d{2,}|\bmoney\b|\bbill\b)/i;

// Counted as aimed only in a sentence that speaks to the reader ("you", "your").
const THREAT =
  /\b(virus|infected|hacked|compromised|suspended|blocked|locked|frozen|deactivat\w+|legal action|lawsuit|warrant|arrest|arrested|deported)\b/i;

// A debt is a weaker signal: a library and a scammer both say "you owe".
const DEBT = /\b(owe|overdue|unpaid|outstanding|on hold|payment (has |was |has been )?(failed|declined))\b/i;

// The same machine troubles without "you", as pop-ups put them. Counted only beside
// a phone number to ring, which a news story about a virus doesn't have.
const POPUP_THREAT = /\b(virus|malware|trojan|infected|hacked|compromised|unauthorized)\b/i;

// Wording that is aimed at the reader without saying "you".
const THREAT_NOTICE =
  /\b(final notice|unauthorized (login|access|charge)|verify your (account|identity) (now|immediately))\b|(^|[.!?:,\n][ \t]*|\b(please|must) )(respond|reply|act|verify|confirm|pay|claim|update)\b[^.!?\n]{0,40} within (the next )?\d+ (hours|minutes)\b/i;

const LOCKED = "suspended|locked|blocked|frozen|closed|terminated|restricted|disabled|deactivated|limited|compromised|hacked|infected|on hold";
const HELD = "account|card|access|profile|membership|payment|wallet|pc|computer|device|phone|(?:apple )?id";
const ACCOUNT_LOCKOUT = new RegExp(
  `((?<!\\bif )\\byour (\\w+ ){0,2}(${HELD})|(^|[.:!\\n][ \\t]*)(account|card|apple id))\\b[^.!?\\n]{0,30} (${LOCKED})\\b` +
    `|\\b(will|have|we) (\\w+ly )?(suspend|lock|block|freeze|close|terminate|restrict|disable|deactivate)\\w* your (\\w+ ){0,2}(account|card|access|profile|membership)\\b` +
    `|(^|[.:!\\n][ \\t]*)(account|card|apple id) (${LOCKED})\\b`,
  "i",
);

function hasAimedThreat(text: string): boolean {
  if (THREAT_NOTICE.test(text)) return true;
  return text.split(/[.!?;\n]+/).some((s) => /\b(you|your|you'll|you're)\b/i.test(s) && !/\bif your\b/i.test(s) && THREAT.test(s));
}

const PHONE_PUSH =
  /\b(call (this number|us|back|now|immediately)|(call|dial|text|phone)\b[^.!?\n\d]{0,40}(?:\+?\d|\(\d)[\d().\s-]{5,}\d|press \d)\b/i;
const CLICK_PUSH = /\b(click|tap) (here|the link|below|on the link)\b/i;
const LINK = /\bhttps?:\/\/|\b[a-z0-9-]{1,63}\.(com|co|info|net|org|uk|us|eu|gov|ie|fr|de|es|it|pt|br|pl|nl|in|au|ca|hk|tw|cn|jp|kr|io|xyz|top|site|online|live|shop|app|link|cc|vip|icu|cfd|cyou|sbs|club|win|buzz|ru)(?=[/\s?.,!]|$)/i;
// What a scam wants done at the other end of its link.
const LINK_ASK =
  /\b(confirm|verify|update|claim|reschedule|redeliver\w*|rebook|pay|settle\w*|cancel|sign in|log ?in|restore|unlock|refund|visit|order your|fee)\b/i;

// Payment that can't be called back.
const MONEY_ASK =
  /\b(pay|send|buy|get|purchase)\b[^.!?\n]{0,40}\b(gift ?cards?|bitcoin|btc|crypto\w*|usdt)\b|\bwire (the )?(money|funds)\b|\bsafe account\b|\b(move|transfer) your (money|savings|funds)\b|安全[賬账帳][戶户]/i;

// A code or password is a signal of its own: families ask each other for the Netflix
// password, so with a name beside it this earns a caution, not the alarm.
const CODE_ASK =
  /(?<!\b(i'll|we'll|i will|we will|i'd|i can) )\b(send|give|tell|read|text|forward|share|reply with|confirm)\b[^.!?\n]{0,40}\b(code|pin|passcode|password)\b|\bcode\b[^.!?\n]{0,80}\b(send|forward|tell|read|give) (it|me)\b/i;

// "Pay me or I send your pictures to everyone." Its answer is not "check the sender".
const PICTURES = /\b(nudes?|naked|intimate|explicit|recorded (you|u)|(ur|your) (private )?(pics?|pictures?|photos?|videos?))\b/i;
const SHOW_EVERYONE =
  /\b(send|share|post|leak|publish|release|show)\b[^.!?\n]{0,60}\b(every ?(one|body)|friends|family|contacts|followers|school|parents|colleagues|online)\b/i;
const PAY_ME = /\b(pay|send|transfer|buy)\b[^.!?\n]{0,40}([£$€]|\d{2,}|\b(bitcoin|btc|money|gift ?cards?)\b)/i;

// Things a message can want from you. Alone they mean nothing, but a message that wants
// one is never told that all is well.
const WANTS_SOMETHING =
  /\b(click|tap|scan|log ?in|sign in|download|install|whatsapp|telegram|dm me|reply with|text me|message me|contact (me|us)|deposit|gift ?cards?|bitcoin|btc|eth|usdt|crypto|bank transfer|(bank|account) details|invest(ment|ing)?)\b|(加|加我)(微信|telegram|whatsapp)|垫付|墊付|\b(pay|send|transfer|wire|invest|fee|need|lend)\b[^.!?\n]{0,60}([£$€]\s?\d|\b\d{2,})|([£$€]\s?\d|\b\d{2,})[^.!?\n]{0,60}\b(fee|deposit|refund|prize|winner|claim)\b/i;

const ISOLATION =
  /\b((do not|don'?t|dont|never)\s+(tell|share (this|it) with|inform|contact)\s+(anyone|your family|the bank|the police|a soul|family)|tell no one|keep this (between us|confidential|private|to yourself|a secret)|this is (our|a) secret|act alone|only you know|the (bonus|withdrawal|offer) (window|closes|expires) in \d)\b/i;

// "Your code is 123456. Don't share it with anyone" is the opposite of a scam. Only the
// clause about the code goes: "don't tell anyone, move your money" has to stay.
const KEEP_YOUR_CODE =
  /\b(do not|don'?t|dont|never)\s+(share|give|tell|send|disclose)\s+((it|this|that)\b|(anyone |anybody )?(the|this|your) (code|pin|passcode|password)\b)[^.!?,;\n]*/gi;

// A warning about scams from a bank, the police or a friend, in the scammers' own words;
// and what was done because the reader asked for it.
const WARNING =
  /(\b(will|would|do|does)|'ll) never (ask|call|text|contact|request|demand)\b|\b(will not|won't) (ever )?(ask|request|demand)\b|\bnever (buy|pay|send|move|transfer|give)\b|\b(if|when) (someone|anyone|anybody|a caller|a stranger)\b|\bcallers? (who|claiming|pretending)\b|\b(is|it's|it is|as) a scam\b|\bwarn(s|ed|ing)?\b[^.!?\n]*\b(scams?|fraud\w*|callers?|messages|texts)\b|\breport (it|suspicious)\b|\b(as|because) you (asked|requested)\b|提醒.{0,6}(市民|大家|用[户戶]|客[户戶])|(不会|不會|唔會)(要求|叫你|问|問)|(诈骗|詐騙|骗局|騙局)/i;
const withoutWarnings = (text: string) =>
  text.split(/(?<=[.!?])\s+|(?<=[。！？])|\n+/).filter((sentence) => !WARNING.test(sentence)).join("\n");

// ── Cantonese scam-composite signals ──
const IMPERSONATION_YUE =
  /(微軟|蘋果|谷歌|亞馬遜|PayPal|Netflix|銀行|海關|入境處|入境局|稅務局|政府|社交安全|技術支援|客服|帳戶安全中心|反洗錢中心|警方|海關人員)/;

const THREAT_OR_LOCKOUT_YUE =
  /(中毒|感染|被駭|被入侵|被暫停|已暫停|被凍結|已被凍結|停用|永久停用|異常活動|可疑活動|非法登入|未經授權|法律行動|逮捕|遞解出境|欠款|逾期|最後通知|立即驗證|帳戶.{0,60}(?:關閉|終止|停用|限制|封鎖))/;

const ACT_NOW_CONTACT_YUE =
  /(即刻致電|馬上打電話|立即聯絡|盡快聯絡|點擊.{0,60}連結|按下.{0,60}按鈕|發送.{0,60}驗證碼|轉賬|匯款|俾錢|繳費|致電.{0,60}\d)/;

const ISOLATION_YUE =
  /(唔好話俾.{0,60}知|唔好同.{0,60}講|唔好通知|保密|保持秘密|唔好報警|唔好聯絡銀行|自己處理|淨係你知)/;

export interface ScamComposite {
  /** The text matches the stacked-tactics signature of a real scam. */
  triggered: boolean;
  /**
   * Short of the alarm, but scams ask like this. It says who or what to check:
   * a family member, a request for money or a code, or whoever sent the message.
   */
  caution: false | "family" | "money" | "sender";
  /** A threat to show private pictures unless paid. Always raises the alarm. */
  blackmail: boolean;
  /** It wants something from the reader (a click, money, a code), known trick or not. */
  wantsSomething: boolean;
  reasons: string[];
}

/** Weighs the scam signals in a text. See the note above the signals for the rule. */
export function detectScamComposite(rawText: string): ScamComposite {
  const typed = shortBlanks(rawText).replace(/’/g, "'"); // phones type “don’t”
  let text = withoutWarnings(typed);
  if (/\b(code|pin|passcode|password)\b/i.test(text)) text = text.replace(KEEP_YOUR_CODE, "");

  // The shop on a gift card and a card someone gives you are not a known name and a demand.
  text = text
    .replace(/\b\w+(?= gift ?(card|voucher)s?\b)/gi, "a")
    .replace(/\b(i'll|we'll|i will|we will) (send|get|buy) (you|her|him|them)\b[^.!?\n]*/gi, "")
    .replace(/\bget an? [^.!?\n]{0,20}gift ?(card|voucher)s? when you\b/gi, "");

  // English and Cantonese here; the i18n layer covers the other languages.
  const i18n = detectI18nScam(text);
  const blackmail = PICTURES.test(text) && SHOW_EVERYONE.test(text) && PAY_ME.test(text);
  const family = FAMILY_NEW_NUMBER.test(text);
  const named = family || IMPERSONATION.test(text) || IMPERSONATION_YUE.test(text) || i18n.impersonation;
  const phone = PHONE_PUSH.test(text);
  const linkAsk = (LINK.test(text) || CLICK_PUSH.test(text)) && LINK_ASK.test(text);
  const money = MONEY_ASK.test(text) || (family && ASKS_FOR_MONEY.test(text));
  const code = CODE_ASK.test(text);
  const otherActNow = ACT_NOW_CONTACT_YUE.test(text) || i18n.actNow;
  const asks = phone || linkAsk || otherActNow;
  const actNow = asks || CLICK_PUSH.test(text);
  const isolation = ISOLATION.test(text) || ISOLATION_YUE.test(text) || i18n.isolation;

  const lockout = ACCOUNT_LOCKOUT.test(text) || i18n.accountLockout;
  const otherThreat = THREAT_OR_LOCKOUT_YUE.test(text) || i18n.threat;
  // Those lists can't tell who a threat is aimed at, so it takes a push to act as well.
  const aimedThreat = lockout || hasAimedThreat(text) || (POPUP_THREAT.test(text) && phone) || (otherThreat && otherActNow);
  const threat = aimedThreat || DEBT.test(text);

  const wantsSomething =
    LINK.test(typed) || CLICK_PUSH.test(typed) || phone || otherActNow || code || WANTS_SOMETHING.test(typed);

  const reasons: string[] = [];
  if (blackmail) reasons.push("threatens to show private pictures unless it is paid");
  if (family) reasons.push("says it is family on a new number");
  else if (named) reasons.push("claims to be a known company or authority");
  if (threat) reasons.push("uses a threat, lockout, or 'final notice'");
  if (money) reasons.push("asks for money in a way that can't be undone");
  else if (code) reasons.push("asks for a code or password");
  else if (actNow) reasons.push("pushes you to call/click/pay right now");
  if (isolation) reasons.push("pushes you to act alone or keep it secret");

  const aimed = aimedThreat || money || isolation;
  const triggered = blackmail || reasons.length >= 3 || (reasons.length >= 2 && aimed);
  // A known name with a bare "click here" is a newsletter; anything more earns a caution.
  const nameAndClick = reasons.length === 2 && named && !family && actNow && !asks && !code && !money;
  const cautious =
    !triggered && (family || money || code || lockout || (isolation && wantsSomething) || (reasons.length >= 2 && !nameAndClick));
  // "Please don't tell anyone" on its own is a friend with a secret, and gets no caution.
  return {
    triggered,
    caution: !cautious ? false : family ? "family" : money || code ? "money" : "sender",
    blackmail,
    wantsSomething,
    reasons,
  };
}
