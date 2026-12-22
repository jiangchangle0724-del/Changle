/*
 * Truth or dare on the phone (src/games/truthRules.ts). Run with `npx tsx tests/truth.test.ts`
 *  1. A fair bottle: who it may land on.
 *  2. Names on the ring: a long one gets smaller, then cut short.
 *  3. What one phone keeps between games: the table's own cards, and which cards it has dealt.
 *  4. Each player's limits: which cards they skip.
 *  5. The table's soundtrack on one phone: a slow, quiet groove for each heat.
 */
const store = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
};

const { fairSeats, headStart } = await import("../src/shared/truthFair");
const { freshFirst, fitLines, keepHues, layLines, marked, unmarked, markSeen, meant, meantSays, OWN_MAX, phrasesOf, readOwn, readSeating, seatedTonight, seatPeople, writeOwn, writeSeating } = await import("../src/games/truthRules");
const { DARES, TRUTHS, SECRETS, limitsOf, heatFor, saysNo } = await import("../src/data/truthDare");
const { SLIP_MAX, SLIP_TEXT } = await import("../src/shared/engine/games/truth");
const { OWN_TEXT } = await import("../src/games/truthRules");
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
const every = [...TRUTHS, ...DARES, ...SECRETS].map((c) => c.zh);
ok(
  every.every((t) => phrasesOf(t)!.flat().join("") === t),
  `no card loses a character (${every.length})`,
);
const starts = every.flatMap((t) => phrasesOf(t)!.flat()).filter((w) => /^[，。！？；：”」）、]/.test(w));
ok(starts.length === 0, `no word starts with a comma or a stop (${starts.slice(0, 3)})`);
ok(layLines("你最近一次心软，答应了吗？", 8).lines === 2 && layLines("你最近一次心软，答应了吗？", 8).bad === 0, "a line ends at the comma when the phrase fits");
ok(layLines("你最近一次心软，答应了吗？", 7).lines === 3 && layLines("你最近一次心软，答应了吗？", 7).bad < 0.5, "a phrase too long for a line goes on between two words");
ok(marked("你偷吃过别人的东西吗？比如室友的外卖。", 8).split("\u200b").every((x) => !/^西|东$/.test(x)), `a word is never cut (${marked("你偷吃过别人的东西吗？比如室友的外卖。", 8).replace(/\u200b/g, "|")})`);
ok(marked("你偷吃过别人的东西吗？比如室友的外卖。", 9).endsWith("\u200b比如室友的外卖。"), "a phrase that fits a line stays in one piece");
ok(marked("用三种不同的语气说“我没生气”。", 7).split("\u200b").some((x) => x.includes("“我没生气”")), "a few words somebody says stay on one line");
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
ok(OWN_MAX === SLIP_MAX && OWN_TEXT === SLIP_TEXT, "one phone and the rooms server take the same number and length of cards");

// 3b. cards this phone dealt in earlier games come last
const mild = DARES.filter((p) => p.heat === 1);
const order = freshFirst("dare", mild);
ok(order.length === mild.length && new Set(order).size === mild.length, "every card once");
for (const i of [order.at(-1)!, order.at(-2)!, order.at(-3)!]) markSeen("dare", mild[i]);
const next = freshFirst("dare", mild);
const dealtFirst = next.slice(-(mild.length - 3)).map((i) => mild[i].zh);
ok(!dealtFirst.some((zh) => [order.at(-1), order.at(-2), order.at(-3)].some((i) => mild[i!].zh === zh)), "the next game deals the other cards first");
for (const p of mild) markSeen("dare", p);
const again = freshFirst("dare", mild);
ok(again.length === mild.length, "once every card has come up, it starts over with all of them");
const seen = JSON.parse(store.get("changle.truth.seen.v1") ?? "{}") as {
  dare?: string[];
};
ok((seen.dare ?? []).length === 0, "and forgets which it had dealt");

// 4. 每人底线: which cards each limit skips, read off their words
const tags = (text: string, kind: "truth" | "dare" | "secret") => limitsOf(text, kind).join();
ok(tags("给左边的人捏肩一分钟。", "dare") === "touch", "a dare that touches someone");
ok(
  tags("和对面的人猜拳，三局两胜。", "dare") === "" && tags("闭上眼，让别人递给你一样东西，只能用手摸，猜是什么。", "dare") === "" && tags("用自己的手，演一段偶像剧里的吻戏。", "dare") === "love",
  "naming a seat, touching a thing or kissing your own hand touches nobody",
);
ok(!DARES.some((p) => /愿意的人/.test(p.zh)), "dares name a seat (across, left, next to you), not “someone willing”");
ok(
  saysNo("让左边的人轻轻咬一下你的耳垂（戴耳环先摘），然后老实说心动了没有。") && !saysNo("和对面的人用情侣的语气聊一分钟。") && !saysNo("在座每个人你都要亲一下，亲哪儿由 TA 指：脸颊、额头或者手背。TA 摇头就跳过。"),
  "a dare that touches someone by seat says they can say no, unless the card says it itself",
);
ok(DARES.filter((p) => limitsOf(p.zh, "dare").includes("touch") && /左边|对面|旁边/.test(p.zh)).every((p) => saysNo(p.zh) || /不愿意|摇头|不想就/.test(p.zh)), "every such dare in the deck");
ok(tags("邀请一个人跳 30 秒慢舞。", "dare") === "touch" && tags("让右边的人用笔在你手臂上画个纹身，今晚不许洗。", "dare") === "touch", "so do a slow dance and drawing on an arm");
ok(!TRUTHS.some((p) => limitsOf(p.zh, "truth").includes("touch")), "no truth touches anyone");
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
  SECRETS.filter((p) => p.heat === 2).every((p) => limitsOf(p.zh, "secret").includes("love")),
  "every spicy whisper is about love lives",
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
for (const h of [1, 2, 3] as const) {
  const s = BEDS[h];
  const bars = [s.bass, s.chords?.prog, s.lead?.bars].filter((x) => x !== undefined);
  ok(bars.every((b) => b.length === 4) && [s.bass, s.lead?.bars].every((b) => !b || b.every((bar) => bar.length === 16)), `heat ${h}: every part of the groove runs four bars`);
  ok(s.bpm >= 60 && s.bpm <= 100 && s.gain <= 0.45, `heat ${h}: ${s.bpm} bpm at ${s.gain}, under the table's talk`);
}
ok(BEDS[1].bpm < BEDS[2].bpm && BEDS[3].kick?.filter(Boolean).length === 2, "spicy runs quicker than mild; 特辣 beats like a heart (two kicks a bar)");

// 6. who sits where: as they were put, whoever is new last; and everyone's color, theirs all evening
const four = ["a", "b", "c", "d"].map((id) => ({ id, name: id.toUpperCase() }));
const row = (people: { id: string }[]) => people.map((p) => p.id).join("");
ok(row(seatPeople(four, null)) === "abcd", "nobody has been moved: in the order they were written");
const moved = ["c", "b", "a", "d"];
ok(row(seatPeople(four, moved)) === "cbad", "moved, they sit where they were put");
const later = [four[0], four[2], four[3], { id: "e", name: "E" }, { id: "f", name: "F" }];
ok(row(seatPeople(later, moved)) === "cadef", "b left, e and f came: they sit last");
const worn = keepHues({}, four);
ok(JSON.stringify(worn) === '{"a":0,"b":1,"c":2,"d":3}', "the colors go by the home page's order");
const still = keepHues(worn, later);
ok(still.a === 0 && still.c === 2 && still.d === 3, `b left, and nobody else's color changed (${JSON.stringify(still)})`);
ok(still.e === 1 && still.f === 4, "whoever is new gets the first one nobody here has");
const back = keepHues(still, [...later, four[1]]);
ok(back.e === 1 && back.b === 5 && back.a === 0, `b back again, and somebody has theirs: one of their own (${JSON.stringify(back)})`);
ok(keepHues(worn, [four[0], four[1]]).b === 1, "nobody has: the one they had");
writeSeating(moved);
ok(JSON.stringify(readSeating()) === JSON.stringify(moved), "the phone keeps the seats for next time");
writeSeating(["seat-2", "seat-1"]);
ok(readSeating()?.join() === "seat-2,seat-1" && readSeating(Date.now() + 13 * 60 * 60 * 1000) === null, "1号 and 2号 for tonight only: another night they're other people");
localStorage.setItem("changle.truth.seats.v1", '{"order":[1,"a","seat-1"]}');
ok(JSON.stringify(readSeating()) === '["a"]', "and drops what isn't a seat");
localStorage.setItem("changle.truth.seats.v1", "nonsense");
ok(readSeating() === null, "or the lot, when it can't be read");

// 7. 左边的人: every card that names a seat is understood, and the one it means is where they really sit
writeSeating(["a", "b"]);
ok(seatedTonight() && !seatedTonight(Date.now() + 13 * 60 * 60 * 1000), "seats are tonight's: another evening the same people sit somewhere else");
localStorage.removeItem("changle.truth.seats.v1");
ok(!seatedTonight(), "nobody has been put anywhere: no card can say who that is");
const named = [...TRUTHS, ...DARES, ...SECRETS].filter((p) => /左边|右边|对面|旁边/.test(p.zh));
const lost = named.filter((p) => !meant(p.zh, four, "a"));
ok(named.length > 60 && lost.length === 1 && lost[0].zh.includes("最好看的人旁边"), `${named.length} cards name a seat, and all but “next to the best-looking one” say whose (${lost.map((p) => p.zh).join(" ")})`);
const apart = named.filter((p) => meant(p.zh, four, "a") && meant(p.en, four, "a")?.side !== meant(p.zh, four, "a")?.side);
ok(!apart.length, `the English says the same seat (${apart.map((p) => p.en).join(" | ")})`);
const who = (text: string, order: { id: string; name: string }[], up: string) => row(meant(text, order, up)?.who ?? []);
ok(who("左边的人", four, "a") === "b" && who("右边的人", four, "a") === "d" && who("对面的人", four, "a") === "c" && who("旁边的人", four, "a") === "bd", "clockwise from above, the next one is on the left");
ok(who("左边的人", four, "d") === "a" && who("右边的人", four, "a") === "d", "round the end of the list too");
const five = [...four, { id: "e", name: "E" }];
ok(who("对面的人", five, "a") === "c" && who("对面的人", five, "d") === "a", "an odd table: across is the nearer one on the left");
ok(who("旁边的人", four.slice(0, 2), "a") === "b" && who("左边的人", four.slice(0, 1), "a") === "" && who("左边的人", four, "z") === "", "with two it's the other one; alone, or not here, nobody");
const says = (text: string, up: string, zh: boolean, me?: string) => meantSays(meant(text, [{ id: "a", name: "小美" }, { id: "b", name: "Kevin" }, { id: "c", name: "阿杰" }], up)!, zh, me);
ok(says("左边的人", "a", true) === "左边是 Kevin" && says("左边的人", "b", true) === "左边是阿杰", "a Latin name keeps its space, a Chinese one needs none");
ok(says("旁边的人", "a", true) === "旁边是 Kevin 和阿杰" && says("旁边的人", "b", false) === "Beside them: 阿杰 or 小美", `both neighbours (${says("旁边的人", "a", true)} · ${says("旁边的人", "b", false)})`);
ok(says("左边的人", "a", true, "b") === "左边就是你" && says("the person on your left", "a", false, "b") === "On the left: you", "on the phone of the one it means, it's you");
ok(says("从你左边开始数，找到第一个单身的人", "a", true) === "左边从 Kevin 开始" && says("从你左边开始数", "a", false) === "Start with Kevin", "a card that only starts there says so");

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);
