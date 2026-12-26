// One good as a picture to send on: by whoever found it, to a friend (ShareSheet.tsx), and by its shop, to its chats
// (PosterView.tsx). A ticket on the shop's own colour: the good's photo and its price on the part that's kept, and on the
// stub whose it is and a code that opens its page. Drawn on the phone, from the page's own colours and fonts.
import { BASE } from "../../base";
import type { Sale } from "../../engine/sale";
import type { ShopLook } from "../../engine/look";
import type { DeliveryRule, PickupPoint, ShopKind, Unit } from "../../engine/types";
import { calledAreas } from "../../engine/areas";
import { labelAt } from "../../engine/label";
import { vancouverDay } from "../../engine/time";
import { getLang, packPrice, said, slotDayWords, t, whenText } from "../i18n";
import { codeOn, deepen, fill, inRound, lines, look, picture, rounded, scanned, through } from "./brush";
import { BRAND_TOKENS, initial, kindWord, money, priceSuffix } from "./common";
import { signOf } from "./standin";

/** A good as buyers and its shop have it (src/api.ts PublicItem, ShopGood; src/engine/types.ts Item). */
interface Sold {
  name: string;
  variant: string;
  pack?: string;
  detail?: string;
  price: number;
  compareAt: number | null;
  sale: Sale | null;
  unit: Unit;
  photo: string | null;
}

/** What the picture is of. */
export interface GoodToDraw {
  good: Sold;
  /** every one of its options, where the picture is of them all: its lowest price, 「起」 where they differ */
  options?: readonly Sold[] | null;
  shop: { name: string; kind: ShopKind; look: ShopLook; demo?: boolean };
  /** the shop's, once it has reviews enough to say */
  stars?: number | null;
  /** a group buy's last moment; null: its shop's own goods, had any day */
  closesAt: number | null;
  points: readonly PickupPoint[];
  rules: readonly DeliveryRule[];
  link: string;
  /** who sends it: its shop, or whoever found it */
  from: "poster" | "friend";
}

interface Parts {
  name: string;
  detail: string;
  /** "$24", what's under it ("/ 袋"), and over it what it was */
  price: string;
  per: string;
  was: string;
  photo: string | null;
  sign: string;
  shop: string;
  about: string;
  logo: string | null;
  accent: string;
  /** words on the shop's colour are paper */
  dark: boolean;
  /** when and where, a line each */
  facts: string[];
  code: string;
  scan: string;
  /** "示例店", at a shop that's only for show */
  only: string;
  brand: string;
}

/** Its words, in the reader's language. */
function partsOf({ good, options, shop, stars, closesAt, points, rules, link, from }: GoodToDraw, now: number): Parts {
  const lang = getLang();
  const day = vancouverDay(now);
  const all = options?.length ? options : [good];
  const labels = all.map((one) => labelAt(one, now, lang));
  const low = labels.reduce((least, one) => (one.price < least.price ? one : least));
  const cheapest = all[labels.indexOf(low)];
  const varies = labels.some((one) => one.price !== low.price);
  const was = varies ? null : (low.was ?? (cheapest.compareAt !== null && cheapest.compareAt > low.price ? cheapest.compareAt : null));
  const short = (cents: number) => money(cents).replace(/\.00$/, "");
  const per = (cheapest.pack ? packPrice(cheapest.unit, cheapest.pack) : priceSuffix(cheapest.unit)).trim();
  // (the areas its places are in, or what the first of them is called)
  const areas = calledAreas(points.flatMap((point) => point.area ?? []), lang);
  const places = areas.length ? areas.join(t("homeAnd")) : points.length ? said(points[0].name) : "";
  return {
    name: [said(good.name), options?.length ? "" : said(good.variant)].filter(Boolean).join(" · "),
    detail: said(good.detail ?? "").split("\n").map((line) => line.trim()).find(Boolean) ?? "",
    price: short(low.price),
    per: varies ? t("picFrom", { per }) : per,
    was: was === null ? "" : short(was),
    photo: (options ? all.find((one) => one.photo) : good)?.photo ?? null,
    sign: signOf(good.name),
    shop: said(shop.name),
    about: [kindWord(shop.kind), stars && !shop.demo ? `★ ${stars.toFixed(1)}` : ""].filter(Boolean).join(" · "),
    logo: shop.look.logo,
    accent: getComputedStyle(document.documentElement).getPropertyValue(BRAND_TOKENS[shop.look.color] ?? BRAND_TOKENS.amber).trim(),
    dark: shop.look.color === "ink",
    facts: [
      low.until !== null ? t("picSale", { when: whenText(low.until) }) : closesAt !== null ? t("orderBefore", { when: whenText(closesAt) }) : "",
      [places && t("picPlaces", { places }), rules.some((rule) => rule.kind !== "post") ? t(places ? "slipDoorToo" : "picDoor") : ""].filter(Boolean).join(" · "),
    ].filter(Boolean),
    code: scanned(link, from),
    scan: t("picScan", { day: slotDayWords(day, day).date }),
    only: shop.demo ? t("demoBanner") : "",
    brand: `${t("brand")} · ${location.host}${BASE}`,
  };
}

const W = 1080;
const H = 1440;
/** the card's margin, the room inside it, and the foot under it */
const EDGE = 44;
const PAD = 52;
const FOOT = 80;
/** the stub, and the bites where it tears */
const STUB = 316;
const BITE = 30;
const CODE = 236;
const LOGO = 84;
/** the price, a round with a wavy edge */
const ROUND = 142;
const WAVES = 18;
type Ctx = CanvasRenderingContext2D;

/** The ticket: round corners, and a bite out of each side at `tear`. */
function ticket(ctx: Ctx, x: number, y: number, w: number, h: number, tear: number) {
  const r = 60;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.lineTo(x + w, tear - BITE);
  ctx.arc(x + w, tear, BITE, -Math.PI / 2, Math.PI / 2, true);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.lineTo(x, tear + BITE);
  ctx.arc(x, tear, BITE, Math.PI / 2, -Math.PI / 2, true);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** As large as `most`, or as fits `width`. */
function fit(ctx: Ctx, words: string, font: (size: number) => string, most: number, width: number) {
  ctx.font = font(most);
  const wide = ctx.measureText(words).width;
  if (wide > width) ctx.font = font(Math.floor((most * width) / wide));
}

/** Its lines at `size`, about as long as each other: a name's last word or two doesn't stand alone. */
function even(ctx: Ctx, words: string, width: number, most: number): string[] {
  let best = lines(ctx, words, width, most);
  for (let less = width - 24; best.length > 1 && less > width / 2; less -= 24) {
    const tried = lines(ctx, words, less, most + 1);
    if (tried.length > best.length) break;
    best = tried;
  }
  return best;
}

/** The picture, as a JPEG: a photo with words on it, a tenth of what a PNG of it weighs, so it goes out at once. */
export async function drawGood(of: GoodToDraw): Promise<Blob> {
  const parts = partsOf(of, Date.now());
  const c = look();
  const display = (size: number) => `800 ${size}px ${c.display}`;
  const body = (weight: number) => (size: number) => `${weight} ${size}px ${c.body}`;
  const words = [parts.name, parts.detail, parts.price, parts.per, parts.was, parts.shop, parts.about, ...parts.facts, parts.scan, parts.only, parts.brand].join("");
  const [photo, logo] = await Promise.all([
    parts.photo ? picture(parts.photo) : null,
    parts.logo ? picture(parts.logo) : null,
    ...[display(64), body(700)(34), body(600)(30)].map((font) => document.fonts.load(font, words).catch(() => undefined)),
  ]);
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [W, H];
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.textBaseline = "top";
  const accent = parts.accent || c.gel;
  // (words on paper in the shop's colour: its deep shade; words on that colour: the night's, or paper where it's dark)
  const deep = parts.dark ? c.night : deepen(accent, c.night, 0.5);
  const onAccent = parts.dark ? c.paper : c.night;
  const say = (words: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = "left") => {
    [ctx.font, ctx.fillStyle, ctx.textAlign] = [font, color, align];
    ctx.fillText(words, x, y);
  };

  // the shop's colour, with a light in its corner
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.86, 0, 0, W * 0.86, 0, 1100);
  glow.addColorStop(0, through(c.paper, parts.dark ? 0.16 : 0.42));
  glow.addColorStop(1, through(c.paper, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // how much room its words take, which is what the photo leaves
  const [x, y, w, h] = [EDGE, EDGE, W - EDGE * 2, H - EDGE - FOOT];
  const tear = y + h - STUB;
  const left = x + PAD;
  const beside = w - PAD * 2 - ROUND * 2 + 8;
  let size = 64;
  ctx.font = display(size);
  let named = even(ctx, parts.name, beside, 3);
  if (named.length > 2) {
    size = 50;
    ctx.font = display(size);
    named = even(ctx, parts.name, beside, 3);
  }
  const line = Math.round(size * 1.22);
  ctx.font = body(600)(30);
  // (one line of it beside a name of two: the photo is what's looked at)
  const detail = parts.detail ? lines(ctx, parts.detail, w - PAD * 2, named.length > 1 ? 1 : 2) : [];
  const under = tear - Math.max(44 + named.length * line + (detail.length ? 14 + detail.length * 42 : 0) + 40, ROUND + 36);

  // the ticket, off the page
  ctx.save();
  ctx.shadowColor = through(c.night, 0.28);
  ctx.shadowBlur = 56;
  ctx.shadowOffsetY = 20;
  ctx.fillStyle = c.paper;
  ticket(ctx, x, y, w, h, tear);
  ctx.fill();
  ctx.restore();
  // its photo, or the little picture of it on the shop's pale colour
  ctx.save();
  ticket(ctx, x, y, w, h, tear);
  ctx.clip();
  if (photo) fill(ctx, photo, x, y, w, under - y);
  else {
    ctx.fillStyle = deepen(accent, c.paper, parts.dark ? 0.86 : 0.72);
    ctx.fillRect(x, y, w, under - y);
    ctx.textBaseline = "middle";
    say(parts.sign, x + w / 2, y + (under - y) / 2 + 16, display(340), deep, "center");
    ctx.textBaseline = "top";
  }
  ctx.restore();
  if (parts.only) {
    ctx.font = body(700)(32);
    const wide = ctx.measureText(parts.only).width + 56;
    ctx.fillStyle = through(c.night, 0.82);
    rounded(ctx, x + 32, y + 32, wide, 68, 34);
    ctx.fill();
    ctx.textBaseline = "middle";
    say(parts.only, x + 32 + wide / 2, y + 32 + 35, body(700)(32), c.paper, "center");
    ctx.textBaseline = "top";
  }

  // what it is
  let at = under + 44;
  for (const part of named) {
    say(part, left, at, display(size), c.text);
    at += line;
  }
  at += 14;
  for (const part of detail) {
    say(part, left, at, body(600)(30), c.text2);
    at += 42;
  }

  // its price, stuck over the photo's edge
  ctx.save();
  ctx.translate(x + w - PAD - ROUND + 20, under - 14);
  ctx.rotate(-0.14);
  ctx.fillStyle = accent;
  ctx.shadowColor = through(c.night, 0.3);
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 10;
  ctx.beginPath();
  for (let step = 0; step <= WAVES * 12; step++) {
    const turn = (step / (WAVES * 12)) * Math.PI * 2;
    const far = ROUND + 7 * Math.cos(turn * WAVES);
    ctx.lineTo(Math.cos(turn) * far, Math.sin(turn) * far);
  }
  ctx.closePath();
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.textBaseline = "middle";
  const middle = parts.was ? 8 : -8;
  fit(ctx, parts.price, display, 92, ROUND * 1.62);
  say(parts.price, 0, middle, ctx.font, onAccent, "center");
  fit(ctx, parts.per, body(700), 34, ROUND * 1.3);
  say(parts.per, 0, middle + 64, ctx.font, onAccent, "center");
  if (parts.was) {
    fit(ctx, parts.was, body(700), 34, ROUND * 1.2);
    say(parts.was, 0, middle - 66, ctx.font, onAccent, "center");
    const wide = ctx.measureText(parts.was).width / 2 + 4;
    ctx.strokeStyle = onAccent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-wide, middle - 66);
    ctx.lineTo(wide, middle - 66);
    ctx.stroke();
  }
  ctx.restore();

  // where it tears
  ctx.strokeStyle = through(c.night, 0.26);
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.setLineDash([1, 17]);
  ctx.beginPath();
  ctx.moveTo(x + BITE + 22, tear);
  ctx.lineTo(x + w - BITE - 18, tear);
  ctx.stroke();
  ctx.setLineDash([]);

  // the stub: whose it is, when and where, and the code
  const top = tear + (STUB - CODE) / 2;
  const codeAt = x + w - PAD - CODE;
  codeOn(ctx, parts.code, codeAt, top, CODE, c.night);
  if (logo) inRound(ctx, logo, left + LOGO / 2, top + LOGO / 2, LOGO / 2);
  else {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(left + LOGO / 2, top + LOGO / 2, LOGO / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.textBaseline = "middle";
    say(initial(parts.shop), left + LOGO / 2, top + LOGO / 2 + 3, display(42), onAccent, "center");
    ctx.textBaseline = "top";
  }
  const beyond = left + LOGO + 22;
  const room = codeAt - 36;
  const one = (words: string, from: number, font: string) => {
    ctx.font = font;
    return lines(ctx, words, room - from, 1)[0] ?? "";
  };
  fit(ctx, parts.shop, (size) => display(Math.max(size, 28)), 38, room - beyond);
  say(one(parts.shop, beyond, ctx.font), beyond, top + 2, ctx.font, c.text);
  say(one(parts.about, beyond, body(600)(28)), beyond, top + 52, body(600)(28), c.text2);
  // (one of them stands in the middle of the room for two)
  parts.facts.forEach((fact, n) => {
    fit(ctx, fact, body(n ? 600 : 800), n ? 28 : 32, room - left);
    say(fact, left, top + (parts.facts.length > 1 ? 112 + n * 44 : 126), ctx.font, n ? c.text2 : deep);
  });
  fit(ctx, parts.scan, body(700), 26, room - left);
  say(parts.scan, left, top + CODE - 30, ctx.font, c.text);

  ctx.textBaseline = "middle";
  fit(ctx, parts.brand, body(700), 30, w);
  say(parts.brand, W / 2, H - FOOT / 2 + 2, ctx.font, onAccent, "center");
  return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("no picture"))), "image/jpeg", 0.92));
}
