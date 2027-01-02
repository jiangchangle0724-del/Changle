/**
 * What this phone keeps of 两清's ledgers. A ledger lives on the server; the phone keeps a copy of
 * each one it has opened, with the key that opens it and whatever it has recorded that the server
 * hasn't answered for yet (sync.ts says what is in that copy). So a ledger opens at once, with or
 * without a signal, and what was recorded with none is still there tomorrow.
 *
 * One record under one key in the phone's own storage: every ledger held, and which member "you"
 * are in each. Every change is written back at once. Another tab open on the same ledger hears
 * about it and redraws; and a write always starts from what is kept at that moment, so two tabs
 * don't write over each other's work.
 *
 * The examples (示例账本, sample.ts) are kept too, in a record of their own. They answer to their ids here (heldOf, meOf,
 * write, useSaved with one), so their pages are the pages of any ledger; and they are in no list of the phone's ledgers, so
 * nothing that sends, counts or looks through those ever meets one.
 */
import { useSyncExternalStore } from "react";
import type { Lang } from "../i18n";
import type { Ledger } from "./core";
import type { Made } from "./picture";
import { isSample, SAMPLE_ME, sampleLedger, SAMPLES, type SampleId } from "./sample";
import { asHeld, isRecord, isText } from "./shape";
import { hold, shown, type Held } from "./sync";
// (its name is there, for 约时间's ticket to read by: table.ts, heldHere)
import { HELD as KEY } from "./table";

/**
 * Where the first sample kept its ledgers, on the phone and nowhere else. They are not carried
 * over (decided 2026-11-13, docs/briefs/split.md): the old record comes off the phone.
 */
const SAMPLE_KEY = "changle.split.v1";

export type Saved = {
  /** newest first */
  held: Held[];
  /** ledger id → the member this phone's owner is */
  me: Record<string, string>;
  /** ledger id → when this phone last made its 结清图, and the plan then (picture.ts); none kept, none here */
  pictures?: Record<string, Made>;
};

/** What the screens read: every ledger as it is shown (the server's, with what is waiting made on top), beside what is held of it. */
export type View = Saved & { ledgers: Ledger[] };

const NOTHING: Saved = { held: [], me: {} };

const isMade = (x: unknown): x is Made => isRecord(x) && typeof x.at === "number" && Number.isFinite(x.at) && typeof x.print === "string";

/** What a saved record holds, however it has been damaged: never throws, never returns half a ledger. */
export function parseSaved(raw: string | null): Saved {
  try {
    const p: unknown = raw ? JSON.parse(raw) : null;
    if (!isRecord(p)) return NOTHING;
    const held = (Array.isArray(p.held) ? p.held : []).map(asHeld).filter((h): h is Held => h !== null);
    const me = isRecord(p.me) ? Object.fromEntries(Object.entries(p.me).filter((e): e is [string, string] => isText(e[1]))) : {};
    const pictures = isRecord(p.pictures) ? Object.entries(p.pictures).filter((e): e is [string, Made] => isMade(e[1])) : [];
    return { held, me, ...(pictures.length ? { pictures: Object.fromEntries(pictures) } : {}) };
  } catch {
    return NOTHING;
  }
}

let state: Saved | null = null;
/** the record as this page last read or wrote it, to tell when another tab has written since */
let lastRaw: string | null = null;
let view: View | null = null;
/** false once a write has failed (a private window, or storage that is full): the page says so */
let kept = true;
const listeners = new Set<() => void>();

function read(): Saved {
  try {
    lastRaw = localStorage.getItem(KEY);
  } catch {
    kept = false;
    return NOTHING;
  }
  try {
    localStorage.removeItem(SAMPLE_KEY);
  } catch {
    // a browser that won't let go of it: it is never read again either way
  }
  return parseSaved(lastRaw);
}

/** What is kept, as this page last knew it. */
const current = (): Saved => (state ??= read());

/**
 * Has this phone no record of ledgers at all, not even an empty one? Then it has never had any, or
 * what it kept was cleared: Safari does that by itself, a week of using it without a visit here.
 */
export function blank(): boolean {
  try {
    return localStorage.getItem(KEY) === null;
  } catch {
    return false;
  }
}
/** Its ledgers were looked for and there is nothing to bring back: it keeps a record from now on, if an empty one, and isn't blank again. */
export function begin() {
  if (blank()) commit(fresh());
}

/**
 * What is kept at this moment, to write from. Another tab may have written since this page last
 * looked (it is told, but a moment later): then the record is read again first.
 */
function fresh(): Saved {
  const now = current();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === lastRaw) return now;
    lastRaw = raw;
    view = null;
    return (state = parseSaved(raw));
  } catch {
    return now;
  }
}

function commit(next: Saved) {
  state = next;
  view = null;
  try {
    const raw = JSON.stringify(next);
    localStorage.setItem(KEY, raw);
    lastRaw = raw;
    kept = true;
  } catch {
    kept = false;
  }
  for (const l of listeners) l();
}

let listening = false;
function subscribe(listener: () => void) {
  listeners.add(listener);
  // another tab changed the ledgers: read them again, once, and tell every screen
  if (!listening) {
    listening = true;
    window.addEventListener("storage", (e) => {
      if (e.key !== KEY && e.key !== null) return;
      state = read();
      view = null;
      for (const l of listeners) l();
    });
  }
  return () => {
    listeners.delete(listener);
  };
}

/** A ledger as shown is worked out once for each state it is held in, so a screen that hasn't changed isn't drawn again. */
const shownOnce = new WeakMap<Held, Ledger>();
export function look(h: Held): Ledger {
  let l = shownOnce.get(h);
  if (!l) shownOnce.set(h, (l = shown(h)));
  return l;
}

function seen(): View {
  if (!view) {
    const s = current();
    view = { ...s, ledgers: s.held.map(look) };
  }
  return view;
}

/** Every ledger on this phone, and who you are in each; redraws when any of it changes. With an example's id: that one, by itself. */
export const useSaved = (id?: string) => useSyncExternalStore(subscribe, () => (id !== undefined && isSample(id) ? exampleSeen(id) : seen()));

/** Did the last write reach the phone's storage? */
export const isKept = () => kept;

/**
 * Random bytes written in letters, digits, - and _, beginning and ending with a letter or a digit.
 * (An invitation link ends with one of these, and a chat app that turns addresses into links
 * leaves a last - or _ out of the link: so none ends in one.)
 */
function random(bytes: number): string {
  for (;;) {
    let s = "";
    for (const b of crypto.getRandomValues(new Uint8Array(bytes))) s += String.fromCharCode(b);
    const text = btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    if (/^[A-Za-z0-9].*[A-Za-z0-9]$/.test(text)) return text;
  }
}

/** An id nobody can guess and no two phones will make alike: 22 letters and digits. */
export const newId = () => random(16);

/** The key that opens a ledger: 43 letters and digits. The phone makes it; the server keeps only its fingerprint. */
export const newKey = () => random(32);

/** Every ledger this phone holds, newest first. */
export const everyHeld = (): Held[] => current().held;

/** What this phone holds of one ledger; null when it isn't on this phone. */
export const heldOf = (id: string): Held | null => (isSample(id) ? examples().get(id)?.held : current().held.find((h) => h.server.id === id)) ?? null;

/**
 * A ledger newly held goes on top of the list; `me` is which of its members this phone's owner is
 * (not known yet for one opened from an invitation: its page asks).
 */
export function keepHeld(h: Held, me?: string) {
  const s = fresh();
  // (one the phone holds already stays as it is, with whatever it has waiting to be sent)
  if (s.held.some((x) => x.server.id === h.server.id)) return;
  const { [h.server.id]: _stale, ...others } = s.me;
  commit({ ...s, held: [h, ...s.held], me: me ? { ...others, [h.server.id]: me } : others });
}

/** What the phone holds of one ledger changes (sync.ts says how). A change that leaves it as it was writes nothing. */
export function write(id: string, how: (h: Held) => Held) {
  if (isSample(id)) return changeExample(id, (x) => ({ ...x, held: how(x.held) }));
  const s = fresh();
  const before = s.held.find((h) => h.server.id === id);
  if (!before) return;
  const after = how(before);
  if (after !== before) commit({ ...s, held: s.held.map((h) => (h === before ? after : h)) });
}

/** Which member of this ledger this phone's owner is; undefined when that isn't known (yet). */
export const meOf = (id: string): string | undefined => (isSample(id) ? examples().get(id)?.me : current().me[id]);

/** Which member of this ledger this phone's owner is. */
export function setMe(id: string, member: string) {
  if (isSample(id)) return changeExample(id, (x) => ({ ...x, me: member }));
  const s = fresh();
  commit({ ...s, me: { ...s.me, [id]: member } });
}

/** A ledger taken off this phone, with its key and whatever was still waiting to be sent. */
export function dropHeld(id: string) {
  const s = fresh();
  const { [id]: _mine, ...me } = s.me;
  const { [id]: _picture, ...pictures } = s.pictures ?? {};
  commit({ held: s.held.filter((h) => h.server.id !== id), me, ...(Object.keys(pictures).length ? { pictures } : {}) });
}

/** When this phone last made a ledger's 结清图, and the plan then; undefined when it hasn't. */
export const pictureMade = (id: string): Made | undefined => (isSample(id) ? examples().get(id)?.picture : current().pictures?.[id]);

/** This phone made a ledger's 结清图 just now, of the plan as it is. */
export function keepPicture(id: string, made: Made) {
  if (isSample(id)) return changeExample(id, (x) => ({ ...x, picture: made }));
  const s = fresh();
  if (!s.held.some((h) => h.server.id === id)) return;
  commit({ ...s, pictures: { ...s.pictures, [id]: made } });
}

// ---------- the examples ----------

/** Where they are kept once somebody has changed one. */
const EXAMPLES_KEY = "changle.split.samples.v1";
/** An example on this phone. `made`: the language and the day it was made in, while nobody has touched it. */
type Example = { held: Held; me: string; picture?: Made; made?: string };

/** What was kept of them, however it has been damaged: one that doesn't read is made afresh. */
export function parseExamples(raw: string | null): Map<string, Example> {
  const all = new Map<string, Example>();
  try {
    const p: unknown = raw ? JSON.parse(raw) : null;
    if (!isRecord(p)) return all;
    for (const id of SAMPLES) {
      const x = p[id];
      const held = isRecord(x) ? asHeld(x.held) : null;
      if (isRecord(x) && held && held.server.id === id && !held.made) all.set(id, { held, me: isText(x.me) ? x.me : SAMPLE_ME, ...(isMade(x.picture) ? { picture: x.picture } : {}) });
    }
  } catch {
    // (as if none had been kept)
  }
  return all;
}

let kinds: Map<string, Example> | null = null;
function examples(): Map<string, Example> {
  if (kinds) return kinds;
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(EXAMPLES_KEY);
  } catch {
    // a browser that keeps nothing: they are there for as long as the page is
  }
  return (kinds = parseExamples(raw));
}
const exampleViews = new Map<string, View>();
const NO_EXAMPLE: View = { ...NOTHING, ledgers: [] };
function exampleSeen(id: string): View {
  const x = examples().get(id);
  if (!x) return NO_EXAMPLE;
  let v = exampleViews.get(id);
  if (!v) exampleViews.set(id, (v = { held: [x.held], me: { [id]: x.me }, ledgers: [look(x.held)], ...(x.picture ? { pictures: { [id]: x.picture } } : {}) }));
  return v;
}
function putExample(id: string, x: Example) {
  examples().set(id, x);
  exampleViews.delete(id);
  try {
    // (one nobody has touched isn't kept: the next visit has it with that day's days)
    const kept = [...examples()].filter(([, e]) => e.made === undefined);
    if (kept.length) localStorage.setItem(EXAMPLES_KEY, JSON.stringify(Object.fromEntries(kept)));
    else localStorage.removeItem(EXAMPLES_KEY);
  } catch {
    // (kept for as long as the page is open)
  }
  for (const l of listeners) l();
}
function changeExample(id: string, how: (x: Example) => Example) {
  const x = examples().get(id);
  if (!x) return;
  const { made: _untouched, ...next } = how(x);
  if (next.held !== x.held || next.me !== x.me || next.picture !== x.picture) putExample(id, next);
}
const madeOn = (lang: Lang, now: number) => `${lang} ${new Date(now).toDateString()}`;
const newExample = (id: SampleId, lang: Lang, now: number): Example => ({ held: hold(sampleLedger(id, lang, now), newKey(), newKey()), me: SAMPLE_ME, made: madeOn(lang, now) });

/** An example is about to be shown: as somebody left it, or, where nobody has touched it, in the language on the screen and with today's days. */
export function readyExample(id: SampleId, lang: Lang, now = Date.now()): Ledger {
  const there = examples().get(id);
  if (!there || (there.made !== undefined && there.made !== madeOn(lang, now))) {
    // (said to nobody: it is asked for as a page is being drawn, and that page draws it)
    examples().set(id, newExample(id, lang, now));
    exampleViews.delete(id);
  }
  return exampleSeen(id).ledgers[0];
}
/** Has somebody changed it? */
export const exampleTouched = (id: SampleId): boolean => !!examples().get(id) && examples().get(id)!.made === undefined;
/** 重新来过: as it was before anybody touched it. Returns how to have back what was there. */
export function resetExample(id: SampleId, lang: Lang, now = Date.now()): () => void {
  const was = examples().get(id);
  putExample(id, newExample(id, lang, now));
  return () => was && putExample(id, was);
}
