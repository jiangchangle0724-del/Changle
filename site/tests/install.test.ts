/*
 * The site on a phone's home screen: what each browser is told to do (src/lib/install.ts), and what the phone is
 * given to put there (public/manifest*.webmanifest, index.html). Run with `npx tsx tests/install.test.ts`.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { stepsFor, wayFor, type Way } from "../src/lib/install";
import { hideFor } from "../src/lib/toolbar";

const site = fileURLToPath(new URL("..", import.meta.url));

/* ---------- which way ---------- */
const iphone = (tail: string) => `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${tail}`;
const android = (tail: string, wv = "") => `Mozilla/5.0 (Linux; Android 16; Pixel 10${wv}) AppleWebKit/537.36 (KHTML, like Gecko) ${tail}`;
const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15";
const cases: [name: string, ua: string, offer: boolean, touch: boolean, want: Way | null][] = [
  ["Safari, iOS 27", iphone("Version/27.1 Mobile/15E148 Safari/604.1"), false, true, "safari27"],
  ["Safari, iOS 26", iphone("Version/26.4 Mobile/15E148 Safari/604.1"), false, true, "safari26"],
  ["Safari, iOS 18", iphone("Version/18.5 Mobile/15E148 Safari/604.1"), false, true, "safari"],
  ["an iPad, which says it is a Mac", mac, false, true, "safari27"],
  ["Safari on a Mac", mac, false, false, null],
  ["Chrome on an iPhone", iphone("CriOS/143.0.0.0 Mobile/15E148 Safari/604.1"), false, true, "chrome-ios"],
  ["WeChat on an iPhone", iphone("Mobile/15E148 MicroMessenger/8.0.60 NetType/WIFI Language/zh_CN"), false, true, "wechat"],
  ["WeChat on an Android, whatever it offers", android("Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36 MicroMessenger/8.0.60", "; wv"), true, true, "wechat"],
  ["小红书 on an iPhone", iphone("Mobile/15E148 XHSExplorer"), false, true, "app"],
  ["Instagram on an Android", android("Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36 Instagram 400.0", "; wv"), false, true, "app"],
  ["Chrome on an Android, with its offer", android("Chrome/143.0.0.0 Mobile Safari/537.36"), true, true, "ask"],
  ["Chrome on an Android, before it", android("Chrome/143.0.0.0 Mobile Safari/537.36"), false, true, "menu"],
  ["Chrome on a computer, with its offer", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36", true, false, "ask"],
  ["Firefox on a computer", "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:145.0) Gecko/20100101 Firefox/145.0", false, false, null],
];
for (const [name, ua, offer, touch, want] of cases) assert.equal(wayFor(ua, offer, touch), want, name);
for (const way of ["safari27", "safari26", "safari", "chrome-ios", "wechat", "app", "menu"] as const)
  for (const phone of [true, false]) {
    const steps = stepsFor(way, phone);
    assert(steps.length >= 2 && steps.length <= 3, way);
    for (const s of steps) {
      assert(s.zh && s.en, `${way}: both languages`);
      const drawn = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
      assert.deepEqual(drawn(s.zh), drawn(s.en), `${way}: the same buttons drawn in both languages`);
      for (const g of drawn(s.zh)) assert(["share", "plus", "page", "dots", "more"].includes(g), `${way}: {${g}} has a picture (InstallSteps.tsx, GLYPHS)`);
    }
  }
console.log(`ok   ${cases.length} browsers, each sent the right way`);

/* ---------- the toolbar out of the way (src/lib/toolbar.ts) ---------- */
const bars: [name: string, ua: string, full: boolean, want: string | null][] = [
  ["Safari, iOS 27", iphone("Version/27.1 Mobile/15E148 Safari/604.1"), false, "menu safari27"],
  ["Safari, iOS 26", iphone("Version/26.4 Mobile/15E148 Safari/604.1"), false, "menu safari26"],
  ["Safari, iOS 18", iphone("Version/18.5 Mobile/15E148 Safari/604.1"), false, "menu safari18"],
  ["Safari, iOS 16: an iPhone X can have no newer one", iphone("Version/16.7 Mobile/15E148 Safari/604.1"), false, "menu safari17"],
  ["Chrome on an iPhone can't", iphone("CriOS/143.0.0.0 Mobile/15E148 Safari/604.1"), false, "out null"],
  ["nor 小红书's own browser", iphone("Mobile/15E148 XHSExplorer"), false, "out null"],
  ["WeChat on an iPhone", iphone("Mobile/15E148 MicroMessenger/8.0.60 NetType/WIFI Language/zh_CN"), false, "out wechat"],
  ["WeChat on an Android, whatever it says it can do", android("Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36 MicroMessenger/8.0.60", "; wv"), true, "out wechat-android"],
  ["Chrome on an Android: the whole screen at a tap", android("Chrome/143.0.0.0 Mobile Safari/537.36"), true, "full android"],
  ["another app's browser on an Android, which can't", android("Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36 Instagram 400.0", "; wv"), false, null],
];
for (const [name, ua, full, want] of bars) {
  const hide = hideFor(ua, full);
  assert.equal(hide && `${hide.how} ${hide.kind}`, want, name);
  for (const s of hide?.steps ?? []) {
    assert(s.zh && s.en, `${name}: both languages`);
    const drawn = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
    assert.deepEqual(drawn(s.zh), drawn(s.en), `${name}: the same buttons drawn in both languages`);
    for (const g of drawn(s.zh)) assert(["page", "box", "dots"].includes(g), `${name}: {${g}} has a picture (InstallSteps.tsx, GLYPHS)`);
  }
}
// (the button that opens the page menu is drawn as this Safari draws it: three lines in 27, a box over two before that, aA before 18)
const opens = (version: string) => hideFor(iphone(`Version/${version} Mobile/15E148 Safari/604.1`), false)?.steps[0].zh;
assert.deepEqual(["27.1", "26.4", "18.5", "17.6"].map(opens), ["点地址栏左边的 {page}", "点地址栏左边的 {box}", "点地址栏左边的 {box}", "点地址栏左边的「aA」"]);
console.log(`ok   ${bars.length} browsers told what to do about their bars`);

/* ---------- what the phone gets ---------- */
/** the size of a PNG or a JPEG, from its first bytes */
function size(file: string): string {
  const b = readFileSync(file);
  if (b.readUInt32BE(0) === 0x89504e47) return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`;
  for (let i = 2; i < b.length; i += 2 + b.readUInt16BE(i + 2)) if (b[i] === 0xff && b[i + 1] >= 0xc0 && b[i + 1] <= 0xc2) return `${b.readUInt16BE(i + 7)}x${b.readUInt16BE(i + 5)}`;
  throw new Error(`${file}: neither a PNG nor a JPEG`);
}
type Picture = { src: string; sizes: string; type: string; purpose?: string };
type Manifest = { id: string; start_url: string; scope: string; name: string; short_name: string; lang: string; icons: Picture[]; screenshots: Picture[]; shortcuts: { name: string; url: string; icons: Picture[] }[] };
const [zh, en] = ["", "-en"].map((x) => JSON.parse(readFileSync(join(site, `public/manifest${x}.webmanifest`), "utf8")) as Manifest);
for (const m of [zh, en]) {
  for (const p of [...m.icons, ...m.screenshots, ...m.shortcuts.flatMap((s) => s.icons)]) {
    const file = join(site, "public", p.src);
    assert(existsSync(file), `${m.lang}: ${p.src} is there`);
    assert.equal(size(file), p.sizes, `${m.lang}: ${p.src} is as large as it says`);
    assert.equal(p.type, p.src.endsWith(".png") ? "image/png" : "image/jpeg", p.src);
  }
  assert(m.icons.some((p) => p.purpose === "maskable") && m.icons.some((p) => p.purpose === "any" && p.sizes === "192x192"), `${m.lang}: Android has what it asks for`);
  assert([...m.short_name].length <= 12, `${m.lang}: ${m.short_name} fits under an icon`);
}
// (one app in two languages: with another id a phone that changes its language would have it twice)
for (const k of ["id", "start_url", "scope"] as const) assert.equal(zh[k], en[k], k);
assert.deepEqual(zh.icons, en.icons);
assert.deepEqual(zh.shortcuts.map((s) => s.url), en.shortcuts.map((s) => s.url));
const head = readFileSync(join(site, "index.html"), "utf8");
for (const m of head.matchAll(/<link rel="(icon|apple-touch-icon|manifest)" href="([^"?]+)/g)) assert(existsSync(join(site, "public", m[2])), `index.html: ${m[2]} is there`);
const touch = /apple-touch-icon" href="([^"?]+)/.exec(head)![1];
assert.equal(size(join(site, "public", touch)), "180x180");
assert.equal(size(join(site, "public/apple-touch-icon.png")), "180x180", "the address phones try by themselves");
console.log("ok   two manifests, their icons and pictures, and what an iPhone reads");
