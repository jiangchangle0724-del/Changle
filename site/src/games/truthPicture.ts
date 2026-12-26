/**
 * 真心话大冒险 · a question card as one picture to send: the card standing on the table, the bottle lying
 * along its top with its mouth at whoever it picked, who looks out over the edge. The table and the
 * bottle are a picture (art/v1/truth/shot-*.webp, drawn by scripts/art/truth_shot.py, which has the
 * card's place too); the card, its words, the person and the code are painted over it. With a photo of it
 * being done, the photo is the whole picture and the card lies along its foot. All of it on this phone:
 * it goes nowhere until its owner sends it (TruthShot.tsx).
 */
import QRCode from "qrcode";
import type { Heat } from "../data/truthDare";
import type { From } from "../data/truthWorld";
import type { Lang } from "../i18n";
import { fitName, recapDate, recapLink } from "./recapPoster";
import { CROWN, drawMood, type Moods } from "../online/table/moods";
import type { Season } from "../shared/season";
import { bodyOf, capOf, FACE, hatArt, ROUND, toyRise, wornBy, type Wear } from "./TruthDumpling";
import { paintGarland } from "./TruthFest";
import { FLAG, flagArt, STAMP, STAMP_EDGE } from "./TruthFrom";
import { pictureOf } from "./truthGlass";
import { breakLines, fitLines, marked, phrasesOf } from "./truthRules";

export type Photo = CanvasImageSource & { width: number; height: number };
export type Shot = {
  lang: Lang;
  kind: "truth" | "dare";
  heat: Heat;
  words: string;
  /** whoever the bottle picked: their color, and their name where friends will see it */
  color: string;
  /** ...what they have on (online) */
  wear?: Wear;
  /** ...or their own 公仔, if that's the face they show (online). Only next to their name: strangers get a dumpling */
  toy?: Moods;
  name?: string;
  /** how it went, once it's over */
  how?: "done" | "paid";
  /** nobody drinks at this table (family mode, or a penalty of their own) */
  dry: boolean;
  /** a card that only comes up on this feast (TruthFest.tsx): its lights along the top */
  feast?: Season;
  /** a card from another country (TruthFrom.tsx): from where, over the words */
  world?: From;
  /** with the code to come and play; without it nothing on the picture leads anywhere (小红书 takes such notes down) */
  code: boolean;
  photo?: Photo;
};

export const SHOT = { w: 1080, h: 1440 };
const { w: W, h: H } = SHOT;
type Box = { x: number; y: number; w: number; h: number; r: number };
/** the card on the table: PLACE in scripts/art/truth_shot.py */
const CARD: Box = { x: 90, y: 250, w: 900, h: 670, r: 54 };
const LINK = recapLink("truth-or-dare");
type Pen = CanvasRenderingContext2D;

const SAYS = {
  truth: { zh: "真心话", en: "Truth" },
  dare: { zh: "大冒险", en: "Dare" },
  done: { truth: { zh: "答完了", en: "Answered" }, dare: { zh: "做到了", en: "Done!" } },
  paid: { zh: "认罚", en: "Penalty" },
  you: { truth: { zh: "换成你，敢说吗？", en: "Would you say it?" }, dare: { zh: "换成你，敢做吗？", en: "Would you do it?" } },
  scan: { zh: "长按或扫码就能玩，不用下载", en: "Scan it to play. Nothing to install." },
  game: { zh: "真心话大冒险", en: "Truth or Dare" },
  house: { zh: "开席 · 真心话大冒险", en: "Lazy Susan · Truth or Dare" },
};

/** lucide's zap, message-circle-question-mark and flame (24 by 24) */
const ICONS = {
  dare: ["M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"],
  truth: ["M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719", "M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3", "M12 17h.01"],
  flame: ["M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4"],
};
/** ...and its plane */
const PLANE = "M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z";

function palette() {
  const style = getComputedStyle(document.documentElement);
  const token = (name: string) => style.getPropertyValue("--" + name).trim();
  return {
    night: token("night"),
    moon: token("moon"),
    haze: token("haze"),
    paper: token("color-paper"),
    go: token("go"),
    stop: token("stop"),
    blue: token("gel-blue"),
    rose: token("gel-rose"),
    coral: token("gel-coral"),
    truth: token("gel-cyan"),
    dare: token("gel-amber"),
    text: token("font-text"),
    display: token("font-display"),
  };
}
type Palette = ReturnType<typeof palette>;

/** a color let through: canvas gradients need the same color at nothing, not black at nothing */
function sheer(color: string, a: number) {
  const hex = color.replace("#", "");
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex;
  return `rgba(${[0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) || 0).join(", ")}, ${a})`;
}

const load = async (src: string | undefined) => (src ? pictureOf(src).catch(() => null) : null);

const round = (c: Pen, { x, y, w, h, r }: Box) => {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
};
const inset = (b: Box, by: number): Box => ({ x: b.x + by, y: b.y + by, w: b.w - 2 * by, h: b.h - 2 * by, r: Math.max(0, b.r - by) });

/** light in an oval, as the page's own radial gradients are */
function oval(c: Pen, x: number, y: number, rx: number, ry: number, color: string, a: number, edge: number, over: Box) {
  c.save();
  round(c, over);
  c.clip();
  c.translate(x, y);
  c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, sheer(color, a));
  g.addColorStop(edge, sheer(color, 0));
  c.fillStyle = g;
  c.fillRect((over.x - x) / rx, (over.y - y) / ry, over.w / rx, over.h / ry);
  c.restore();
}

/** The card's stock, as on the table (.td-card): its kind's color, lit from the top left, a printed line inside the edge (`mail`: an airmail letter's stripes along it). */
function stock(c: Pen, b: Box, k: string, p: Palette, mail = false) {
  c.save();
  c.shadowColor = sheer(k, 0.6);
  c.shadowBlur = 80;
  c.fillStyle = k;
  round(c, b);
  c.fill();
  c.shadowColor = sheer(p.night, 0.55);
  c.shadowBlur = 40;
  c.shadowOffsetY = 18;
  c.fill();
  c.restore();
  c.fillStyle = k;
  round(c, b);
  c.fill();
  oval(c, b.x + b.w * 0.12, b.y, b.w * 1.3, b.h * 0.9, p.paper, 0.48, 0.58, b);
  oval(c, b.x + b.w, b.y + b.h * 1.1, b.w * 0.9, b.h * 0.7, p.night, 0.24, 0.7, b);
  c.strokeStyle = sheer(p.paper, 0.5);
  c.lineWidth = 3;
  round(c, inset(b, 1.5));
  c.stroke();
  if (mail) return stripes(c, b, p);
  c.strokeStyle = sheer(p.paper, 0.55);
  c.lineWidth = 5;
  round(c, inset(b, 22));
  c.stroke();
}

/** Red, white and blue, slanting along the edge (truthFrom.css .td-airmail). */
function stripes(c: Pen, b: Box, p: Palette) {
  const [wide, step] = [24, 42];
  c.save();
  // (between the card's edge and the same shape further in)
  const ring = new Path2D();
  for (const { x, y, w, h, r } of [b, inset(b, wide)]) ring.roundRect ? ring.roundRect(x, y, w, h, r) : ring.rect(x, y, w, h);
  round(c, b);
  c.clip();
  c.clip(ring, "evenodd");
  [p.stop, p.paper, p.blue, p.paper].forEach((color, i) => {
    c.fillStyle = color;
    for (let x = b.x - b.h + i * step; x < b.x + b.w; x += step * 4) {
      c.beginPath();
      c.moveTo(x, b.y + b.h);
      c.lineTo(x + step, b.y + b.h);
      c.lineTo(x + step + b.h, b.y);
      c.lineTo(x + b.h, b.y);
      c.closePath();
      c.fill();
    }
  });
  c.restore();
}

/** The stamp with its flag, `w` wide, a little askew, and the postmark over its corner. */
async function stampOf(c: Pen, world: From, x: number, y: number, w: number, p: Palette) {
  const flag = await load(flagArt(world.flag));
  c.save();
  c.translate(x, y);
  c.scale(w / STAMP.w, w / STAMP.w);
  c.translate(STAMP.w / 2, STAMP.h / 2);
  c.rotate(-0.087);
  c.translate(-STAMP.w / 2, -STAMP.h / 2);
  c.save();
  c.shadowColor = sheer(p.night, 0.45);
  c.shadowBlur = 8;
  c.shadowOffsetY = 4;
  c.fillStyle = p.paper;
  c.fill(new Path2D(STAMP_EDGE));
  c.restore();
  c.strokeStyle = sheer(p.night, 0.26);
  c.lineWidth = 1;
  c.strokeRect(5.5, 5.5, STAMP.w - 11, STAMP.h - 11);
  if (flag) c.drawImage(flag, FLAG.x - FLAG.r, FLAG.y - FLAG.r, FLAG.r * 2, FLAG.r * 2);
  c.beginPath();
  c.arc(FLAG.x, FLAG.y, FLAG.r + 0.5, 0, 2 * Math.PI);
  c.stroke();
  // the postmark, and the plane in it (lucide's, 24 by 24)
  c.globalAlpha = 0.62;
  c.translate(5, 52.5);
  c.rotate(0.24);
  c.strokeStyle = c.fillStyle = p.night;
  c.lineWidth = 2;
  c.beginPath();
  c.arc(0, 0, 13.6, 0, 2 * Math.PI);
  c.stroke();
  c.setLineDash([2.4, 1.6]);
  c.lineWidth = 1.5;
  c.beginPath();
  c.arc(0, 0, 9.6, 0, 2 * Math.PI);
  c.stroke();
  c.translate(-5.6, -5.6);
  c.scale(11.2 / 24, 11.2 / 24);
  c.fill(new Path2D(PLANE));
  c.restore();
}

/** Where it comes from, over the words, `room` wide: the stamp, the country, what they call it and what they do. How tall it came out. */
async function origin(c: Pen, s: Shot, x: number, y: number, room: number, p: Palette) {
  const { world, lang } = s;
  if (!world) return 0;
  const zh = lang === "zh";
  const wide = 104;
  const left = x + wide + 34;
  const w = room - wide - 34;
  const size = zh ? 31 : 29;
  const lead = size * (zh ? 1.42 : 1.32);
  c.font = `600 ${size}px ${p.text}`;
  const why = breakLines(world.why[lang], w, (t) => c.measureText(t).width);
  const tall = Math.max((wide * STAMP.h) / STAMP.w, 56 + why.length * lead);
  await stampOf(c, world, x, y + (tall - (wide * STAMP.h) / STAMP.w) / 2, wide, p);
  const top = y + (tall - 56 - why.length * lead) / 2;
  c.textAlign = "left";
  c.textBaseline = "middle";
  named(c, s, left, top + 24, w, 42, p);
  c.font = `600 ${size}px ${p.text}`;
  c.fillStyle = p.night;
  why.forEach((l, i) => c.fillText(l, left, top + 56 + (i + 0.5) * lead));
  // (torn along here: under it is what to do now)
  c.save();
  c.strokeStyle = sheer(p.night, 0.3);
  c.lineWidth = 5;
  c.setLineDash([14, 11]);
  c.beginPath();
  c.moveTo(x, y + tall + 24);
  c.lineTo(x + room, y + tall + 24);
  c.stroke();
  c.restore();
  return tall + 40;
}

/** The country and what it's called there, on one line. */
function named(c: Pen, s: Shot, x: number, y: number, room: number, size: number, p: Palette) {
  if (!s.world) return;
  const [place, name] = [s.world.place[s.lang], s.world.name[s.lang]];
  const set = (px: number) => {
    c.font = `900 ${px}px ${p.display}`;
    const w = c.measureText(place).width + px * 0.42;
    c.font = `800 ${px}px ${p.text}`;
    return { w, all: w + c.measureText(name).width };
  };
  const px = Math.min(size, Math.floor((size * room) / set(size).all));
  const { w } = set(px);
  c.fillStyle = p.night;
  c.fillText(name, x + w, y);
  c.font = `900 ${px}px ${p.display}`;
  c.fillText(place, x, y);
}

/** A feast's lights along the card's top edge, over its head. */
function lights(c: Pen, s: Shot, b: Box, p: Palette) {
  if (!s.feast) return;
  c.save();
  round(c, b);
  c.clip();
  paintGarland(c, s.feast, b.x, b.y, b.w, 1.75, p.night);
  c.restore();
}

function icon(c: Pen, which: keyof typeof ICONS, x: number, y: number, size: number, ink: string, fill?: string) {
  c.save();
  c.translate(x, y);
  c.scale(size / 24, size / 24);
  c.lineWidth = fill ? 2 : 2.6;
  c.lineCap = c.lineJoin = "round";
  c.strokeStyle = ink;
  for (const d of ICONS[which]) {
    const line = new Path2D(d);
    if (fill) {
      c.fillStyle = fill;
      c.fill(line);
    }
    c.stroke(line);
  }
  c.restore();
}

/** What it is (and how hot), and whose. */
function head(c: Pen, s: Shot, x: number, right: number, y: number, k: number, p: Palette) {
  c.textBaseline = "middle";
  c.textAlign = "left";
  icon(c, s.kind, x, y - 29 * k, 58 * k, p.night);
  c.fillStyle = p.night;
  c.font = `900 ${48 * k}px ${p.display}`;
  const kind = SAYS[s.kind][s.lang];
  c.fillText(kind, x + 72 * k, y + 3 * k);
  let end = x + 72 * k + c.measureText(kind).width + 14 * k;
  // (two flames and three, as on the card and on the keys)
  for (let i = s.heat > 1 ? 0 : s.heat; i < s.heat; i++, end += 36 * k) icon(c, "flame", end, y - 25 * k, 46 * k, p.night, p.stop);
  if (!s.name) return;
  c.font = `800 ${40 * k}px ${p.text}`;
  const name = fitName(s.name, Math.max(120 * k, right - end - 90 * k), (t) => c.measureText(t).width);
  const w = c.measureText(name).width + 56 * k;
  c.fillStyle = sheer(p.night, 0.14);
  round(c, { x: right - w, y: y - 37 * k, w, h: 74 * k, r: 37 * k });
  c.fill();
  c.fillStyle = p.night;
  c.fillText(name, right - w + 28 * k, y + 2 * k);
}

/** The words, as large as their room lets them be and broken where a reader would. */
export function setWords(c: Pen, words: string, w: number, h: number, max: number, min: number, font: string) {
  const zh = !!phrasesOf(words);
  const leading = zh ? 1.36 : 1.22;
  const at = (size: number) => {
    c.font = `${zh ? 900 : 800} ${size}px ${font}`;
    return (t: string) => c.measureText(t).width;
  };
  if (zh) {
    const fit = fitLines(words, w, h, { max, min, leading });
    for (let size = fit.size; ; size -= 2) {
      const lines = breakLines(marked(words, fit.wide), Math.min(w, (fit.wide + 0.15) * size), at(size));
      if (lines.length * size * leading <= h || size <= min) return { lines, size, leading, zh };
    }
  }
  // English: the largest size whose lines come out even, a little size given up for that
  let best = { lines: [words], size: min, score: -Infinity };
  for (let size = max; size >= min; size -= 2) {
    const measure = at(size);
    const greedy = breakLines(words, w, measure);
    if (greedy.length * size * leading > h || greedy.some((l) => measure(l) > w)) continue;
    const lines = evenLines(greedy.join(" ").split(/\s+/), greedy.length, w, measure);
    const wide = Math.max(...lines.map(measure));
    const ragged = lines.reduce((sum, l) => sum + 1 - measure(l) / wide, 0) / lines.length;
    const score = size * (1 - 0.55 * ragged) - Math.max(0, lines.length - 6) * 3;
    if (score > best.score) best = { lines, size, score };
  }
  if (best.score === -Infinity) best.lines = breakLines(words, w, at(min));
  return { lines: best.lines, size: best.size, leading, zh };
}

/** `words` on `count` lines, none wider than `room`, with as little left over at their ends as can be. */
function evenLines(words: string[], count: number, room: number, measure: (s: string) => number): string[] {
  type Way = { cost: number; from: number };
  // way[n][i]: the first i words on n lines
  const way: Way[][] = [words.map(() => ({ cost: Infinity, from: 0 }))];
  way[0].unshift({ cost: 0, from: 0 });
  for (let n = 1; n <= count; n++) {
    way[n] = [{ cost: Infinity, from: 0 }];
    for (let i = 1; i <= words.length; i++) {
      let here: Way = { cost: Infinity, from: 0 };
      for (let from = i - 1; from >= 0; from--) {
        const wide = measure(words.slice(from, i).join(" "));
        if (wide > room && from < i - 1) break;
        const cost = way[n - 1][from].cost + (room - wide) ** 2;
        if (cost < here.cost) here = { cost, from };
      }
      way[n][i] = here;
    }
  }
  const lines: string[] = [];
  for (let n = count, i = words.length; n > 0; n--) {
    const { from } = way[n][i];
    lines.unshift(words.slice(from, i).join(" "));
    i = from;
  }
  return lines;
}

function words(c: Pen, s: Shot, b: { x: number; y: number; w: number; h: number }, max: number, min: number, p: Palette, align: "center" | "left" = "center") {
  const { lines, size, leading, zh } = setWords(c, s.words, b.w, b.h, max, min, p.text);
  c.font = `${zh ? 900 : 800} ${size}px ${p.text}`;
  c.fillStyle = p.night;
  c.textBaseline = "middle";
  c.textAlign = align;
  const top = b.y + (b.h - lines.length * size * leading) / 2;
  lines.forEach((line, i) => {
    // (a mark fills only the left of its square: the line looks off the middle by the rest)
    const hang = align !== "center" ? 0 : /[，。、；：]$/.test(line) ? size * 0.24 : /[？！]$/.test(line) ? size * 0.16 : 0;
    c.fillText(line, (align === "center" ? b.x + b.w / 2 : b.x) + hang, top + (i + 0.5) * size * leading + size * 0.04);
  });
}

/**
 * Whoever it picked, looking out over the card's edge (at `edge`), `across` wide with their left at `left`
 * (the arms reach past it), in what they have on. `low`: the picture ends at the top (a tall hat makes
 * them smaller there).
 */
async function person(c: Pen, s: Shot, left: number, edge: number, across: number, p: Palette, low = false) {
  const pays = s.how === "paid";
  if (s.toy && s.name) {
    const crown = s.wear?.crown ? await load(hatArt("crown")) : null;
    const over = 0.84;
    const rise = toyRise(s.toy.top, !!crown);
    const size = Math.min(across, low && rise ? (edge - 16) / (over + rise) : Infinity);
    const box = size * ROUND.size;
    const [x, y] = [left + (across - size) / 2 - size * ROUND.left, edge - size * (over + ROUND.up)];
    drawMood(c, s.toy, s.how === "done" ? "cheer" : pays ? "squeeze" : "wow", x, y, box);
    const k = box * CROWN.size;
    if (crown) c.drawImage(crown, x + (box - k) / 2, y + box * (s.toy.top + CROWN.sink) - k * CROWN.head, k, k);
    return;
  }
  const sips = pays && !s.dry;
  const body = bodyOf(s.color, s.how === "done" ? "up" : "wow");
  const [pic, ...hats] = await Promise.all([load(sips ? body?.replace("-wow", "-sip") : body), ...wornBy(s.wear).map((name) => load(hatArt(name)))]);
  if (!pic) return;
  // (a mug has to be seen as well: a little smaller then, and further up)
  const over = sips ? 0.945 : 0.84;
  const cap = capOf(s.wear);
  const size = Math.min(across * (sips ? 0.93 : 1), low && cap ? (edge - 16) / (over + cap) : Infinity);
  const x = left + (across * (sips ? 0.93 : 1) - size) / 2;
  const y = edge - size * over;
  c.drawImage(pic, x - size * 0.2143, y - size * 0.255, size * 1.4286, size * 1.4286);
  const cool = wornBy(s.wear).includes("shades");
  /** (their hat goes on last, over the face: TruthDare.css .dp-hat; a mug and shades don't go together) */
  const dress = () => hats.forEach((hat) => hat && c.drawImage(hat, x - size * ROUND.left, y - size * ROUND.up, size * ROUND.size, size * ROUND.size));
  if (sips) return cool ? undefined : dress();
  c.save();
  c.translate(x, y);
  c.scale(size / 56, size / 56);
  c.lineWidth = 2.4;
  c.lineCap = c.lineJoin = "round";
  c.strokeStyle = p.night;
  const dot = (cx: number, cy: number, r: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.arc(cx, cy, r, 0, 2 * Math.PI);
    c.fill();
  };
  const fill = (d: string, color: string) => {
    c.fillStyle = color;
    c.fill(new Path2D(d));
  };
  if (s.how === "done") {
    if (!cool) c.stroke(new Path2D(FACE.glad));
    fill(FACE.grin, p.night);
    fill(FACE.tongue, p.coral);
  } else if (pays) {
    if (!cool) c.stroke(new Path2D(FACE.ouch));
    c.stroke(new Path2D(FACE.wobble));
  } else {
    for (const [at, eye] of cool
      ? []
      : [
          [18, 18.6],
          [38, 38.4],
        ]) {
      dot(at, 33.2, 6, p.paper);
      // (looking at the bottle that did it)
      dot(eye + 1.2, 32.6, 2.9, p.night);
      dot(eye + 0.2, 31.4, 1, p.paper);
    }
    c.stroke(new Path2D(FACE.wobble));
  }
  c.restore();
  dress();
}

/** How it went, stamped on by its right end: the same stamp the card shows as it's thrown (.td-stamp). */
function stamp(c: Pen, s: Shot, right: number, y: number, k: number, p: Palette) {
  if (!s.how) return;
  const text = s.how === "done" ? SAYS.done[s.kind][s.lang] : SAYS.paid[s.lang];
  const color = s.how === "done" ? p.go : p.stop;
  const size = (s.lang === "zh" ? 88 : 62) * k;
  c.save();
  c.font = `900 ${size}px ${p.display}`;
  const w = c.measureText(text).width + 84 * k;
  c.translate(right - w / 2, y);
  c.rotate(s.lang === "zh" ? -0.15 : -0.1);
  const b = { x: -w / 2, y: -68 * k, w, h: 136 * k, r: 34 * k };
  c.shadowColor = sheer(p.night, 0.5);
  c.shadowBlur = 34 * k;
  c.shadowOffsetY = 12 * k;
  c.fillStyle = p.night;
  round(c, b);
  c.fill();
  c.shadowColor = "transparent";
  c.strokeStyle = c.fillStyle = color;
  c.lineWidth = 11 * k;
  round(c, inset(b, 5.5 * k));
  c.stroke();
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(text, 0, 4 * k);
  c.restore();
}

/** how large the code's white square is: 29 dots of 7 and the quiet edge a camera needs, 4 of them all round */
const CODE = 259;
/** The code. (Nothing covers or wears a picture's code: fewer, larger dots read better from another phone's screen than more to spare.) */
function code(c: Pen, x: number, y: number, p: Palette) {
  const size = CODE;
  const { modules } = QRCode.create(LINK, { errorCorrectionLevel: "L" });
  const n = modules.size;
  const dot = Math.floor(size / (n + 8));
  const off = Math.round((size - dot * n) / 2);
  c.fillStyle = p.paper;
  round(c, { x, y, w: size, h: size, r: 26 });
  c.fill();
  c.fillStyle = p.night;
  for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) if (modules.get(r, q)) c.fillRect(x + off + q * dot, y + off + r * dot, dot, dot);
}

const line = (c: Pen, text: string, x: number, y: number, size: number, room: number, color: string, font: string, weight = 800) => {
  c.font = `${weight} ${size}px ${font}`;
  const wide = c.measureText(text).width;
  if (wide > room) c.font = `${weight} ${Math.floor((size * room) / wide)}px ${font}`;
  c.fillStyle = color;
  c.fillText(text, x, y);
};

/** On the table: everything stands where the stage's picture has it. */
async function onTheTable(c: Pen, s: Shot, p: Palette) {
  const k = p[s.kind];
  const [stage] = await Promise.all([load(`/art/v1/truth/shot-${s.kind}.webp`), load(bodyOf(s.color, "wow"))]);
  c.fillStyle = p.night;
  c.fillRect(0, 0, W, H);
  if (stage) c.drawImage(stage, 0, 0, W, H);
  else oval(c, W / 2, H * 0.42, W * 0.9, H * 0.6, k, 0.4, 1, { x: 0, y: 0, w: W, h: H, r: 0 });
  await person(c, s, 122, CARD.y, 288, p, true);
  stock(c, CARD, k, p, !!s.world);
  lights(c, s, CARD, p);
  head(c, s, CARD.x + 56, CARD.x + CARD.w - 50, CARD.y + 84, 1, p);
  const low = s.how ? 96 : 56;
  const over = 140 + (await origin(c, s, CARD.x + 60, CARD.y + 146, CARD.w - 120, p));
  words(c, s, { x: CARD.x + 60, y: CARD.y + over, w: CARD.w - 120, h: CARD.h - over - low }, s.world ? 84 : 112, s.world ? 36 : 44, p);
  stamp(c, s, CARD.x + CARD.w - 34, CARD.y + CARD.h - 10, 1, p);

  const you = SAYS.you[s.kind][s.lang];
  c.textBaseline = "middle";
  if (s.code) {
    code(c, W - 60 - CODE, 1154, p);
    c.textAlign = "left";
    const room = W - 60 - CODE - 40 - 64;
    line(c, you, 64, 1214, 68, room, p.moon, p.display, 900);
    line(c, SAYS.scan[s.lang], 64, 1300, 36, room, p.moon, p.text);
    line(c, `changle.ca · ${SAYS.game[s.lang]}`, 64, 1360, 34, room, k, p.text);
  } else {
    c.textAlign = "center";
    line(c, you, W / 2, 1250, 92, W - 160, p.moon, p.display, 900);
    line(c, SAYS.house[s.lang], W / 2, 1348, 38, W - 160, p.haze, p.text);
  }
}

/** Over a photo of it being done. */
async function onThePhoto(c: Pen, s: Shot, photo: Photo, p: Palette) {
  const k = p[s.kind];
  const wide = photo.width / photo.height;
  const cover = (to: Pen, w: number, h: number) => {
    const scale = Math.max(w / photo.width, h / photo.height);
    to.drawImage(photo, (w - photo.width * scale) / 2, (h - photo.height * scale) / 2, photo.width * scale, photo.height * scale);
  };
  // the card first, as far as its size goes: the photo keeps what is left over it
  const side = s.code ? CODE + 26 : 0;
  const room = W - 2 * 44 - 2 * 52 - side;
  const large = s.code ? 62 : 74;
  const { lines, size, leading } = setWords(c, s.words, room, 300, large, 40, p.text);
  const says = Math.max(lines.length * size * leading, s.code ? CODE - 92 : 0);
  /** (a line of its own for where it comes from) */
  const from = s.world ? 58 : 0;
  const h = Math.round(58 + 74 + 22 + from + says + 22 + 44 + 44);
  const b: Box = { x: 44, y: H - 44 - h, w: W - 88, h, r: 48 };

  c.fillStyle = p.night;
  c.fillRect(0, 0, W, H);
  if (wide <= 0.92) cover(c, W, H);
  else {
    // a photo wider than tall: whole, over a soft copy of itself (an iPhone's canvas has no blur: shrunk to
    // a few dots, and grown again step by step)
    let soft: HTMLCanvasElement | null = null;
    for (const w of [216, 54, 18, 54, 216]) {
      const next = document.createElement("canvas");
      next.width = w;
      next.height = (w * 4) / 3;
      const to = next.getContext("2d")!;
      to.imageSmoothingQuality = "high";
      if (soft) to.drawImage(soft, 0, 0, next.width, next.height);
      else cover(to, next.width, next.height);
      soft = next;
    }
    c.drawImage(soft!, 0, 0, W, H);
    c.fillStyle = sheer(p.night, 0.42);
    c.fillRect(0, 0, W, H);
    const tall = W / wide;
    const y = Math.max(0, Math.min((b.y + 70 - tall) / 2, 190));
    c.drawImage(photo, 0, y, W, tall);
  }
  // (dark enough at the foot for the card to stand out of it)
  const dusk = c.createLinearGradient(0, b.y - 240, 0, H);
  dusk.addColorStop(0, sheer(p.night, 0));
  dusk.addColorStop(1, sheer(p.night, 0.78));
  c.fillStyle = dusk;
  c.fillRect(0, b.y - 240, W, H - b.y + 240);

  await person(c, s, b.x + 62, b.y, 196, p);
  stock(c, b, k, p, !!s.world);
  lights(c, s, b, p);
  const x = b.x + 52;
  head(c, s, x, b.x + b.w - 44, b.y + 58 + 30, 0.86, p);
  if (s.world) {
    const flag = await load(flagArt(s.world.flag));
    const y = b.y + 58 + 74 + 26;
    c.textBaseline = "middle";
    c.textAlign = "left";
    if (flag) c.drawImage(flag, x, y - 22, 44, 44);
    named(c, s, x + 58, y + 2, room - 58, 38, p);
  }
  words(c, s, { x, y: b.y + 58 + 74 + 22 + from, w: room, h: says }, large, 40, p, "left");
  c.textBaseline = "middle";
  c.textAlign = "left";
  const foot = b.y + b.h - 62;
  line(c, s.code ? `${SAYS.scan[s.lang]} · changle.ca` : `${SAYS.you[s.kind][s.lang]} · ${SAYS.game[s.lang]}`, x, foot, 28, room, sheer(p.night, 0.78), p.text);
  if (s.code) code(c, b.x + b.w - 44 - CODE, b.y + b.h - 44 - CODE, p);
  stamp(c, s, b.x + b.w - 30, b.y - 30, 0.92, p);
}

export async function paintShot(s: Shot): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d");
  if (!c) throw new Error("no brush");
  const p = palette();
  // (letters the page hasn't used yet at this weight)
  await Promise.allSettled([document.fonts?.load(`900 60px ${p.display}`, "Truth"), document.fonts?.load(`800 60px ${p.text}`, "Truth"), document.fonts?.ready]);
  if (s.photo) await onThePhoto(c, s, s.photo, p);
  else await onTheTable(c, s, p);
  return canvas;
}

export async function fileOf(canvas: HTMLCanvasElement): Promise<File> {
  const blob = await new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("no picture"))), "image/jpeg", 0.92));
  return new File([blob], `changle-truth-or-dare-${recapDate(Date.now())}.jpg`, { type: "image/jpeg" });
}

/** A photo from the camera, no larger than the picture needs (a phone's own are 12 million dots and more). */
export async function photoOf(file: File): Promise<Photo> {
  const url = URL.createObjectURL(file);
  try {
    const im = await load(url);
    if (!im || !im.naturalWidth) throw new Error("not a picture");
    const scale = Math.min(1, 1800 / Math.max(im.naturalWidth, im.naturalHeight));
    const small = document.createElement("canvas");
    small.width = Math.max(1, Math.round(im.naturalWidth * scale));
    small.height = Math.max(1, Math.round(im.naturalHeight * scale));
    small.getContext("2d")!.drawImage(im, 0, 0, small.width, small.height);
    return small;
  } finally {
    URL.revokeObjectURL(url);
  }
}
