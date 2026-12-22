/**
 * 谁是卧底 · 结案报告: the end of a game as a picture to send round: who was what, the two words, the line
 * that gave it away. Drawn from the stage's own pictures; the faces are taken off the page as they are.
 */
import QRCode from "qrcode";
import type { Lang, T } from "../../i18n";
import { fitName, recapDate, recapLink } from "../../games/recapPoster";
import { UC_ART, type Member } from "./cast";
import { lineup } from "./layout";

export type Culprit = { who: Member; role: "uc" | "civ" | "blank" | "judge"; lost: boolean };
export type Case = { lang: Lang; winner: "uc" | "civ" | "blank"; civ: T; uc: T; people: Culprit[]; /** something somebody typed, worth remembering */ quote?: { who: string; line: string } | null };

const W = 1080;
const H = 1350;
/** the paper, its gold edge and the ink on it: the same as the word cards' */
const PAPER = ["#fff6e6", "#f3e2c9"] as const;
const GOLD = "#e8a94c";
const BROWN = "#6a5a78";

const load = (src: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const im = new Image();
    im.decoding = "async";
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = src;
  });

/** Someone's face as it is on the stage, as a picture. */
function faceOf(id: string): Promise<HTMLImageElement | null> {
  const svg = document.querySelector(`.uc-p[data-id="${CSS.escape(id)}"] .uc-face`);
  if (!svg) return Promise.resolve(null);
  const copy = svg.cloneNode(true) as SVGElement;
  copy.querySelector(".uc-night")?.remove();
  for (const el of copy.querySelectorAll<SVGElement>("[style]")) el.removeAttribute("style");
  for (const t of copy.querySelectorAll("text")) {
    t.setAttribute("font-family", "sans-serif");
    t.setAttribute("font-weight", "800");
    t.setAttribute("font-size", "34");
    t.setAttribute("fill", "#0a0720");
  }
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", "400");
  copy.setAttribute("height", "400");
  return load(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(copy.outerHTML)}`);
}

async function draw(c: Case): Promise<File> {
  const zh = c.lang === "zh";
  const css = getComputedStyle(document.documentElement);
  const token = (k: string) => css.getPropertyValue(`--${k}`).trim();
  const night = token("color-bg");
  const moon = token("color-text");
  const muted = token("color-text-2");
  const stop = token("stop");
  const amber = token("gel-amber");
  const cyan = token("gel-cyan");
  const display = token("font-display");
  const body = token("font-text");
  const pic = (p: string) => load(`${UC_ART}/${p}.webp`);
  const wears = new Map<string, Promise<HTMLImageElement | null>>();
  const wear = (w: string) => {
    if (!wears.has(w)) wears.set(w, pic(`wear/${w}`));
    return wears.get(w)!;
  };
  const [room, qr, people] = await Promise.all([
    pic("room-tall"),
    QRCode.toCanvas(recapLink("undercover"), { margin: 3, scale: 6, errorCorrectionLevel: "M", color: { dark: night, light: token("color-paper") } }),
    Promise.all(
      c.people.map(async (p) => {
        const [skin, arm, face, hat, mask] = await Promise.all([pic(`skin/${p.who.color}-lit`), pic(`arm/${p.who.color}`), faceOf(p.who.id), p.role === "uc" ? wear("fedora") : p.role === "judge" ? wear("wig") : p.role === "blank" || !p.who.hat ? null : wear(p.who.hat), p.role === "uc" ? wear("mask") : null]);
        return { ...p, skin, arm, face, hat, mask };
      }),
    ),
    document.fonts.ready,
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d")!;
  g.fillStyle = night;
  g.fillRect(0, 0, W, H);
  if (room) {
    const k = (W * 1.12) / room.width;
    g.drawImage(room, -W * 0.06, -230, room.width * k, room.height * k);
  }
  const shade = g.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, `color-mix(in srgb, ${night} 58%, transparent)`);
  shade.addColorStop(0.36, `color-mix(in srgb, ${night} 66%, transparent)`);
  shade.addColorStop(0.62, `color-mix(in srgb, ${night} 92%, transparent)`);
  shade.addColorStop(1, night);
  g.fillStyle = shade;
  g.fillRect(0, 0, W, H);

  const text = (s: string, x: number, y: number, size: number, color: string, width: number, font = body, align: CanvasTextAlign = "left") => {
    g.textAlign = align;
    g.textBaseline = "middle";
    g.font = `800 ${size}px ${font}`;
    const w = g.measureText(s).width;
    if (w > width) g.font = `800 ${Math.floor((size * width) / w)}px ${font}`;
    g.fillStyle = color;
    g.fillText(s, x, y);
  };

  /* ---- the heading, and how it came out, stamped across ---- */
  text(zh ? "结案报告" : "Case closed", 64, 104, 92, moon, 600, display);
  text(zh ? "谁是卧底 · Undercover" : "Undercover · 谁是卧底", 66, 176, 32, muted, 600);
  text(recapDate(Date.now()), 1016, 70, 30, muted, 260, display, "right");
  const won = c.winner === "civ" ? (zh ? "平民赢" : "Civilians win") : c.winner === "uc" ? (zh ? "卧底赢" : "Undercover wins") : zh ? "白板赢" : "The blank wins";
  const tint = c.winner === "civ" ? cyan : c.winner === "uc" ? stop : amber;
  g.save();
  g.translate(866, 158);
  g.rotate(-0.09);
  g.font = `800 60px ${display}`;
  const half = Math.min(150, g.measureText(won).width / 2);
  g.lineWidth = 7;
  g.strokeStyle = tint;
  g.beginPath();
  g.roundRect(-half - 26, -50, half * 2 + 52, 100, 20);
  g.fillStyle = `color-mix(in srgb, ${night} 60%, transparent)`;
  g.fill();
  g.stroke();
  text(won, 0, 4, 60, tint, 300, display, "center");
  g.restore();

  /* ---- the photo: everyone, as they turned out to be ---- */
  const top = 236;
  const low = c.quote ? 800 : 860;
  const { spots } = lineup({ w: W, h: low, top, bottom: 0, left: 40, right: 40 }, people.length, { label: 76, gap: 14, max: 200 });
  people.forEach((p, i) => {
    const { x, y, s } = spots[i];
    const at = (im: HTMLImageElement | null, w: number, dx: number, dy: number) => im && g.drawImage(im, x + dx * s, y + dy * s, w * s, (w * s * im.height) / im.width);
    const floor = g.createRadialGradient(x, y, 0, x, y, s * 0.8);
    floor.addColorStop(0, "rgba(4, 2, 16, 0.7)");
    floor.addColorStop(1, "rgba(4, 2, 16, 0)");
    g.save();
    g.translate(0, y * 0.64);
    g.scale(1, 0.36);
    g.fillStyle = floor;
    g.fillRect(x - s, y - s, s * 2, s * 2);
    g.restore();
    if (p.arm)
      for (const side of [-1, 1]) {
        g.save();
        g.translate(x + side * 0.53 * s, y - 0.35 * s);
        g.rotate((side * -(p.lost ? 8 : p.role === "judge" ? 26 : 150) * Math.PI) / 180);
        g.drawImage(p.arm, -0.12 * s, -0.15 * s, 0.24 * s, 0.66 * s);
        g.restore();
      }
    at(p.skin, 1.62, -0.81, -1.322);
    at(p.mask, 2.4, -1.2, -2.0957);
    at(p.face, 1.62, -0.81, -1.322);
    at(p.hat, 2.4, -1.2, -2.0957);
    g.font = `800 30px ${body}`;
    const name = fitName(p.who.name, s * 1.7, (t) => g.measureText(t).width);
    text(name, x, y + 32, 30, moon, s * 1.8, body, "center");
    const role = p.role === "uc" ? (zh ? "卧底" : "Undercover") : p.role === "blank" ? (zh ? "白板" : "Blank") : p.role === "judge" ? (zh ? "法官" : "Judge") : zh ? "平民" : "Civilian";
    text(role, x, y + 66, 25, p.role === "uc" ? stop : p.role === "blank" ? amber : p.role === "judge" ? token("gel-violet") : muted, s * 1.8, body, "center");
  });

  /* ---- the line somebody will be hearing about ---- */
  if (c.quote) {
    g.font = `800 38px ${body}`;
    const line = fitName(`“${c.quote.line}”`, 820, (t) => g.measureText(t).width);
    text(line, W / 2, 846, 38, moon, 900, body, "center");
    text(zh ? `${c.quote.who}，卧底，如是说` : `${c.quote.who}, undercover, actually said this`, W / 2, 892, 27, muted, 900, body, "center");
  }

  /* ---- the two words ---- */
  const cards: [string, T, string][] = [
    [zh ? "平民的词" : "Civilians", c.civ, BROWN],
    [zh ? "卧底的词" : "Undercover", c.uc, "#b3203c"],
  ];
  cards.forEach(([title, w, ink], i) => {
    const x = 64 + i * 488;
    const y = 934;
    const fill = g.createLinearGradient(0, y, 0, y + 178);
    fill.addColorStop(0, PAPER[0]);
    fill.addColorStop(1, PAPER[1]);
    g.beginPath();
    g.roundRect(x, y, 464, 178, 30);
    g.fillStyle = fill;
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = GOLD;
    g.stroke();
    text(title, x + 232, y + 34, 27, ink, 400, body, "center");
    // (a word of somebody's own is the same in both languages: once is enough)
    const both = w.zh !== w.en;
    text(zh ? w.zh : w.en, x + 232, y + (both ? 92 : 108), 58, night, 410, display, "center");
    if (both) text(zh ? w.en : w.zh, x + 232, y + 146, 28, BROWN, 410, body, "center");
  });

  /* ---- where it was played ---- */
  text("changle.ca", 64, 1212, 66, token("gel-violet"), 640, display);
  text(zh ? "扫码开一局，朋友里谁最会装" : "Scan to play: which of your friends bluffs best?", 66, 1276, 34, muted, 680);
  g.drawImage(qr, 1016 - 178, 1140, 178, 178);
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no picture"))), "image/png"));
  return new File([blob], `changle-undercover-${recapDate(Date.now())}.png`, { type: "image/png" });
}

/** Draws it and hands it to the phone's share sheet, or saves it where there isn't one. True once it's out of our hands. */
export async function shareCase(c: Case): Promise<boolean> {
  const file = await draw(c);
  const files = [file];
  try {
    if (navigator.share && navigator.canShare?.({ files })) {
      await navigator.share({ files });
      return true;
    }
  } catch (error) {
    // closing the share sheet is not a download
    if (error instanceof DOMException && error.name === "AbortError") return false;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return true;
}
