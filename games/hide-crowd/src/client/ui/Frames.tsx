// The rules in three pictures, one line each (as changle.ca shows every game's): you're the 团子 hiding
// inside someone in the crowd; walk like the crowd; spot someone, and punch. For the big screen's lobby
// and the top of the rules sheet: nobody at a party reads eight paragraphs.
import { t, type Key } from "../i18n";
import { DANGO_LINE, dangoShapes, type DangoMood } from "../dango";
import { seatStyle } from "./Dango";

/** A 团子 inside a picture: its middle at (x, y), `size` across. */
function Little(props: { x: number; y: number; size: number; seat: number; mood?: DangoMood }) {
  const k = props.size / 58;
  return (
    <g transform={`translate(${props.x - 29 * k} ${props.y - 30.5 * k}) scale(${k})`} style={seatStyle(props.seat)}>
      {dangoShapes(props.mood ?? "calm").map((shape, index) => (
        <path key={index} class={`dango-${shape.ink}`} d={shape.d} {...(shape.ink === "line" || shape.ink === "shine" ? { "stroke-width": DANGO_LINE } : {})} />
      ))}
    </g>
  );
}

/** One of the crowd: a big head, a coat, two feet (`look`: whose colours, styles.css --look-*). */
function Someone(props: { x: number; y?: number; look: number; hair?: string; flip?: boolean; children?: preact.ComponentChildren }) {
  const { x, y = 0, look } = props;
  return (
    <g transform={`translate(${x} ${y})${props.flip ? " scale(-1 1)" : ""}`} style={{ "--look": `var(--look-${look})` }}>
      <path class="frame-legs" d="M-6 50v9M6 50v9" />
      <path class="frame-coat" d="M-13 52q-1-22 5-25h16q6 3 5 25q-13 5-26 0z" />
      <circle class="frame-head" cx="0" cy="13" r="15.5" />
      <path class="frame-hair" d="M-15.5 13a15.5 15.5 0 0 1 31 0q-8-8-15.5-7t-15.5 7z" />
      <path class="frame-eyes" d="M2.5 14.500v3M9 14.500v3" />
      {props.children}
    </g>
  );
}

const FRAMES: readonly { text: Key; picture: () => preact.JSX.Element }[] = [
  {
    text: "frame1",
    picture: () => (
      <>
        <Someone x={34} y={16} look={5} />
        <Someone x={132} y={14} look={12} flip />
        <Someone x={83} y={22} look={3} />
        <g class="frame-pop">
          <Little x={83} y={13} size={27} seat={0} mood="happy" />
        </g>
      </>
    )
  },
  {
    text: "frame2",
    picture: () => (
      <>
        <path class="frame-dash" d="M14 88h138" />
        <g class="frame-walk">
          <Someone x={30} y={20} look={1} />
          <Someone x={83} y={20} look={3} />
          <Someone x={136} y={20} look={14} />
        </g>
      </>
    )
  },
  {
    text: "frame3",
    picture: () => (
      <>
        <Someone x={42} y={20} look={3}>
          <path class="frame-arm" d="M8 34h22" />
          <circle class="frame-fist" cx="35" cy="34" r="8" />
        </Someone>
        <g class="frame-hit">
          <g transform="rotate(24 122 80)">
            <Someone x={122} y={22} look={4} flip />
          </g>
          <Little x={140} y={20} size={28} seat={1} mood="dizzy" />
        </g>
        <path class="frame-bang" d="M92 42l5 8 9-3-4 9 8 5-9 3 1 9-8-5-7 6-1-9-9-1 7-6-4-9 9 2z" />
      </>
    )
  }
];

export function Frames(props: { tv?: boolean }) {
  return (
    <ol class={`frames${props.tv ? " is-tv" : ""}`}>
      {FRAMES.map((frame) => (
        <li key={frame.text}>
          <svg class="frame" viewBox="0 0 166 100" aria-hidden="true">
            {frame.picture()}
          </svg>
          <p>{t(frame.text)}</p>
        </li>
      ))}
    </ol>
  );
}
