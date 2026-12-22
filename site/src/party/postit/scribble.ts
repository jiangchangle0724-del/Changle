/**
 * Something written or drawn on a note with a finger: strokes, on a square a thousand units across. They
 * go to the other phones as a short line of plain characters (pack), thinned out until no eye can tell
 * and it fits, and are drawn there with the same round-ended marker (path, ink).
 */
export type Point = [x: number, y: number];
export type Stroke = Point[];

/** the marker's width, on the same square: as fat as the lettering's */
export const PEN = 46;
/** the longest line of characters the server takes (shared/engine/games/postit.ts, INK_MAX) */
export const PACK_MAX = 3_200;

const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";
const VALUE = new Map([...CHARS].map((c, i) => [c, i]));
const two = (n: number) => CHARS[(n >> 6) & 63] + CHARS[n & 63];

/** How far a point is from the line between two others. */
function off([x, y]: Point, [ax, ay]: Point, [bx, by]: Point) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy);
  return len < 1e-6 ? Math.hypot(x - ax, y - ay) : Math.abs((x - ax) * dy - (y - ay) * dx) / len;
}

/** Fewer points, none of them missed by more than `by` (Ramer, Douglas and Peucker's way). */
export function thin(s: Stroke, by: number): Stroke {
  if (s.length < 3) return s;
  let far = 0;
  let at = 0;
  for (let i = 1; i < s.length - 1; i++) {
    const d = off(s[i], s[0], s[s.length - 1]);
    if (d > far) {
      far = d;
      at = i;
    }
  }
  if (far <= by) return [s[0], s[s.length - 1]];
  return [...thin(s.slice(0, at + 1), by).slice(0, -1), ...thin(s.slice(at), by)];
}

/**
 * Each stroke starts where it is (two characters across, two down), then goes by small steps (a
 * character each way, up to 31 units), or, after a `~`, straight to another place. Strokes are parted
 * by full stops.
 */
export function pack(strokes: Stroke[], most = PACK_MAX): string {
  const clamp = (n: number) => Math.max(0, Math.min(1000, Math.round(n)));
  for (let by = 1.5; ; by *= 1.6) {
    const out = strokes
      .filter((s) => s.length)
      .map((s) => {
        const pts = thin(s, by).map(([x, y]): Point => [clamp(x), clamp(y)]);
        let [px, py] = pts[0];
        let line = two(px) + two(py);
        for (const [x, y] of pts.slice(1)) {
          const [dx, dy] = [x - px, y - py];
          if (!dx && !dy) continue;
          line += Math.abs(dx) < 32 && Math.abs(dy) < 32 ? CHARS[dx + 32] + CHARS[dy + 32] : `~${two(x)}${two(y)}`;
          [px, py] = [x, y];
        }
        return line;
      })
      .join(".");
    if (out.length <= most) return out;
    // (thinned as far as it goes and still too long: a scribbled-over note, and its last strokes go)
    if (by > 60) return pack(strokes.slice(0, Math.floor(strokes.length * 0.8)), most);
  }
}

/** The strokes back again. Anything it can't read is left out. */
export function unpack(line: string): Stroke[] {
  const out: Stroke[] = [];
  for (const part of line.split(".")) {
    const at = (i: number) => VALUE.get(part[i]) ?? 0;
    if (part.length < 4) continue;
    let [x, y] = [at(0) * 64 + at(1), at(2) * 64 + at(3)];
    const s: Stroke = [[x, y]];
    for (let i = 4; i < part.length; ) {
      if (part[i] === "~") {
        if (i + 4 >= part.length) break;
        [x, y] = [at(i + 1) * 64 + at(i + 2), at(i + 3) * 64 + at(i + 4)];
        i += 5;
      } else {
        if (i + 1 >= part.length) break;
        x += at(i) - 32;
        y += at(i + 1) - 32;
        i += 2;
      }
      s.push([Math.max(0, Math.min(1000, x)), Math.max(0, Math.min(1000, y))]);
    }
    out.push(s);
  }
  return out;
}

/** A stroke as an SVG path, rounded off: through the middle of each step, turning at its ends. */
export function path(s: Stroke): string {
  const p = (n: number) => Math.round(n * 10) / 10;
  if (!s.length) return "";
  const [[x0, y0]] = s;
  // (a dot is a stroke of no length: a round-ended line shows one)
  if (s.length === 1) return `M${p(x0)} ${p(y0)}l0.1 0`;
  let d = `M${p(x0)} ${p(y0)}`;
  for (let i = 1; i < s.length - 1; i++) d += `Q${p(s[i][0])} ${p(s[i][1])} ${p((s[i][0] + s[i + 1][0]) / 2)} ${p((s[i][1] + s[i + 1][1]) / 2)}`;
  const [xn, yn] = s[s.length - 1];
  return `${d}L${p(xn)} ${p(yn)}`;
}

/** Is there enough on it to be something? (A stray touch is not.) */
export function hasMark(strokes: Stroke[]) {
  let len = 0;
  for (const s of strokes) for (let i = 1; i < s.length; i++) len += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
  return len > 160;
}
