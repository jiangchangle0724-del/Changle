// The rules in three little films, one line each: you're the 团子 hiding inside someone in the crowd; walk
// like the crowd; spot someone, and punch. The game's own people act them out (tools/studio): each film is
// its drawings side by side, and the page steps through them. For the big screen's lobby, a phone's, and
// the top of the rules sheet: nobody at a party reads eight paragraphs. With reduced motion each holds the
// drawing that says the most.
import { art } from "../base";
import { DANGO_LINE, dangoShapes } from "../dango";
import { t, type Key } from "../i18n";
import { seatStyle } from "./Dango";

/** a drawing's size (tools/studio/frames.ts) */
const WIDE = 440;
const TALL = 264;

const FILMS: readonly { name: "hide" | "walk" | "punch"; text: Key; shots: number }[] = [
  { name: "hide", text: "frame1", shots: 1 },
  { name: "walk", text: "frame2", shots: 8 },
  { name: "punch", text: "frame3", shots: 8 }
];

/** Over the first film: your 团子 dives into the one in the middle, and after a moment pops out again. (Where: the studio says.) */
function Diver() {
  const k = 50.5 / 58;
  return (
    <svg class="film-over" viewBox={`0 0 ${WIDE} ${TALL}`} aria-hidden="true" style={seatStyle(0)}>
      <ellipse class="film-ring" cx="220" cy="230" rx="37" ry="17" />
      <g class="film-dive">
        <path class="film-tail" d="M212.500 61h15l-7.500 13z" />
        <g transform={`translate(${220 - 29 * k} ${41 - 30.5 * k}) scale(${k})`}>
          {dangoShapes("happy").map((shape, index) => (
            <path key={index} class={`dango-${shape.ink}`} d={shape.d} {...(shape.ink === "line" || shape.ink === "shine" ? { "stroke-width": DANGO_LINE } : {})} />
          ))}
        </g>
      </g>
    </svg>
  );
}

export function Frames(props: { tv?: boolean }) {
  return (
    <ol class={`frames${props.tv ? " is-tv" : ""}`}>
      {FILMS.map((film) => (
        <li key={film.name}>
          <span class={`film is-${film.name}`} style={{ "--shots": film.shots }}>
            <img src={art(`how-${film.name}.webp`)} alt="" width={WIDE * film.shots} height={TALL} loading={props.tv ? "eager" : "lazy"} decoding="async" draggable={false} />
            {film.name === "hide" && <Diver />}
          </span>
          <p>{t(film.text)}</p>
        </li>
      ))}
    </ol>
  );
}
