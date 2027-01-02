import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { reduced } from "../../lib/motion";
import { haptic } from "../../lib/sfx";
import { other, type Owner, type Team, type Turn } from "../../shared/passphrase/rules";
import type { PassphraseView } from "../../shared/protocol";
import { lastDay } from "./eve";
import * as sound from "./sound";
import { lineOf, neighbours, type Line } from "./who";

/** What the show needs to know of a game: the same whether it comes from the rooms server or is played on this phone. */
export type Scene = {
  phase: "call" | "rule" | "pick" | "cover" | "end";
  coop: boolean;
  night: boolean;
  team: Team;
  words: string[];
  shown: (Owner | null)[];
  turns: Turn[];
  waiting: Record<Team, number>;
  /** somebody is knocking */
  flipping: { i: number; at: number } | null;
  /** the window that has just been opened (`at`: when, or anything that is another number for each of them) */
  last: { i: number; what: Owner; at: number } | null;
  winner: Team | null;
  why: "found" | "killer" | null;
  /** somebody plays alone, and headquarters is their captain (Solo.tsx): what stands round the operation's name, and whether not one door was wrong */
  solo?: { top: string; says: string; clean: boolean };
};

/** A table of phones, as far as the show is concerned (null: they are still choosing teams). */
export const sceneOf = (v: PassphraseView): Scene | null =>
  v.phase === "setup" ? null : { phase: v.phase, coop: v.coop, night: !!v.night, team: v.team, words: v.words, shown: v.shown, turns: v.turns, waiting: v.waiting, flipping: v.flipping, last: v.last, winner: v.winner, why: v.why };

export type Show = {
  /** the lights are coming on, in a wave (0: they are on; otherwise 1 or 2, so that a second deal is another one) */
  deal: number;
  /** the operation's name is up */
  title: { coop: boolean; top?: string; says?: string; /** it stays up (the page before a game for one) */ stays?: boolean } | null;
  /** the blind that is going up now, with somebody behind it */
  fresh: number | null;
  /** the power is out */
  dark: boolean;
  beam: { key: number; team: Team } | null;
  bubble: { i: number; line: Line } | null;
  flights: { key: number; i: number; team: Team }[];
  /** found, and not in the van yet: the count over the van waits for them */
  onTheWay: Record<Team, number>;
  /** so many of them found in one go (two and more), and the last one's window */
  streak: { key: number; n: number; i: number; team: Team } | null;
  /** the last one who got down to the van (the fireworks go by it: Fireworks.tsx) */
  home: { key: number; team: Team; n: number } | null;
  /** the assassin has the whole screen */
  killer: boolean;
  setKiller: (on: boolean) => void;
};

/** How long a window that has just been opened has everybody's eyes (its neighbour has something to say). */
export const FRESH_MS = 2500;
/** When the agent jumps, and how long until the van. */
const JUMP_MS = 1150;
const FLIGHT_MS = 1800;
const TITLE_MS = 2500;
const NOBODY: Record<Team, number> = { red: 0, blue: 0 };

/** How long the last window of a game has the table to itself (the parachute, the blackout), before the end shows who was behind all the others. */
export function lookFor({ i, what }: { i: number; what: Owner }, turns: readonly Turn[]): number {
  if (what === "killer") return 4200;
  if (turns.some((c) => c.given === i || c.sham === i)) return 1500;
  return reduced() ? 1700 : JUMP_MS + FLIGHT_MS + 350;
}
/** And one that gives the turn away: until the blind is up. */
const GLANCE_MS = 700;

/**
 * A window says who is behind it, and nothing on the screen says so before the blind does: not the lamp of the other van, and
 * least of all the end of the game, which waits for the parachute or the blackout. Until then a screen goes on with the
 * table as it was (`as`: that table, with the one window open), and then comes the real one. `turn`: what is different when
 * the table has moved on. `looking`: it is such a moment, and there is nothing to press.
 */
export function useSeenFirst<T>(now: T, game: { over: boolean; table: string; turn: string; last: Scene["last"]; turns: readonly Turn[] } | null, as: (before: T) => T): { v: T; looking: boolean } {
  const before = useRef<{ v: T; table: string; turn: string; at: number | null } | null>(null);
  const until = useRef(0);
  const [, again] = useState(0);
  const was = before.current;
  // (a screen that comes in the middle has seen nothing before, and waits for nothing)
  const opened = !!game?.last && !!was && was.table === game.table && was.turn !== game.turn && was.at !== game.last.at;
  if (opened && !until.current) until.current = performance.now() + (game.over ? lookFor(game.last!, game.turns) : GLANCE_MS);
  const looking = opened && performance.now() < until.current;
  if (!looking) {
    before.current = game && { v: now, table: game.table, turn: game.turn, at: game.last?.at ?? null };
    until.current = 0;
  }
  useEffect(() => {
    if (!looking) return;
    const t = window.setTimeout(() => {
      until.current = 1;
      again((x) => x + 1);
    }, until.current - performance.now());
    return () => window.clearTimeout(t);
  }, [looking]);
  return { v: looking ? as(was!.v) : now, looking };
}

/** The same for a table of phones: what a screen shows of it. */
export const useSeen = (v: PassphraseView) =>
  useSeenFirst(v, v.phase === "setup" ? null : { over: v.phase === "end", table: v.words.join("|"), turn: `${v.phase} ${v.team}`, last: v.last, turns: v.turns }, (b) => ({
    ...b,
    up: v.up,
    shown: b.shown.map((x, i) => (i === v.last?.i ? v.last.what : x)),
    // (what a captain had in mind is for the end too)
    turns: v.turns.map(({ aim: _, ...c }) => c),
    waiting: v.waiting,
    last: v.last,
    flipping: null,
    votes: {},
  }));

/**
 * Everything that happens on the building, as it happens: the lights at the start, the knocks, the blind, who is behind it
 * and what they say, the parachute, the searchlight as the turn goes over, the blackout. `sounds`: this device makes them.
 * `lead`: it has the music and the voices too (the big screen, or without one the host's phone).
 */
export function useShow(v: Scene | null, { sounds, lead, zh, slow = null }: { sounds: boolean; lead: boolean; zh: boolean; /** what headquarters says about somebody who takes their time, or about the sand-glass (eve.ts) */ slow?: sound.Radio | null }): Show {
  const [deal, setDeal] = useState(0);
  const [title, setTitle] = useState<Show["title"]>(null);
  const [fresh, setFresh] = useState<number | null>(null);
  const [dark, setDark] = useState(false);
  const [beam, setBeam] = useState<Show["beam"]>(null);
  const [bubble, setBubble] = useState<Show["bubble"]>(null);
  const [flights, setFlights] = useState<Show["flights"]>([]);
  const [onTheWay, setOnTheWay] = useState<Show["onTheWay"]>(NOBODY);
  const [streak, setStreak] = useState<Show["streak"]>(null);
  const [home, setHome] = useState<Show["home"]>(null);
  const [killer, setKiller] = useState(false);
  const timers = useRef(new Set<number>());
  const later = (ms: number, f: () => void) => {
    const t = window.setTimeout(() => {
      timers.current.delete(t);
      f();
    }, ms);
    timers.current.add(t);
    return t;
  };
  useEffect(() => {
    const all = timers.current;
    return () => all.forEach((t) => window.clearTimeout(t));
  }, []);
  const ears = useRef({ sounds, lead, zh });
  ears.current = { sounds, lead, zh };
  const say = (line: Line | sound.Radio) => ears.current.sounds && ears.current.lead && sound.say(line, ears.current.zh ? "zh" : "en");
  useEffect(() => {
    if (sounds) sound.load(lead, zh ? "zh" : "en");
  }, [sounds, lead, zh]);

  /* ---- a new building */
  const table = v ? v.words.join("|") : "";
  /** the table this screen has been on since before it was dealt (undefined: it came in the middle) */
  const was = useRef<string | undefined>(undefined);
  const count = useRef(0);
  // (before anybody sees it: it was lit for one picture, and then dark)
  useLayoutEffect(() => {
    const before = was.current;
    was.current = table;
    if (!v || before === undefined || before === table || v.turns.length || v.phase !== "call") return;
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current.clear();
    setFresh(null);
    setBubble(null);
    setFlights([]);
    setOnTheWay(NOBODY);
    setDark(false);
    setBeam(null);
    setStreak(null);
    setHome(null);
    setKiller(false);
    setDeal((++count.current % 2) + 1);
    setTitle({ coop: v.coop, top: v.solo?.top, says: v.solo?.says });
    later(TITLE_MS, () => {
      setTitle(null);
      setDeal(0);
    });
    if (ears.current.sounds) sound.lights();
    later(900, () => say(v.solo ? "solo-go" : v.coop ? "go-coop" : v.team === "red" ? "go-red" : "go-blue"));
    // (the first time, and then now and again)
    if (lastDay() && count.current % 3 === 1) later(4600, () => say("new-year"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table, v?.phase === "call"]);

  /* ---- somebody knocks */
  const at = v?.flipping?.i ?? null;
  useEffect(() => {
    if (at === null) return;
    haptic([18, 130, 18, 130, 18]);
    if (!ears.current.sounds) return;
    return sound.knock();
  }, [at]);

  /* ---- and the blind goes up */
  const last = v?.last ?? null;
  const seen = useRef<number | null>(last?.at ?? null);
  /** until when a window has everybody's eyes: what comes next waits for it */
  const busy = useRef(0);
  useLayoutEffect(() => {
    if (!v || !last || last.at === seen.current) {
      if (!last) seen.current = null;
      return;
    }
    seen.current = last.at;
    setStreak(null);
    const { i, what } = last;
    const turn = [...v.turns].reverse().find((c) => c.hits.includes(i) || c.miss === i || c.given === i || c.sham === i);
    const covered = turn && (turn.given === i || turn.sham === i);
    const team = turn?.team ?? v.team;
    busy.current = performance.now() + (covered ? 900 : FRESH_MS);
    setFresh(i);
    setBubble(null);
    const { sounds: on } = ears.current;
    if (on) sound.blind();
    later(FRESH_MS, () => setFresh((f) => (f === i ? null : f)));
    if (what === "killer") {
      haptic([60, 50, 120, 60, 200]);
      if (on) sound.blackout();
      later(120, () => setDark(true));
      later(850, () => setKiller(true));
      const line = lineOf({ what, team, i, words: v.words, shown: v.shown });
      later(1300, () => say(line));
      later(4300, () => setDark(false));
      return;
    }
    if (covered) {
      later(700, () => setFresh((f) => (f === i ? null : f)));
      return;
    }
    const who = what === "civil" ? neighbours({ words: v.words, shown: v.shown, turns: v.turns, night: v.night }).get(i) : undefined;
    const line = lineOf({ what, team, i, who, words: v.words, shown: v.shown });
    later(380, () => {
      setBubble({ i, line });
      say(line);
    });
    later(FRESH_MS, () => setBubble((b) => (b?.i === i ? null : b)));
    const n = turn?.hits.length ?? 1;
    if (what === team) {
      haptic([10, 30, 14]);
      if (on) later(300, () => sound.found(n));
      // (as the agent jumps: what they had to say has been read by then)
      if (n > 1) {
        later(JUMP_MS + 60, () => {
          setStreak({ key: last.at, n, i, team });
          haptic(Array.from({ length: Math.min(n, 5) * 2 - 1 }, (_, k) => (k % 2 ? 40 : 22)));
          if (ears.current.sounds) sound.streak(n);
          if (n > 2) later(500, () => say(n > 3 ? "streak-4" : "streak-3"));
        });
        later(JUMP_MS + 2060, () => setStreak((s) => (s?.key === last.at ? null : s)));
      }
    } else {
      haptic(40);
      if (on) later(300, () => (what === "civil" ? sound.nobody() : sound.theirs()));
    }
    if (what !== "civil" && !reduced()) {
      const key = last.at;
      const all = (by: number) => setOnTheWay((n) => ({ ...n, [what]: Math.max(0, n[what] + by) }));
      all(1);
      later(JUMP_MS, () => {
        setFlights((f) => [...f, { key, i, team: what }]);
        if (ears.current.sounds) sound.jump();
      });
      later(JUMP_MS + FLIGHT_MS - 150, () => {
        all(-1);
        setHome({ key, team: what, n: what === team ? n : 0 });
        if (ears.current.sounds) sound.landed();
      });
      later(JUMP_MS + FLIGHT_MS, () => setFlights((f) => f.filter((x) => x.key !== key)));
    }
    if (what !== "civil" && v.waiting[what] === 1) later(FRESH_MS + 300, () => say(what === "red" ? "one-red" : "one-blue"));
    // (once for each window)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last?.at]);

  /* ---- a clue goes out */
  const turns = v?.turns.length ?? 0;
  const said = useRef(turns);
  useEffect(() => {
    const c = v?.turns[turns - 1];
    if (turns > said.current && c && !c.quiet && ears.current.sounds) sound.telegraph(c.word || "sos");
    said.current = turns;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turns]);

  /* ---- the turn goes over */
  const up = v && v.phase !== "end" ? v.team : null;
  const fouls = v?.turns.filter((c) => c.foul).length ?? 0;
  const had = useRef({ up, fouls });
  useEffect(() => {
    const before = had.current;
    had.current = { up, fouls };
    if (!up || !v || !before.up || before.up === up || !v.turns.length) return;
    const fouled = fouls > before.fouls;
    if (fouled && ears.current.sounds) sound.foul();
    if (fouled) say("foul");
    const wait = Math.max(120, busy.current - performance.now() + 150);
    later(wait, () => {
      setBeam({ key: performance.now(), team: up });
      if (ears.current.sounds) sound.sweep();
      if (!fouled) say(up === "red" ? "turn-red" : "turn-blue");
    });
    later(wait + 1500, () => setBeam(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [up]);

  /* ---- headquarters gets impatient, or somebody else does and turns the sand-glass over */
  useEffect(() => {
    if (slow !== "glass-on") return void (slow && say(slow));
    haptic([14, 220, 30]);
    if (ears.current.sounds) sound.glass();
    later(620, () => say(slow));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slow]);

  /* ---- the end */
  const over = v?.phase === "end";
  const wasOver = useRef(over);
  useEffect(() => {
    if (over && !wasOver.current && v) {
      const good = !v.coop || v.winner === "red";
      later(250, () => {
        if (ears.current.sounds) (good ? sound.won : sound.lost)();
        later(good ? 1500 : 900, () => say(!good ? "fail" : v.solo?.clean ? "solo-ace" : v.coop ? "win-coop" : v.winner === "red" ? "win-red" : "win-blue"));
      });
    }
    wasOver.current = over;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);

  /* ---- the band: quiet while a captain thinks, drums while a team decides, a heartbeat when it is nearly over */
  const [after, setAfter] = useState(false);
  useEffect(() => {
    if (!over) return setAfter(false);
    const t = window.setTimeout(() => setAfter(true), 9000);
    return () => window.clearTimeout(t);
  }, [over]);
  // (alone, somebody thinks until they have found the first one)
  const alone = !!v?.solo && !v.turns[v.turns.length - 1]?.hits.length;
  const mood = !v ? null : v.phase === "end" ? (after ? "after" : "end") : v.waiting[v.team] <= 2 || v.waiting[other(v.team)] <= 1 ? "close" : v.phase === "pick" && !alone ? "go" : "think";
  const night = !!v?.night;
  sound.useScore({ on: sounds && lead && !!v, mood: mood ?? "think", night, dark });

  return { deal, title, fresh, dark, beam, bubble, flights, onTheWay: over ? NOBODY : onTheWay, streak: over ? null : streak, home, killer, setKiller };
}
