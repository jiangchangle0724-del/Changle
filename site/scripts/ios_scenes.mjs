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
 * (0: and not let go), ["type", selector, words], ["scroll", px]. `drive`: a script of the game's own instead (ios_look/), for one that
 * takes more than that. `wishes`: the wish jar's server is played in the page (ios_look/wishes.js).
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
  {
    // four people, from the deal to the truth
    name: "undercover-film",
    path: "/g/undercover/play",
    players: 4,
    steps: [["wait", 2600], ["click", main], ...Array.from({ length: 4 }, () => [["wait", 700], ["hold", ".uc-card", 800], ["wait", 300], ["click", main]]).flat(), ["wait", 4200], ["click", ".game-actions .btn-ghost"], ["wait", 900], ["click", main], ["wait", 3700], ["click", ".uc-p-hit", 1], ["wait", 1100], ["hold", ".uc-hold", 1000]],
    seconds: 32,
    film: true,
  },
  // 许愿罐: its heap at rest, a star out with its paper open, and from the rain of stars to a wish of one's own
  { name: "wish-jar", path: "/wish", wishes: true, seconds: 11 },
  { name: "wish-star", path: "/wish/11", wishes: true, seconds: 11 },
  {
    name: "wish-film",
    path: "/wish",
    wishes: true,
    steps: [["wait", 4200], ["click", ".jar-glass"], ["wait", 2400], ["click", ".slip .want"], ["wait", 1500], ["click", ".wish-go .pick-side"], ["wait", 2600], ["scroll", 220], ["wait", 500], ["click", ".pick-start"], ["wait", 1500], ["type", "#wish-text", "桌上冰球"], ["wait", 900], ["click", ".write-papers button", 3], ["wait", 800], ["click", ".write-send button"], ["wait", 4000], ["click", ".wish-after-close"]],
    seconds: 26,
    film: true,
  },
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
    if (what === "scroll") {
      window.scrollTo(0, a);
      continue;
    }
    const el = await find(a, what === "click" ? b : 0);
    if (!el) return;
    if (look) continue;
    if (what === "type") {
      // (the page hears of it as it does of a keyboard)
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value").set.call(el, b);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      continue;
    }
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
writeFileSync(join(dist, "ios-wishes.js"), readFileSync(new URL("ios_look/wishes.js", import.meta.url)));
for (const name of ["index.html", "wish.html"]) {
  const page = join(dist, name);
  const html = readFileSync(page, "utf8");
  if (html.includes("ios-driver.js")) continue;
  writeFileSync(page, html.replace("<head>", '<head><script src="/ios-wishes.js"></script>').replace("</body>", '<script defer src="/ios-driver.js"></script><script defer src="/ios-king.js"></script></body>'));
}

for (const s of scenes) {
  const settings = { lang: s.lang ?? "zh", players: people(s.players ?? 0), sound: false, music: false, customPenalty: "" };
  const page = () => {
    localStorage.clear();
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify(SCENE.settings));
    for (const [k, v] of Object.entries(SCENE.store ?? {})) localStorage.setItem(k, JSON.stringify({ ...v, at: Date.now() }));
    sessionStorage.setItem("lazysusan.entered", "1");
    sessionStorage.setItem("ios.steps", JSON.stringify(SCENE.steps ?? []));
    if (SCENE.drive) sessionStorage.setItem("ios.drive", SCENE.drive);
    if (SCENE.wishes) sessionStorage.setItem("ios.wishes", "1");
    else sessionStorage.removeItem("ios.wishes");
    location.replace(SCENE.path);
  };
  writeFileSync(join(dist, `ios-${s.name}.html`), `<!doctype html><meta charset="utf-8"><title>${s.name}</title><body style="background:#0f0b21"><script>const SCENE=${JSON.stringify({ settings, store: s.store, steps: s.steps, drive: s.drive, wishes: s.wishes, path: s.path })};(${page})()</script>`);
  console.log([s.name, `/ios-${s.name}.html`, s.seconds, s.film ? "film" : ""].join("\t"));
}
