// The year's story in petals (Year.tsx tells it): what was spent falls like blossom, settles into the months' own
// flowers, and gathers into the one flower the year comes to; the same petals all the way, each worth as much. The wind
// then takes them and leaves the seeds, and brings them back. Every scene only says where each petal belongs; they fly
// there on springs, so that a finger in a hurry can go on at any moment.
import { Flower, LEAF, type Look, type Rgb, type V3, type View } from "./flower3d";
import { craft, mix, on, rest, smooth, spring, type Spring } from "./stagecraft";

export type Scene = "fall" | "months" | "month" | "year" | "place" | "week" | "kept" | "back";
export type YearCast = {
  /** The year's petals from the outside in: each with its ink, its category's number and the month it is from. */
  petals: readonly { ink: Rgb; group: number; month: number }[];
  /** What was kept of the year, in seeds, and of each month; how high each month stands beside the fullest. */
  seeds: number;
  months: readonly { seeds: number; tall: number }[];
  /** The month that stands out. */
  most: number | null;
  /** A petal for each time they went to one place. */
  place: Look | null;
  /** A petal for each day of the week, as long as what it comes to. */
  week: Look | null;
};
export type YearStage = {
  go: (scene: Scene) => void;
  focus: (group: number | null) => void;
  /** Where the months stand and where the week's petals end, in the canvas's own pixels, for the words beside them. */
  months: () => { x: number; y: number }[];
  tips: () => { x: number; y: number }[];
  /** A picture of the year's flower alone, `w` by `h` pixels: given as soon as it can be drawn. */
  picture: (w: number, h: number, view: Partial<View>, give: (picture: ImageData) => void) => void;
  /** How far a finger has turned it. */
  spin: (by: number, speed?: number) => void;
  stop: (keep?: boolean) => void;
};

/** The room the ways on and back take at the foot of a phone, that a month's name takes under its flower, and the words over it all, in pixels (Year.css). */
const WAYS = 108, NAME = 32, WORDS = 236;
const rough = (i: number): number => { const x = Math.sin(i * 91.7 + 47.3) * 43758.5453; return x - Math.floor(x); };

/** `moved`: the places the words stand by have changed. `failed`: it cannot be drawn after all. */
export function yearStage(canvas: HTMLCanvasElement, cast: YearCast, { moved, failed }: { moved: () => void; failed: () => void }): YearStage | null {
  const year = new Flower(), sprouts = new Flower(), stems = cast.months.map(() => ({ flower: new Flower(), up: spring(0), big: spring(0) }));
  const waiting: (() => void)[] = [];
  const all: Look = { petals: cast.petals, seeds: cast.seeds };
  const heart = spring(0), sway = spring(0), low = spring(0), swell = spring(1);
  let scene: Scene | null = null, ready = false, spinning = 0, began = 0, look: Look = all, facing: number | null = null;

  /** Where the large flower is, and how many pixels across: under the words on a phone, beside them on a wide screen.
   *  `over`: it is one of the months, with the others in a row under it. */
  const stand = (over = false): { x: number; y: number; across: number } => {
    const { w, h } = it.size;
    return w > 860 ? { x: w * 0.68, y: h * 0.5, across: Math.min(w * 0.5, h * 0.78) * (over ? 0.86 : 1) } : { x: w / 2, y: h * (over ? 0.56 : 0.62), across: Math.min(w * 0.92, h * 0.5) * (over ? 0.86 : 1) };
  };
  /** Where month `m`'s flower is: in a row, or two when there are many. */
  const spot = (m: number, low = 0): { x: number; y: number; foot: number; across: number } => {
    const { w, h } = it.size, n = cast.months.length, rows = n > 6 && w < 860 ? 2 : 1, each = Math.ceil(n / rows), row = Math.floor(m / each), wide = w > 860;
    const left = wide ? w * 0.42 : w * 0.05, room = wide ? w * 0.54 : w * 0.9, slot = room / each;
    // (on a phone every row stands between the words and the ways on, its names too: the shorter the screen, the lower the flowers)
    const last = wide ? h * 0.8 : Math.min(h * (rows === 1 ? 0.8 : 0.86), h - WAYS - NAME), deep = wide ? h : rows === 1 ? last - WORDS : Math.min(h * 0.24, (last - WORDS) / 2), foot = last - (rows - 1 - row) * deep;
    const across = Math.min(slot * (rows === 1 ? 1.02 : 1.06), h * 0.15, deep * 0.62), most = Math.min(h * (rows === 1 ? 0.3 : 0.13), deep - (rows - 1) * NAME - across / 2), tall = Math.max(0, most) * (0.25 + 0.75 * cast.months[m]!.tall);
    // (`low`, 0 to 1: one month is the large one, and the rest make room for it in one row under it)
    const small = room / n, under = Math.min(small * 1.04, h * 0.07), floor = wide ? h * 0.93 : h - WAYS;
    return { x: mix(left + slot * (m % each + 0.5), left + small * (m + 0.5), low), y: mix(foot - tall, floor - h * 0.075 * cast.months[m]!.tall, low), foot: mix(foot, floor, low), across: mix(across, under, low) };
  };
  const NEAR = 0.3;
  /** How large the year's flower is, but for its swelling (the week's few petals are drawn larger). */
  const full = (): number => year.drawn / swell.now;
  /** A place of the world in the year's flower's own measure (it hardly leans while its petals are elsewhere). */
  const own = ([x, y, z]: V3, turn = year.place.turn): V3 => {
    const { place } = year, s = full(), a = (x - place.x) / s, b = (y - place.y) / s, c = Math.cos(turn), d = Math.sin(turn);
    return [a * c + b * d, b * c - a * d, (z - place.z) / s];
  };
  /** The seeds in rows, as they are planted: each one's place, and how far it is from the next, in pixels. */
  const row = (j: number): { x: number; y: number; apart: number } => {
    const { w, h } = it.size, n = cast.seeds, wide = w > 860, room = wide ? w * 0.46 : w * 0.84, deep = wide ? h * 0.42 : h * 0.27;
    const close = Math.min(Math.sqrt(room * deep / n) * 0.94, 58), most = Math.max(1, Math.floor(room / close)), full = (k: number): number => (n % k || k) / k;
    // (about as many to a row as there is room for: so many that the last row is the fullest)
    let each = Math.min(n, most);
    for (const k of [most + 1, most + 2, most - 1, most - 2]) if (k > 2 && k <= n && full(k) > full(each) + 0.05) each = k;
    const rows = Math.ceil(n / each), apart = Math.min(close, room / each, deep * 1.2 / rows / 1.1), r = Math.floor(j / each), here = r === rows - 1 ? n - r * each : each;
    return { x: (wide ? w * 0.68 : w / 2) + (j % each - (here - 1) / 2) * apart, y: (wide ? h * 0.5 : h * 0.61) + (r - (rows - 1) / 2) * apart * 1.1, apart };
  };
  const pairs = Math.min(80, cast.seeds);

  /** The petals as blossom, coming down slowly for as long as nothing else is asked of them. */
  const fall = (now: number): void => {
    const { w, h } = it.size, t = (now - began) / 1000, n = cast.petals.length;
    for (let p = 0; p < n; p++) {
      const a = rough(p), b = rough(p + 300), c = rough(p + 700), speed = 0.045 + 0.05 * c, deep = 0.5 - 1.1 * b;
      const down = ((a + t * speed) % 1.0) * 1.3 - 0.15, x = (b + 0.03 * Math.sin(t * (0.5 + c) + a * 9)) * 1.1 - 0.05;
      year.loose(p, own(it.there(x * w, down * h, deep)), 0.34 + 0.26 * c * c, a * 6 + t * (0.5 + 0.9 * c) * (p % 2 ? 1 : -1));
    }
  };
  /** The petals of each month round its own heart; one month may be the large one. */
  const settle = (large: number | null, first: boolean): void => {
    const order = new Map<number, number>(), many = cast.months.map((_, m) => cast.petals.filter((p) => p.month === m).length), big = stand(true);
    year.arrange((p) => {
      const { month } = cast.petals[p]!, i = order.get(month) ?? 0, me = month === large, at = spot(month, large === null ? 0 : 1);
      order.set(month, i + 1);
      const s = it.sized(me ? big.across : at.across, NEAR) / full();
      return { i, n: many[month]!, seeds: cast.months[month]!.seeds, at: own(me ? it.there(big.x, big.y, NEAR) : it.there(at.x, at.y, NEAR)), size: s, wait: first ? 0.1 + 0.07 * month + 0.25 * rough(p) : 0.12 * rough(p) };
    });
  };
  const home = (hurry = 1): void => year.arrange((p) => ({ i: p, n: cast.petals.length, seeds: cast.seeds, at: [0, 0, 0], size: 1, wait: (0.02 + 0.5 * rough(p)) * hurry }));

  const go = (next: Scene): void => {
    const was = scene;
    scene = next;
    if (!ready || was === next) return;
    const months = next === "months" || next === "month", large = next === "month" ? cast.most : null;
    stems.forEach(({ up, big }, m) => {
      up.to = months ? 1 : 0;
      up.wait = months && was !== "months" && was !== "month" ? 0.05 * m : 0;
      big.to = m === large ? 1 : 0;
    });
    low.to = large === null ? 0 : 1;
    swell.to = next === "week" ? 1.22 : 1;
    year.focus(null);
    // (another flower's petals, or its own again)
    const shape = next === "place" ? cast.place! : next === "week" ? cast.week! : all;
    if (shape !== look) {
      year.set(shape, "turn");
      look = shape;
    }
    heart.to = months || next === "fall" ? 0 : 1;
    heart.wait = next === "year" ? 0.35 : 0;
    // (the first day of the week at the top; the day after it to the right: the petals go round the other way)
    if (next === "week") facing = Math.round((year.place.turn - Math.PI / 2) / (2 * Math.PI)) * 2 * Math.PI + Math.PI / 2;
    else facing = null;
    year.drift = [30, 9.4];
    if (next === "fall") began = it.time() - 6000;
    else if (months) {
      year.place.turn = Math.round(year.place.turn / (2 * Math.PI)) * 2 * Math.PI;
      spinning = 0;
      settle(large, was === null || was === "fall");
      if (was === "fall") for (let p = 0; p < cast.petals.length; p++) year.push(p, [(rough(p) - 0.5) * 4, 0, -1.2]);
    } else if (next === "kept") {
      // the seeds jump out into rows, and each puts up two leaves
      year.strew((j) => { const { x, y, apart } = row(j); return { at: own(it.there(x, y, 0.1)), size: apart * 0.25 * it.size.per / full(), wait: 0.75 + 0.022 * j + 0.2 * rough(j) }; });
      sprouts.arrange((q) => { const { x, y, apart } = row(q >> 1); return { i: q % 2, n: 2, leaf: true, seeds: 0, at: own(it.there(x, y - apart * 0.12, 0.05), 0), size: apart * 0.5 * it.size.per / full(), grown: 1, wait: 1.9 + 0.022 * (q >> 1) + 0.35 * rough(q >> 1) }; });
      // the wind: up and away to the right, the nearest to it first
      const { w, h } = it.size;
      year.drift = [3.2, 2.4];
      year.arrange((p) => ({ i: p, n: cast.petals.length, seeds: cast.seeds, at: own(it.there(w * (1.5 + rough(p)), h * (0.35 - 0.8 * rough(p + 40)), 0.4 - rough(p + 80))), size: 0.8, wait: 0.05 + 0.75 * (0.5 - 0.5 * Math.cos(p * 2.39996)) + 0.2 * rough(p), spin: 5 + 7 * rough(p + 9), air: 1 }));
    } else {
      if (was === "kept") {
        year.strew(null);
        sprouts.arrange((q) => ({ i: q % 2, n: 2, leaf: true, seeds: 0, at: own(it.there(row(q >> 1).x, row(q >> 1).y, 0), 0), size: 0.01, grown: 0, wait: 0 }));
        const { w, h } = it.size;
        for (let p = 0; p < cast.petals.length; p++) year.loose(p, own(it.there(-w * (0.3 + 0.8 * rough(p)), h * (0.9 - 0.9 * rough(p + 40)), 0.3)), 0.5, 6 * rough(p));
      }
      if (shape === all) home(was === "month" || was === "months" ? 1.4 : 1);
      if (was === "month" || was === "months") for (let p = 0; p < cast.petals.length; p++) { const a = rough(p) * 6.283; year.push(p, [Math.cos(a) * 5, Math.sin(a) * 5, 3], 9 * (rough(p + 5) - 0.5)); }
    }
    sway.to = months || next === "fall" || next === "kept" ? 0 : 1;
    if (it.less.matches) still();
    it.wake();
    if (it.less.matches) it.draw();
    moved();
  };

  const place = (now: number): void => {
    if (scene === "week") moved();
    const { x, y, across } = stand(), most = stand(true), { per } = it.size, near = 0.4;
    [year.place.x, year.place.y, year.place.z] = it.there(x, y, near);
    year.place.size = it.sized(across, near) * swell.now;
    year.place.leanX = Math.cos(now / 1750) * 0.05 * sway.now;
    year.place.leanY = Math.sin(now / 1300) * 0.06 * sway.now;
    if (scene === "fall") fall(now);
    Object.assign(sprouts.place, year.place, { turn: 0 });
    stems.forEach(({ flower, up, big }, m) => {
      const at = spot(m, smooth(low.now)), e = big.now, deep = NEAR, hx = mix(at.x, most.x, smooth(e)), hy = mix(mix(at.foot + 20, at.y, up.now), most.y, e), wide = mix(at.across, most.across, e), bend = (m % 2 ? 1 : -1) * at.across * 0.07;
      [flower.place.x, flower.place.y, flower.place.z] = it.there(hx, hy, deep);
      flower.place.size = it.sized(wide, deep) * Math.max(0, Math.min(1, up.now * 1.15));
      const thick = mix(at.across * 0.022, most.across * 0.013, e);
      flower.stem = up.now < 0.02 ? null : {
        by: it.there(mix(at.x + bend, mix(at.x, most.x, 0.06), e), mix((hy + at.foot) / 2, mix(hy, at.foot, 0.6), e), -0.3), to: it.there(at.x, at.foot, -0.22),
        top: thick * per, foot: thick * 1.15 * per, leaf: Math.min(mix(at.across * 0.17, 26, e), Math.max(0, at.foot - hy) * 0.22) * per,
      };
    });
  };
  const step = (dt: number): boolean => {
    let moving = !it.calm() || scene === "fall" && !it.less.matches;
    for (const { flower, up, big } of stems) {
      for (const s of [up, big]) if (on(s, dt, 70, 13.5)) moving = true;
      if (flower.step(dt)) moving = true;
    }
    if (on(heart, dt, 60, 12)) moving = true;
    if (on(low, dt, 40, 11)) moving = true;
    if (on(swell, dt, 46, 12)) moving = true;
    if (on(sway, dt, 12, 7)) moving = true;
    if (year.step(dt)) moving = true;
    if (sprouts.step(dt)) moving = true;
    year.hearted = heart.now;
    if (facing !== null && Math.abs(facing - year.place.turn) > 1e-3) (year.place.turn += (facing - year.place.turn) * (1 - Math.exp(-6 * dt))), (moving = true);
    if (Math.abs(spinning) > 0.004) (year.place.turn += spinning * dt), (spinning *= Math.exp(-1.6 * dt)), (moving = true);
    return moving;
  };
  const still = (): void => {
    for (const { flower, up, big } of stems) rest(up), rest(big), flower.settle();
    [heart, sway, low, swell].forEach(rest);
    year.settle();
    sprouts.settle();
    year.hearted = heart.now;
    if (facing !== null) year.place.turn = facing;
    sway.now = spinning = 0;
  };
  const begin = (): void => {
    ready = true;
    year.set(all, "still");
    year.hearted = 0;
    stems.forEach(({ flower }, m) => flower.set({ petals: [], seeds: cast.months[m]!.seeds }, "still"));
    sprouts.set({ petals: Array.from({ length: pairs * 2 }, () => ({ ink: LEAF, group: 0 })), seeds: 0 }, "still");
    sprouts.hearted = 0;
    sprouts.arrange((q) => ({ i: q % 2, n: 2, leaf: true, seeds: 0, at: [0, 0, 0], size: 0.01, grown: 0, wait: 0 }));
    sprouts.settle();
    it.garden.flowers.push(year, sprouts, ...stems.map((s) => s.flower));
    const asked = scene ?? "fall";
    scene = null;
    place(it.time());
    go(asked);
    for (const next of waiting.splice(0)) next();
  };
  const made = craft(canvas, 62, { whole: true, begin, step, place, failed, still });
  if (!made) return null;
  const it = made;
  // (another shape of window: every petal to where it is in this one)
  const reshaped = new ResizeObserver(() => { if (!ready || !scene) return; const now = scene; scene = null; place(it.time()); go(now); });
  reshaped.observe(canvas);

  return {
    go, focus(group) { year.focus(group); it.wake(); if (it.less.matches) still(), it.draw(); },
    months: () => cast.months.map((_, m) => { const { x, foot } = spot(m); return { x, y: foot }; }),
    tips() {
      const m = year.matrix(), { w, h } = it.size, n = cast.week?.petals.length ?? 0;
      return Array.from({ length: n }, (_, i) => {
        const p = year.middle(i, 1.06 + 0.17 / Math.max(0.25, year.now[i * 24 + 3]!)), at = it.garden.onCanvas([m[0]! * p[0] + m[4]! * p[1] + m[8]! * p[2] + m[12]!, m[1]! * p[0] + m[5]! * p[1] + m[9]! * p[2] + m[13]!, m[2]! * p[0] + m[6]! * p[1] + m[10]! * p[2] + m[14]!]);
        return { x: at.x * w, y: at.y * h };
      });
    },
    spin(by, speed) { if (sway.to === 0 || facing !== null) return; year.place.turn += by; if (speed !== undefined) spinning = Math.max(-9, Math.min(9, speed)); it.wake(); },
    picture(across, down, view, give) {
      if (!ready) return void waiting.push(() => this.picture(across, down, view, give));
      give(it.portrait(all, across, down, view));
    },
    stop(keep) { reshaped.disconnect(); it.stop(keep); },
  };
}
