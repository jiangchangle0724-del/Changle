// A tie: the lazy Susan decides (2026-12-21; it was an iPhone's picker wheel). The tied places go round
// on it and the one that stops in front of 骰子团子 is where the table eats. Its angle follows from the
// server's clock, so every phone at the table shows the same turn, one that comes in halfway too.
import { useRef, useState } from "preact/hooks";
import type { CuisineId } from "../../engine";
import { TIMING, type RoomView } from "../../room/protocol";
import { Chopsticks, Mascot } from "../art/mascot";
import { t } from "../i18n";
import { reduced } from "../motion";
import { serverNow } from "../store";
import { spinAngle } from "../spin";
import { Susan } from "./Susan";

export function Spin({ v }: { v: RoomView }) {
  const { tied, winner } = v.result!;
  const ends = v.phaseEnds ?? serverNow();
  const placeOf = (id: string) => v.cards.find((c) => c.place.id === id) ?? (v.winner?.place.id === id ? v.winner : undefined);
  // A table of six plates or more: with two or three tied, each goes round several times.
  const rounds = Math.max(1, Math.ceil(6 / tied.length));
  const ids = Array.from({ length: rounds }, () => tied).flat();
  const [front, setFront] = useState(0);
  const [landed, setLanded] = useState(reduced());
  const turn = useRef((step: (deg: number) => void) => {
    const to = ids.indexOf(winner);
    if (reduced()) return step(spinAngle(1, to, ids.length)), () => {};
    let frame = 0;
    const go = () => {
      const k = Math.min(1, 1 - (ends - serverNow()) / TIMING.spin);
      step(spinAngle(k, to, ids.length));
      if (k < 1) frame = requestAnimationFrame(go);
      else setLanded(true);
    };
    go();
    return () => cancelAnimationFrame(frame);
  });
  const now = ids[front];
  return (
    <>
      <section class="ask center">
        <h2>{t("spinning")}</h2>
        <p>{t("spinningHint", { n: tied.length })}</p>
      </section>
      <section class="stage spin-stage">
        <span class="stage-host" aria-hidden="true"><Mascot face={landed ? "yum" : "look"} /></span>
        <Susan
          angle={turn}
          onFront={(i) => setFront(i)}
          label={t("spinning")}
          plates={ids.map((id, i) => {
            const c = placeOf(id);
            return { key: `${id}${i}`, dish: (c?.cuisines[0] ?? c?.place.cuisine ?? "other") as CuisineId, label: c?.place.name ?? "" };
          })}
          hub={<p class={`spin-name${landed ? " landed" : ""}`} aria-hidden="true">{placeOf(now)?.place.name}</p>}
        >
          <Chopsticks />
        </Susan>
      </section>
      <ul class="spin-names" aria-label={t("spinningHint", { n: tied.length })}>
        {tied.map((id) => <li key={id} class={id === now ? "on" : undefined}>{placeOf(id)?.place.name}</li>)}
      </ul>
    </>
  );
}
