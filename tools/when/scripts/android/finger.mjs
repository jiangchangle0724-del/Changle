// 约时间 with a finger in Chrome on an Android phone (run.sh). The page is looked at through Chrome's own debugging
// door, and touched only from outside, by the phone: a tap or a drag at a place on the glass, as a finger's.
//   node finger.mjs OUT
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { _android } from "playwright";

const out = process.argv[2];
const SITE = "http://127.0.0.1:8787/when";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const adb = (...what) => execFileSync("adb", what, { maxBuffer: 1 << 26 });
const shell = (what) => adb("shell", what).toString().trim();
const picture = (name) => writeFileSync(join(out, `${name.replace(/\s+/g, "-")}.png`), adb("exec-out", "screencap", "-p"));
const say = (when, what, found, good, more = "") => console.log(`FINGER | ${when} | ${what} | ${found} | ${good ? "yes" : "NO"} | ${more} |`);

// a gathering somebody else made, with one answer in it
const key = "h".repeat(43);
const day = (n) => new Date(Date.now() - 7 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
const api = async (path, data) => (await fetch(`${SITE}/api${path}`, { method: "POST", headers: { "content-type": "application/json", "x-when-key": key }, body: JSON.stringify(data) })).json();
const { code } = await api("/events", { title: "周五火锅", days: [3, 4, 5, 6, 7, 8, 9].map(day), grain: "periods" });
await api(`/e/${code}/me`, { name: "小李", answers: { [`${day(4)}:eve`]: 2 } });

const [phone] = await _android.devices();
// (Chrome's own question about notifications would lie over the page)
shell("pm grant com.android.chrome android.permission.POST_NOTIFICATIONS");
shell("am force-stop com.android.chrome");
const browser = await phone.launchBrowser();
const page = browser.pages()[0] ?? (await browser.newPage());
page.on("pageerror", (e) => say("a mistake in the page", e.message, "–", false));
await browser.addInitScript(() => {
  localStorage.setItem("when.lang", "zh");
  // what reaches the page, for when something doesn't do what it should
  window.heard = [];
  const called = (el) => (el instanceof Element ? `${el.tagName.toLowerCase()}${el.classList[0] ? `.${el.classList[0]}` : ""}` : "page");
  for (const what of ["pointerdown", "pointerup", "pointercancel", "click", "focusin", "focusout", "keydown", "input"]) addEventListener(what, (e) => window.heard.push(`${Math.round(performance.now())} ${what} ${called(e.target)}`), true);
  window.visualViewport?.addEventListener("resize", () => window.heard.push(`${Math.round(performance.now())} seen ${Math.round(window.visualViewport.height)}`));
  // where the page begins on the glass: told by the first touch
  addEventListener("pointerdown", (e) => (window.glass = { x: e.screenX - e.clientX + (window.visualViewport?.offsetLeft ?? 0), y: e.screenY - e.clientY + (window.visualViewport?.offsetTop ?? 0) }), true);
});
console.log(`PHONE ${shell("getprop ro.product.model")}, Android ${shell("getprop ro.build.version.release")}, ${/versionName=(\S+)/.exec(shell("dumpsys package com.android.chrome | grep versionName"))?.[0]}, keyboard ${shell("settings get secure default_input_method")}`);

/** Where something is on what can be seen of the page (CSS pixels), and whether a touch there would be its. */
const at = (what) =>
  what.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const v = window.visualViewport;
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    const hit = document.elementFromPoint(x, y);
    const seen = r.top >= v.offsetTop - 1 && r.bottom <= v.offsetTop + v.height + 1;
    return { x: x - v.offsetLeft, y: y - v.offsetTop, top: Math.round(r.top - v.offsetTop), bottom: Math.round(r.bottom - v.offsetTop), free: seen && !!hit && (el.contains(hit) || hit.contains(el)), seen: Math.round(v.height), above: Math.round(v.offsetTop), whole: innerHeight, dpr: devicePixelRatio };
  });
let glass = null;
const onGlass = (p) => [(p.x + glass.x) * p.dpr, (p.y + glass.y) * p.dpr].map(Math.round);
/** The first touch lands on words that do nothing, and says where the page begins. */
async function findGlass() {
  const { dpr, width } = await page.evaluate(() => ({ dpr: devicePixelRatio, width: innerWidth }));
  for (let i = 0; i < 10 && !glass; i++) {
    shell(`input tap ${Math.round((width * dpr) / 2)} ${Math.round(195 * dpr)}`);
    await wait(800);
    glass = await page.evaluate(() => window.glass);
  }
  if (!glass) throw new Error("no touch arrives in the page");
}
async function touch(what) {
  await what.waitFor();
  const [x, y] = onGlass(await at(what));
  shell(`input tap ${x} ${y}`);
}
async function drag(what, dx, dy, ms = 350) {
  const p = await at(what);
  const [[x, y], [x2, y2]] = [onGlass(p), onGlass({ ...p, x: p.x + dx, y: p.y + dy })];
  shell(`input swipe ${x} ${y} ${x2} ${y2} ${ms}`);
}
/** Nothing has moved for a while (the emulator draws a few frames a second, and its keyboard takes seconds to come up). */
async function atRest(what) {
  let [was, since] = ["", Date.now()];
  for (const end = Date.now() + 15000; Date.now() < end && Date.now() - since < 1200; await wait(150)) {
    const { x, top, seen, above } = (await what.count()) ? await at(what) : {};
    // (on its way, but not a frame drawn of it yet, isn't at rest)
    const moving = await page.evaluate(() => document.getAnimations().some((a) => a.playState === "running" && Number.isFinite(a.effect?.getComputedTiming().endTime)));
    const is = `${x} ${top} ${seen} ${above}${moving ? ` ${Date.now()}` : ""}`;
    if (is !== was) [was, since] = [is, Date.now()];
  }
}
/** The keyboard comes by itself where a sheet opens with a field to type in. */
async function keysUp(when) {
  const up = await page.waitForFunction(() => window.visualViewport.height < innerHeight - 80, null, { timeout: 15000 }).then(() => true, () => false);
  say(when, "the keyboard comes by itself", up, up);
}
/** What reached the page since the last time this was asked. */
const heard = () => page.evaluate(() => `${Math.round(performance.now())}: ${window.heard.splice(0).join(", ")}`).catch(() => "");
async function look(when, things) {
  await atRest(Object.values(things)[0]);
  console.log(`  ${when}: ${await heard()}`);
  for (const [name, what] of Object.entries(things)) {
    if (!(await what.count())) say(when, name, "not there", false);
    else {
      const p = await at(what);
      say(when, name, `${p.top}–${p.bottom}`, p.free, p.seen < p.whole - 80 ? `${p.seen} of ${p.whole} seen${p.above ? `, from ${p.above}` : ""}` : "no keyboard");
    }
  }
  picture(when);
}
const sheet = page.locator(".scrim:not(.scrim-leaving) .sheet");
const field = sheet.locator("input, textarea").first();
const go = sheet.locator(".btn").last();
const marked = () => page.locator('.grid .cell[data-mine="yes"]').count();

async function friend() {
  await page.goto(`${SITE}/${code}`);
  await page.locator(".grid .cell").first().waitFor();
  await wait(2500);
  picture("1 the link opened");
  await findGlass();
  await touch(page.getByRole("button", { name: "说一句" }));
  await field.waitFor();
  await keysUp("2 a sentence, as it opens");
  await look("2 a sentence, as it opens", { field, button: go });
  await touch(field);
  await wait(2000);
  await look("3 a sentence, the field tapped", { field, button: go });
  // (the phone's `input text` has no Chinese in it)
  await touch(sheet.locator(".chip").first());
  await wait(1200);
  await look("4 a phrase tapped", { field, "what it says back": sheet.locator(".say-heard .hint"), button: go });
  await touch(go);
  await wait(1500);
  say("5 filled in", "times marked", await marked(), (await marked()) > 0);
  await touch(page.locator(".foot .btn").last());
  await field.waitFor();
  await keysUp("6 who are you, as it opens");
  await look("6 who are you, as it opens", { field, button: go });
  await touch(field);
  await wait(1500);
  shell("input text Bei");
  await wait(800);
  await look("7 who are you, typed", { field, button: go });
  shell("cmd window user-rotation lock 1");
  await wait(3500);
  await look("8 the phone on its side", { field, button: go });
  shell("cmd window user-rotation lock 0");
  await wait(3500);
  await look("9 upright again", { field, button: go });
  await touch(go);
  await wait(3500);
  say("10 at the table", "the sheet has gone", await sheet.count(), !(await sheet.count()) && (await page.locator(".everyone").isVisible()));
  picture("10 at the table");
}

async function host() {
  await page.goto(`${SITE}/`);
  await page.locator(".wheel").waitFor();
  await wait(2500);
  const name = page.locator(".home-name input").or(page.locator('input[name="title"]')).first();
  const send = page.locator(".home-go .btn");
  const first = await name.inputValue();
  const front = page.locator('.wheel-dish[aria-pressed="true"]');
  // (it comes in turning)
  await atRest(front);
  await drag(front, -110, 0);
  await wait(500);
  await atRest(front);
  const second = await name.inputValue();
  say("11 the turntable dragged", "what's in front", `${first} → ${second}`, first !== second);
  console.log(`  11: ${await heard()}`);
  await touch(name);
  await wait(2500);
  await look("12 its name, tapped", { field: name });
  say("12 its name, tapped", "being typed in", await name.evaluate((el) => document.activeElement === el), await name.evaluate((el) => document.activeElement === el));
  shell("input text X");
  await wait(500);
  shell("input keyevent ENTER");
  await wait(2000);
  await look("13 the keys put away", { field: name, button: send });
  await touch(send);
  await page.waitForURL(/\/when\/[a-z0-9]{8}/);
  await sheet.waitFor();
  await wait(2000);
  await look("14 the sheet to send it with", { button: go });
  await drag(sheet.locator("h2"), 0, 330);
  await wait(1500);
  say("15 the sheet dragged down", "gone", !(await sheet.count()), !(await sheet.count()));
  const evenings = page.locator('.grid .cell[data-slot$=":eve"]');
  const [a, b] = [await at(evenings.first()), await at(evenings.last())];
  await drag(evenings.first(), b.x - a.x, 0, 600);
  await wait(800);
  say("16 a thumb across the evenings", "marked", `${await marked()} of ${await evenings.count()}`, (await marked()) === (await evenings.count()));
  picture("16 a thumb across the evenings");
  const before = await marked();
  await drag(evenings.first(), 0, -250);
  await wait(1200);
  say("17 a swipe up the page", "marked by it", (await marked()) - before, (await marked()) === before);
  picture("17 a swipe up the page");
}

/** On from there: a seat, the time set, and where it is, pasted from what a map's 分享 leaves on the clipboard. */
async function place() {
  await touch(page.locator(".foot .btn").last());
  // (this phone has said its name at the friend's table: it isn't asked again; and a friend answers too, as nobody sets a time alone)
  await page.locator(".everyone").waitFor();
  const mine = /\/when\/([a-z0-9]{8})/.exec(page.url())[1];
  const { state } = await (await fetch(`${SITE}/api/e/${mine}`)).json();
  await api(`/e/${mine}/me`, { name: "小李", answers: Object.fromEntries(state.days.map((d) => [`${d}:eve`, 2])) });
  const set = page.getByRole("button", { name: /^就定/ }).first();
  await set.waitFor();
  await wait(4000);
  await set.scrollIntoViewIfNeeded();
  await touch(set);
  const add = page.getByRole("button", { name: "加上地点" });
  await add.waitFor();
  await wait(8000);
  await look("18 the ticket", { "the place for a place": add, "加到日历": page.getByRole("link", { name: "加到日历" }), "发到群里": page.getByRole("button", { name: "发到群里" }) });
  await touch(add);
  await field.waitFor();
  await keysUp("19 where it is, as it opens");
  await look("19 where it is, as it opens", { field });
  await touch(field);
  await wait(1500);
  await page.evaluate(() => navigator.clipboard.writeText("Science World\nhttps://maps.app.goo.gl/AbCdEfGh12345678")).catch((e) => console.log(`  the clipboard: ${e.message}`));
  /** What came in from the map: the name by itself, and its link kept. */
  const came = async (when) => {
    await wait(2000);
    const name = await field.inputValue();
    say(when, "the name by itself", name || "nothing", name === "Science World");
    say(when, "its link is kept", "", await sheet.locator(".spot-linked").isVisible());
    return name;
  };
  shell("input keyevent KEYCODE_PASTE");
  await came("20 pasted with the keyboard's own key");
  await field.fill("");
  await touch(sheet.locator(".spot-linked button"));
  const button = sheet.locator(".spot-paste");
  await look("21 the field empty again", { field, "粘贴": button });
  await touch(button);
  // (Chrome asks, the first time a page wants what was copied)
  const asks = await phoneSays(/^(Allow|允许)/);
  say("22 粘贴, tapped", "the phone asks first", !!asks, true);
  picture("22 the phone asks first");
  if (asks) shell(`input tap ${asks.join(" ")}`);
  if (!(await came("22 粘贴, tapped"))) shell("input text Science%sWorld");
  await wait(800);
  await look("22 粘贴, tapped", { field, button: go });
  await touch(go);
  await wait(3500);
  await look("23 on the ticket", { "the place": page.locator(".ticket a.spot, .ticket-card a.spot").first() });
  say("23 on the ticket", "the sheet has gone", await sheet.count(), !(await sheet.count()));
}
/** Where one of the phone's own buttons is, outside the page; null when there's none within a few seconds. */
async function phoneSays(words) {
  for (const end = Date.now() + 8000; Date.now() < end; await wait(700)) {
    const seen = shell("uiautomator dump /sdcard/seen.xml > /dev/null 2>&1; cat /sdcard/seen.xml 2>/dev/null || true");
    for (const [, text, x1, y1, x2, y2] of seen.matchAll(/<node [^>]*?text="([^"]*)"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/g))
      if (words.test(text)) return [Math.round((+x1 + +x2) / 2), Math.round((+y1 + +y2) / 2)];
  }
  return null;
}

/** 视频聊天 from the turntable: where everybody is, a city typed on the phone's own keyboard, and off it goes. */
async function call() {
  await page.goto(`${SITE}/`);
  const dish = page.locator(".wheel").getByRole("button", { name: "视频聊天", exact: true });
  await dish.waitFor();
  await wait(2500);
  await atRest(dish);
  await touch(dish);
  await sheet.waitFor();
  const chips = sheet.locator(".city-list:not([data-away]) .chip");
  await look("30 the phone tapped", { "the field to find one": field, "the first city": chips.nth(1), button: go });
  await touch(sheet.getByRole("button", { name: "中国", exact: true }));
  await wait(1200);
  const says = sheet.locator(".city-day .hint");
  say("31 China tapped", "when everyone is awake", await says.innerText(), /大家都醒着/.test(await says.innerText()));
  await touch(field);
  await keysUp("32 looking for a city");
  shell("input text harbin");
  await wait(1200);
  await look("32 looking for a city", { field, "what's found": chips.first() });
  await touch(chips.first());
  await wait(2500);
  await look("33 found and tapped", { "the city, first now": chips.nth(1), "what it says": says, button: go });
  // (its own city comes before these: the emulator's clock is nobody's in particular)
  say("33 found and tapped", "the cities", await sheet.locator("h2 small").innerText(), (await sheet.locator("h2 small").innerText()).endsWith("、中国、哈尔滨"));
  await touch(go);
  await wait(1500);
  const line = page.locator(".home-places");
  await look("34 back on the page", { "where everybody is": line, button: page.locator(".home-go .btn") });
  await touch(page.locator(".home-go .btn"));
  await page.waitForURL(/\/when\/[a-z0-9]{8}/);
  await sheet.waitFor();
  const { state } = await (await fetch(`${SITE}/api/e/${/\/when\/([a-z0-9]{8})/.exec(page.url())[1]}`)).json();
  say("35 sent", "between", state.places?.join(", "), !!state.places?.join().endsWith(",china,harbin"));
}

for (const part of [friend, host, place, call])
  try {
    await part();
  } catch (e) {
    console.log(`STOPPED ${part.name}: ${String(e?.message ?? e).split("\n")[0]}`);
    picture(`stopped ${part.name}`);
  }
await browser.close().catch(() => undefined);
await phone.close().catch(() => undefined);
process.exit(0);
