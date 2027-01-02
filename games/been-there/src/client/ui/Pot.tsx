// 休息室奖池 · The lounge's pot (engine/fortune.ts) on the page: what this screen shows of it and when, a chip that
// says it's in reach, and the call as somebody takes it. The heap itself is the board's (world3d/pot.ts; without
// the 3D board art/RoundBoard.tsx).
import { useEffect, useRef, useState } from "preact/hooks";
import { BOARD_SIZE, LOUNGE, potOf } from "../../engine";
import type { RoomView } from "../../room/protocol";
import { BUZZ, buzz } from "../controls";
import { money, t } from "../i18n";
import { sfx } from "../sound";
import { serverNow } from "../store";
import { seatName } from "./common";
import { useHeld, useRerenderAt } from "./held";
import { moveInPlay } from "./ridePlan";
import { spot } from "./spot";

/** The last time it was taken: the event's id in the feed (0: not that the feed still knows). */
function lastTaken(v: RoomView): number {
  for (let i = v.feed.length - 1; i >= 0; i--) {
    const f = v.feed[i];
    if (f.t === "game" && f.e.t === "pot") return f.id;
  }
  return 0;
}

/** What lies at the lounge as this screen shows it, and the last time it was taken: a move's share of it comes once
 * its token is down. Null: this game has none. */
export function usePot(v: RoomView): { amount: number; took: number } | null {
  const s = v.game?.s;
  const hold = moveInPlay(v)?.ready ?? 0;
  const amount = useHeld(s?.cfg.pot ? potOf(s) : 0, hold);
  const took = useHeld(lastTaken(v), hold);
  return s?.cfg.pot ? { amount, took } : null;
}

/** How long the chip stays after the pot has grown (ms). */
const GREW_MS = 5000;
/** As far as a throw goes. */
const REACH = { least: 2, most: 12 };

/** What lies there, in the row under the top bar: while this phone is about to throw and it's in reach, how many spaces
 * on; and for a moment as it grows. Tapped, the map shows where it is. */
export function PotChip({ v }: { v: RoomView }) {
  const s = v.game!.s;
  const pot = usePot(v);
  const was = useRef(pot?.amount ?? 0);
  const grew = useRef(0);
  const amount = pot?.amount ?? 0;
  if (amount !== was.current) {
    if (amount > was.current) grew.current = serverNow() + GREW_MS;
    was.current = amount;
  }
  useRerenderAt(grew.current);
  if (!pot) return null;
  const pd = s.pending;
  const at = pd?.k === "roll" && v.you.seats.includes(pd.who) ? s.ps[pd.who].pos : null;
  const ahead = at === null ? 0 : (LOUNGE - at + BOARD_SIZE) % BOARD_SIZE;
  const near = ahead >= REACH.least && ahead <= REACH.most;
  if (!near && serverNow() >= grew.current) return null;
  return (
    <button type="button" class="inforce-chip pot" onClick={() => spot([LOUNGE])}>
      <i class="coin" aria-hidden="true" />
      <b class="num">{money(amount)}</b>
      <span>{near ? t("potAhead", { n: ahead }) : t("potGrew")}</span>
    </button>
  );
}

/** It's taken, called out as the coins fly: on the phone of whoever took it, and on the big screen. */
export function PotCall({ v, big }: { v: RoomView; big?: boolean }) {
  const last = v.feed[v.feed.length - 1]?.id ?? 0;
  const seen = useRef(last);
  const timers = useRef<number[]>([]);
  const [on, setOn] = useState<{ id: number; p: number; amount: number } | null>(null);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    const from = seen.current;
    seen.current = last;
    for (const f of v.feed) {
      if (f.id <= from || f.t !== "game" || f.e.t !== "pot" || serverNow() - f.at > 5000) continue;
      const { p, amount } = f.e;
      const mine = v.you.seats.includes(p);
      if (!mine && !big) continue;
      const wait = Math.max(0, (moveInPlay(v)?.ready ?? 0) - serverNow());
      timers.current.push(
        window.setTimeout(() => {
          setOn({ id: f.id, p, amount });
          sfx.pot(amount);
          if (mine) buzz(BUZZ.buy);
        }, wait),
        window.setTimeout(() => setOn((x) => (x?.id === f.id ? null : x)), wait + 2500),
      );
    }
  }, [last]);
  if (!on) return null;
  return (
    <div class="claim-call pot-call" key={on.id} aria-hidden="true">
      <b>{big ? `${seatName(v, on.p)} · ${t("potTaken")}` : t("potTaken")}</b>
      <span class="num">+{money(on.amount)}</span>
    </div>
  );
}
