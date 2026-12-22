import QRCode from "qrcode";
import { CURRENCY_BY_CODE, isCode } from "../money";
import type { Picture } from "../PackCompare";
import { basisOf, decimalsOf, level, roundMoney, sharedUnit, tagUnit } from "./compare";
import { GELS, gelOf, shopCalled } from "./book";
import { css, Jars, mix, pill, tokenColor, type Face, type JarSpec, type RGB } from "./jars";
import { aboutPoster, amountParts, dayText, headline, money, perWord, roundSum, say, sizeText, unitName } from "./words";

/** 3:4, the shape 小红书 and a chat both show whole. Drawn in the phone's own measure and scaled up. */
const W = 390;
const H = 520;
const SCALE = 1080 / W;
export const LINK = "https://changle.ca/tools/price?from=poster";

/**
 * The comparison as a picture to send: the shelf as it stands on the page, the answer over it, and a code
 * that opens the tool. Only what was typed is on it.
 */
export async function paintPoster({ lang, packs, look, basis, about }: Picture, faces: Partial<Record<Face, string>>): Promise<HTMLCanvasElement> {
  const style = getComputedStyle(document.documentElement);
  const display = style.getPropertyValue("--font-display").trim();
  const body = style.getPropertyValue("--font-text").trim();
  const ink = tokenColor("--night");
  const amber = tokenColor("--gel-amber");
  const mint = tokenColor("--gel-mint");
  const paper: RGB = [255, 255, 255];
  const soft = css(mix(ink, paper, 0.28));
  await document.fonts.ready;

  const n = packs.length;
  const won = look.verdict === "win" ? look.best : [];
  const unit = basisOf(look.kind, basis, packs);
  const per = (i: number) => ({ price: money(lang, look.per[i]! * unit.size, look.cur), unit: unitName(lang, unit, 1) });
  const words = about ? aboutPoster(lang, about.name, about.shop, look, packs, per) : headline(lang, look, packs, per);
  const sum = roundMoney(packs.flatMap((_, i) => (look.per[i] === null ? [] : [look.per[i]! * look.total[i]])), decimalsOf(look.cur));
  const shared = sharedUnit(packs);

  const canvas = document.createElement("canvas");
  canvas.width = W * SCALE;
  canvas.height = Math.round(H * SCALE);
  const x = canvas.getContext("2d")!;
  x.scale(SCALE, SCALE);
  const font = (size: number, weight = 800, face = body) => (x.font = `${weight} ${size}px ${face}`);
  /** Text no wider than `most`: it gets smaller rather than run over. */
  const text = (t: string, px: number, py: number, size: number, color: string, { most = W, weight = 800, face = body, align = "left" as CanvasTextAlign } = {}) => {
    font(size, weight, face);
    const wide = x.measureText(t).width;
    if (wide > most) font((size * most) / wide, weight, face);
    x.fillStyle = color;
    x.textAlign = align;
    x.fillText(t, px, py);
    return Math.min(wide, most);
  };
  const box = (px: number, py: number, w: number, h: number, r: number, color: string) => {
    x.fillStyle = color;
    pill(x, px, py, w, h, r);
    x.fill();
  };

  // the wall, and the shelf
  const wall = x.createLinearGradient(0, 0, 0, H * 0.6);
  wall.addColorStop(0, css(mix(paper, amber, 0.02)));
  wall.addColorStop(1, css(mix(paper, amber, 0.09)));
  x.fillStyle = wall;
  x.fillRect(0, 0, W, H);
  // (with the day and the shop on the tags, when it is one thing's prices, they are taller)
  const day = about ? 15 : 0;
  const floor = 322 - day;

  // the jars, as the page draws them
  const gap = n > 3 ? 8 : 12;
  const wide = (W - 40 - gap * (n - 1)) / n;
  const mid = (i: number) => 20 + wide / 2 + i * (wide + gap);
  const picture = document.createElement("canvas");
  const jars = new Jars(picture, { ink, amber, font: body, faces, still: true, dpr: SCALE });
  await jars.ready();
  const spec: JarSpec[] = packs.map((_, i) => ({
    id: String(i),
    x: mid(i),
    w: Math.min(132, wide * 0.8),
    color: tokenColor(about ? gelOf(about.name) : GELS[i]),
    kind: look.kinds[i],
    fill: level(look, i),
    short: look.verdict === "win" && look.per[i] !== null && !won.includes(i) && n < 5 ? say(lang, "less", { pct: Math.floor((1 - look.per[won[0]]! / look.per[i]!) * 100 + 1e-9) }) : undefined,
  }));
  const pose = { floor, tall: 206 };
  jars.show({ jars: spec, win: won.length ? String(won[0]) : null, face: "wave", shut: pose, open: pose });
  jars.resize(W, floor + 14);
  x.drawImage(picture, 0, 0, W, floor + 14);
  jars.stop();

  // the answer
  x.textBaseline = "alphabetic";
  text(words.title, 20, 54, lang === "zh" ? 40 : 34, css(ink), { most: W - 40, face: display });
  text(words.line, 21, 80, 15.5, soft, { most: W - 42, weight: 700 });

  // what the same money buys, on each jar
  packs.forEach((_, i) => {
    const v = look.per[i];
    if (v === null || v <= 0) return;
    const a = amountParts(lang, sum / v, look.kinds[i], shared && tagUnit(shared.id).kind === look.kinds[i] ? shared : null);
    const buys = say(lang, "buys", { sum: roundSum(lang, sum, look.cur) });
    const cx = mid(i);
    // the figure and its unit side by side, both smaller if the jar is narrow
    const most = wide * 0.78 - 14;
    const width = (size: number) => {
      font(size, 800, display);
      const figure = x.measureText(a.n).width;
      font(size * 0.66, 700);
      return { figure, all: figure + 3 + x.measureText(a.unit).width };
    };
    let size = 16;
    while (size > 8 && width(size).all > most) size -= 0.5;
    const { figure, all } = width(size);
    font(10.5, 700);
    const w = Math.min(most, Math.max(all, x.measureText(buys).width)) + 14;
    box(cx - w / 2, floor - 74, w, 41, 9, css(paper, 0.96));
    text(buys, cx, floor - 58, 10.5, soft, { align: "center", weight: 700, most });
    text(a.n, cx - all / 2, floor - 40.5, size, css(ink), { face: display });
    text(a.unit, cx - all / 2 + figure + 3, floor - 40.5, size * 0.66, soft, { weight: 700 });
  });

  // the front of the shelf and the tags on it
  x.fillStyle = css(mix(amber, paper, 0.3));
  x.fillRect(0, floor + 8, W, 4);
  x.fillStyle = css(amber);
  x.fillRect(0, floor + 11, W, H);
  packs.forEach((p, i) => {
    const left = 20 + i * (wide + gap);
    let top = floor + 20;
    const win = won.includes(i);
    const c = isCode(p.cur) ? p.cur : look.cur;
    x.save();
    x.shadowColor = css(ink, 0.3);
    x.shadowBlur = 12 * SCALE;
    x.shadowOffsetY = 5 * SCALE;
    box(left, top, wide, 78 + day, 13, css(win ? ink : p.memo ? mix(paper, amber, 0.24) : paper));
    x.restore();
    const main = win ? css(paper) : css(ink);
    const pad = n > 3 ? 7 : 12;
    if (about) {
      const [at, where] = p.memo ? [dayText(lang, p.memo), p.where && shopCalled(p.where, lang)] : [say(lang, "today"), about.shop];
      text(where ? `${at} ${where}` : at, left + pad, top + 17, 10.5, win ? css(mix(amber, paper, 0.38)) : soft, { most: wide - pad * 2 });
      top += day;
    }
    const symbol = CURRENCY_BY_CODE[c].symbol;
    const sw = text(symbol, left + pad, top + 21, n > 3 ? 9 : 13, main, { face: display });
    text(p.price, left + pad + sw + 1, top + 31, n > 3 ? 16 : 25, main, { face: display, most: wide - pad * 2 - sw });
    text(sizeText(lang, p), left + pad, top + 50, 13.5, main, { most: wide - pad * 2 });
    if (look.per[i] !== null) text(`${perWord(lang, per(i).unit)} ${per(i).price}`, left + pad, top + 67, 10.5, win ? css(mix(amber, paper, 0.38)) : soft, { weight: 700, most: wide - pad * 2 });
    if (win && look.next !== null) {
      const t = say(lang, "cheaper", { pct: look.pct });
      font(12);
      const w = Math.min(x.measureText(t).width + 18, wide);
      x.save();
      x.translate(left + wide - w / 2 + 5, top - day);
      x.rotate(0.085);
      box(-w / 2, -11.5, w, 23, 11.5, css(mint));
      x.textBaseline = "middle";
      text(t, 0, 0.8, 12, css(ink), { align: "center", most: w - 12 });
      x.restore();
    }
  });
  // whose it is, and how to have one
  const code = await QRCode.toCanvas(LINK, { margin: 0, scale: 8, errorCorrectionLevel: "M", color: { dark: "#0e0c22", light: "#ffffff" } });
  const q = 60;
  const qy = H - 16 - q - 12;
  box(W - 20 - q - 12, qy, q + 12, q + 12, 12, css(paper));
  x.imageSmoothingEnabled = false;
  x.drawImage(code, W - 20 - q - 6, qy + 6, q, q);
  x.imageSmoothingEnabled = true;
  text(say(lang, "posterAsk"), 21, H - 48, 15, css(ink), { most: W - 130 });
  text("changle.ca", 20, H - 22, 24, css(ink), { most: W - 130, face: display });
  return canvas;
}
