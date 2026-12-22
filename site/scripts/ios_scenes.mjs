/**
 * What the iPhone simulator should be shown that an address alone doesn't open: a game under way.
 * simctl can open a page and photograph it but not tap, so this puts a small driver into the runner's
 * own copy of the built site (never the one that ships) and, for each scene, a page that sets the phone
 * up (names, a game kept half way), opens the game, and leaves the driver a list of things to press.
 * Used by scripts/ios_look.sh:
 *
 *   node scripts/ios_scenes.mjs dist      one line per scene: its name, its address, seconds until the
 *                                         picture, and "film" when the whole of it is to be filmed
 *
 * Steps: ["wait", ms], ["click", selector, which] (and "look" after it: only wait until it's there), ["hold", selector, ms]
 * (0: and not let go). `drive`: a script of the game's own instead (ios_look/), for one that takes more than that.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dist = process.argv[2] ?? "dist";
const NAMES = ["阿强", "小美", "老王", "Kelly", "大卫", "思思", "Tom"];
const people = (n) => NAMES.slice(0, n).map((name, i) => ({ id: `p${i}`, name }));

/** 谁是卧底 with a round already played: two undercovers of seven (games/Undercover.tsx `Kept`, version 3) */
function kept(phase, more = {}) {
  const seats = people(7).map((player, i) => ({ player, role: i === 1 || i === 5 ? "undercover" : "civilian", alive: !(more.out ?? []).includes(i) }));
  const { out, eliminated, ...rest } = more;
  const data = { undercovers: null, withBlank: false, adult: false, phase, pair: { a: { zh: "珍珠奶茶", en: "Bubble tea" }, b: { zh: "杨枝甘露", en: "Mango pomelo sago" } }, flip: false, seats, dealIndex: 0, round: 2, order: seats.filter((s) => s.alive).map((s) => s.player.id), turn: 1, tied: [], eliminated: eliminated === undefined ? null : seats[eliminated], winner: null, guessed: null, redeals: 0, ...rest };
  return { "changle.game.undercover": { v: 3, at: "now", table: people(7).map((p) => `${p.id}:${p.name}`).join("|"), data } };
}

/** 神回复 between four people, every answer in (party/punchline/Punchline.tsx `Kept`, version 2): the first round's four prompts, or `last`, the one they all answered */
function punch(phase, tally = [], last = false) {
  const four = people(4);
  const ask = (zh, en, by, answers, counts) => ({ prompt: { zh, en }, authors: by.map((i) => `p${i}`), answers, counts });
  const first = [
    ask("老板凌晨两点发来的消息", "A message from your boss at 2 a.m.", [0, 1], ["在吗", "我也想辞职"], [0, 2]),
    ask("老王的衣柜里藏着什么", "What 老王 keeps hidden in the closet", [1, 3], ["另一个老王", "我丢的那把伞"], [1, 1]),
    ask("史上最敷衍的拜年短信", "The laziest New Year's text ever sent", [3, 2], ["同上", "收到请回复"], [2, 0]),
    ask("给月亮写一句差评", "A one-star review of the moon", [2, 0], ["晚上太亮，白天又不来", "图片仅供参考"], [1, 1]),
  ];
  const all = [ask("给今晚的合照配一句文案", "A caption for tonight's group photo", [0, 1, 2, 3], ["谁眨眼了谁请客", "全员恶人", "拍照的人没入镜，因为他买单去了", "散会"], [5, 2, 4, 1])];
  const none = (m) => m.answers.map(() => 0);
  const data = {
    round: last ? 2 : 1,
    rounds: 2,
    order: four,
    matches: (last ? all : first).map((m) => ({ ...m, safety: m.answers.map(() => false), order: m.answers.map((_, i) => i), counts: none(m), points: none(m), sweep: null })),
    phase: { at: 0, ...phase },
    scores: last ? { p0: 500, p1: 1850, p2: 500, p3: 1850 } : {},
    before: {},
    tally,
    drafts: {},
    ideas: [],
    about: [],
    log: last ? first.map((m) => ({ ...m, round: 1, final: false, safety: [false, false], voters: 2, forfeit: false })) : [],
    pending: null,
    advancing: false,
    writers: four.map((p) => p.id),
    written: {},
  };
  return { "changle.game.punchline": { v: 2, at: "now", table: four.map((p) => `${p.id}:${p.name}`).join("|"), data } };
}
const go = ["click", ".pn-go:last-of-type"];
const punchline = { path: "/g/punchline/play", players: 4 };

/** 尤克牌 in the middle of a hand: me and 芒果 against 芝麻 and 芋圆 (party/euchre/Euchre.tsx `Kept`, version 2) */
function euchre(more = {}) {
  const hands = [["JH", "JD", "AH", "KH", "9S"], ["9D", "10D", "QS", "KC", "AC"], ["10C", "9C", "QD", "KS", "AD"], ["10S", "JS", "QC", "JC", "KD"]];
  const passes = [1, 2, 3].map((seat) => ({ seat, act: "pass" }));
  const state = { phase: "bid1", dealer: 0, hands, kitty: ["AS", "9H", "10H"], upcard: "QH", turn: 0, trump: null, maker: null, alone: false, sitter: null, bids: passes, trick: [], lastTrick: null, seen: [], buried: null, tricks: [0, 0], score: [3, 4], result: null, winner: null, handNo: 5, target: 10, tally: { taken: [5, 6, 5, 4], named: [2, 1, 1, 0], made: [2, 1, 0, 0], alone: [0, 0, 0, 0] }, ...more };
  return { "changle.game.euchre": { v: 2, at: "now", table: "", data: { target: 10, state, owed: null } } };
}
const hearts = { phase: "play", trump: "H", maker: 1, upcard: null, bids: [], tricks: [1, 0] };
const card = ["click", ".eu-key[data-ok]", 0]; // any card that may be played

const main = ".game-actions .btn-primary";
const goOn = ["click", ".game-resume .ui-button-primary"]; // 继续这局
/** 哪个更划算's own keypad: digits, 下一步, a unit by its name (the driver looks an element up by its place in the row) */
const keys = (list) => [...list].flatMap((k) => [["click", `.pad-key[data-key="${k}"]`, 0], ["wait", 130]]);
const next = ["click", ".pad-go", 0];
const chip = (name) => ["click", ".pad-chip", ["克", "毫升", "磅", "公斤"].indexOf(name)];

/** 真心话大冒险: the bottle spun, and whoever it picked has the two cards up */
const TRUTH = "/g/truth-or-dare/play";
const spun = [["wait", 2600], ["click", ".td-dock button"], ["click", "button.td-pick:not(:empty)", 0, "look"], ["wait", 900]];
const pay = ".td-dock .ui-button-danger";

const scenes = [
  { name: "truth-table", path: TRUTH, players: 5, seconds: 7 },
  { name: "truth-pick", path: TRUTH, players: 7, steps: spun, seconds: 13 },
  { name: "truth-card", path: TRUTH, players: 5, steps: [...spun, ["click", "button.td-pick", 0]], seconds: 14 },
  { name: "truth-whisper", path: TRUTH, players: 5, steps: [...spun, ["click", ".td-dock button", 0], ["wait", 1200], ["hold", ".td-hold", 0]], seconds: 15 },
  { name: "truth-pay", path: TRUTH, players: 5, steps: [...spun, ["click", "button.td-pick", 1], ["wait", 1500], ["click", pay]], seconds: 17 },
  { name: "truth-seats", path: TRUTH, players: 6, steps: [["wait", 2600], ["hold", ".td-seat-face", 0]], seconds: 8 },
  { name: "truth-extreme", path: TRUTH, players: 4, steps: [["wait", 2600], ["click", ".td-setup"], ["wait", 700], ["click", ".td-heat button", 2], ["wait", 500], ["click", ".game-setup-done button"]], seconds: 9 },
  // two rounds: a truth answered, then a dare refused
  { name: "truth-film", path: TRUTH, players: 6, steps: [...spun, ["click", "button.td-pick", 0], ["wait", 2600], ["click", ".td-dock button", 1], ["wait", 1800], ["click", ".td-dock button"], ["click", "button.td-pick:not(:empty)", 0, "look"], ["wait", 900], ["click", "button.td-pick", 1], ["wait", 2200], ["click", pay], ["wait", 2600]], seconds: 34, film: true },
  { name: "undercover-setup", path: "/g/undercover/play", players: 7, seconds: 7 },
  { name: "undercover-word", path: "/g/undercover/play", players: 7, store: kept("deal", { round: 1 }), steps: [goOn, ["wait", 1500], ["hold", ".uc-card", 0]], seconds: 8 },
  { name: "undercover-talk", path: "/g/undercover/play", players: 7, store: kept("talk"), steps: [goOn], seconds: 8 },
  { name: "undercover-vote", path: "/g/undercover/play", players: 7, store: kept("vote"), steps: [goOn, ["wait", 1200], ["click", ".uc-p-hit", 1]], seconds: 8 },
  { name: "undercover-end", path: "/g/undercover/play", players: 7, store: kept("reveal", { out: [1, 5], eliminated: 5, winner: "civilians" }), steps: [goOn, ["wait", 1200], ["click", main]], seconds: 11 },
  { name: "punchline-setup", ...punchline, seconds: 7 },
  { name: "punchline-pass", ...punchline, store: punch({ k: "pass", i: 0 }), steps: [goOn], seconds: 7 },
  { name: "punchline-write", ...punchline, store: punch({ k: "pass", i: 1 }), steps: [goOn, ["wait", 1200], go], seconds: 9 },
  { name: "punchline-vote", ...punchline, store: punch({ k: "show", m: 0, step: "vote" }, [0, 0]), steps: [goOn], seconds: 8 },
  { name: "punchline-sweep", ...punchline, store: punch({ k: "show", m: 0, step: "vote" }, [0, 2]), steps: [goOn, ["wait", 1200], go], seconds: 8 },
  { name: "punchline-last", ...punchline, store: punch({ k: "show", m: 0, step: "vote" }, [5, 2, 4, 1], true), steps: [goOn, ["wait", 1200], go], seconds: 14 },
  { name: "punchline-end", ...punchline, store: punch({ k: "show", m: 0, step: "vote" }, [5, 2, 4, 1], true), steps: [goOn, ["wait", 1200], go, ["wait", 900], go], seconds: 16 },
  {
    // the first prompt, from the curtain to the stamp, and into the second
    name: "punchline-film",
    ...punchline,
    store: punch({ k: "ready" }),
    steps: [goOn, ["wait", 1200], go, ["wait", 8600], ["click", '.pn-band[data-slot="1"]'], ["wait", 600], ["click", '.pn-band[data-slot="1"]'], ["wait", 1100], go, ["wait", 6800], ["click", ".stamp-done"], ["wait", 700], go],
    seconds: 32,
    film: true,
  },
  { name: "euchre-first", path: "/g/euchre/play", players: 0, seconds: 7 },
  { name: "euchre-bid", path: "/g/euchre/play", players: 0, store: euchre(), steps: [goOn], seconds: 8 },
  { name: "euchre-play", path: "/g/euchre/play", players: 0, store: euchre({ ...hearts, hands: [["9S", "QD", "KC", "9H"], ["9D", "10D", "QS", "KH"], ["10C", "9C", "QC", "KS"], ["10S", "JS", "JC", "KD"]], trick: [{ seat: 1, card: "AD" }, { seat: 2, card: "JD" }, { seat: 3, card: "AC" }] }), steps: [goOn], seconds: 8 },
  { name: "euchre-end", path: "/g/euchre/play", players: 0, store: euchre({ phase: "hand", trump: "H", maker: 1, upcard: null, bids: [], hands: [[], [], [], []], tricks: [3, 2], score: [5, 4], result: { team: 0, points: 2, euchre: true, march: false, alone: false, makers: 1 } }), steps: [goOn], seconds: 10 },
  { name: "euchre-won", path: "/g/euchre/play", players: 0, store: euchre({ phase: "end", trump: "H", maker: 0, upcard: null, bids: [], hands: [[], [], [], []], tricks: [4, 1], score: [10, 6], winner: 0, result: { team: 0, points: 1, euchre: false, march: false, alone: false, makers: 0 } }), steps: [goOn], seconds: 12 },
  {
    // one hand of 尤克牌: hearts ordered up, a card thrown away, five tricks
    name: "euchre-film",
    path: "/g/euchre/play",
    players: 0,
    store: euchre({ bids: [], turn: 1, upcard: "QH" }),
    steps: [goOn, ["wait", 3000], ["click", ".eu-dock .eu-btn.is-main", 0], ["wait", 2600], ["click", ".eu-key", 5], ["wait", 1500], ...Array.from({ length: 5 }, () => [card, ["wait", 1800]]).flat()],
    seconds: 40,
    film: true,
  },
  {
    // four people, from the deal to the truth
    name: "undercover-film",
    path: "/g/undercover/play",
    players: 4,
    steps: [["wait", 2600], ["click", main], ...Array.from({ length: 4 }, () => [["wait", 700], ["hold", ".uc-card", 800], ["wait", 300], ["click", main]]).flat(), ["wait", 4200], ["click", ".game-actions .btn-ghost"], ["wait", 900], ["click", main], ["wait", 3700], ["click", ".uc-p-hit", 1], ["wait", 1100], ["hold", ".uc-hold", 1000]],
    seconds: 32,
    film: true,
  },
  // 哪个更划算 (/tools/price): the example, two tags typed in, the answer, four things, the picture to send, 换单位
  { name: "price-example", path: "/tools/price", players: 0, seconds: 8 },
  { name: "price-typing", path: "/tools/price", players: 0, steps: [["wait", 1500], ["click", ".shop-main"], ...keys("12"), ...keys([".99"]), next, ["wait", 500], chip("磅"), ["wait", 400], ...keys("21")], seconds: 10 },
  { name: "price-film", path: "/tools/price", players: 0, steps: [["wait", 2600], ["click", ".shop-main"], ["wait", 500], ...keys("12"), ...keys([".99"]), next, ["wait", 500], chip("磅"), ["wait", 400], ...keys("21"), ...keys([".99"]), next, ["wait", 500], chip("公斤")], seconds: 17, film: true },
  { name: "price-four", path: "/tools/price", players: 0, store: { "changle.price.compare": { packs: [{ price: "7.99", qty: "12×355", unit: "ml", cur: "CAD" }, { price: "3.29", qty: "2", unit: "l", cur: "CAD" }, { price: "2.49", qty: "591", unit: "ml", cur: "CAD" }, { price: "9.99", qty: "24×355", unit: "ml", cur: "CAD" }] } }, seconds: 9 },
  { name: "price-share", path: "/tools/price", players: 0, store: { "changle.price.compare": { packs: [{ price: "12.99", qty: "1", unit: "lb", cur: "CAD" }, { price: "21.99", qty: "1", unit: "kg", cur: "CAD" }] } }, steps: [["wait", 1500], ["click", ".shop-move", 1]], seconds: 12 },
  { name: "price-convert", path: "/tools/price", players: 0, steps: [["wait", 800], ["click", ".shop-modes button", 1]], seconds: 8 },
  // 国王游戏: a whole round, its court in 3D as an iPhone draws it (ios_look/king.js pulls the slips: it takes a finger that moves)
  { name: "king-film", path: "/g/kings-game/play", players: 5, drive: "king", seconds: 80, film: true },
];

/* ---------------------------------------------------------------- the driver, in the page */
const driver = async () => {
  const steps = JSON.parse(sessionStorage.getItem("ios.steps") ?? "[]");
  sessionStorage.removeItem("ios.steps");
  if (!steps.length) return;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // a finger that isn't there can't be captured
  Element.prototype.setPointerCapture = () => {};
  const find = async (sel, i = 0) => {
    for (let k = 0; k < 100; k++) {
      const el = document.querySelectorAll(sel)[i];
      if (el && !el.disabled) return el;
      await sleep(100);
    }
    document.title = `not found: ${sel}`;
    return null;
  };
  for (const [what, a, b, look] of steps) {
    if (what === "wait") {
      await sleep(a);
      continue;
    }
    const el = await find(a, what === "click" ? b : 0);
    if (!el) return;
    if (look) continue;
    const r = el.getBoundingClientRect();
    const at = { bubbles: true, cancelable: true, composed: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 7, pointerType: "touch", isPrimary: true, button: 0 };
    el.dispatchEvent(new PointerEvent("pointerdown", at));
    if (what === "hold") {
      if (!b) return;
      await sleep(b);
    }
    el.dispatchEvent(new PointerEvent("pointerup", at));
    if (what === "click") el.click();
  }
};
writeFileSync(join(dist, "ios-driver.js"), `(${driver})();\n`);
writeFileSync(join(dist, "ios-king.js"), readFileSync(new URL("ios_look/king.js", import.meta.url)));
// (a page with a file of its own opens from that file, not from index.html)
for (const file of new Set(["index.html", ...scenes.map((s) => `${s.path.split("?")[0].slice(1)}.html`)])) {
  const at = join(dist, file);
  if (!existsSync(at)) continue;
  const html = readFileSync(at, "utf8");
  if (!html.includes("ios-driver.js")) writeFileSync(at, html.replace("</body>", '<script defer src="/ios-driver.js"></script><script defer src="/ios-king.js"></script></body>'));
}

for (const s of scenes) {
  const settings = { lang: s.lang ?? "zh", players: people(s.players), sound: false, music: false, customPenalty: "" };
  const page = () => {
    localStorage.clear();
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify(SCENE.settings));
    for (const [k, v] of Object.entries(SCENE.store ?? {})) localStorage.setItem(k, JSON.stringify({ ...v, at: Date.now() }));
    sessionStorage.setItem("lazysusan.entered", "1");
    sessionStorage.setItem("ios.steps", JSON.stringify(SCENE.steps ?? []));
    if (SCENE.drive) sessionStorage.setItem("ios.drive", SCENE.drive);
    location.replace(SCENE.path);
  };
  writeFileSync(join(dist, `ios-${s.name}.html`), `<!doctype html><meta charset="utf-8"><title>${s.name}</title><body style="background:#0f0b21"><script>const SCENE=${JSON.stringify({ settings, store: s.store, steps: s.steps, drive: s.drive, path: s.path })};(${page})()</script>`);
  console.log([s.name, `/ios-${s.name}.html`, s.seconds, s.film ? "film" : ""].join("\t"));
}
