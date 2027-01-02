import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { reduced } from "../../lib/motion";
import type { Reaction, SeatView } from "../../shared/protocol";
import { FEEL_NAMES } from "../../shared/loud";
import { useStore } from "../../store";
import { useRoomEvent } from "../RoomContext";
import { useReactionLabel } from "../reactions";
import type { Mood } from "./Guest";
import { seating, toward } from "./layout";
import type { Crowd } from "./RoundTable";

export const FEELS: Record<Reaction, Mood> = { cheers: "toast", nice: "love", haha: "laugh", drink: "drink" };

/**
 * What everyone at the table is up to: a face for what just happened to them, a word over their head,
 * and now and then a glance at a neighbour. The same on every phone and on the TV, from the table's events.
 */
export function useCrowd(seats: SeatView[], host: string, stool: boolean, known?: readonly string[]) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const label = useReactionLabel();
  const [crowd, setCrowd] = useState<Crowd>({ moods: {}, says: {}, pokes: {} });
  const timers = useRef(new Map<string, number>()).current;
  const said = useRef(0);
  const sits = known?.join();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const { order, at } = useMemo(() => seating(seats, host, stool, known), [seats, host, stool, sits]);
  const table = useRef({ order, at, moods: crowd.moods });
  table.current = { order, at, moods: crowd.moods };

  const later = useCallback(
    (key: string, ms: number, fn: () => void) => {
      window.clearTimeout(timers.get(key));
      timers.set(
        key,
        window.setTimeout(() => {
          timers.delete(key);
          fn();
        }, ms),
      );
    },
    [timers],
  );
  useEffect(() => () => timers.forEach((id) => window.clearTimeout(id)), [timers]);

  /** a face for a while, then their own again */
  const feel = useCallback(
    (id: string, mood: Mood, ms = 1300) => {
      setCrowd((c) => ({ ...c, moods: { ...c.moods, [id]: mood } }));
      later(`m:${id}`, ms, () =>
        setCrowd((c) => {
          const { [id]: _, ...moods } = c.moods;
          return { ...c, moods };
        }),
      );
    },
    [later],
  );
  const say = useCallback(
    (id: string, text: string, tone = "plain", ms = 2150) => {
      const n = ++said.current;
      setCrowd((c) => ({ ...c, says: { ...c.says, [id]: { n, text, tone } } }));
      later(`s:${id}`, ms, () =>
        setCrowd((c) => {
          const { [id]: _, ...says } = c.says;
          return { ...c, says };
        }),
      );
    },
    [later],
  );
  const poke = useCallback(
    (id: string) => {
      setCrowd((c) => ({ ...c, pokes: { ...c.pokes, [id]: (c.pokes[id] ?? 0) + 1 } }));
      feel(id, "squeeze", 620);
    },
    [feel],
  );
  /** arms up one after another, round the table from the left */
  const wave = useCallback(() => {
    const { order, at } = table.current;
    [...order]
      .filter((s) => s.on)
      .sort((a, b) => (at.get(a.id)?.x ?? 0) - (at.get(b.id)?.x ?? 0))
      .forEach((s, i) => later(`w:${s.id}`, i * 70, () => feel(s.id, "cheer", 1250)));
  }, [feel, later]);

  useRoomEvent((e) => {
    if (e.k === "react") {
      say(e.pid, label(e.r), e.r);
      feel(e.pid, FEELS[e.r], 1500);
    } else if (e.k === "feel") {
      say(e.pid, FEEL_NAMES[e.f][lang], "drink", 1900);
    } else if (e.k === "poke") {
      poke(e.pid);
      say(e.by, zh ? "拍一拍" : "Boop!");
    } else if (e.k === "spin" && e.scope === "lobby" && e.by !== host) {
      // (the table turns to it by itself: whose doing that is)
      feel(e.by, "cheer", 1700);
      say(e.by, zh ? "想玩这个" : "This one!", "nice");
    } else if (e.k === "join") {
      // (after they have landed)
      later(`j:${e.pid}`, 620, () => {
        feel(e.pid, "wave", 1900);
        say(e.pid, zh ? "我来了" : "Hi!");
        const x = table.current.at.get(e.pid)?.x ?? 0;
        for (const s of table.current.order) if (s.id !== e.pid && s.on && !table.current.moods[s.id]) feel(s.id, toward(table.current.at.get(s.id)?.x ?? 0, x), 1100);
      });
    } else if (e.k === "host") {
      feel(e.pid, "cheer", 1800);
    } else if (e.k === "seated") {
      // (once they have walked to where they really sit)
      later("seated", 700, wave);
    }
  });

  // nobody sits like a photograph: every few seconds someone glances at a neighbour
  useEffect(() => {
    if (reduced()) return;
    let id = 0;
    const glance = () => {
      const { order, moods } = table.current;
      const idle = order.filter((s) => s.on && !moods[s.id]);
      if (idle.length && !document.hidden) feel(idle[Math.floor(Math.random() * idle.length)].id, Math.random() < 0.5 ? "left" : "right", 900);
      id = window.setTimeout(glance, 1900 + Math.random() * 2600);
    };
    id = window.setTimeout(glance, 2600);
    return () => window.clearTimeout(id);
  }, [feel]);

  return { crowd, feel, say, poke, wave };
}
