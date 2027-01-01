/**
 * An autopilot for the party games: it plays the way somebody would who has never seen them, by looking for
 * what can be pressed and pressing it. It knows nothing about any one game, so a new button or a new game
 * doesn't break it. What it can tell is whether a game opens, goes on, ends and leaves nobody stuck, and
 * whether anything breaks on the way; whether it is fun it can't (README.md).
 */
import * as pw from "@playwright/test";
import { tsImport } from "tsx/esm/api";

export const BASE = process.env.BASE ?? "http://127.0.0.1:5173";
export const ROOMS = process.env.ROOMS ?? "ws://127.0.0.1:8787";
// (it presses anything it sees: never where somebody's table, shop or money is)
for (const at of [BASE, ROOMS]) if (!/^(http|ws):\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(at)) throw new Error(`only servers on this computer, not ${at}`);

export const NAMES = ["小明", "Amy", "老王", "豆豆", "Kevin", "思思", "阿强", "Lily"];
/** People who only sit: names as long as they come. */
const SITTERS = ["Charlotte Wong", "欧阳娜娜子", "大鹏展翅九万里", "Jo", "小雨", "Alexander", "妮妮", "老K", "阿May", "Sophie", "Carlos", "大雄", "Benjamin L", "思琪", "Vivian", "赵钱孙李", "Momo", "陈小春", "Priya"];

/** PHONE=320x568: the smallest phone there is. IN=en: everybody reads English. */
const [WIDTH, HEIGHT] = (process.env.PHONE ?? "393x793").split("x").map(Number);
const LANG = process.env.IN === "en" ? "en" : "zh";
const speaks = { locale: LANG === "zh" ? "zh-CN" : "en-CA", timezoneId: "America/Vancouver", serviceWorkers: "block" };

/** Safari's engine unless told otherwise (ENGINE=chromium): most of the phones at a party are iPhones. */
export const open = () => {
  const name = process.env.ENGINE ?? "webkit";
  return pw[name].launch(name === "chromium" ? { args: ["--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] } : {});
};

function listen(page, who) {
  page.who = who;
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message.slice(0, 200)));
  page.on("console", (m) => {
    if (m.type() === "error" && !/Failed to load resource|ERR_|CORS|WebSocket|AudioContext/.test(m.text())) page.errors.push(m.text().slice(0, 200));
  });
  return page;
}
/** What went wrong in a page's code since it was last asked. */
export const errorsOf = (page) => [...new Set(page.errors.splice(0))].map((e) => `${page.who} ERROR ${e}`);

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1";
/** A phone in a hand: it holds still, upright, and says so. */
export async function phone(browser, who, { width = WIDTH, height = HEIGHT, players = [], sound = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, ...speaks, ...(process.env.APP && { userAgent: IPHONE }) });
  // (APP=1: opened from the home screen, where an iPhone's page scrolls in its box: src/lib/ownScroll.ts)
  if (process.env.APP) await context.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
  await context.addInitScript((settings) => {
    localStorage.getItem("lazysusan.settings.v1") ?? localStorage.setItem("lazysusan.settings.v1", settings);
    setInterval(() => {
      const tilt = new Event("deviceorientation");
      Object.defineProperties(tilt, { alpha: { value: 0 }, beta: { value: 88 + Math.random() }, gamma: { value: 0.4 } });
      window.dispatchEvent(tilt);
      const still = new Event("devicemotion");
      Object.defineProperties(still, { accelerationIncludingGravity: { value: { x: 0.1, y: -9.7, z: -0.3 } }, acceleration: { value: { x: 0, y: 0, z: 0 } }, rotationRate: { value: { alpha: 0, beta: 0, gamma: 0 } }, interval: { value: 16 } });
      window.dispatchEvent(still);
    }, 50);
  }, JSON.stringify({ lang: LANG, sound, music: false, customPenalty: "", players: players.map((name, i) => ({ id: `p${i}`, name, c: i, h: i })) }));
  return listen(await context.newPage(), who);
}

/**
 * The big screen, with a table of its own: the page and the table's code. TV=852x342: an iPhone on its side, mirrored to
 * the television (what Steve plays with).
 */
const [WIDE, HIGH] = (process.env.TV ?? "1280x720").split("x").map(Number);
export async function bigScreen(browser, width = WIDE, height = HIGH) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: width < 1000, hasTouch: width < 1000, ...speaks });
  const tv = listen(await context.newPage(), "TV");
  await tv.goto(`${BASE}/tv`);
  await tv.waitForURL(/\/tv\/\w{4}$/, { timeout: 40_000 });
  return { tv, code: new URL(tv.url()).pathname.slice(-4) };
}

/** Somebody scans the code and sits down. `before`: done to the page first. */
export async function sit(browser, code, name, before) {
  const p = await phone(browser, name);
  p.on("websocket", (ws) => ws.on("framesent", ({ payload }) => p.heard?.(payload)));
  await before?.(p);
  await p.goto(`${BASE}/t/${code}`);
  await p.locator("input:visible").first().fill(name, { timeout: 30_000 });
  await p.getByRole("button", { name: /坐下|^Sit down/ }).last().click();
  await p.waitForTimeout(900);
  return p;
}

/**
 * People who sit down and do nothing (no browser: a table of twenty is no more work than one of three). `like`: a phone
 * whose every move they make too, each in their own time (their own words, somebody else to vote for), so that a round
 * goes on as it does with twenty who play.
 */
export async function sitters(code, count, like) {
  const all = [];
  for (const [i, name] of SITTERS.slice(0, count).entries()) {
    const ws = new WebSocket(`${ROOMS}/room/${code}/ws`);
    await new Promise((ok, no) => {
      ws.onopen = ok;
      ws.onerror = () => no(new Error(`no rooms server at ${ROOMS}`));
    });
    ws.send(JSON.stringify({ t: "hello", pid: `sits${String(i).padStart(2, "0")}${Date.now().toString(36)}aaaa`, name, look: { c: (i + 3) % 20 } }));
    ws.who = [];
    ws.onmessage = ({ data }) => {
      const room = typeof data === "string" && data.startsWith('{"t":"room"') ? JSON.parse(data).room : null;
      if (room) [ws.me, ws.who] = [room.you, room.seats.map((s) => s.id)];
    };
    all.push(ws);
  }
  if (like)
    like.heard = (words) => {
      const m = typeof words === "string" && words.startsWith('{"t":"act"') ? JSON.parse(words) : null;
      if (!m || !["g", "drank", "spark"].includes(m.a.a)) return;
      for (const [i, ws] of all.entries()) {
        const others = ws.who.filter((x) => x !== ws.me);
        const own = (x, k) => {
          if (Array.isArray(x)) return x.map((y) => own(y, k));
          if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, own(v, k)]));
          if (typeof x !== "string") return x;
          if (ws.who.includes(x)) return x === ws.me || Math.random() < 0.6 ? others[Math.floor(Math.random() * others.length)] : x;
          return k === "text" ? `${x}${i + 1}` : x;
        };
        setTimeout(() => ws.readyState === 1 && ws.send(JSON.stringify(own(m))), 150 + Math.random() * 2200);
      }
    };
  return () => all.forEach((ws) => ws.close());
}

/** A drink stands in front of everything until it's drunk. */
const drinks = async (page) => {
  const glass = page.getByRole("button", { name: /我喝了|做到了|完成了|I drank|Done it/ });
  // (it fills for a moment before it can be pressed, and another may stand behind it)
  for (let i = 0; i < 4 && (await glass.count()); i++) {
    await glass.last().click({ timeout: 1500 }).catch(() => {});
    await page.waitForTimeout(400);
  }
};

/** The host puts a game on the table and starts it. */
export async function start(host, game) {
  const tile = host.locator(".ui-tile", { hasText: game }).first();
  // (the last game's sip can come once everybody is back at the table)
  await tile.click({ timeout: 5000 }).catch(async () => {
    await drinks(host);
    await tile.click({ timeout: 10_000 });
  });
  await host.waitForTimeout(900);
  // (the one that is on the table already only has 开始 on its card, or 再来一局)
  const this_ = host.getByRole("button", { name: /^就玩这个|^Let's play this/ });
  if (await this_.count()) await this_.click({ timeout: 6000 }).catch(() => {});
  // (the table turns to it first, past the others)
  await host.waitForTimeout(700);
  await host.waitForFunction((name) => !document.querySelector(".lobby-pick.is-turning") && document.querySelector(".lobby-pick .pick-name")?.innerText.trim() === name, game, { timeout: 8000 }).catch(() => {});
  await host.getByRole("button", { name: /^(开始|再来一局|Start|Play again)/ }).last().click({ timeout: 6000 });
  await host.waitForTimeout(2500);
}

/** The host takes everybody back to the table: 大厅, 带大家一起回. Whether they got there. */
export async function back(host) {
  for (let i = 0; i < 6; i++) {
    // (sheets on top of each other: the one in front first)
    for (let n = 0; n < 4; n++) {
      const shut = (await pressable(host).catch(() => [])).find((t) => t.dialog && /^(关闭|Close|×)$/.test(t.text));
      if (!shut) break;
      await host.touchscreen.tap(shut.x, shut.y).catch(() => {});
      await host.waitForTimeout(500);
    }
    await drinks(host);
    await host.waitForTimeout(500);
    // (a glass on the forehead has the whole screen, 大厅 under it: its arrow first)
    const seen = await pressable(host).catch(() => []);
    const arrow = seen.find((t) => /^(返回|Back|先不走了|Not this time)$/.test(t.text));
    if (arrow && !seen.some((t) => /^(回?大厅|Home|Back to the home page)$/.test(t.text))) {
      await host.touchscreen.tap(arrow.x, arrow.y).catch(() => {});
      await host.waitForTimeout(700);
    }
    await host.getByRole("button", { name: /^回大厅|^Back to the home page|^Home$/ }).first().click({ timeout: 4000 }).catch(() => {});
    await host.waitForTimeout(700);
    const table = host.getByRole("button", { name: /带大家一起回|Bring everyone back/ });
    // (a 3D stage on every phone and no graphics chip: a frame of 趁热打铁 can take a second here, and a press waits for two)
    if (await table.count()) await table.last().click({ timeout: 12_000 }).catch(() => {});
    await host.waitForTimeout(2200);
    if (await host.locator(".lobby-screen").count()) return true;
  }
  return false;
}

/* ---------------- looking and pressing ---------------- */

/** What a finger could press right now: on top, in sight, switched on. */
export const pressable = (page, { beside = false } = {}) =>
  page.evaluate((beside) => {
    const W = innerWidth;
    const H = innerHeight;
    // (a sheet can lie on another one, and the one in front needn't be the last on the page: whichever a finger would touch)
    const front = (d) => {
      const r = d.getBoundingClientRect();
      const at = [0.5, 0.2, 0.8].map((k) => document.elementFromPoint((Math.max(r.left, 0) + Math.min(r.right, W)) / 2, Math.max(r.top, 0) + (Math.min(r.bottom, H) - Math.max(r.top, 0)) * k));
      return r.height > 0 && at.some((hit) => hit && d.contains(hit));
    };
    // (`beside`: what can be touched next to it as well)
    const dialog = beside ? null : [...document.querySelectorAll("dialog[open], [role=dialog], [role=alertdialog]")].reverse().find(front);
    const out = [];
    for (const e of (dialog ?? document).querySelectorAll("button, a[href], [role=button], [role=radio], [role=tab], input, textarea, canvas")) {
      const r = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      if (r.width < 8 || r.height < 8 || r.bottom < 4 || r.top > H - 4 || r.right < 4 || r.left > W - 4) continue;
      if (s.visibility === "hidden" || s.pointerEvents === "none" || +s.opacity < 0.2 || e.disabled || e.getAttribute("aria-disabled") === "true") continue;
      const x = Math.min(W - 3, Math.max(3, (r.left + r.right) / 2));
      const y = Math.min(H - 3, Math.max(3, (Math.max(r.top, 0) + Math.min(r.bottom, H)) / 2));
      const hit = document.elementFromPoint(x, y);
      if (!hit || !(e.contains(hit) || hit.contains(e))) continue;
      out.push({
        tag: e.tagName,
        type: e.type,
        text: (e.innerText || e.getAttribute("aria-label") || e.placeholder || e.tagName).trim().replace(/\s+/g, " ").slice(0, 40),
        x: Math.round(x),
        y: Math.round(y),
        big: /primary/.test(e.className) || (r.width > W * 0.4 && r.height >= 44 && !/rgba\(.*, 0\)|transparent/.test(s.backgroundColor)),
        bar: !!e.closest("header"),
        dialog: !!dialog,
        empty: /^(INPUT|TEXTAREA)$/.test(e.tagName) && !e.value,
      });
    }
    return out;
  }, beside);

/** The ways out of a game, and what isn't the game: the sound, the camera, saving, sharing, signing in. */
const NOT_THE_GAME = /大厅|退出|^Home|^Back to|Bring everyone|Share|Save|Download|Copy|Big screen|To the TV|Sign (in|up)|Settings|How to play|Rules|Mute|Sound|Camera|Mic|Record|Photo|中文|离开|结束这局|换个游戏|不玩了|关闭|English|^EN$|^中$|分享|存|下载|复制|投到电视|打赏|反馈|登录|注册|Leave|Exit|Close|设置|怎么玩|规则|静音|声音|相机|摄像|麦克风|录|拍照/;
/** ... but the way to play without a camera is. */
const WITHOUT = /^不用摄像头|^(Play )?without (a |the )?camera/i;
const GOES_ON = /Next|Go on|Continue|Start|Got it|OK|Flip|Reveal|Spin|Roll|Deal|Confirm|Ready|Done|Pass|Again|下一|继续|开始|知道了|好了|翻|揭|转|掷|发|确定|准备|轮到|完成|过|再来/;
const WRITES = ["红烧肉", "企鹅", "我投你", "昨天梦到开会", "一只会唱歌的猫", "冰箱里的灯", "电梯", "奶茶", "雪人", "想睡觉"];
let written = 0;

/**
 * One press, and what it was ("" for nothing to press). `tried` counts what this phone pressed so far: the less
 * a thing was pressed the likelier it is to be next, and the big button likelier still.
 */
export async function press(page, tried) {
  const all = await pressable(page).catch(() => []);
  const box = all.find((t) => t.empty && !t.bar && !/range|file|checkbox|radio/.test(t.type));
  if (box) {
    await page.touchscreen.tap(box.x, box.y).catch(() => {});
    await page.waitForTimeout(80);
    await page.keyboard.type(WRITES[written++ % WRITES.length]).catch(() => {});
    return `写「${box.text}」`;
  }
  const can = all.filter((t) => !t.bar && !/^(INPUT|TEXTAREA)$/.test(t.tag) && (!NOT_THE_GAME.test(t.text) || WITHOUT.test(t.text)));
  // a sheet that is only there to be read is shut
  const shut = all.find((t) => /^(关闭|Close|×|知道了|Got it)$/.test(t.text));
  if (shut && (!can.length || Math.random() < 0.25)) {
    await page.touchscreen.tap(shut.x, shut.y).catch(() => {});
    return "关上";
  }
  if (!can.length) return "";
  const likely = new Map(can.map((t) => [t, (t.big ? 3 : 1) / (1 + (tried.get(t.text) ?? 0) * 0.7) + Math.random() * 1.2 + (GOES_ON.test(t.text) ? 1.3 : 0)]));
  const t = can.sort((a, b) => likely.get(b) - likely.get(a))[0];
  tried.set(t.text, (tried.get(t.text) ?? 0) + 1);
  const drag = async (hold, dx, dy) => {
    await page.mouse.move(t.x, t.y);
    await page.mouse.down();
    await page.waitForTimeout(hold);
    await page.mouse.move(t.x + dx, t.y + dy, { steps: 6 });
    await page.mouse.up();
  };
  if (t.tag === "CANVAS") {
    await drag(60, 40, -150).catch(() => {});
    return "拖画面";
  }
  if (/按住|长按|捏住|\bhold\b/i.test(t.text)) {
    await drag(1300, 0, -140).catch(() => {});
    return `按住「${t.text}」`;
  }
  await page.touchscreen.tap(t.x, t.y).catch(() => {});
  return `点「${t.text}」`;
}

/**
 * What is wrong with a page as it stands: words that should never be read, a page wider than the screen, a button off its side,
 * somebody's name cut by the screen's edge (on the big screen by any of the four) that is still there at the next look:
 * who a penalty lands on is in the picture (tests/visual/tv-stamp.spec.ts). One that only passes, on its way in or out, is not.
 */
export const wrong = (page) =>
  page
    .evaluate(
      ([names, big]) => {
        const out = [];
        const bad = /.{0,20}(这里出了点问题|Something went wrong|出错了|undefined|\bNaN\b|\[object).{0,20}/.exec(document.body.innerText);
        if (bad) out.push(`says 「${bad[0]}」`);
        const wide = document.documentElement.scrollWidth - innerWidth;
        if (wide > 1) out.push(`${wide}px too wide`);
        // (a row that scrolls sideways has more to the right)
        const boxed = (e, by = /auto|scroll|hidden|clip/) => {
          let o = e.parentElement;
          while (o && o !== document.body && !by.test(getComputedStyle(o).overflowX)) o = o.parentElement;
          return !!o && o !== document.body;
        };
        for (const e of document.querySelectorAll("button, h1, h2")) {
          const r = e.getBoundingClientRect();
          if (!r.width || !r.height || r.top > innerHeight || r.bottom < 0 || (r.left > -2 && r.right < innerWidth + 2)) continue;
          if (getComputedStyle(e).visibility === "hidden" || e.closest("[aria-hidden=true], .lazy-susan")) continue;
          if (!boxed(e)) out.push(`off the side: ${(e.innerText || e.getAttribute("aria-label") || e.className).slice(0, 24)}`);
        }
        const cut = [];
        const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n = words.nextNode(); n; n = words.nextNode()) {
          const name = names.find((x) => n.data.includes(x));
          const e = n.parentElement;
          if (!name || e.closest("[aria-hidden=true], .lazy-susan") || e.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) === false) continue;
          const r = e.getBoundingClientRect();
          const out = r.left < -3 || r.right > innerWidth + 3 || (big && (r.top < -3 || r.bottom > innerHeight + 3));
          if (out && r.width && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight && (big || !boxed(e, /auto|scroll/))) cut.push(`a name cut by the edge: ${name} at ${Math.round(r.left)},${Math.round(r.top)}`);
        }
        return { out: out.slice(0, 5), cut };
      },
      [[...NAMES, ...SITTERS], page.who === "TV"],
    )
    .then(({ out, cut }) => {
      const still = cut.filter((x) => page.cut?.includes(x));
      page.cut = cut;
      return [...out, ...still].map((x) => `${page.who}: ${x}`);
    })
    .catch(() => [`${page.who}: the page is gone`]);

/** What a page says, to see whether anything happens on it. */
export const reads = (page) => page.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 600)).catch(() => "");

/**
 * Everybody presses on for a while. `watch`: the pages looked at besides (the big screen).
 * How many presses, how many different moments there were, the longest nothing changed on any phone, and what was wrong.
 * `shot`: how the pictures begin that are taken of the first few things that are wrong, as they are seen.
 */
export async function play(phones, ms, { watch = [], tried = new Map(), say = false, shot = "" } = {}) {
  const all = [...watch, ...phones];
  const bad = new Set();
  const moments = new Set();
  const did = new Map(phones.map((p) => [p, []]));
  let last = "";
  let since = Date.now();
  let still = 0;
  // (and five rounds of it at least: without a graphics card one of a 3D game's can take ten seconds)
  for (let round = 0, end = Date.now() + ms; Date.now() < end || round < 5; round++) {
    await Promise.all(
      phones.map(async (p) => {
        if (!tried.has(p)) tried.set(p, new Map());
        const what = await press(p, tried.get(p));
        if (what) did.get(p).push(what);
      }),
    );
    await phones[0].waitForTimeout(750);
    for (const p of all) {
      const news = (await wrong(p)).filter((x) => !bad.has(x));
      for (const x of news) bad.add(x);
      if (shot && news.length && (p.shots = (p.shots ?? 0) + 1) < 4) await p.screenshot({ path: `${shot}-${p.who}-${p.shots}.png`, timeout: 8000 }).catch(() => {});
    }
    const now = (await Promise.all(phones.map(reads))).join("¦");
    moments.add(now);
    if (now !== last) [last, since] = [now, Date.now()];
    still = Math.max(still, Date.now() - since);
  }
  for (const p of all) for (const x of errorsOf(p)) bad.add(x);
  if (say) for (const [p, what] of did) console.log(`    ${p.who}: ${what.slice(0, 60).join(" ")}`);
  const presses = [...did.values()].reduce((n, d) => n + d.length, 0);
  return { bad: [...bad], says: `${presses} presses, ${moments.size} moments, still for ${Math.round(still / 1000)} s at most | wrong: ${[...bad].join(" ; ") || "nothing"}` };
}

/**
 * Every game there is, from the site's own list, so a new one is played the day it comes: a table's by the names on its
 * tiles, one phone's by their addresses. (Not the ones that are pages of their own: 打碟, 一起跳, 藏在人群里, 抓紧了, 到此一游.)
 */
const { GAMES } = await tsImport("../../src/games/registry.ts", import.meta.url);
const { ONLINE_GAMES } = await tsImport("../../src/shared/protocol.ts", import.meta.url);
const ELSEWHERE = ["dj", "dance", "hide", "hangon", "trip"];
const HERE = GAMES.filter((g) => g.ready && !g.hidden && !ELSEWHERE.includes(g.id));
export const TABLE_GAMES = HERE.filter((g) => ONLINE_GAMES.includes(g.id)).map((g) => g.name[LANG]);
export const SOLO_GAMES = HERE.map((g) => g.slug);
/** SHARD=2/6: the second sixth of them (many machines at once: .github/workflows/autopilot.yml) */
const [PART, PARTS] = (process.env.SHARD ?? "1/1").split("/").map(Number);
export const shard = (games) => games.filter((_, i) => i % PARTS === PART - 1);
/** node script.mjs [seconds] [games, with commas between] */
export const asked = (seconds, games) => ({ ms: Number(process.argv[2] ?? seconds) * 1000, games: shard(process.argv[3]?.split(",") ?? games) });
/** The last line, and how the script ends. */
export function finish(bad) {
  console.log(bad.length ? `\n${bad.length} went wrong` : "\nall good");
  process.exit(bad.length ? 1 : 0);
}
