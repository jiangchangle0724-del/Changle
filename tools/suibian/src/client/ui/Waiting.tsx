// You're done, someone isn't yet: the table again, what you picked on it, and everyone around it with
// a tick once they're in (2026-12-21; it used to be the same page with its buttons turned off).
import type { ComponentChildren } from "preact";
import type { RoomView } from "../../room/protocol";
import { Dish } from "../art/dishes";
import { t } from "../i18n";
import { send } from "../store";
import { Btn, Dock, memberName } from "./common";
import { leads } from "./Lobby";
import { Seats } from "./Seats";
import { Susan, type Plate } from "./Susan";

/** The host can move the table on without waiting (Steve, 2026-11-25: no clocks; this instead). */
export function NextRound({ v }: { v: RoomView }) {
  return leads(v) ? <Btn wide onClick={() => send({ t: "next", phase: v.phase })}>{t("skipAhead")}</Btn> : null;
}

export function Waiting({ v, plates, note, dock, status, children }: {
  v: RoomView;
  plates: Plate[];
  /** In the middle of the table, when nothing was picked. */
  note?: string;
  /** What can still be pressed. */
  dock: ComponentChildren;
  status?: ComponentChildren;
  /** Something to watch meanwhile. */
  children?: ComponentChildren;
}) {
  const left = v.members.filter((m) => m.online && !m.done);
  const names = left.slice(0, 3).map((m) => memberName(v, m)).join(t("listSep")) + (left.length > 3 ? t("andMore", { n: left.length }) : "");
  return (
    <>
      <section class="stage lobby-stage">
        <Susan
          class="laid"
          plates={plates.length > 4 ? plates : []}
          label={t("people")}
          hub={plates.length > 4 ? undefined : plates.length ? (
            <span class={`hub-dishes n${plates.length}`}>{plates.map((p) => <Dish key={p.key} id={p.dish} />)}</span>
          ) : <p class="hub-note">{note}</p>}
        >
          <Seats v={v} face="think" tick={(m) => m.done} />
        </Susan>
      </section>
      <section class="ask center" role="status">
        <h2>{t("waitFor", { names })}</h2>
        <p>{t("waitHint")}</p>
      </section>
      {children}
      <Dock status={status}>{dock}</Dock>
    </>
  );
}
