/*
 * Truth or dare on the phone (src/games/truthRules.ts). Run with `npx tsx tests/truth.test.ts`
 *  1. A fair bottle: who it may land on.
 *  2. Names on the ring: a long one gets smaller, then cut short.
 *  3. What one phone keeps between games: the table's own cards (and how they go into the other language), and which cards it has met, on any evening.
 *  4. Each player's limits: which cards they skip.
 *  5. The table's soundtrack on one phone: a slow, quiet groove for each heat.
 *  8. Christmas, New Year's and Lunar New Year: when, how their cards are dealt, and what's on them.
 *  9. What breaks along the way doesn't stop what moves: the bottle comes to rest on every phone.
 */
const store = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
};

const { fairSeats, headStart } = await import("../src/shared/truthFair");
const { breakLines, emsOf, freshFirst, fitLines, layLines, marked, unmarked, markMet, meant, meantSays, ownLang, OWN_MAX, phrasesOf, readMet, readOwn, readSeating, seatedTonight, writeOwn, writeSeating } = await import("../src/games/truthRules");
const { DARES, TRUTHS, SECRETS, limitsOf, heatFor, SAY_NO, sayNo, saysNo } = await import("../src/data/truthDare");
const { FESTIVE, WORLD, cardAt, dealsNow, deckSizes, grown, placesOf, woven } = await import("../src/data/truthFestive");
const { countries, fromOf, LANDS } = await import("../src/data/truthWorld");
const { seasonOf } = await import("../src/shared/season");
const { SLIP_MAX } = await import("../src/shared/engine/games/truth");
const { cardRoom, inBoth, says: saysIn, tongueOf, unnamed } = await import("../src/shared/tongue");
const { BEDS } = await import("../src/games/truthMusic");

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}

// 1. a fair bottle
const ids = ["a", "b", "c", "d"];
ok(fairSeats(ids, {}).join() === "a,b,c,d", "nobody picked yet and nobody spinning: anyone");
ok(fairSeats(ids, { spinner: "a" }).join() === "b,c,d", "never the one spinning (the one it picked last), so never the same person twice running");
ok(fairSeats(ids, { spinner: "a", picked: { b: 1 } }).join() === "b,c,d", "one turn ahead is fine: it still surprises");
ok(fairSeats(ids, { spinner: "a", picked: { b: 2, c: 1 } }).join() === "c,d", "nobody two turns ahead of whoever has had the fewest");
ok(fairSeats(ids, { spinner: "a", picked: { b: 5, c: 5, d: 5 } }).join() === "b,c,d", "all even again: anyone");
ok(
  fairSeats(ids, {
    spinner: "a",
    away: (id) => id === "d",
    picked: { b: 3, c: 3 },
  }).join() === "b,c",
  "nobody away, and the fewest counted among those here",
);
ok(fairSeats(ids, { spinner: "a", away: (id) => id !== "a" }).join() === "b,c,d", "everyone else away: anyone but the spinner");
ok(fairSeats(["a"], { spinner: "a" }).join() === "a", "a table of one still points somewhere");
// over a long night nobody sits out: whatever the bottle does inside the rule
const night = ["a", "b", "c", "d", "e", "f", "g"];
const times: Record<string, number> = {};
let spinner = "a";
let seed = 3;
let twice = 0;
let spread = 0;
for (let i = 0; i < 300; i++) {
  const may = fairSeats(night, { spinner, picked: times });
  seed = (seed * 16807) % 2147483647;
  const to = may[seed % may.length];
  times[to] = (times[to] ?? 0) + 1;
  if (to === spinner) twice++;
  spinner = to;
  const counts = night.map((id) => times[id] ?? 0);
  spread = Math.max(spread, Math.max(...counts) - Math.min(...counts));
}
ok(twice === 0, "300 spins round 7 people: never the same person twice running");
ok(spread <= 3, `and nobody ever more than ${spread} turns ahead of anyone else`);
// someone comes late: level with whoever has had the fewest, not picked every other round to catch up
ok(JSON.stringify(headStart({ a: 0, b: 0 }, ["a", "b", "c"], { a: 4, b: 3 })) === '{"a":0,"b":0,"c":3}', "who comes late starts level with the one who has had the fewest turns");
ok(JSON.stringify(headStart({ a: 0, b: 0 }, ["a", "b"], { a: 4, b: 3 })) === '{"a":0,"b":0}', "and nobody else's count changes");
ok(JSON.stringify(headStart({ a: 0 }, ["a", "b"], { a: 4, b: 1 })) === '{"a":0,"b":3}', "who comes back after a while keeps their turns and gets the rest");
ok(JSON.stringify(headStart({ a: 0 }, ["a", "b"], { a: 1, b: 4 })) === '{"a":0,"b":0}', "never less than nothing");
ok(JSON.stringify(headStart({}, ["a", "b"], {})) === '{"a":0,"b":0}', "a table nobody was counted at starts even");
const late = [...night, "h"];
const head = headStart(Object.fromEntries(night.map((id) => [id, 0])), late, times);
const had = { ...times };
let got = 0;
for (let i = 0; i < 40; i++) {
  const may = fairSeats(late, { spinner, picked: times, head });
  seed = (seed * 16807) % 2147483647;
  spinner = may[seed % may.length];
  times[spinner] = (times[spinner] ?? 0) + 1;
  if (spinner === "h") got++;
}
ok(got >= 2 && got <= 9, `someone new after 300 rounds gets ${got} of the next 40, about as many as the rest (${night.map((id) => times[id] - had[id])})`);

// 2. where a card's words may break
ok(phrasesOf("Who here would you call at 3 a.m.?") === null, "English breaks at its spaces");
const asked = phrasesOf("认识在座的人之前，你有没有偷偷上网搜过谁？")!;
ok(asked.length === 2 && asked[0].join("") === "认识在座的人之前，", `a phrase to a comma (${JSON.stringify(asked)})`);
ok(asked[0][0] === "认识" && asked[0].includes("在座的人"), "words stay whole: 的 stays with its word, and 人 with whatever says which");
const timed = phrasesOf("和对面的人对视 20 秒，坚持十秒。")!;
ok(timed.flat().some((w) => /20 ?秒/.test(w)) && timed.flat().some((w) => w.includes("十秒")), `a number keeps its unit (${JSON.stringify(timed)})`);
const deck = { truth: [...TRUTHS, ...FESTIVE.truth, ...WORLD.truth], dare: [...DARES, ...FESTIVE.dare, ...WORLD.dare], secret: [...SECRETS, ...FESTIVE.secret, ...WORLD.secret] };
const every = [...deck.truth, ...deck.dare, ...deck.secret].map((c) => c.zh);
ok(
  every.every((t) => phrasesOf(t)!.flat().join("") === t),
  `no card loses a character (${every.length})`,
);
const starts = every.flatMap((t) => phrasesOf(t)!.flat()).filter((w) => /^[，。！？；：”」）、]/.test(w));
ok(starts.length === 0, `no word starts with a comma or a stop (${starts.slice(0, 3)})`);
ok(layLines("你最近一次心软，答应了吗？", 8).lines === 2 && layLines("你最近一次心软，答应了吗？", 8).bad === 0, "a line ends at the comma when the phrase fits");
ok(layLines("你最近一次为谁心软，答应了吗？", 7).lines === 3 && layLines("你最近一次为谁心软，答应了吗？", 7).bad < 0.2, "a phrase too long for a line goes on between two words");
ok(layLines("你最近一次心软，答应了吗？", 7).lines === 3 && layLines("你最近一次心软，答应了吗？", 7).bad > 0.5, "...which looks bad when only one of them is left over");
ok(marked("你偷吃过别人的东西吗？比如室友的外卖。", 8).split("\u200b").every((x) => !/^西|东$/.test(x)), `a word is never cut (${marked("你偷吃过别人的东西吗？比如室友的外卖。", 8).replace(/\u200b/g, "|")})`);
ok(marked("你偷吃过别人的东西吗？比如室友的外卖。", 9).endsWith("\u200b比如室友的外卖。"), "a phrase that fits a line stays in one piece");
ok(
  [
    ["你过过最惨的一个圣诞节是什么样的？", "圣诞节"],
    ["给圣诞老人口述一封投诉信，三句话。", "圣诞老人"],
    ["坐在左边的人腿上，直到下一轮。", "下一轮"],
    ["你跟家里人撒过最大的谎是什么？", "家里人"],
    ["在座谁发红包最大方？", "最大方"],
    ["和对面的人一起把《铃儿响叮当》唱完一遍。", "把《铃儿响叮当》"],
  ].every(([t, word]) => marked(t, 6).split("\u200b").some((x) => unmarked(x).includes(word))),
  "nor a feast's (圣诞｜节 on two lines, seen on 2026-12-24), nor what a card says often",
);
ok(marked("用三种不同的语气说“我没生气”。", 7).split("\u200b").some((x) => unmarked(x).includes("“我没生气”")), "a few words somebody says stay on one line");
{
  // Safari with keep-all ends a line right after 《 or “, and starts one with 》 or the stop after it: those texts say where not to
  const { glued } = await import("../src/games/truthRules");
  const { GUEST_DARES } = await import("../src/data/truthGuests");
  const quoted = [...every, ...GUEST_DARES.map((c) => c.zh)].filter((t) => /[《》“”（）]/.test(t));
  const loose = quoted.filter((t) => [6, 9, 14].some((k) => !glued(marked(t, k)) || /[《“（][^\u2060]|[^\u2060][》”）]|[》”）][，。！？；：]/.test(marked(t, k)) || unmarked(marked(t, k)) !== t));
  ok(quoted.length > 60 && !loose.length, `${quoted.length} cards with a quote or a title in them: no line ends inside its marks (${loose.slice(0, 2)})`);
  ok(!glued(marked("你最近一次心软，答应了吗？", 7)), "...and the others need nothing said");
}
{
  // the same words as lines for a brush (a card kept as a picture): all of them, in order, none too wide
  const em = (t: string) => [...t].reduce((w, c) => w + (/[\u2e80-\uffef“”…]/.test(c) ? 1 : 0.55), 0);
  const { breakLines } = await import("../src/games/truthRules");
  const bad: string[] = [];
  for (const t of every)
    for (const k of [8, 12]) {
      const lines = breakLines(marked(t, k), k, em);
      const whole = (x: string) => x.replace(/\s/g, "");
      if (whole(lines.join("")) !== whole(t) || lines.some((l) => em(l) > k + 0.01 || !l || /^[，。！？、；：”」）]/.test(l))) bad.push(`${k}: ${lines.join(" / ")}`);
    }
  ok(bad.length === 0, `every card as lines for a picture (${bad.length} wrong${bad.length ? `: ${bad.slice(0, 3).join(" | ")}` : ""})`);
  ok(breakLines("Supercalifragilistic word", 8, em).every((l) => em(l) <= 8), "a word longer than a line is cut to fit");
}
ok(marked("Who here would you call at 3 a.m.?", 6) === "Who here would you call at 3 a.m.?", "English has its spaces");
ok(every.every((t) => [6, 8, 11].every((k) => unmarked(marked(t, k)) === t)), "the marks aside, the words are the card's own");
// every card, at an iPhone's card and at a small one's: big enough to read, and inside its box
for (const [w, h] of [
  [310, 330],
  [280, 120],
]) {
  const set = every.map((t) => ({ t, ...fitLines(t, w, h, { max: Math.floor(w / 8), min: 14, leading: 1.36 }) }));
  const over = set.filter((c) => c.size > 14 && layLines(c.t, c.wide).lines * c.size * 1.36 > h + 1);
  ok(over.length === 0, `${w}x${h}: every card's lines fit its box (${over.length} over)`);
  const middle = set.map((c) => c.size).sort((a, b) => a - b)[set.length >> 1];
  ok(middle >= (h > 200 ? 34 : 26), `${w}x${h}: half the cards are set at ${middle}px or more`);
  // (one or two characters with a line to themselves look forgotten: before, one card in fifteen)
  const lonely = set.filter((c) => breakLines(marked(c.t, c.wide), c.wide + 0.01, emsOf).slice(0, -1).some((l) => l.replace(/[^\u4e00-\u9fffA-Za-z0-9]/g, "").length <= 2));
  ok(lonely.length <= set.length / 60, `${w}x${h}: ${lonely.length} of ${set.length} cards leave a word of one or two characters alone on a line`);
}

// 3a. the table's own cards, kept on this phone
ok(readOwn().length === 0, "no cards of your own to start with");
writeOwn([{ id: "x", k: "dare", text: "学猫叫" }]);
ok(readOwn().length === 1 && readOwn()[0].text === "学猫叫", "kept for next time");
store.set("changle.truth.own.v1", "not json");
ok(readOwn().length === 0, "a broken copy is no cards, not a crash");
store.set(
  "changle.truth.own.v1",
  JSON.stringify([
    { id: 1, k: "dare", text: "x" },
    { id: "y", k: "song", text: "x" },
    { id: "z", k: "truth", text: "ok" },
  ]),
);
ok(readOwn().length === 1 && readOwn()[0].id === "z", "only cards that make sense are read back");
ok(OWN_MAX === SLIP_MAX, "one phone and the rooms server take the same number of cards");
writeOwn([
  { id: "a", k: "dare", text: "学猫叫", lang: "zh", too: "Meow like a cat." },
  { id: "b", k: "dare", text: "666", too: "" },
  { id: "c", k: "truth", text: "你怕什么", too: 5 as never },
]);
ok(JSON.stringify(readOwn().map((c) => c.too)) === '["Meow like a cat.","",null]' && !("too" in readOwn()[2]), "its other half is kept with it, and only if it is one");
ok(readOwn()[0].lang === "zh" && ownLang(readOwn()[1], []) === null && ownLang(readOwn()[2], []) === "zh", "and what it was written in, or what it looks like");

// 3a+. a card in both languages (src/shared/tongue.ts; what the AI makes of it: tests/ai-gloss.test.ts)
ok(JSON.stringify(inBoth("学猫叫", "zh", "Meow")) === '{"zh":"学猫叫","en":"Meow"}' && JSON.stringify(inBoth("Meow", "en", "学猫叫")) === '{"zh":"学猫叫","en":"Meow"}', "whichever it was typed in");
ok(inBoth("学猫叫", "zh").en === "学猫叫" && inBoth("Meow", "en", "").zh === "Meow" && inBoth("🔥", null).en === "🔥", "as it was typed until its other half comes");
ok(saysIn("Where did 老王 go", "en") && !saysIn("老王去哪了", "en") && saysIn("去问 Kev", "zh") && !saysIn("Ask Kev", "zh"), "a name keeps its own letters");
for (const [text, lang] of [
  ["学猫叫", "zh"], ["Meow like a cat", "en"], ["666 🔥", null], ["唱 Let It Go", "zh"], ["玩一局 truth or dare 输了喝", "zh"], ["LOL 笑死", "zh"], ["KTV 唱一首", "zh"], ["send 一个 message 给前任", "zh"],
  ["Who knows 老王 best?", "en"], ["Would you date 老王?", "en"], ["Say “我爱你” to the person on your left", "en"], ["“Hola” en español", "en"],
  ["Kiss 小雨", "en"], ["小雨 has to sing", "en"], ["小雨和 Kev 对视", "zh"], ["小雨 Kev 亲", "zh"], ["小雨", null],
] as const)
  ok(tongueOf(text, ["小雨", "Kev"]) === lang, `${text}: ${lang ?? "nothing to put into words"} (${tongueOf(text, ["小雨", "Kev"])})`);
ok(cardRoom("学猫叫") === 60 && cardRoom("Meow like a cat") === 120 && cardRoom("Meow 一声") === 60 && cardRoom("") === 120, "English has room for twice the letters");
{
  const names = ["小明", "小明明", "Jay", "J", "Ann-Marie", "Jay", " Kev "];
  const a = unnamed("让小明明和jay对视，J 倒数", names);
  ok(a.text === "让P1和P2对视，J 倒数", `nobody's name leaves the phone, the longest first (${a.text})`);
  ok(a.back("P1 and P2 look into each other's eyes. J counts down.") === "小明明 and Jay look into each other's eyes. J counts down.", "and they are back in the answer");
  ok(a.back("P1 looks at somebody") === null && a.back("P1, P2 and P3") === null, "one lost, or one made up: not this card");
  const b = unnamed("Give 小明 and Ann-Marie a hug, no jaywalking", names);
  ok(b.text === "Give P1 and P2 a hug, no jaywalking" || b.text === "Give P2 and P1 a hug, no jaywalking", `a name inside a word is none (${b.text})`);
  ok(b.back(b.text.startsWith("Give P1") ? "抱一下 P1 和 P2，不许乱穿马路" : "抱一下 P2 和 P1，不许乱穿马路") === "抱一下小明和 Ann-Marie，不许乱穿马路", `Chinese closes up round a Chinese name (${b.back("抱一下 P1 和 P2，不许乱穿马路")})`);
  const c = unnamed("跟 Kev 打一局 P1", names);
  ok(c.text === "跟 Q1 打一局 P1" && c.back("Play P1 with Q1") === "Play P1 with Kev", `a card that says P1 itself (${c.text})`);
  ok(unnamed("学猫叫", names).back("Meow") === "Meow" && unnamed("a.b", ["a.b", "(x"]).text === "P1", "no name, nothing changed; a name with a mark in it");
}

// 3b. cards this phone has met, in its own games and at tables online, come last
{
  const { packMet, unpackMet } = await import("../src/shared/truthMet");
  const some = [0, 7, 8, 341, 999, 1000, 1055, 2000, 2109, 3000, 3041];
  ok([...unpackMet(packMet(some))].join() === some.join() && packMet([]) === "" && unpackMet("").size === 0, "places as a few letters, and back");
  const full = ["truth", "dare", "secret"].map((k) => packMet([1, 2, 3].flatMap((h) => (["xmas", "nye", "cny"] as const).flatMap((s) => placesOf(k as "truth", h as 1, s)))));
  ok(full.join().length < 1000, `every card there is: ${full.join().length} letters in one message`);
  ok([null, 5, "!!", "a.b.c.d.e", "x".repeat(5000), {}].every((x) => unpackMet(x).size === 0) && unpackMet(packMet([-1, 1.5, 4000, 4])).size === 1, "anything else is no card at all");

  const mild = placesOf("dare", 1, undefined);
  const order = freshFirst("dare", mild);
  ok(order.length === mild.length && new Set(order).size === mild.length, "every card once");
  const had = order.slice(-3);
  for (const at of had) markMet("dare", at);
  const next = freshFirst("dare", mild);
  ok(had.every((at) => next.slice(0, 3).includes(at)), "the next game deals the other cards first");
  ok(!!cardAt("dare", next.at(-1)!)!.from && !cardAt("dare", next.at(-2)!)!.from, "with those from around the world spread among them");
  markMet("truth", placesOf("truth", 3, undefined)[0]);
  // (the three it has met already aren't dealt again: one of them last in the list would be the first of the new round)
  for (const at of mild.filter((x) => !had.includes(x))) markMet("dare", at);
  ok(unpackMet(readMet().dare).size === 0 && unpackMet(readMet().truth).size === 1, "once every card of a heat has come up it starts over with those, and with nothing else");
  // a phone from before kept them by their words
  store.delete("changle.truth.met.v2");
  store.set("changle.truth.seen.v1", JSON.stringify({ truth: [TRUTHS[4].zh, "a card there isn't any more", 7], dare: [DARES[40].zh, FESTIVE.dare[2].zh] }));
  ok([...unpackMet(readMet().truth)].join() === "4" && [...unpackMet(readMet().dare)].join() === "40,1002" && !store.has("changle.truth.seen.v1") && [...unpackMet(readMet().dare)].length === 2, "what it remembered then, it still does");
  store.set("changle.truth.met.v2", "not json");
  ok(readMet().truth === "" && freshFirst("dare", mild).length === mild.length, "a broken copy is an empty one");
  store.delete("changle.truth.met.v2");
}

// 4. 每人底线: which cards each limit skips, read off their words
const tags = (text: string, kind: "truth" | "dare" | "secret") => limitsOf(text, kind).join();
ok(tags("给左边的人捏肩一分钟。", "dare") === "touch", "a dare that touches someone");
ok(
  tags("和对面的人猜拳，三局两胜。", "dare") === "" && tags("闭上眼，让别人递给你一样东西，只能用手摸，猜是什么。", "dare") === "" && tags("用自己的手，演一段偶像剧里的吻戏。", "dare") === "love",
  "naming a seat, touching a thing or kissing your own hand touches nobody",
);
ok(!deck.dare.some((p) => /愿意的人/.test(p.zh)), "dares name a seat (across, left, next to you), not “someone willing”");
ok(
  saysNo("让左边的人轻轻咬一下你的耳垂（戴耳环先摘），然后老实说心动了没有。") && !saysNo("和对面的人用情侣的语气聊一分钟。") && !saysNo("在座每个人你都要亲一下，亲哪儿由 TA 指：脸颊、额头或者手背。TA 摇头就跳过。"),
  "a dare that touches someone by seat says they can say no, unless the card says it itself",
);
ok(/右边下一个/.test(sayNo("亲一下右边的人的后颈。").zh) && /on your right\. If/.test(sayNo("亲一下右边的人的后颈。").en) && ["亲一下左边的人的脸。", "跟对面的人脸贴脸。", "二选一：亲一下左边的人的嘴，或者让右边的人咬一下你的脖子。", "跟左右两边的人各贴一次脸。"].every((zh) => sayNo(zh) === SAY_NO), "somebody on the right says no: the next on the right is asked, and everybody else's left");
ok(deck.dare.filter((p) => limitsOf(p.zh, "dare").includes("touch") && /左边|对面|旁边/.test(p.zh)).every((p) => saysNo(p.zh) || /不愿意|摇头|不想就/.test(p.zh)), "every such dare in the deck");
ok(tags("邀请一个人跳 30 秒慢舞。", "dare") === "touch" && tags("让右边的人用笔在你手臂上画个纹身，今晚不许洗。", "dare") === "touch", "so do a slow dance and drawing on an arm");
ok(!deck.truth.some((p) => limitsOf(p.zh, "truth").includes("touch")), "no truth touches anyone");
ok(
  tags("给通讯录第三个人打电话，只说一句“我想你了”就挂。", "dare") === "phone" && tags("学家里长辈打电话的样子。", "dare") === "",
  "calling someone uses the phone; acting out a call doesn't",
);
ok(
  tags("你手机里谁的备注名最奇怪？念出来。", "truth") === "phone" && tags("你相册里最奇怪的一张照片是什么？讲讲来历。", "truth") === "",
  "a truth uses the phone only when it's shown or read from",
);
ok(tags("你劈过腿吗？或者被劈过？", "truth") === "love" && tags("你有没有吊着过一个人？为什么？", "truth") === "love", "love lives, however they're put");
ok(tags("你最长多少天没洗澡？", "truth") === "", "and not everything is about love");
ok(
  deck.secret.filter((p) => p.heat === 2 && !p.warm).every((p) => limitsOf(p.zh, "secret", p.love).includes("love")),
  "every spicy whisper is about love lives, but the warm ones",
);
ok(tags("Kiss the person on your left", "dare") === "touch,love" && tags("Text your ex", "dare") === "phone,love", "the table's own cards in English too");
ok(
  heatFor(3, []) === 3 && heatFor(3, ["hot"]) === 2 && heatFor(2, ["hot"]) === 2 && heatFor(3, ["mild"]) === 1 && heatFor(1, ["hot"]) === 1,
  "不要特辣 and 只要温和 cap each player's heat",
);
const clearOfAll = (list: typeof TRUTHS, kind: "truth" | "dare" | "secret") => list.filter((p) => p.heat === 1 && !limitsOf(p.zh, kind).length).length;
ok(
  clearOfAll(TRUTHS, "truth") >= 30 && clearOfAll(DARES, "dare") >= 30 && clearOfAll(SECRETS, "secret") >= 30,
  `with every limit on, still plenty: ${clearOfAll(TRUTHS, "truth")} truths, ${clearOfAll(DARES, "dare")} dares, ${clearOfAll(SECRETS, "secret")} whispers`,
);

// 5. the soundtrack: four bars of sixteen steps a part, slow and quiet enough to talk over
for (const h of [1, 2, 3, "heart"] as const) {
  const s = BEDS[h];
  const bars = [s.bass, s.chords?.prog, s.lead?.bars].filter((x) => x !== undefined);
  ok(bars.every((b) => b.length === 4) && [s.bass, s.lead?.bars].every((b) => !b || b.every((bar) => bar.length === 16)), `heat ${h}: every part of the groove runs four bars`);
  ok(s.bpm >= 60 && s.bpm <= 100 && s.gain <= 0.45, `heat ${h}: ${s.bpm} bpm at ${s.gain}, under the table's talk`);
}
ok(BEDS[1].bpm < BEDS[2].bpm && BEDS[3].kick?.filter(Boolean).length === 2, "spicy runs quicker than mild; 特辣 beats like a heart (two kicks a bar)");
ok(BEDS.heart.bpm < BEDS[1].bpm && !BEDS.heart.hat && !BEDS.heart.clap && BEDS.heart.lead?.inst === "musicbox", "只玩走心: slower than mild, a music box and no drums to speak of");

// 6. that somebody has put them where they sit (the order itself, and everyone's color: tests/crowd.test.ts)
const moved = ["c", "b", "a", "d"];
writeSeating(moved);
ok(JSON.stringify(readSeating()) === JSON.stringify(moved), "the phone keeps the seats for next time");
writeSeating(["seat-2", "seat-1"]);
ok(readSeating()?.join() === "seat-2,seat-1" && readSeating(Date.now() + 13 * 60 * 60 * 1000) === null, "1号 and 2号 for tonight only: another night they're other people");
localStorage.setItem("changle.truth.seats.v1", '{"order":[1,"a","seat-1"]}');
ok(JSON.stringify(readSeating()) === '["a"]', "and drops what isn't a seat");
localStorage.setItem("changle.truth.seats.v1", "nonsense");
ok(readSeating() === null, "or the lot, when it can't be read");

// 7. 左边的人: every card that names a seat is understood, and the one it means is where they really sit
const four = ["a", "b", "c", "d"].map((id) => ({ id, name: id.toUpperCase() }));
const row = (people: { id: string }[]) => people.map((p) => p.id).join("");
writeSeating(["a", "b"]);
ok(seatedTonight() && !seatedTonight(Date.now() + 13 * 60 * 60 * 1000), "seats are tonight's: another evening the same people sit somewhere else");
localStorage.removeItem("changle.truth.seats.v1");
ok(!seatedTonight(), "nobody has been put anywhere: no card can say who that is");
const named = [...deck.truth, ...deck.dare, ...deck.secret].filter((p) => /左边|右边|对面|旁边/.test(p.zh));
const lost = named.filter((p) => !meant(p.zh, four, "a"));
ok(named.length > 60 && lost.length === 1 && lost[0].zh.includes("最好看的人旁边"), `${named.length} cards name a seat, and all but “next to the best-looking one” say whose (${lost.map((p) => p.zh).join(" ")})`);
const apart = named.filter((p) => meant(p.zh, four, "a") && meant(p.en, four, "a")?.side !== meant(p.zh, four, "a")?.side);
ok(!apart.length, `the English says the same seat (${apart.map((p) => p.en).join(" | ")})`);
const who = (text: string, order: { id: string; name: string }[], up: string) => row(meant(text, order, up)?.who ?? []);
ok(who("左边的人", four, "a") === "b" && who("右边的人", four, "a") === "d" && who("对面的人", four, "a") === "c" && who("旁边的人", four, "a") === "bd" && who("左右两边的人", four, "a") === "bd", "clockwise from above, the next one is on the left");
ok(who("左边的人", four, "d") === "a" && who("右边的人", four, "a") === "d", "round the end of the list too");
const five = [...four, { id: "e", name: "E" }];
ok(who("对面的人", five, "a") === "c" && who("对面的人", five, "d") === "a", "an odd table: across is the nearer one on the left");
ok(who("旁边的人", four.slice(0, 2), "a") === "b" && who("左边的人", four.slice(0, 1), "a") === "" && who("左边的人", four, "z") === "", "with two it's the other one; alone, or not here, nobody");
const says = (text: string, up: string, zh: boolean, me?: string) => meantSays(meant(text, [{ id: "a", name: "小美" }, { id: "b", name: "Kevin" }, { id: "c", name: "阿杰" }], up)!, zh, me);
ok(says("左边的人", "a", true) === "左边是 Kevin" && says("左边的人", "b", true) === "左边是阿杰", "a Latin name keeps its space, a Chinese one needs none");
ok(says("旁边的人", "a", true) === "旁边是 Kevin 和阿杰" && says("旁边的人", "b", false) === "阿杰 or 小美" && says("旁边的人", "c", false, "a") === "You or Kevin", `both neighbours (${says("旁边的人", "a", true)} · ${says("旁边的人", "b", false)})`);
ok(says("左边的人", "a", true, "b") === "左边就是你" && says("the person on your left", "a", false, "b") === "On the left: you", "on the phone of the one it means, it's you");
ok(says("从你左边开始数，找到第一个单身的人", "a", true) === "左边从 Kevin 开始" && says("从你左边开始数", "a", false) === "Start with Kevin", "a card that only starts there says so");

ok(who("左边两个人", four, "a") === "bc" && who("the two people on your left", four, "a") === "bc" && who("左边两个人", four.slice(0, 2), "a") === "b", "左边两个人 are the next two round the table");
ok(says("左边两个人", "a", true) === "左边是 Kevin 和阿杰" && says("the two people on your left", "a", false) === "On the left: Kevin and 阿杰", "and the card names both");

// 8. on a feast its own cards are dealt too, by the date in B.C. and on those nights only
const bc = (day: string, time = "20:00") => Date.parse(`${day}T${time}:00-07:00`);
const season = (day: string, time?: string) => seasonOf(bc(day, time)) ?? "none";
ok(season("2026-12-16", "23:59") === "none" && season("2026-12-17", "00:00") === "xmas" && season("2026-12-26", "23:59") === "xmas", "Christmas: December 17 to the end of Boxing Day");
ok(season("2026-12-27", "00:00") === "nye" && season("2026-12-31", "23:59") === "nye" && season("2027-01-01", "00:01") === "nye" && season("2027-01-03", "23:59") === "nye" && season("2027-01-04") === "none", "New Year's: over midnight, to January 3");
ok(season("2027-01-26") === "none" && season("2027-01-27") === "cny" && season("2027-02-06") === "cny" && season("2027-02-20") === "cny" && season("2027-02-21") === "none", "Lunar New Year 2027: ten days before it to the lanterns");
ok(season("2027-07-01") === "none" && season("2027-12-24") === "xmas" && season("2028-01-26") === "cny" && seasonOf(1_000_000) === undefined, "the rest of the year, the years after, and a clock nobody has set");
/**
 * Pieces of other games (data/truthGuests.ts) come in between the rest: the third card of a pile, then every fourth, a song, a drawing, a scene
 * and a small one in turn (so no evening is all songs), never two of a kind running while there's another.
 */
const lentWell = (pile: number[], everyday: (i: number) => boolean) => {
  const at = pile.flatMap((i, n) => (cardAt("dare", i)!.guest ? [n] : []));
  const last = pile.length - [...pile].reverse().findIndex(everyday);
  const kind = (n: number) => {
    const game = cardAt("dare", pile[n])!.guest!.game;
    return game === "dance" || game === "draw" || game === "act" || game === "tune" ? game : "small";
  };
  const kinds = at.map(kind);
  return at.every((n, k) => n === k * 4 + 2 || n >= last) && new Set(kinds.slice(0, 5)).size === 5 && kinds.every((k, i) => !i || k !== kinds[i - 1] || kinds.slice(i).every((x) => x === k));
};
for (const kind of ["truth", "dare", "secret"] as const)
  for (const heat of [1, 2, 3] as const) {
    const plain = placesOf(kind, heat, undefined);
    ok(plain.every((i) => !cardAt(kind, i)!.season && cardAt(kind, i)!.heat === heat), `${kind} ${heat}: no feast, none of their cards (${plain.length})`);
    const world = plain.filter((i) => cardAt(kind, i)!.from);
    ok(world.length >= (kind === "secret" ? 3 : 10) && world.length === WORLD[kind].filter((c) => c.heat === heat).length, `${kind} ${heat}: ${world.length} from around the world`);
    // any other night, dealt from the end: one from around the world, two everyday ones, while they last
    const all = woven(plain, (i) => cardAt(kind, i)).reverse();
    const usual = all.filter((i) => !cardAt(kind, i)!.guest);
    const abroad = usual.flatMap((i, n) => (cardAt(kind, i)!.from ? [n] : []));
    const everyday = (i: number) => !cardAt(kind, i)!.from && !cardAt(kind, i)!.guest && !cardAt(kind, i)!.season;
    /** (for as long as there are everyday ones to go between) */
    const until = usual.length - [...usual].reverse().findIndex(everyday);
    const lent = all.length - usual.length;
    ok(kind === "dare" ? lent >= 20 && lentWell(all, everyday) : !lent, `${kind} ${heat}: ${lent} played with a piece of another game${kind === "dare" ? ", one card in four, of every kind in turn" : ""}`);
    ok(new Set(all).size === plain.length && all.length === plain.length && abroad.every((n, k) => n === k * 3 || n >= until), `${kind} ${heat}: one card in three comes from elsewhere, the first one too`);
    for (const s of ["xmas", "nye", "cny"] as const) {
      const places = placesOf(kind, heat, s);
      const own = places.filter((i) => cardAt(kind, i)!.season);
      const least = kind === "secret" ? [5, 3, 1][heat - 1] : [10, 6, 3][heat - 1];
      ok(places.length === plain.length + own.length && own.length >= least && own.every((i) => cardAt(kind, i)!.season === s && cardAt(kind, i)!.heat === heat), `${kind} ${heat}: ${own.length} for ${s}`);
      // dealt from the end: the first is the feast's, then one in three while they last, and every card once
      const whole = woven(places, (i) => cardAt(kind, i)).reverse();
      const pile = whole.filter((i) => !cardAt(kind, i)!.guest);
      const at = pile.flatMap((i, n) => (cardAt(kind, i)!.season ? [n] : []));
      if (kind === "dare") ok(lentWell(whole, everyday), `${kind} ${heat} ${s}: a piece of another game one in four, of every kind in turn (${whole.length - pile.length})`);
      ok(new Set(whole).size === places.length && whole.length === places.length && at.every((n, k) => n === k * 3), `${kind} ${heat} ${s}: one card in three, the first one too`);
      const far = pile.flatMap((i, n) => (cardAt(kind, i)!.from ? [n] : []));
      const last = pile.length - [...pile].reverse().findIndex(everyday);
      ok(far.every((n, k) => n >= last || (k < at.length ? n === k * 3 + 1 : k === 0 || n - far[k - 1] >= 2)), `${kind} ${heat} ${s}: and one from around the world right after it, never two running`);
    }
  }
ok(woven([1, 2, 3], () => undefined).join() === "1,2,3", "a pile without any stays as it was shuffled");
// 走心: the warm ones are spread among the everyday ones, at every heat, so that one card in six is (the second everyday one is the first of them)
for (const kind of ["truth", "dare", "secret"] as const)
  for (const heat of [1, 2, 3] as const)
    for (const s of [undefined, "nye"] as const) {
      const whole = woven(placesOf(kind, heat, s), (i) => cardAt(kind, i)).reverse().map((i) => cardAt(kind, i)!);
      const feasts = whole.length - [...whole].reverse().findIndex((c) => c.season);
      const daily = whole.flatMap((c, n) => (c.from || c.season || c.guest ? [] : [{ n, warm: !!c.warm }]));
      const at = daily.flatMap((c, n) => (c.warm ? [n] : []));
      const gaps = at.slice(1).map((n, k) => n - at[k]);
      const others = daily.length - at.length;
      const lastOther = daily.length - [...daily].reverse().findIndex((c) => !c.warm);
      ok(at.length >= (kind === "secret" ? 5 : 12) && at[0] === 1 && gaps.every((g, k) => g <= 4 && (g >= 2 || at[k + 1] > lastOther) && (!s || daily[at[k + 1]].n > feasts || g === 2)), `${kind} ${heat}${s ? " on New Year's Eve" : ""}: ${at.length} warm ones among ${others} others, ${s ? "every other one while it lasts" : `one in ${Math.max(...gaps)}`}`);
    }
const first = cardAt("truth", placesOf("truth", 1, "xmas").findLast((i) => cardAt("truth", i)!.season)!)!;
ok(dealsNow(first, 1, "xmas") && !dealsNow(first, 1, "nye") && !dealsNow(first, 1, undefined) && !dealsNow(first, 2, "xmas") && !dealsNow(cardAt("truth", 5000), 1, "xmas") && dealsNow(TRUTHS[0], TRUTHS[0].heat, undefined), "a pile kept past the feast, or from another version, deals none of what isn't tonight's");
const festive = [...FESTIVE.truth, ...FESTIVE.dare, ...FESTIVE.secret];
ok(new Set(every).size === every.length, "none of them is a card the deck has already");
ok(new Set(festive.map((p) => p.en)).size === festive.length, "nor twice in English");
const both = (p: { zh: string; en: string }) => p.zh + p.en;
ok(!festive.some((p) => p.season === "nye" && /今年|明年|去年|\b(this|next|last) year\b/i.test(both(p))), "New Year's cards are right on both sides of midnight");
ok(!festive.some((p) => p.heat === 1 && /喝|酒|干杯|前任|亲|\b(ex|kiss|drink)\b/i.test(both(p).replace(/亲戚|亲手/g, ""))), "the mild ones are for the whole family");
ok(!festive.some((p) => /圣诞老人.{0,6}(不存在|假的)|Santa.{0,12}(isn't real|not real|doesn't exist)/i.test(both(p))), "and none gives Santa away");

// 8b. from around the world: where from, what people do there, and what to do now
const world = [...WORLD.truth, ...WORLD.dare, ...WORLD.secret];
{
  const { existsSync } = await import("node:fs");
  const flags = [...new Set(world.map((c) => c.from.flag))];
  const lost = flags.filter((f) => !existsSync(new URL(`../public/art/flags/${f}.svg`, import.meta.url)));
  ok(!lost.length && flags.length === new Set(Object.values(LANDS).map((l) => l.flag)).size, `${world.length} cards from ${countries(flags)} countries, each with its flag (${lost.join()})`);
  ok(countries(["gb", "gb-sct", "gb-wls", "fr"]) === 2, "Scotland and Wales have flags of their own, and are the UK");
  // the same country is called the same in the king's game
  const { PLACES } = await import("../src/data/kingWorld");
  const theirs = Object.values(PLACES as Record<string, { flag: string; zh: string; en: string }>);
  const apart = Object.values(LANDS).filter((l) => theirs.some((p) => p.flag === l.flag) && !theirs.some((p) => p.flag === l.flag && p.zh === l.zh && p.en === l.en) && !l.zh.includes("广西"));
  ok(!apart.length, `and called what 国王游戏 calls it (${apart.map((l) => `${l.zh} ${l.en}`).join()})`);
  const parts = world.flatMap((c) => [c.zh, c.en, c.from.why.zh, c.from.why.en, c.from.name.zh, c.from.name.en, c.from.place.zh, c.from.place.en]);
  ok(parts.every((t) => t.trim() === t && t && !t.includes("|")), "nothing of a card is empty, and nothing is left of how they're written down");
  ok(world.every((c) => /[。？！”]$/.test(c.from.why.zh) && /[.?!”]$/.test(c.from.why.en) && /[。？！]$/.test(c.zh) && /[.?!]$/.test(c.en)), "whole sentences, all of them");
  ok(world.every((c) => c.from.why.zh.length <= 44 && c.from.why.en.length <= 170 && c.zh.length <= 44 && c.en.length <= 160), "and short ones: there are two of them on a card");
  const drinks = /喝|酒|干杯|\b(drink|drinks|drinking|drank|wine|beer|sip)\b/i;
  ok(!world.some((c) => c.heat === 1 && drinks.test(c.zh + c.en + c.from.why.zh + c.from.why.en)), "the mild ones say nothing of drinking");
  const wet = [...WORLD.dare].filter((c) => /喝|干杯/.test(c.zh));
  ok(wet.length > 0 && wet.every((c) => !!c.custom && !!c.dry && !drinks.test(c.custom.zh + c.custom.en + c.dry.zh + c.dry.en)), `${wet.length} drink: a table with its own penalty gets other words, over the card's too`);
  ok(fromOf(wet[0], true)!.why.zh === wet[0].dry!.zh && fromOf(wet[0], false) === wet[0].from && fromOf(world[0], true) === world[0].from && fromOf(TRUTHS[0], false) === undefined, "and only that table");
  ok(!world.some((c) => /台湾|香港|西藏|Taiwan|Hong Kong|Tibet|哈卡|haka/i.test(c.zh + c.en + Object.values(c.from.place).join() + Object.values(c.from.why).join())), "none of the few places and customs that are no party game");
  // a game that was going when they went up gets them too, once
  const sizes = deckSizes();
  const { world: _, ...before } = sizes;
  const pile = placesOf("dare", 2, undefined).filter((i) => i < 1000).slice(0, 40);
  const more = grown({ dare2: pile }, before, (a) => a).dare2;
  ok(more.length === 40 + WORLD.dare.filter((c) => c.heat === 2).length && pile.every((i) => more.includes(i)) && more.filter((i) => i >= 1000).every((i) => !!cardAt("dare", i)!.from), "a game from before them has them shuffled in");
  ok(grown({ dare2: more }, sizes, (a) => a).dare2 === more, "and only once");
}

// 9. one loop moves everything on the page, and used to be over for good as soon as anything in it threw, or a frame it
// had asked for never came: then the bottle never came to rest, and whoever it picked had nothing to press
{
  const frames: ((t: number) => void)[] = [];
  Object.assign(globalThis, { requestAnimationFrame: (f: (t: number) => void) => frames.push(f) });
  const { frame, cancelFrame, frameData } = await import("motion/react");
  const { mindFrames } = await import("../src/lib/frames");
  const { quietly } = await import("../src/lib/safely");
  const next = () => frames.splice(0).forEach((f) => f(performance.now()));
  let broke = 0;
  let ran = 0;
  const breaks = () => {
    broke++;
    if (broke === 2) throw new Error("made up");
  };
  const goes = () => void ran++;
  frame.update(breaks, true);
  frame.update(goes, true);
  for (let i = 0; i < 6; i++) next();
  ok(broke === 6 && ran === 6 && !frameData.isProcessing, `something throws in one frame: every other one is drawn (${broke}, ${ran})`);
  cancelFrame(breaks);
  cancelFrame(goes);
  for (let i = 0; i < 3; i++) next();
  ok(broke === 6 && ran === 6, "and it can still be stopped");
  let moved = 0;
  const moves = () => void moved++;
  frame.update(moves, true);
  next();
  frames.length = 0;
  for (let i = 0; i < 3; i++) next();
  ok(moved === 1, "a frame that never comes: nothing moves any more");
  mindFrames();
  for (let i = 0; i < 6; i++) next();
  ok(moved >= 3 && !frameData.isProcessing, `...until somebody looks, and it all goes on (${moved})`);
  const heard: string[] = [];
  const cues = quietly({ ding: (n: number) => heard.push(`ding ${n}`), broken: () => { throw new Error("made up"); } });
  cues.ding(1);
  cues.broken();
  cues.ding(2);
  ok(heard.join() === "ding 1,ding 2", "a sound that can't be made is only a sound missing");
}

// 结算: who earned what (games/truthScores.ts), and the film that gives it to them (games/truthFilm.ts)
{
  const { board, scoresOf, shown, totals, winners } = await import("../src/games/truthScores");
  const ids = ["a", "b", "c", "d", "e"];
  const picked = { a: 4, b: 2, c: 4, d: 1 };
  const tally = { a: { t: 3, d: 1 }, b: { d: 1, s: 1 }, c: { t: 1, p: 3 }, d: { p: 1, n: 1 }, e: { n: 0 } };
  const scores = scoresOf(ids, picked, tally);
  const won = winners(scores);
  const of = (key: string) => won.find((w) => w.award.key === key)?.who.join() ?? "";
  ok(of("picked") === "a,c" && of("t") === "a" && of("d") === "a,b" && of("n") === "d" && of("p") === "c", `each title goes to whoever has most of it, shared when it's a tie (${won.map((w) => `${w.award.key}:${w.who}`)})`);
  ok(shown(scores).map((w) => w.award.key).join() === "t,d,n,p,picked", "the bottle's own favourite is given last");
  const lines = board(scores);
  ok(lines.map((l) => l.id).join() === "a,c,b,d,e", `the board goes by how often the bottle picked them (${lines.map((l) => l.id)})`);
  ok(lines.every((l) => l.titles.length && l.titles.every((t) => t.zh && t.en)) && lines.find((l) => l.id === "e")!.titles[0].zh === "瓶子没找到 TA" && !lines.find((l) => l.id === "e")!.won, "nobody goes home without a line, whoever was never picked too");
  const all = totals(scores);
  ok(all.spins === 11 && all.t === 4 && all.d === 2 && all.s === 1 && all.p === 4, `and it all adds up (${JSON.stringify(all)})`);
  const many = scoresOf(["a", "b", "c", "d", "e", "f", "g"], { a: 2, b: 2, c: 2, d: 2, e: 2, f: 1 }, { a: { t: 1 }, b: { t: 1 }, c: { t: 1 }, d: { t: 1 } });
  ok(shown(many).map((w) => `${w.award.key}${w.who.length}`).join() === "picked5" && winners(many).length === 2, "four with the same title are only on the board; the bottle's own is given to up to five");
  const even = scoresOf(["a", "b", "c", "d"], { a: 1, b: 1, c: 1, d: 1 }, {});
  ok(winners(even).length === 0 && shown(even).length === 0 && board(even).every((l) => l.titles.length === 1), "a title everybody shares is nobody's");

  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => null }) } });
  const { beatAt, nextBeat, scriptOf, TruthFilm } = await import("../src/games/truthFilm");
  for (const n of [0, 1, 3, 5]) {
    const s = scriptOf(n);
    const beats: unknown[] = [];
    for (let t = 0; t < s.clear; t += 10) if (beats.at(-1) !== beatAt(s, t)) beats.push(beatAt(s, t));
    ok(beats.join() === ["shake", "pour", ...Array.from({ length: n }, (_, i) => i), ...(n ? ["tide"] : []), "board"].join(), `${n} titles: ${beats.join(" ")}`);
    let on = 0;
    let taps = 0;
    while (on < s.cover && taps < 20) {
      const to = nextBeat(s, on);
      if (!(to > on)) break;
      on = to;
      taps++;
    }
    ok(on === s.cover && taps <= n + 3, `...and ${taps} taps from the table to the scoreboard`);
  }
  const colors = { night: "#0e0c22", moon: "#f5f4fd", honey: "#ffcf6b", gel: "#ff4d6d", gel2: "#ff8a3d" };
  const bad: string[] = [];
  let looked = 0;
  for (const [w, h] of [[390, 844], [390, 664], [320, 480], [667, 331], [1024, 768], [1600, 900]])
    for (const n of [2, 3, 6, 10, 15]) {
      const winners = [[0], [n - 1, 0], n > 3 ? [1, 2, 3] : [1], n > 5 ? [0, 1, 3, 4, 5] : [0]];
      const needs = { low: 0.12, above: h * 0.09 + Math.min(w, h) * 0.385 + 6, below: 66 };
      const film = new TruthFilm(winners, n, w, h, colors, { x: w / 2, y: h / 2, angle: 130, long: h * 0.3 }, needs);
      let was = Array.from({ length: n }, (_, i) => film.pose(i, film.script.full));
      for (let t = film.script.full; t < film.script.cover; t += 16) {
        for (let i = 0; i < n; i++) {
          const p = film.pose(i, t);
          const step = Math.hypot(p.x - was[i].x, p.y - was[i].y);
          looked++;
          if (![p.x, p.y, p.size, p.turn].every(Number.isFinite)) bad.push(`${w}x${h} ${n}: no place for ${i} at ${t}`);
          if (p.x < p.size * 0.2 || p.x > w - p.size * 0.2) bad.push(`${w}x${h} ${n}: ${i} is off the side at ${t}`);
          if (step > h * 0.22) bad.push(`${w}x${h} ${n}: ${i} jumps ${Math.round(step)} at ${t}`);
          was[i] = p;
        }
        const move = Math.abs(film.level(t + 16) - film.level(t));
        if (move > 0.07) bad.push(`${w}x${h} ${n}: the pool jumps ${move.toFixed(2)} at ${t}`);
      }
      was = [];
      // whoever has a title stands between it and everyone's heads
      const { high, crowd } = film.stage;
      if (high.y + high.size / 2 > crowd + high.size * 0.12) bad.push(`${w}x${h} ${n}: in front of the others`);
      if (high.y - high.size / 2 < 0) bad.push(`${w}x${h} ${n}: over the top`);
    }
  ok(!bad.length && looked > 50_000, `on six screens, two to fifteen people: nobody jumps, leaves the screen or stands before the others (${looked} places) ${bad.slice(0, 5).join("; ")}`);
}

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);
