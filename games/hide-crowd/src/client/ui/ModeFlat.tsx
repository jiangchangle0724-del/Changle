// The other ways to play on the flat arena (no WebGL): plain marks for what modeFx.ts builds in 3D. 木头人's
// two lines and the big dumpling, its back or its stare; whose way the flame leans; and what has just
// happened to a body, for a moment.
import { useEffect, useRef, useState } from "preact/hooks";
import { FINISH_X, START_X } from "../../engine";
import { t, type Key } from "../i18n";
import { Icon } from "./chrome";
import type { ModeShow } from "./modeFx";

type MarkKind = NonNullable<ModeShow["marks"]>[number]["kind"];
/** a mark stays this long */
const MARK_MS = 1_300;
const MARK_WORD: Record<Exclude<MarkKind, "glint">, Key> = { boom: "fxBoom", sneeze: "fxSneeze", caught: "fxCaught" };

/** What has just happened to whom, each for a moment: by the body's place in the crowd. */
export function useFlatMarks(show: ModeShow | null | undefined): Map<number, MarkKind> {
  const list = show?.marks ?? [];
  const last = list.length ? list[list.length - 1].id : 0;
  const seen = useRef(last);
  // (each lot goes in its own time: a timer cleared by the next one left its marks up for good)
  const timers = useRef(new Set<number>());
  const [shown, setShown] = useState<Map<number, MarkKind>>(new Map());
  useEffect(() => {
    // (a new round counts its events on from the one before's; back in the lobby there are none)
    const fresh = list.filter((mark) => mark.id > seen.current);
    seen.current = last;
    if (!fresh.length) return;
    setShown((now) => new Map([...now, ...fresh.map((mark) => [mark.body, mark.kind] as const)]));
    const timer = window.setTimeout(() => {
      timers.current.delete(timer);
      setShown((now) => {
        const left = new Map(now);
        for (const mark of fresh) if (left.get(mark.body) === mark.kind) left.delete(mark.body);
        return left;
      });
    }, MARK_MS);
    timers.current.add(timer);
  }, [last]);
  useEffect(() => () => timers.current.forEach((timer) => window.clearTimeout(timer)), []);
  return shown;
}

export function FlatMark(props: { kind: MarkKind }) {
  return <span class={`flat-mark is-${props.kind}`}>{props.kind === "glint" ? <Icon name="crown" size={20} /> : t(MARK_WORD[props.kind])}</span>;
}

/** The dumpling in your hands: a flame on the side the nearest player is, all round once they're right beside you. */
export function FlatLean(props: { lean: number | null }) {
  return <span class={`flat-lean${props.lean === null ? " is-close" : ""}`} style={{ rotate: `${props.lean ?? 0}rad` }} />;
}

/** a die's five: the back of the big dumpling */
const FIVE = [
  [17, 17],
  [41, 17],
  [29, 29],
  [17, 41],
  [41, 41]
] as const;

/** 木头人: the line to start from, the line to reach, and the big dumpling at the back. */
export function FlatStatues(props: { show: ModeShow }) {
  const staring = props.show.beat?.phase === "stop";
  return (
    <>
      <span class="flat-line is-start" style={{ left: `${START_X}%` }} aria-hidden="true" />
      <span class="flat-line is-finish" style={{ left: `${FINISH_X}%` }} aria-hidden="true" />
      <svg class={`flat-giant is-${props.show.beat?.phase ?? "go"}`} viewBox="0 0 58 58" aria-hidden="true">
        <rect x="2" y="2" width="54" height="54" rx="17" />
        {staring ? (
          <>
            <circle cx="19" cy="29" r="6.5" />
            <circle cx="39" cy="29" r="6.5" />
            <circle cx="29" cy="42" r="2.6" />
          </>
        ) : (
          FIVE.map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r="4.6" />)
        )}
      </svg>
    </>
  );
}
