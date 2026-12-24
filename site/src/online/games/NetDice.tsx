import { useEffect, useRef } from "react";
import { UI } from "../../i18n";
import { DrinkButton, useDice } from "../../games/dice/useDice";
import { tossed } from "../../games/dice/Stage";
import type { Sip } from "../../games/dice/useTable";
import { rulesOf } from "../../games/dice/words";
import type { DiceFling, DiceView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { NetFrame } from "../NetFrame";
import { useOwnStamp } from "../ownStamp";
import { playersOf } from "../players";
import { useRoom, useRoomEvent } from "../RoomContext";
import { SeatPicker, useYourTurn } from "./common";

/**
 * 七八九 with everyone on their own phone: the very table one phone shows (games/dice/useDice.tsx), the
 * same throw on every screen, and the bottle seen running on all of them while one thumb holds it.
 */
export function NetDice({ v, onLeave }: { v: DiceView; onLeave: () => void }) {
  const { me, isHost, g, nameOf, room, now, pens, dismissPen, act } = useRoom();
  const { tr } = useStore();
  const custom = usePenaltyText().isCustom;
  const players = playersOf(room?.seats ?? []);
  const seated = players.some((s) => s.id === me);
  const mine = seated && v.turn === me;
  useYourTurn(mine && v.phase === "roll");

  /* the stamp that is up: this phone's own glass, or somebody else's going down */
  const pen = pens[0]?.glass || pens[0]?.times ? pens[0] : null;
  const own = !!pen && pen.who.includes(me);
  const sip: Sip | null = pen ? { id: pen.id, from: pen.glass?.[0] ?? 1, to: pen.glass?.[1] ?? 0, take: pen.times, mine: own } : null;

  const throwIt = (f: DiceFling) => g("roll", { x1: f.x, z1: f.z, seed: f.seed });
  const dice = useDice({
    v,
    at: (t) => performance.now() + (t - now()),
    send: (x, rest) => g(x, rest),
    name: nameOf,
    custom,
    mine,
    me: mine,
    forThem: isHost && !mine ? { throwIt: () => throwIt(tossed()), skip: () => g("skip", { at: `${v.phase}:${v.turn}` }) } : undefined,
    many: players.length,
    sip,
    drinker: pen && !own ? nameOf(pen.who[0]) : undefined,
    onSip: (k, tip) => g("sip", { k, tip }),
    picker: (pick) => <SeatPicker exclude={[v.turn]} onPick={pick} />,
  });
  // (and everyone else sees it go down as they drink it)
  useRoomEvent((e) => {
    if (e.k === "fx" && e.fx === "sip" && e.pid !== me && e.data) dice.table.follow(e.data[0], e.data[1] ?? 0, performance.now());
  });

  const drunk = () => {
    if (!pen) return;
    act({ a: "drank", pen: pen.id });
    dismissPen(pen.id);
  };
  useOwnStamp(sip ? { pen: sip.id, button: own && !custom ? <DrinkButton table={dice.table} drunk={dice.drunk} onDone={drunk} /> : undefined } : null);

  // whoever drank says so by letting their stamp go: the dice are theirs again at once
  const had = useRef<string | null>(null);
  const has = pens.find((p) => p.who.includes(me) && p.kind !== "safe")?.id ?? null;
  useEffect(() => {
    if (had.current && !has && mine && v.phase === "result") g("next");
    had.current = has;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [has]);
  // and the game going on takes other people's stamps off this phone
  const others = pens.filter((p) => !p.who.includes(me)).map((p) => p.id);
  const on = v.phase === "roll";
  useEffect(() => {
    if (on) others.forEach((id) => dismissPen(id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, v.turn]);

  return (
    <NetFrame
      title={UI.gameDice}
      rules={rulesOf(custom, v.full !== false).map((r) => (
        <p key={r.en}>{tr(r)}</p>
      ))}
      onLeave={onLeave}
      follow={false}
    >
      {dice.body}
      {dice.actions && <div className="dc-foot">{dice.actions}</div>}
    </NetFrame>
  );
}
