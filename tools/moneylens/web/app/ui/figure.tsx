// A figure whose characters move when it changes, as a counter turns: each character that changed rises into its place
// (or drops into it, when the figure went down) and the rest stay still. Read aloud it is the plain text, once (the
// moving copy is hidden from screen readers, and the text is there whole for them); with reduced motion nothing moves
// (styles.css).
import { useEffect, useRef } from "preact/hooks";

/**
 * `text`: the figure as it is to be read ("$2,221.83"); `value`: the number it stands for, which says whether it went up
 * or down. A character keeps its place counted from the right, so that "$999.00" turning into "$1,000.00" moves the
 * figures that changed and leaves the cents where they were. `read`: a class for the text as it is read, which is the
 * figure's own words wherever they are looked for. The first time it is drawn nothing moves (but where the home
 * arrives: styles.css, `.dash-arrive`): a character moves only when it comes in place of another. `minor`: the part
 * after the decimal point is drawn smaller, so that the whole amount is read first.
 */
export function Figure({ text, value, class: name = "", read = "", minor = false }: { text: string; value: number; class?: string; read?: string; minor?: boolean }) {
  const seen = useRef<{ value: number; way: "up" | "down"; keys: Set<string> | null }>({ value, way: "up", keys: null });
  const way = value === seen.current.value ? seen.current.way : value > seen.current.value ? "up" : "down";
  const chars = [...text];
  const keys = chars.map((char, i) => `${chars.length - i}:${char}`);
  const before = seen.current.keys;
  const point = minor ? text.lastIndexOf(".") : -1;
  useEffect(() => {
    seen.current = { value, way, keys: new Set(keys) };
  });
  return (
    <span class={`figure figure-${way}${name ? ` ${name}` : ""}`}>
      <span class={`sr-only${read ? ` ${read}` : ""}`}>{text}</span>
      <span class="figure-chars" aria-hidden="true">
        {chars.map((char, i) => (
          <span key={keys[i]} class={`${/\d/.test(char) ? "figure-digit" : "figure-mark"}${point >= 0 && i >= point ? " figure-minor" : ""}${before && !before.has(keys[i]!) ? " is-new" : ""}`}>
            {char}
          </span>
        ))}
      </span>
    </span>
  );
}
