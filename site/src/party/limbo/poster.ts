import QRCode from "qrcode";
import { recapLink } from "../../games/recapPoster";
import type { Lang } from "../../i18n";
import { hourAt } from "./hours";
import type { Framing } from "./scene3d/world";
import { alpha, evening, fit, sheet, typefaces, type Plane } from "./sky";

/**
 * 林波舞's poster: how the night ended, as one picture to send to the group chat. It is the game's own
 * last picture, three by four: the evening of the deepest bar anyone got under (so the deeper they went,
 * the darker it is), the champion's name standing on the horizon and in the water, everybody round
 * them exactly as they are on the stage right now (`people`: world.ts `still`), the standings, and a code
 * to come and try. Drawn on this phone; it goes nowhere until its owner sends it (Keepsake.tsx).
 */

export type PosterRow = { place: number; name: string; color: string; title: string; mark: string; /** a word after the name (ease.ts `easeWord`) */ chip?: string };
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
/** (the moon up in the corner, where no name reaches) */
const SKY: Plane = { w: W, h: H, line: LINE, span: H, sun: 330, stars: 260, moon: [0.15, 210, 320], aurora: 1 };
/** Names in the standings at most: the code beside them has to be big enough to scan off a phone. */
const ROWS = 5;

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
  const { display, body } = await typefaces([p.word, p.over, p.sub, p.scan, ...(p.dare ?? []), ...p.rows.flatMap((r) => [r.name, r.title, r.mark, r.chip ?? ""])].join(""));
  const [cv, c] = sheet(W, H);
  const hour = hourAt(p.angle);
  evening(c, SKY, hour, p.angle);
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
    // (after their name: their bar was two notches higher)
    c.font = `800 23px ${body}`;
    const chip = r.chip ? c.measureText(r.chip).width + 26 : 0;
    c.font = `800 33px ${body}`;
    c.fillStyle = first ? "#0e0c22" : "#f5f4fd";
    const called = fit(c, r.name, wide - 26 - mark - 22 - title - 26 - 76 - (chip ? chip + 14 : 0));
    c.fillText(called, EDGE + 82, mid);
    if (r.chip) {
      const x = EDGE + 82 + c.measureText(called).width + 14;
      c.fillStyle = first ? "rgba(14, 12, 34, 0.86)" : "rgba(255, 255, 255, 0.12)";
      c.beginPath();
      c.roundRect(x, mid - 20, chip, 38, 19);
      c.fill();
      c.font = `800 23px ${body}`;
      c.fillStyle = p.gel;
      c.fillText(r.chip, x + 13, mid);
    }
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
