/**
 * 流氓十三张's 抢票 in Safari with a real finger (../ios_touch.mjs): Steve, 12-31: 「可不可以设置厕所牌可以被别的玩家抢」. The
 * screen is two halves for the two who want the bathroom pass. What to look for: do they cover the whole glass, is a slap
 * heard by the half it lands on, whose is the pass, and is the page still its own size after all that slapping.
 */
const NAMES = ["阿强", "小美", "老王", "Kelly"];
/** four at the table, half a deck to go, and 小美 has the pass */
const kept = {
  v: 2,
  at: Date.now(),
  table: NAMES.map((n, i) => `p${i}:${n}`).join("|"),
  data: {
    cards: Array.from({ length: 52 }, (_, i) => i).filter((i) => i % 13 !== 7).slice(0, 26),
    card: null,
    phase: "idle",
    holders: { 8: { id: "p1", name: NAMES[1] } },
    turn: 0,
    log: [{ rank: "8", suit: "spade", by: NAMES[1], hit: [] }],
    tally: {},
    decks: 1,
  },
};

export default async (h) => {
  await h.open("/g/rogue-thirteen/play", { players: 4, lang: "zh", store: { "changle.game.rogue": kept } });
  h.check(await h.seen(".game-resume .ui-button-primary", 30000), "a game half way");
  await h.calm();
  await h.wait(1500);
  await h.tap(".game-resume .ui-button-primary");
  // (a slow Mac's page starts its sound first, and shows the table a good while later)
  h.check(await h.seen('[data-power="wc"] button:not([disabled])', 60000), "the table, and 小美's pass on it");
  await h.calm();
  await h.wait(1500);
  await h.tap('[data-power="wc"] button');
  h.check(await h.seen(".rgt-body.is-can .rgt-touch", 40000), "who needs the bathroom?");
  await h.wait(600);
  await h.tap(`.rgt-touch[aria-label^="${NAMES[0]}"]`);
  h.check(await h.seen(".game-actions .btn-gold", 40000), "no pass: 阿强 may drink first, or fight for it");
  await h.wait(600);
  await h.shot("1-drink-or-fight");
  await h.tap(".game-actions .btn-gold");
  h.check(await h.seen(".rgf.is-ready .rgf-hand", 40000), "the fight is on");
  await h.calm();
  await h.wait(900);
  const size = await h.js(`(() => { const r = document.querySelector(".rgf").getBoundingClientRect(), hs = [...document.querySelectorAll(".rgf-half")].map((x) => x.getBoundingClientRect()); return { all: [r.width, r.height], page: [innerWidth, innerHeight], far: Math.round(hs[0].height), near: Math.round(hs[1].height), word: Math.round(parseFloat(getComputedStyle(document.querySelector(".rgf-half.is-near strong")).fontSize)), pass: document.querySelector(".rgf-pass").naturalWidth }; })()`);
  h.check(size.all.join() === size.page.join() && Math.abs(size.far - size.near) < 40 && size.word > 30 && size.pass > 0, `two halves over the whole glass, the pass between them ${JSON.stringify(size)}`);
  await h.shot("2-ready");
  // (the word waits four seconds for a hand: more of them on a Mac whose finger takes its time)
  await h.slow(5);
  await h.tap(".rgf-half.is-near .rgf-hand");
  h.check(await h.until(`!!document.querySelector(".rgf-half.is-near.is-in")`, 40000), "阿强 is ready");
  await h.tap(".rgf-half.is-far .rgf-hand");
  h.check(await h.seen(".rgf.is-wait, .rgf.is-go", 40000), "小美 too, at the far end: they wait for the word");
  h.check(await h.seen(".rgf.is-go", 60000), "抢！");
  await h.tap(".rgf-half.is-near .rgf-hand");
  h.check(await h.seen(".rgf.is-done", 30000), "a hand came down");
  h.say("   ", await h.js(`[...document.querySelectorAll(".rgf-say")].map((x) => x.innerText.replace(/\\n/g, " ")).join(" / ")`));
  h.check((await h.js(`document.querySelector(".rgf").dataset.to`)) === "near", "on 阿强's half: the pass is his");
  await h.wait(1500);
  await h.shot("3-got-it");
  h.check(await h.seen(".stamp-layer .stamp-done", 60000), "and 小美 drinks");
  h.check((await h.js("visualViewport.scale")) === 1, "nothing has been zoomed");
  h.check((await h.js(`JSON.parse(localStorage.getItem("changle.game.rogue")).data.holders["8"].name`)) === NAMES[0], "the phone keeps whose it is");
  h.check((await h.errors()).length === 0, `no errors (${JSON.stringify(await h.errors())})`);
};
