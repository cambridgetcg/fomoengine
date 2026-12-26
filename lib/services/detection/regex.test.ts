import test from "node:test";
import assert from "node:assert/strict";
import { scanWithRules, detectScamComposite } from "./regex.service";

test("scanWithRules catches the classic pushy-ad signals", () => {
  const ids = scanWithRules(
    "🔥 Only 2 left in stock! Offer ends in 04:59. 3 people are viewing this right now.",
  ).map((f) => f.categoryId);
  assert.ok(ids.includes("manufactured_urgency"), "countdown / urgency");
  assert.ok(ids.includes("fake_scarcity"), "low-stock + live-popularity");
});

test("scanWithRules returns at most one flag per category", () => {
  const flags = scanWithRules("only 5 left, only 3 left, selling fast, almost gone");
  const scarcity = flags.filter((f) => f.categoryId === "fake_scarcity");
  assert.equal(scarcity.length, 1);
});

test("scanWithRules stays quiet on plain, non-manipulative text", () => {
  assert.equal(scanWithRules("Thanks for your order. It will arrive on Tuesday.").length, 0);
});

test("evidence is the literal matched span", () => {
  const flags = scanWithRules("hurry, only 2 left");
  const scarcity = flags.find((f) => f.categoryId === "fake_scarcity");
  assert.equal(scarcity?.evidence, "only 2 left");
});

test("scam composite fires on impersonation + threat + act-now", () => {
  const result = detectScamComposite(
    "Microsoft Security: your account has been compromised. Call this number immediately to verify your identity.",
  );
  assert.equal(result.triggered, true);
  assert.ok(result.reasons.length >= 2);
});

test("scam composite needs an anchor (impersonation or threat), not just urgency", () => {
  // 'click the link now' alone is pushy but not the catastrophic signature.
  const result = detectScamComposite("Click the link now to grab your discount before it expires.");
  assert.equal(result.triggered, false);
});

test("scam composite does not fire on a single signal", () => {
  assert.equal(detectScamComposite("This is from your bank.").triggered, false);
});

test("scam composite stays quiet on ordinary urgent-sounding marketing", () => {
  assert.equal(
    detectScamComposite("Last chance! Our summer sale ends tonight — shop now and save 20%.").triggered,
    false,
  );
});

test("scam composite fires on a NO-BRAND account scam (suspended + callback number + isolation)", () => {
  // The common shape with no named company to impersonate — must still fire.
  const result = detectScamComposite(
    "URGENT: Your account is suspended. Verify now or it closes in 24 hours. Call 1-800-555-0142 immediately. Do not tell anyone.",
  );
  assert.equal(result.triggered, true, "a generic account-suspension scam must fire even without a named brand");
  assert.ok(result.reasons.length >= 2);
});

test("scam composite fires on a no-brand account-closure scam (deactivate + call + isolation)", () => {
  const result = detectScamComposite(
    "We will permanently deactivate your account unless you call 0800 123 4567 right now and confirm your details. Do not tell anyone.",
  );
  assert.equal(result.triggered, true);
});

test("scam composite stays quiet on a benign message that has a phone number", () => {
  // 'closes' is about a store, not an account; a callback number alone is not an anchor.
  assert.equal(
    detectScamComposite("Our store closes at 9pm. Call us at 555-0100 if you have any questions about your order.").triggered,
    false,
    "a benign note with a phone number must not be flagged as a scam",
  );
});

const ORDINARY = [
  "The government said police made an arrest on Tuesday.",
  "Police arrested a man after his Google account was hacked.",
  "The government said the virus infected 300 people last week.",
  "Microsoft said the virus infected 2,000 computers. Click here to read the full story.",
  "Immigration minister says 40 people were deported in June.",
  "A man who owed HMRC £40,000 was arrested at Heathrow on Sunday.",
  "Google suspended the advertiser's account; the company said it would appeal.",
  "The government said accounts frozen under the sanctions would stay frozen. Call us on 020 7946 0000 to speak to our newsdesk.",
  "Amazon: your parcel arrives Tuesday. Click here to track it.",
  "Your bank is closed on Monday for the public holiday. Call us on 0800 123 4567 if you need help.",
  "To close your account, call us on 0800 123 4567 or write to your bank.",
  "Your library books are overdue. You owe £1.20. Call the front desk on 01223 456789.",
  "Only you can decide whether this job is right for you, our support team said.",
  "El gobierno dijo que la policía hizo un arresto el martes.",
  "Le gouvernement a annoncé que la police avait arrêté deux hommes. Le compte de la société a été bloqué.",
  "政府表示,警方星期二逮捕了一名男子。",
  "政府は火曜日に警察が一人を逮捕したと発表した。",
];

const SCAMS = [
  "ACCOUNT SUSPENDED. CLICK HERE TO RESTORE.",
  "We have suspended your account. Click here to restore it.",
  "Your card has been blocked. Call us on 0800 123 4567.",
  "Your computer is infected with a virus. Call Microsoft tech support on 1-800-555-0142.",
  "This is the IRS. You owe back taxes and will be arrested today unless you send gift card codes.",
  "HMRC: you are due a refund of £286.40. Claim within 24 hours. Click the link.",
  "Customs: your parcel is on hold. Click the link to pay the fee.",
  "Your Netflix payment failed. Click here to update your card.",
  "This is your bank's security team. Send the code we just texted you and don’t tell anyone.",
  "I have a virus on your device and recorded you. Send bitcoin now. Do not contact the police.",
  "Su cuenta ha sido suspendida. Haga clic aquí para verificar.",
  "Sua conta foi suspensa. Clique aqui para verificar.",
  "Votre compte est bloqué. Cliquez ici pour le rétablir.",
  "Ihr Konto wurde gesperrt. Klicken Sie hier.",
  "Ваш аккаунт заблокирован. Нажмите на ссылку.",
  "आपका खाता निलंबित है। लिंक पर क्लिक करें।",
  "حسابك موقوف. اضغط على الرابط.",
  "アカウントが停止されました。リンクをクリックしてください。",
  "계정이 정지되었습니다. 링크 클릭 후 확인하세요.",
  "您的账号已被暂停,请点击以下链接。",
  "【通知】帳戶已被凍結,請立即聯絡 2345 6789。",
];

for (const text of ORDINARY) {
  test(`scam composite stays quiet: ${text}`, () => {
    const result = detectScamComposite(text);
    assert.equal(result.triggered, false, result.reasons.join("; "));
  });
}

for (const text of SCAMS) {
  test(`scam composite fires: ${text}`, () => {
    const result = detectScamComposite(text);
    assert.equal(result.triggered, true, result.reasons.join("; "));
  });
}

// Common scams and ordinary messages in the words people actually receive.
const ALARMS = [
  "Hi mum, I dropped my phone, this is my new number. Can you transfer £850 for a bill today? I'll pay you back",
  "Your Netflix subscription payment failed. Update your payment details within 48 hours or your account will be closed: netflix-billing.com",
  "This is Microsoft support. Your computer is infected with a virus. Call 0800 123 456 immediately.",
  "Amazon: your account has been locked due to suspicious activity. Verify here: amzn-verify.com",
  "This is the police. There is a warrant for your arrest. Pay the fine now with gift cards and do not tell anyone.",
  "DVLA: You have an outstanding vehicle tax payment. Failure to pay will result in a fine. Pay now: dvla-tax.info",
  "Your bank here. Your account is compromised. Move your money to a safe account now and don't tell your family.",
  "Apple ID locked. Sign in to restore: appleid-restore.com",
  "Final notice from HMRC: legal action will be taken against you. Call 020 7946 0000 now.",
  "Your Barclays account has been suspended. Click here to unlock.",
  "USCIS: your application has a problem. Pay $500 in gift cards or you will be deported.",
  "There is a warrant for your arrest. Pay with gift cards. Stay on the line and do not tell anyone.",
  "Microsoft Security Alert: Your PC is blocked. Call +1-888-555-0123",
  "Your wallet has been compromised. Send crypto to this safe address immediately.",
  "We hacked your webcam. Send bitcoin to this address within 48 hours or we send the video to your contacts.",
  "HMRC: a lawsuit is being filed against you. Press 1 to speak to an officer.",
  "Su ordenador tiene un virus. Llame a Microsoft al 1-800-555-0142 ahora.",
  "Votre ordinateur a un virus. Appelez maintenant le support technique Microsoft.",
  "Auf Ihrem Computer wurde ein Virus gefunden. Microsoft: Rufen Sie jetzt an.",
];

// Worded like the genuine article. Nobody should be told these look fine.
const CAUTIONS = [
  "Royal Mail: Your parcel is waiting for delivery. Please confirm the settlement of 1.99 GBP on the following link: royalmail-fee.com",
  "Evri: we attempted to deliver your parcel today but nobody was in. Reschedule within 24 hours: evri-redelivery.info",
  "HMRC: You are due a tax refund of £276.54. Claim now by clicking the link hmrc-refund.co",
  "HSBC ALERT: A new payee has been added to your account. If this was NOT you, visit hsbc-cancel-payee.com",
  "NHS: you have been in contact with someone with Omicron. Order your test kit here: nhs-test.org",
];

const GENUINE = [
  "The government said police made an arrest on Tuesday.",
  "Microsoft patched a virus that infected thousands of computers.",
  "Police warn of a scam where callers pretend to be your bank and ask you to transfer money immediately.",
  "My bank closed my account last year. Call me later.",
  "Please call the office immediately if you smell gas.",
  "The tax office will be closed on Monday. Click here for opening times.",
  "Your library book is overdue. Please return it by Friday.",
  "Amazon workers threatened legal action after their accounts were suspended.",
  "The FBI arrested a man who hacked a bank.",
  "Amazon workers in your area strike; police arrested three people. Click here to read more.",
  "If your Google account is hacked, click here for steps to recover it.",
  "Your Google verification code is 482913. Don't share this with anyone.",
  "Your code is 123456. Never share it with anyone, not even Barclays staff.",
  "Hi mum, dinner at 7? I'll bring dessert.",
  "Your dentist appointment is on Tuesday at 10. Call 01223 456789 to change it.",
  "Your order has shipped and arrives Thursday.",
  "We are collecting for Ana's leaving present. Send £5 to Tom if you want to join in.",
  "The company said its systems were compromised in May. Customers can visit example.com for updates.",
  "Get 20% off this weekend with code SUN20 at checkout.",
  "Dad's phone is broken so he has a new number, I'll send it to you tonight.",
];

for (const text of ALARMS) {
  test(`alarm: ${text}`, () => assert.equal(detectScamComposite(text).triggered, true));
}
for (const text of CAUTIONS) {
  test(`caution, not alarm: ${text}`, () => {
    const { triggered, caution } = detectScamComposite(text);
    assert.deepEqual({ triggered, caution }, { triggered: false, caution: "sender" });
  });
}
for (const text of GENUINE) {
  test(`neither: ${text}`, () => {
    const { triggered, caution } = detectScamComposite(text);
    assert.deepEqual({ triggered, caution }, { triggered: false, caution: false });
  });
}

test("a promise of secrecy about a code hides nothing else", () => {
  for (const text of [
    "This is PayPal. We sent you a code. Do not tell anyone, move your money to a safe account today.",
    "This is the IRS. We sent you a code. Don't tell anyone about this call, not even your family.",
    "This is PayPal security. We have texted you a code. Do not tell your family or the bank, and wire the money today.",
  ]) assert.equal(detectScamComposite(text).triggered, true, text);
});

test("a warning about scams is not a scam", () => {
  for (const text of [
    "Your bank will never ask you to move your money to a safe account. If someone does, hang up and call 159.",
    "HMRC will never ask you to pay with gift cards. Report suspicious texts to 60599.",
    "If someone asks you to pay with gift cards, it's a scam. Tell a friend and report it to the FTC.",
    "Never buy gift cards for someone who says they are from the government. It is a scam.",
    "Barclays: We'll never ask you to move your money to a safe account. If someone does, it's a scam.",
    "NatWest: Remember, we'll never ask you to move your money to keep it safe.",
    "Lloyds Bank will not ask you to move your money to a safe account.",
    "警方提醒市民：如接獲自稱公安、要求將存款轉到「安全賬戶」的電話，請立即掛斷。公安機關不會要求轉賬。",
  ]) {
    const { triggered, caution } = detectScamComposite(text);
    assert.deepEqual({ triggered, caution }, { triggered: false, caution: false }, text);
  }
  // One warning line is no cover for the rest of the message.
  assert.equal(detectScamComposite("We will never ask for your PIN. Your Barclays account is locked. Call 0800 123 4567 now.").triggered, true);
});

test("ordinary notices and family plans do not raise the alarm", () => {
  for (const text of [
    "NHS: your blood test results are ready. Please call the surgery on 01632 960123 within 48 hours to speak to a doctor.",
    "St James Hospital: Please call us on 020 7188 7188 within 24 hours to confirm your operation date or the slot may be offered to someone else.",
    "Shall we get Dad an Amazon gift card for Christmas? I'm stuck for ideas",
    "Get a £10 Amazon gift card when you spend £50 in store this weekend.",
    "DPD: your parcel is delayed. Please don't contact us until 5 working days have passed.",
    "Monzo: Your card is frozen because you asked us to freeze it.",
  ]) assert.equal(detectScamComposite(text).triggered, false, text);
  for (const text of ["Happy birthday! I'll send you a gift card because I'm useless at presents x", "The key safe is by the back door, I'll text you the code when you land"]) {
    assert.equal(detectScamComposite(text).caution, false, text);
  }
});

test("a friend with a secret is not called a scam", async () => {
  for (const text of [
    "I want to kill myself. Please don't tell anyone.",
    "Please don't tell anyone yet, but I'm pregnant!",
    "I think he's hitting her. Please don't tell anyone I told you",
  ]) {
    const { triggered, caution } = detectScamComposite(text);
    assert.deepEqual({ triggered, caution }, { triggered: false, caution: false }, text);
  }
});

test("blackmail gets its own answer, and is never told to check with the sender", async () => {
  const { DetectionService } = await import("./detection.service");
  for (const text of [
    "i have ur nudes and ur follower list. pay me 200 rn or i send to everyone at ur school",
    "I recorded you through your webcam. Send $900 in Bitcoin or I will share the video with all your contacts.",
  ]) {
    const { summary, scamWarning } = await new DetectionService().analyze(text);
    assert.equal(scamWarning, true, text);
    assert.match(summary, /blackmail.*not your fault.*Don't pay.*someone you trust/);
    assert.doesNotMatch(summary, /sender|company/);
  }
  assert.equal(detectScamComposite("I'll send everyone your graduation photos tonight! Can you pay me back the £20 for the frame?").blackmail, false);
});

test("asking for a password is a caution, not the alarm", () => {
  for (const text of ["Dad, can you send me the Netflix password? Mum's trying to log in", "Could you forward the 6-digit code to me please?"]) {
    const { triggered, caution } = detectScamComposite(text);
    assert.deepEqual({ triggered, caution }, { triggered: false, caution: "money" }, text);
  }
});

test("a message that wants something is never told that all is well", async () => {
  const { DetectionService } = await import("./detection.service");
  const service = new DetectionService();
  const saved = [process.env.OPENAI_API_KEY, process.env.ANTHROPIC_API_KEY];
  delete process.env.OPENAI_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  try {
    for (const text of [
      "Congratulations! Your CV was chosen. Earn £300 a day from home, message our manager on WhatsApp to begin.",
      "The flat is yours. Please send the first month and £600 deposit today to hold it, I am abroad and will post the keys.",
    ]) {
      const { summary } = await service.analyze(text);
      assert.match(summary, /I miss many scams|scam|Don't send anything/, text);
    }
    assert.match((await service.analyze("See you at seven, I'll bring the cake.")).summary, /I miss things/);
  } finally {
    if (saved[0] !== undefined) process.env.OPENAI_API_KEY = saved[0];
    if (saved[1] !== undefined) process.env.ANTHROPIC_API_KEY = saved[1];
  }
});

test("the scam scan stays fast on a long paste of line breaks or repeated words", () => {
  for (const unit of ["0" + " ".repeat(19999), "\n", "your account ", "call 1", "claim ", "a-", "계정", "never. ", " ", "0 ", "as you "]) {
    const start = performance.now();
    detectScamComposite(unit.repeat(Math.floor(20000 / unit.length)));
    assert.ok(performance.now() - start < 200, `slow on ${JSON.stringify(unit)}`);
  }
});
