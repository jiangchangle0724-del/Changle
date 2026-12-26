// What's sent on as a picture: one good, a group buy, a shop (flyers.ts says what's on each). A ticket on the shop's own
// colour: what there is to have on the part that's kept, and on the stub whose it is and a code that opens its page (or, for
// 小红书, its address as words). Drawn on the phone, from the page's own colours and fonts.
import { codeOn, deepen, fill, inRound, lines, look, picture, rounded, through } from "./brush";
import { signOf } from "./standin";

export interface FlyerItem {
  name: string;
  /** "$24 / 袋"; `note`, small beside it: till when that is */
  price: string;
  note?: string;
  photo: string | null;
  /** the little picture for one that isn't a good (else by its name: standin.ts) */
  sign?: string;
}

export interface FlyerParts {
  /** all there is to have, and how the rest of a list is told ("还有 4 样"); `alone`: one good, whose price is the seal */
  items: FlyerItem[];
  more?: (n: number) => string;
  alone?: boolean;
  /** a shop's, where its goods have too few photos to look at */
  cover?: string | null;
  name: string;
  /** a line or two under it, in the shop's words, or how much there is */
  detail: string;
  /** stuck on: a price ("$24", under it "/ 袋", over it what it was, struck through), when it closes, a shop's stars */
  seal: { over: string; struck?: boolean; main: string; under: string } | null;
  shop: string;
  /** what it is and its stars: "私厨 · ★ 4.8" */
  about: string;
  /** its logo, or the first letter of its name */
  logo: string | null;
  mark: string;
  /** "#rrggbb"; `dark`: words on it are paper */
  accent: string;
  dark: boolean;
  /** when and where, a line each; `areas`: of where, only the parts of town */
  facts: string[];
  areas: string;
  /** what the code opens; null (a 小红书 picture has none): how to get there instead, and the address as words to type */
  code: string | null;
  find?: string;
  address?: string;
  /** beside the code: "长按识别去下单 · 12月25日的价" */
  scan: string;
  /** "示例店", at a shop that's only for show */
  only: string;
  /** the foot: "温村好物 · changle.ca/tuan" */
  brand: string;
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

/** What of it is looked at: one good; up to four photos with their words over their foot; what there is and what it costs, a line each; or the shop's cover. */
type Looks = "one" | "tiles" | "list" | "cover";
function shownOf({ items, alone }: FlyerParts): { looks: Looks; shown: FlyerItem[] } {
  if (alone) return { looks: "one", shown: items };
  const shots = items.filter((item) => item.photo);
  if (shots.length >= 3 || (shots.length && shots.length === items.length)) return { looks: "tiles", shown: shots.slice(0, 4) };
  return { looks: items.length ? "list" : "cover", shown: items.slice(0, 9) };
}
/** The photos it needs, by their ids. */
export function photosOf(parts: FlyerParts): string[] {
  const { looks, shown } = shownOf(parts);
  return [...new Set([...shown.map((item) => item.photo), parts.logo, looks === "list" || looks === "cover" ? parts.cover : null].filter((id) => id != null))];
}

type Box = readonly [x: number, y: number, w: number, h: number];
const GAP = 8;
/** Room for so many photos: one, two beside each other, a large one and two, or two by two. */
function boxes(many: number, [x, y, w, h]: Box): Box[] {
  const [half, mid] = [(w - GAP) / 2, (h - GAP) / 2];
  if (many < 3) return many < 2 ? [[x, y, w, h]] : [[x, y, half, h], [x + half + GAP, y, half, h]];
  const big = many === 3 ? Math.round((w - GAP) * 0.58) : half;
  const [beyond, rest] = [x + big + GAP, w - big - GAP];
  const right: Box[] = [[beyond, y, rest, mid], [beyond, y + mid + GAP, rest, mid]];
  return many === 3 ? [[x, y, big, h], ...right] : [[x, y, big, mid], right[0], [x, y + mid + GAP, big, mid], right[1]];
}

/** The picture, as a JPEG: a photo with words on it, a tenth of what a PNG of it weighs, so it goes out at once. */
export async function drawFlyer(parts: FlyerParts): Promise<Blob> {
  const c = look();
  const display = (size: number) => `800 ${size}px ${c.display}`;
  const body = (weight: number) => (size: number) => `${weight} ${size}px ${c.body}`;
  const { looks, shown } = shownOf(parts);
  const { seal } = parts;
  const words = [parts.name, parts.detail, seal?.over, seal?.main, seal?.under, parts.shop, parts.about, ...parts.facts, parts.find, parts.address, parts.scan, parts.only, parts.brand, ...shown.flatMap((item) => [item.name, item.price, item.note])].join("");
  const pictures = new Map<string, HTMLImageElement | null>();
  await Promise.all([
    ...photosOf(parts).map(async (id) => pictures.set(id, await picture(id))),
    ...[display(64), body(700)(34), body(600)(30)].map((font) => document.fonts.load(font, words).catch(() => undefined)),
  ]);
  const seen = (id: string | null | undefined) => (id ? (pictures.get(id) ?? null) : null);
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [W, H];
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.textBaseline = "top";
  const accent = parts.accent || c.gel;
  // (words on paper in the shop's colour: its deep shade; words on that colour: the night's, or paper where it's dark)
  const deep = parts.dark ? c.night : deepen(accent, c.night, 0.5);
  const pale = deepen(accent, c.paper, parts.dark ? 0.88 : 0.76);
  const onAccent = parts.dark ? c.paper : c.night;
  const say = (words: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = "left") => {
    [ctx.font, ctx.fillStyle, ctx.textAlign] = [font, color, align];
    ctx.fillText(words, x, y);
  };
  /** in the middle of its line, whatever its size */
  const mid = (words: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = "center") => {
    ctx.textBaseline = "middle";
    say(words, x, y, font, color, align);
    ctx.textBaseline = "top";
  };
  const one = (words: string, width: number, font: string) => {
    ctx.font = font;
    return lines(ctx, words, width, 1)[0] ?? "";
  };

  // the shop's colour, with a light in its corner
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.86, 0, 0, W * 0.86, 0, 1100);
  glow.addColorStop(0, through(c.paper, parts.dark ? 0.16 : 0.42));
  glow.addColorStop(1, through(c.paper, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // how much room its words take, which is what the pictures leave (beside the seal, where that's stuck on their edge)
  const [x, y, w, h] = [EDGE, EDGE, W - EDGE * 2, H - EDGE - FOOT];
  const tear = y + h - STUB;
  const left = x + PAD;
  const wide = w - PAD * 2;
  const onEdge = seal !== null && looks !== "tiles";
  const beside = onEdge ? wide - ROUND * 2 + 8 : wide;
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
  // (one line of it beside a name of two: the photo is what's looked at; a shop with nothing up yet tells more of itself)
  const detail = parts.detail.split("\n").flatMap((said) => (said.trim() ? lines(ctx, said.trim(), wide, 5) : [])).slice(0, looks === "cover" ? 5 : named.length > 1 ? 1 : 2);
  const under = tear - Math.max(44 + named.length * line + (detail.length ? 14 + detail.length * 42 : 0) + 40, onEdge ? ROUND + 36 : 0);
  const part: Box = [x, y, w, under - y];

  // the ticket, off the page
  ctx.save();
  ctx.shadowColor = through(c.night, 0.28);
  ctx.shadowBlur = 56;
  ctx.shadowOffsetY = 20;
  ctx.fillStyle = c.paper;
  ticket(ctx, x, y, w, h, tear);
  ctx.fill();
  ctx.restore();

  /** a photo in its place, or on the shop's pale colour the little picture that stands for it */
  const view = (img: HTMLImageElement | null, sign: string, [x, y, w, h]: Box) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    if (img) fill(ctx, img, x, y, w, h);
    else {
      ctx.fillStyle = pale;
      ctx.fillRect(x, y, w, h);
      mid(sign, x + w / 2, y + h / 2 + 16, display(Math.round(Math.min(w, h) * 0.46)), deep);
    }
    ctx.restore();
  };
  ctx.save();
  ticket(ctx, x, y, w, h, tear);
  ctx.clip();
  if (looks === "one") view(seen(shown[0].photo), signOf(shown[0].name), part);
  else if (looks === "cover") view(seen(parts.cover), parts.mark, part);
  else if (looks === "tiles")
    boxes(shown.length, part).forEach((box, n) => {
      const [bx, by, bw, bh] = box;
      const { name, price, note, photo } = shown[n];
      view(seen(photo), signOf(name), box);
      const fall = ctx.createLinearGradient(0, by + bh * 0.42, 0, by + bh);
      fall.addColorStop(0, through(c.night, 0));
      fall.addColorStop(1, through(c.night, 0.78));
      ctx.fillStyle = fall;
      ctx.fillRect(bx, by, bw, bh);
      const [from, foot] = [bx + (bx === x ? 40 : 28), by + bh - 30];
      const room = bw - 68;
      const cost = one(price, room, body(800)(34));
      say(cost, from, foot - 34, body(800)(34), c.paper);
      const after = ctx.measureText(cost).width + 14;
      if (note) say(one(note, room - after, body(600)(24)), from + after, foot - 26, body(600)(24), c.paper);
      ctx.font = body(700)(30);
      const called = lines(ctx, name, room, 2);
      called.forEach((line, k) => say(line, from, foot - 34 - 6 - (called.length - k) * 40, body(700)(30), c.paper));
    });
  else {
    // what there is and what it costs, under the shop's cover where it has one
    ctx.fillStyle = pale;
    ctx.fillRect(...part);
    const cover = seen(parts.cover);
    const top = y + (cover ? 280 : 0);
    if (cover) view(cover, "", [x, y, w, 280]);
    const [first, last] = [top + (!cover && parts.only ? 128 : 44), under - (seal ? ROUND + 24 : 40)];
    const rows = shown.slice(0, Math.max(1, Math.floor((last - first) / 74)));
    // (a short list is set larger: it fills its room)
    const tall = Math.min(136, (last - first) / rows.length);
    const type = Math.max(36, Math.min(54, Math.round(tall * 0.42)));
    const small = Math.round(type * 0.66);
    const start = first + (last - first - tall * rows.length) / 2;
    rows.forEach(({ name, price, note, photo, sign = signOf(name) }, n) => {
      const middle = start + tall * (n + 0.5);
      const img = seen(photo);
      const face = Math.round(type * 1.66);
      if (img) {
        ctx.save();
        rounded(ctx, left, middle - face / 2, face, face, 16);
        ctx.clip();
        fill(ctx, img, left, middle - face / 2, face, face);
        ctx.restore();
      } else mid(sign, left + face / 2, middle + 2, display(Math.round(type * 1.22)), deep);
      const cost = one(price, wide * 0.44, body(800)(type));
      mid(cost, left + wide, middle, body(800)(type), c.text, "right");
      const [from, till] = [left + face + 22, left + wide - ctx.measureText(cost).width - 24];
      fit(ctx, name, (size) => body(700)(Math.max(size, 34)), type, till - from);
      const font = ctx.font;
      const called = one(name, till - from, font);
      mid(called, from, note ? middle - small / 2 : middle, font, c.text, "left");
      const dots = from + ctx.measureText(called).width + 18;
      if (note) mid(one(note, till - from, body(600)(small)), from, middle + small, body(600)(small), deep, "left");
      if (till - dots > 24) dotted(ctx, dots, till, middle + (note ? 0 : type / 3), through(c.night, 0.3));
    });
    // (beside the seal, where there's room for no more rows)
    const rest = parts.items.length - rows.length;
    if (rest > 0 && seal && parts.more) say(one(parts.more(rest), beside - 20, body(700)(30)), left, under - 70, body(700)(30), deep);
  }
  ctx.restore();
  if (parts.only) {
    ctx.font = body(700)(32);
    const across = ctx.measureText(parts.only).width + 56;
    ctx.fillStyle = through(c.night, 0.82);
    rounded(ctx, x + 32, y + 32, across, 68, 34);
    ctx.fill();
    mid(parts.only, x + 32 + across / 2, y + 32 + 35, body(700)(32), c.paper);
  }

  // what it is
  let at = under + 44;
  for (const said of named) {
    say(said, left, at, display(size), c.text);
    at += line;
  }
  at += 14;
  for (const said of detail) {
    say(said, left, at, body(600)(30), c.text2);
    at += 42;
  }

  // the seal, stuck over the photo's edge; with several photos, over the ticket's corner, clear of their words
  if (seal) {
    ctx.save();
    if (onEdge) ctx.translate(x + w - PAD - ROUND + 20, under - 14);
    else {
      ctx.translate(x + w - ROUND + 34, y + ROUND - 34);
      ctx.scale(0.88, 0.88);
    }
    ctx.rotate(onEdge ? -0.14 : 0.12);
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
    const middle = seal.over ? 8 : -8;
    fit(ctx, seal.main, display, 92, ROUND * 1.62);
    mid(seal.main, 0, middle, ctx.font, onAccent);
    fit(ctx, seal.under, body(700), 34, ROUND * 1.3);
    mid(seal.under, 0, middle + 64, ctx.font, onAccent);
    if (seal.over) {
      fit(ctx, seal.over, body(700), 34, ROUND * 1.2);
      mid(seal.over, 0, middle - 66, ctx.font, onAccent);
      const half = ctx.measureText(seal.over).width / 2 + 4;
      if (seal.struck) {
        ctx.strokeStyle = onAccent;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-half, middle - 66);
        ctx.lineTo(half, middle - 66);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // where it tears
  dotted(ctx, x + BITE + 22, x + w - BITE - 18, tear, through(c.night, 0.26));

  // the stub: whose it is, when and where, and the code
  const top = tear + (STUB - CODE) / 2;
  const codeAt = x + w - PAD - CODE;
  const room = (parts.code === null ? x + w - PAD : codeAt - 36) - left;
  const logo = seen(parts.logo);
  if (logo) inRound(ctx, logo, left + LOGO / 2, top + LOGO / 2, LOGO / 2);
  else {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(left + LOGO / 2, top + LOGO / 2, LOGO / 2, 0, Math.PI * 2);
    ctx.fill();
    mid(parts.mark, left + LOGO / 2, top + LOGO / 2 + 3, display(42), onAccent);
  }
  const beyond = LOGO + 22;
  fit(ctx, parts.shop, (size) => display(Math.max(size, 28)), 38, room - beyond);
  say(one(parts.shop, room - beyond, ctx.font), left + beyond, top + 2, ctx.font, c.text);
  // (with no code there's no room for two lines more: they go beside what it is)
  say(one([parts.about, ...(parts.code === null ? parts.facts : [])].filter(Boolean).join(" · "), room - beyond, body(600)(28)), left + beyond, top + 52, body(600)(28), c.text2);
  if (parts.code === null) {
    say(one(parts.find ?? "", room, body(600)(30)), left, top + 124, body(600)(30), c.text2);
    fit(ctx, parts.address ?? "", body(800), 46, room);
    say(parts.address ?? "", left, top + 172, ctx.font, deep);
  } else {
    codeOn(ctx, parts.code, codeAt, top, CODE, c.night);
    // (one of them stands in the middle of the room for two)
    parts.facts.forEach((fact, n) => {
      fit(ctx, fact, body(n ? 600 : 800), n ? 28 : 32, room);
      say(fact, left, top + (parts.facts.length > 1 ? 112 + n * 44 : 126), ctx.font, n ? c.text2 : deep);
    });
    fit(ctx, parts.scan, body(700), 26, room);
    say(parts.scan, left, top + CODE - 30, ctx.font, c.text);
  }

  fit(ctx, parts.brand, body(700), 30, w);
  mid(parts.brand, W / 2, H - FOOT / 2 + 2, ctx.font, onAccent);
  return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("no picture"))), "image/jpeg", 0.92));
}

/** A row of round dots. */
function dotted(ctx: Ctx, from: number, to: number, y: number, ink: string) {
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.setLineDash([1, 17]);
  ctx.beginPath();
  ctx.moveTo(from, y);
  ctx.lineTo(to, y);
  ctx.stroke();
  ctx.setLineDash([]);
}
