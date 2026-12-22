// The share card (战报): a player's 团子 in the song's lights with their stars, their numbers, and a
// ticket with a code for whoever sees it to start their own. Drawn on a canvas the phone saves or sends;
// its words are shared/card.ts's.
import qrcode from "qrcode-generator";
import { cardText, type CardInput } from "../shared/card";
import { themeOf } from "../shared/themes";
import { cover, face } from "./phone/pictures";

const W = 1080;
const H = 1440;
const night = "#0e0c22";
const moon = "#f5f4fd";
const gold = "#ffd24a";
const teams = ["#ff4d6d", "#31b9ff"] as const;
const text = '"Figtree", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif';
const display = `"Unbounded", ${text}`;

export interface CardLook {
  /** the song or dance: its colours and its coach */
  id: string;
  /** the player's 团子 */
  look: number;
  winner: 0 | 1 | null;
}

const picture = (src: string) =>
  new Promise<HTMLImageElement | null>((done) => {
    const i = new Image();
    i.onload = () => done(i);
    i.onerror = () => done(null);
    i.src = src;
  });

/** A rounded rectangle's path, also where the canvas has no roundRect (iOS before 16, older WebViews). */
function rounded(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  if (typeof c.roundRect === "function") return c.roundRect(x, y, w, h, r);
  r = Math.min(r, w / 2, h / 2);
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

/** #rrggbb with an opacity. */
const see = (hex: string, a: number) => `${hex}${Math.round(a * 255).toString(16).padStart(2, "0")}`;

export async function makeCard(input: CardInput, o: CardLook): Promise<HTMLCanvasElement> {
  const t = cardText(input);
  const th = themeOf(o.id);
  const [me, coach] = await Promise.all([picture(face(o.look, "-b")), picture(cover(o.id)), document.fonts?.load(`800 40px ${display}`).catch(() => null), document.fonts?.load(`800 40px ${text}`).catch(() => null)]);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d")!;

  // the stage: the song's light, the ring of neon, the floor
  const back = c.createRadialGradient(540, 560, 40, 540, 620, 1050);
  back.addColorStop(0, th.a);
  back.addColorStop(0.46, th.b);
  back.addColorStop(1, night);
  c.fillStyle = back;
  c.fillRect(0, 0, W, H);
  c.save();
  c.globalAlpha = 0.16;
  c.fillStyle = "#ffffff";
  for (let i = 0; i < 24; i += 2) {
    const a = (i / 24) * Math.PI * 2;
    c.beginPath();
    c.moveTo(540, 600);
    c.lineTo(540 + 1500 * Math.cos(a), 600 + 1500 * Math.sin(a));
    c.lineTo(540 + 1500 * Math.cos(a + 0.13), 600 + 1500 * Math.sin(a + 0.13));
    c.fill();
  }
  c.restore();
  const ring = (r: number, w: number, blur: number) => {
    c.beginPath();
    c.arc(540, 600, r, 0, Math.PI * 2);
    c.lineWidth = w;
    c.strokeStyle = "#ffffff";
    c.shadowColor = th.neon;
    c.shadowBlur = blur;
    c.stroke();
    c.shadowBlur = 0;
  };
  ring(352, 16, 70);
  ring(352, 12, 30);
  ring(318, 4, 14);
  const floor = c.createLinearGradient(0, 900, 0, 1130);
  floor.addColorStop(0, see(night, 0));
  floor.addColorStop(1, see(night, 0.88));
  c.fillStyle = floor;
  c.fillRect(0, 900, W, H - 900);

  // the coach behind, the player in front
  if (coach) {
    const h = 520;
    c.save();
    c.globalAlpha = 0.96;
    c.drawImage(coach, 640, 300, (h * coach.width) / coach.height, h);
    c.restore();
  }
  if (me) {
    const h = 850;
    const w = (h * me.width) / me.height;
    c.save();
    c.shadowColor = see(night, 0.6);
    c.shadowBlur = 46;
    c.shadowOffsetY = 16;
    c.drawImage(me, (coach ? 420 : 540) - w / 2, 150, w, h);
    c.restore();
  }

  const fit = (value: string, size: number, width: number, font: string, weight = 800, least = 26) => {
    c.font = `${weight} ${size}px ${font}`;
    while (size > least && c.measureText(value).width > width) c.font = `${weight} ${--size}px ${font}`;
    if (c.measureText(value).width <= width) return value;
    let short = "";
    for (const ch of value) {
      if (c.measureText(`${short}${ch}…`).width > width) break;
      short += ch;
    }
    return `${short}…`;
  };
  const say = (value: string, x: number, y: number, size: number, color: string, o2: { align?: CanvasTextAlign; width?: number; font?: string; weight?: number; edge?: number } = {}) => {
    const { align = "center", width = 940, font = text, weight = 800, edge = 0 } = o2;
    const s = fit(value, size, width, font, weight);
    c.textAlign = align;
    if (edge) {
      c.lineJoin = "round";
      c.lineWidth = edge;
      c.strokeStyle = night;
      c.strokeText(s, x, y);
    }
    c.fillStyle = color;
    c.fillText(s, x, y);
  };

  // the song in lights
  c.save();
  c.shadowColor = th.neon;
  c.shadowBlur = 44;
  say(t.dance.split(" · ")[0]!, 540, 128, 84, "#ffffff", { font: display });
  c.restore();
  say(t.dance.split(" · ")[0]!, 540, 128, 84, "#ffffff", { font: display });

  // the stars, on the floor in front
  const star = (x: number, y: number, r: number, on: boolean) => {
    c.beginPath();
    for (let j = 0; j < 10; j++) {
      const a = (j * Math.PI) / 5;
      const q = j % 2 ? r * 0.5 : r;
      c.lineTo(x + q * Math.sin(a), y - q * Math.cos(a));
    }
    c.closePath();
    c.lineJoin = "round";
    c.lineWidth = 16;
    c.strokeStyle = night;
    c.stroke();
    c.fillStyle = on ? gold : "#4a4672";
    c.fill();
  };
  for (let i = 0; i < 5; i++) star(540 + (i - 2) * 142, 934 - (i === 2 ? 26 : i === 1 || i === 3 ? 14 : 0), i === 2 ? 76 : 66, i < t.stars);

  say(t.superstar ? `${t.name} · ${t.superstar}` : t.name, 540, 1072, 68, t.superstar ? gold : moon, { edge: 14 });
  say(`${t.score} · ${t.caption}`, 540, 1128, 36, moon, { weight: 700 });
  const facts = [t.team ? `${t.team.outcome} ${t.team.score}` : "", ...t.lines].filter(Boolean).join("   ");
  if (facts) say(facts, 540, 1178, 30, t.team && o.winner !== null ? teams[o.winner] : "#d9d6f2", { weight: 700 });

  // the ticket: whoever sees this can start their own
  rounded(c, 60, 1212, 960, 192, 44);
  c.fillStyle = "#ffffff";
  c.shadowColor = th.neon;
  c.shadowBlur = 50;
  c.fill();
  c.shadowBlur = 0;
  const qr = qrcode(0, "L");
  qr.addData(t.qr);
  qr.make();
  const n = qr.getModuleCount();
  const S = 164;
  // (round shared edges, so squares side by side have no seams)
  const edge = (i: number) => Math.round((i * S) / n);
  c.fillStyle = night;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) c.fillRect(836 + edge(x), 1226 + edge(y), edge(x + 1) - edge(x), edge(y + 1) - edge(y));
  say(t.brand, 108, 1296, 54, night, { align: "left", font: display, width: 680 });
  say(t.cta, 108, 1344, 32, night, { align: "left", width: 680 });
  say(`${t.site} · ${t.date}`, 108, 1382, 25, "#4a4670", { align: "left", weight: 700, width: 680 });
  return canvas;
}
