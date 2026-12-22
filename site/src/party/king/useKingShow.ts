import { useEffect, useMemo, useRef, useState } from "react";
import { reduced } from "../../lib/anim";
import { usePlayers } from "../../online/players";
import { useRoom } from "../../online/RoomContext";
import type { KingView } from "../../shared/protocol";
import type { Cue, Guest, Show } from "./Court";
import { colorsOf } from "./colors";
import { UNROLL } from "./Edict";
import { dress, letters } from "./who";

/** From everyone having looked: this long to beat the drum, then the crown comes down (ms). */
export const DRUM_MS = 3600;
/** and by then, whatever a phone was doing, it's on the throne */
const CROWN_MS = DRUM_MS + 9500;
const TOSS_MS = 5200;

export type Beat = "deal" | "drum" | "crown" | "order" | "call" | "toss";

/**
 * An online table's King's Game as one show: the server says which moment it is and when it began, and
 * every phone and the TV play it from there, so the crown lands everywhere at once. A phone that comes
 * late (or back from another app) finds things as they stand, not from the start.
 */
export function useKingShow(v: KingView, me: string | null) {
  const { now } = useRoom();
  const players = usePlayers();
  const colors = useMemo(() => colorsOf(players), [players]);
  const wears = useMemo(() => dress(players), [players]);
  const marks = useMemo(() => letters(players), [players]);
  const guests: Guest[] = useMemo(() => players.map((s) => ({ id: s.id, name: s.name, color: colors[s.id], wear: wears[s.id], letter: marks[s.id], away: !s.on })), [players, colors, wears, marks]);
  const colorOf = (id: string | null | undefined) => colors[id ?? ""];

  // when this moment began, as this phone sees it (an older server doesn't say: from now)
  const seen = useRef({ key: "", at: 0 });
  const key = `${v.phase}:${v.deal ?? v.round}:${v.at ?? ""}`;
  if (seen.current.key !== key) seen.current = { key, at: v.at || now() };
  const at = seen.current.at;

  const find = (): Beat => {
    if (v.phase === "deal") return "deal";
    const t = now() - at;
    if (v.phase === "crown") return t < DRUM_MS ? "drum" : t < DRUM_MS + 1200 ? "crown" : "order";
    if (v.revolt && now() - v.revolt.at < 1500) return "toss";
    return "call";
  };
  const [beat, setBeat] = useState<Beat>(find);
  const [found, setFound] = useState(false);
  const [landed, setLanded] = useState(false);
  const revoltAt = v.revolt?.at ?? 0;
  useEffect(() => {
    setBeat(find());
    setFound(false);
    if (v.phase !== "crown") return;
    const t = now() - at;
    const ids: number[] = [];
    if (t < DRUM_MS) ids.push(window.setTimeout(() => setBeat("crown"), DRUM_MS - t));
    // (should the stage never say it's done)
    if (t < CROWN_MS) ids.push(window.setTimeout(() => setBeat("order"), CROWN_MS - t));
    return () => ids.forEach((id) => window.clearTimeout(id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    if (!revoltAt || v.phase !== "command" || now() - revoltAt > 1500) return;
    setBeat("toss");
    const id = window.setTimeout(() => setBeat("call"), TOSS_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revoltAt]);
  useEffect(() => setLanded(false), [beat, key]);

  const called = useMemo(() => v.called ?? (v.cmd?.nums ?? []).map((n) => ({ n, id: v.stepped[String(n)] })).filter((c) => !!c.id), [v.called, v.cmd, v.stepped]);
  const king = v.king ?? "";
  // the slips in others' hands (mine is still up on this phone until I've put it away)
  const has = v.pulledIds.filter((id) => id !== me || v.ready.includes(id));
  const mineOut = !!me && v.inRound.includes(me) && !v.ready.includes(me);
  const show: Show =
    beat === "deal"
      ? { at: "cup", turn: mineOut ? me : null, has, total: v.slips ?? v.count + 1, gone: Object.values(v.slots ?? {}), key: `${v.deal ?? v.round}` }
      : beat === "drum"
        ? { at: "guess" }
        : beat === "crown"
          ? { at: "crown", king }
          : beat === "order"
            ? { at: "order", king }
            : beat === "toss" && v.revolt
              ? { at: "toss", king, rebel: v.revolt.who, wins: v.revolt.wins }
              : { at: "call", king, called, lag: me === king ? 0 : UNROLL };

  return {
    guests: guests.filter((g) => v.inRound.includes(g.id)),
    colorOf,
    show,
    beat,
    /** the lamps have found the ones called */
    found,
    /** the crown is down */
    landed,
    called,
    onDone: (w: Show["at"]) => {
      // (with motion reduced the crown's there at once: still time to read whose head it's on)
      if (w === "crown") window.setTimeout(() => setBeat((b) => (b === "crown" ? "order" : b)), reduced() ? 1600 : 0);
      else if (w === "call") setFound(true);
    },
    onCue: (c: Cue) => {
      if (c === "land" || c === "catch") setLanded(true);
    },
  };
}
