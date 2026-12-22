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
import { readFileSync, writeFileSync } from "node:fs";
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
/** 最佳称号 with the night half way: everybody has voted, five envelopes sealed (party/superlatives/Superlatives.tsx `Kept`, version 2) */
function night(n, more = {}) {
  const p = people(n);
  const slate = [["群里永远不回消息", "Leaves Everyone on Read"], ["半夜点外卖冠军", "Midnight Takeout Champion"], ["最可能被加拿大鹅追", "Most Likely to Be Chased by a Goose"], ["KTV 麦霸", "Karaoke Hog"], ["永远准时", "Always On Time"]].map(([zh, en]) => ({ t: { zh, en } }));
  const vote = (i, k) => `p${[1, 3, 0, 4, 1][k] === i ? 2 : [1, 3, 0, 4, 1][k]}`;
  const data = { mode: "secret", total: 5, round: 1, packs: ["daily", "table", "vancouver"], phase: { k: "open" }, title: slate[0], slate, first: 1, ballots: Object.fromEntries(p.map((x, i) => [x.id, slate.map((_, k) => vote(i, k))])), awards: {}, hits: {}, nods: {}, threw: {}, streak: null, cards: [], paid: false, ...more };
  return { "changle.game.superlatives": { v: 2, at: "now", table: p.map((x) => `${x.id}:${x.name}`).join("|"), data } };
}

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
  {
    // 最佳称号: the sign comes down, three beats, a winner lands, things fly, the sip, and the next award
    name: "superlatives-film",
    path: "/g/superlatives/play",
    players: 6,
    steps: [["wait", 2200], ["click", main], ["wait", 2800], ["click", main], ["wait", 4600], ["click", ".aw-star", 1], ["wait", 2400], ...Array.from({ length: 7 }, () => [["hold", ".aw-fan", 90], ["wait", 160]]).flat(), ["wait", 1800], ["click", main], ["wait", 2200], ["click", ".stamp-layer button"]],
    seconds: 24,
    film: true,
  },
  // ...the card coming up out of its envelope, held up to be read, and whoever is on it dropping in
  { name: "superlatives-envelope-film", path: "/g/superlatives/play", players: 6, store: night(6), steps: [goOn, ["wait", 2600], ["click", ".game-actions .btn-ghost"]], seconds: 13, film: true },
  { name: "superlatives-photo", path: "/g/superlatives/play", players: 6, store: night(6, { round: 5, phase: { k: "win", winners: ["p1"], counts: { p1: 5 } }, paid: true, awards: { p1: [{ zh: "群里永远不回消息", en: "Leaves Everyone on Read", n: 5 }, { zh: "永远准时", en: "Always On Time", n: 5 }], p3: [{ zh: "半夜点外卖冠军", en: "Midnight Takeout Champion", n: 5 }], p4: [{ zh: "KTV 麦霸", en: "Karaoke Hog", n: 5 }] }, hits: { p0: 4, p5: 3 }, nods: { p1: 10, p3: 5, p4: 5, p0: 5 }, threw: { p2: 9 } }), steps: [goOn, ["wait", 1400], ["click", main]], seconds: 13 },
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
const index = join(dist, "index.html");
const html = readFileSync(index, "utf8");
if (!html.includes("ios-driver.js")) writeFileSync(index, html.replace("</body>", '<script defer src="/ios-driver.js"></script><script defer src="/ios-king.js"></script></body>'));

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
