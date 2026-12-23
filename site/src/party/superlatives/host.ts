/**
 * The night's host (Steve, 2026-12-22: 主持人用真人声念称号): reads every title as its sign comes down, so
 * nobody has to lean in; counts the table in; says "and the award goes to" as the seal breaks. The name on
 * the card is left to whoever holds it: that is theirs to read.
 *
 * Recorded once with MiniMax voices (scripts/superlatives_voices.ts) into
 * public/sounds/superlatives/<zh|en>/<name>.mp3, each named by its words: a title that is reworded, or that
 * the table writes itself, has no recording, and nothing is said. Played through the page's own sound, on
 * one device in the room (the TV; else the host's phone; else the one phone). Not the browser's own voice:
 * on an iPhone that stops the page's other sound (limbo/voice.ts).
 */
import { useEffect, useMemo, useRef } from "react";
import type { T } from "../../i18n";
import { bus, duck, voice, type Bus } from "../../lib/audio/engine";
import type { SuperView } from "../../shared/protocol";

export type Tongue = "zh" | "en";
const t = (zh: string, en: string): T => ({ zh, en });

/** What the host says besides the titles; several ways, where a night would hear it again and again. */
export const HOST = {
  welcome: [t("欢迎来到颁奖夜！", "Welcome to awards night!")],
  year: [t("欢迎来到年度颁奖夜！", "Welcome to the awards of the year!")],
  next: [t("下一个奖！", "Next award!"), t("接下来这个奖！", "And now, this one!"), t("坐稳了，下一个奖！", "Hold on to your seats!"), t("重头戏来了！", "Here comes a big one!")],
  last: [t("今晚最后一个奖！", "The last award of the night!")],
  goes: [t("得奖的是……", "And the award goes to..."), t("这个奖，颁给……", "And the winner is..."), t("信封里的名字是……", "And the name in the envelope is...")],
  won: [
    t("恭喜！实至名归！", "Congratulations! Well deserved!"),
    t("掌声在哪里？", "Come on, let's hear it!"),
    t("来，说两句！", "Speech! Speech!"),
    t("不意外，一点都不意外！", "No surprise there!"),
    t("这个奖，没人跟你抢！", "Nobody else even came close!"),
    t("众望所归！", "The people have spoken!"),
  ],
  tie: [t("平手！一起上台！", "It's a tie! Come on up, all of you!")],
  three: [t("三！", "Three!")],
  two: [t("二！", "Two!")],
  one: [t("一！", "One!")],
  point: [t("指！", "Point!")],
  photo: [t("来，全场大合照！", "Group photo, everybody!")],
} satisfies Record<string, T[]>;
export type Cue = keyof typeof HOST;

/** A recording's name: its words, as a number in letters (the script names what it makes by this too). */
export function nameOf(line: string): string {
  let h = 2166136261;
  for (const c of new TextEncoder().encode(line)) h = Math.imul(h ^ c, 16777619) >>> 0;
  return h.toString(36).padStart(7, "0");
}
const urlOf = (line: string, lang: Tongue) => `/sounds/superlatives/${lang}/${nameOf(line)}.mp3`;

/** What has been fetched, by address; what was heard longest ago goes first (a night of twelve awards needs a couple of dozen). */
const held = new Map<string, Promise<AudioBuffer | null>>();
function clip(b: Bus, line: string, lang: Tongue): Promise<AudioBuffer | null> {
  const url = urlOf(line, lang);
  const p =
    held.get(url) ??
    fetch(url)
      .then(async (r) => (r.ok && /audio|octet/.test(r.headers.get("content-type") ?? "") ? b.c.decodeAudioData(await r.arrayBuffer()) : null))
      .catch(() => {
        // (the line was down: asked for again the next time)
        held.delete(url);
        return null;
      });
  held.delete(url);
  held.set(url, p);
  if (held.size > 60) held.delete(held.keys().next().value as string);
  return p;
}

/** a line that is this late (ms) isn't about what is on the stage any more */
const LATE = 1500;
/** between two lines said one after the other, seconds */
const BREATH = 0.12;

let talking: { stop: () => void } | null = null;

/** Stop talking: the table has moved on. */
export function hush() {
  talking?.stop();
  talking = null;
}

/** Say these, one after the other, over whatever was being said. What has no recording is left out. */
function say(lines: string[], lang: Tongue, after = 0) {
  hush();
  const b = bus();
  if (!b || !lines.length) return;
  const out = voice(b, 0.16);
  // (over the drums and the fanfares, not on top of the limiter)
  out.gain.value = 0.8;
  let src: AudioBufferSourceNode | null = null;
  let gone = false;
  talking = {
    stop() {
      gone = true;
      out.gain.setTargetAtTime(0, b.c.currentTime, 0.03);
      const last = src;
      window.setTimeout(() => {
        try {
          last?.stop();
        } catch {
          /* it was over */
        }
        out.disconnect();
      }, 160);
    },
  };
  const clips = lines.map((line) => clip(b, line, lang));
  const wait = (ms: number) => new Promise<null>((done) => window.setTimeout(() => done(null), ms));
  void (async () => {
    if (after) await wait(after);
    for (const [i, p] of clips.entries()) {
      const buf = await Promise.race([p, wait(LATE)]);
      if (gone) return;
      if (!buf) continue;
      // (the checks read what was said, and when)
      if (import.meta.env.DEV) ((window as unknown as { __hostSaid?: unknown[] }).__hostSaid ??= []).push({ line: lines[i], lang, at: Math.round(performance.now()) });
      duck(b, buf.duration);
      await new Promise<void>((done) => {
        src = b.c.createBufferSource();
        src.buffer = buf;
        src.connect(out);
        src.onended = () => done();
        src.start();
      });
      if (gone) return;
      if (i < clips.length - 1) await wait(BREATH * 1000);
    }
  })();
}

const OFF = "changle.superlatives.host";
/** Whether this phone's host talks (it does, until told not to). */
export function hostTalks(): boolean {
  try {
    return localStorage.getItem(OFF) !== "off";
  } catch {
    return true;
  }
}
export function letHostTalk(on: boolean) {
  try {
    if (on) localStorage.removeItem(OFF);
    else localStorage.setItem(OFF, "off");
  } catch {
    /* not kept: it talks again next time */
  }
  if (!on) hush();
}

/** the last way each of these was put, so the next one is another */
const put = new Map<Cue, number>();

export type Host = {
  /** cues and titles, one after the other (`null`: nothing), `after` so many ms */
  say: (lines: (Cue | T | null)[], after?: number) => void;
  /** fetched before they are wanted (what comes up in every game is, once the host has opened their mouth) */
  ready: (lines: (Cue | T)[]) => void;
};

/** The host, on a device that is to speak (`on`), in its language. */
export function useHost(on: boolean, lang: Tongue): Host {
  const now = useRef({ on, lang });
  now.current = { on, lang };
  useEffect(() => {
    if (!on) hush();
  }, [on]);
  useEffect(() => hush, []);
  return useMemo(
    () => ({
      ready(lines) {
        const { on, lang } = now.current;
        // (no sound is made ready here: a page nobody has tapped yet may not open its audio)
        if (on) lines.flatMap((l) => (typeof l === "string" ? HOST[l] : [l])).forEach((w: T) => void fetch(urlOf(w[lang], lang)).catch(() => {}));
      },
      say(lines, after) {
        if (!now.current.on) return;
        const { lang } = now.current;
        const words = lines.flatMap((l) => {
          if (!l) return [];
          if (typeof l !== "string") return [l[lang]];
          const ways: T[] = HOST[l];
          const i = put.has(l) ? (put.get(l)! + 1 + Math.floor(Math.random() * Math.max(1, ways.length - 1))) % ways.length : Math.floor(Math.random() * ways.length);
          put.set(l, i);
          return [ways[i][lang]];
        });
        say(words, lang, after);
        // (what comes up in every game, for the next time: once these are in, so that they come first)
        const b = bus();
        if (b) void Promise.all(words.map((line) => clip(b, line, lang))).then(() => Object.values(HOST).forEach((ways) => ways.forEach((w) => void clip(b, w[lang], lang))));
      },
    }),
    [],
  );
}

/** the sign has stopped (ms after it starts down, night/Sign.tsx) */
export const DOWN = 380;

/** the winner is on their feet and the fanfare over (ms after they are let go, night/Winner.tsx) */
const LANDED = 1700;

/** Online: the whole night, on the one device that speaks for the table. `announce` as the sign starts down; `unsealed`: the seal has given. */
export function useNightHost(v: Pick<SuperView, "phase" | "round" | "total" | "packs" | "title" | "custom" | "winners">, on: boolean, lang: Tongue, unsealed: boolean): { announce: () => void } {
  const mc = useHost(on, lang);
  const read = useRef(0);
  const { phase, round, winners } = v;
  const year = v.packs.includes("year");
  useEffect(() => {
    if (phase === "setup") mc.ready([year ? "year" : "welcome"]);
    if (phase === "reveal") mc.say([winners.length > 1 ? "tie" : "won"], LANDED);
    if (phase === "ceremony") mc.say(["photo"]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mc, phase, round]);
  useEffect(() => {
    if (phase === "open" && unsealed) mc.say(["goes"], 150);
  }, [mc, phase, unsealed]);
  return {
    announce() {
      if (phase !== "vote") return;
      mc.say([leadIn({ round, total: v.total, year, again: read.current === round }), v.custom ? null : v.title], DOWN);
      read.current = round;
    },
  };
}

/** How a title is announced: the night's first with a welcome, the last as the last; one swapped for another in the same round (`again`) just read. */
export const leadIn = (o: { round: number; total: number; year: boolean; again: boolean }): Cue | null => (o.again ? null : o.round === 1 ? (o.year ? "year" : "welcome") : o.round >= o.total ? "last" : "next");
