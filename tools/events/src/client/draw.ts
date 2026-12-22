// What the pictures to share are drawn with: words broken to a width, the ticket's outline, the sky of
// an hour, a picture whole over a soft copy of itself, a code to scan. (poster.ts, weekly.ts)
import { skyAt } from "../view/sky";

export const W = 1080;
export const H = 1440;
export const FACE = '-apple-system,BlinkMacSystemFont,"PingFang SC","Hiragino Sans GB","Noto Sans SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif';
export type X = CanvasRenderingContext2D;
export type Pic = HTMLImageElement | null;

export const load = (src: string | null | undefined): Promise<Pic> =>
  src
    ? new Promise((done) => {
        const i = new Image();
        i.onload = () => done(i);
        i.onerror = () => done(null);
        i.src = src;
        setTimeout(() => done(null), 9000);
      })
    : Promise.resolve(null);

export function sheet(): { c: HTMLCanvasElement; x: X } {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d")!;
  x.textBaseline = "alphabetic";
  x.imageSmoothingQuality = "high";
  return { c, x };
}

export const font = (x: X, px: number, weight: number) => (x.font = `${weight} ${px}px ${FACE}`);

/** Words broken to a width: Chinese anywhere, English between words; the last line cut with "…". */
export function lines(x: X, text: string, width: number, max: number): string[] {
  const parts = text.match(/[\u3000-\u9fff\uff00-\uffef]|[^\s\u3000-\u9fff\uff00-\uffef]+\s*|\s+/g) ?? [text];
  const out: string[] = [];
  let line = "";
  for (const p of parts) {
    // no line starts with a comma or a closing mark
    if (line && x.measureText(line + p.trimEnd()).width > width && !/^[，。、；：！？）」』》”’…,.;:!?)]/.test(p)) {
      out.push(line.trim());
      line = p;
    } else line += p;
  }
  if (line.trim()) out.push(line.trim());
  const cut = (l: string, more: boolean) => {
    if (!more && x.measureText(l).width <= width) return l;
    while (l && x.measureText(`${l}…`).width > width) l = l.slice(0, -1);
    return `${l.trimEnd()}…`;
  };
  return out.slice(0, max).map((l, i) => cut(l, i === max - 1 && out.length > max));
}
export const fit = (x: X, text: string, width: number) => lines(x, text, width, 1)[0] ?? "";

export function sky(x: X, h: number, to = 0.86) {
  const [top, mid, low] = skyAt(h);
  const g = x.createLinearGradient(0, 0, 0, H * to);
  g.addColorStop(0, top);
  g.addColorStop(0.55, mid);
  g.addColorStop(1, low);
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
}

export function round(x: X, l: number, t: number, w: number, h: number, r: number) {
  x.beginPath();
  x.roundRect(l, t, w, h, r);
}

/** A ticket's outline, a bite out of either side where it tears: across at `tear` from the top, or down at `tear` from the left. */
export function ticketPath(x: X, l: number, t: number, w: number, h: number, r: number, bite: number, tear: number, down = false) {
  const right = l + w;
  const b = t + h;
  const q = Math.PI / 2;
  x.beginPath();
  x.moveTo(l + r, t);
  if (down) {
    x.lineTo(l + tear - bite, t);
    x.arc(l + tear, t, bite, Math.PI, 0, true);
  }
  x.arcTo(right, t, right, t + r, r);
  if (!down) {
    x.lineTo(right, t + tear - bite);
    x.arc(right, t + tear, bite, -q, q, true);
  }
  x.arcTo(right, b, right - r, b, r);
  if (down) {
    x.lineTo(l + tear + bite, b);
    x.arc(l + tear, b, bite, 0, Math.PI, true);
  }
  x.arcTo(l, b, l, b - r, r);
  if (!down) {
    x.lineTo(l, t + tear + bite);
    x.arc(l, t + tear, bite, q, -q, true);
  }
  x.arcTo(l, t, l + r, t, r);
  x.closePath();
}

/** Filled with a soft shadow under it. */
export function lifted(x: X, path: () => void, fill: string, blur = 60, down = 26, dark = 0.42) {
  x.save();
  x.shadowColor = `rgba(14,12,34,${dark})`;
  x.shadowBlur = blur;
  x.shadowOffsetY = down;
  x.fillStyle = fill;
  path();
  x.fill();
  x.restore();
}

/** The whole picture in its box, over a soft copy of itself: made smaller and smaller, then drawn large again (an iPhone's canvas has no blur). */
export function whole(x: X, pic: HTMLImageElement, l: number, t: number, w: number, h: number) {
  let soft: CanvasImageSource = pic;
  let [sw, sh] = [pic.width, pic.height];
  for (const w2 of [320, 160, 80, 40, 20, 10, 40, 160]) {
    if (w2 > sw && soft === pic) continue;
    const k = document.createElement("canvas");
    k.width = w2;
    k.height = Math.max(4, Math.round((w2 * pic.height) / pic.width));
    const kx = k.getContext("2d")!;
    kx.imageSmoothingQuality = "high";
    kx.drawImage(soft, 0, 0, sw, sh, 0, 0, k.width, k.height);
    [soft, sw, sh] = [k, k.width, k.height];
  }
  cover(x, soft, sw, sh, l, t, w, h, 1.12);
  const fit = Math.min(w / pic.width, h / pic.height);
  x.drawImage(pic, l + (w - pic.width * fit) / 2, t + (h - pic.height * fit) / 2, pic.width * fit, pic.height * fit);
}

/** A picture filling its box, its upper part kept (faces are). */
export function cover(x: X, pic: CanvasImageSource, pw: number, ph: number, l: number, t: number, w: number, h: number, k = 1) {
  const s = Math.max(w / pw, h / ph) * k;
  x.drawImage(pic, l + (w - pw * s) / 2, t + (h - ph * s) * (k === 1 ? 0.35 : 0.5), pw * s, ph * s);
}

/** A kind's own light behind its toy, as on the page (the k-… classes of src/view/style.ts). */
export function toyBox(x: X, kind: string, toy: Pic, l: number, t: number, w: number, h: number) {
  const probe = document.createElement("i");
  probe.className = `k-${kind}`;
  document.body.append(probe);
  x.fillStyle = getComputedStyle(probe).getPropertyValue("--k").trim() || "#ffb82e";
  probe.remove();
  x.fillRect(l, t, w, h);
  const glow = x.createRadialGradient(l + w * 0.3, t + h * 0.15, 0, l + w * 0.3, t + h * 0.15, w * 0.9);
  glow.addColorStop(0, "rgba(255,255,255,.68)");
  glow.addColorStop(1, "rgba(255,255,255,.2)");
  x.fillStyle = glow;
  x.fillRect(l, t, w, h);
  const k = Math.min(w, h) * 0.88;
  if (toy) x.drawImage(toy, l + (w - k) / 2, t + (h - k) / 2, k, k);
}

/** A code to scan in a white box; `dark` says which cells are. */
export function code(x: X, n: number, dark: (row: number, col: number) => boolean, l: number, t: number, box: number, r: number) {
  const cell = Math.floor((box * 0.86) / n);
  const off = Math.round((box - cell * n) / 2);
  x.fillStyle = "#fff";
  round(x, l, t, box, box, r);
  x.fill();
  x.fillStyle = "#0e0c22";
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) if (dark(i, k)) x.fillRect(l + off + k * cell, t + off + i * cell, cell, cell);
}
