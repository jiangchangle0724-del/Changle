// Searching: what the table said it likes, going round on the lazy Susan while 骰子团子 thinks. It turns
// only while it's looking (a second or three), by script, so nothing loops at rest.
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { RoomView } from "../../room/protocol";
import type { CuisineId } from "../../engine";
import { dishName, t, type Key } from "../i18n";
import { laid } from "../laid";
import { reduced } from "../motion";
import { Seats } from "./Seats";
import { Susan } from "./Susan";

/** What it's doing, one line after another: the search really does these, in this order. */
const LINES: Key[] = ["finding1", "finding2", "finding3"];
/** Degrees a second. */
const SPEED = 34;

export function Finding({ v }: { v: RoomView }) {
  return <Looking liked={v.chips.filter((c) => c.likes > 0).sort((a, b) => b.likes - a.likes).map((c) => c.cuisine)} at={v.at}><Seats v={v} face="think" tick={() => false} /></Looking>;
}

/** The search on screen, before the table says anything too (straight from the home page's line). */
export function Looking({ liked, at, children }: { liked: CuisineId[]; at: number | null; children?: ComponentChildren }) {
  const [line, setLine] = useState(0);
  useEffect(() => {
    const next = setInterval(() => setLine((n) => Math.min(LINES.length - 1, n + 1)), 1100);
    return () => clearInterval(next);
  }, []);
  // The most wanted dishes, or, when everything's fine by everyone, the ones for this time of day.
  const dishes = [...new Set<CuisineId>([...liked, ...laid(at ?? Date.now())])].slice(0, liked.length ? Math.max(6, Math.min(8, liked.length)) : 8);
  const turn = useRef((step: (deg: number) => void) => {
    if (reduced()) return () => {};
    // On from where it was: the same turn, whether the table has answered yet or not.
    const start = (began = performance.now() - began < 20_000 ? began : performance.now());
    let frame = requestAnimationFrame(function go(now) {
      // It gets going gently, as something heavy does.
      const s = Math.max(0, now - start) / 1000;
      step(-SPEED * (s < 0.6 ? (s * s) / 1.2 : s - 0.3));
      frame = requestAnimationFrame(go);
    });
    return () => cancelAnimationFrame(frame);
  });
  return (
    <>
      <section class="stage lobby-stage">
        <Susan class="laid" quiet angle={turn} label={t("finding")} plates={dishes.map((c) => ({ key: c, dish: c, label: dishName(c), on: liked.includes(c) }))}>
          {children}
        </Susan>
      </section>
      <section class="ask center" role="status">
        <h2>{t("finding")}</h2>
        <p key={line} class="finding-line">{t(LINES[line])}</p>
      </section>
    </>
  );
}

/** When the table on screen began to turn. */
let began = -Infinity;
