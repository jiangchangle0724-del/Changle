/**
 * Draws a city's window: its sky at that instant, the sun or tonight's moon on its way across, the
 * clouds there (as many as the forecast has; a few, without one), the hills and the skyline, windows that light up as people there come home and go dark as
 * they turn in. The same picture on the page and in the one people send round (poster.ts).
 *
 * Canvas, because every color in it moves with the time: while a finger drags, all the windows are
 * drawn again each frame. The shapes are built once for a width and kept.
 */
import type { City } from "../tz";
import { dice } from "./dice";
import { skyAt, type Sky, type Weather } from "../../shared/sky";
import { paintFall } from "./fall";
import { feastAt, type Kind } from "./feast";
import { burstsAt, paintFireworks, paintGlints, stillBeat } from "./fireworks";
import { palm, pine, poly, rect, SCENES, type Scene } from "./scenes";
import { css, dull, hex, litShare, mix, moonPhase, palette, slate, smooth, sunAltitude, watchAt, type Rgb } from "./sky";

/** The height the drawings are made for; a taller window is the same picture, larger. */
const HIGH = 92;
/** the strip at the bottom: water, grass or sand */
const GROUND = 8;
/** a window shorter than this, in pixels, has less of that strip, so the city stands clear of the words */
const ROOMY = 94;

const WHITE: Rgb = [255, 255, 255];
const INK: Rgb = [16, 26, 44];
const light = (c: Rgb) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
const LAMP: Rgb = hex("#ffd27a");
const LAMP_PALE: Rgb = [255, 236, 190];
/** lamplight comes in this many tones, so a city's lit windows are a few fills and not two hundred */
const TONES = 5;
const WALLS = ["#f3f8fc", "#d9e8f4", "#c3dcee", "#ffe9d6"];
const GROUNDS: Record<Scene["ground"], Rgb> = { water: hex("#4b9fdc"), sand: hex("#e9cd97"), bushes: hex("#58b98c"), grass: hex("#58b98c") };
const LEAF = hex("#3f9c76");
const TRUNK = hex("#9a7350");
/** how much of the sky is cloud where there's no forecast: a few, for company */
const USUAL = 0.3;
/** the shade behind the white words, at its deepest */
const SHADE = 0.42;
/** how near the middle of town: 1 there, 0 at the window's edges, where the words are and everything stands lower */
const inward = (x: number, w: number) => 1 - Math.min(1, Math.abs(x - w / 2) / (w / 2));
/** a city with no drawing of its own yet: hills, trees and houses */
const PLAIN: Scene = { far: "hills", ground: "bushes", half: 0, parts: [] };

/* ---------------- the shapes ---------------- */

type Light = [x: number, y: number, turn: number];
type Built = {
  scene: Scene;
  middle: number;
  far: Path2D;
  snow: Path2D | null;
  walls: { color: Rgb; path: Path2D }[];
  roofs: Path2D | null;
  roof: Rgb;
  /** what lies on the flat ones when it has snowed */
  caps: Path2D | null;
  parts: { color: Rgb; path: Path2D; kind?: "tower" | "lamp"; rule: CanvasFillRule }[];
  front: { color: Rgb; path: Path2D }[];
  /** the windows, by the tone of their lamps */
  lights: { color: Rgb; at: Light[] }[];
  near: Path2D;
  trees: Path2D | null;
  trunks: Path2D | null;
  waves: [number, number, number][];
  stars: Light[];
  clouds: { x: number; y: number; k: number; v: number; a: number; b: number }[];
  /** what a foggy morning fills the streets with, the far bank and the near one */
  fog: Path2D[];
};

function distant(kind: Scene["far"], w: number, r: () => number) {
  const c = w / 2;
  if (kind === "peaks") {
    const count = Math.max(6, Math.round(w / 46));
    const step = w / (count - 1);
    const lift = (x: number) => 0.52 + 0.5 * inward(x, w);
    const tops = Array.from({ length: count }, (_, i): [number, number] => {
      const x = i * step + (r() - 0.5) * step * 0.3;
      return [x, (27 + r() * 14) * lift(x)];
    });
    const ridge = tops.flatMap(([x, h], i): [number, number][] => [[x - step * 0.3, h * 0.66], [x - step * 0.13, h * 0.88], [x, h], [x + step * 0.16, h * 0.82], [x + step * 0.28, h * 0.7], [(i + 0.5) * step, (14 + r() * 7) * lift((i + 0.5) * step)]]);
    // (the foothills have none)
    const snow = tops.filter(([, h]) => h > 22).map(([x, h]) => poly([x, h], [x - step * 0.13, h * 0.88], [x - step * 0.22, h * 0.76], [x - step * 0.13, h * 0.79], [x - step * 0.07, h * 0.71], [x, h * 0.8], [x + step * 0.08, h * 0.7], [x + step * 0.13, h * 0.77], [x + step * 0.2, h * 0.77], [x + step * 0.16, h * 0.82]));
    return { d: poly([-30, 0], [-30, 14], ...ridge, [w + 30, 12], [w + 30, 0]), snow: snow.join("") };
  }
  if (kind === "fuji" || kind === "rainier") {
    const [h, half] = kind === "fuji" ? [45, 90] : [41, 76];
    // in the gap beside the landmark, clear of the words
    const x = c + w * (kind === "fuji" ? -0.108 : 0.15);
    const top = `L${x - 3} ${h - 1.4}L${x + 3} ${h - 0.8}L${x + 8} ${h}`;
    return {
      d: `M${x - half} 0Q${x - half * 0.34} ${h * 0.3} ${x - 8} ${h}${top}Q${x + half * 0.34} ${h * 0.3} ${x + half} 0z`,
      snow: `M${x - 8} ${h}${top}Q${x + 13.6} ${h * 0.79} ${x + 18.6} ${h * 0.67}L${x + 12} ${h * 0.72}L${x + 7.6} ${h * 0.59}L${x + 2} ${h * 0.71}L${x - 3.4} ${h * 0.58}L${x - 8.4} ${h * 0.72}L${x - 12.6} ${h * 0.61}L${x - 18.6} ${h * 0.67}Q${x - 13.6} ${h * 0.79} ${x - 8} ${h}z`,
    };
  }
  if (kind === "diamond") {
    const x = c + 26;
    return { d: `M${x - 110} 0Q${x - 74} 9 ${x - 60} 17Q${x - 48} 21 ${x - 36} 20Q${x - 10} 17 ${x + 8} 24Q${x + 15} 30 ${x + 21} 31Q${x + 26} 26 ${x + 36} 16Q${x + 50} 6 ${x + 76} 0z`, snow: "" };
  }
  let x = -6;
  let d = `M-6 0L-6 ${kind === "dunes" ? 6 : 9}`;
  while (x < w + 6) {
    if (kind === "hills") {
      const [run, h] = [46 + r() * 40, 12 + r() * 11];
      d += `Q${x + run / 2} ${h * 1.7} ${x + run} ${8 + r() * 4}`;
      x += run;
    } else if (kind === "dunes") {
      const [run, h] = [70 + r() * 50, 7 + r() * 6];
      d += `C${x + run * 0.3} ${h * 1.3} ${x + run * 0.6} ${h * 1.5} ${x + run} ${4 + r() * 3}`;
      x += run;
    } else {
      // another part of town, too far off for its windows
      const [run, h] = [6 + r() * 12, 9 + r() * 13];
      d += `L${x} ${h}L${x + run} ${h}`;
      x += run;
    }
  }
  return { d: `${d}L${x} 0z`, snow: "" };
}

/** The ordinary buildings on both sides of the landmark. */
function streets(w: number, s: Scene, r: () => number) {
  const tones = (s.walls ?? WALLS).map(() => "");
  const lights: Light[] = [];
  let roofs = "";
  let caps = "";
  const keep = s.half ? s.half + 2 : 0;
  for (const [from, to] of [[-3, w / 2 - keep], [w / 2 + keep, w + 3]]) {
    let x = from;
    while (x < to - 5) {
      const wide = s.roof ? 11 + r() * 8 : 7 + r() * 8;
      const gap = r() < 0.35 ? 2 + r() * 4 : 0.5;
      const h = s.roof ? 8 + r() * 6 : 7 + r() * 8 + 13 * inward(x + wide / 2, w);
      const end = Math.min(x + wide, to);
      const run = end - x;
      if (run < 4) break;
      const tone = Math.floor(r() * tones.length);
      if (s.roof) {
        tones[tone] += rect(x, 0, run, h);
        roofs += poly([x - 0.4, h], [x + 1.8, h + 3.6], [end - 1.8, h + 3.6], [end + 0.4, h]) + (r() < 0.6 ? rect(x + 2.6 + r() * Math.max(1, run - 7), h + 3, 1.5, 2.6) : "");
      } else {
        const top = r();
        caps += top < 0.18 ? poly([x - 0.3, h - 0.3], [x - 0.3, h + 1.1], [end + 0.3, h + 4.7], [end + 0.3, h + 3.3]) : rect(x - 0.3, h - 0.4, run + 0.6, 1.5) + (top < 0.34 ? rect(x + run * 0.25 - 0.3, h + 2.3, run * 0.5 + 0.6, 1.2) : "");
        tones[tone] += top < 0.18 ? poly([x, 0], [x, h], [end, h + 3.6], [end, 0]) : rect(x, 0, run, h) + (top < 0.34 ? rect(x + run * 0.25, h, run * 0.5, 2.6) : top < 0.5 ? rect(x + run * 0.5 - 0.35, h, 0.7, 5) : "");
      }
      for (let y = 3.8; y < h - 1.6; y += 3.3) for (let at = x + 1.5; at < end - 2.2; at += 2.7) if (r() < 0.7) lights.push([at, y, r()]);
      x = end + gap;
    }
  }
  return { tones, roofs, caps, lights };
}

const kept = new Map<string, Built>();
let ruler: CanvasRenderingContext2D | null = null;

function build(name: string, width: number): Built {
  const w = Math.round(width);
  const key = `${name} ${w}`;
  const had = kept.get(key);
  if (had) return had;
  if (kept.size > 60) kept.clear();
  const s = SCENES[name] ?? PLAIN;
  const r = dice(name);
  const path = (d: string) => new Path2D(d);
  const some = (d: string) => (d ? new Path2D(d) : null);
  const far = distant(s.far, w, r);
  const town = streets(w, s, r);
  const parts = s.parts.map(([color, d, kind, rule]) => ({ color: hex(color), path: path(d), kind, rule: rule ?? ("nonzero" as CanvasFillRule) }));

  // windows on the landmark's own towers: only where the whole window has wall round it
  ruler ??= document.createElement("canvas").getContext("2d");
  const lights = town.lights;
  for (const p of parts) {
    if (p.kind !== "tower" || !ruler) continue;
    for (let y = 4; y < 42; y += 3.4)
      for (let x = -s.half; x < s.half; x += 2.8)
        if (r() < 0.62 && [[-0.9, 0], [2.1, 0], [0, 2.4], [1.3, 0]].every(([a, b]) => ruler!.isPointInPath(p.path, x + a, y + b, p.rule))) lights.push([w / 2 + x, y, r()]);
  }

  let near = "M-4 -9L-4 3.2";
  if (s.ground === "bushes") {
    let x = -4;
    while (x < w + 4) {
      const run = 9 + r() * 12;
      near += `Q${x + run / 2} ${6 + r() * 7} ${x + run} ${2.6 + r() * 1.4}`;
      x += run;
    }
  } else near += `L${w + 4} 3.2`;
  near += `L${w + 4} -9z`;

  const palms = s.plants === "palm" ? ([[16, 24, 4], [31, 17, -3], [w - 20, 26, -5], [w - 38, 18, 3]] as const).map(([x, h, lean]) => palm(x, h, lean)) : [];
  const pines = s.plants === "pine" ? ([[7, 13], [15, 10], [w - 8, 14], [w - 17, 10], [w - 26, 8]] as const).map(([x, h]) => pine(x, h)) : [];
  const out: Built = {
    scene: s,
    middle: w / 2,
    far: path(far.d),
    snow: some(far.snow),
    walls: town.tones.map((d, i) => ({ color: hex((s.walls ?? WALLS)[i]), path: path(d) })),
    roofs: some(town.roofs),
    roof: hex(s.roof ?? "#8a9db5"),
    caps: some(town.caps),
    parts,
    front: (s.front ?? []).map(([color, d]) => ({ color: hex(color), path: path(d) })),
    lights: Array.from({ length: TONES }, (_, i) => ({ color: mix(LAMP, LAMP_PALE, (i + 0.5) / TONES), at: lights.filter((l) => Math.floor(l[2] * TONES) === i) })),
    near: path(near),
    trees: some(palms.map((p) => p.leaves).join("") + pines.join("")),
    trunks: some(palms.map((p) => p.trunk).join("")),
    waves: s.ground === "water" ? Array.from({ length: Math.round(w / 24) }, () => [r() * w, 1.6 - r() * 8, 4 + r() * 12]) : [],
    stars: Array.from({ length: Math.round(w / 5) }, () => [r() * w, r(), r()]),
    clouds: Array.from({ length: 11 }, () => ({ x: r() * (w + 130), y: 0.32 + r() * 0.26, k: 0.7 + r() * 0.7, v: 0.5 + r() * 0.6, a: r(), b: r() })),
    fog: [1, 0.62].map((tall) => {
      const bank = new Path2D();
      for (let x = -14; x < w + 14; ) {
        const round = (6 + r() * 6) * (0.7 + 0.3 * tall);
        const top = GROUND + 2 + (8 + 23 * inward(x, w) ** 1.4) * tall * (0.84 + r() * 0.32);
        bank.moveTo(x + round, round - top);
        bank.arc(x, round - top, round, 0, 7);
        bank.rect(x - round, round - top, 2 * round, top - round);
        x += round * 1.3;
      }
      return bank;
    }),
  };
  kept.set(key, out);
  return out;
}

/* ---------------- the picture ---------------- */

export type View = {
  /** whose drawing */
  scene: string;
  ms: number;
  /** the hour there, 0 to 24 */
  hour: number;
  altitude: number;
  /** the sun is climbing (or, by night, morning is nearer than evening) */
  morning: boolean;
  up: boolean;
  /** how far the sun or the moon is across the sky, 0 to 1 */
  across: number;
  phase: number;
  south: boolean;
  /** a year is beginning there: fireworks */
  feast: Kind | null;
  /** what the forecast says for that instant, if it goes there */
  weather: Weather | null;
};

/** What a city's window shows at an instant; `offset` is the minutes its clocks are ahead of UTC, `forecast` its weather. */
export function viewOf(city: City, ms: number, offset: number, forecast?: Sky): View {
  const watch = watchAt(city.at, ms);
  const across = (ms - watch.from) / Math.max(1, watch.to - watch.from);
  return {
    scene: city.scene ?? city.id,
    ms,
    hour: (((ms / 60_000 + offset) / 60) % 24 + 24) % 24,
    altitude: sunAltitude(city.at, ms),
    morning: watch.up ? across < 0.5 : across > 0.5,
    up: watch.up,
    across,
    phase: moonPhase(ms),
    south: city.at[0] < 0,
    feast: feastAt(city, ms)?.kind ?? null,
    weather: forecast ? skyAt(forecast, ms) : null,
  };
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: Rgb, stops: [number, number][]) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  for (const [at, a] of stops) g.addColorStop(at, css(color, a));
  g.addColorStop(1, css(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}

/** A sea of it round the town, with the landmark's top standing out; at both sides it lies lower than the words. */
function paintFog(ctx: CanvasRenderingContext2D, b: Built, floor: number, mist: Rgb, ms: number) {
  b.fog.forEach((bank, i) => {
    ctx.save();
    // (it creeps along)
    ctx.translate(Math.sin(ms / 5_400_000 + i * 2.4) * 9, floor + GROUND + 2);
    const g = ctx.createLinearGradient(0, -38 + i * 10, 0, 0);
    g.addColorStop(0, css(mist, 0.62));
    g.addColorStop(0.55, css(mist, 0.7));
    g.addColorStop(1, css(mist, 0.84));
    ctx.fillStyle = g;
    ctx.fill(bank);
    ctx.restore();
  });
}

/** Fill the rectangle (0, 0, width, height) of the context with a city's window. `beat`, in seconds, moves what moves by itself, the fireworks; without one the picture stands still. `falling`: rain and snow are drawn too (on the page they're a layer of their own: fall.ts). */
export function paintWindow(ctx: CanvasRenderingContext2D, width: number, height: number, view: View, { beat, falling }: { beat?: number; falling?: boolean } = {}) {
  const size = height / HIGH;
  const w = width / size;
  const floor = HIGH - GROUND + Math.min(5.5, Math.max(0, ROOMY - height) * 0.4);
  const b = build(view.scene, w);
  const { scene, middle } = b;
  const { altitude: alt, up, across } = view;
  const wx = view.weather;
  const cover = wx ? USUAL + (wx.cover - USUAL) * wx.sure : USUAL;
  /** how grey the day is; and how much of the sun or the moon is behind it */
  const grey = smooth(0.42, 1, cover) * (0.8 + (wx ? 0.14 * wx.wet * wx.sure : 0));
  const veil = smooth(0.45, 0.95, cover);
  /** fog in the streets, and snow on the roofs */
  const mist = wx ? wx.mist * wx.sure : 0;
  const snowed = wx ? wx.lying * wx.sure : 0;
  const sky = grey > 0 ? dull(palette(alt, view.morning), grey) : palette(alt, view.morning);
  const dark = smooth(1, -9, alt);
  const night = smooth(-5, -14, alt);
  const day = smooth(3, 15, alt);
  const golden = smooth(-6, 0, alt) * (1 - smooth(4, 13, alt)) * (1 - grey * 0.8);
  // the landmarks stand in floodlight through the evening, dimmer once the city is asleep
  const flood = dark * (view.feast || view.hour > 12 ? 1 : view.hour < 1 ? 1 - view.hour * 0.5 : view.hour < 5 ? 0.5 : 0.75);
  /** under cloud everything is one grey: what would be lost against the sky is drawn a little darker, or a pale thing by day a little paler */
  const apart = (c: Rgb, own: Rgb): Rgb => {
    if (grey <= 0) return c;
    const lost = grey * (1 - smooth(8, 52, Math.abs(light(c) - light(sky.low))));
    const pale = day * smooth(140, 170, light(own));
    return mix(mix(c, WHITE, 0.4 * lost * pale), INK, 0.45 * lost * (1 - pale));
  };
  /** a thing's own color by day, its outline against the sky by night */
  const seen = (c: Rgb, lit = 0): Rgb => apart(mix(mix(sky.city, lit ? mix(c, [255, 196, 128], 0.16 * dark) : c, 0.16 + 0.12 * (1 - dark) + 0.36 * lit), mix(slate(c, grey * 0.4), sky.horizon, 0.1 + grey * 0.12), day), c);

  ctx.save();
  ctx.scale(size, size);
  const air = ctx.createLinearGradient(0, 0, 0, floor + 2);
  air.addColorStop(0, css(sky.top));
  // deep down to where the words end; the glow of a low sun climbs a little higher
  air.addColorStop(0.58 - 0.04 * golden, css(sky.middle));
  air.addColorStop(0.84 - 0.06 * golden, css(sky.low));
  air.addColorStop(1, css(sky.horizon));
  ctx.fillStyle = air;
  ctx.fillRect(0, 0, w, HIGH);

  const stars = night * (1 - smooth(0.3, 0.9, cover));
  if (stars > 0)
    for (const [x, y, bright] of b.stars) {
      ctx.fillStyle = css([226, 232, 255], stars * (0.3 + 0.7 * bright) * (1 - y * 0.7));
      ctx.beginPath();
      ctx.arc(x, 3 + y * 58, 0.32 + bright ** 3 * 0.8, 0, 7);
      ctx.fill();
    }

  /** the sky itself a little deeper at both sides, for the white words there; the sun, the clouds and the city stand in front of it */
  const shade = () => {
    const color = mix(sky.top, sky.near, 0.3);
    const deep = (SHADE + 0.1 * golden) * (1 - 0.6 * night);
    for (const [at, high, wide] of [[w * 0.08, 0.42, Math.min(150, w * 0.42)], [w * 0.9, 0.52, Math.min(166, w * 0.45)]]) {
      ctx.save();
      ctx.translate(at, HIGH * high);
      ctx.scale(1, 62 / wide);
      glow(ctx, 0, 0, wide, color, [[0, deep], [0.5, deep * 0.82]]);
      ctx.restore();
    }
  };

  // up on the left, down on the right, and highest in the gap between the name and the time; clear of both at either end
  const x = w * (0.3 + 0.35 * across);
  const y = floor - 3 - Math.sin(Math.PI * across) * 60;
  if (up) {
    const low = 1 - smooth(2, 16, alt);
    const seenSun = 1 - veil;
    // (behind cloud it's a paler place in the grey)
    const g = 1 - veil * 0.72;
    glow(ctx, x, y, 92 + 30 * low, mix(mix([255, 246, 205], [255, 142, 78], low), sky.horizon, veil * 0.7), [[0, 0.85 * g], [0.16, (0.42 + 0.14 * low) * g], [0.45, (0.14 + 0.08 * low) * g]]);
    shade();
    ctx.fillStyle = css(mix([255, 252, 236], [255, 224, 158], low), seenSun);
    ctx.beginPath();
    ctx.arc(x, y, 10.5, 0, 7);
    ctx.fill();
  } else if (view.feast) shade();
  // (the moon stands back for the fireworks)
  else {
    const risen = smooth(2, -5, alt);
    const a = risen * (1 - veil);
    // (behind cloud there's only its light)
    glow(ctx, x, y, 52, [186, 200, 255], [[0, 0.38 * risen * (1 - veil * 0.45)], [0.35, 0.13 * risen]]);
    shade();
    const r = 9.5;
    ctx.save();
    ctx.translate(x, y);
    // south of the equator the moon is seen the other way up
    ctx.rotate(view.south ? Math.PI - 0.4 : -0.4);
    ctx.fillStyle = css(mix(sky.middle, [150, 165, 220], 0.34), a);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, 7);
    ctx.fill();
    // the part in sunlight: half a circle, and half an ellipse added to it or taken away
    const k = Math.cos(2 * Math.PI * view.phase);
    ctx.scale(view.phase < 0.5 ? 1 : -1, 1);
    ctx.fillStyle = css([255, 246, 220], a);
    ctx.beginPath();
    ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
    ctx.ellipse(0, 0, Math.abs(k) * r, r, 0, Math.PI / 2, Math.PI * 1.5, k > 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const puff = mix(mix(WHITE, sky.horizon, 0.25 + golden * 0.45), [120, 134, 190], dark);
  const under = mix(puff, sky.middle, grey * 0.55);
  const span = w + 130;
  b.clouds.forEach((c, i) => {
    // the first three come by a little cloud, the rest as it closes in
    const a = i < 3 ? smooth(i * 0.1 - 0.03, i * 0.1 + 0.08, cover) : smooth(0.36 + (i - 3) * 0.075, 0.5 + (i - 3) * 0.075, cover);
    if (a <= 0) return;
    const cx = ((((c.x + (view.ms / 3_600_000) * 34 * c.v) % span) + span) % span) - 65;
    const k = c.k * (1 + 0.55 * grey);
    const cy = (c.y - 0.12 * grey * (i % 2)) * HIGH;
    const g = ctx.createLinearGradient(0, cy - 9 * k, 0, cy + 4 * k);
    // (thinner behind the words, the more so when there are many)
    const thin = i < 3 ? 0.3 - 0.12 * grey : 0.16;
    g.addColorStop(0, css(under, (0.66 - dark * 0.46) * a * (thin + (1 - thin) * smooth(0.36, 0.72, inward(cx, w)))));
    g.addColorStop(1, css(under, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - 26 * k, cy + 4 * k);
    ctx.arc(cx - 16 * k, cy, 5 * k, Math.PI * 0.8, -Math.PI * 0.3);
    ctx.arc(cx - 4 * k, cy - 3 * k, (6.5 + c.a * 2) * k, Math.PI, -Math.PI * 0.15);
    ctx.arc(cx + 10 * k, cy - k, (4.6 + c.b * 2) * k, -Math.PI * 0.8, 0);
    ctx.arc(cx + 20 * k, cy + 1.4 * k, 3.4 * k, -Math.PI * 0.7, Math.PI * 0.3);
    ctx.lineTo(cx + 27 * k, cy + 4 * k);
    ctx.closePath();
    ctx.fill();
  });

  const bursts = view.feast ? burstsAt(view.scene, w, view.feast, beat ?? stillBeat(view.scene, w, view.feast)) : null;
  if (bursts) paintFireworks(ctx, bursts, floor);

  // everything that stands on the ground: y goes up from here
  ctx.translate(0, floor);
  ctx.scale(1, -1);
  const fill = (path: Path2D, color: Rgb, rule?: CanvasFillRule) => {
    ctx.fillStyle = css(color);
    ctx.fill(path, rule);
  };
  /** fresh snow, in the light there is */
  const white = mix(mix([238, 244, 251], sky.horizon, 0.18), sky.near, dark * 0.62);
  // (in fog the hills are nearly gone)
  const lost = 0.5 * mist;
  fill(b.far, mix(mix(sky.far, white, snowed * 0.34), sky.low, lost));
  if (b.snow) fill(b.snow, mix(sky.far, mix(WHITE, sky.horizon, 0.3 + golden * 0.3), (0.85 - night * 0.62) * (1 - lost)));
  if (flood > 0) {
    ctx.save();
    ctx.translate(middle, 0);
    ctx.scale(1, 0.2);
    glow(ctx, 0, 0, w / 2, [255, 170, 96], [[0, 0.46 * flood]]);
    ctx.restore();
  }
  for (const t of b.walls) fill(t.path, mix(seen(t.color), sky.far, 0.22 - day * 0.1));
  if (b.roofs) fill(b.roofs, mix(mix(seen(b.roof), sky.far, 0.15), white, snowed * 0.88));
  if (b.caps && snowed) {
    ctx.fillStyle = css(white, snowed);
    ctx.fill(b.caps);
  }

  ctx.save();
  ctx.translate(middle, 0);
  for (const p of b.parts) fill(p.path, p.kind === "lamp" ? mix(seen(p.color), [255, 240, 200], dark * 0.9) : seen(p.color, p.kind === "tower" ? flood * 0.35 : flood), p.rule);
  if (dark > 0.3)
    for (const [bx, by] of scene.beacons ?? []) {
      ctx.fillStyle = css([255, 92, 92], dark);
      ctx.beginPath();
      ctx.arc(bx, by, 1.1, 0, 7);
      ctx.fill();
    }
  ctx.restore();

  fill(b.near, mix(mix(sky.near, slate(GROUNDS[scene.ground], grey * 0.7), day * 0.85), white, scene.ground === "water" ? 0 : snowed * 0.94));
  if (b.trunks) fill(b.trunks, mix(sky.near, TRUNK, day * 0.8));
  if (b.trees) fill(b.trees, mix(mix(sky.near, slate(LEAF, grey * 0.5), day * 0.85), white, snowed * 0.6));

  // (nobody goes to bed before the fireworks)
  const share = view.feast ? 0.9 : litShare(view.hour);
  const water = scene.ground === "water";
  const wide = share + 0.05;
  for (const { color, at } of b.lights) {
    if (dark <= 0.01) break;
    // the ones that are on, all at once; the few just coming on or going out, each as bright as it is
    ctx.beginPath();
    for (const [lx, ly, turn] of at) if (turn <= share - 0.05) ctx.rect(lx, ly, 1.35, 1.6);
    ctx.fillStyle = css(color, dark * 0.95);
    ctx.fill();
    if (water) {
      // and a streak of each on the water
      ctx.beginPath();
      for (const [lx, ly, turn] of at) if (ly < 7.4 && turn <= share) ctx.rect(lx + 0.1, 0.4 - turn * 3, 1.1, 1.8 + turn * 2);
      ctx.fillStyle = css(color, dark * 0.3);
      ctx.fill();
    }
    for (const [lx, ly, turn] of at)
      if (turn > share - 0.05 && turn < wide) {
        ctx.fillStyle = css(color, dark * smooth(-0.05, 0.05, share - turn) * 0.95);
        ctx.fillRect(lx, ly, 1.35, 1.6);
      }
  }
  if (day > 0) {
    ctx.beginPath();
    for (const { at } of b.lights) for (const [lx, ly, turn] of at) if (turn > 0.25 && (dark <= 0.01 || turn >= wide)) ctx.rect(lx, ly, 1.2, 1.5);
    ctx.fillStyle = css(sky.middle, 0.22 * day);
    ctx.fill();
  }
  if (b.waves.length) {
    ctx.lineCap = "round";
    ctx.strokeStyle = css(mix(mix(sky.near, sky.horizon, 0.5), WHITE, day * 0.5), 0.55);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (const [wx, wy, run] of b.waves) {
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + run, wy);
    }
    ctx.stroke();
  }
  // the sun's or the moon's own path on the water
  if (b.waves.length && !view.feast && veil < 0.8) {
    ctx.lineCap = "round";
    ctx.strokeStyle = css(up ? mix([255, 252, 236], [255, 200, 130], 1 - day) : [214, 222, 255], (up ? 0.75 : 0.4 * night) * (1 - veil));
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const run = 7 - i * 1.1 + (i % 2) * 2;
      ctx.moveTo(x - run / 2 + (i % 2) - 0.5, 2 - i * 1.7);
      ctx.lineTo(x + run / 2, 2 - i * 1.7);
    }
    ctx.stroke();
  }
  ctx.translate(middle, 0);
  for (const p of b.front) fill(p.path, seen(p.color, flood * 0.4));
  if (bursts && scene.ground === "water") {
    ctx.translate(-middle, floor);
    ctx.scale(1, -1);
    paintGlints(ctx, bursts, floor);
  }
  ctx.restore();
  if (mist > 0) {
    ctx.save();
    ctx.globalAlpha = mist;
    ctx.scale(size, size);
    paintFog(ctx, b, floor, mix(sky.low, mix(sky.horizon, WHITE, 0.25 * day), 0.55 - 0.3 * dark), view.ms);
    ctx.restore();
  }

  if (falling && wx && wx.sure > 0.5) paintFall(ctx, width, height, wx.fall, size);
}
