/** 追着镜头跑: the photo wall as one picture, put together on this phone, and one photo by itself. Both only when somebody asks. */
import QRCode from "qrcode";
import { recapDate, recapLink } from "../../games/recapPoster";
import type { Lang } from "../../i18n";
import { handOut } from "../../lib/handOut";
import { SHOT_POSES } from "../../shared/shot/poses";
import type { Pic, Spot } from "../../shared/shot/rules";
import { jointsOf } from "../freeze/poses";

export type Poster = { lang: Lang; title: string; sub: string; shots: { pic: HTMLCanvasElement | null; line: readonly Spot[]; marks: Pic; label: string; gel: string }[]; lines: { label: string; who: string; say: string }[] };
const W = 1080;
const H = 1440;
const png = (c: HTMLCanvasElement, name: string, type = "image/png") =>
  new Promise<File>((resolve, reject) => c.toBlob((b) => (b ? resolve(new File([b], name, { type })) : reject(new Error("no picture"))), type, 0.92));

async function draw(p: Poster): Promise<File> {
  const zh = p.lang === "zh";
  const css = getComputedStyle(document.documentElement);
  const token = (k: string) => css.getPropertyValue(`--${k}`).trim();
  const [night, moon, muted, paper, pink, blue, display, body] = ["color-bg", "color-text", "color-text-2", "color-paper", "gel-pink", "gel-cyan", "font-display", "font-text"].map(token);
  const [qr] = await Promise.all([QRCode.toCanvas(recapLink("in-the-shot"), { margin: 3, scale: 6, errorCorrectionLevel: "M", color: { dark: night, light: paper } }), document.fonts.ready]);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d")!;
  g.fillStyle = night;
  g.fillRect(0, 0, W, H);
  for (const [x, y, color] of [[100, 300, pink], [980, 900, blue]] as const) {
    const f = g.createRadialGradient(x, y, 0, x, y, 800);
    f.addColorStop(0, `color-mix(in srgb, ${color} 34%, transparent)`);
    f.addColorStop(1, `color-mix(in srgb, ${color} 0%, transparent)`);
    g.fillStyle = f;
    g.fillRect(0, 0, W, H);
  }
  const text = (s: string, x: number, y: number, size: number, color: string, width: number, font = body, align: CanvasTextAlign = "left") => {
    g.textAlign = align;
    g.textBaseline = "middle";
    g.font = `800 ${size}px ${font}`;
    const w = g.measureText(s).width;
    if (w > width) g.font = `800 ${Math.floor((size * width) / w)}px ${font}`;
    g.fillStyle = color;
    g.fillText(s, x, y);
  };
  text(zh ? "追着镜头跑 · In the Shot" : "In the Shot · 追着镜头跑", 540, 66, 32, muted, 900, body, "center");
  text(p.title, 540, 146, 88, moon, 940, display, "center");
  text(p.sub, 540, 222, 34, moon, 940, body, "center");

  /* ---- the wall: the best of the pictures, on paper, a little crooked ---- */
  const shots = p.shots.slice(0, 6);
  const cols = shots.length <= 2 ? 1 : shots.length <= 4 ? 2 : 3;
  const rows = Math.max(1, Math.ceil(shots.length / cols));
  const [top, high] = [262, 730];
  const [cw, ch] = [960 / cols, high / rows];
  const stick = (pose: number, x: number, y: number, h: number, color: string, blank: boolean) => {
    const q = SHOT_POSES[pose];
    const j = jointsOf({ la: [...q.la], ra: [...q.ra], ll: [-8, -3], rl: [8, 3], reach: q.reach });
    const k = h / 120;
    g.save();
    g.translate(x - 50 * k, y);
    g.scale(k, k);
    g.strokeStyle = g.fillStyle = color;
    g.lineWidth = 8;
    g.lineCap = g.lineJoin = "round";
    if (blank) g.globalAlpha = 0.5;
    for (const l of j.lines) {
      g.beginPath();
      l.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b)));
      g.stroke();
    }
    g.beginPath();
    g.arc(j.head[0], j.head[1], 10, 0, 7);
    g.fill();
    g.restore();
  };
  shots.forEach((s, i) => {
    const cx = 60 + cw * ((i % cols) + 0.5);
    const cy = top + ch * (Math.floor(i / cols) + 0.5);
    const iw = Math.min(cw - 44, (ch - 96) * 1.33);
    const ih = iw / 1.33;
    const [w, h] = [iw + 20, ih + 62];
    g.save();
    g.translate(cx, cy);
    g.rotate(((((i * 37) % 7) - 3) * Math.PI) / 260);
    g.fillStyle = paper;
    g.fillRect(-w / 2, -h / 2, w, h);
    g.beginPath();
    g.rect(-iw / 2, -h / 2 + 10, iw, ih);
    g.fillStyle = `color-mix(in srgb, ${s.gel} 22%, ${night})`;
    g.fill();
    g.save();
    g.clip();
    const top0 = -h / 2 + 10;
    if (s.pic) {
      const k = Math.max(iw / s.pic.width, ih / s.pic.height);
      g.drawImage(s.pic, -(s.pic.width * k) / 2, top0 + ih / 2 - (s.pic.height * k) / 2, s.pic.width * k, s.pic.height * k);
      const gone = s.line.filter((_, k2) => !s.marks[k2]?.seen);
      gone.forEach((q, n) => stick(q.pose, iw / 2 - 40 - n * 66, top0 + ih - ih * 0.42, ih * 0.4, paper, false));
    } else s.line.forEach((q, n) => stick(q.pose, -iw / 2 + (iw * (n + 0.5)) / s.line.length, top0 + ih * 0.14, Math.min(ih * 0.76, (iw / s.line.length) * 1.15), s.marks[n]?.seen ? s.gel : paper, !s.marks[n]?.seen));
    g.restore();
    text(s.label, 0, h / 2 - 26, 26, night, iw, body, "center");
    g.restore();
  });
  p.lines.slice(0, 2).forEach((l, i) => {
    const y = 1016 + i * 84;
    g.beginPath();
    g.roundRect(90, y, 900, 72, 24);
    g.fillStyle = `color-mix(in srgb, ${paper} 9%, ${night})`;
    g.fill();
    text(l.label, 124, y + 37, 30, muted, 330);
    text(`${l.who} ${l.say}`, 956, y + 37, 36, moon, 480, display, "right");
  });
  text("changle.ca", 90, 1270, 58, token("gel-violet"), 460, display);
  text(zh ? "扫码，看你跑不跑得过镜头" : "Scan, and try to stay in the picture", 92, 1328, 30, muted, 640);
  text(recapDate(Date.now()), 92, 1376, 26, muted, 300);
  g.drawImage(qr, W - 90 - 200, 1200, 200, 200);
  return png(canvas, `changle-in-the-shot-${recapDate(Date.now())}.png`);
}
export const sharePoster = async (p: Poster): Promise<boolean> => handOut(await draw(p), { lang: p.lang, title: p.lang === "zh" ? "追着镜头跑" : "In the Shot" });
export const saveShot = async (pic: HTMLCanvasElement, lang: Lang, n: number): Promise<boolean> => handOut(await png(pic, `changle-in-the-shot-${n + 1}.jpg`, "image/jpeg"), { lang, title: lang === "zh" ? "追着镜头跑" : "In the Shot" });
