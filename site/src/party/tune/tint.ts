/**
 * A cover's own colours, for the light the room takes when the song is out: its liveliest hue, and a
 * deep one of the same. Apple's covers may be read by a page (they come with CORS), once each.
 */
export type Tint = { main: string; deep: string };
const seen = new Map<string, Promise<Tint | null>>();

export function tintOf(url: string): Promise<Tint | null> {
  let p = seen.get(url);
  if (!p) {
    p = read(url).catch(() => null);
    seen.set(url, p);
    if (seen.size > 40) seen.delete(seen.keys().next().value as string);
  }
  return p;
}

async function read(url: string): Promise<Tint | null> {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = url;
  await img.decode();
  const n = 28;
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) return null;
  g.drawImage(img, 0, 0, n, n);
  const d = g.getImageData(0, 0, n, n).data;
  const hues = Array.from({ length: 24 }, () => ({ w: 0, x: 0, y: 0, s: 0 }));
  for (let i = 0; i < d.length; i += 4) {
    const [h, s, l] = hsl(d[i], d[i + 1], d[i + 2]);
    // what catches the eye: strong colour, neither black nor blown out
    const w = s * s * Math.max(0, 1 - Math.abs(l - 0.55) * 1.7);
    const b = hues[Math.floor(h * 24) % 24];
    b.w += w;
    b.x += Math.cos(h * 2 * Math.PI) * w;
    b.y += Math.sin(h * 2 * Math.PI) * w;
    b.s += s * w;
  }
  const best = hues.reduce((a, b) => (b.w > a.w ? b : a));
  // (a black and white cover: moonlight)
  if (best.w < 6) return { main: "#c9c4ee", deep: "#4a4378" };
  const h = Math.round(((Math.atan2(best.y, best.x) / (2 * Math.PI) + 1) % 1) * 360);
  const s = Math.min(1, Math.max(0.62, best.s / best.w));
  return { main: hex(h, s, 0.68), deep: hex(h, Math.min(0.8, s), 0.3) };
}

function hsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d < 0.001) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function hex(h: number, s: number, l: number) {
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const v = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(v * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}
