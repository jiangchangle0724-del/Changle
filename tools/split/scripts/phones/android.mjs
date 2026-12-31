// 两清 with a finger, in Chrome on an Android phone (android.sh). The page is looked at through Chrome's own debugging
// door, and touched only from outside, by the phone: a tap, a drag or a key at a place on the glass, as a person's.
//   node android.mjs OUT
// HERE=1 goes the same way in this machine's own Chrome, phone-shaped and with no keyboard on its screen: to see that
// the way itself is right, before a phone is asked for (CHROME is its path; the site and the server run already).
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const { _android, chromium } = createRequire(join(here, "../../../../site/package.json"))("playwright");
const HERE = !!process.env.HERE;
const out = process.argv[2];
const SITE = process.env.SITE ?? "http://127.0.0.1:4173";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const adb = (...what) => execFileSync("adb", what, { maxBuffer: 1 << 26 });
const shell = (what) => adb("shell", what).toString().trim();
const picture = async (name) => writeFileSync(join(out, `${name.replace(/\s+/g, "-")}.png`), HERE ? await page.screenshot() : adb("exec-out", "screencap", "-p"));
const say = (when, what, found, good, more = "") => console.log(`FINGER | ${when} | ${what} | ${found} | ${good ? "yes" : "NO"} | ${more} |`);

const invitation = execFileSync("node", [join(here, "ledger.mjs"), SITE, "en"]).toString().trim();
let phone, browser;
if (HERE) browser = await (await chromium.launch({ executablePath: process.env.CHROME, args: ["--no-sandbox"] })).newContext({ viewport: { width: 412, height: 783 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: "block" });
else {
  [phone] = await _android.devices();
  // (Chrome's own question about notifications would lie over the page)
  shell("pm grant com.android.chrome android.permission.POST_NOTIFICATIONS");
  shell("am force-stop com.android.chrome");
  browser = await phone.launchBrowser();
}
const page = browser.pages()[0] ?? (await browser.newPage());
const cdp = HERE ? await browser.newCDPSession(page) : null;
const press = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
/** What a person does to the phone: a tap and a drag on the glass, words typed (it takes no Chinese this way), one of its keys, the phone turned. */
const hand = HERE
  ? {
      tap: async (x, y) => (await press("touchStart", x, y), await press("touchEnd")),
      swipe: async (x, y, x2, y2, ms) => {
        await press("touchStart", x, y);
        for (let i = 1; i <= 12; i++) await wait(ms / 12), await press("touchMove", x + ((x2 - x) * i) / 12, y + ((y2 - y) * i) / 12);
        await press("touchEnd");
      },
      type: (words) => page.keyboard.type(words),
      key: (name) => (name === "BACK" ? page.goBack().catch(() => null) : page.keyboard.press("Enter")),
      turn: (side) => page.setViewportSize(side ? { width: 783, height: 360 } : { width: 412, height: 783 }),
    }
  : {
      tap: (x, y) => shell(`input tap ${x} ${y}`),
      swipe: (x, y, x2, y2, ms) => shell(`input swipe ${x} ${y} ${x2} ${y2} ${ms}`),
      type: (words) => shell(`input text '${words.replaceAll(" ", "%s")}'`),
      key: (name) => shell(`input keyevent ${name}`),
      turn: (side) => shell(`cmd window user-rotation lock ${side ? 1 : 0}`),
    };
const { type, key } = hand;
page.on("pageerror", (e) => say("a mistake in the page", String(e.message).slice(0, 200), "–", false));
if (HERE) await browser.addInitScript(() => void (navigator.share = () => Promise.resolve()));
await browser.addInitScript(() => {
  if (location.protocol === "http:") localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}"), lang: "zh" }));
  // where the page begins on the glass: told by the first touch
  addEventListener("pointerdown", (e) => (window.glass = { x: e.screenX - e.clientX + (window.visualViewport?.offsetLeft ?? 0), y: e.screenY - e.clientY + (window.visualViewport?.offsetTop ?? 0) }), true);
});
if (!HERE) console.log(`PHONE ${shell("getprop ro.product.model")}, Android ${shell("getprop ro.build.version.release")}, Chrome ${/versionName=(\S+)/.exec(shell("dumpsys package com.android.chrome | grep versionName"))?.[1]}, keyboard ${shell("settings get secure default_input_method").split("/")[0]}`);

/** Where something is on what can be seen of the page (CSS pixels), and whether a touch there would be its. */
const at = (what) =>
  what.first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    const v = window.visualViewport;
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    const hit = document.elementFromPoint(x, y);
    const seen = r.top >= v.offsetTop - 1 && r.bottom <= v.offsetTop + v.height + 1;
    return { x: x - v.offsetLeft, y: y - v.offsetTop, top: Math.round(r.top - v.offsetTop), bottom: Math.round(r.bottom - v.offsetTop), free: seen && !!hit && (el.contains(hit) || hit.contains(el)), seen: Math.round(v.height), above: Math.round(v.offsetTop), whole: innerHeight, dpr: devicePixelRatio };
  });
let glass = HERE ? { x: 0, y: 0 } : null;
const onGlass = (p) => [(p.x + glass.x) * (HERE ? 1 : p.dpr), (p.y + glass.y) * (HERE ? 1 : p.dpr)].map(Math.round);
/** The first touch lands on words that do nothing, and says where the page begins. */
async function findGlass() {
  const { dpr, width } = await page.evaluate(() => ({ dpr: devicePixelRatio, width: innerWidth }));
  for (let i = 0; i < 10 && !glass; i++) {
    await hand.tap(Math.round((width * dpr) / 2), Math.round(150 * dpr));
    await wait(800);
    glass = await page.evaluate(() => window.glass);
  }
  if (!glass) throw new Error("no touch arrives in the page");
}
async function touch(what) {
  await what.first().waitFor({ timeout: 30_000 });
  // (what is in sight already is left where it is: the script's own scrolling would be taken for the page's)
  if (!(await what.first().evaluate((el) => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }))) await what.first().scrollIntoViewIfNeeded(), await wait(200);
  await hand.tap(...onGlass(await at(what)));
}
/** A slow finger: down, and up again in the same place that much later. */
async function hold(what, ms) {
  const p = onGlass(await at(what));
  await hand.swipe(...p, ...p, ms);
}
async function drag(what, dx, dy, ms = 350) {
  const p = await at(what);
  await hand.swipe(...onGlass(p), ...onGlass({ ...p, x: p.x + dx, y: p.y + dy }), ms);
}
/** Nothing has moved for a while (the emulator draws a few frames a second, and its keyboard takes seconds to come up). */
async function atRest(what) {
  let [was, since] = ["", Date.now()];
  for (const end = Date.now() + 15_000; Date.now() < end && Date.now() - since < 1200; await wait(150)) {
    const { top, seen, above } = (await what.count()) ? await at(what) : {};
    if (`${top} ${seen} ${above}` !== was) [was, since] = [`${top} ${seen} ${above}`, Date.now()];
  }
}
async function look(when, things) {
  await atRest(Object.values(things)[0]);
  for (const [name, what] of Object.entries(things)) {
    if (!(await what.count())) say(when, name, "not there", false);
    else {
      const p = await at(what);
      say(when, name, `${p.top}–${p.bottom}`, p.free, p.seen < p.whole - 80 ? `${p.seen} of ${p.whole} seen${p.above ? `, from ${p.above}` : ""}` : "no keyboard");
    }
  }
  await picture(when);
}
const keyboard = () => page.evaluate(() => innerHeight - window.visualViewport.height > 80);
/** The keyboard, once it is up (a slow emulator's takes seconds; HERE there is none to come). */
const up = async () => {
  for (let i = 0; i < (HERE ? 0 : 30) && !(await keyboard()); i++) await wait(400);
};

const sheet = page.locator("dialog[open]");
const button = (name, exact = true) => page.getByRole("button", { name, exact });
const inSheet = (name, exact = true) => sheet.getByRole("button", { name, exact });
const field = (name) => sheet.getByRole("textbox", { name });
const foot = sheet.locator(".ui-sheet-footer .ui-button-primary");
const rows = page.locator("#split-list .split-row");

// ---------- a friend who was sent the link ----------
async function friend() {
  await page.goto(invitation);
  await page.getByText("你是哪一位").first().waitFor({ timeout: 60_000 });
  await wait(2500);
  await picture("1 the link opened");
  await findGlass();
  await touch(button("Steve", false));
  const record = button("记一笔");
  await record.first().waitFor({ timeout: 30_000 });
  await wait(2500);
  await look("2 in the ledger", { record, settle: page.getByRole("tab", { name: "结清" }), search: button("搜索账目") });

  await touch(button("搜索账目"));
  await wait(2500);
  await up();
  say("3 search", "the keyboard comes with the tap", await keyboard(), await keyboard());
  await look("3 search", { "the field": page.locator(".split-search input") });
  await type("gas");
  await wait(1000);
  say("3 search", "found", await rows.count(), (await rows.count()) === 1);
  await key("ENTER");
  await wait(1500);
  await touch(button("清空"));
  // (cleared, it is ready for something else, its keyboard up again: a slow phone takes its time over that)
  await up();
  await wait(1000);
  say("3 search, cleared", "the dock", (await record.isVisible()) ? "in the way" : "aside", !(await keyboard()) || !(await record.isVisible()));
  // (the keyboard is up again for it: the phone's back puts it away)
  if (await keyboard()) await key("BACK");
  await wait(1500);

  // 一句话: the keyboard comes with the tap, the row it will be stands over the button, and it is recorded from there
  const words = sheet.locator("textarea");
  const behind = () => page.evaluate(() => Math.round(scrollY));
  const was = await behind();
  await touch(page.locator(".split-dock-way").nth(1));
  await words.waitFor();
  await wait(2500);
  await up();
  say("4 a sentence, as it opens", "the keyboard comes with the tap", await keyboard(), await keyboard());
  await look("4 a sentence, as it opens", { "the field": words, "record it": foot });
  // (the empty search field goes as the sheet takes the keyboard: the list keeps its place, a few pixels of the field's less)
  say("4 a sentence, as it opens", "the list behind", `${was} → ${await behind()}`, Math.abs((await behind()) - was) <= 8);
  await type("dinner 186 Mia paid");
  await wait(1500);
  await look("5 a sentence, typed", { "the field": words, "its row": sheet.locator(".split-say-rows"), "record it": foot, "edit it": inSheet("改一改") });
  await key("ENTER");
  await type("taxi 24 me");
  await wait(1500);
  await look("6 another line", { "the field": words, "record both": foot });
  await touch(foot);
  await wait(3500);
  say("7 both recorded", "their rows", await rows.count(), (await rows.count()) === 9);
  const landed = await page.evaluate(() => {
    const at = (el) => el.getBoundingClientRect();
    const [first, second] = document.querySelectorAll("#split-list .split-rows > li");
    return { from: Math.round(at(first).top), to: Math.round(at(second).bottom), toast: Math.round(at(document.querySelector(".ui-toast")).bottom), dock: Math.round(at(document.querySelector(".split-dock-row")).top) };
  });
  say("7 both recorded", "between the toast and the dock", `${landed.from}–${landed.to} in ${landed.toast}–${landed.dock}`, landed.from >= landed.toast && landed.to <= landed.dock);
  say("7 both recorded", "the keyboard", (await keyboard()) ? "still up" : "away", !(await keyboard()));
  await look("7 both recorded", { record, "take it back": button("撤销") });

  // the phone's own back closes what is open, one thing at a time (once the toast is off the bar)
  await button("撤销").first().waitFor({ state: "hidden", timeout: 20_000 });
  await touch(button("更多"));
  await sheet.waitFor();
  await wait(1200);
  await key("BACK");
  await wait(1500);
  say("8 the phone's back", "the sheet", (await sheet.count()) ? "still there" : "gone", !(await sheet.count()) && (await record.isVisible()));
  await touch(record);
  await page.locator(".split-keys").waitFor();
  await wait(1500);
  await key("BACK");
  await wait(1500);
  say("8 the phone's back", "记一笔", (await page.locator(".split-keys").count()) ? "still there" : "gone", !(await page.locator(".split-keys").count()) && (await record.isVisible()));

  // settling up: the amount pushed across to whoever is owed
  await touch(page.getByRole("tab", { name: "结清" }));
  await page.locator("[data-push]").first().waitFor();
  await wait(2000);
  await picture("9 settling up");
  await touch(page.getByRole("button", { name: /点开看怎么付/ }));
  await sheet.waitFor();
  await wait(1500);
  await look("10 a transfer", { "mark it paid": inSheet("转好了") });
  await drag(sheet.locator("h2"), 0, 420);
  await wait(1800);
  say("11 the transfer pulled down", "gone", !(await sheet.count()), !(await sheet.count()));

  // 改金额: $5 less for something else between the two, on the page's own keys; why, on the phone's keyboard, which takes their place and gives it back
  const due = page.locator("#split-settle .split-due .split-row").first();
  const line = async () => (await due.innerText()).replace(/\s+/g, " ").trim();
  const figure = async () => (await sheet.locator(".split-figure").innerText()).replace(/\s+/g, "");
  const its = (k) => sheet.locator(".split-key", { hasText: k });
  const asWas = await line();
  await touch(due);
  await sheet.waitFor();
  await wait(1500);
  await touch(inSheet("改金额"));
  await sheet.locator(".split-adjust").waitFor();
  await look("11 its amount, to change", { "the first key": its("1"), "the last": its("0"), why: field("为什么"), "not after all": inSheet("不改了") });
  await touch(its("5"));
  await wait(800);
  say("11 five less", "it says", await figure(), (await figure()) === "\u2212$5");
  await touch(field("为什么"));
  await up();
  await type("last cab");
  await wait(1200);
  await look("11 why", { "the field": field("为什么") });
  say("11 why", "the page's own keys", (await its("1").count()) ? "still there" : "aside", HERE || !(await its("1").count()));
  await key("ENTER");
  await wait(2000);
  await look("11 its own done key", { "the last key": its("0"), save: foot });
  await touch(foot);
  await wait(2500);
  say("11 saved", "the transfer", await line(), (await line()).includes("减了 $5.00") && !(await sheet.count()));
  await picture("11 saved");
  await touch(button("撤销"));
  await wait(2000);
  say("11 taken back", "the transfer", await line(), (await line()) === asWas);
  await drag(page.locator("[data-push]"), 190, 0, 600);
  await page.getByText("已转", { exact: true }).first().waitFor({ timeout: 10_000 }).catch(() => {});
  const paid = await page.getByText("已转", { exact: true }).count();
  say("12 pushed across", "it counts as paid", paid, paid > 0);
  await wait(1500);
  await picture("12 pushed across");

  // marked by mistake: its row in 账目 opens it, and takes it back
  await touch(page.getByRole("tab", { name: "账目" }));
  const payment = page.locator("#split-list button.split-row", { hasText: "转给" });
  await payment.waitFor();
  await wait(1500);
  await touch(payment);
  await sheet.waitFor();
  await wait(1500);
  await look("13 a payment opened", { "take it back": inSheet("撤销已转") });
  await touch(inSheet("撤销已转"));
  await wait(1500);
  const undone = (await page.getByText("撤销了，这笔又算没转").count()) > 0 && !(await payment.count());
  say("14 taken back", "still to pay", undone, undone);
  await picture("14 taken back");

  // a week away: everything the page kept is gone, and they come back by the link in the chat
  await page.goto(invitation.replace("#", "?wiped#"));
  await page.locator(".split-standing, .split-who").first().waitFor({ timeout: 60_000 });
  await wait(2500);
  const asked = await page.locator(".split-who").count();
  say("15 a week later, by the link", "who they are", asked ? "asked again" : "still known", !asked);
  await picture("15 a week later, by the link");
}

// ---------- the one who starts it ----------
async function start() {
  await browser.clearCookies();
  await page.goto(`${SITE}/split?wiped`);
  await page.goto(`${SITE}/split`);
  const begin = button("开一个账本");
  await begin.first().waitFor({ timeout: 60_000 });
  await wait(2500);
  if (!glass) await findGlass();
  await look("20 the first page", { "start a ledger": begin, "the example": button("先看看示例"), "sign in": button("登录找回账本") });
  await touch(begin);
  await sheet.waitFor();
  await wait(1500);
  await look("21 the sheet to start one", { "its name": field("账本叫什么"), begin: foot });
  await touch(field("账本叫什么"));
  await wait(2500);
  await type("Cabin");
  await wait(800);
  await look("22 its name, typed", { "its name": field("账本叫什么"), begin: foot });
  await key("ENTER");
  await wait(1200);
  await type("Steve");
  await wait(800);
  say("23 the next key", "goes on to your name", await field("你的名字").inputValue(), (await field("你的名字").inputValue()) === "Steve");
  await look("23 your name, typed", { "your name": field("你的名字"), begin: foot });
  await key("ENTER");
  await wait(1200);
  await type("Mia, Dave");
  await wait(800);
  await look("24 who else, typed", { "who else": field("有谁"), "add them": inSheet("加上"), begin: foot });
  await key("ENTER");
  await wait(1200);
  say("24 who else, added", "both in", await inSheet(/^移除 /, false).count(), (await inSheet(/^移除 /, false).count()) === 2);
  await touch(foot);
  await inSheet("发给朋友").waitFor({ timeout: 30_000 });
  await wait(3000);
  await look("25 the invitation", { "copy the link": inSheet("复制链接"), "as a picture": inSheet("存成图"), "send it": inSheet("发给朋友") });
  await touch(inSheet("复制链接"));
  await wait(600);
  say("26 the link copied", "it says so", await inSheet("复制好了").count(), (await inSheet("复制好了").count()) === 1);
  if (!HERE) {
    await touch(inSheet("发给朋友"));
    // (the share sheet takes its time to come up on a slow machine, and the phone's back does nothing to it until it is)
    // (read here, not by a grep on the phone: one that stops at its first line, or finds none for a moment, is an error to adb)
    const front = () => /topResumedActivity[^\n]*?(\S+)\/\S+/i.exec(shell("dumpsys activity activities"))?.[1] ?? "nothing";
    for (let i = 0; i < 20 && front().includes("chrome"); i++) await wait(1000);
    await wait(4000);
    await picture("27 handed to the phone's share sheet");
    say("27 handed to the phone's share sheet", "in front", front(), !front().includes("chrome"));
    // (and it goes slowly too, and can hang in sight with Chrome already said to be in front: back, as a person would, and then it is closed)
    await key("BACK");
    await wait(2500);
    shell("am force-stop com.android.intentresolver");
    for (let i = 0, still = 0; i < 12 && still < 2; i++) (still = front().includes("chrome") ? still + 1 : 0), await wait(1500);
    say("27 handed to the phone's share sheet", "back to the page", front(), front().includes("chrome"));
  }
  // (well past half of it: it is as tall as the screen, and a slow phone hears of the last of a drag so late that it seems to have stopped)
  await drag(sheet.locator("h2"), 0, 520);
  await wait(1800);
  say("28 the sheet pulled down", "gone", !(await sheet.count()), !(await sheet.count()));

  const keys = page.locator(".split-keys");
  await touch(button("记一笔"));
  await keys.waitFor();
  await wait(1500);
  for (const k of ["1", "2", "8", "小数点", "5"]) await touch(keys.getByRole("button", { name: k, exact: true }));
  await wait(600);
  const shown = async () => (await page.locator(".split-add-amount output").allTextContents()).join();
  say("29 an amount on the keypad", "it says", await shown(), (await shown()) === "$128.5");
  await look("29 an amount on the keypad", { save: button("记好了"), "a key at the foot": keys.getByRole("button", { name: "0", exact: true }), "the photo": button("加小票照片") });
  await touch(page.getByRole("button", { name: /^详情/ }));
  await sheet.waitFor();
  await wait(1500);
  await touch(field("备注"));
  await wait(2500);
  await type("hotpot");
  await wait(800);
  await look("30 a note, typed", { "the note": field("备注"), done: foot });
  await key("ENTER");
  await wait(1500);
  say("31 its own done key", "the keyboard", (await keyboard()) ? "still up" : "away", !(await keyboard()));
  await look("31 the keys put away", { "the note": field("备注"), done: foot });
  await touch(foot);
  await wait(1500);
  await touch(button("记好了"));
  await wait(2500);
  say("32 saved", "its row", (await rows.first().innerText()).replace(/\s+/g, " "), (await rows.first().innerText()).includes("$128.50"));
  await drag(rows, -170, 0);
  await wait(1500);
  // (the phone's keyboard may have made it Hotpot)
  await look("33 its row slid aside", { delete: page.locator('[aria-label^="删除「hotpot" i]'), again: page.locator('[aria-label^="再记一笔「hotpot" i]') });
  await touch(page.locator('[aria-label^="删除「hotpot" i]'));
  await wait(1500);
  say("34 deleted", "its row", await rows.count(), !(await rows.count()));
  await touch(button("撤销"));
  await wait(1500);
  say("34 taken back", "its row", await rows.count(), (await rows.count()) === 1);
  await drag(button("换小世界"), -120, 0, 300);
  await wait(300);
  await picture("35 the world turned");
  await hand.turn(true);
  await wait(3500);
  await look("36 the phone on its side", { record: button("记一笔") });
  await hand.turn(false);
  await wait(3500);
  await look("37 upright again", { record: button("记一笔") });
  // everything the page keeps gone, as after a week away: the ledger is still this phone's
  await page.goto(`${SITE}/split?wiped`);
  const mine = page.getByText("Cabin").first();
  const back = await mine.waitFor({ timeout: 20_000 }).then(() => true, () => false);
  say("38 what it kept wiped", "the ledger", back ? "back" : "lost", back);
  await picture("38 what it kept wiped");
  if (!back) return;
  // a slow finger, well past a long press: lifted where it came down, it is a tap (src/split/held.ts)
  await wait(1500);
  await hold(page.locator("a.split-ledger"), 1500);
  const opened = await rows.first().waitFor({ timeout: 8000 }).then(() => true, () => false);
  await picture("39 its card held, then let go");
  say("39 its card held, then let go", "the ledger", opened ? "open" : "not open", opened);
  if (!opened) await key("BACK"), await wait(800), await page.goto(page.url()), await touch(page.locator("a.split-ledger"));
  await rows.first().waitFor({ timeout: 20_000 });
  await wait(1500);
  await hold(rows, 1500);
  // (its language went with everything else: it is the phone's again)
  const kept = await button(/^(删掉这一笔|Delete this expense)$/).first().waitFor({ timeout: 8000 }).then(() => true, () => false);
  await picture("40 its row held, then let go");
  say("40 its row held, then let go", "the expense", kept ? "open" : "not open", kept);
}

// ---------- a finger that stays down, where there is nothing of 两清's (serve.mjs, HOLD): what the phone makes of it ----------
async function held() {
  await page.goto(`${SITE}/plain-hold`);
  const heard = page.locator("#p");
  await heard.waitFor();
  await wait(1000);
  if (!glass) await findGlass();
  for (const [name, what] of [["a link", page.locator("a").first()], ["a link that stays put", page.locator("a").nth(1)], ["a button", page.locator("button")]])
    for (const ms of [100, 600, 1200, 2500]) {
      await hold(what, ms);
      await wait(900);
      // (what it is, not whether it is right)
      say(`50 ${name}, held ${ms / 1000} s`, "it", await heard.textContent(), true);
      // (its own menu, should one have come up)
      if (name === "a link" && ms > 500) await picture(`50 ${name} held ${ms}`), await key("BACK"), await wait(900);
      if (!page.url().includes("plain-hold")) await page.goto(`${SITE}/plain-hold`), await wait(900);
    }
}

for (const part of [friend, start, held])
  try {
    await part();
  } catch (e) {
    console.log(`STOPPED ${part.name}: ${String(e?.message ?? e).split("\n")[0]}`);
    await picture(`stopped ${part.name}`);
  }
await browser.close().catch(() => undefined);
await phone?.close().catch(() => undefined);
process.exit(0);
