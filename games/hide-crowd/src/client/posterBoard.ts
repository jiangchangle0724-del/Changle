// The board a poster is drawn on (分享战报, poster.ts; 今日一关, dayPoster.ts), in the shape of the site's own posters
// (site/src/games/recapPoster.ts: 1080 x 1350, the same foot): the night, the site's type and colours, and at the
// foot changle.ca and a code to scan. Drawn on the phone; nothing is sent anywhere.
import qrcode from "qrcode-generator";
import { other, t, type Key } from "./i18n";

export const W = 1080;
export const H = 1350;
/** the foot begins here */
export const FOOT = 1092;

/** Vancouver's date (the site's posters carry the same) */
export const dateOf = (now: number) => new Date(now - 7 * 3_600_000).toISOString().slice(0, 10);

export interface Board {
  context: CanvasRenderingContext2D;
  /** a token's value (tokens.css, styles.css): "gel", "color-text" */
  token: (name: string) => string;
  display: string;
  /** one line, in letters small enough for `width`; how wide it came out */
  text: (value: string, x: number, y: number, size: number, color: string, width: number, font?: string, align?: CanvasTextAlign) => number;
  /** the night, from so much of it to so much, over a stretch of the picture */
  veil: (from: number, to: number, start: number, end: number) => void;
  /** changle.ca, what the code is for, and the code */
  foot: (link: string, scan: Key) => void;
  file: (name: string) => Promise<File>;
}

export async function blankBoard(): Promise<Board> {
  const style = getComputedStyle(document.documentElement);
  const token = (name: string) => style.getPropertyValue(`--${name}`).trim();
  const [night, moon, muted, gel, line, paper] = ["color-bg", "color-text", "color-text-2", "gel", "color-line", "color-paper"].map(token);
  const display = token("font-display");
  const body = token("font-text");
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const context = canvas.getContext("2d")!;
  context.textBaseline = "middle";
  context.fillStyle = night;
  context.fillRect(0, 0, W, H);
  const text: Board["text"] = (value, x, y, size, color, width, font = body, align = "left") => {
    context.textAlign = align;
    context.font = `800 ${size}px ${font}`;
    let measured = context.measureText(value).width;
    if (measured > width) {
      context.font = `800 ${Math.floor((size * width) / measured)}px ${font}`;
      measured = context.measureText(value).width;
    }
    context.fillStyle = color;
    context.fillText(value, x, y);
    return measured;
  };
  return {
    context,
    token,
    display,
    text,
    veil(from, to, start, end) {
      const shade = context.createLinearGradient(0, from, 0, to);
      const [r, g, b] = [1, 3, 5].map((at) => parseInt(night.slice(at, at + 2), 16));
      shade.addColorStop(0, `rgba(${r},${g},${b},${start})`);
      shade.addColorStop(1, `rgba(${r},${g},${b},${end})`);
      context.fillStyle = shade;
      context.fillRect(0, Math.min(from, to), W, Math.abs(to - from));
    },
    foot(link, scan) {
      context.fillStyle = line;
      for (let x = 64; x < W - 64; x += 26) context.fillRect(x, FOOT, 15, 3);
      text("changle.ca", 64, 1168, 70, gel, 670, display);
      text(t(scan), 66, 1247, 43, moon, 670);
      text(other(scan), 66, 1294, 30, muted, 670);
      // (a longer link has more squares to it: a bigger code with fewer spare ones and a narrower rim, so that each
      // square is still five dots across once a chat has squeezed the picture)
      const long = link.length > 60;
      const rim = long ? 2 : 3;
      const code = qrcode(0, long ? "L" : "M");
      code.addData(link);
      code.make();
      const count = code.getModuleCount();
      const cell = Math.floor((long ? 228 : 212) / (count + rim * 2));
      const side = cell * (count + rim * 2);
      const left = W - 64 - side;
      const under = 1220 - side / 2;
      context.fillStyle = paper;
      context.beginPath();
      context.roundRect(left, under, side, side, 14);
      context.fill();
      context.fillStyle = night;
      for (let row = 0; row < count; row++) for (let col = 0; col < count; col++) if (code.isDark(row, col)) context.fillRect(left + (col + rim) * cell, under + (row + rim) * cell, cell, cell);
    },
    async file(name) {
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((made) => (made ? resolve(made) : reject(new Error("no picture"))), "image/jpeg", 0.9));
      return new File([blob], name, { type: "image/jpeg" });
    }
  };
}
