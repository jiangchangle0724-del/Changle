// Styles a screen asks for and never loads: node scripts/autopilot/bare.mjs [seconds=30] [额头便利贴]
// Each part of the site brings its own stylesheet. One that uses a class whose rules came with another part looks right
// only after that part was open: 额头便利贴's list on the big screen stood there without any on Dec 25, its rules in the
// phones' stylesheet. So: every rule of every stylesheet that isn't on the page, and whether it would match something
// there. It lists them (a rule about whatever is around a game, `:has(...)`, is left out); whether one matters is for a
// person to say, so it never fails.   (README.md)
import { readdirSync, readFileSync } from "node:fs";
import { NAMES, TABLE_GAMES, asked, bigScreen, open, press, sit, sitters, start } from "./pilot.mjs";

const DIST = new URL("../../dist/assets/", import.meta.url);
const SHEETS = readdirSync(DIST)
  .filter((f) => f.endsWith(".css"))
  .map((f) => ({ f, css: readFileSync(new URL(f, DIST), "utf8") }));

/** The rules, put on a page: `__look()` notes the ones that match and aren't loaded, in `__bare`. */
const arm = (page) =>
  page.evaluate((all) => {
    const rules = [];
    const walk = (f, list) => {
      for (const r of list) {
        if (r.selectorText) {
          if (!/:has\(|^(:root|html|body|\*)[^ ]*$/.test(r.selectorText) && r.style.length) rules.push([f, r.selectorText, r.style.cssText.slice(0, 110)]);
        } else if (r.cssRules && !(r.media && !matchMedia(r.media.mediaText).matches)) walk(f, r.cssRules);
      }
    };
    for (const { f, css } of all) {
      const s = new CSSStyleSheet();
      s.replaceSync(css.replace(/@import[^;]+;/g, ""));
      walk(f, s.cssRules);
    }
    window.__bare = new Map();
    window.__look = () => {
      const here = new Set([...document.querySelectorAll("link[rel=stylesheet]")].map((l) => l.href.split("/").pop()));
      for (const [f, sel, css] of rules) {
        const key = `${f}|${sel}`;
        if (here.has(f) || window.__bare.has(key)) continue;
        // (what it looks like when pressed, or before and after it, is the thing itself for this)
        const plain = sel.replace(/::[\w-]+|:(before|after|active|hover|focus-visible|focus-within|focus|disabled)\b/g, "");
        try {
          if (document.querySelector(plain)) window.__bare.set(key, css);
        } catch {}
      }
    };
  }, SHEETS);

const { ms, games } = asked(30, TABLE_GAMES);
const browser = await open();
for (const game of games) {
  let leave = () => {};
  try {
    const { tv, code } = await bigScreen(browser);
    const phones = [];
    for (const name of NAMES.slice(0, 3)) phones.push(await sit(browser, code, name));
    leave = await sitters(code, 2);
    await start(phones[0], game);
    const looked = [tv, phones[0]];
    for (const p of looked) await arm(p);
    const tried = new Map(phones.map((p) => [p, new Map()]));
    for (const end = Date.now() + ms; Date.now() < end; ) {
      for (const p of phones) await press(p, tried.get(p));
      await tv.waitForTimeout(400);
      for (const p of looked) await p.evaluate(() => window.__look()).catch(() => {});
    }
    for (const p of looked) {
      const by = {};
      for (const [key, css] of await p.evaluate(() => [...window.__bare])) (by[key.split("|")[0]] ??= []).push(`${key.slice(key.indexOf("|") + 1)} { ${css} }`);
      console.log(`${game} · ${p.who}: ${Object.keys(by).length ? "" : "nothing missing"}`);
      for (const [f, all] of Object.entries(by)) console.log(`   ${f}: ${all.length}\n${all.slice(0, 8).map((r) => `      ${r.slice(0, 210)}`).join("\n")}`);
    }
  } catch (e) {
    console.log(`${game} STOPPED ${e.message.split("\n")[0]}`);
  }
  leave();
  for (const context of browser.contexts()) await context.close();
}
await browser.close();
process.exit(0);
