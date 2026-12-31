/**
 * The Mail door's checks on a notice and the mail it makes (worker/notice.ts): what is let through,
 * what is turned away and why, and that the text can't break out of the mail's HTML. And whose turn
 * it is: each app's own mails a day, and what 两清 may borrow of 跟一单's.
 *
 *   npx tsx tests/mail.test.ts
 */
import assert from "node:assert/strict";
import { ALL, BORROWS, cleanNotice, HELD, KEPT, mailsADay, nextTurn, NOTICES_A_DAY, renderNotice, SELF, SUBJECT_MAX, TEXT_MAX, TO_ANYONE, tomorrow, usedUp, type Notice, type Went } from "../worker/notice";

const good = { app: "tuan", to: "Leader@Example.com ", subject: "  新订单 · 大米团  ", text: "小明下了一单：\n牛腩 2 磅\n\n合计约 $36。", link: "https://changle.ca/tuan/o/ABCDEF", lang: "zh" } as const;

// ---- what is let through ----
{
  const n = cleanNotice(good);
  assert.ok(typeof n !== "string", "a good notice is let through");
  assert.equal(n.to, "leader@example.com", "the address is tidied and lower case, as accounts keep it");
  assert.equal(n.subject, "新订单 · 大米团", "the subject is trimmed");
  assert.equal(n.text, "小明下了一单：\n牛腩 2 磅\n\n合计约 $36。", "the text keeps its line breaks");
  assert.equal(n.link, good.link);
  assert.equal(n.lang, "zh");
}
{
  const n = cleanNotice({ ...good, link: undefined });
  assert.ok(typeof n !== "string" && !("link" in n), "no link is fine");
  const n2 = cleanNotice({ ...good, link: "" });
  assert.ok(typeof n2 !== "string" && !("link" in n2), "an empty link counts as none");
}
{
  const n = cleanNotice({ ...good, subject: "a\r\nb\tc", text: "x\r\ny\u0000z" });
  assert.ok(typeof n !== "string");
  assert.equal(n.subject, "a b c", "a subject is one line");
  assert.equal(n.text, "x\nyz", "control characters go, Windows line ends become plain ones");
}
assert.ok(NOTICES_A_DAY.tuan >= 1 && NOTICES_A_DAY.tuan <= 60, "跟一单's share is at most 60 a day");
assert.equal(NOTICES_A_DAY.split, 20, "两清's reminders: 20 a day (Steve, 2026-11-27)");
assert.ok(Object.values(NOTICES_A_DAY).reduce((a, b) => a + b, 0) <= 80, "all the apps together leave the sign-in codes at least 20 of Resend's 100 a day");

// ---- whose turn it is (nextTurn): each app's own first, then for 两清 what 跟一单 has over ----
{
  /** a moment of Dec 31's mails, `h` hours after they began (five in the afternoon in B.C., the day before) */
  const at = (h: number) => Date.UTC(2026, 11, 31) + h * 3600_000;
  const turn = (app: string, went: Went, h: number, mails?: number) => nextTurn(app, went, at(h), mails);
  /** how many more 两清 may send one after the other at that hour, its own gone, with this sent by 跟一单 and so many codes */
  const more = (tuan: number, codes: number, h: number, mails?: number) => {
    const went = { split: 20, tuan, [ALL]: 20 + tuan + codes };
    let n = 0;
    for (; turn("split", went, h, mails) === at(h); n++) {
      went.split++;
      went[ALL]++;
    }
    return n;
  };
  const END = Date.UTC(2027, 0, 1);
  assert.deepEqual([BORROWS, KEPT, HELD], [{ split: "tuan" }, 20, [60, 20]], "两清 borrows of 跟一单 (Steve, 2026-12-31), and nobody of 两清");
  assert.equal(turn("split", {}, 0), at(0), "its own go at any hour");
  assert.equal(turn("split", { split: 19, tuan: 60, [ALL]: 99 }, 0), at(0), "to the last of them, whatever else went");
  assert.equal(turn("tuan", { tuan: 59 }, 3), at(3));
  assert.equal(turn("tuan", { tuan: 60 }, 3), tomorrow(at(3)), "跟一单 has its own, and then none till tomorrow");
  assert.equal(tomorrow(at(3)), END + 60_000);
  // more as the day goes: the site holds back less, and 跟一单 keeps twenty of its own
  const hours = [0, 4, 6, 12, 16, 20, 23.9];
  assert.deepEqual(hours.map((h) => more(0, 0, h)), [20, 26, 30, 40, 40, 40, 40], "跟一单 has sent none, and no codes went");
  assert.deepEqual(hours.map((h) => more(8, 0, h)), [12, 18, 22, 32, 32, 32, 32], "what 跟一单 has sent comes off that");
  assert.deepEqual(hours.map((h) => more(8, 12, h)), [0, 6, 10, 20, 26, 32, 32], "and so do the codes, while there may be more of them");
  assert.deepEqual(hours.map((h) => more(8, 30, h)), [0, 0, 0, 2, 8, 15, 21], "an evening when many sign in: nothing is lent till they are done");
  assert.deepEqual(hours.map((h) => more(40, 0, h)), [0, 0, 0, 0, 0, 0, 0], "跟一单 is busy: nothing is over");
  // what 两清 borrowed is gone from 跟一单's share
  assert.equal(turn("tuan", { tuan: 19, split: 60 }, 23), at(23));
  assert.equal(turn("tuan", { tuan: 20, split: 60 }, 23), tomorrow(at(23)));
  // nothing now: when to ask again, to the second; or tomorrow
  const some = { split: 38, tuan: 8, [ALL]: 50 };
  const later = turn("split", some, 5);
  assert.ok(later > at(6.5) && later < at(7), "later today");
  assert.deepEqual([nextTurn("split", some, later), nextTurn("split", some, later - 1000)], [later, later], "then it goes, and not before");
  assert.equal(turn("split", { split: 40, tuan: 20 }, 5), tomorrow(at(5)), "nothing more comes free today: 跟一单 is down to what it keeps");
  assert.equal(turn("split", { split: 30, tuan: 8, [ALL]: 79 }, 5), tomorrow(at(5)), "nor with that many gone");
  // a bigger plan: the day's number is another, 跟一单's share is still what it is
  assert.deepEqual([mailsADay(undefined), mailsADay(""), mailsADay("1600")], [100, 100, 1600]);
  assert.equal(more(0, 400, 1, 1600), 40);
  // a count of all the site's mails that began in the middle of a day: what the apps sent is known at least
  assert.deepEqual([11, 12].map((h) => turn("split", { split: 20, tuan: 39, [ALL]: 1 }, h)), [at(12), at(12)]);

  // two thousand days as they may come: who comes for a mail when, and nobody short for what was lent
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let [days, borrowed, most] = [0, 0, 0];
  for (let day = 0; day < 2000; day++) {
    const busy = { tuan: Math.floor(random() ** 2 * 90), codes: Math.floor(random() ** 3 * 90), split: Math.floor(random() * 120) };
    const asks = Object.entries(busy).flatMap(([who, n]) => Array.from({ length: n }, () => ({ who, h: random() * 24 }))).sort((a, b) => a.h - b.h);
    const went = { tuan: 0, split: 0, [ALL]: 0 };
    /** how many 跟一单 has sent since 两清 last borrowed one */
    let since = Infinity;
    for (const { who, h } of asks) {
      if (who === "codes") {
        if (went[ALL] < 100) went[ALL]++;
        continue;
      }
      const app = who as "tuan" | "split";
      const goes = turn(app, went, h) === at(h);
      if (app === "split" && went.split < 20) assert.ok(goes, "两清's own always go");
      if (app === "tuan" && !goes) assert.ok(since >= KEPT, "跟一单 isn't turned away before it has sent all that was kept for it");
      if (!goes) continue;
      went[app]++;
      went[ALL]++;
      if (app === "tuan") since++;
      else if (went.split > 20) {
        since = 0;
        borrowed++;
        assert.ok(60 - went.tuan - (went.split - 20) >= KEPT, "跟一单 has twenty of its own left");
        assert.ok(100 - went[ALL] >= 20 + (40 * (24 - h)) / 24, "and the site what the hour asks for");
      }
    }
    assert.ok(went.tuan + went.split <= 80, "all the notices together are never more than they were: the codes keep theirs");
    if (went.split > 20) days++;
    most = Math.max(most, went.split);
  }
  assert.ok(days > 1000 && borrowed > 20_000 && most === 60, `it is lent on most days, and sixty in all at the most (${days}, ${borrowed}, ${most})`);
  // Resend's own count says no more
  assert.ok(usedUp(new Error('resend 429 {"statusCode":429,"message":"You have exceeded your daily email sending quota.","name":"daily_quota_exceeded"}')) && usedUp(new Error("resend 429 monthly_quota_exceeded")));
  assert.ok(!usedUp(new Error('resend 429 {"name":"rate_limit_exceeded"}')) && !usedUp(new Error("no-mail")) && !usedUp(undefined));
}

// ---- 两清's reminders: to anyone, saying who asked ----
const reminder = { app: "split", to: "Nora@Example.com", by: "uAbCdEf123456", subject: "生日的账", text: "Hi Nora，生日的账还有 $36.50 没转给我。", link: "https://changle.ca/split/abc#v=xyz", lang: "zh" } as const;
{
  assert.ok(TO_ANYONE.has("split") && !TO_ANYONE.has("tuan"), "两清 may mail anyone; 跟一单 only accounts here");
  const n = cleanNotice(reminder);
  assert.ok(typeof n !== "string", "a reminder that says who asked is let through");
  assert.equal(n.by, "uAbCdEf123456", "and who asked goes on with it (the reply goes to them)");
  assert.equal(n.to, "nora@example.com");
  assert.equal(cleanNotice({ ...reminder, by: undefined }), "by", "a reminder that doesn't say who asked is turned away");
  assert.equal(cleanNotice({ ...reminder, by: "" }), "by", "nor with nobody");
  assert.equal(cleanNotice({ ...reminder, by: "u 1; DROP" }), "by", "nor with something that isn't an account");
  assert.equal(cleanNotice({ ...reminder, by: 42 }), "by", "nor with a number");
  const t = cleanNotice({ ...good, by: "uAbCdEf123456" });
  assert.ok(typeof t !== "string" && !("by" in t), "跟一单 saying who asked changes nothing: its notices still go to accounts only");
  const m = renderNotice(n as Notice);
  assert.ok(m.html.includes("代「两清」发出") && m.text.endsWith("由 changle.ca 代「两清」发出。"), "the footer names 两清");
  const e = renderNotice(cleanNotice({ ...reminder, lang: "en" }) as Notice);
  assert.ok(e.text.endsWith("Sent by changle.ca for All Square."), "and in English, All Square");
  // to the account that asks itself, at the address only the rooms server knows
  const self = cleanNotice({ ...reminder, to: SELF });
  assert.ok(typeof self !== "string" && self.to === SELF && self.by === "uAbCdEf123456", "to whoever asked: let through, the hub finds the address");
  assert.equal(cleanNotice({ ...reminder, to: SELF, by: undefined }), "by", "nobody asked: there is no self");
  assert.equal(cleanNotice({ ...good, to: SELF, by: "uAbCdEf123456" }), "to", "跟一单 can't: its notices say whom they are for");
}

// ---- what is turned away, and why ----
const bad: [string, unknown, string][] = [
  ["nothing", undefined, "app"],
  ["an app we don't know", { ...good, app: "spam" }, "app"],
  ["no app", { ...good, app: undefined }, "app"],
  ["an address that isn't one", { ...good, to: "leader at example" }, "to"],
  ["two addresses", { ...good, to: "a@example.com, b@example.com" }, "to"],
  ["no subject", { ...good, subject: "   " }, "subject"],
  ["a subject too long", { ...good, subject: "x".repeat(SUBJECT_MAX + 1) }, "subject"],
  ["no text", { ...good, text: "" }, "text"],
  ["text too long", { ...good, text: "字".repeat(TEXT_MAX + 1) }, "text"],
  ["a language we don't have", { ...good, lang: "fr" }, "lang"],
  ["a link elsewhere", { ...good, link: "https://example.com/tuan" }, "link"],
  ["a link that only looks like ours", { ...good, link: "https://changle.ca.evil.com/x" }, "link"],
  ["a link with a password in it", { ...good, link: "https://user:pw@changle.ca/x" }, "link"],
  ["a plain http link", { ...good, link: "http://changle.ca/tuan" }, "link"],
  ["a javascript link", { ...good, link: "javascript:alert(1)" }, "link"],
  ["a local link outside a local run", { ...good, link: "http://127.0.0.1:5173/tuan" }, "link"],
  ["a link that isn't one", { ...good, link: "/tuan/o/ABCDEF" }, "link"],
  ["a link with a quote in it", { ...good, link: 'https://changle.ca/tuan/o/A"B' }, "link"],
];
for (const [what, raw, why] of bad) assert.equal(cleanNotice(raw), why, `${what} is turned away as "${why}"`);
assert.equal(cleanNotice({ ...good, subject: "x".repeat(SUBJECT_MAX) }) !== "subject", true, "a subject at the limit is fine");
assert.ok(typeof cleanNotice({ ...good, link: "http://127.0.0.1:5173/tuan/o/X" }, true) !== "string", "in a local run a local link is fine");
assert.equal(cleanNotice({ ...good, link: "https://example.com/" }, true), "link", "but not a link elsewhere");

// ---- the mail ----
{
  const n = cleanNotice(good) as Notice;
  const m = renderNotice(n);
  assert.equal(m.subject, "新订单 · 大米团");
  assert.ok(m.html.includes("小明下了一单：<br>牛腩 2 磅"), "a line break inside a paragraph is a <br>");
  assert.ok(m.html.includes("<p style") && m.html.includes("合计约 $36。</p>"), "a blank line starts a new paragraph");
  assert.ok(m.html.includes(`href="${good.link}"`) && m.html.includes(">打开</a>"), "the link is the button, in the notice's language");
  assert.ok(m.html.includes("代「跟一单」发出"), "the footer names the app in Chinese");
  assert.ok(m.text.startsWith(n.text) && m.text.includes(`打开: ${good.link}`) && m.text.includes("代「跟一单」发出"), "the plain-text version has the text, the link and the footer");
}
{
  const n = cleanNotice({ ...good, lang: "en", subject: "New order", text: "Ann ordered 2 lb of brisket." }) as Notice;
  const m = renderNotice(n);
  assert.ok(m.html.includes(">Open</a>") && m.html.includes("Sent by changle.ca for Count Me In."), "the frame speaks English for an English notice");
  assert.ok(m.text.includes("Open: ") && m.text.endsWith("Sent by changle.ca for Count Me In."));
}
{
  const n = cleanNotice({ ...good, text: `<script>alert("x")</script> & <b>bold</b>`, link: undefined }) as Notice;
  const m = renderNotice(n);
  assert.ok(!m.html.includes("<script>") && m.html.includes("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &lt;b&gt;bold&lt;/b&gt;"), "text can't put tags into the mail");
  assert.ok(!m.html.includes("href="), "no link, no button");
  assert.equal(m.text.split("\n\n").length, 2, "no link: the text and the footer only");
}

console.log("mail.test: all passed");
