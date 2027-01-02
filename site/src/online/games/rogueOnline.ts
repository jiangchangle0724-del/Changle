/**
 * 流氓十三张 online, as every screen shows it (Dec 22): the same round table, deck and card as on one
 * phone, worked out here from what the room says, for the phones (NetRogue.tsx) and the big screen
 * (TvRogue.tsx) alike. The room deals and decides; this only says who sits where and in what colour,
 * whether the card is still up in front of the table, whose turn that leaves it at, and how
 * everyone looks.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cupNow, hasCup, KING, paceOf, POWER_RANK, RANKS, ruleFor, type Card, type House, type Power, type Rank, type Rule } from "../../data/rogue13";
import type { Mood } from "../../games/rogueArt";
import { TURN_MS } from "../../games/rogueBig";
import { cupCall, hostCalls, hostSays, hushHost, useHost, warmHost, type Table } from "../../games/rogueHost";
import { ladyHello, warmLady } from "../../games/rogueLadyVoice";
import { playPower, playSting, stingOf } from "../../games/rogueSounds";
import type { Person } from "../../games/rogueLog";
import type { TrioOf } from "../../games/rogueTrio";
import type { TableSeat } from "../../games/rogueTable";
import type { RogueView, SeatView } from "../../shared/protocol";
import { useReached, useRoom } from "../RoomContext";
import { tableColors } from "./rogueColors";

const NO_HOUSE: House = {};
/** A fresh deck: the pile comes back and the deck is shuffled before its first card comes up. */
const RIFFLE_MS = 1050;

/** The card's moment, on every screen that sounds (`on`): its power's cue or its kind's sting, as it lands. */
export function useCardSting({ up, rule, cardKey }: ReturnType<typeof useOnlineTable>, on = true) {
  const openedOn = useRef(cardKey);
  useEffect(() => {
    if (!on || !up || !rule || cardKey === openedOn.current) return;
    // (小姐's hello is the host's screen's to say: below)
    if (rule.power === "buddy") return;
    const sting = stingOf(rule);
    const id = window.setTimeout(() => (rule.power ? playPower(rule.power) : sting && playSting(sting)), TURN_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [up, cardKey]);
}

/**
 * The host's voice at a table online (games/rogueHost.ts): `speaks` says which moments are this screen's
 * to call, so that one screen speaks and not all of them at once.
 */
export function useHostOnline(v: RogueView, tb: ReturnType<typeof useOnlineTable>, table: Table, speaks: { card: boolean; power: boolean; deck: boolean }) {
  const { house, rule, up, shuffling, cardKey } = tb;
  const { now } = useRoom();
  const any = speaks.card || speaks.power || speaks.deck;
  const host = useHost();
  useEffect(() => {
    if (any && host) warmHost(table, house);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [any, host, table.lang, table.custom, house]);
  useEffect(() => {
    if (any) warmLady(table.lang, "hi");
  }, [any, table.lang]);
  useEffect(() => hushHost, []);
  // a card lands (not the one that was up when this screen opened)
  const opened = useRef(cardKey);
  useEffect(() => {
    if (!up || !rule || cardKey === opened.current || !speaks.card) return;
    // (小姐 says hello for the 2, and he waits until she has)
    const id = window.setTimeout(() => hostCalls(rule, table, cupCall(tb.kings, v.cup ?? 0), rule.power === "buddy" ? ladyHello(table) : undefined), TURN_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [up, cardKey]);
  // the race is on
  const opens = v.phase === "grab" ? (v.grab?.opens ?? 0) : 0;
  useEffect(() => {
    const ms = opens - now();
    if (!opens || !speaks.card || ms < 0) return;
    const id = window.setTimeout(() => hostSays("go", table), ms);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opens]);
  // the camera and the nose stop the table
  const stop = v.interrupt?.kind === "nose" ? "noses" : v.interrupt?.kind === "camera" && v.interrupt.phase === "freeze" ? "freeze" : null;
  useEffect(() => {
    if (stop && speaks.power) hostSays(stop, table);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stop]);
  // a deck runs out, and the next one is shuffled
  const out = v.left === 0 && tb.idle;
  const was = useRef({ out, shuffling });
  useEffect(() => {
    const before = was.current;
    was.current = { out, shuffling };
    if (!speaks.deck) return;
    if (out && !before.out) hostSays("out", table, 0.35);
    else if (before.shuffling && !shuffling) hostSays("fresh", table);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [out, shuffling]);
}

/** The cards whose rule already says who pays. */
export const tells = (r: Rule) => ["self-sip", "self-full", "left", "right", "sides", "all", "cup"].includes(r.kind);

export function useOnlineTable(v: RogueView, players: readonly SeatView[], custom: boolean) {
  const { now, room } = useRoom();
  const house = v.house ?? NO_HOUSE;
  const pace = paceOf(v.slow);

  /* ---------------- who sits where, and in what colour ---------------- */
  const key = players.map((p) => `${p.id}${p.uid ?? ""}${p.ac ?? ""}${p.c ?? ""}`).join();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const colors = useMemo(() => tableColors(players), [key]);
  const orderKey = (v.order ?? []).join();
  const sat = useMemo(() => {
    const order = v.order ?? [];
    return [...order.map((id) => players.find((p) => p.id === id)).filter((p): p is SeatView => !!p), ...players.filter((p) => !order.includes(p.id))];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [players, orderKey]);
  /** Who sits next to `id`, after them or before: a phone that is away is passed over, as the room does it. */
  const beside = (id: string | null, by: 1 | -1) => {
    const i = sat.findIndex((p) => p.id === id);
    if (i < 0) return null;
    const some = sat.some((p) => p.on);
    for (let k = 1; k < sat.length; k++) {
      const p = sat[(i + by * k + sat.length) % sat.length];
      if (p.on || !some) return p.id;
    }
    return id;
  };

  /* ---------------- the card: up in front of the table, or gone back to it ---------------- */
  const cardKey = v.card ? `${v.deck ?? 1}-${v.left}-${v.card.rank}${v.card.suit}` : "";
  // (a screen that opens on a card already over with finds it on the pile)
  const [gone, setGone] = useState(v.phase === "done" ? cardKey : "");
  // a new deck is shuffled on the table first, and its first card waits for that
  const deck = v.deck ?? 1;
  const seen = useRef(deck);
  const [riffling, setRiffling] = useState(false);
  useEffect(() => {
    if (deck === seen.current) return;
    seen.current = deck;
    setRiffling(true);
    const id = window.setTimeout(() => setRiffling(false), RIFFLE_MS);
    return () => window.clearTimeout(id);
  }, [deck]);
  const shuffling = riffling || seen.current !== deck;
  const rule = v.card ? ruleFor(v.card.rank, house) : null;
  const kind = rule?.kind;
  const up = !!v.card && gone !== cardKey && !shuffling;
  const opens = v.grab?.opens ?? 0;
  useEffect(() => {
    if (!up || !rule) return;
    let ms: number;
    if (v.phase === "garden" || v.phase === "sevens") ms = 0;
    else if (v.phase === "grab") ms = opens - now();
    else if (tells(rule)) ms = pace.told;
    else if (kind === "hold") ms = pace.keep;
    else if (v.phase === "done") ms = 0;
    else if (kind === "pick") ms = pace.pick;
    else return;
    const id = window.setTimeout(() => setGone(cardKey), Math.max(0, ms));
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [up, cardKey, v.phase, opens]);
  /** Its drawer has read it: it needn't wait. */
  const letGo = useCallback(() => setGone(cardKey), [cardKey]);

  /** Whose draw it is (once a card is done with, the next player's, who needn't wait for anyone): the room says. */
  const upNext = v.next ?? (v.phase === "draw" ? v.turn : beside(v.drawer, 1));
  /** 上家, 下家: the card is about whoever came before its drawer, or comes after them: who they are, and whom it lands on (the room's word, not this screen's guess). */
  const about = kind === "left" || kind === "right" || kind === "sides";
  const hit = about ? (v.log?.[v.log.length - 1]?.hit ?? []) : [];
  const trio: TrioOf | null =
    about && v.drawer
      ? {
          before: (kind === "left" && hit[0]) || beside(v.drawer, -1) || v.drawer,
          drawer: v.drawer,
          after: (kind === "right" && hit[0]) || beside(v.drawer, 1) || v.drawer,
          hit: kind === "left" ? "before" : kind === "right" ? "after" : "both",
        }
      : null;
  /** 慢慢来: nobody draws until they have drunk. Who still has to, once their stamp has landed (until it is time, or they have). */
  const waited = useReached(v.rest?.until ?? null);
  const resting = !!v.rest?.who.length && !waited;
  const still = !up && !shuffling && (v.phase === "draw" || v.phase === "done");
  /** They are drinking, and the table is watching. */
  const drinking = still && resting ? v.rest!.who : null;
  const idle = still && !resting && !room?.line;
  const light = up || shuffling ? v.drawer : v.phase === "garden" ? (v.garden?.speaker ?? null) : v.phase === "sevens" ? (v.sevens?.speaker ?? null) : v.phase === "grab" ? null : drinking ? (drinking.length === 1 ? drinking[0] : null) : idle ? upNext : v.drawer;

  /* ---------------- what everyone is keeping ---------------- */
  const holdersKey = JSON.stringify(v.holders) + v.wcUsed + JSON.stringify(v.used ?? {}) + JSON.stringify(house);
  const held = useMemo(
    () =>
      (Object.keys(POWER_RANK) as Power[])
        .filter((p) => v.holders[p] && ruleFor(POWER_RANK[p], house).power === p)
        .map((power) => ({ power, rank: POWER_RANK[power], who: v.holders[power]!, used: power === "wc" ? v.wcUsed : power === "camera" || power === "nose" ? !!v.used?.[power] : false }))
        .sort((a, b) => RANKS.indexOf(a.rank) - RANKS.indexOf(b.rank))
        // (the one just drawn is still up in front of the table)
        .filter((h) => !((up || shuffling) && kind === "hold" && h.rank === v.card?.rank)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [holdersKey, up, shuffling, cardKey],
  );
  const pile: Card[] = useMemo(() => {
    const log = v.log ?? [];
    const kept = new Set(held.map((h) => log.map((l) => l.rank).lastIndexOf(h.rank)));
    if (shuffling) return [];
    return log.filter((_, i) => !kept.has(i) && !(up && i === log.length - 1));
  }, [v.log, held, up, shuffling]);

  /* ---------------- how often it has landed on each, once the table has seen it land ---------------- */
  const [tally, setTally] = useState<Record<string, number>>(v.tally ?? {});
  const [moods, setMoods] = useState<Record<string, Mood | undefined>>({});
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);
  const feel = useCallback((ids: string[], mood: Mood, ms: number) => {
    if (!ids.length) return;
    setMoods((m) => ({ ...m, ...Object.fromEntries(ids.map((id) => [id, mood])) }));
    timers.current.push(window.setTimeout(() => setMoods((m) => Object.fromEntries(Object.entries(m).filter(([id, x]) => !(ids.includes(id) && x === mood)))), ms));
  }, []);
  const tallyKey = JSON.stringify(v.tally ?? {});
  const waiting = (up || shuffling) && !!rule && tells(rule);
  useEffect(() => {
    if (waiting) return;
    const to = v.tally ?? {};
    setTally((was) => {
      const hit = Object.keys(to).filter((id) => to[id] > (was[id] ?? 0));
      if (hit.length) {
        feel(hit, "wow", 900);
        // (国王杯: the deck's last king has all of the cup; whoever a card before it landed on has their own glass)
        const whole = kind === "cup" ? (v.log?.[v.log.length - 1]?.hit ?? []) : [];
        if (!custom)
          timers.current.push(
            window.setTimeout(() => {
              feel(hit.filter((id) => whole.includes(id)), "cup", 7000);
              feel(hit.filter((id) => !whole.includes(id)), "drink", 7000);
            }, 900),
          );
      }
      return to;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tallyKey, waiting]);
  // 国王杯: what is in the cup, as far as the table has seen (a king that is up hasn't poured yet), and how many kings are still to come
  const kings = v.stock?.[KING] ?? 0;
  const cup = hasCup(house) ? cupNow(v.cup ?? 0, kings, waiting && v.card?.rank === "K") : null;
  const nose = v.interrupt?.kind === "nose" ? v.interrupt : null;
  const faces: Record<string, Mood | undefined> = { ...moods };
  if (nose) for (const p of sat) faces[p.id] = nose.tapped.includes(p.id) ? "nose" : p.id === nose.by ? "cheer" : "wow";
  if (v.phase === "grab" && v.grab && !up) for (const id of Object.keys(v.grab.claimed)) faces[id] = "cheer";

  const seatsKey = sat.map((p) => `${p.id}${p.name}${p.on}`).join() + holdersKey + JSON.stringify(tally) + (v.kings ?? []).join() + held.map((h) => h.power).join();
  const seats: TableSeat[] = useMemo(
    () =>
      sat.map((p) => ({
        id: p.id,
        name: p.name,
        color: colors[p.id] ?? 0,
        drinks: tally[p.id] ?? 0,
        away: !p.on,
        crown: (v.kings ?? []).includes(p.id),
        powers: held.filter((h) => h.who === p.id).map(({ power, rank, used }) => ({ power, rank, used })),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [seatsKey, colors],
  );
  const people: Person[] = useMemo(() => sat.map((p) => ({ id: p.id, name: p.name, color: colors[p.id] ?? 0, n: tally[p.id] ?? 0 })), [sat, colors, tally]);

  /** What each has just said or grabbed, over their head. */
  const marks: Record<string, ReactNode | undefined> = {};
  if (v.phase === "grab" && v.grab && !up) for (const [id, n] of Object.entries(v.grab.claimed)) marks[id] = n;
  const said = v.phase === "sevens" ? v.sevens?.log[v.sevens.log.length - 1] : undefined;

  /** How many people draw before `id` does (0: they are up now), passing over phones that are away. */
  const turnsTo = (id: string) => {
    let who: string | null = upNext;
    for (let k = 0; who && k < sat.length; k++, who = beside(who, 1)) if (who === id) return k;
    return null;
  };

  return { house, rule, pace, cardKey, up, shuffling, letGo, idle, still, drinking, upNext, turnsTo, trio, light, held, pile, seats, people, sat, colors, faces, marks, said, tally, beside, kings, cup, lit: up && v.card ? (v.card.rank as Rank) : null };
}
