import type { LucideIcon } from "lucide-react";
import { useEffect, useRef, type RefObject } from "react";
import { AV_COLORS, colorFor } from "../../account/Avatar";
import { Figure } from "../../components/Figure";
import { reduced } from "../../lib/anim";
import type { SeatView } from "../../shared/protocol";
import { DumplingArt } from "./crowd/Dumpling";
import { isXmas, JUMP_MS, jumpAt, poseAt, propsOf, REST } from "./crowd/moves";
import { NameTag, Over } from "./Floor3D";

/** No more than three flashes a second: the usual line for light that can bring on a seizure. */
const MAX_FLASHES = 3;

type Clock = {
  /** beats since the stream's first downbeat at what the speakers sound now (NaN: no music) */
  beat: () => number;
  /** how hard the low end hits now, 0 to 1 */
  energy: () => number;
};

/**
 * The lights and the dancers, driven from the speaker's own clock, frame by frame (no React
 * renders): every `[data-lit]` inside `root` gets --pulse (the kick, for the lights), --flash (at
 * most 3 a second), --beat (where in the beat we are) and --spin (for the records); every
 * `[data-dancer]` inside it moves. Only the few elements that use them get the values: set on the
 * stage itself, all of its four hundred elements were worked out again every frame (Steve on Nov
 * 14: the shared phone stuttered; a phone's processor spent half its time on that).
 */
export function useFloorLoop(root: RefObject<HTMLElement | null>, clock: Clock, level: number, fires: RefObject<Map<string, number>>, slow = false, boiling = false) {
  const lv = useRef(level);
  lv.current = level;
  const how = useRef({ slow, boiling });
  how.current = { slow, boiling };
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const calm = reduced();
    let raf = 0;
    let flash = 0;
    let lastE = 0;
    let pulse = 0;
    const flashes: number[] = [];
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const b = clock.beat();
      const on = Number.isFinite(b) && b > 0;
      const e = on ? clock.energy() : 0;
      // the lights follow the kick: up at once, down over a moment
      pulse = Math.max(e, pulse * Math.exp(-dt / 0.18));
      while (flashes.length && now - flashes[0] > 1000) flashes.shift();
      if (!calm && on && e > 0.82 && lastE <= 0.82 && flashes.length < MAX_FLASHES && lv.current >= 0.6) {
        flashes.push(now);
        flash = 1;
      }
      lastE = e;
      flash *= Math.exp(-dt / 0.09);
      const lit = { "--pulse": pulse.toFixed(3), "--flash": flash.toFixed(3), "--beat": on ? (b - Math.floor(b)).toFixed(3) : "0", "--spin": on ? `${((b * 0.444) % 1) * 360}deg` : "0deg" };
      el.querySelectorAll<HTMLElement>("[data-lit]").forEach((x) => {
        for (const [k, val] of Object.entries(lit)) x.style.setProperty(k, val);
      });
      // the drawn 团子 (or someone's own drawn figure): the same steps as the 3D ones (crowd/moves.ts)
      const list = el.querySelectorAll<HTMLElement>("[data-dancer]");
      list.forEach((d, i) => {
        const pid = d.dataset.dancer ?? "";
        const { slow, boiling } = how.current;
        let q = calm || !on ? REST : poseAt(b, boiling ? 1 : lv.current, slow && !boiling, i);
        if (q === REST && !calm) q = { ...REST, lean: Math.sin(now / 900 + i) * 0.035 };
        // a throw makes its owner jump; the room boiling, everyone keeps at it
        const at = fires.current?.get(pid);
        const j = calm ? null : at !== undefined && now - at < JUMP_MS ? jumpAt(now - at) : boiling ? jumpAt((now + i * 97) % 620) : null;
        if (j) q = j;
        d.style.transform = `translate(${(q.x * 100).toFixed(1)}%, ${(-q.y * 74).toFixed(1)}%) rotate(${(q.lean * 57.3).toFixed(1)}deg) scale(${(1 + q.squash * 0.55).toFixed(3)}, ${(1 - q.squash).toFixed(3)})`;
        d.style.setProperty("--la", q.left.toFixed(2));
        d.style.setProperty("--ra", q.right.toFixed(2));
        d.style.setProperty("--open", q.open > 0.12 ? "1" : "0");
      });
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [root, clock, fires]);
}

/** One flame going up from someone who pressed 🔥 (an older phone's page; the new one throws faces). */
export type Flame = { id: number; pid: string };
/** What someone just did, over their head for a moment: a sound played, a song asked for. */
export type Say = { id: number; pid: string; text: string; kind: string; icon: LucideIcon };

const colorOf = (s: SeatView) => AV_COLORS[(s.uid ? (s.ac ?? 0) : colorFor(s.id)) % AV_COLORS.length];

/**
 * The crowd, drawn: everyone at the table along the front of the stage (two rows when it's crowded),
 * each a 骰子团子 in their own colour, or their own drawn figure when they have one, names underfoot.
 */
export function Floor({ seats, flames, says = [], host, roomy = false }: { seats: SeatView[]; flames: Flame[]; says?: Say[]; host?: string; roomy?: boolean }) {
  const n = seats.length;
  const h = n <= 4 ? (roomy ? 190 : 156) : n <= 6 ? (roomy ? 174 : 148) : n <= 8 ? (roomy ? 156 : 138) : 108;
  // (the back row first: the front one is drawn last, over it)
  const rows = n > 8 ? [seats.slice(Math.ceil(n / 2)), seats.slice(0, Math.ceil(n / 2))] : [seats];
  const props = propsOf(
    seats.map((s) => s.id),
    host,
    isXmas(new Date()),
  );
  return (
    <div className="dj-floor" style={{ ["--fig-h" as string]: `${h}px` }} aria-hidden="true">
      {rows.map((row, k) => {
        const back = rows.length > 1 && k === 0;
        return (
          <div key={k} className={`dj-row ${back ? "is-back" : ""}`}>
            {row.map((s) => (
              <div key={s.id} className={`dj-dancer ${s.on ? "" : "is-away"}`} style={{ ["--tc" as string]: colorOf(s) }}>
                {back && <NameTag s={s} host={host} small />}
                <div className="dj-body" data-dancer={s.id}>
                  {s.uid && s.fg ? <Figure seat={s} /> : <DumplingArt prop={props.get(s.id) ?? "sprout"} awake={s.on} />}
                </div>
                {!back && <NameTag s={s} host={host} small={n > 8} />}
                <Over id={s.id} says={says} flames={flames} up={0} px={h} />
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
