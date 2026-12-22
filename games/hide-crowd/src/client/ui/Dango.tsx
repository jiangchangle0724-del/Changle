// A player's 团子 on the page (dango.ts has the drawing): in the lobby, along the top of a round, in the
// calls and on the results. Its flavour is the seat the room gave them; its face follows what happens to them.
import { DANGO_LINE, dangoShapes, FLAVOURS, type DangoMood } from "../dango";
import { t, type Key } from "../i18n";

export const flavourKey = (seat: number): Key => `flavour${((seat % FLAVOURS) + FLAVOURS) % FLAVOURS}` as Key;
/** a seat's colour as a custom property, for anything drawn beside its 团子 */
export const seatStyle = (seat: number) => ({ "--seat": `var(--seat-${((seat % FLAVOURS) + FLAVOURS) % FLAVOURS})` });

export function Dango(props: { seat: number; mood?: DangoMood; crown?: boolean; size?: number; class?: string; label?: boolean }) {
  const { seat, mood = "calm", crown = false } = props;
  return (
    <svg
      class={`dango is-${mood}${props.class ? ` ${props.class}` : ""}`}
      viewBox={crown ? "0 -10 58 68" : "0 0 58 58"}
      {...(props.size ? { width: props.size, height: crown ? (props.size * 68) / 58 : props.size } : {})}
      style={seatStyle(seat)}
      {...(props.label ? { role: "img", "aria-label": t(flavourKey(seat)) } : { "aria-hidden": "true" })}
    >
      {dangoShapes(mood, crown).map((shape, index) => (
        <path key={index} class={`dango-${shape.ink}`} d={shape.d} {...(shape.ink === "line" || shape.ink === "shine" ? { "stroke-width": DANGO_LINE } : {})} />
      ))}
    </svg>
  );
}
