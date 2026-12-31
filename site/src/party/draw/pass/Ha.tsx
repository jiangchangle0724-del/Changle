import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { reduced } from "../../../lib/motion";
import { haptic, sfx } from "../../../lib/sfx";
import { useRoom, useRoomEvent } from "../../../online/RoomContext";
import { useStore } from "../../../store";

/** taps go to the table together, this often */
const SEND_MS = 420;
const LIVE_MS = 1500;
const GELS = ["--gel-rose", "--gel-amber", "--gel-mint", "--gel-blue", "--gel-violet"];

export type Laugh = { key: number; x: number; turn: number; size: number; gel: string };
let last = 0;
const laugh = (): Laugh => ({ key: ++last, x: Math.random(), turn: (Math.random() - 0.5) * 50, size: 0.75 + Math.random() * 0.75, gel: GELS[last % GELS.length] });

/** Laughter going up: a 哈 for every tap, in the colors of the lights. */
export function useLaughs() {
  const [laughs, setLaughs] = useState<Laugh[]>([]);
  const add = useCallback((n: number) => {
    // (with everything standing still, one of them comes and goes)
    const some = Array.from({ length: Math.min(reduced() ? 1 : 8, n) }, laugh);
    setLaughs((l) => [...l.slice(-28), ...some]);
    window.setTimeout(() => setLaughs((l) => l.filter((x) => !some.includes(x))), LIVE_MS);
  }, []);
  return { laughs, add };
}

export function Laughs({ laughs, className = "" }: { laughs: Laugh[]; className?: string }) {
  const zh = useStore().lang === "zh";
  return (
    <div className={`dgp-laughs ${className}`} aria-hidden="true">
      {laughs.map((l) => (
        <b key={l.key} style={{ "--x": l.x.toFixed(3), "--turn": `${l.turn.toFixed(0)}deg`, "--size": l.size.toFixed(2), "--ink": `var(${l.gel})` } as CSSProperties}>
          {zh ? "哈" : "HA"}
        </b>
      ))}
    </div>
  );
}

/** Everybody else's laughter, as it comes in. */
export function useOthersLaugh(add: (n: number) => void) {
  const { me } = useRoom();
  useRoomEvent((e) => {
    if (e.k === "fx" && e.fx === "ha" && e.pid !== me) add(Math.min(6, e.data?.[0] ?? 1));
  });
}

/** The one big button while the books are told: as often as it's funny. */
export function HaButton({ off, add }: { off: boolean; add: (n: number) => void }) {
  const { g } = useRoom();
  const zh = useStore().lang === "zh";
  const waiting = useRef(0);
  const timer = useRef(0);
  const heard = useRef(0);
  const send = useCallback(() => {
    timer.current = 0;
    if (waiting.current) g("ha", { n: Math.min(12, waiting.current) });
    waiting.current = 0;
  }, [g]);
  // (what's left goes out before the page turns)
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      send();
    },
    [send],
  );
  const tap = () => {
    waiting.current += 1;
    if (!timer.current) timer.current = window.setTimeout(send, SEND_MS);
    haptic(12);
    add(1);
    const now = performance.now();
    if (now - heard.current > 900) {
      heard.current = now;
      sfx.reaction("haha", 0.8);
    }
  };
  return (
    <button type="button" className="btn btn-lg dgp-ha" disabled={off} onPointerDown={(e) => e.button === 0 && !off && tap()} onClick={(e) => e.detail === 0 && tap()} aria-label={zh ? "好笑，哈哈" : "That's funny. Ha!"}>
      <span aria-hidden="true">{zh ? "哈哈哈" : "HA HA HA"}</span>
    </button>
  );
}
