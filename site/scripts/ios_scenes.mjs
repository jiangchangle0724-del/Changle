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
 * Steps: ["wait", ms], ["until", selector], ["click", selector, which] (and "look" after it: only wait until
 * it's there), ["hold", selector, ms] (0: and not let go), ["flick", selector, [x, y], ms] (taken by its middle
 * and thrown that far, in points), ["see", selector, words] (wait until it says so, 45 s at most), ["camera",
 * which] (what the made-up camera sees, below), ["fps", name] (count a second of frames) and ["report"] (write
 * those, what draws 3D here, and every error so far across the top of the page), ["type", selector, words],
 * ["scroll", px], ["gaps", ms] (when the page stood still from here on), ["back"] (the phone's own back button), ["at", selector] (where it is on the screen, for the
 * report), ["tilt", [from, to], ms, face] (the phone rolled over to its right by so many degrees, its screen
 * `face` degrees from lying on its back, 75 if not said: made-up sensors, allowed at once). `drive`: a script of
 * the game's own instead (ios_look/), for one that takes more than that.
 * `clock`: what time it is on the phone as the scene opens, as its own clock would say it ("2026-12-31T23:59:50").
 * `penalty`: the table's own, in place of drinking. `wishes`: the wish jar's server is played in the page
 * (ios_look/wishes.js).
 *
 * `member`: a member's account on the phone (made up: only this page thinks so). `api`: somebody signed in, with
 * friends and an evening behind them, and `live`, what the live line tells them (all in ios_look/account.mjs).
 *
 * The simulator has no camera. A scene with `camera: ["friends.jpg", ...]` gets a made-up one that sees
 * these pictures (scripts/fixtures/freeze: computer-made people, nobody real).
 *
 * ONLY="freeze king": just the scenes whose names begin so (a line "ios-look: freeze" in the PR's text does it).
 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ANSWERS, SCENES as ACCOUNT, stub, TOYS, toysTape } from "./ios_look/account.mjs";
import { CODE, FIRE, fireTape, PID, player } from "./ios_look/table.mjs";

const dist = process.argv[2] ?? "dist";
const NAMES = ["阿强", "小美", "老王", "Kelly", "大卫", "思思", "Tom", "阿杰", "Mia", "佳佳", "Leo", "婷婷", "Kevin", "大伟", "Olivia"];
const people = (n) => NAMES.slice(0, n).map((name, i) => ({ id: `p${i}`, name }));

/** 谁是卧底 with a round already played: two undercovers of seven (games/Undercover.tsx `Kept`, version 3). `wrote`: 自己出题, whose words they are: the judge, who isn't dealt in */
function kept(phase, more = {}) {
  const { out, eliminated, wrote, ...rest } = more;
  const all = people(7).map((player, i) => ({ player, role: i === 1 || i === 5 ? "undercover" : "civilian", alive: !(out ?? []).includes(i) }));
  const seats = all.filter((_, i) => i !== wrote);
  if (wrote !== undefined) Object.assign(rest, { words: "own", judge: { player: people(7)[wrote], at: wrote }, pair: { a: { zh: "前任", en: "前任" }, b: { zh: "现任", en: "现任" } } });
  const data = { undercovers: null, withBlank: false, adult: false, phase, pair: { a: { zh: "珍珠奶茶", en: "Bubble tea" }, b: { zh: "杨枝甘露", en: "Mango pomelo sago" } }, flip: false, seats, dealIndex: 0, round: 2, order: seats.filter((s) => s.alive).map((s) => s.player.id), turn: 1, tied: [], eliminated: eliminated === undefined ? null : all[eliminated], winner: null, guessed: null, redeals: 0, ...rest };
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

/** 神回复 between four people, every answer in (party/punchline/Punchline.tsx `Kept`, version 2): the first round's four prompts, or `last`, the one they all answered */
function punch(phase, tally = [], last = false) {
  const four = people(4);
  const ask = (zh, en, by, answers, counts) => ({ prompt: { zh, en }, authors: by.map((i) => `p${i}`), answers, counts });
  const first = [
    ask("老板说「我们是一家人」，你回", "\"We're a family here,\" says the boss. You say", [0, 1], ["收到", "那遗产怎么分"], [0, 2]),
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

/** 林波舞 at somebody's turn (party/limbo/Limbo.tsx `Kept`, version 1) */
function limbo() {
  const p = people(4);
  const data = { mode: "classic", level: 0, bar: { kind: "classic", hold: 0, side: 0, swing: 0, period: 0, moveMs: 0 }, alive: p.map((x) => x.id), passed: [], failed: [], best: {}, phase: { k: "ready", i: 0 }, target: 30, locks: {}, pending: null };
  return { "changle.game.limbo": { v: 1, at: "now", table: p.map((x) => `${x.id}:${x.name}`).join("|"), data } };
}

const main = ".game-actions .btn-primary";
const stamp = ".stamp-layer .stamp-foot button";
const goOn = ["click", ".game-resume .ui-button-primary"]; // 继续这局
/** 哪个更划算's own keypad: digits, 下一步, a unit by its name (the driver looks an element up by its place in the row) */
const keys = (list) => [...list].flatMap((k) => [["click", `.pad-key[data-key="${k}"]`, 0], ["wait", 130]]);
/** 汇率's keypad */
const cash = (list) => list.flatMap((k) => [["click", `.key[data-key="${k}"]`, 0], ["wait", 130]]);
/** made-up weather, as 世界时间 keeps it on the phone (tools/clock/weather.ts): °C, clouds in tenths, what falls */
const skies = (of) => {
  const at = Date.now();
  const h = Array.from({ length: 60 }, (_, i) => i);
  return Object.fromEntries(Object.entries(of).map(([id, [t, c, w]]) => [id, { at, sky: { from: Math.floor(at / 3_600_000) - 1, h, t: h.map(() => t), c: c.repeat(60), w: w.repeat(60) } }]));
};
const HOMES = { vancouver: [7, "a", "r"], harbin: [-18, "a", "s"], chengdu: [9, "a", "f"], hangzhou: [12, "3", "-"], toronto: [-3, "a", "b"], hongkong: [21, "a", "p"], sydney: [24, "a", "t"] };
const next = ["click", ".pad-go", 0];
const chip = (name) => ["click", ".pad-chip", ["克", "毫升", "磅", "公斤"].indexOf(name)];

/** 七八九 with a few throws behind it (games/dice/local.ts `Kept`, version 2) */
function thrown(more) {
  const order = people(5).map((p) => p.id);
  const s = { turn: "p0", level: 0.45, pot: 1, phase: "roll", dice: [5, 3], roll: 4, rolledAt: 0, outcome: null, dir: 1, full: true, again: 0, stays: false, pour: null, over: false, fling: { x: 20, z: -70, seed: 9 }, n: 5, order, ...more };
  return { "changle.game.dice": { v: 2, at: "now", table: people(5).map((p) => `${p.id}:${p.name}`).join("|"), data: { s, told: { throws: 4, drunk: { p1: 0.4 }, spills: {}, bold: null, row: null } } } };
}
const dice = { path: "/g/seven-eight-nine/play", players: 5 };
const live = ["until", ".dc-box[data-deep]"]; // the 3D table is up
const seven = { phase: "pour", dice: [3, 4], outcome: "seven" };

/** 我从来没有 with a card up (games/PromptDecks.tsx `Kept`, version 4): `up` and `next` are cards of its deck (data/prompts.ts) */
const NEVER = "/g/never-have-i-ever/play";
const says = {
  ktv: { zh: "在 KTV 唱哭过", en: "cried while singing karaoke", cat: "party" },
  photo: { zh: "以为人家要跟我合影，其实是让我帮忙拍照", en: "posed for a photo when they only wanted me to take it", cat: "awk" },
  boast: { zh: "跟{who}吹过牛，后来圆不回来", en: "told {who} a tall tale I couldn't keep up", cat: "life" },
  night: { zh: "给前任发过晚安", en: "texted an ex good night", cat: "love" },
  gym: { zh: "办了健身卡，只去过一次", en: "paid for a gym membership and gone exactly once", cat: "life" },
};
function never(up, next, { seats = 6, fingers = 0, ...more } = {}) {
  const lay = (key, x) => ({ key, kind: "card", card: null, at: null, from: "deck", who: null, twist: null, ...x });
  const none = () => ({ never: [], likely: [] });
  const t = { mode: "never", n: 8, up: lay(10, up), next: lay(11, next), picked: [], paid: null, drinks: { p0: 2, p3: 1 }, lost: {}, out: [], tally: {}, piles: { never: Array.from({ length: 90 }, (_, i) => i), likely: Array.from({ length: 90 }, (_, i) => i) }, own: none(), ai: none(), lastWho: null, twistAgo: 0, lastTwist: null, titlesAgo: 3, ...more };
  return { "changle.game.prompts": { v: 4, at: "now", table: people(seats).map((p) => `${p.id}:${p.name}`).join("|"), data: { t, packs: ["spicy", "life", "awk", "love", "party", "abroad", "work"], fingers, twists: true } } };
}
/** the same with 谁干的 under way (games/whoTable.ts `WhoTable`) */
function whodid(more, { seats = 6 } = {}) {
  const kept = never({ kind: "cover" }, { card: says.night }, { seats, n: 0, drinks: {} })["changle.game.prompts"];
  const deed = (id, by, card) => ({ id, by, zh: card.zh, en: card.en, cat: card.cat });
  const who = { phase: "guess", turn: seats, pile: [deed(2, "p3", says.gym), deed(3, "p4", says.night), deed(4, "p0", says.photo)], up: deed(1, "p1", says.ktv), n: 2, pointed: [], told: null, cold: [], tally: { p0: { a: 2 }, p1: { a: 1, s: 1 } }, drinks: { p0: 2, p3: 1 }, used: [], seq: 9, ...more };
  return { "changle.game.prompts": { ...kept, data: { ...kept.data, who } } };
}
const top = ".pd-layer.is-up";
const settle = ["wait", 900];

/** 真心话大冒险: the bottle spun, and whoever it picked has the two cards up */
const TRUTH = "/g/truth-or-dare/play";
const spun = [["wait", 2600], ["click", ".td-dock button"], ["click", "button.td-pick:not(:empty)", 0, "look"], ["wait", 900]];
const pay = ".td-dock .ui-button-danger";

/** 一本正经: the word goes up */
const SERIOUS = "/g/in-all-seriousness/play";
const wordUp = [["wait", 2600], ["click", main]];

const scenes = [
  // the front door and a shared game's card; New Year's Eve and the lunar one on the evening itself, and midnight
  { name: "front-door", path: "/", players: 5, seconds: 9 },
  { name: "front-card", path: "/g/undercover", players: 0, seconds: 7 },
  { name: "nye-evening", path: "/nye", players: 5, clock: "2026-12-31T21:10:20", seconds: 8 },
  { name: "nye-midnight", path: "/nye", players: 5, clock: "2026-12-31T23:59:46", seconds: 24, film: true },
  { name: "cny-evening", path: "/cny", players: 5, clock: "2027-02-05T21:10:20", seconds: 8 },
  // an online table, from its link: the door, everyone round it, the host's hand, 随便转, 上菜, shouts (ios_look/table.mjs plays the others)
  { name: "table-film", path: `/t/${CODE}`, players: 0, raw: { "lazysusan.pid": PID, "changle.dressed": "1" }, steps: [["wait", 3500], ["click", ".join-card button[type=submit]"], ["wait", 23500], ["report"]], seconds: 31, film: true },
  // the same people, fireworks over them, everybody tapping at once (online/fire); this phone taps too
  { name: "table-fire", path: `/t/${FIRE}`, players: 0, raw: { "lazysusan.pid": PID, "changle.dressed": "1" }, steps: [["wait", 3500], ["click", ".join-card button[type=submit]"], ["until", '.fire[data-step="on"]'], ["wait", 2600], ["fps", "all at once"], ["hold", ".fire-tap", 60], ["wait", 700], ["hold", ".fire-tap", 60], ["wait", 2200], ["fps", "later"], ["report"]], seconds: 27, film: true },
  { name: "dice-table", ...dice, steps: [live], seconds: 9 },
  { name: "dice-report", ...dice, steps: [["wait", 10000], ["fps", "at rest"], ["flick", ".dc-grip", [30, -150], 900], ["fps", "thrown"], ["report"]], seconds: 18 },
  { name: "dice-hand", ...dice, steps: [live, ["wait", 900], ["hold", ".dc-grip", 0]], seconds: 10 },
  { name: "dice-pour", ...dice, store: thrown(seven), steps: [goOn, live, ["wait", 1400], ["hold", ".dc-hold", 1300]], seconds: 10 },
  { name: "dice-drink", ...dice, store: thrown({ phase: "assign", dice: [1, 1], outcome: "ones", level: 0.85 }), steps: [goOn, live, ["wait", 1200], ["click", ".who:not([disabled])", 1]], seconds: 12 },
  { name: "dice-own", ...dice, penalty: "做 5 个深蹲", store: thrown({ phase: "assign", dice: [1, 1], outcome: "ones", pot: 5 }), steps: [goOn, live, ["wait", 1200], ["click", ".who:not([disabled])", 1]], seconds: 12 },
  {
    // the phone is the glass: allowed to feel how it is held, tipped over, and drunk to the last drop
    name: "dice-tilt-film",
    ...dice,
    store: thrown({ phase: "assign", dice: [1, 1], outcome: "ones", level: 0.88 }),
    steps: [goOn, live, ["wait", 900], ["click", ".who:not([disabled])", 1], ["until", ".dc-tilt"], ["wait", 1500], ["click", ".dc-tilt"], ["tilt", [0, 0], 1300], ["tilt", [0, 66], 1300], ["tilt", [66, 97], 1500], ["tilt", [97, 97], 2200], ["tilt", [97, 0], 700], ["tilt", [0, -24], 700], ["tilt", [-24, 24], 1200], ["tilt", [24, 0], 700], ["report"]],
    seconds: 24,
    film: true,
  },
  {
    // poured too much, drunk to the bottom, and thrown again by hand
    name: "dice-film",
    ...dice,
    store: thrown(seven),
    steps: [goOn, live, ["wait", 1200], ["hold", ".dc-hold", 1900], ["wait", 3600], ["until", ".dc-drink"], ["wait", 1300], ["click", ".dc-drink"], ["until", '.dc[data-phase="roll"]'], ["wait", 1500], ["flick", ".dc-grip", [40, -190], 420], ["wait", 6000]],
    seconds: 26,
    film: true,
  },
  { name: "truth-table", path: TRUTH, players: 5, seconds: 7 },
  { name: "truth-pick", path: TRUTH, players: 7, steps: spun, seconds: 13 },
  { name: "truth-card", path: TRUTH, players: 5, steps: [...spun, ["click", "button.td-pick", 0]], seconds: 14 },
  { name: "truth-whisper", path: TRUTH, players: 5, steps: [...spun, ["click", ".td-dock button", 0], ["wait", 1200], ["hold", ".td-hold", 0]], seconds: 15 },
  { name: "truth-pay", path: TRUTH, players: 5, steps: [...spun, ["click", "button.td-pick", 1], ["wait", 1500], ["click", pay]], seconds: 17 },
  // the card kept as a picture, and the card left lying after its round
  { name: "truth-picture", path: TRUTH, players: 5, steps: [...spun, ["click", "button.td-pick", 0], ["wait", 1800], ["click", ".td-keep", 0]], seconds: 18 },
  { name: "truth-lying", path: TRUTH, players: 5, steps: [...spun, ["click", "button.td-pick", 1], ["wait", 1800], ["click", ".td-dock button", 1]], seconds: 18 },
  { name: "truth-seats", path: TRUTH, players: 6, steps: [["wait", 2600], ["hold", ".td-seat-face", 0]], seconds: 8 },
  { name: "truth-extreme", path: TRUTH, players: 4, steps: [["wait", 2600], ["click", ".td-setup"], ["wait", 700], ["click", ".td-heat button", 2], ["wait", 500], ["click", ".game-setup-done button"]], seconds: 9 },
  // the feasts: their lights, the hat on the bottle's label, one of their cards; and how smoothly it all turns
  { name: "truth-xmas", path: TRUTH, players: 5, clock: "2026-12-24T21:00:00", steps: [...spun, ["click", "button.td-pick", 0]], seconds: 14 },
  { name: "truth-nye", path: TRUTH, players: 5, clock: "2026-12-31T22:00:00", steps: [...spun, ["click", "button.td-pick", 1]], seconds: 14 },
  { name: "truth-cny", path: TRUTH, players: 5, clock: "2027-02-06T20:00:00", steps: [["wait", 4500], ["fps", "at rest"], ["click", ".td-dock button"], ["wait", 300], ["fps", "turning"], ["report"]], seconds: 13 },
  // two rounds: a truth answered, then a dare refused
  { name: "truth-film", path: TRUTH, players: 6, steps: [...spun, ["click", "button.td-pick", 0], ["wait", 2600], ["click", ".td-dock button", 1], ["wait", 1800], ["click", ".td-dock button"], ["click", "button.td-pick:not(:empty)", 0, "look"], ["wait", 900], ["click", "button.td-pick", 1], ["wait", 2200], ["click", pay], ["wait", 2600]], seconds: 34, film: true },
  // 我从来没有: the cover, a card with two faces tapped, one that names somebody, the only one who has, its settings before and after the other game is picked, the gold card, a big table, and a few cards thrown both ways
  { name: "prompts-cover", path: NEVER, players: 6, seconds: 7 },
  { name: "prompts-card", path: NEVER, players: 6, store: never({ card: says.photo }, { card: says.night }, { picked: ["p1", "p3"] }), steps: [goOn], seconds: 8 },
  { name: "prompts-named", path: NEVER, players: 6, store: never({ card: says.boast, who: "p3" }, { card: says.night }), steps: [goOn], seconds: 8 },
  { name: "prompts-only", path: NEVER, players: 6, store: never({ card: says.ktv }, { card: says.night }), steps: [goOn, settle, ["click", ".pd-one", 1], ["wait", 400], ["click", ".pd-main"]], seconds: 9 },
  { name: "prompts-set", path: NEVER, players: 6, store: never({ card: says.ktv }, { card: says.night }), steps: [goOn, settle, ["click", ".game-setup"]], seconds: 8 },
  { name: "prompts-likely", path: NEVER, players: 6, store: never({ card: says.ktv }, { card: says.night }), steps: [goOn, settle, ["click", ".game-setup"], ["wait", 700], ["click", ".game-setup-body .set-way", 1]], seconds: 9 },
  { name: "prompts-own", path: NEVER, players: 6, store: never({ card: says.ktv }, { card: says.night }), steps: [goOn, settle, ["click", ".game-setup"], ["wait", 700], ["click", ".pd-pick.is-write"]], seconds: 9 },
  { name: "prompts-gold", path: NEVER, players: 6, store: never({ kind: "titles" }, { card: says.night }, { n: 15, tally: { p0: { y: 3, o: 1, v: 0, x: 0 }, p1: { y: 7, o: 0, v: 2, x: 0 }, p3: { y: 2, o: 2, v: 4, x: 0 }, p4: { y: 5, o: 0, v: 0, x: 0 } } }), steps: [goOn], seconds: 8 },
  { name: "prompts-many", path: NEVER, players: 15, store: never({ card: says.gym, twist: "flip" }, { card: says.night }, { seats: 15 }), steps: [goOn], seconds: 8 },
  { name: "prompts-fingers", path: NEVER, players: 6, lang: "en", store: never({ card: says.photo }, { card: says.night }, { fingers: 5, lost: { p0: 3, p1: 4, p4: 1 } }), steps: [goOn], seconds: 8 },
  // 谁干的: its cover; whose turn it is to hand something in, and what they look through; one read out; off comes the bag, or not; the end of a round
  { name: "prompts-who-cover", path: NEVER, players: 6, steps: [["wait", 2600], ["click", ".pd-ways button", 2]], seconds: 7 },
  { name: "prompts-who-pass", path: NEVER, players: 6, store: whodid({ phase: "pass", turn: 1, n: 0, up: null, pile: [{ id: 1, by: "p0", ...says.ktv }], drinks: {} }), steps: [goOn], seconds: 7 },
  { name: "prompts-who-pick", path: NEVER, players: 6, store: whodid({ phase: "pass", turn: 1, n: 0, up: null, pile: [{ id: 1, by: "p0", ...says.ktv }], drinks: {} }), steps: [goOn, settle, ["click", ".pd-main"]], seconds: 8 },
  { name: "prompts-who-guess", path: NEVER, players: 6, store: whodid({ pointed: ["p1", "p4"] }), steps: [goOn], seconds: 7 },
  { name: "prompts-who-caught", path: NEVER, players: 6, store: whodid({ pointed: ["p1", "p4"] }), steps: [goOn, settle, ["click", ".pd-main"], ["wait", 2600]], seconds: 11 },
  { name: "prompts-who-cold", path: NEVER, players: 6, lang: "en", store: whodid({ pointed: ["p2", "p4"] }), steps: [goOn, settle, ["click", ".pd-main"], ["wait", 2600]], seconds: 11 },
  { name: "prompts-who-over", path: NEVER, players: 6, store: whodid({ phase: "over", up: null, pile: [], n: 6, cold: [{ id: 2, by: "p3", ...says.gym }, { id: 4, by: "p0", ...says.photo }], tally: { p0: { a: 3 }, p1: { a: 1, s: 2 }, p4: { a: 3 } } }), steps: [goOn], seconds: 8 },
  {
    name: "prompts-film",
    path: NEVER,
    players: 5,
    steps: [["wait", 2600], ["click", ".pd-main"], ["wait", 1200], ["click", ".pd-one", 1], ["wait", 350], ["click", ".pd-one", 3], ["wait", 600], ["click", ".pd-main"], ["wait", 1900], ["flick", top, [-190, -20], 180], ["fps", "thrown left"], ["wait", 600], ["flick", top, [190, -10], 180], ["fps", "thrown right"], ["wait", 600], ["flick", top, [-50, 6], 300], ["wait", 900], ["click", ".pd-undo"], ["wait", 1300], ["click", ".pd-aside button"], ["wait", 3300], ["click", ".pd-one", 2], ["wait", 500], ["flick", top, [-190, -20], 180], ["wait", 1800], ["report"]],
    seconds: 24,
    film: true,
  },
  // 戏精大赏: a whole night on one phone, to the awards and the poster (ios_look/drama.js)
  { name: "drama-film", path: "/g/drama-queens/play", players: 4, drive: "drama", seconds: 175, film: true },
  // ...and 朗读: one piece read with a finger on the words, one with a microphone nobody lets it have
  { name: "drama-read", path: "/g/drama-queens/play", players: 4, drive: "drama-read", seconds: 130, film: true },
  // 不 NG 挑战 on one phone: two teams, an NG, the board and the front page
  { name: "drama-ng", path: "/g/drama-queens/play", players: 6, drive: "drama-ng", seconds: 80, film: true },
  { name: "undercover-setup", path: "/g/undercover/play", players: 7, seconds: 7 },
  { name: "undercover-word", path: "/g/undercover/play", players: 7, store: kept("deal", { round: 1 }), steps: [goOn, ["wait", 1500], ["hold", ".uc-card", 0]], seconds: 8 },
  { name: "undercover-talk", path: "/g/undercover/play", players: 7, store: kept("talk"), steps: [goOn], seconds: 8 },
  { name: "undercover-vote", path: "/g/undercover/play", players: 7, store: kept("vote"), steps: [goOn, ["wait", 1200], ["click", ".uc-p-hit", 1]], seconds: 8 },
  // the front door's own: who is here (somebody chosen), what's next after a game, the settings
  { name: "home-who", path: "/", players: 6, steps: [["wait", 2600], ["click", ".dock-join"], ["wait", 900], ["click", ".way.is-one"], ["wait", 900], ["click", ".crew-who"], ["wait", 1300], ["click", ".wr-seat", 1]], seconds: 11 },
  // 开局: the two ways to play, on one phone, and is there a TV
  { name: "home-start", path: "/", players: 6, steps: [["wait", 2600], ["click", ".dock-join"]], seconds: 5 },
  { name: "home-start-one", path: "/", players: 6, steps: [["wait", 2600], ["click", ".dock-join"], ["wait", 900], ["click", ".way.is-one"]], seconds: 6 },
  { name: "home-start-tv", path: "/", players: 6, steps: [["wait", 2600], ["click", ".dock-join"], ["wait", 900], ["click", ".way.is-own"]], seconds: 6 },
  { name: "home-next", path: "/g/rogue-thirteen/play", players: 4, steps: [["wait", 2600], ["click", ".game-screen header button", 0]], seconds: 8 },
  { name: "home-settings", path: "/settings", players: 4, seconds: 6 },
  // the table as it opens (with the season's hat and snow, if there is one today), New Year's Eve and its poster, how to put the site on the home screen
  { name: "home-front", path: "/", players: 5, steps: [["wait", 9000]], seconds: 9, film: true },
  { name: "home-nye", path: "/nye", players: 5, steps: [["wait", 9000]], seconds: 9, film: true },
  { name: "home-nye-poster", path: "/nye", players: 5, steps: [["wait", 2600], ["click", ".nye-share button", 0]], seconds: 11 },
  { name: "home-cny", path: "/cny", players: 5, steps: [["wait", 2600], ["click", ".cny-tap", 0]], seconds: 9, film: true },
  { name: "home-cny-slip", path: "/cny", players: 5, steps: [["wait", 2600], ["click", ".cny-tap", 0], ["until", ".cny-sky[data-now=falls]"], ["wait", 1200], ["click", ".cny-tap", 0]], seconds: 11 },
  { name: "home-install", path: "/me", players: 4, steps: [["until", ".me-links button"], ["wait", 1500], ["click", ".me-links button", 1]], seconds: 11 },
  // 画面更大: the line a game opens with and the sheet it opens, beside this Safari's own bar (its page menu button is drawn as the version draws it), in both languages
  { name: "bigger-how", path: "/g/truth-or-dare/play", players: 5, steps: [["until", ".ui-hint-do"], ["wait", 2500], ["click", ".ui-hint-do"]], seconds: 90, film: true },
  { name: "bigger-en", path: "/g/undercover/play", players: 7, lang: "en", steps: [["until", ".ui-hint-do"], ["wait", 1200], ["click", ".ui-hint-do"]], seconds: 60 },
  { name: "undercover-end", path: "/g/undercover/play", players: 7, store: kept("reveal", { out: [1, 5], eliminated: 5, winner: "civilians" }), steps: [goOn, ["wait", 1200], ["click", main]], seconds: 11 },
  { name: "undercover-write", path: "/g/undercover/play?words=own", players: 7, steps: [["wait", 2600], ["click", main]], seconds: 8 },
  { name: "undercover-judge", path: "/g/undercover/play", players: 7, store: kept("reveal", { wrote: 3, out: [1, 5], eliminated: 5, winner: "civilians" }), steps: [goOn, ["wait", 1200], ["click", main]], seconds: 11 },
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
  // 一本正经: its settings, the word, a book held open, then a whole round to the evening's own dictionary and its picture
  { name: "serious-set", path: SERIOUS, players: 5, steps: [["wait", 2600], ["click", ".game-setup"]], seconds: 8 },
  { name: "serious-word", path: SERIOUS, players: 5, steps: wordUp, seconds: 9 },
  { name: "serious-word-en", path: SERIOUS, players: 5, lang: "en", steps: wordUp, seconds: 9 },
  { name: "serious-peek", path: SERIOUS, players: 5, steps: [...wordUp, ["wait", 2400], ["click", main], ["wait", 1000], ["hold", ".peek-grip", 0]], seconds: 13 },
  // (it follows the round wherever it goes: ios_look/serious.js)
  // (a simulator that has just started takes a minute and a half over its first page: a film alone goes after this one)
  { name: "serious-wait", path: SERIOUS, players: 4, seconds: 100, asked: true },
  { name: "serious-film", path: SERIOUS, players: 4, drive: "serious", seconds: 105, film: true },
  // 一个人当裁判, as somebody finds it who comes by a link; then all five words and the entry at the end
  { name: "serious-hello", path: `${SERIOUS}?c=solo`, players: 0, seconds: 45, asked: true },
  { name: "serious-solo", path: `${SERIOUS}?c=solo`, players: 0, drive: "serious", seconds: 80, film: true },
  // 木头人蹦迪: the 3D club, a round in it, and the phone as the judge with made-up people in front of it
  { name: "freeze-club", path: "/g/freeze-dance/play", players: 5, steps: [["see", ".fz-club.is-ready", ""], ["wait", 2500], ["fps", "club"], ["report"]], seconds: 14 },
  {
    name: "freeze-film",
    path: "/g/freeze-dance/play",
    players: 3,
    steps: [["see", ".fz-club.is-ready", ""], ["wait", 1500], ["click", main], ["wait", 6500], ["fps", "dance"], ["click", ".fz-cut"], ["wait", 2200], ["fps", "wood"], ["click", ".fz-catch-btn", 1], ["wait", 3500], ["report"]],
    seconds: 26,
    film: true,
  },
  {
    name: "freeze-mirror",
    path: "/g/freeze-dance/play",
    players: 3,
    camera: ["friends.jpg", "friends-moved.jpg"],
    steps: [["see", ".fz-club.is-ready", ""], ["click", ".fz-mirror"], ["see", ".fz-mirror-hint", "看到你们了"], ["wait", 2500], ["fps", "mirror"], ["click", main], ["wait", 6500], ["fps", "lights"], ["click", ".fz-cut"], ["wait", 1300], ["camera", 1], ["fps", "wood"], ["see", ".fz-cam-view.is-held", ""], ["wait", 1200], ["report"]],
    seconds: 55,
    film: true,
  },
  {
    // two of three caught: the end, with its photos
    name: "freeze-end",
    path: "/g/freeze-dance/play",
    players: 3,
    camera: ["friends.jpg", "friends-moved.jpg"],
    steps: [["see", ".fz-club.is-ready", ""], ["click", ".fz-mirror"], ["see", ".fz-mirror-hint", "看到你们了"], ["click", main], ["wait", 6000], ["click", ".fz-cut"], ["wait", 1500], ["camera", 1], ["see", ".fz-cam-view.is-held", ""], ["wait", 600], ["click", ".fz-pick", 0], ["click", ".fz-pick", 1], ["wait", 300], ["click", main], ["wait", 1800], ["click", stamp], ["wait", 6000], ["report"]],
    seconds: 55,
  },
  // 许愿罐: its heap at rest, a star out with its paper open, and from the rain of stars to a wish of one's own
  { name: "wish-jar", path: "/wish", players: 0, wishes: true, steps: [["wait", 6000], ["fps", "still"], ["report"]], seconds: 12 },
  { name: "wish-star", path: "/wish/11", players: 0, wishes: true, seconds: 12 },
  { name: "wish-star-en", path: "/wish/11", players: 0, lang: "en", wishes: true, seconds: 12 },
  { name: "wish-write", path: "/wish", players: 0, wishes: true, steps: [["wait", 2500], ["click", ".pick-start"], ["wait", 1200], ["type", "#wish-text", "海龟汤，十个人一起玩"]], seconds: 9 },
  {
    name: "wish-film",
    path: "/wish",
    players: 0,
    wishes: true,
    steps: [["wait", 4200], ["click", ".jar-glass"], ["fps", "out"], ["wait", 1400], ["click", ".slip .want"], ["wait", 1500], ["click", ".wish-go .pick-side"], ["wait", 2600], ["scroll", 220], ["wait", 500], ["click", ".pick-start"], ["wait", 1500], ["type", "#wish-text", "桌上冰球"], ["wait", 900], ["click", ".write-papers button", 3], ["wait", 800], ["gaps", 4600], ["click", ".write-send button"], ["wait", 4800], ["click", ".wish-after-close"], ["wait", 1500], ["report"]],
    seconds: 30,
    film: true,
  },
  // 哪个更划算 (/tools/price): the example, two tags typed in, the answer, four things, the picture to send, 换单位
  { name: "price-example", path: "/tools/price", players: 0, seconds: 8 },
  { name: "price-typing", path: "/tools/price", players: 0, steps: [["wait", 1500], ["click", ".shop-main"], ...keys("12"), ...keys([".99"]), next, ["wait", 500], chip("磅"), ["wait", 400], ...keys("21")], seconds: 10 },
  { name: "price-film", path: "/tools/price", players: 0, steps: [["wait", 2600], ["click", ".shop-main"], ["wait", 500], ...keys("12"), ...keys([".99"]), next, ["wait", 500], chip("磅"), ["wait", 400], ...keys("21"), ...keys([".99"]), next, ["wait", 500], chip("公斤")], seconds: 17, film: true },
  { name: "price-four", path: "/tools/price", players: 0, store: { "changle.price.compare": { packs: [{ price: "7.99", qty: "12×355", unit: "ml", cur: "CAD" }, { price: "3.29", qty: "2", unit: "l", cur: "CAD" }, { price: "2.49", qty: "591", unit: "ml", cur: "CAD" }, { price: "9.99", qty: "24×355", unit: "ml", cur: "CAD" }] } }, seconds: 9 },
  { name: "price-share", path: "/tools/price", players: 0, store: { "changle.price.compare": { packs: [{ price: "12.99", qty: "1", unit: "lb", cur: "CAD" }, { price: "21.99", qty: "1", unit: "kg", cur: "CAD" }] } }, steps: [["wait", 1500], ["click", ".shop-move", 1]], seconds: 12 },
  { name: "price-convert", path: "/tools/price", players: 0, steps: [["wait", 800], ["click", ".shop-modes button", 2]], seconds: 8 },
  // 记价本: the empty shelf, one thing written down, back to the shelf, and the same thing asked for again
  { name: "price-book-film", path: "/tools/price", players: 0, steps: [["wait", 900], ["click", ".shop-modes button", 1], ["wait", 1600], ["click", ".book-item", 0], ["wait", 1100], ...keys("5"), ...keys([".99"]), next, ["wait", 300], ...keys("12"), next, ["wait", 2400], ["click", ".shop-slip .pad-chip", 0], ["wait", 700], ["click", ".shop-main"], ["wait", 1500], ["click", ".book-item", 0], ["wait", 1100], ...keys("4"), ...keys([".99"]), next, ["wait", 300], ...keys("12"), next, ["wait", 2400], ["click", ".shop-main"]], seconds: 25, film: true },
  // 世界时间 and 汇率 (/tools/clock, /tools/currency): the page, a time found, the cities, the picture to send; a sum typed in, 税和小费, the year behind a rate
  { name: "clock", path: "/tools/clock", players: 0, store: { "changle.clock.nudged": 1 }, seconds: 7 },
  { name: "clock-film", path: "/tools/clock", players: 0, steps: [["wait", 5600], ["click", ".day-main"], ["wait", 2600], ["click", ".clock-offer .day-chip"], ["wait", 2400], ["click", ".clock-now .day-chip"], ["wait", 1800], ["click", ".day-tool", 0]], seconds: 18, film: true },
  { name: "clock-meet", path: "/tools/clock", players: 0, store: { "changle.clock.nudged": 1 }, steps: [["wait", 900], ["click", ".day-main"]], seconds: 8 },
  { name: "clock-newyear", path: "/tools/clock?t=20261231T1600Z&c=vancouver,china,london,sydney", players: 0, store: { "changle.clock.nudged": 1 }, seconds: 9, film: true },
  { name: "clock-weather", path: "/tools/clock", players: 0, raw: { "changle.clock.nudged": "1", "changle.clock.cities": JSON.stringify(Object.keys(HOMES)), "changle.clock.sky": JSON.stringify(skies(HOMES)) }, seconds: 9, film: true },
  { name: "clock-share", path: "/tools/clock", players: 0, store: { "changle.clock.nudged": 1 }, steps: [["wait", 900], ["click", ".day-tool", 1]], seconds: 9 },
  { name: "currency", path: "/tools/currency", players: 0, steps: [["wait", 1500], ...cash(["1", "2", ".", "9", "9", "×", "3"])], seconds: 9 },
  { name: "currency-till", path: "/tools/currency", players: 0, steps: [["wait", 1500], ...cash(["4", "2", ".", "9", "9"]), ["click", ".day-tool", 0], ["wait", 900], ["click", ".till-pick button", 1], ["wait", 300], ["click", ".till-pick button", 5]], seconds: 10 },
  { name: "currency-trend", path: "/tools/currency", players: 0, steps: [["wait", 1500], ["click", ".day-tool", 1]], seconds: 11 },
  // 国王游戏: a whole round, its court in 3D as an iPhone draws it (ios_look/king.js pulls the slips: it takes a finger that moves)
  { name: "king-film", path: "/g/kings-game/play", players: 5, drive: "king", seconds: 80, film: true },
  // 林波舞: two people, one bar, and the best of it made into a film by Safari itself (ios_look/limbo.js leans the phone: it takes a sensor)
  // (not filmed: the runner's Mac has its hands full drawing the stage, and it is what the last picture says that counts.
  // `asked`: only when it's asked for by name. GitHub's simulators can't write a video at all, 2026-12-23, docs/briefs/limbo.md)
  { name: "limbo-video", path: "/g/limbo/play", players: 2, steps: [["wait", 10]], drive: "limbo", seconds: 420, asked: true },
  // 你画我猜: a lap on one phone to the neon street at its end, and 画给团子猜, for one (ios_look/draw.js does the drawing)
  { name: "draw-lid", path: "/g/draw-and-guess/play", players: 3, seconds: 8 },
  // (the lap last: a Mac that has only just started is too slow for it)
  { name: "draw-solo", path: "/g/draw-and-guess/play?c=solo", players: 1, member: true, drive: "draw", seconds: 92, film: true },
  { name: "draw-film", path: "/g/draw-and-guess/play", players: 3, drive: "draw", seconds: 112, film: true },
  // 额头便利贴: the shelf, a pad of their own, a turn filmed and watched back, the piles (ios_look/postit.js pulls the sheets)
  { name: "postit-film", path: "/g/post-it/play", players: 3, camera: ["friends.jpg"], steps: [["wait", 10]], drive: "postit", seconds: 118, film: true },
  // 大厅 from a game under way: the tally it opens, the same from the phone's back, and that twice is the hall. In
  // 林波舞, over its 3D floor, where Steve's iPhone once dimmed the page and showed no sheet (2026-12-22)
  { name: "hall-tally", path: "/g/limbo/play", players: 4, store: limbo(), steps: [goOn, ["wait", 3500], ["click", ".game-screen header button", 0], ["wait", 2500], ["at", "dialog[open]"], ["report"]], seconds: 16, film: true },
  { name: "hall-back", path: "/g/limbo/play", players: 4, store: limbo(), steps: [goOn, ["wait", 3500], ["back"], ["wait", 2500], ["at", "dialog[open]"], ["report"]], seconds: 16 },
  { name: "hall-back-twice", path: "/g/limbo/play", players: 4, store: limbo(), steps: [goOn, ["wait", 3500], ["back"], ["wait", 900], ["back"], ["wait", 3000], ["at", "dialog[open]"], ["report"]], seconds: 18 },
  // 公仔, 我的, a chat's stickers, a friend's call, a table of 公仔, signing in and up
  ...ACCOUNT,
];

/* ---------------------------------------------------------------- the driver, in the page */
const driver = async () => {
  const steps = JSON.parse(sessionStorage.getItem("ios.steps") ?? "[]");
  const camera = JSON.parse(sessionStorage.getItem("ios.camera") ?? "[]");
  sessionStorage.removeItem("ios.steps");
  sessionStorage.removeItem("ios.camera");
  if (!steps.length) return;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let sees = 0;
  if (camera.length) {
    const pictures = camera.map((src) => Object.assign(new Image(), { src }));
    const c = Object.assign(document.createElement("canvas"), { width: 720, height: 960 });
    const g = c.getContext("2d");
    let n = 0;
    const paint = () => {
      n++;
      // (held in a hand that shakes a little)
      if (pictures[sees].complete) g.drawImage(pictures[sees], -20 + 4 * Math.sin(n / 9), -26 + 3 * Math.cos(n / 13), 760, 1013);
    };
    setInterval(paint, 40);
    // (on the prototype: Safari may forget what's written on navigator.mediaDevices itself)
    const getUserMedia = async () => (paint(), c.captureStream(25));
    if (navigator.mediaDevices) MediaDevices.prototype.getUserMedia = getUserMedia;
    else Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia } });
  }
  const notes = [];
  if (steps.some((s) => s[0] === "tilt")) for (const C of [window.DeviceOrientationEvent, window.DeviceMotionEvent]) if (C) C.requestPermission = async () => "granted";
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
  for (const [what, a, b, more] of steps) {
    if (what === "wait") {
      await sleep(a);
      continue;
    }
    if (what === "scroll") {
      window.scrollTo(0, a);
      continue;
    }
    // the phone's own back button
    if (what === "back") {
      history.back();
      continue;
    }
    if (what === "at") {
      const [el, vv] = [document.querySelector(a), window.visualViewport];
      const r = el?.getBoundingClientRect();
      notes.push(`${location.pathname}  ${a}: ${r ? `${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)} opacity ${getComputedStyle(el).opacity}` : "none"}; scrolled ${Math.round(scrollY)}, seen ${Math.round(vv.pageTop)}+${Math.round(vv.height)}`);
      continue;
    }
    if (what === "until") {
      if (!(await find(a))) return;
      continue;
    }
    // from here on, for so long and while the rest goes on: when no frame came for a tenth of a second or more, when no
    // timer did (then the page itself was busy, not only its drawing), and when it stepped back in the history
    if (what === "gaps") {
      const t0 = performance.now();
      const at = () => Math.round(performance.now() - t0);
      const said = [];
      for (const how of ["back", "go"]) {
        const real = history[how].bind(history);
        history[how] = (...n) => (said.push(`${how}() ${at()}`), real(...n));
      }
      addEventListener("popstate", () => said.push(`popstate ${at()}`));
      const watch = (name, again) => {
        let last = at();
        const look = () => {
          const now = at();
          if (now - last > 100) said.push(`${name} ${last}-${now}`);
          last = now;
          if (now < a) again(look);
        };
        again(look);
      };
      watch("no frame", requestAnimationFrame);
      watch("no timer", (f) => setTimeout(f, 10));
      setTimeout(() => notes.push(`gaps (ms): ${said.join(", ") || "none"}`), a + 50);
      continue;
    }
    if (what === "camera") {
      sees = a;
      continue;
    }
    if (what === "see") {
      const t = performance.now();
      while (performance.now() - t < 45000 && ![...document.querySelectorAll(a)].some((el) => el.textContent.includes(b))) await sleep(100);
      notes.push(`${a} ${((performance.now() - t) / 1000).toFixed(1)}s`);
      continue;
    }
    if (what === "tilt") {
      const f = ((more ?? 75) * Math.PI) / 180;
      const t = performance.now();
      let frames = 0;
      for (let k = 0; k < 1; frames++) {
        await new Promise(requestAnimationFrame);
        k = Math.min(1, (performance.now() - t) / b);
        const r = ((a[0] + (a[1] - a[0]) * k * k * (3 - 2 * k)) * Math.PI) / 180;
        const [x, y, z] = [-Math.sin(r) * Math.sin(f), Math.cos(r) * Math.sin(f), Math.cos(f)];
        const way = z < 0 ? -1 : 1;
        dispatchEvent(Object.assign(new Event("deviceorientation"), { alpha: 0, beta: (Math.atan2(y, way * Math.hypot(x, z)) * 180) / Math.PI, gamma: (Math.atan2(-x * way, Math.abs(z)) * 180) / Math.PI }));
      }
      notes.push(`tilt ${a.join(" to ")}: ${Math.round((frames * 1000) / (performance.now() - t))} fps`);
      continue;
    }
    if (what === "fps") {
      let frames = 0;
      const t = performance.now();
      while (performance.now() - t < 1000) {
        await new Promise(requestAnimationFrame);
        frames++;
      }
      notes.push(`${a} ${frames} fps`);
      continue;
    }
    if (what === "report") {
      const gl = document.createElement("canvas").getContext("webgl2");
      const by = gl?.getExtension("WEBGL_debug_renderer_info");
      const box = document.createElement("pre");
      box.style.cssText = "position:fixed;inset:0 0 auto;z-index:99999;margin:0;padding:52px 8px 6px;font:11px/1.3 ui-monospace,monospace;white-space:pre-wrap;background:#000d;color:#fff";
      box.textContent = [...notes, gl ? `webgl2: ${gl.getParameter(by ? by.UNMASKED_RENDERER_WEBGL : gl.RENDERER)}` : "no webgl2", `${innerWidth}x${innerHeight} @${devicePixelRatio}`, ...(window.iosErrors ?? [])].join("\n");
      document.body.append(box);
      continue;
    }
    const el = await find(a, what === "click" ? b : 0);
    if (!el) return;
    if (more === "look") continue;
    if (what === "type") {
      // (the page hears of it as it does of a keyboard)
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value").set.call(el, b);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      continue;
    }
    const r = el.getBoundingClientRect();
    const at = { bubbles: true, cancelable: true, composed: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 7, pointerType: "touch", isPrimary: true, button: 0 };
    el.dispatchEvent(new PointerEvent("pointerdown", at));
    if (what === "flick") {
      for (let t = 0; t <= more; t += 16) {
        await sleep(16);
        const k = (t / more) ** 2;
        Object.assign(at, { clientX: r.left + r.width / 2 + b[0] * k, clientY: r.top + r.height / 2 + b[1] * k });
        el.dispatchEvent(new PointerEvent("pointermove", at));
      }
    }
    if (what === "hold") {
      if (!b) return;
      await sleep(b);
    }
    el.dispatchEvent(new PointerEvent("pointerup", at));
    if (what === "click") el.click();
  }
};
writeFileSync(join(dist, "ios-driver.js"), `(${driver})();\n`);
// (a game's own script in ios_look/ is picked up by itself: nothing to add here)
const DRIVES = readdirSync(new URL("ios_look/", import.meta.url)).flatMap((f) => (f.endsWith(".js") ? [f.slice(0, -3)] : []));
for (const d of DRIVES) writeFileSync(join(dist, `ios-${d}.js`), readFileSync(new URL(`ios_look/${d}.js`, import.meta.url)));
// every error on the page, for ["report"]
const listen = () => {
  // (an evening that isn't tonight)
  const ahead = Number(sessionStorage.getItem("ios.clock"));
  const Real = Date;
  if (ahead)
    window.Date = class extends Real {
      constructor(...x) {
        if (x.length) super(...x);
        else super(Real.now() + ahead);
      }
      static now() {
        return Real.now() + ahead;
      }
    };
  const said = (window.iosErrors = []);
  const keep = (x) => said.length < 12 && said.push(String(x?.stack ?? x).slice(0, 300));
  addEventListener("error", (e) => keep(e.error ?? e.message));
  addEventListener("unhandledrejection", (e) => keep(e.reason));
  const real = console.error;
  console.error = (...x) => (keep(x.join(" ")), real(...x));
  // (a member's phone: the rooms server has never heard of them, so the page is told here)
  const me = sessionStorage.getItem("ios.me");
  const ask = window.fetch;
  if (me) window.fetch = (what, how) => (/\/api\/me$/.test(String(what?.url ?? what)) ? Promise.resolve(new Response(me, { headers: { "Content-Type": "application/json" } })) : ask(what, how));
};
// a table's own first picture (openings.ts) stands in t.html: this one has the tape of the others in it
mkdirSync(join(dist, "t"), { recursive: true });
for (const [code, script] of [[CODE, player()], [FIRE, player(fireTape())], [TOYS, player(toysTape())]])
  writeFileSync(join(dist, "t", `${code}.html`), readFileSync(join(dist, "t.html"), "utf8").replace("<head>", () => `<head><script>${script}</script>`));
// (a page with a file of its own opens from that file, not from index.html)
for (const file of new Set(["index.html", ...scenes.map((s) => `${s.path.split("?")[0].slice(1)}.html`)])) {
  const at = join(dist, file);
  if (!existsSync(at)) continue;
  const html = readFileSync(at, "utf8");
  if (!html.includes("ios-driver.js")) writeFileSync(at, html.replace("<head>", `<head><script>(${listen})()</script><script src="/ios-wishes.js"></script><script src="/ios-account.js"></script>`).replace("</body>", `${["driver", ...DRIVES].map((d) => `<script defer src="/ios-${d}.js"></script>`).join("")}</body>`));
}

writeFileSync(join(dist, "ios-account.js"), stub);
cpSync(new URL("../tests/fixtures/seats", import.meta.url), join(dist, "ios-toys"), { recursive: true });

// the made-up camera's pictures, and the outline model's engine, which changle.ca gets from another part of the site (/party)
const here = dirname(fileURLToPath(import.meta.url));
cpSync(join(here, "fixtures", "freeze"), join(dist, "ios-camera"), { recursive: true });
const engine = join(dist, "party", "camera", "wasm");
if (!existsSync(engine)) {
  mkdirSync(dirname(engine), { recursive: true });
  cpSync(join(here, "..", "node_modules", "@mediapipe", "tasks-vision", "wasm"), engine, { recursive: true });
}

const MEMBER = { id: "u1", name: NAMES[0], city: "", gender: "private", bio: "", av: 0, ac: 0, handle: "", since: 1, email: "", phone: "", admin: false, member: { tier: "gift", until: null, since: 1 } };
const only = (process.env.ONLY ?? "").split(/[\s,]+/).filter(Boolean);
for (const s of scenes.filter((s) => (only.length ? only.some((x) => s.name.startsWith(x)) : !s.asked))) {
  const settings = { lang: s.lang ?? "zh", players: people(s.players), sound: false, music: false, customPenalty: s.penalty ?? "" };
  const page = () => {
    localStorage.clear();
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify(SCENE.settings));
    for (const [k, v] of Object.entries(SCENE.store ?? {})) localStorage.setItem(k, JSON.stringify({ ...v, at: Date.now() }));
    for (const [k, v] of Object.entries(SCENE.raw ?? {})) localStorage.setItem(k, v);
    sessionStorage.setItem("lazysusan.entered", "1");
    sessionStorage.setItem("ios.steps", JSON.stringify(SCENE.steps ?? []));
    sessionStorage.setItem("ios.camera", JSON.stringify((SCENE.camera ?? []).map((x) => `/ios-camera/${x}`)));
    if (SCENE.drive) sessionStorage.setItem("ios.drive", SCENE.drive);
    if (SCENE.clock) sessionStorage.setItem("ios.clock", String(new Date(SCENE.clock) - Date.now()));
    else sessionStorage.removeItem("ios.clock");
    if (SCENE.wishes) sessionStorage.setItem("ios.wishes", "1");
    else sessionStorage.removeItem("ios.wishes");
    for (const [k, v] of [["ios.api", SCENE.api], ["ios.live", SCENE.live]]) v ? sessionStorage.setItem(k, JSON.stringify(v)) : sessionStorage.removeItem(k);
    if (SCENE.me) {
      localStorage.setItem("changle.session", "nobody");
      localStorage.setItem("changle.me", JSON.stringify(SCENE.me));
      sessionStorage.setItem("ios.me", JSON.stringify({ user: SCENE.me }));
    }
    location.replace(SCENE.path);
  };
  writeFileSync(join(dist, `ios-${s.name}.html`), `<!doctype html><meta charset="utf-8"><title>${s.name}</title><body style="background:#0f0b21"><script>const SCENE=${JSON.stringify({ settings, store: s.store, raw: s.raw, steps: s.steps, camera: s.camera, drive: s.drive, clock: s.clock, wishes: s.wishes, api: s.api ? ANSWERS : undefined, live: s.live, me: s.member ? MEMBER : undefined, path: s.path })};(${page})()</script>`);
  console.log([s.name, `/ios-${s.name}.html`, s.seconds, s.film ? "film" : ""].join("\t"));
}
