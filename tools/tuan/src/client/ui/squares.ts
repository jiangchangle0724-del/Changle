// The pictures of a post in WeChat's Moments (发朋友圈, T181: Moments.tsx; which there are: src/engine/moments.ts). Square, as
// Moments shows them side by side, and of one look: every good's price on the same tag in the same corner, all in the shop's
// colour. Drawn on the phone, from the page's own colours and fonts, as the ticket is (flyer.ts).
import { t } from "../i18n";
import "../i18n-moments";
import { codeOn, deepen, dotted, fill, fit, inRound, lines, look, picture, rounded, through } from "./brush";
import type { FlyerItem, FlyerParts } from "./flyer";
import { signOf } from "./standin";

export type Square =
  | { kind: "good"; item: FlyerItem }
  | { kind: "photo"; id: string }
  /** `rest`: how many there are besides */
  | { kind: "list"; items: readonly FlyerItem[]; rest: number }
  /** `facts`: when, and where it's had, each with its little picture ("": none to say) */
  | { kind: "how"; facts: readonly (readonly [sign: string, words: string])[]; books: boolean }
  /** `books`: what's had there is a time (在线预约), not goods */
  | { kind: "code"; line: string; books: boolean };

const SIDE = 1080;
const PAD = 64;
const TAG = 140;

export async function drawSquare(parts: FlyerParts, square: Square): Promise<Blob> {
  const c = look();
  const display = (size: number) => `800 ${size}px ${c.display}`;
  const body = (weight: number) => (size: number) => `${weight} ${size}px ${c.body}`;
  const accent = parts.accent || c.gel;
  const deep = parts.dark ? c.night : deepen(accent, c.night, 0.5);
  const pale = deepen(accent, c.paper, parts.dark ? 0.88 : 0.76);
  const onAccent = parts.dark ? c.paper : c.night;
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [SIDE, SIDE];
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  const words = [parts.name, parts.shop, parts.only, t("picScan"), t("moScanBook"), t("moPrices"), t("moHow"), t("moHowBook"), t("moHow1"), t("moHow2"), t("moHow2Book"), JSON.stringify(square)].join("");
  await Promise.all([display(64), body(800)(64), body(700)(64), body(600)(30)].map((font) => document.fonts.load(font, words).catch(() => undefined)));
  ctx.textBaseline = "middle";
  /** in the middle of its line */
  const say = (words: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = "left") => {
    [ctx.font, ctx.fillStyle, ctx.textAlign] = [font, color, align];
    ctx.fillText(words, x, y);
  };
  const cut = (words: string, width: number, font: string, most = 1) => {
    ctx.font = font;
    return lines(ctx, words, width, most);
  };
  const back = (color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, SIDE, SIDE);
  };
  /** a shop that's only for show says so on whatever is sent on of it */
  const only = () => {
    if (!parts.only) return;
    ctx.font = body(700)(34);
    const across = ctx.measureText(parts.only).width + 56;
    ctx.fillStyle = through(c.night, 0.82);
    rounded(ctx, 36, 36, across, 72, 36);
    ctx.fill();
    say(parts.only, 36 + across / 2, 36 + 38, body(700)(34), c.paper, "center");
  };

  if (square.kind === "photo") {
    const img = await picture(square.id);
    if (!img) throw new Error("no photo");
    fill(ctx, img, 0, 0, SIDE, SIDE);
  } else if (square.kind === "good") {
    const { name, price, note, photo, sign = signOf(name) } = square.item;
    const img = photo ? await picture(photo) : null;
    if (img) {
      fill(ctx, img, 0, 0, SIDE, SIDE);
      const fall = ctx.createLinearGradient(0, SIDE * 0.45, 0, SIDE);
      fall.addColorStop(0, through(c.night, 0));
      fall.addColorStop(1, through(c.night, 0.76));
      ctx.fillStyle = fall;
      ctx.fillRect(0, SIDE * 0.45, SIDE, SIDE * 0.55);
    } else {
      back(pale);
      say(sign, SIDE / 2, 400, display(360), deep, "center");
    }
    // the price on its tag, large enough to read where the picture is a third of a phone across; and its name over it
    const [main, per = ""] = price.split(" / ");
    const under = per && ` / ${per}`;
    ctx.font = body(700)(46);
    const small = under ? ctx.measureText(under).width : 0;
    const room = SIDE - PAD * 2 - 88 - small;
    fit(ctx, main, display, 88, room);
    const big = ctx.font;
    const wide = ctx.measureText(main).width;
    const top = SIDE - PAD - TAG;
    ctx.save();
    ctx.shadowColor = through(c.night, 0.25);
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = accent;
    rounded(ctx, PAD - 12, top, wide + small + 88, TAG, TAG / 2);
    ctx.fill();
    ctx.restore();
    say(main, PAD + 32, top + TAG / 2 + 4, big, onAccent);
    if (under) say(under, PAD + 32 + wide, top + TAG / 2 + 12, body(700)(46), onAccent);
    const beyond = PAD - 12 + wide + small + 88 + 28;
    if (note && SIDE - PAD - beyond > 160) say(cut(note, SIDE - PAD - beyond, body(700)(38))[0] ?? "", beyond, top + TAG / 2 + 2, body(700)(38), img ? c.paper : deep);
    const called = cut(name, SIDE - PAD * 2, body(800)(68), 2);
    called.forEach((line, n) => say(line, PAD, top - 28 - (called.length - n - 0.5) * 86, body(800)(68), img ? c.paper : c.text));
    only();
  } else if (square.kind === "list") {
    back(pale);
    fit(ctx, parts.name, display, 68, SIDE - PAD * 2);
    say(cut(parts.name, SIDE - PAD * 2, ctx.font)[0] ?? "", PAD, 128, ctx.font, c.text);
    say(t("moPrices"), PAD, 206, body(700)(40), deep);
    const rows = square.items.slice(0, 8);
    const [first, last] = [262, SIDE - (square.rest > 0 ? 132 : 60)];
    const tall = Math.min(128, (last - first) / rows.length);
    const type = Math.min(56, Math.round(tall * 0.5));
    rows.forEach(({ name, price, sign = signOf(name) }, n) => {
      const middle = first + tall * (n + 0.5);
      say(sign, PAD + type * 0.75, middle, display(Math.round(type * 1.1)), deep, "center");
      fit(ctx, price, body(800), type, SIDE * 0.42);
      say(price, SIDE - PAD, middle, ctx.font, c.text, "right");
      const [from, till] = [PAD + type * 1.5 + 24, SIDE - PAD - ctx.measureText(price).width - 24];
      const called = cut(name, till - from, body(700)(type))[0] ?? "";
      say(called, from, middle, body(700)(type), c.text);
      const dots = from + ctx.measureText(called).width + 20;
      if (till - dots > 24) dotted(ctx, dots, till, middle + type / 3, through(c.night, 0.3));
    });
    if (square.rest > 0) say(t("xhsMore", { n: square.rest }), PAD, SIDE - 84, body(700)(40), deep);
  } else {
    // (in the shop's colour, with a light in its corner)
    back(accent);
    const glow = ctx.createRadialGradient(SIDE * 0.86, 0, 0, SIDE * 0.86, 0, 1000);
    glow.addColorStop(0, through(c.paper, parts.dark ? 0.16 : 0.42));
    glow.addColorStop(1, through(c.paper, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, SIDE, SIDE);
    if (square.kind === "how") {
      say(t(square.books ? "moHowBook" : "moHow"), PAD, 150, display(84), onAccent);
      const steps = [["1", t("moHow1")], ["2", t(square.books ? "moHow2Book" : "moHow2")], ...square.facts].filter(([, words]) => words);
      const tall = (SIDE - 250 - 60) / steps.length;
      steps.forEach(([sign, step], n) => {
        const middle = 250 + tall * (n + 0.5);
        // (what to do is numbered; when and where has its little picture)
        if (n < 2) {
          ctx.fillStyle = onAccent;
          ctx.beginPath();
          ctx.arc(PAD + 44, middle, 44, 0, Math.PI * 2);
          ctx.fill();
          say(sign, PAD + 44, middle + 3, display(46), accent, "center");
        } else say(sign, PAD + 44, middle + 3, display(64), onAccent, "center");
        const said = cut(step, SIDE - PAD * 2 - 124, body(700)(50), 3);
        said.forEach((line, k) => say(line, PAD + 124, middle + (k - (said.length - 1) / 2) * 66, body(700)(50), onAccent));
      });
    } else {
      // the code, on paper, the shop's own face over it
      const [x, y, w, h] = [140, 150, SIDE - 280, 730];
      ctx.save();
      ctx.shadowColor = through(c.night, 0.25);
      ctx.shadowBlur = 48;
      ctx.shadowOffsetY = 18;
      ctx.fillStyle = c.paper;
      rounded(ctx, x, y, w, h, 60);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = c.paper;
      ctx.beginPath();
      ctx.arc(SIDE / 2, y, 84, 0, Math.PI * 2);
      ctx.fill();
      const logo = parts.logo ? await picture(parts.logo) : null;
      if (logo) inRound(ctx, logo, SIDE / 2, y, 72);
      else {
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(SIDE / 2, y, 72, 0, Math.PI * 2);
        ctx.fill();
        say(parts.mark, SIDE / 2, y + 4, display(72), onAccent, "center");
      }
      codeOn(ctx, parts.code ?? "", (SIDE - CODE) / 2, CODE_AT, CODE, c.night);
      say(t(square.books ? "moScanBook" : "picScan"), SIDE / 2, y + h - 62, body(800)(50), c.text, "center");
      fit(ctx, parts.name, display, 60, SIDE - PAD * 2);
      say(cut(parts.name, SIDE - PAD * 2, ctx.font)[0] ?? "", SIDE / 2, 950, ctx.font, onAccent, "center");
      // (a shop that's only for show: that, where it's read with the code)
      const line = parts.only || square.line;
      fit(ctx, line, body(700), 38, SIDE - PAD * 2);
      say(line, SIDE / 2, 1018, ctx.font, onAccent, "center");
    }
  }
  return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("no picture"))), "image/jpeg", 0.9));
}
/** the code's side, and how far down it starts */
const CODE = 500;
const CODE_AT = 256;
