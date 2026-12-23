import { blend, type Hour } from "../hours";
import { alpha, evening, fit, sheet, type Dusk, type Plane } from "../sky";

/**
 * Everything in 回放视频 that isn't the 3D: the evening, the giant word standing on the horizon, the
 * game's colour coming up over the water, who it is and which turn, the bar's stripes going by, and
 * what it all is and where to play it. The page does the same in CSS (Backdrop.tsx, styles/limbo.css);
 * here it is one picture at a time, the people (their own see-through canvas) laid over the word.
 *
 * All of it is measured on a picture 1080 wide and 1920 tall, whatever size the film is made. 小红书, 抖音
 * and the rest lay their own title, name and buttons over the top 220 and the bottom 450 of it, so whatever
 * has to be read stays between them (only the small heading is above: where nothing covers it, it says so).
 */

export const W = 1080;
export const H = 1920;
/** The evening is painted once a scene on a sheet that hangs on the horizon, a little wider than the picture (it slides against the camera): how much, and how far up it goes. */
const SPARE = 34;
const OVER = 1000;
const SKY: Plane = { w: W + SPARE * 2, h: OVER + 1500, line: OVER, span: H, sun: 356, stars: 420, moon: [0.87, 360, 540], aurora: 1.55 };

const NIGHT = "#0e0c22";
const MOON = "#f5f4fd";
const STOP = "#ff4d6d";

/** The word: as wide as this at most, and it never reaches up into what is written at the top. */
const WIDE = W * 0.9;
const TALLEST = 470;
const LOFT = 330;
/** Where the line that says who and what it is goes, and how tall it is. */
const TAG_Y = 212;
const TAG_H = 86;

const clamp01 = (u: number) => Math.max(0, Math.min(1, u));
/** A CSS timing curve. */
const curve = (x1: number, y1: number, x2: number, y2: number) => (x: number) => {
  if (x <= 0 || x >= 1) return clamp01(x);
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2;
    if (at(x1, x2, mid) < x) lo = mid;
    else hi = mid;
  }
  return at(y1, y2, (lo + hi) / 2);
};
export const easeOut = curve(0.16, 1, 0.3, 1);
const sweepIn = curve(0.3, 0, 0.5, 1);
const sweepOut = curve(0.5, 0, 0.7, 1);

export type Tone = "moon" | "gel" | "stop";
/** A word on the sky: `id` a new one comes in, `fit` sized for this text instead (a live angle). */
export type Say = { id: string; text: string; tone: Tone; enter: "rise" | "slam"; fit?: string; /** how much of the width on the right it leaves alone (a stand comes up there) */ aside?: number };
/** The line at the top: a name in its own colour, and what this is. */
export type Tag = { name?: string; color?: string; text: string };

export type Frame = {
  /** seconds since the last one */
  dt: number;
  /** the horizon (down from the top), and which way the camera looks (degrees) */
  horizon: number;
  yaw: number;
  people: CanvasImageSource;
  say: Say | null;
  /** how near the bar they are (0 to 1), and the whole picture in one colour (0 or 1) */
  near: number;
  flood: number;
  tone: "gel" | "stop";
  /** the lights down for a word in colour */
  dusk: boolean;
  /** how far the stripes are across */
  wipe: number | null;
  /** how far the last words are up (0 to 1) */
  close: number;
};

type Ink = { w: number; up: number; down: number };

export function makePainter(cv: HTMLCanvasElement, k: number, look: { zh: boolean; gel: string; display: string; body: string }) {
  cv.width = Math.round(W * k);
  cv.height = Math.round(H * k);
  const c = cv.getContext("2d", { alpha: false })!;
  const { zh, gel, display, body } = look;
  const px = (n: number) => Math.max(1, Math.round(n * k));
  /** A canvas of its own for something that is drawn once and used in every picture. */
  const plate = (w: number, h: number) => {
    const [p, g] = sheet(px(w), px(h));
    g.scale(k, k);
    return [p, g] as const;
  };

  // ---- the evening, as it is and with the lights down
  const [clear, clearC] = plate(SKY.w, SKY.h);
  const [dim, dimC] = plate(SKY.w, SKY.h);
  let shade = "#1d1650";

  // ---- the whole picture in the game's colour, or in a miss's: soft, so a small one will do
  const lit = (color: string) => {
    const [p, g] = sheet(W / 6, H / 6);
    g.scale(1 / 6, 1 / 6);
    g.save();
    g.translate(W / 2, H * 0.44);
    g.scale(1, (H * 0.7) / (W * 1.2));
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, W * 1.2);
    glow.addColorStop(0, blend("#ffffff", color, color === gel ? 0.78 : 0.84));
    glow.addColorStop(0.55, color);
    glow.addColorStop(1, blend(NIGHT, color, 0.82));
    g.fillStyle = glow;
    g.fillRect(-W * 2, -H * 2, W * 4, H * 4);
    g.restore();
    return p;
  };
  const floods = { gel: lit(gel), stop: lit(STOP) };

  // ---- the bar's stripes: one square of them, over and over
  const SIDE = 288;
  const [square, sq] = plate(SIDE, SIDE);
  sq.fillStyle = gel;
  sq.fillRect(0, 0, SIDE, SIDE);
  sq.fillStyle = blend(NIGHT, gel, 0.58);
  for (const x of [-SIDE, 0, SIDE]) {
    sq.beginPath();
    sq.moveTo(x, SIDE);
    sq.lineTo(x + SIDE, 0);
    sq.lineTo(x + SIDE * 1.5, 0);
    sq.lineTo(x + SIDE * 0.5, SIDE);
    sq.fill();
  }
  const stripes = c.createPattern(square, "repeat")!;

  // ---- what it is, small, across the top of every picture
  const [head, hc] = plate(W, 120);
  hc.textBaseline = "middle";
  hc.shadowColor = alpha(NIGHT, 0.55);
  hc.shadowBlur = 14 * k;
  hc.fillStyle = MOON;
  hc.font = `900 36px ${display}`;
  hc.fillText(zh ? "林波舞" : "Limbo", 56, 84);
  hc.textAlign = "right";
  hc.font = `700 34px ${body}`;
  hc.fillText("changle.ca", W - 56, 84);

  // ---- the last words, with the night coming up under them
  const CLOSE_H = 690;
  const [last, lc] = plate(W, CLOSE_H);
  const up = lc.createLinearGradient(0, 0, 0, CLOSE_H);
  // (nothing yet at the top: the mascot's face is there, looking over them)
  up.addColorStop(0, alpha(NIGHT, 0));
  up.addColorStop(0.06, alpha(NIGHT, 0.1));
  up.addColorStop(0.18, alpha(NIGHT, 0.72));
  up.addColorStop(1, alpha(NIGHT, 0.94));
  lc.fillStyle = up;
  lc.fillRect(0, 0, W, CLOSE_H);
  lc.textAlign = "center";
  lc.textBaseline = "alphabetic";
  const dare = zh ? "你能仰多低？" : "How low can you go?";
  let dp = 104;
  do lc.font = `900 ${dp}px ${display}`;
  // (as wide as leaves the buttons on the right alone)
  while (lc.measureText(dare).width > W - 260 && (dp -= 3) > 40);
  lc.fillStyle = MOON;
  lc.fillText(dare, W / 2, 162);
  lc.font = `800 42px ${body}`;
  lc.fillStyle = gel;
  lc.fillText(zh ? "changle.ca · 一部手机就能玩" : "changle.ca · one phone is all it takes", W / 2, 238);

  // ---- who, and which turn
  const [tag, tc] = plate(W, TAG_H + 24);
  let tagged = false;

  // ---- the giant word
  const inks = new Map<string, Ink>();
  const inkOf = (text: string): Ink => {
    let ink = inks.get(text);
    if (!ink) {
      c.font = `900 200px ${display}`;
      c.textAlign = "left";
      const m = c.measureText(text);
      inks.set(text, (ink = { w: m.actualBoundingBoxLeft + m.actualBoundingBoxRight || m.width, up: m.actualBoundingBoxAscent, down: Math.max(0, m.actualBoundingBoxDescent) }));
    }
    return ink;
  };
  /** Its letters, their middle at 0; an angle that is counting up (`live`) has a place of its own for each digit, so it doesn't jump about. */
  const letters = (g: CanvasRenderingContext2D, text: string, size: number, live: boolean) => {
    g.font = `900 ${size}px ${display}`;
    g.textBaseline = "alphabetic";
    if (!live || !/^\d+°$/.test(text)) {
      g.textAlign = "center";
      g.fillText(text, 0, 0);
      return;
    }
    g.textAlign = "center";
    const cell = g.measureText("0").width;
    const ring = g.measureText("°").width;
    const digits = text.slice(0, -1);
    let x = -(cell * digits.length + ring) / 2;
    for (const d of digits) {
      g.fillText(d, x + cell / 2, 0);
      x += cell;
    }
    g.fillText("°", x + ring / 2, 0);
  };
  // (the breath of night behind it is drawn small, and blurs as it is blown up: a phone's canvas is slow at shadows)
  const SOFT = 12;
  const [soft, sc] = sheet(W / SOFT, 720 / SOFT);

  // what is still on its way from one picture to the next
  let saying = "";
  let said = 0;
  let talked = false;
  let floodNow = 0;
  let tone: Frame["tone"] = "gel";
  let nearNow = 0;
  let duskNow = 0;

  const word = (say: Say, line: number, lights: string) => {
    const live = !!say.fit;
    const ink = inkOf(say.fit ?? say.text);
    const aside = say.aside ?? 0;
    const room = Math.min(TALLEST, line - LOFT);
    const size = Math.min(((WIDE * (1 - aside)) / Math.max(1, ink.w)) * 200, (room / Math.max(1, ink.up + ink.down)) * 200);
    const s = size / 200;
    const foot = ink.down * s;
    const tall = (ink.up + ink.down) * s;
    const x = (W * (1 - aside)) / 2;
    const e = easeOut(said / (say.enter === "slam" ? 0.34 : 0.42));
    const big = say.enter === "slam" ? 1.34 - 0.34 * e : 1;
    const y = say.enter === "rise" ? 102 * (1 - e) : 0;
    const own = say.tone === "gel" ? gel : say.tone === "stop" ? blend(MOON, STOP, 0.86) : MOON;
    const color = floodNow > 0 && say.tone === "moon" ? blend(MOON, NIGHT, floodNow) : own;

    // in the water: upside down, shorter, dimmer, and gone a little way down
    c.save();
    c.globalAlpha = e;
    c.translate(x, line + 9 + y * 0.4);
    c.scale(big, -0.82 * big);
    c.translate(0, -foot);
    const fade = c.createLinearGradient(0, foot, 0, foot - tall * 0.74);
    fade.addColorStop(0, alpha(color, 0.34));
    fade.addColorStop(1, alpha(color, 0));
    c.fillStyle = fade;
    letters(c, say.text, size, live);
    c.restore();

    // behind it: a breath of the evening's own dark (white letters over a low sun)
    if (floodNow < 1) {
      sc.setTransform(1, 0, 0, 1, 0, 0);
      sc.clearRect(0, 0, soft.width, soft.height);
      sc.setTransform(big / SOFT, 0, 0, big / SOFT, x / SOFT, 640 / SOFT);
      sc.fillStyle = lights;
      letters(sc, say.text, size, live);
      c.save();
      c.globalAlpha = 0.34 * e * (1 - floodNow);
      c.imageSmoothingQuality = "high";
      for (const [dx, dy] of [[-10, 0], [10, 6], [0, 18]]) c.drawImage(soft, dx, line - foot + y - 640 + dy, W, 720);
      c.restore();
    }
    c.save();
    c.globalAlpha = e;
    // (it comes down onto the horizon, about its own middle)
    c.translate(x, line - foot + y);
    c.translate(0, -(ink.up * s) / 2);
    c.scale(big, big);
    c.translate(0, (ink.up * s) / 2);
    c.fillStyle = color;
    letters(c, say.text, size, live);
    c.restore();
  };

  return {
    /** Another scene: the evening it is in, the lights it may go down to, and the line at the top. Whatever was still moving is there already. */
    scene(hour: Hour, angle: number, dusk: Dusk, t: Tag | null) {
      evening(clearC, SKY, hour, angle);
      if (dusk) evening(dimC, SKY, hour, angle, dusk);
      shade = hour.top;
      floodNow = nearNow = duskNow = 0;
      saying = "";
      tc.clearRect(0, 0, W, TAG_H + 24);
      tagged = !!t;
      if (!t) return;
      tc.textBaseline = "middle";
      tc.textAlign = "left";
      const PAD = 34;
      const R = TAG_H / 2;
      tc.font = `800 44px ${body}`;
      const name = t.name ? fit(tc, t.name, 400) : "";
      const nameW = name ? tc.measureText(name).width + PAD * 2 : 0;
      tc.font = `700 42px ${body}`;
      const text = fit(tc, t.text, W - 120 - nameW);
      const textW = tc.measureText(text).width + PAD * 2 - (name ? 8 : 0);
      const x0 = (W - nameW - textW) / 2;
      tc.fillStyle = alpha(NIGHT, 0.68);
      tc.beginPath();
      tc.roundRect(x0, 4, nameW + textW, TAG_H, R);
      tc.fill();
      if (name) {
        tc.fillStyle = t.color ?? gel;
        tc.beginPath();
        tc.roundRect(x0, 4, nameW, TAG_H, R);
        tc.fill();
        tc.font = `800 44px ${body}`;
        tc.fillStyle = NIGHT;
        tc.fillText(name, x0 + PAD, 4 + R + 3);
      }
      tc.font = `700 42px ${body}`;
      tc.fillStyle = MOON;
      tc.fillText(text, x0 + nameW + PAD - (name ? 8 : 0), 4 + R + 3);
    },

    draw(f: Frame) {
      const { dt } = f;
      const step = (now: number, to: number, secs: number) => (now < to ? Math.min(to, now + dt / secs) : Math.max(to, now - dt / secs));
      // (going out, it keeps the colour it had: red doesn't flash green on its way)
      if (f.flood > 0) tone = f.tone;
      floodNow = step(floodNow, f.flood, 0.16);
      nearNow += (f.near - nearNow) * (1 - Math.exp(-dt / 0.06));
      duskNow = step(duskNow, f.dusk ? 1 : 0, 0.26);
      if (f.say && f.say.id !== saying) {
        // (the first one is there from the first picture: that's the one a chat shows before anybody presses play)
        said = saying || talked ? 0 : 9;
        saying = f.say.id;
        talked = true;
      } else said += dt;

      c.setTransform(k, 0, 0, k, 0, 0);
      c.globalAlpha = 1;
      const line = f.horizon;
      // (what is far away slides a little against the camera)
      const slide = Math.max(-SPARE, Math.min(SPARE, -(f.yaw - 22) * 1.1));
      const hang = (p: HTMLCanvasElement) => c.drawImage(p, slide - SPARE, line - OVER, SKY.w, SKY.h);
      hang(clear);
      if (duskNow > 0) {
        c.globalAlpha = duskNow;
        hang(dim);
        c.globalAlpha = 1;
      }
      // how near they are: the game's colour coming up over the water
      if (nearNow > 0.004) {
        const top = H - nearNow * (H - line);
        const tide = c.createLinearGradient(0, top, 0, top + H * 0.16);
        tide.addColorStop(0, alpha(gel, 0));
        tide.addColorStop(1, alpha(gel, 0.86));
        c.fillStyle = tide;
        c.fillRect(0, top, W, H - top);
      }
      if (floodNow > 0) {
        c.globalAlpha = floodNow;
        c.imageSmoothingQuality = "high";
        c.drawImage(floods[tone], 0, 0, W, H);
        c.globalAlpha = 1;
      }
      if (f.say) word(f.say, line, shade);
      c.drawImage(f.people, 0, 0, W, H);
      // (where to play it is written larger under the champion by then, and the moon comes up behind this one)
      c.drawImage(head, 0, 0, px(W / 2), px(120), 0, 0, W / 2, 120);
      c.globalAlpha = Math.max(0, 1 - f.close * 2.4);
      if (c.globalAlpha > 0) c.drawImage(head, px(W / 2), 0, px(W / 2), px(120), W / 2, 0, W / 2, 120);
      c.globalAlpha = 1;
      if (tagged) c.drawImage(tag, 0, TAG_Y, W, TAG_H + 24);
      if (f.close > 0) {
        const e = easeOut(f.close);
        c.globalAlpha = Math.min(1, f.close * 2.4);
        c.drawImage(last, 0, H - CLOSE_H + (1 - e) * 120, W, CLOSE_H);
        c.globalAlpha = 1;
      }
      if (f.wipe !== null) {
        const long = H * 1.24;
        const u = f.wipe < 0.44 ? sweepIn(f.wipe / 0.44) - 1 : f.wipe > 0.56 ? sweepOut((f.wipe - 0.56) / 0.44) : 0;
        c.save();
        c.translate(0, -H * 0.12 + u * long * 1.04);
        // (the pattern is a picture of its own, in the film's own pixels)
        c.scale(1 / k, 1 / k);
        c.fillStyle = stripes;
        c.fillRect(0, 0, W * k, long * k);
        c.restore();
      }
    },

    /** Its canvases given back (an iPhone counts them, and is slow to notice they're gone). */
    dispose() {
      for (const p of [clear, dim, square, head, last, tag, soft, floods.gel, floods.stop]) p.width = p.height = 0;
    },
  };
}
export type FilmPainter = ReturnType<typeof makePainter>;
