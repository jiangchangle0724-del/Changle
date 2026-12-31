// Who makes a sound at a table with a big screen: only the big screen may (Steve, 2026-12-26: 「联机大屏模式下，只应该大屏有声音」).
// node scripts/autopilot/ears.mjs [seconds=60] [谁是卧底,尤克牌]   SAY=1 lists what each of them played, and from where;
// PHONES=4 how many play.   (README.md)
import { NAMES, TABLE_GAMES, asked, bigScreen, finish, open, play, sit, start } from "./pilot.mjs";

/** Every sound a page starts, by whatever way there is, and which of our files asked for it. */
export function ears() {
  const heard = (window.__heard = []);
  const from = () => {
    const lines = (new Error().stack ?? "").split("\n").filter((l) => /\/src\//.test(l) && !/\/src\/lib\/audio\/|ears/.test(l));
    const at = (l) => (/([\w$.<>]*)[@ (]*https?:\/\/[^/]+\/src\/([^?:)]+)/.exec(l.replace(/^\s*at /, "")) ?? []).slice(1, 3).join(" ");
    return [...new Set(lines.map(at))].slice(0, 3).join(" < ");
  };
  const say = (how, what = "") => heard.push({ t: Date.now(), how, what: String(what).slice(-60), from: from() });
  for (const [name, how] of [["OscillatorNode", "note"], ["AudioBufferSourceNode", "clip"], ["ConstantSourceNode", "note"]]) {
    const proto = window[name]?.prototype;
    const start = proto?.start;
    if (!start) continue;
    proto.start = function (...a) {
      // (the one silent sample that wakes a phone's sound; and what is rendered to a file is heard by nobody)
      const nothing = this.buffer && this.buffer.length < 2;
      if (!nothing && !(this.context instanceof OfflineAudioContext)) say(how);
      return start.apply(this, a);
    };
  }
  const go = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (!this.muted && this.volume > 0 && !/^data:audio\/wav/.test(this.currentSrc || this.src)) say(this.tagName.toLowerCase(), this.currentSrc || this.src);
    return go.call(this);
  };
  const speak = window.speechSynthesis?.speak;
  if (speak)
    window.speechSynthesis.__proto__.speak = function (u) {
      if (u.text?.trim() && u.volume > 0) say("voice", u.text);
      return speak.call(this, u);
    };
}

/** What a page has played since it was last asked. */
export const heardOn = (page) => page.evaluate(() => window.__heard?.splice(0) ?? []).catch(() => []);

const sum = (list) => {
  const by = new Map();
  for (const x of list) by.set(`${x.how} ${x.from}${x.what ? ` ${x.what}` : ""}`, (by.get(`${x.how} ${x.from}${x.what ? ` ${x.what}` : ""}`) ?? 0) + 1);
  return [...by].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} x ${k}`);
};

if (process.argv[1]?.endsWith("ears.mjs")) {
  const { ms, games } = asked(60, TABLE_GAMES);
  const browser = await open();
  const bad = [];
  const loud = async (p) => {
    await p.addInitScript(() => localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}"), sound: true, music: true })));
    await p.addInitScript(ears);
  };
  for (const game of games) {
    try {
      const { tv, code } = await bigScreen(browser);
      await tv.addInitScript(ears);
      await tv.reload();
      await tv.mouse.click(300, 300);
      const phones = [];
      for (const name of NAMES.slice(0, Number(process.env.PHONES ?? 4))) phones.push(await sit(browser, code, name, loud));
      // (from the moment they sit: whose the sound is, a phone knows then)
      await Promise.all(phones.map(heardOn));
      await start(phones[0], game);
      const how = await play(phones, ms, { watch: [tv] });
      const screen = sum(await heardOn(tv));
      const each = sum((await Promise.all(phones.map(heardOn))).flat());
      console.log(`${game} ${code}: the big screen ${screen.length ? "sounds" : "is SILENT"}, the phones ${each.length ? "SOUND" : "are silent"}\n    ${how.says}`);
      if (process.env.SAY) console.log(`  big screen\n    ${screen.join("\n    ")}\n  phones\n    ${each.join("\n    ")}`);
      if (each.length || !screen.length) bad.push(game);
    } catch (e) {
      console.log(`${game} STOPPED ${e.message.split("\n").slice(0, 3).join(" ")}`);
      bad.push(game);
    }
    for (const context of browser.contexts()) await context.close();
  }
  await browser.close();
  finish(bad);
}
