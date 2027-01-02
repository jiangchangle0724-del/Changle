/**
 * 今晚的案子 as a picture to send: a building with a floor for each telegram, and behind its windows whoever opened them.
 * Not a word of what was on the blinds: whoever gets it has the same case to do (the code leads there).
 */
import QRCode from "qrcode";
import { recapDate } from "../../games/recapPoster";
import type { Lang } from "../../i18n";
import { handOut } from "../../lib/handOut";
import type { Owner, Turn } from "../../shared/passphrase/rules";
import { load } from "./poster";
import { mark, wideInk } from "./say";
import type { End } from "./solo";
import { caseSays, lineOf, rankOf, sumOf } from "./soloSay";
import { art, neighbours, operation, roomOf, whoIs } from "./who";

export type CaseFile = { lang: Lang; id: number; end: End; /** the windows, a row for each telegram */ rows: number[][]; words: string[]; owners: Owner[]; turns: Turn[]; url: string; /** 连着第 3 晚 */ run: string };

const W = 1080;
const H = 1440;
/** the building: from here to there, and never fewer floors than it takes to look like one */
const TOP = 372;
const LOW = 1142;
const FLOORS = 4;
const ACROSS = 5;

async function draw(m: CaseFile): Promise<File> {
  const zh = m.lang === "zh";
  const css = getComputedStyle(document.documentElement);
  const token = (k: string) => css.getPropertyValue(`--${k}`).trim();
  const [night, moon, muted, paper, display, body] = ["color-bg", "color-text", "color-text-2", "color-paper", "font-display", "font-text"].map(token);
  const tint: Record<Owner, string> = { red: token("gel-coral"), blue: token("gel-cyan"), civil: token("gel-honey"), killer: token("stop") };
  const mood = tint[m.end.how === "home" ? "red" : m.end.how === "killer" ? "killer" : "blue"];
  const shown = m.owners.map((o, i) => (m.rows.some((r) => r.includes(i)) ? o : null));
  const home = neighbours({ words: m.words, shown, turns: m.turns });
  const seen = [...new Set(m.rows.flat())];
  const [people, rooms, bricks, toy, qr] = await Promise.all([
    Promise.all(seen.map(async (i) => [i, await load(whoIs(m.owners[i], i, home.get(i)))] as const)).then((x) => new Map(x)),
    Promise.all(seen.map(async (i) => [i, await load(roomOf(m.owners[i], i))] as const)).then((x) => new Map(x)),
    load(art("bricks")),
    load(m.end.how === "killer" ? whoIs("killer", 0) : "/art/v1/hero/passphrase.webp"),
    QRCode.toCanvas(m.url, { margin: 3, scale: 6, errorCorrectionLevel: "M", color: { dark: night, light: paper } }),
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
  glow(120, 420, 800, mood, 36);
  glow(960, 900, 760, tint.blue, 26);
  const text = (s: string, x: number, y: number, size: number, color: string, width: number, font = body, align: CanvasTextAlign = "left") => {
    g.textAlign = align;
    g.textBaseline = "middle";
    g.font = `800 ${size}px ${font}`;
    const w = g.measureText(s).width;
    if (w > width) g.font = `800 ${Math.floor((size * width) / w)}px ${font}`;
    g.fillStyle = color;
    g.fillText(s, x, y);
  };
  const box = (x: number, y: number, w: number, h: number, r: number, color: string) => {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fillStyle = color;
    g.fill();
  };

  /* ---- how it went ---- */
  if (toy) g.drawImage(toy, 776, 22, 270, 270);
  const name = operation(m.words)[zh ? "zh" : "en"];
  text(`${zh ? "接头暗号" : "Passphrase"} · ${caseSays(m.id, zh)}`, 60, 78, 34, muted, 660);
  const rank = rankOf(m.end, zh);
  text(rank, 58, 164, Math.min(104, 690 / wideInk(rank)), mood, 690, display);
  text(lineOf(m.end, zh), 60, 246, 34, moon, 700);
  text([sumOf(m.end, zh), m.run].filter(Boolean).join(" · "), 60, 302, 30, muted, 700);

  /* ---- the building: a floor for each telegram, the first one on top ---- */
  const floors = Math.max(FLOORS, m.rows.length);
  const tall = (LOW - TOP) / floors;
  const high = Math.min(150, tall - 24);
  const across = (W - 120) / ACROSS;
  g.save();
  g.beginPath();
  g.roundRect(38, TOP - 28, W - 76, LOW - TOP + 44, [18, 18, 6, 6]);
  g.clip();
  g.fillStyle = night;
  g.fillRect(0, TOP - 40, W, LOW - TOP + 80);
  if (bricks) {
    g.scale(0.8, 0.8);
    g.fillStyle = g.createPattern(bricks, "repeat")!;
    g.fillRect(0, (TOP - 40) / 0.8, W / 0.8, (LOW - TOP + 80) / 0.8);
  }
  g.restore();
  const wood = `color-mix(in srgb, ${token("color-raised")} 72%, ${night})`;
  for (let f = 0; f < floors; f++)
    for (let k = 0; k < ACROSS; k++) {
      const i = m.rows[f]?.[k];
      const wide = across - 26;
      const [x, y] = [60 + k * across + 13, TOP + f * tall + (tall - high) / 2 - 4];
      box(x - 5, y - 5, wide + 10, high + 10, 12, wood);
      box(x - 10, y + high + 5, wide + 20, 6, 0, `color-mix(in srgb, ${token("color-raised")} 60%, ${muted})`);
      g.save();
      g.beginPath();
      g.roundRect(x, y, wide, high, 8);
      g.clip();
      g.fillStyle = night;
      g.fillRect(x, y, wide, high);
      if (i === undefined) {
        // (nobody knocked: the blind is down and the light is off)
        g.fillStyle = `color-mix(in srgb, ${tint.civil} 9%, ${night})`;
        g.fillRect(x, y, wide, high);
        g.fillStyle = `color-mix(in srgb, ${night} 55%, transparent)`;
        for (let s = 14; s < high; s += 16) g.fillRect(x, y + s, wide, 3);
      } else {
        const o = m.owners[i];
        const room = rooms.get(i);
        if (room) g.drawImage(room, x - 12, y - 4, wide + 24, ((wide + 24) * room.height) / room.width);
        if (o === "red" || o === "blue") {
          g.fillStyle = `color-mix(in srgb, ${tint[o]} 58%, transparent)`;
          g.fillRect(x, y, wide, high);
        }
        const im = people.get(i);
        const s = high * 1.02;
        if (im) g.drawImage(im, x + wide / 2 - s / 2, y + high - s * 0.94, s, s);
      }
      g.restore();
      if (i === undefined) continue;
      g.beginPath();
      g.arc(x + 20, y + 20, 17, 0, Math.PI * 2);
      g.fillStyle = tint[m.owners[i]];
      g.fill();
      text(mark(m.owners[i], zh), x + 20, y + 21, 20, night, 28, body, "center");
    }

  /* ---- and where the same one is ---- */
  text(zh ? `行动「${name}」` : `Operation ${name}`, 60, 1216, 40, moon, 700, display);
  text(zh ? "扫码破同一个案子，比比谁敲得准" : "Scan it: the same case, the same night. Beat me", 62, 1274, 30, muted, 700);
  text("changle.ca", 60, 1356, 56, token("gel-violet"), 460, display);
  text(recapDate(Date.now()), 782, 1358, 26, muted, 220, body, "right");
  g.drawImage(qr, W - 60 - 210, 1186, 210, 210);
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no picture"))), "image/png"));
  return new File([blob], `changle-passphrase-${m.id + 1}.png`, { type: "image/png" });
}

/** Draws it and hands it out (lib/handOut). True once it's out of our hands. */
export const shareCase = async (m: CaseFile): Promise<boolean> => handOut(await draw(m), { lang: m.lang, title: m.lang === "zh" ? "今晚的战绩" : "Tonight's case" });
