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
import { canSnatch, hasCup, ruleFor, RANKS, type House, type Power, type Rule } from "../data/rogue13";
import type { Lang } from "../i18n";
import { bus } from "../lib/audio/engine";
import { HOST, type HostFile } from "./rogueHostLines";
import { stingOf, type Sting } from "./rogueSounds";
import { fetchTape, speaker } from "./rogueTape";

/** Things the host says that are not a card. */
export type Call = "line" | "seated" | `n${number}` | "go" | "early" | "last" | "time" | "wrong" | "slow" | "again" | "noses" | "freeze" | "out" | "fresh" | "open" | "caught" | "both" | "steady" | "duel" | "stolen" | "kept";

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

/** What he says of a card that lands on whoever came before, or comes next (in a file of its own: left and right, which it was until Jan 1, are still in the others). */
const NEIGHBOUR: Partial<Record<Rule["kind"], string>> = { left: "before", right: "after", sides: "both" };

/** Fetch what this table will need, ahead of its first card: a third of a photo each, and only with the sound on. */
export function warmHost({ lang, custom }: Table, house: House) {
  if (!hostOn()) return;
  const b = bus();
  if (!b) return;
  const f = HOST[lang];
  void fetchTape(b, f.base);
  if (custom) void fetchTape(b, f.pay);
  // (the other ways of playing a rank: in the penalty's own file, or in one of their own)
  if (RANKS.some((r) => !(custom && ruleFor(r, house).id in f.pay.lines) && ruleFor(r, house).id in f.house.lines)) void fetchTape(b, f.house);
  // (上家, 下家: the jack, the queen, and the two of them together)
  if (RANKS.some((r) => ruleFor(r, house).kind in NEIGHBOUR)) void fetchTape(b, f.turn);
  if (hasCup(house)) void fetchTape(b, f.cup);
  if (canSnatch(house)) void fetchTape(b, f.wc);
}

/** The file a line is in for this table. */
function fileOf(line: string, { lang, custom }: Table): HostFile | null {
  const f = HOST[lang];
  if (custom && line in f.pay.lines) return f.pay;
  if (line in f.base.lines) return f.base;
  return [f.house, f.cup, f.cam, f.wc, f.turn, f.line].find((part) => line in part.lines) ?? null;
}

/** Somebody at this table may come for the bathroom pass (抢票): what is called out then, on a phone that otherwise leaves the calling to others. */
export function warmFight(lang: Lang) {
  const b = bus();
  if (!b || !hostOn()) return;
  void fetchTape(b, HOST[lang].base);
  void fetchTape(b, HOST[lang].wc);
}

/** A table may be about to count off (报数): the numbers, for the one screen that says them. */
export function warmCount(lang: Lang) {
  const b = bus();
  if (b && hostOn()) void fetchTape(b, HOST[lang].line);
}

/** The camera is coming out: what it may have to say of them (caught, both, steady) is fetched while they freeze. */
export function warmCam(lang: Lang) {
  const b = bus();
  if (b && hostOn()) void fetchTape(b, HOST[lang].cam);
}

/* ---------------- speaking ---------------- */

const mouth = speaker(1.2, 0.22);

/** Stop in the middle of a word: the table has moved on. */
export const hushHost = mouth.hush;

/** How much of what he is saying is still to come, in milliseconds. */
export const hostLeft = mouth.left;

/** Say a line `after` seconds from now, over whatever was being said. */
function say(line: string, table: Table, after = 0) {
  if (!hostOn()) return;
  const b = bus();
  const f = fileOf(line, table);
  if (b && f) mouth.say(b, f, line, after);
}

/** Everyone has just sat down: he opens the table, if his voice is here soon enough and nobody has drawn yet. */
export function hostOpens(table: Table, wanted: () => boolean) {
  const b = bus();
  const f = HOST[table.lang].base;
  if (!hostOn() || !b) return;
  const since = performance.now();
  void fetchTape(b, f).then((buf) => {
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

/** A card has landed: its name, and what to do. `after`: once 小姐 has said hers (rogueLadyVoice.ts), in seconds. */
export function hostCalls(rule: Rule, table: Table, cup: CupCall = "cup", after?: number) {
  const sting = stingOf(rule);
  if (rule.kind === "cup") return say(cup === "king" ? cup : `${cup}${table.custom ? "Pay" : ""}`, table, AFTER.king);
  const beside = NEIGHBOUR[rule.kind];
  if (beside) return say(`${beside}${table.custom ? "Pay" : ""}`, table, after ?? AFTER[sting ?? "tick"]);
  const f = HOST[table.lang];
  const known = [f.base, f.house, f.wc].some((part) => rule.id in part.lines);
  say(known ? rule.id : "own", table, after ?? AFTER[sting ?? rule.power ?? "tick"]);
}
