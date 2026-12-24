import assert from "node:assert/strict";
import test from "node:test";
import { inviteText, nudgeText, resultText, rollText, type InviteWords, type NudgeWords, type ResultWords, type RollWords, type Tone } from "../src/engine/copy";
import { best, reason, tally, type Tally } from "../src/engine/rank";
import type { Weather } from "../src/engine/weather";
import { dateLabel, daysRange, slotLabel } from "../src/engine/slots";
import type { Lang, Part, Person } from "../src/engine/types";

const tones: Tone[] = ["plain", "easy", "funny"];
const languages: Lang[] = ["zh", "en"];
const picks = [0, 1, 2];
// Eight code points in the title; three in each name; seven in the deadline.
// Every field includes punctuation and an emoji, which must survive without escaping.
const title = '周末，"一起聚🙂';
const names = ['，"🙂', '"🙂，', '🙂，"'];
const deadlines: Record<Lang, string> = { zh: "周四晚上八点半", en: "Thu 8pm" };
const url = "https://example.com/when/abcd2345?from=chat&lang=zh#times";
const days = ["2026-11-13", "2026-11-21", "2026-11-26"];
const invite: InviteWords = { title, url, days };
const nudge: NudgeWords = { title, url, missing: names };
const result: ResultWords = { title, url, day: "2026-11-21", part: "eve", coming: 7, asked: 10, maybe: names };

type Kind = "invite" | "nudge" | "result";
function render(kind: Kind, tone: Tone, lang: Lang, pick?: number): string {
  if (kind === "invite") return inviteText({ ...invite, deadline: deadlines[lang] }, tone, lang, pick);
  if (kind === "nudge") return nudgeText({ ...nudge, deadline: deadlines[lang] }, tone, lang, pick);
  return resultText(result, tone, lang, pick);
}

function checkMessage(text: string, lang: Lang, expectedNames: string[] = []): void {
  assert.ok(text.includes(title), "the exact title survives");
  assert.equal(text.split("\n").at(-1), url, "the URL is alone on the last line");
  assert.equal(text.split(url).length, 2, "the link appears exactly once");
  for (const name of expectedNames) assert.ok(text.includes(name), `the exact name survives: ${name}`);
  const body = text.slice(0, -(url.length + 1));
  const limit = lang === "zh" ? 70 : 220;
  assert.ok([...body].length <= limit, `${[...body].length}/${limit}: ${body}`);
  // Stay within the limit even for callers counting UTF-16 units instead of code points.
  assert.ok(body.length <= limit, `${body.length}/${limit} UTF-16 units: ${body}`);
  let authored = body.replace(title, "");
  for (const name of expectedNames) authored = authored.replaceAll(name, "");
  assert.doesNotMatch(authored, /\p{Extended_Pictographic}/u, "these templates add no emoji");
  assert.doesNotMatch(authored, /[!！]{2}/u);
}

for (const kind of ["invite", "nudge", "result"] as const) {
  for (const tone of tones) {
    for (const lang of languages) {
      test(`${kind} / ${tone} / ${lang}: three short, distinct, repeatable variants with literal user text`, () => {
        const texts = picks.map((pick) => render(kind, tone, lang, pick));
        assert.equal(new Set(texts).size, 3);
        assert.equal(render(kind, tone, lang), texts[0], "the default is variant zero");
        for (const pick of picks) {
          checkMessage(texts[pick], lang, kind === "invite" ? [] : names);
          assert.equal(render(kind, tone, lang, pick), texts[pick]);
          for (const lap of [1, 2, 100]) assert.equal(render(kind, tone, lang, pick + 3 * lap), texts[pick]);
        }
      });
    }
  }
}

test("ordinary eight-character titles, three three-character names and seven-character deadlines fit too", () => {
  for (const lang of languages) for (const tone of tones) for (const pick of picks) {
    const ordinaryTitle = lang === "zh" ? "周末一起出来聚聚" : "Catch-up";
    const ordinaryNames = lang === "zh" ? ["阿小陈", "阿小李", "阿小王"] : ["Amy", "May", "Sam"];
    for (const text of [
      inviteText({ ...invite, title: ordinaryTitle, deadline: deadlines[lang] }, tone, lang, pick),
      nudgeText({ ...nudge, title: ordinaryTitle, missing: ordinaryNames, deadline: deadlines[lang] }, tone, lang, pick),
      resultText({ ...result, title: ordinaryTitle, maybe: ordinaryNames }, tone, lang, pick),
    ]) {
      assert.ok(text.includes(ordinaryTitle));
      assert.equal(text.split("\n").at(-1), url);
      assert.ok(text.slice(0, -(url.length + 1)).length <= (lang === "zh" ? 70 : 220), text);
    }
  }
});

test("invitations use the shared labels for a single day and the ends of each range", () => {
  for (const lang of languages) for (const tone of tones) for (const pick of picks) {
    for (const dates of [["2026-11-13"], days, ["2026-12-31", "2027-01-01"], ["2028-02-29"]]) {
      const text = inviteText({ ...invite, days: dates }, tone, lang, pick);
      const range = daysRange(dates[0], dates.at(-1)!, lang);
      assert.ok(text.includes(range), text);
      if (dates.length > 2) assert.ok(!text.includes(dateLabel(dates[1], lang)), "don't list every day");
      checkMessage(text, lang);
    }
  }
});

test("deadlines are optional and used literally in every invitation and nudge", () => {
  for (const lang of languages) for (const tone of tones) for (const pick of picks) {
    const calls = [
      (deadline?: string) => inviteText({ ...invite, deadline }, tone, lang, pick),
      (deadline?: string) => nudgeText({ ...nudge, deadline }, tone, lang, pick),
    ];
    for (const call of calls) {
      const without = call();
      assert.equal(without, call(""));
      assert.doesNotMatch(without, /截止|之前|前填|deadline|reply by/i);
      for (const deadline of [deadlines[lang], '周四，"🙂 8 点', "Thursday 8 p.m."]) {
        const withDeadline = call(deadline);
        assert.equal(withDeadline.split(deadline).length, 2);
        assert.ok(withDeadline.includes(lang === "zh" ? `${deadline} 前` : `by ${deadline}`));
      }
    }
  }
});

test("where the time sets itself at the deadline, the words for the group say so", () => {
  const at: Record<Lang, string> = { zh: "11月19日 周四 20:00", en: "Thu, Nov 19, 8 pm" };
  const says: Record<Lang, RegExp> = { zh: /最晚 11月19日 周四 20:00 自动定时间，在那之前填好。\n/, en: / The time gets set Thu, Nov 19, 8 pm, so please reply before then\.\n/ };
  for (const lang of languages) for (const tone of tones) for (const pick of picks) {
    const auto = { deadline: at[lang], auto: true };
    for (const text of [inviteText({ ...invite, ...auto }, tone, lang, pick), nudgeText({ ...nudge, ...auto }, tone, lang, pick), rollText({ ...roll, ...auto }, tone, lang, pick)]) {
      assert.match(text, says[lang]);
      assert.equal(text.split("\n").at(-1), url);
    }
    // on, with no deadline: nothing is said of one
    for (const text of [inviteText({ ...invite, auto: true }, tone, lang, pick), nudgeText({ ...nudge, auto: true }, tone, lang, pick)]) assert.doesNotMatch(text, /自动|gets set/);
  }
});

test("an English deadline that ends in a full stop doesn't get a second one", () => {
  for (const tone of tones) for (const pick of picks) {
    const text = inviteText({ ...invite, deadline: "Thursday 8 p.m." }, tone, "en", pick);
    assert.ok(text.includes("by Thursday 8 p.m.\n"), text);
    assert.ok(inviteText({ ...invite, deadline: "Thu 8pm" }, tone, "en", pick).includes("by Thu 8pm.\n"));
  }
});

test("nudges address unknown guests, name up to five, and count six or more", () => {
  const six = ["小陈", "Alex", ...names, "Sam"];
  for (const lang of languages) for (const tone of tones) for (const pick of picks) {
    for (const missing of [[], [six[0]], six.slice(0, 5), six, Array.from({ length: 40 }, (_, i) => `guest-${i}`)]) {
      const text = nudgeText({ ...nudge, missing, deadline: deadlines[lang] }, tone, lang, pick);
      checkMessage(text, lang, missing.length <= 5 ? missing : []);
      if (!missing.length) assert.ok(text.includes(lang === "zh" ? "还没填的朋友" : "Anyone who hasn't answered yet"));
      if (missing.length > 5) {
        assert.ok(text.includes(lang === "zh" ? `${missing.length} 位朋友` : `${missing.length} replies`));
        for (const name of missing) assert.ok(!text.includes(name), "a long list is counted, not partly named");
      }
    }
  }
});

test("every result uses the shared date/part label and agrees with rank's attendance reason", () => {
  for (const lang of languages) for (const tone of tones) for (const pick of picks) {
    for (const part of ["am", "pm", "eve", "day"] as Part[]) for (const count of [0, 1, 3, 4, 40]) {
      const maybe = Array.from({ length: count }, (_, i) => names[i % names.length]);
      const people: Person[] = Array.from({ length: count + 7 }, (_, i) => ({ id: String(i), name: maybe[i - 7] ?? `person-${i}`, must: false, proxy: false, answers: {}, at: 0 }));
      const tally: Tally = { slot: `${result.day}:${part}`, day: result.day, part, yes: people.slice(0, 7).map((p) => p.id), maybe: people.slice(7).map((p) => p.id), no: [], meet: null, out: null };
      const text = resultText({ ...result, part, asked: people.length, maybe }, tone, lang, pick);
      assert.ok(text.includes(slotLabel(result.day, part, lang)), text);
      assert.ok(text.includes(reason(tally, people, lang)), text);
      if (count <= 3) for (const name of maybe) assert.ok(text.includes(name));
      else for (const name of names) assert.ok(!text.includes(name), "four or more maybes are counted");
      checkMessage(text, lang, count <= 3 ? maybe : []);
    }
  }
});

test("every week: the next one's words have its date, who comes and who can't, in every tone and language, each its own", () => {
  for (const lang of languages) {
    const seen = new Set<string>();
    for (const tone of tones)
      for (const pick of picks) {
        const said = resultText({ ...result, title: "羽毛球", coming: 5, asked: 9, maybe: ["玲玲"], weekly: "next", away: ["阿杰", "Kevin"] }, tone, lang, pick);
        const [name, body, last, ...more] = said.split("\n");
        assert.deepEqual([name, last, more], [lang === "zh" ? "「羽毛球」" : '"羽毛球"', url, []]);
        const when = slotLabel("2026-11-21", "eve", lang);
        assert.ok(body.includes(when), body);
        assert.ok(body.includes(lang === "zh" ? "5 个人来，玲玲 尽量来，阿杰、Kevin 来不了。" : "5 coming, 玲玲 will try, 阿杰, Kevin can't make it."), body);
        assert.ok([...body].length <= (lang === "zh" ? 70 : 220), body);
        assert.doesNotMatch(said, /undefined|null|\.\.|。。|—/);
        seen.add(body);
      }
    assert.equal(seen.size, tones.length * picks.length, "nine of them");
  }
});

test("nobody free is said as it is, without adding maybes to the free count; everyone free is said in so many words", () => {
  for (const lang of languages) for (const tone of tones) for (const pick of picks) {
    const none = resultText({ ...result, coming: 0, asked: 7 }, tone, lang, pick);
    assert.ok(none.includes(lang === "zh" ? "7 个人里 0 个有空" : "0 of 7 free"));
    assert.ok(none.includes(lang === "zh" ? "尽量来" : "will try"));
    const all = resultText({ ...result, coming: 7, asked: 7, maybe: [] }, tone, lang, pick);
    assert.ok(all.includes(lang === "zh" ? "7 个人都能来" : "All 7 can come"));
    assert.doesNotMatch(all, /尽量来|will try/);
    // one person alone isn't "everyone"
    assert.ok(resultText({ ...result, coming: 1, asked: 1, maybe: [] }, tone, lang, pick).includes(lang === "zh" ? "1 个人里 1 个有空" : "1 of 1 free"));
  }
});

test("whoever was asked and hasn't said is told where they still can, by name when there are few", () => {
  for (const lang of languages) for (const tone of tones) for (const pick of picks) {
    const said = (missing: string[], starts: number[] = []) => resultText({ ...result, missing, starts }, tone, lang, pick).split("\n");
    assert.equal(said(["佳佳", "Leo"]).at(-2), lang === "zh" ? "佳佳、Leo，来的话点链接说一声。" : "佳佳, Leo: tap the link if you can come.");
    assert.ok(!said(Array.from({ length: 6 }, (_, i) => `朋友${i}`)).join().includes("朋友0"));
    assert.equal(said(["Leo"], [1080, 1110]).length, said([]).length + 2, "after the start times");
    assert.equal(said(["Leo"]).at(-1), url);
  }
});

test("start times being asked about have a line of their own, right over the link they're tapped at", () => {
  for (const lang of languages) for (const tone of tones) for (const pick of picks) {
    const lines = resultText({ ...result, starts: [1080, 1110, 1140] }, tone, lang, pick).split("\n");
    assert.equal(lines.at(-1), url);
    assert.equal(lines.at(-2), lang === "zh" ? "几点开始：18:00、18:30、19:00？点你可以的。" : "What time to start: 6 pm, 6:30 pm, 7 pm? Tap what suits you.");
    assert.equal(resultText({ ...result, starts: [] }, tone, lang, pick), resultText(result, tone, lang, pick));
  }
});

test("user text is never trimmed, interpreted as placeholders, escaped, or truncated", () => {
  const literal = '  ，"🙂 ${title} <b>&\n下一行  ';
  for (const lang of languages) for (const tone of tones) for (const pick of picks) {
    for (const text of [
      inviteText({ ...invite, title: literal }, tone, lang, pick),
      nudgeText({ ...nudge, title: literal, missing: [literal] }, tone, lang, pick),
      resultText({ ...result, title: literal, maybe: [literal] }, tone, lang, pick),
    ]) {
      assert.ok(text.includes(literal));
      assert.equal(text.split("\n").at(-1), url);
      assert.ok(!text.includes("&lt;"));
    }
    assert.ok(nudgeText({ ...nudge, missing: [literal] }, tone, lang, pick).includes(literal));
    assert.ok(resultText({ ...result, maybe: [literal] }, tone, lang, pick).includes(literal));
  }
});

test("variant selection is deterministic for negative, fractional, and non-finite picks too", () => {
  for (const kind of ["invite", "nudge", "result"] as const) for (const lang of languages) for (const tone of tones) {
    assert.equal(render(kind, tone, lang, -1), render(kind, tone, lang, 2));
    assert.equal(render(kind, tone, lang, 4.9), render(kind, tone, lang, 1));
    for (const pick of [NaN, Infinity, -Infinity]) assert.equal(render(kind, tone, lang, pick), render(kind, tone, lang, 0));
  }
});

test("result: the forecast for the time that was set is a line of its own, over the link", () => {
  const rain: Weather = { sky: "rain", night: true, chance: null, temp: 4, of: "low", wet: true };
  const showers: Weather = { sky: "rain", night: false, chance: 40, temp: 9, of: "high", wet: false };
  const said: Record<Lang, [string, string]> = {
    zh: ["天气预报：有雨 · 最低 4°，适合室内", "天气预报：40% 可能下雨 · 最高 9°"],
    en: ["Forecast: Rain · low 4°, better indoors", "Forecast: 40% chance of rain · high 9°"],
  };
  for (const tone of tones) {
    for (const lang of languages) {
      for (const pick of picks) {
        const without = resultText(result, tone, lang, pick);
        assert.equal(resultText({ ...result, weather: null }, tone, lang, pick), without, "no forecast, no line");
        [rain, showers].forEach((weather, i) => {
          const lines = resultText({ ...result, weather }, tone, lang, pick).split("\n");
          assert.equal(lines.at(-1), url, "the link is still last, on its own");
          assert.equal(lines.at(-2), said[lang][i]);
          assert.equal([...lines.slice(0, -2), url].join("\n"), without, "the rest is the message as it was");
        });
      }
    }
  }
});

// ---------- how far it has got: who has filled in, the best time so far, whom it asks for what ----------
const sat = "2026-11-21";
const guest = (name: string, answer: 1 | 2 = 2): Person => ({ id: name, name, must: false, proxy: false, answers: { [`${sat}:eve`]: answer }, times: {}, at: 0 });
const three = ["佳佳", "老王", "Steve"].map((name) => guest(name));
const bestOf = (people: Person[]) => best(tally({ days: [sat], grain: "periods", people, minPeople: 2 }))[0];
const none = { names: [], n: 0 };
const roll: RollWords = { title: "吃火锅", url, people: three, left: none, best: bestOf(three), ask: "rest" };

test("the roll reads as a group counts itself in: names one to a line, the best time, what's left to do, the link", () => {
  assert.equal(rollText(roll, "easy", "zh"), `「吃火锅」\n3 个人填好了：\n1. 佳佳\n2. 老王\n3. Steve\n现在最合适：11月21日 周六 晚上，3 个人都能来。\n还没填的点一下链接，十来秒就好。\n${url}`);
  assert.equal(rollText({ ...roll, ask: "host" }, "easy", "zh"), `「吃火锅」\n大家都填好了：\n1. 佳佳\n2. 老王\n3. Steve\n最合适：11月21日 周六 晚上，3 个人都能来。\n发起人来定一下吧，点链接就行。\n${url}`);
  assert.equal(rollText(roll, "plain", "en"), `"吃火锅"\n3 have answered so far:\n1. 佳佳\n2. 老王\n3. Steve\nBest so far: Sat, Nov 21, evening. All 3 can come.\nIf you haven't yet, please add your free times at the link.\n${url}`);
  // the host passes it on once everyone is in: nobody has to be asked for anything
  const own = rollText({ ...roll, ask: null }, "easy", "zh");
  assert.equal(own.split("\n").at(-2), "最合适：11月21日 周六 晚上，3 个人都能来。");
});

test("the roll says who is still to answer and by when, and never ends without its link", () => {
  for (const lang of languages) for (const tone of tones) for (const pick of picks) for (const ask of ["rest", "host", null] as const) {
    const text = rollText({ ...roll, title, ask, left: ask === "rest" ? { names, n: names.length } : none, deadline: deadlines[lang] }, tone, lang, pick);
    assert.ok(text.includes(title));
    assert.equal(text.split("\n").at(-1), url);
    assert.equal(text.split(url).length, 2);
    for (const { name } of three) assert.ok(text.includes(name));
    assert.equal(text.includes(deadlines[lang]), ask === "rest", "only those still to answer have a deadline");
    if (ask === "rest") for (const name of names) assert.ok(text.includes(name));
    assert.ok(text.includes(reason(roll.best!, three, lang)), "the best time says who as the page does");
    // WeChat turns a message that starts with #接龙 into a list of its own, where nobody would open the link
    assert.doesNotMatch(text, /^#|接龙/);
  }
  const six = [...names, "小陈", "Alex", "Sam"];
  assert.match(rollText({ ...roll, left: { names: six, n: 6 } }, "easy", "zh"), /\n还差 6 个\n/);
  assert.match(rollText({ ...roll, left: { names: six, n: 6 } }, "easy", "en"), /\n6 still to answer\n/);
  // chairs nobody has taken have no names
  assert.match(rollText({ ...roll, left: { names: [], n: 2 } }, "easy", "zh"), /\n还差 2 个\n/);
  assert.match(rollText({ ...roll, left: { names: [], n: 2 } }, "easy", "en"), /\n2 still to answer\n/);
});

test("the roll has three variants for each tone and language, whomever it asks", () => {
  for (const lang of languages) for (const tone of tones) for (const ask of ["rest", "host"] as const) {
    const texts = picks.map((pick) => rollText({ ...roll, ask }, tone, lang, pick));
    assert.equal(new Set(texts).size, 3);
    assert.equal(rollText({ ...roll, ask }, tone, lang, 3), texts[0]);
  }
});

test("a long roll runs on in one line, and past thirty the rest are counted", () => {
  const crowd = (n: number) => Array.from({ length: n }, (_, i) => guest(`客${i + 1}`));
  const lines = (n: number, lang: Lang) => rollText({ ...roll, people: crowd(n), best: null }, "easy", lang).split("\n");
  assert.equal(lines(8, "zh")[9], "8. 客8");
  assert.equal(lines(9, "zh")[2], "客1、客2、客3、客4、客5、客6、客7、客8、客9");
  assert.ok(lines(40, "zh")[2].endsWith("客30，还有 10 个"));
  assert.ok(lines(40, "en")[2].endsWith("客30 and 10 more"));
});

test("with no time that suits enough of them, the roll says nothing of one, and never asks the host to set it", () => {
  assert.doesNotMatch(rollText({ ...roll, best: null }, "easy", "zh"), /最合适/);
  const done = rollText({ ...roll, best: null, ask: "host" }, "easy", "zh");
  assert.match(done, /\n这几天还没凑上，得换几天。\nhttps/);
  assert.doesNotMatch(done, /发起人/);
});
