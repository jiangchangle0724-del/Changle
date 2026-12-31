/**
 * Tonight's dictionary, drawn on a canvas: a page of it in its cover, everyone at the table an entry, the
 * words the table learned under them, and a code to come and play. 1080 wide, as tall as it needs and never
 * shorter than 3:4 (the shape Xiaohongshu shows whole). Drawn in the phone; nothing is sent anywhere until
 * the player shares it. Loaded only when asked for (it brings the QR code maker with it).
 */
import QRCode from "qrcode";
import { art } from "../../lib/art";
import { few } from "./Entry";
import { wrap } from "./lines";
import { songReady } from "./song";
import { THING } from "./things";

export type NightPage = {
  lang: "zh" | "en";
  game: string;
  title: string;
  date: string;
  /** which day in a row it is, for whoever plays alone (soloRules.ts runAfter) */
  run?: string;
  /** a night of its own (New Year's, tonight.ts nightName): its picture, stuck on beside the title like a sticker */
  badge?: string;
  people: { name: string; kind: string; means: string; use: string; score: string; color: string; first: boolean }[];
  /** `quiz`: its meaning is blacked out, for whoever is sent this and has yet to guess; `right`: red pencil beside it, as in a school book */
  words: { main: string; sub: string; means: string; quiz?: boolean; right?: boolean }[];
  wordsHeading: string;
  scan: string;
  /** the game in one line, for whoever sees the picture and wasn't there */
  about: string;
  url: string;
  site: string;
  gel: string;
};

type Ctx = CanvasRenderingContext2D;
const W = 1080;
const EDGE = 44; // the cover's border round the page
const PAD = 84; // the page's margin, to its red line's right
const RIGHT = 60;
const INK = "#2b2140";
const INK2 = "#6d6183";
const RED = "#c8302f";
const RULE = "#d8c59b";
const PAPER = "#fdf3dc";
const GOLD = "#ffd479";

function load(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`picture: ${src}`));
    img.src = src;
  });
}

/**
 * The letters, each face from one size of it: measured at 100 and drawn at a scale. And only Latin letters are
 * measured: a Chinese character is as wide as it is high, and to measure one on a canvas an iPhone works out its
 * outline first, for every size and weight anew (two seconds for a page of them in the simulator, 2026-12-23).
 */
const EM = 100;
const SQUARE = "\\u2e80-\\u9fff\\uf900-\\ufaff\\uff01-\\uff60\\u{20000}-\\u{3ffff}";
/** a line in pieces: Chinese characters, spaces, words */
const PIECES = new RegExp(`([${SQUARE}]+)|\\s+|[^\\s${SQUARE}]+`, "gu");
type Face = "serif" | "slant" | "note" | "strong" | "text" | "display";
/** What stands small beside a headword leans; Chinese characters never do. */
const beside = (text: string, zh: Face): Face => (/\p{Script=Han}/u.test(text) ? zh : "slant");

function letters(faces: Record<Face, string>) {
  const known = new Map<string, number>();
  let ctx: Ctx;
  let now: Face | "" = "";
  const use = (face: Face) => {
    if (now === face) return;
    ctx.font = faces[face];
    now = face;
  };
  return {
    /** (a canvas that has been given its size has forgotten its font) */
    on(c: Ctx) {
      ctx = c;
      now = "";
    },
    width(face: Face, px: number, text: string) {
      let em = 0;
      for (const [piece, squares] of text.matchAll(PIECES)) {
        const key = `${face} ${piece}`;
        let w = squares ? [...squares].length * EM : known.get(key);
        if (w === undefined) {
          use(face);
          w = ctx.measureText(piece).width;
          known.set(key, w);
        }
        em += w;
      }
      return (em * px) / EM;
    },
    put(face: Face, px: number, text: string, x: number, y: number) {
      use(face);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(px / EM, px / EM);
      ctx.fillText(text, 0, 0);
      ctx.restore();
    },
    /** the largest size, from `start` down to `min`, at which it is no wider than `max` */
    fit(face: Face, text: string, max: number, start: number, min: number) {
      return Math.max(min, Math.min(start, Math.floor((start * max) / Math.max(1, this.width(face, start, text)))));
    },
  };
}

/** Its turn for the page, whenever this has had it for a while: someone is looking at the last screen meanwhile. */
function breather() {
  let since = performance.now();
  return async () => {
    if (performance.now() - since < 12) return;
    await new Promise((go) => setTimeout(go));
    since = performance.now();
  };
}

export async function drawNight(p: NightPage): Promise<HTMLCanvasElement> {
  const css = getComputedStyle(document.documentElement);
  const body = css.getPropertyValue("--font-text").trim() || "sans-serif";
  const display = css.getPropertyValue("--font-display").trim() || "sans-serif";
  const serif = css.getPropertyValue("--sf-serif").trim() || "serif";
  const printed = [p.title, ...p.people.map((x) => `${x.name}〔${x.kind}〕`), ...p.words.map((w) => w.main)].join("");
  const [paper, cap, toy, badge] = await Promise.all([load(THING.page), load(THING.mortar), load(art("hero", "straightface")), p.badge ? load(p.badge) : null, songReady(printed)]);

  const X = EDGE + PAD;
  const inner = W - EDGE - RIGHT - X;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = 10;
  let ctx = canvas.getContext("2d")!;
  const type = letters({
    serif: `900 ${EM}px ${serif}`,
    slant: `italic 500 ${EM}px ${serif}`,
    note: `500 ${EM}px ${css.getPropertyValue("--sf-note").trim() || "serif"}`,
    strong: `600 ${EM}px ${body}`,
    text: `400 ${EM}px ${body}`,
    display: `800 ${EM}px ${display}`,
  });
  type.on(ctx);
  const breathe = breather();

  // measured and drawn by the same steps: once without ink to learn how tall it is, then for real
  const page = async (ink: boolean): Promise<number> => {
    const put = (face: Face, px: number, s: string, x: number, y: number) => ink && type.put(face, px, s, x, y);
    const lines = (face: Face, px: number, s: string, max: number) => wrap((t) => type.width(face, px, t), s, max);
    const line = (y: number, w = 2, color = RULE) => {
      if (!ink) return;
      ctx.fillStyle = color;
      ctx.fillRect(X, y, inner, w);
    };
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    let y = EDGE + 118;
    ctx.fillStyle = INK;
    // (what stands at the right of it: the toy, and on a New Year's night the sticker beside that)
    const aside = badge ? 336 : 250;
    put("serif", type.fit("serif", p.title, inner - aside, 92, 54), p.title, X, y);
    // 骰子团子 with its book, sitting on the line under the title
    if (ink) ctx.drawImage(toy, X + inner - 232, y - 142, 250, 250);
    if (ink && badge) {
      ctx.save();
      ctx.translate(X + inner - 236, y + 12);
      ctx.rotate(-0.16);
      ctx.beginPath();
      ctx.arc(0, 0, 58, 0, Math.PI * 2);
      ctx.fillStyle = GOLD;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, 52, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(badge, -58, -58, 116, 116);
      ctx.restore();
    }
    y += 54;
    ctx.fillStyle = INK2;
    const under = [p.game, p.date, p.run].filter(Boolean).join(" · ");
    put("strong", type.fit("strong", under, inner - aside - 12, 30, 22), under, X, y);
    y += 34;
    line(y, 4);
    line(y + 9, 2);
    y += 26;

    for (const [i, x] of p.people.entries()) {
      await breathe();
      y += 78;
      // their colour, as a bookmark at the page's edge
      if (ink) {
        ctx.fillStyle = x.color;
        ctx.beginPath();
        ctx.moveTo(W - EDGE + 6, y - 44);
        ctx.lineTo(W - EDGE - 40, y - 44);
        ctx.lineTo(W - EDGE - 26, y - 22);
        ctx.lineTo(W - EDGE - 40, y);
        ctx.lineTo(W - EDGE + 6, y);
        ctx.closePath();
        ctx.fill();
      }
      const sw = type.width("strong", 30, x.score);
      ctx.fillStyle = INK;
      const px = type.fit("serif", x.name, inner - sw - 180, 58, 30);
      put("serif", px, x.name, X, y);
      const nw = type.width("serif", px, x.name);
      if (x.first && ink) ctx.drawImage(cap, X - 34, y - 104, 84, 84 * (cap.naturalHeight / cap.naturalWidth));
      ctx.fillStyle = INK2;
      put(beside(x.kind, "note"), 30, p.lang === "zh" ? `〔${x.kind}〕` : x.kind, X + nw + 16, y);
      ctx.fillStyle = RED;
      put("strong", 30, x.score, X + inner - sw - 24, y);
      y += 54;
      ctx.fillStyle = INK;
      for (const l of lines("strong", 34, x.means, inner - 10)) {
        put("strong", 34, l, X, y);
        y += 48;
      }
      ctx.fillStyle = INK2;
      for (const l of lines("text", 30, x.use, inner - 10)) {
        put("text", 30, l, X, y);
        y += 44;
      }
      y += 6;
      if (i < p.people.length - 1) line(y);
    }

    /** a teacher's red pencil: right, or not */
    const mark = (right: boolean, x: number, my: number) => {
      if (!ink) return;
      ctx.strokeStyle = RED;
      ctx.lineWidth = 7;
      ctx.lineCap = ctx.lineJoin = "round";
      ctx.beginPath();
      if (right) {
        ctx.moveTo(x - 21, my - 1);
        ctx.lineTo(x - 7, my + 15);
        ctx.quadraticCurveTo(x + 5, my - 12, x + 27, my - 25);
      } else {
        ctx.moveTo(x - 15, my - 17);
        ctx.lineTo(x + 16, my + 13);
        ctx.moveTo(x + 14, my - 19);
        ctx.lineTo(x - 16, my + 14);
      }
      ctx.stroke();
    };

    // the words
    y += 40;
    if (ink) {
      ctx.fillStyle = INK;
      ctx.fillRect(X, y, inner, 58);
      ctx.fillStyle = PAPER;
      put("strong", 30, p.wordsHeading, X + 22, y + 40);
    }
    y += 58 + 14;
    for (const w of p.words) {
      await breathe();
      // (one or two characters: larger, as on the slips)
      const top = { "is-char": 76, "is-pair": 52, "": w.quiz ? 46 : 40 }[few(w.main)];
      // (five of them, and the picture is still 3:4)
      y += (w.quiz ? 54 : 50) + (top - 40) * 0.8;
      if (w.right !== undefined) mark(w.right, X + inner - 34, y - 14);
      const room = inner - (w.right === undefined ? 0 : 84);
      ctx.fillStyle = INK;
      const px = type.fit("serif", w.main, room - (w.quiz ? 150 : 0), top, 24);
      put("serif", px, w.main, X, y);
      let end = type.width("serif", px, w.main);
      const small = Math.min(28, px);
      ctx.fillStyle = INK2;
      const side = beside(w.sub, "text");
      const sw = w.sub ? 18 + type.width(side, small, w.sub) : 0;
      if (sw && end + sw <= room - (w.quiz ? 150 : 0)) {
        put(side, small, w.sub, X + end + 18, y);
        end += sw;
      }
      if (w.quiz) {
        // from the word to the mark, like the dots in a book's contents
        ctx.fillStyle = INK;
        if (ink) ctx.fillRect(X + end + 24, y - 31, room - end - 24, 36);
        y += 37;
        continue;
      }
      y += 44;
      for (const l of lines("text", 28, w.means, inner)) {
        put("text", 28, l, X, y);
        y += 41;
      }
      y += 4;
    }
    return y;
  };

  const FOOT = 300;
  const need = (await page(false)) + 30 + FOOT;
  const H = Math.max(1440, Math.ceil(need));
  canvas.height = H;
  ctx = canvas.getContext("2d")!;
  type.on(ctx);

  // the cover, and the page in it
  ctx.fillStyle = p.gel;
  ctx.fillRect(0, 0, W, H);
  const sheen = ctx.createLinearGradient(0, 0, W, H);
  sheen.addColorStop(0, "rgba(255,255,255,0.28)");
  sheen.addColorStop(0.35, "rgba(255,255,255,0)");
  sheen.addColorStop(1, "rgba(20,8,60,0.5)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 4;
  ctx.strokeRect(16, 16, W - 32, H - 32);
  ctx.save();
  ctx.shadowColor = "rgba(12,6,34,0.55)";
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = PAPER;
  ctx.fillRect(EDGE, EDGE, W - EDGE * 2, H - EDGE * 2);
  ctx.restore();
  ctx.globalCompositeOperation = "multiply";
  ctx.drawImage(paper, EDGE, EDGE, W - EDGE * 2, H - EDGE * 2);
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "rgba(200,48,47,0.4)";
  ctx.fillRect(X - 34, EDGE, 3, H - EDGE * 2);

  await breathe();
  await page(true);

  // the way in: a code to scan, and the address
  const fy = H - EDGE - 236;
  ctx.fillStyle = RULE;
  ctx.fillRect(X, fy - 34, inner, 4);
  ctx.fillRect(X, fy - 25, inner, 2);
  const qr = QRCode.create(p.url, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const cell = Math.floor(198 / n);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(X, fy, cell * n + 24, cell * n + 24);
  ctx.fillStyle = INK;
  for (let row = 0; row < n; row++) for (let col = 0; col < n; col++) if (qr.modules.get(row, col)) ctx.fillRect(X + 12 + col * cell, fy + 12 + row * cell, cell, cell);
  const fx = X + cell * n + 24 + 40;
  ctx.fillStyle = INK;
  const room = X + inner - fx;
  // (Chinese has no display face of its own: no need to look for one)
  const loud: Face = p.lang === "zh" ? "strong" : "display";
  type.put(loud, type.fit(loud, p.scan, room, 46, 28), p.scan, fx, fy + 50);
  ctx.fillStyle = INK2;
  let ly = fy + 98;
  // (nothing is left over for a second line of its own: a little smaller, and all of it is on the first)
  const set = [28, 27, 26].map((px) => ({ px, lines: wrap((t) => type.width("text", px, t), p.about, room) }));
  const about = set.find(({ lines }) => lines.length < 2 || lines.at(-1)!.length > 4) ?? set[0];
  for (const l of about.lines.slice(0, 2)) {
    type.put("text", about.px, l, fx, ly);
    ly += 40;
  }
  ctx.fillStyle = INK;
  type.put("strong", 32, p.site, fx, Math.max(ly + 10, fy + 170));
  return canvas;
}
