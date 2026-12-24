/** 接头暗号: the case at the end of a game, everybody unmasked, as a picture to send round. */
import QRCode from "qrcode";
import { recapDate, recapLink } from "../../games/recapPoster";
import type { Lang } from "../../i18n";
import { handOut } from "../../lib/handOut";
import { bestCall, waiting, type Owner, type Team, type Turn } from "../../shared/passphrase/rules";
import { whoIs } from "./Board";
import { mark, numberSays, whySays, wonSays } from "./say";

export type File25 = { lang: Lang; words: string[]; owners: Owner[]; up: boolean[]; turns: Turn[]; winner: Team | null; why: "found" | "killer" | null; coop: boolean };

const W = 1080;
const H = 1440;
const load = (src: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = src;
  });

async function draw(m: File25): Promise<File> {
  const zh = m.lang === "zh";
  const css = getComputedStyle(document.documentElement);
  const token = (k: string) => css.getPropertyValue(`--${k}`).trim();
  const [night, moon, muted, paper, display, body] = ["color-bg", "color-text", "color-text-2", "color-paper", "font-display", "font-text"].map(token);
  const tint: Record<Owner, string> = { red: token("gel-coral"), blue: token("gel-cyan"), civil: token("color-text-3"), killer: token("stop") };
  const [people, toy, qr] = await Promise.all([
    Promise.all(m.owners.map((o, i) => load(whoIs(o, i)))),
    load(m.why === "killer" ? whoIs("killer", 0) : "/art/v1/hero/passphrase.webp"),
    QRCode.toCanvas(recapLink("passphrase"), { margin: 3, scale: 6, errorCorrectionLevel: "M", color: { dark: night, light: paper } }),
    document.fonts.ready,
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d")!;
  g.fillStyle = night;
  g.fillRect(0, 0, W, H);
  const glow = (x: number, y: number, r: number, color: string, much: number) => {
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, `color-mix(in srgb, ${color} ${much}%, transparent)`);
    f.addColorStop(1, `color-mix(in srgb, ${color} 0%, transparent)`);
    g.fillStyle = f;
    g.fillRect(0, 0, W, H);
  };
  glow(120, 520, 760, tint.red, 34);
  glow(960, 760, 760, tint.blue, 30);

  const text = (s: string, x: number, y: number, size: number, color: string, width: number, font = body, align: CanvasTextAlign = "left") => {
    g.textAlign = align;
    g.textBaseline = "middle";
    g.font = `800 ${size}px ${font}`;
    const w = g.measureText(s).width;
    if (w > width) g.font = `800 ${Math.floor((size * width) / w)}px ${font}`;
    g.fillStyle = color;
    g.fillText(s, x, y);
  };

  /* ---- who won ---- */
  if (toy) g.drawImage(toy, 752, 10, 300, 300);
  const won = wonSays(m, zh);
  text(zh ? "接头暗号 · Passphrase" : "Passphrase · 接头暗号", 60, 74, 32, muted, 640);
  text(won, 58, 156, 88, m.coop && m.winner === "blue" ? tint.killer : tint[m.winner ?? "red"], 680, display);
  text(whySays(m, zh, waiting({ key: m.owners, up: m.up }, "blue")), 60, 236, 34, moon, 680);

  /* ---- the twenty-five ---- */
  const cell = 192;
  const tall = 158;
  const top = 312;
  m.words.forEach((word, i) => {
    const x = 60 + (i % 5) * cell;
    const y = top + Math.floor(i / 5) * (tall + 14);
    const o = m.owners[i];
    g.globalAlpha = m.up[i] ? 1 : 0.62;
    g.beginPath();
    g.roundRect(x + 5, y, cell - 10, tall, 22);
    g.fillStyle = `color-mix(in srgb, ${tint[o]} ${o === "civil" ? 16 : 30}%, ${night})`;
    g.fill();
    const im = people[i];
    if (im) g.drawImage(im, x + cell / 2 - 62, y - 12, 124, 124);
    g.beginPath();
    g.roundRect(x + 14, y + tall - 52, cell - 28, 42, 14);
    g.fillStyle = paper;
    g.fill();
    text(word, x + cell / 2, y + tall - 30, 28, night, cell - 44, body, "center");
    g.beginPath();
    g.arc(x + 28, y + 24, 17, 0, Math.PI * 2);
    g.fillStyle = tint[o];
    g.fill();
    text(mark(o, zh), x + 28, y + 25, 20, night, 30, body, "center");
    g.globalAlpha = 1;
  });

  /* ---- the best clue, and where to play ---- */
  const best = bestCall(m.turns);
  if (best) {
    g.beginPath();
    g.roundRect(60, 1180, 740, 116, 26);
    g.fillStyle = `color-mix(in srgb, ${tint[best.team]} 26%, ${night})`;
    g.fill();
    text(zh ? `最神暗号 · 一次带出 ${best.hits.length} 个` : `Clue of the night · ${best.hits.length} at once`, 90, 1212, 26, muted, 680);
    text(`${best.word || (zh ? "（口头说的）" : "(said out loud)")}  ${numberSays(best.n)}`, 90, 1262, 48, moon, 680, display);
  }
  text("changle.ca", 60, 1346, 54, token("gel-violet"), 460, display);
  text(zh ? "扫码开一桌，看谁和你心有灵犀" : "Scan to play. Who thinks like you?", 62, 1396, 28, muted, 700);
  text(recapDate(Date.now()), 800, 1346, 26, muted, 220, body, "right");
  g.drawImage(qr, W - 60 - 190, 1196, 190, 190);
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no picture"))), "image/png"));
  return new File([blob], `changle-passphrase-${recapDate(Date.now())}.png`, { type: "image/png" });
}

/** Draws it and hands it out (lib/handOut). True once it's out of our hands. */
export const shareTable = async (m: File25): Promise<boolean> => handOut(await draw(m), { lang: m.lang, title: m.lang === "zh" ? "这份档案" : "The case file" });
