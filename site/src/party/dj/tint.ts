/**
 * 打碟 · DJ Booth: the room takes the song's colour (Dec 21). A song from YouTube has a picture; its
 * liveliest colour lights the phones and the TV while it plays, the second one beside it. Read once a
 * song from the small picture (YouTube serves it to any page); a black-and-white one, or none, leaves
 * the booth's own pink.
 */
import { useEffect, useState } from "react";

export type Tint = { main: string; second: string };

/** A video's picture: small (320 by 180, no black bars) or large (480 by 360, bars above and below). */
export const coverOf = (yt: string, large = false) => `https://i.ytimg.com/vi/${yt}/${large ? "hqdefault" : "mqdefault"}.jpg`;

const hsl = (r: number, g: number, b: number): [number, number, number] => {
  const x = Math.max(r, g, b);
  const n = Math.min(r, g, b);
  const l = (x + n) / 2;
  const d = x - n;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = x === r ? ((g - b) / d) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
};
const rgb = (h: number, s: number, l: number): [number, number, number] => {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
};
const lum = (c: [number, number, number]) => {
  const v = c.map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};
const hex = (c: [number, number, number]) => `#${c.map((x) => Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16).padStart(2, "0")).join("")}`;

/** A hue as a light for the room: bright enough for night words on it (7:1 on the page's night). */
export function lightOf(h: number, s: number): string {
  let l = 0.6;
  let c = rgb(h, s, l);
  while (lum(c) < 0.33 && l < 0.86) {
    l += 0.02;
    c = rgb(h, s, l);
  }
  return hex(c);
}

/** The two liveliest hues in a picture's pixels (RGBA), or null when it hardly has a colour. */
export function huesOf(px: ArrayLike<number>): [number, number] | null {
  const bins = new Float64Array(36);
  let all = 0;
  for (let i = 0; i + 3 < px.length; i += 4) {
    const [h, s, l] = hsl(px[i] / 255, px[i + 1] / 255, px[i + 2] / 255);
    // (a colour counts by how much of one it is: not near black or white, not grey)
    const w = s * s * Math.max(0, 1 - Math.abs(2 * l - 1)) ** 0.7;
    bins[Math.floor(h / 10) % 36] += w;
    all += 1;
  }
  const smooth = Array.from(bins, (x, i) => x + 0.6 * (bins[(i + 1) % 36] + bins[(i + 35) % 36]));
  const top = smooth.indexOf(Math.max(...smooth));
  if (!all || smooth[top] / all < 0.03) return null;
  let next = -1;
  smooth.forEach((x, i) => {
    const far = Math.min(Math.abs(i - top), 36 - Math.abs(i - top));
    if (far >= 5 && (next < 0 || x > smooth[next])) next = i;
  });
  const second = next >= 0 && smooth[next] > smooth[top] * 0.18 ? next * 10 + 5 : (top * 10 + 5 + 45) % 360;
  return [top * 10 + 5, second];
}

const seen = new Map<string, Promise<Tint | null>>();

export function tintOf(yt: string): Promise<Tint | null> {
  let p = seen.get(yt);
  if (!p) {
    p = new Promise<Tint | null>((ok) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        try {
          const c = document.createElement("canvas");
          c.width = 48;
          c.height = 27;
          const x = c.getContext("2d", { willReadFrequently: true });
          x?.drawImage(img, 0, 0, 48, 27);
          const hues = x ? huesOf(x.getImageData(0, 0, 48, 27).data) : null;
          ok(hues ? { main: lightOf(hues[0], 0.92), second: lightOf(hues[1], 0.85) } : null);
        } catch {
          ok(null);
        }
      };
      img.onerror = () => ok(null);
      img.src = coverOf(yt);
    });
    seen.set(yt, p);
  }
  return p;
}

/** The song's colours once read (null: none playing, not read yet, or none in it). */
export function useTint(yt: string | null | undefined): Tint | null {
  const [got, setGot] = useState<{ yt: string; tint: Tint | null } | null>(null);
  useEffect(() => {
    if (!yt) return;
    let gone = false;
    void tintOf(yt).then((tint) => !gone && setGot({ yt, tint }));
    return () => {
      gone = true;
    };
  }, [yt]);
  return yt && got?.yt === yt ? got.tint : null;
}
