/**
 * 流氓十三张 online, as every screen shows it (Dec 22): the same round table, deck and card as on one
 * phone, worked out here from what the room says, for the phones (NetRogue.tsx) and the big screen
 * (TvRogue.tsx) alike. The room deals and decides; this only says who sits where and in what colour,
 * whether the card is still up in front of the table, whose turn that leaves it at, and how
 * everyone looks.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { POWER_RANK, RANKS, ROGUE_MS, ruleFor, type Card, type House, type Power, type Rank, type Rule } from "../../data/rogue13";
import type { Mood } from "../../games/rogueArt";
import type { Person } from "../../games/rogueLog";
import type { TableSeat } from "../../games/rogueTable";
import type { RogueView, SeatView } from "../../shared/protocol";
import { useRoom } from "../RoomContext";
import { tableColors } from "./rogueColors";

const NO_HOUSE: House = {};
/** A fresh deck: the pile comes back and the deck is shuffled before its first card comes up. */
const RIFFLE_MS = 1050;
/** A card that is kept, or that asks its drawer to pick somebody, is read for this long before it goes. */
const KEEP_MS = 2700;
const PICK_MS = 2000;

/** The cards whose rule already says who pays. */
export const tells = (r: Rule) => ["self-sip", "self-full", "left", "right", "sides", "all"].includes(r.kind);

export function useOnlineTable(v: RogueView, players: readonly SeatView[], custom: boolean) {
  const { now } = useRoom();
  const house = v.house ?? NO_HOUSE;

  /* ---------------- who sits where, and in what colour ---------------- */
  const key = players.map((p) => `${p.id}${p.uid ?? ""}${p.ac ?? ""}`).join();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const colors = useMemo(() => tableColors(players), [key]);
  const orderKey = (v.order ?? []).join();
  const sat = useMemo(() => {
    const order = v.order ?? [];
    return [...order.map((id) => players.find((p) => p.id === id)).filter((p): p is SeatView => !!p), ...players.filter((p) => !order.includes(p.id))];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [players, orderKey]);
  const beside = (id: string | null, by: 1 | -1) => {
    const i = sat.findIndex((p) => p.id === id);
    return i < 0 ? null : (sat[(i + by + sat.length) % sat.length]?.id ?? null);
  };

  /* ---------------- the card: up in front of the table, or gone back to it ---------------- */
  const cardKey = v.card ? `${v.deck ?? 1}-${v.left}-${v.card.rank}${v.card.suit}` : "";
  // (a screen that opens on a card already over with finds it on the pile)
  const [gone, setGone] = useState(v.phase === "done" ? cardKey : "");
  const seen = useRef(cardKey);
  const [riffling, setRiffling] = useState("");
  useEffect(() => {
    if (!cardKey || cardKey === seen.current) return;
    seen.current = cardKey;
    if (!v.reshuffled) return;
    setRiffling(cardKey);
    const id = window.setTimeout(() => setRiffling(""), RIFFLE_MS);
    return () => window.clearTimeout(id);
    // (a fresh deck's first card is what starts this)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardKey]);
  const shuffling = !!cardKey && (riffling === cardKey || (v.reshuffled && seen.current !== cardKey));
  const rule = v.card ? ruleFor(v.card.rank, house) : null;
  const kind = rule?.kind;
  const up = !!v.card && gone !== cardKey && !shuffling;
  const opens = v.grab?.opens ?? 0;
  useEffect(() => {
    if (!up || !rule) return;
    let ms: number;
    if (v.phase === "garden" || v.phase === "sevens") ms = 0;
    else if (v.phase === "grab") ms = opens - now();
    else if (tells(rule)) ms = ROGUE_MS.told;
    else if (kind === "hold") ms = KEEP_MS;
    else if (v.phase === "done") ms = 0;
    else if (kind === "pick") ms = PICK_MS;
    else return;
    const id = window.setTimeout(() => setGone(cardKey), Math.max(0, ms));
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [up, cardKey, v.phase, opens]);
  /** Its drawer has read it: it needn't wait. */
  const letGo = useCallback(() => setGone(cardKey), [cardKey]);

  /** Whose draw it is (once a card is done with, the next player's, who needn't wait for anyone). */
  const upNext = v.phase === "draw" ? v.turn : beside(v.drawer, 1);
  const idle = !up && !shuffling && (v.phase === "draw" || v.phase === "done");
  const light = up || shuffling ? v.drawer : v.phase === "garden" ? (v.garden?.speaker ?? null) : v.phase === "sevens" ? (v.sevens?.speaker ?? null) : v.phase === "grab" ? null : idle ? upNext : v.drawer;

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
        if (!custom) timers.current.push(window.setTimeout(() => feel(hit, "drink", 7000), 900));
      }
      return to;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tallyKey, waiting]);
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

  return { house, rule, cardKey, up, shuffling, letGo, idle, upNext, light, held, pile, seats, people, sat, colors, faces, marks, said, tally, beside, lit: up && v.card ? (v.card.rank as Rank) : null };
}
