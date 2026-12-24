/**
 * The night's host (Steve, 2026-12-22: 主持人用真人声念称号): reads every title as its sign comes down, so
 * nobody has to lean in; counts the table in; says "and the award goes to" as the seal breaks. The name on
 * the card is left to whoever holds it: that is theirs to read.
 *
 * Recorded once with MiniMax voices (scripts/superlatives_voices.ts) into
 * public/sounds/superlatives/<zh|en>/<name>.mp3, each named by its words: a title that is reworded, or that
 * the table writes itself, has no recording, and nothing is said; an 18+ one without a recording is bleeped,
 * as television would do it (the table reads it off the sign, which is funnier than hearing it). Played through the page's own sound, on
 * one device in the room (the TV; else the host's phone; else the one phone). Not the browser's own voice:
 * on an iPhone that stops the page's other sound (limbo/voice.ts).
 */
import { useEffect, useMemo, useRef } from "react";
import type { T } from "../../i18n";
import { bus, duck, voice, type Bus } from "../../lib/audio/engine";
import { saidNow } from "../../lib/copy";
import type { SuperView } from "../../shared/protocol";
import { HOST, leadIn, nameOf, saidHow, type Cue, type Tongue } from "./lines";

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

/** seconds a bleep lasts: about as long as a title takes to say */
const BLEEP = 0.85;
/** The tone television puts over a word: a thousand a second, flat, from nowhere to nowhere. */
function bleep(b: Bus, out: AudioNode) {
  const t = b.c.currentTime + 0.01;
  const osc = b.c.createOscillator();
  const g = b.c.createGain();
  osc.frequency.value = 1000;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.16, t + 0.008);
  g.gain.setValueAtTime(0.16, t + BLEEP - 0.012);
  g.gain.linearRampToValueAtTime(0, t + BLEEP);
  osc.connect(g).connect(out);
  osc.start(t);
  osc.stop(t + BLEEP + 0.02);
}

type Line = { line: string; bleep?: boolean };
let talking: { stop: () => void } | null = null;

/** Stop talking: the table has moved on. */
export function hush() {
  talking?.stop();
  talking = null;
}

/** Say these, one after the other, over whatever was being said. What has no recording is left out. */
function say(lines: Line[], lang: Tongue, after = 0) {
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
  const clips = lines.map((l) => (l.bleep ? null : clip(b, l.line, lang)));
  const wait = (ms: number) => new Promise<null>((done) => window.setTimeout(() => done(null), ms));
  void (async () => {
    if (after) await wait(after);
    for (const [i, p] of clips.entries()) {
      const buf = p && (await Promise.race([p, wait(LATE)]));
      if (gone) return;
      if (p && !buf) continue;
      // (the checks read what was said, and when)
      if (import.meta.env.DEV) ((window as unknown as { __hostSaid?: unknown[] }).__hostSaid ??= []).push({ ...lines[i], lang, at: Math.round(performance.now()) });
      duck(b, buf ? buf.duration : BLEEP);
      if (!buf) {
        bleep(b, out);
        await wait(BLEEP * 1000);
        if (gone) return;
        continue;
      }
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
        if (on) lines.flatMap((l) => (typeof l === "string" ? HOST[l] : saidHow(l, lang) === "read" ? [l] : [])).forEach((w: T) => void fetch(urlOf(w[lang], lang)).catch(() => {}));
      },
      say(lines, after) {
        if (!now.current.on) return;
        const { lang } = now.current;
        const words = lines.flatMap((l): Line[] => {
          if (!l) return [];
          // (a title Steve has reworded on the live site, lib/copy.ts: its sign says something else now)
          if (typeof l !== "string") {
            const how = saidHow(l, lang);
            return how && (how === "bleep" || saidNow(l[lang], lang) === l[lang]) ? [{ line: l[lang], bleep: how === "bleep" }] : [];
          }
          const ways: T[] = HOST[l];
          const i = put.has(l) ? (put.get(l)! + 1 + Math.floor(Math.random() * Math.max(1, ways.length - 1))) % ways.length : Math.floor(Math.random() * ways.length);
          put.set(l, i);
          return [{ line: ways[i][lang] }];
        });
        say(words, lang, after);
        // (what comes up in every game, for the next time: once these are in, so that they come first)
        const b = bus();
        if (b) void Promise.all(words.filter((w) => !w.bleep).map((w) => clip(b, w.line, lang))).then(() => Object.values(HOST).forEach((ways) => ways.forEach((w) => void clip(b, w[lang], lang))));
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
    if (phase === "ceremony") {
      // (收场 in the middle of a vote: the award that never was has its number taken by the next one)
      read.current = 0;
      mc.say(["photo"]);
    }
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
