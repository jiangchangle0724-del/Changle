/**
 * 流氓十三张 in Safari with a real finger (../ios_touch.mjs): 小姐, who has to be heard. Steve on his iPhone, 12-26:
 * 「我听不到这些声音，线上也没有。小姐不需要一直出现。只有抽到牌的玩家可以当小姐」. What to look for: does Apple's own
 * decoder read every tape; is she heard the first time she is asked over, and each time after that; does she come under
 * the name of whoever holds the 2, and not at all while nobody does.
 */
const NAMES = ["阿强", "小美", "老王", "Kelly"];
const HER = `document.querySelector(".xj-says")?.textContent ?? ""`;
/** four at the table, the cards to come (the last is drawn first), and who holds the 2 */
const kept = (next, two) => ({
  v: 2,
  at: Date.now(),
  table: NAMES.map((n, i) => `p${i}:${n}`).join("|"),
  data: {
    cards: [...Array.from({ length: 52 }, (_, i) => i).filter((i) => !next.includes(i) && i % 13 !== 1).slice(0, 26 - next.length), ...[...next].reverse()],
    card: null,
    phase: "idle",
    holders: two === null ? {} : { 2: { id: `p${two}`, name: NAMES[two] } },
    turn: 0,
    log: [],
    tally: {},
    decks: 1,
  },
});

export default async (h) => {
  const quiet = async () => h.check((await h.errors()).length === 0, `no errors (${JSON.stringify(await h.errors())})`);
  /** the page keeps every stretch of tape it plays, how loud the loudspeaker is ten times a second, and what became of each tape and of its sound as a whole */
  const listen = () =>
    h.js(`(() => {
      const log = (window.rogueLog = { said: [], loud: [], tapes: [], sound: [] });
      const now = () => Math.round(performance.now());
      const fetched = window.fetch;
      window.fetch = function (what, ...more) {
        const p = fetched.call(this, what, ...more), f = /sounds[/]rogue[/]([a-z0-9-]+)/.exec(String(what?.url ?? what))?.[1], at = now();
        if (f) p.then((r) => log.tapes.push(f + " answered after " + (now() - at) + " ms, at " + now()), (e) => log.tapes.push(f + " " + e));
        return p;
      };
      const read = BaseAudioContext.prototype.decodeAudioData;
      BaseAudioContext.prototype.decodeAudioData = function (bytes, ...more) {
        const at = now(), n = bytes.byteLength, was = this.state, p = read.call(this, bytes, ...more);
        p?.then?.((b) => log.tapes.push(n + " bytes (" + Math.round(b.duration) + " s) read in " + (now() - at) + " ms, asked at " + at + " while " + was), (e) => log.tapes.push(n + " bytes: " + e));
        return p;
      };
      for (const what of ["suspend", "resume", "close"]) {
        const real = AudioContext.prototype[what];
        AudioContext.prototype[what] = function () {
          const at = now(), p = real.call(this);
          p.then(() => log.sound.push(what + " at " + at + " took " + (now() - at)), (e) => log.sound.push(what + " at " + at + ": " + e));
          return p;
        };
      }
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (t, from, long) {
        if (long) log.said.push({ at: performance.now(), tape: Math.round(this.buffer.duration), from, long, state: this.context.state });
        return start.apply(this, arguments);
      };
      addEventListener("click", () => (window.rogueTap = performance.now()), true);
      const see = () => (log.loud.push([performance.now(), window.touchHeard?.now() ?? 0]), log.loud.splice(0, log.loud.length - 900), setTimeout(see, 100));
      see();
      return 1;
    })()`);
  const count = () => h.js("rogueLog.said.length");
  /** she was asked, `had` stretches of tape ago: what was played since, and what came out of the loudspeaker while it was */
  const heard = async (what, had) => {
    const it = await h.until(`rogueLog.said.length > ${had} && performance.now() > rogueLog.said.at(-1).at + rogueLog.said.at(-1).long * 1000`, 9000);
    const last = await h.js(`(() => { const s = rogueLog.said.at(-1); if (!s || rogueLog.said.length <= ${had}) return null;
      const l = rogueLog.loud.filter(([t]) => t > s.at && t < s.at + s.long * 1000 + 400).map(([, x]) => x);
      return { tape: s.tape, from: s.from, long: s.long, state: s.state, after: Math.round(s.at - rogueTap), most: Math.round(Math.max(0, ...l) * 1000) / 1000, sounds: l.filter((x) => x > 0.02).length + "/" + l.length }; })()`);
    h.check(it && last?.most > 0.05, `${what}: 「${await h.js(HER)}」 ${JSON.stringify(last)} ${JSON.stringify(await h.js("touchHeard.states()"))}`);
    if (!last) h.say("tapped at", await h.js("Math.round(rogueTap)"), "now", await h.js("Math.round(performance.now())"), "mute:", await h.js(`!!document.querySelector(".xj-mute")`));
  };
  const story = async () => {
    for (const l of await h.js("rogueLog.tapes")) h.say("   tape:", l);
    h.say("   sound:", (await h.js("rogueLog.sound")).join("; "));
  };
  /** the game half way, and a jack: whoever is up drinks (the card gives its answer by itself, on a slow Mac before a finger could) */
  const play = async (lang, two) => {
    await h.open("/g/rogue-thirteen/play", { players: 4, lang, store: { "changle.game.rogue": kept([10, 23, 36], two) } });
    h.check(await h.seen(".game-resume .ui-button-primary", 20000), "a game half way");
  };
  const drinks = async () => {
    // (a page that is still busy takes a tap for a long press)
    await h.calm();
    await h.wait(1500);
    await h.tap(".game-resume .ui-button-primary");
    await h.calm();
    await h.wait(500);
    await h.tap(".game-actions .btn-lg", -1);
    h.check(await h.seen(".stamp-layer .stamp-done", 15000), "somebody drinks");
    await h.wait(1500);
  };

  // ---- 小美 holds the 2, and somebody else drinks: she may come
  await play("zh", 1);
  // Apple's own decoder on every tape of hers and the host's: is it all there?
  const tapes = await h.js(`(async () => {
    const c = new OfflineAudioContext(1, 1, 48000), out = [];
    for (const f of ["lady2-zh", "lady2-zh-more", "lady2-en", "lady2-en-more", "host-zh", "host-en", "host-zh-wc", "host-en-wc", "hi"]) {
      const t = performance.now();
      try {
        const r = await fetch("/sounds/rogue/" + f + ".mp3");
        const b = await c.decodeAudioData(await r.arrayBuffer());
        const d = b.getChannelData(0);
        let most = 0;
        for (let i = 0; i < d.length; i += 5) most = Math.max(most, Math.abs(d[i]));
        out.push([f, Math.round(b.duration * 100) / 100, Math.round(most * 100) / 100, Math.round(performance.now() - t)]);
      } catch (e) {
        out.push([f, String(e), 0, 0]);
      }
    }
    return out;
  })()`);
  for (const [f, long, most, ms] of tapes) h.check(most > 0.2, `${f}.mp3: ${long} s, as loud as ${most}, read in ${ms} ms`);
  await listen();
  await drinks();
  h.check((await h.js(`document.querySelector(".xj-ask")?.textContent`)) === "小姐小美", "小姐 can be asked over, and she is 小美");
  await h.shot("1-stamp");
  h.say("before she is asked:", JSON.stringify(await h.js("rogueLog.said")), "sound:", JSON.stringify(await h.js("touchHeard.states()")));

  let had = await count();
  await h.tap(".xj-ask");
  await heard("asked for the first time", had);
  h.check((await h.js(HER)).startsWith("小姐 · 小美"), "under 小美's name");
  await story();
  await h.shot("2-she-is-here");
  for (let k = 2; k < 5; k++) {
    had = await count();
    await h.tap(".xj-ask");
    await heard(`asked again (${k})`, had);
  }
  await quiet();

  // ---- nobody has drawn the 2
  await play("zh", null);
  await drinks();
  h.check(!(await h.js(`!!document.querySelector(".xj-ask")`)), "nobody holds the 2: no 小姐");
  await h.shot("3-nobody");
  await quiet();
};
