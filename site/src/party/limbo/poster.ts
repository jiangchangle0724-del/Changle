import QRCode from "qrcode";
import { recapLink } from "../../games/recapPoster";
import type { Lang } from "../../i18n";
import { blend, hourAt, type Hour } from "./hours";
import type { Framing } from "./scene3d/world";

/**
 * 林波舞's poster: how the night ended, as one picture to send to the group chat. It is the game's own
 * last picture, three by four: the evening of the deepest bar anyone got under (so the deeper they went,
 * the darker it is), the champion's name standing on the horizon and in the water, everybody round
 * them exactly as they are on the stage right now (`people`: world.ts `still`), the standings, and a code
 * to come and try. Drawn on this phone; it goes nowhere until its owner sends it (Keepsake.tsx).
 */

export type PosterRow = { place: number; name: string; color: string; title: string; mark: string };
export type Poster = {
  lang: Lang;
  /** the giant word, and the line over it */
  word: string;
  over: string;
  /** the deepest bar anyone got under: whose evening it is (degrees) */
  angle: number;
  /** everyone in order, the winner first (nobody, for someone who played alone) */
  rows: PosterRow[];
  /** instead of them, for someone who played alone: a dare in big letters, and a line under it */
  dare?: [string, string];
  /** the way it was played, and the day */
  sub: string;
  /** under the code */
  scan: string;
  gel: string;
  /** Draws everybody (world.ts `still`); no picture where the stage has none. */
  people: (frame: Framing, take: (picture: HTMLCanvasElement) => void) => void;
};

/** Three by four: how 小红书 and 朋友圈 show a picture whole. */
export const W = 1080;
export const H = 1440;
/** The horizon, the feet of whoever stands nearest, and where the words under the picture begin. */
const LINE = 520;
const FOOT = 1004;
const PANEL = 1062;
const EDGE = 60;
/** Names in the standings at most: the code beside them has to be big enough to scan off a phone. */
const ROWS = 5;

const alpha = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};
const sheet = (w: number, h: number) => {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  return [cv, cv.getContext("2d")!] as const;
};

/** Words cut to a width, with an ellipsis (a name can be an emoji that is several letters long: whole ones only). */
function fit(c: CanvasRenderingContext2D, text: string, width: number): string {
  if (c.measureText(text).width <= width) return text;
  const letters = "Segmenter" in Intl ? Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), (s) => s.segment) : Array.from(text);
  while (letters.length > 1 && c.measureText(letters.join("") + "…").width > width) letters.pop();
  return letters.join("") + "…";
}

/** The sky and the water at this hour: the page's own (styles/limbo.css), painted. */
function evening(c: CanvasRenderingContext2D, hour: Hour, angle: number) {
  const night = "#0e0c22";
  const up = c.createLinearGradient(0, LINE, 0, LINE - H);
  up.addColorStop(0, hour.low);
  up.addColorStop(0.05, blend(hour.mid, hour.low, 0.55));
  up.addColorStop(0.18, hour.mid);
  up.addColorStop(0.42, hour.top);
  c.fillStyle = up;
  c.fillRect(0, 0, W, LINE);
  const down = c.createLinearGradient(0, LINE, 0, LINE + H);
  down.addColorStop(0, blend(hour.top, hour.low, 0.82));
  down.addColorStop(0.08, blend(hour.top, hour.mid, 0.88));
  down.addColorStop(0.24, blend(hour.top, hour.mid, 0.5));
  down.addColorStop(0.46, blend(night, hour.top, 0.7));
  c.fillStyle = down;
  c.fillRect(0, LINE, W, H - LINE);

  // the stars, and their doubles in the water
  if (hour.stars > 0.02) {
    let seed = 41;
    const next = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < 260; i++) {
      const x = next() * W;
      const y = next() ** 0.85 * LINE * 0.94;
      const r = 0.9 + next() ** 6 * 3;
      const a = (0.35 + next() * 0.65) * hour.stars;
      c.fillStyle = next() > 0.8 ? alpha("#cfe4ff", a) : alpha("#ffffff", a);
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = alpha("#ffffff", a * 0.32);
      c.beginPath();
      c.ellipse(x, LINE + (LINE - y) * 0.9, r * 0.8, r * 2.2, 0, 0, Math.PI * 2);
      c.fill();
    }
  }
  // the green light over the last bars: curtains of it, thick and thin
  const aurora = Math.max(0, Math.min(1, (angle - 74) / 12));
  if (aurora > 0) {
    c.save();
    c.globalCompositeOperation = "screen";
    for (let x = -60; x < W + 60; x += 7) {
      const wave = Math.sin(x * 0.006 + 1.2) * 46 + Math.sin(x * 0.017) * 20;
      const k = 0.5 + 0.5 * Math.sin(x * 0.011 + 0.6) * Math.sin(x * 0.0043 + 2);
      const foot = LINE - 96 + wave;
      const tall = 250 + 130 * k;
      const g = c.createLinearGradient(0, foot, 0, foot - tall);
      g.addColorStop(0, alpha("#4be38f", 0));
      g.addColorStop(0.16, alpha("#4be38f", 0.34 * k * aurora));
      g.addColorStop(0.55, alpha("#4be38f", 0.13 * k * aurora));
      g.addColorStop(0.8, alpha("#8c86ff", 0.12 * k * aurora));
      g.addColorStop(1, alpha("#8c86ff", 0));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x - 9, foot);
      c.lineTo(x + 9, foot);
      c.lineTo(x + 45, foot - tall);
      c.lineTo(x + 27, foot - tall);
      c.fill();
    }
    c.restore();
  }

  // the sun, as low as the bar, and the same sun in the water, broken into strokes
  const r = 330;
  const sunY = LINE - hour.sun * r;
  if (hour.sun > -1) {
    c.save();
    c.beginPath();
    c.rect(0, 0, W, LINE);
    c.clip();
    const halo = c.createRadialGradient(W / 2, sunY, r * 0.9, W / 2, sunY, r * 1.5);
    halo.addColorStop(0, alpha(hour.glow, 0.42));
    halo.addColorStop(1, alpha(hour.glow, 0));
    c.fillStyle = halo;
    c.fillRect(0, 0, W, LINE);
    const face = c.createLinearGradient(0, sunY - r, 0, sunY + r);
    face.addColorStop(0, hour.sunTop);
    face.addColorStop(0.82, hour.sunLow);
    c.fillStyle = face;
    c.beginPath();
    c.arc(W / 2, sunY, r, 0, Math.PI * 2);
    c.fill();
    c.restore();
    const [cv, g] = sheet(W, H - LINE);
    const low = hour.sun * r;
    const mirror = g.createLinearGradient(0, low - r, 0, low + r);
    mirror.addColorStop(0.18, hour.sunLow);
    mirror.addColorStop(1, hour.sunTop);
    g.fillStyle = mirror;
    g.beginPath();
    g.arc(W / 2, low, r, 0, Math.PI * 2);
    g.fill();
    g.globalCompositeOperation = "destination-out";
    for (let y = 0; y < H - LINE; y += 26) {
      g.fillStyle = `rgba(0, 0, 0, ${0.62 + 0.3 * Math.min(1, y / 420)})`;
      g.fillRect(0, y + 13, W, 7 + y * 0.012);
    }
    const fade = g.createLinearGradient(0, 0, 0, 640);
    fade.addColorStop(0, "rgba(0, 0, 0, 0.26)");
    fade.addColorStop(1, "#000");
    g.fillStyle = fade;
    g.fillRect(0, 0, W, H - LINE);
    c.drawImage(cv, 0, LINE);
  }
  if (hour.moon > 0.05) {
    // (up in the corner, where no name reaches)
    const x = W * 0.15;
    const y = LINE - 210 - hour.moon * 110;
    const glow = c.createRadialGradient(x, y, 40, x, y, 330);
    glow.addColorStop(0, `rgba(200, 210, 255, ${0.42 * hour.moon})`);
    glow.addColorStop(1, "rgba(160, 176, 255, 0)");
    c.fillStyle = glow;
    c.fillRect(0, 0, W, LINE);
    const face = c.createRadialGradient(x - 17, y - 20, 4, x, y, 62);
    face.addColorStop(0, "#fffef6");
    face.addColorStop(0.62, "#e6e4ff");
    face.addColorStop(1, "#b9bdf0");
    c.globalAlpha = Math.min(1, hour.moon * 6);
    c.fillStyle = face;
    c.beginPath();
    c.arc(x, y, 60, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
    // its road on the water
    for (let i = 0; i < 16; i++) {
      const k = i / 16;
      c.fillStyle = `rgba(214, 220, 255, ${0.3 * hour.moon * (1 - k)})`;
      c.beginPath();
      c.ellipse(x + Math.sin(i * 2.3) * 14, LINE + 16 + i * i * 1.9 + i * 12, 58 - 22 * k + Math.sin(i * 1.7) * 13, 3 + 2 * k, 0, 0, Math.PI * 2);
      c.fill();
    }
  }
  // the glow along the horizon
  c.save();
  c.translate(W / 2, LINE);
  c.scale(1, 0.2);
  const haze = c.createRadialGradient(0, 0, 0, 0, 0, W * 0.72);
  haze.addColorStop(0, alpha(hour.glow, 0.7));
  haze.addColorStop(0.46, alpha(hour.glow, 0.24));
  haze.addColorStop(0.95, alpha(hour.glow, 0));
  c.fillStyle = haze;
  c.fillRect(-W, -W, W * 2, W * 2);
  c.restore();
}

/** The giant word, its ink standing on the horizon, and upside down in the water under it. */
function giant(c: CanvasRenderingContext2D, word: string, face: string, shade: string): number {
  const font = (px: number) => `900 ${px}px ${face}`;
  c.font = font(200);
  const m = c.measureText(word);
  const wide = m.actualBoundingBoxLeft + m.actualBoundingBoxRight || m.width;
  const tall = m.actualBoundingBoxAscent + Math.max(0, m.actualBoundingBoxDescent);
  const px = Math.max(60, Math.min(((W - EDGE * 2) / Math.max(1, wide)) * 200, (268 / Math.max(1, tall)) * 200));
  const k = px / 200;
  const x = W / 2 - ((m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2) * k;
  const foot = Math.max(0, m.actualBoundingBoxDescent) * k;
  const top = m.actualBoundingBoxAscent * k + foot;
  c.textAlign = "left";
  c.textBaseline = "alphabetic";
  // (in the water first: dimmer, and gone a little way down)
  const [cv, g] = sheet(W, 260);
  g.font = font(px);
  g.fillStyle = "#f5f4fd";
  g.setTransform(1, 0, 0, -0.82, 0, 6);
  g.fillText(word, x, -foot);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "destination-in";
  const fade = g.createLinearGradient(0, 0, 0, Math.min(250, top * 0.74));
  fade.addColorStop(0, "rgba(0, 0, 0, 0.36)");
  fade.addColorStop(1, "rgba(0, 0, 0, 0)");
  g.fillStyle = fade;
  g.fillRect(0, 0, W, 260);
  c.drawImage(cv, 0, LINE);
  c.save();
  c.font = font(px);
  c.fillStyle = "#f5f4fd";
  c.shadowColor = alpha(shade, 0.62);
  c.shadowBlur = 40;
  c.shadowOffsetY = 6;
  c.fillText(word, x, LINE - foot);
  c.restore();
  return LINE - top;
}

/** The whole poster. */
export async function paintPoster(p: Poster): Promise<HTMLCanvasElement> {
  const css = getComputedStyle(document.documentElement);
  const display = css.getPropertyValue("--font-display").trim() || "sans-serif";
  const body = css.getPropertyValue("--font-text").trim() || "sans-serif";
  const all = [p.word, p.over, p.sub, p.scan, ...(p.dare ?? []), ...p.rows.flatMap((r) => [r.name, r.title, r.mark])].join("");
  await Promise.all([document.fonts.load(`900 100px ${display}`, all + "0123456789°"), document.fonts.load(`700 40px ${body}`, all)]).catch(() => undefined);
  const [cv, c] = sheet(W, H);
  const hour = hourAt(p.angle);
  evening(c, hour, p.angle);
  const top = giant(c, p.word, display, hour.top);

  // everybody, their lanterns and the paper in the air: over the word, under everything else there is to read
  // (a long name is a low one: the champion's hands would be all over it)
  p.people({ w: W, h: H, sky: LINE, foot: FOOT, under: LINE - top < 175 }, (picture) => c.drawImage(picture, 0, 0, W, H));

  // over the word: what they are
  c.textBaseline = "middle";
  c.textAlign = "center";
  c.font = `800 40px ${body}`;
  const over = fit(c, p.over, W - 220);
  const w = c.measureText(over).width + 64;
  const y = Math.max(140, top - 62);
  c.fillStyle = "rgba(14, 12, 34, 0.6)";
  c.beginPath();
  c.roundRect(W / 2 - w / 2, y - 35, w, 70, 35);
  c.fill();
  c.fillStyle = "#f5f4fd";
  c.fillText(over, W / 2, y + 2);

  // the game and the day, small, across the top
  c.textAlign = "left";
  c.shadowColor = alpha(hour.top, 0.7);
  c.shadowBlur = 14;
  c.font = `900 34px ${display}`;
  c.fillStyle = "#f5f4fd";
  c.fillText(p.lang === "zh" ? "林波舞" : "Limbo", EDGE, 74);
  c.textAlign = "right";
  c.font = `700 28px ${body}`;
  c.fillText(p.sub, W - EDGE, 74);
  c.shadowColor = "transparent";
  c.shadowBlur = 0;

  // the night comes up under the words
  const dark = c.createLinearGradient(0, PANEL - 150, 0, PANEL + 40);
  dark.addColorStop(0, "rgba(14, 12, 34, 0)");
  dark.addColorStop(1, "rgba(14, 12, 34, 0.86)");
  c.fillStyle = dark;
  c.fillRect(0, PANEL - 150, W, H);

  // the code
  const side = 248;
  const qx = W - EDGE - side;
  const qy = PANEL;
  c.fillStyle = "#ffffff";
  c.beginPath();
  c.roundRect(qx, qy, side, side, 30);
  c.fill();
  const code = QRCode.create(recapLink("limbo"), { errorCorrectionLevel: "M" }).modules;
  const unit = Math.floor((side - 40) / code.size);
  const pad = (side - unit * code.size) / 2;
  c.fillStyle = "#0e0c22";
  for (let row = 0; row < code.size; row++) for (let col = 0; col < code.size; col++) if (code.data[row * code.size + col]) c.fillRect(qx + pad + col * unit, qy + pad + row * unit, unit, unit);
  c.textAlign = "center";
  c.font = `800 27px ${body}`;
  c.fillStyle = "#f5f4fd";
  c.fillText(fit(c, p.scan, side + 60), qx + side / 2, qy + side + 34);
  c.font = `700 23px ${body}`;
  c.fillStyle = p.gel;
  c.fillText("changle.ca", qx + side / 2, qy + side + 70);

  // the standings
  const wide = qx - EDGE - 40;
  const shown = p.rows.slice(0, p.rows.length > ROWS ? ROWS - 1 : ROWS);
  const more = p.rows.length - shown.length;
  const lines = shown.length + (more ? 1 : 0);
  const step = Math.min(82, Math.floor((side + 84) / Math.max(1, lines)));
  const high = Math.min(68, step - 8);
  let ry = PANEL + Math.max(0, (side + 84 - step * lines) / 2);
  shown.forEach((r, i) => {
    const first = i === 0;
    const mid = ry + high / 2 + 1;
    c.fillStyle = first ? r.color : "rgba(255, 255, 255, 0.09)";
    c.beginPath();
    c.roundRect(EDGE, ry, wide, high, 22);
    c.fill();
    c.textAlign = "left";
    c.font = `900 32px ${display}`;
    c.fillStyle = first ? "#0e0c22" : r.color;
    c.fillText(String(r.place), EDGE + 26, mid);
    c.textAlign = "right";
    c.font = `800 32px ${display}`;
    c.fillStyle = first ? "#0e0c22" : "#f5f4fd";
    c.fillText(r.mark, EDGE + wide - 26, mid);
    const mark = c.measureText(r.mark).width;
    c.font = `600 25px ${body}`;
    c.fillStyle = first ? "#0e0c22" : "#b6b4d0";
    c.fillText(r.title, EDGE + wide - 26 - mark - 22, mid);
    const title = c.measureText(r.title).width;
    c.textAlign = "left";
    c.font = `800 33px ${body}`;
    c.fillStyle = first ? "#0e0c22" : "#f5f4fd";
    c.fillText(fit(c, r.name, wide - 26 - mark - 22 - title - 26 - 76), EDGE + 82, mid);
    ry += step;
  });
  if (more) {
    c.textAlign = "left";
    c.font = `700 27px ${body}`;
    c.fillStyle = "#b6b4d0";
    c.fillText(p.lang === "zh" ? `还有 ${more} 个人` : `and ${more} more`, EDGE + 82, ry + high / 2);
  }
  if (p.dare) {
    c.textAlign = "left";
    let px = 62;
    do c.font = `900 ${px}px ${display}`;
    while (c.measureText(p.dare[0]).width > wide && (px -= 2) > 30);
    c.fillStyle = "#f5f4fd";
    c.fillText(p.dare[0], EDGE, PANEL + 112);
    c.font = `800 34px ${body}`;
    c.fillStyle = p.gel;
    c.fillText(fit(c, p.dare[1], wide), EDGE, PANEL + 186);
  }
  return cv;
}

export const pictureOf = (cv: HTMLCanvasElement) => new Promise<Blob>((done, fail) => cv.toBlob((b) => (b ? done(b) : fail(new Error("no picture"))), "image/jpeg", 0.93));
