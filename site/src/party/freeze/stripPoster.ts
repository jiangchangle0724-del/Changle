/**
 * 木头人蹦迪 · the four photos as one picture (Dec 21): a wooden frame, the title burnt into it, the
 * four holds with who fell, who won, and changle.ca with its code. 3 by 4, as 小红书 and 朋友圈 like it.
 */
import QRCode from "qrcode";
import type { Lang } from "../../i18n";
import { recapDate, recapLink } from "../../games/recapPoster";
import { poseLines, poseName } from "./poses";
import type { Shot } from "./shots";

const W = 1080;
const H = 1440;
const BURNT = "#35170a";
const PALE = "#f3d9ae";

/** Boards from top to bottom, each with its own grain: the same every time for the same `seed`. */
function boards(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, wide: number, seed: number) {
  let s = seed;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let bx = x; bx < x + w; bx += wide) {
    const bw = Math.min(wide, x + w - bx);
    g.save();
    g.beginPath();
    g.rect(bx, y, bw, h);
    g.clip();
    const tone = 58 + rnd() * 9;
    g.fillStyle = `hsl(${30 + rnd() * 4} ${54 + rnd() * 8}% ${tone}%)`;
    g.fillRect(bx, y, bw, h);
    // the long arches of a sawn log: rings round a heart that wanders up the board
    const heart = bx + bw * (0.3 + rnd() * 0.4);
    const top = y + rnd() * h;
    for (let r = 0; r < 26; r++) {
      const out = 5 + r * (4 + rnd() * 3);
      g.beginPath();
      for (let k = 0; k <= 40; k++) {
        const yy = y + (k / 40) * h;
        const bend = Math.sin((yy - top) / (150 + r * 9)) * 16 + Math.sin(yy / 61 + r) * 1.6;
        const open = out + Math.abs(yy - top) * 0.012 * r * 0.16;
        if (k) g.lineTo(heart + bend + open, yy);
        else g.moveTo(heart + bend + open, yy);
      }
      for (let k = 40; k >= 0; k--) {
        const yy = y + (k / 40) * h;
        const bend = Math.sin((yy - top) / (150 + r * 9)) * 16 + Math.sin(yy / 57 + r * 2) * 1.6;
        g.lineTo(heart + bend - out - Math.abs(yy - top) * 0.002 * r, yy);
      }
      g.strokeStyle = `rgba(94, 46, 14, ${0.08 + rnd() * 0.14})`;
      g.lineWidth = 1 + rnd() * 2.4;
      g.stroke();
    }
    g.fillStyle = "rgba(48, 20, 5, 0.55)";
    g.fillRect(bx + bw - 3, y, 3, h);
    g.fillStyle = "rgba(255, 232, 194, 0.28)";
    g.fillRect(bx, y, 2, h);
    g.restore();
  }
}

const text = (g: CanvasRenderingContext2D, t: string, x: number, y: number, size: number, wide: number, font: string, weight = 800) => {
  g.font = `${weight} ${size}px ${font}`;
  const w = g.measureText(t).width;
  if (w > wide) g.font = `${weight} ${Math.floor((size * wide) / w)}px ${font}`;
  g.fillText(t, x, y);
};

export type StripInfo = { shots: Shot[]; winner: string | null; stillest: string[]; fidgets: string[]; rounds: number; mode: "out" | "drink"; lang: Lang };

export async function drawStrip(o: StripInfo): Promise<HTMLCanvasElement> {
  const zh = o.lang === "zh";
  const css = getComputedStyle(document.documentElement);
  const display = css.getPropertyValue("--font-display").trim() || "sans-serif";
  const body = css.getPropertyValue("--font-text").trim() || "sans-serif";
  const night = css.getPropertyValue("--color-bg").trim() || "#0e0c22";
  await document.fonts.ready;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  boards(g, 0, 0, W, H, 154, 20261221);
  // a lamp over it
  const lamp = g.createRadialGradient(W / 2, 420, 120, W / 2, 620, 1050);
  lamp.addColorStop(0, "rgba(255, 226, 170, 0.34)");
  lamp.addColorStop(0.5, "rgba(120, 58, 16, 0.10)");
  lamp.addColorStop(1, "rgba(34, 12, 2, 0.62)");
  g.fillStyle = lamp;
  g.fillRect(0, 0, W, H);

  // the title, burnt in
  const burn = (draw: () => void) => {
    g.save();
    g.shadowColor = "rgba(255, 224, 176, 0.55)";
    g.shadowOffsetY = 2;
    g.fillStyle = BURNT;
    draw();
    g.restore();
  };
  g.textBaseline = "alphabetic";
  burn(() => {
    text(g, zh ? "木头人蹦迪" : "FREEZE DANCE", 56, 136, 96, 660, display, 900);
    g.textAlign = "right";
    text(g, recapDate(Date.now()), W - 58, 96, 34, 280, display);
    text(g, zh ? `跳了 ${o.rounds} 轮` : `${o.rounds} rounds`, W - 58, 140, 34, 280, body);
    g.textAlign = "left";
  });

  // the four holds, pinned on; with fewer, two sit corner to corner and a pose is burnt in where one's missing
  const shots = o.shots;
  const n = shots.length;
  const cols = n === 1 ? 1 : 2;
  const rows = cols;
  const gap = 28;
  const left = 54;
  const top = 184;
  const pw = (W - left * 2 - gap * (cols - 1)) / cols;
  const ph = (H - top - 232 - gap * (rows - 1)) / rows;
  const cap = 62;
  const cells = n === 2 ? [0, 3] : [0, 1, 2, 3];
  const cell = (i: number) => ({ x: left + (i % cols) * (pw + gap), y: top + Math.floor(i / cols) * (ph + gap) });
  if (n === 2 || n === 3)
    (n === 2 ? [1, 2] : [3]).forEach((i, k) => {
      const { x, y } = cell(i);
      const last = shots[n - 1].pose;
      const tall = 262;
      burn(() => {
        g.strokeStyle = BURNT;
        g.save();
        g.translate(x + pw / 2 - tall / 2, y + 44);
        g.scale(tall / 100, tall / 100);
        poseLines(g, i === 3 || k === 1 ? 1 : last >= 0 && last !== 1 ? last : 8);
        g.restore();
        g.textAlign = "center";
        text(g, i === 3 || k === 1 ? (zh ? "下一格，你来" : "Next: you") : zh ? "木头人！" : "Freeze!", x + pw / 2, y + 44 + tall * 1.2 + 66, 50, pw - 40, display, 900);
        g.textAlign = "left";
      });
    });
  shots.forEach((s, i) => {
    const w = pw;
    const { x, y } = cell(cells[i]);
    g.save();
    g.shadowColor = "rgba(20, 6, 0, 0.6)";
    g.shadowBlur = 26;
    g.shadowOffsetY = 10;
    g.fillStyle = "#fff8ec";
    g.beginPath();
    g.roundRect(x, y, w, ph, 14);
    g.fill();
    g.restore();
    const iw = w - 24;
    const ih = ph - cap - 12;
    const scale = Math.max(iw / s.picture.width, ih / s.picture.height);
    const sw = iw / scale;
    const sh = ih / scale;
    g.save();
    g.beginPath();
    g.roundRect(x + 12, y + 12, iw, ih, 8);
    g.clip();
    // (everyone stands in the lower half of the picture)
    g.drawImage(s.picture, (s.picture.width - sw) / 2, Math.min(s.picture.height - sh, (s.picture.height - sh) * 0.72), sw, sh, x + 12, y + 12, iw, ih);
    g.restore();
    g.fillStyle = BURNT;
    g.textBaseline = "middle";
    const left2 = zh ? `第 ${s.round} 轮` : `Round ${s.round}`;
    text(g, left2, x + 18, y + ph - cap / 2 + 1, 29, 140, body);
    g.textAlign = "right";
    const what = s.moved.length ? (zh ? `${s.moved.join("、")} 动了` : `${s.moved.join(", ")} moved`) : s.pose >= 0 ? poseName(s.pose, zh) : zh ? "全员定住" : "Nobody moved";
    text(g, what, x + w - 18, y + ph - cap / 2 + 1, 29, w - 190, body);
    g.textAlign = "left";
    g.textBaseline = "alphabetic";
  });

  // who, and where to find it
  const qr = await QRCode.toCanvas(recapLink("freeze-dance"), { margin: 2, scale: 6, errorCorrectionLevel: "M", color: { dark: night, light: "#fff8ec" } });
  const q = 172;
  g.save();
  g.beginPath();
  g.roundRect(W - left - q, H - 40 - q, q, q, 14);
  g.clip();
  g.imageSmoothingEnabled = false;
  g.drawImage(qr, W - left - q, H - 40 - q, q, q);
  g.restore();
  const names = (list: string[]) => list.join(zh ? "、" : ", ");
  const wide = W - left * 2 - q - 40;
  g.fillStyle = PALE;
  g.shadowColor = "rgba(20, 6, 0, 0.7)";
  g.shadowBlur = 8;
  const first = o.winner ? (zh ? `最后的木头人：${o.winner}` : `Last one standing: ${o.winner}`) : o.stillest.length ? (zh ? `最稳的木头：${names(o.stillest)}` : `Stillest: ${names(o.stillest)}`) : zh ? "都是好木头" : "All good wood";
  text(g, first, left + 4, H - 156, 50, wide, display, 900);
  if (o.fidgets.length) text(g, o.mode === "out" ? (zh ? `第一个倒：${names(o.fidgets)}` : `First down: ${names(o.fidgets)}`) : zh ? `最坐不住：${names(o.fidgets)}` : `Fidget: ${names(o.fidgets)}`, left + 4, H - 104, 32, wide, body);
  text(g, zh ? "changle.ca　扫码，你也来当木头人" : "changle.ca  Scan and turn to wood", left + 4, H - 50, 32, wide, body);
  return c;
}

/** Share it where the phone can share pictures, else save it. True once it's gone somewhere. */
export async function shareStrip(o: StripInfo): Promise<boolean> {
  const c = await drawStrip(o);
  const blob = await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/jpeg", 0.92));
  const file = new File([blob], `changle-freeze-dance-${recapDate(Date.now())}.jpg`, { type: "image/jpeg" });
  const files = [file];
  try {
    if (navigator.share && navigator.canShare?.({ files })) {
      await navigator.share({ files });
      return true;
    }
  } catch (e) {
    // closing the share sheet isn't a share, and mustn't start a download
    if (e instanceof DOMException && e.name === "AbortError") return false;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return true;
}
