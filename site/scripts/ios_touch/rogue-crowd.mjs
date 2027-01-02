/**
 * 流氓十三张 with many at the table, in Safari with a real finger (../ios_touch.mjs): Steve, the day after a party:
 * 「人多之后玩起来就很混乱，左边右边都很不明确，节奏有点快」. What to look for: does a card about 上家 draw the three people and wait to be read,
 * does the stamp say whose turn it is then, and is everybody in reach of a thumb when the table counts off again.
 */
const NAMES = ["阿强", "小美", "老王", "Kelly", "大卫", "思思", "Tom"];
/** seven at the table in the middle of a deck, and the next card is the jack of spades */
const JACK = 10;
const kept = {
  v: 2,
  at: Date.now(),
  table: NAMES.map((n, i) => `p${i}:${n}`).join("|"),
  data: {
    cards: [...Array.from({ length: 52 }, (_, i) => i).filter((i) => i % 13 !== 7 && i !== JACK).slice(0, 26), JACK],
    card: null,
    phase: "idle",
    holders: {},
    turn: 0,
    log: [{ rank: "9", suit: "spade", by: NAMES[6], hit: [] }],
    tally: {},
    decks: 1,
  },
};

export default async (h) => {
  await h.open("/g/rogue-thirteen/play", { players: 7, lang: "zh", store: { "changle.game.rogue": kept } });
  h.check(await h.seen(".game-resume .ui-button-primary", 30000), "a game half way");
  await h.calm();
  await h.wait(1500);
  await h.tap(".game-resume .ui-button-primary");
  h.check(await h.seen(".game-actions .btn-primary", 60000), "the table, and it is 阿强's turn");
  await h.calm();
  await h.wait(1500);
  const says = () => h.js(`document.querySelector(".rgp-say").innerText.replace(/\\s+/g, " ")`);
  h.check(/轮到 阿强 下一个 小美/.test(await says()), `who is up, and who is next: ${await says()}`);
  await h.tap(".game-actions .btn-primary");
  h.check(await h.seen(".rgb .rg3", 40000), "the jack: three people on it");
  const three = await h.js(`[...document.querySelectorAll(".rgb .rg3-one")].map((x) => x.innerText.replace(/\\s+/g, " ") + (x.classList.contains("is-hit") ? "!" : "")).join(" / ")`);
  h.check(three === "上家 Tom! / 阿强 / 下家 小美", `who came before, who drew, who is next: ${three}`);
  await h.wait(5000);
  await h.shot("1-the-card");
  h.check(await h.js(`!!document.querySelector(".rgb .rg3") && !document.querySelector(".stamp-layer")`), "it waits to be read");
  await h.tap(".game-actions .btn");
  h.check(await h.seen(".stamp-layer .stamp-done", 40000), "Tom drinks");
  await h.wait(1500);
  await h.shot("2-the-stamp");
  const done = await h.js(`document.querySelector(".stamp-layer .stamp-done").innerText.trim()`);
  h.check(/轮到 小美/.test(done), `whose turn it is then: ${done}`);
  await h.tap(".stamp-layer .stamp-done");
  h.check(await h.until(`/轮到\\s*小美/.test(document.querySelector(".rgp-say")?.innerText ?? "")`, 40000), "小美 is up");
  // somebody has moved: they count off again, in the middle of the deck
  await h.wait(1200);
  await h.tap(".ui-game-menu-trigger");
  await h.wait(900);
  await h.tap("header .ui-button-quiet", await h.js(`[...document.querySelectorAll("header .ui-button-quiet")].findIndex((x) => x.innerText.trim() === "玩法")`));
  h.check(await h.seen(".rgs .set-more", 30000), "the rules sheet");
  await h.js(`document.querySelector(".rgs .set-more").scrollIntoView({ block: "center" }), 1`);
  await h.wait(900);
  await h.tap(".rgs .set-more");
  h.check(await h.seen(".rgq .rgq-one", 30000), "counting off, from whoever is up");
  await h.wait(1200);
  await h.shot("3-count-off");
  const fits = await h.js(`(() => { const box = (q) => document.querySelector(q).getBoundingClientRect(), all = [...document.querySelectorAll(".rgq-one")].map((x) => x.getBoundingClientRect()), foot = box(".rgq-foot .btn"); return { n: all.length, least: Math.round(Math.min(...all.map((r) => Math.min(r.width, r.height)))), low: Math.round(Math.max(...all.map((r) => r.bottom))), foot: [Math.round(foot.top), Math.round(foot.bottom)], page: innerHeight }; })()`);
  h.check(fits.n === 6 && fits.least >= 44 && fits.low <= fits.foot[0] + 4 && fits.foot[1] <= fits.page, `all six big enough for a thumb, the button under them in sight ${JSON.stringify(fits)}`);
  for (const name of ["Kelly", "Tom"]) {
    await h.tap(`.rgq-one[aria-label="${name}"]`);
    h.check(await h.until(`document.querySelector(".rgq-line .is-last")?.innerText.includes(${JSON.stringify(name)})`, 20000), `${name} has been counted`);
    await h.wait(500);
  }
  await h.tap(".rgq-foot .btn-porcelain");
  h.check(await h.until(`!document.querySelector(".rgq") && /轮到\\s*小美\\s*下一个\\s*Kelly/.test(document.querySelector(".rgp-say")?.innerText ?? "")`, 30000), "still 小美's turn, and Kelly sits next to her now");
  await h.wait(1200);
  await h.shot("4-seated");
  h.check((await h.js("visualViewport.scale")) === 1, "nothing has been zoomed");
  h.check((await h.errors()).length === 0, `no errors (${JSON.stringify(await h.errors())})`);
};
