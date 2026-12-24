/**
 * 流氓十三张's host (Dec 22): a voice that calls every card as it lands, so nobody has to lean over the
 * phone to read it, and referees the rounds out loud: go, too soon, time. Recorded once with an open
 * voice model (scripts/rogue_voice.py, LICENSES.md) and played through the page's own sound; the
 * browser's speech voice would stop the page's music on an iPhone (WebKit bugs 218815, 273511).
 *
 * One phone speaks for the table: the only one there is; online the TV when there is one, else the
 * phone of whoever drew the card. A dozen phones saying it a beat apart would be a crowd, not a host.
 */
import { useSyncExternalStore } from "react";
import { hasCup, ruleFor, RANKS, type House, type Power, type Rule } from "../data/rogue13";
import type { Lang } from "../i18n";
import { bus, type Bus } from "../lib/audio/engine";
import { HOST, type HostFile } from "./rogueHostLines";
import { stingOf, type Sting } from "./rogueSounds";

/** Things the host says that are not a card. */
export type Call = "go" | "early" | "last" | "time" | "wrong" | "slow" | "again" | "noses" | "freeze" | "out" | "fresh" | "open" | "caught" | "both" | "steady";

/** The table as the host needs to know it: which language, and whether it has a penalty of its own. */
export type Table = { lang: Lang; custom: boolean };

/* ---------------- on or off, kept by this device ---------------- */

const KEY = "changle.rogue.host";
let on: boolean | null = null;
const watchers = new Set<() => void>();
export function hostOn(): boolean {
  if (on === null) {
    try {
      on = localStorage.getItem(KEY) !== "0";
    } catch {
      on = true;
    }
  }
  return on;
}
export function setHost(next: boolean) {
  on = next;
  if (!next) hushHost();
  try {
    if (next) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, "0");
  } catch {
    /* this time only, then */
  }
  watchers.forEach((w) => w());
}
/** Whether the host speaks here. */
export const useHost = () =>
  useSyncExternalStore(
    (w) => {
      watchers.add(w);
      return () => watchers.delete(w);
    },
    hostOn,
    () => true,
  );

/* ---------------- the recordings ---------------- */

const clips = new Map<string, AudioBuffer | Promise<AudioBuffer | null>>();
const keyOf = (b: Bus, file: string) => `${file}@${b.c.sampleRate}`;

function load(b: Bus, { file }: HostFile) {
  const key = keyOf(b, file);
  if (clips.has(key)) return;
  const get = async () => {
    try {
      const res = await fetch(file);
      if (!res.ok || !/audio|octet/.test(res.headers.get("content-type") ?? "")) return null;
      return await b.c.decodeAudioData(await res.arrayBuffer());
    } catch {
      return null;
    }
  };
  const p = get().then((buf) => {
    // (one that never came is asked for again next time)
    if (buf) clips.set(key, buf);
    else clips.delete(key);
    return buf;
  });
  clips.set(key, p);
}

/** Fetch what this table will need, ahead of its first card: a third of a photo each, and only with the sound on. */
export function warmHost({ lang, custom }: Table, house: House) {
  if (!hostOn()) return;
  const b = bus();
  if (!b) return;
  const f = HOST[lang];
  load(b, f.base);
  if (custom) load(b, f.pay);
  // (the other ways of playing a rank: in the penalty's own file, or in one of their own)
  if (RANKS.some((r) => !(custom && ruleFor(r, house).id in f.pay.lines) && ruleFor(r, house).id in f.house.lines)) load(b, f.house);
  if (hasCup(house)) load(b, f.cup);
}

/** The file a line is in for this table. */
function fileOf(line: string, { lang, custom }: Table): HostFile | null {
  const f = HOST[lang];
  if (custom && line in f.pay.lines) return f.pay;
  if (line in f.base.lines) return f.base;
  return [f.house, f.cup, f.cam].find((part) => line in part.lines) ?? null;
}

/** The camera is coming out: what it may have to say of them (caught, both, steady) is fetched while they freeze. */
export function warmCam(lang: Lang) {
  const b = bus();
  if (b && hostOn()) load(b, HOST[lang].cam);
}

/* ---------------- speaking ---------------- */

let talking: { src: AudioBufferSourceNode; gain: GainNode; until: number } | null = null;

/** Stop in the middle of a word: the table has moved on. */
export function hushHost() {
  const t = talking;
  talking = null;
  if (!t) return;
  const now = t.src.context.currentTime;
  if (t.until <= now) return;
  try {
    t.gain.gain.cancelScheduledValues(now);
    t.gain.gain.setTargetAtTime(0, now, 0.03);
    t.src.stop(now + 0.15);
  } catch {
    /* already over */
  }
}

/** How much of what he is saying is still to come, in milliseconds. */
export const hostLeft = () => (talking ? Math.max(0, (talking.until - talking.src.context.currentTime) * 1000) : 0);

/** Say a line `after` seconds from now, over whatever was being said. */
function say(line: string, table: Table, after = 0) {
  if (!hostOn()) return;
  const b = bus();
  const f = fileOf(line, table);
  if (!b || !f) return;
  const buf = clips.get(keyOf(b, f.file));
  if (!(buf instanceof AudioBuffer)) {
    if (!buf) load(b, f);
    return;
  }
  hushHost();
  const [from, long] = f.lines[line];
  const src = b.c.createBufferSource();
  src.buffer = buf;
  const gain = b.c.createGain();
  gain.gain.value = 1.2;
  src.connect(gain).connect(b.dry);
  // a little of the room, so he is at the table and not in the phone
  const wet = b.c.createGain();
  wet.gain.value = 0.22;
  gain.connect(wet).connect(b.verb);
  const t = b.c.currentTime + after;
  src.start(t, from, long);
  talking = { src, gain, until: t + long };
  src.onended = () => {
    gain.disconnect();
    wet.disconnect();
  };
  // (the checks read what was said)
  if (import.meta.env.DEV) ((window as unknown as { __rgSaid?: unknown[] }).__rgSaid ??= []).push({ line, file: f.file, at: Math.round(performance.now() + after * 1000), long });
}

/** Everyone has just sat down: he opens the table, if his voice is here soon enough and nobody has drawn yet. */
export function hostOpens(table: Table, wanted: () => boolean) {
  const b = bus();
  const f = HOST[table.lang].base;
  if (!hostOn() || !b) return;
  load(b, f);
  const since = performance.now();
  void Promise.resolve(clips.get(keyOf(b, f.file))).then((buf) => {
    // (a page opened from its address has no sound until it is touched)
    if (buf && b.c.state === "running" && performance.now() - since < 4000) window.setTimeout(() => wanted() && say("open", table), Math.max(0, 700 - (performance.now() - since)));
  });
}

/** A call: go, time, wrong… */
export const hostSays = (call: Call, table: Table, after = 0) => say(call, table, after);

/** He waits for the best of the card's own sound: the horns, the roll's last hit, the clown's nose. */
const AFTER: Record<Sting | Power, number> = { king: 0.62, whip: 0.22, roll: 0.72, wave: 0.4, tick: 0.14, buddy: 0.95, camera: 0.6, nose: 0.95, wc: 0.75, trouble: 0.95 };

/** What a king does to the king's cup (国王杯): pours into it, has all of it, or finds it dry and is a king like any other. */
export type CupCall = "cup" | "cupLast" | "king";
export const cupCall = (kings: number, poured: number): CupCall => (kings > 0 ? "cup" : poured > 0 ? "cupLast" : "king");

/** A card has landed: its name, and what to do. */
export function hostCalls(rule: Rule, table: Table, cup: CupCall = "cup") {
  const sting = stingOf(rule);
  if (rule.kind === "cup") return say(cup === "king" ? cup : `${cup}${table.custom ? "Pay" : ""}`, table, AFTER.king);
  const known = rule.id in HOST[table.lang].base.lines || rule.id in HOST[table.lang].house.lines;
  say(known ? rule.id : "own", table, AFTER[sting ?? rule.power ?? "tick"]);
}
