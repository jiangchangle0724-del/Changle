// The people around the table: you nearest, the rest on both sides, 骰子团子 across, and a few empty
// seats to fill. Each face has a tick once it's set (or, in a round, once it has chosen).
import { UserPlus } from "lucide-preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import type { RoomView } from "../../room/protocol";
import { Mascot, type Face } from "../art/mascot";
import { t } from "../i18n";
import { buzz, play } from "../motion";
import { HEAD, MINE, seating } from "../seats";
import { Avatar, atTable, memberName } from "./common";

/** 骰子团子 across the table, on its own: nobody has sat down yet. */
export const Across = ({ face }: { face: Face }) => (
  <ul class="seats" aria-hidden="true">
    <li class="seat" style={`--at:${HEAD}deg`}><span class="seat-in"><Mascot face={face} /></span></li>
  </ul>
);

export function Seats({ v, face = "hi", tick, onMe, onEmpty }: {
  v: RoomView;
  face?: Face;
  /** Whether someone is set: their diet answered, their round done. */
  tick: (m: RoomView["members"][number]) => boolean;
  /** Your own seat tapped: your name. */
  onMe?: () => void;
  /** An empty seat tapped: ask someone along. */
  onEmpty?: () => void;
}) {
  const me = v.members.find((m) => m.id === v.you.id);
  const others = atTable(v).filter((m) => m.id !== v.you.id);
  const { taken, empty } = seating(others.length);
  // Past ten or so the faces get smaller and stand closer, without their names.
  const all = taken.length + empty.length + 2;
  const list = useRef<HTMLUListElement>(null);
  const seen = useRef<Map<string, boolean> | null>(null);
  useLayoutEffect(() => {
    // Someone sits down, someone is set: once, when it happens.
    const before = seen.current;
    const now = new Map(v.members.map((m) => [m.id, tick(m)]));
    if (before) {
      for (const [id, set] of now) {
        const el = list.current?.querySelector<HTMLElement>(`[data-member="${id}"]`);
        if (!el) continue;
        if (!before.has(id)) {
          play(el, "join");
          buzz(10);
        } else if (set && !before.get(id)) {
          const badge = el.querySelector<HTMLElement>(".ready-badge");
          if (badge) play(badge, "ready");
        }
      }
    }
    seen.current = now;
  });
  const seat = (m: RoomView["members"][number], at: number, mine = false) => {
    const inside = (
      <>
        <Avatar v={v} m={m} tick={tick(m)} />
        <span class="seat-name">{mine && !m.name ? t("you") : memberName(v, m)}</span>
        {mine && m.name && <span class="sr">({t("you")})</span>}
        {m.host && <span class="sr">{t("host")}</span>}
        {!m.online && <span class="sr">{t("away")}</span>}
        {mine && onMe && <span class="sr">{t("changeName")}</span>}
      </>
    );
    return (
      <li key={m.id} class={`seat member${mine ? " mine" : ""}`} style={`--at:${at}deg`}>
        {mine && onMe ? (
          <button type="button" class="seat-in press" data-member={m.id} onClick={onMe}>{inside}</button>
        ) : (
          <span class="seat-in" data-member={m.id}>{inside}</span>
        )}
      </li>
    );
  };
  return (
    <ul class={`seats${all > 16 ? " crowd" : all > 10 ? " many" : ""}`} ref={list} aria-label={t("people")}>
      {me && seat(me, MINE, true)}
      {others.map((m, i) => seat(m, taken[i]))}
      <li class="seat" style={`--at:${HEAD}deg`} aria-hidden="true">
        <span class="seat-in"><Mascot face={face} /></span>
      </li>
      {onEmpty && empty.map((at) => (
        <li key={`empty${Math.round(at)}`} class="seat" style={`--at:${at}deg`}>
          <button type="button" class="seat-in press" aria-label={t("inviteGo")} onClick={onEmpty}>
            <span class="seat-empty"><UserPlus aria-hidden="true" /></span>
          </button>
        </li>
      ))}
    </ul>
  );
}
