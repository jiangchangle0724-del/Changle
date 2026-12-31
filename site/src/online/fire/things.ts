/**
 * What people throw at a celebration, and what it does where it gets to (Steve, 2026-12-25: 「玩家不止可以放烟花，还可以扔彩带，啤酒，
 * 香槟等等一系列庆祝的东西」): streamers curl down, a mug of beer splashes, a cork goes and the foam after it, a cake sticks to the
 * glass, a balloon goes up in its owner's colour, a rose comes apart into petals, snowballs, a shower of gold, a present. And
 * what is in the air of the place all the while: snow, bubbles, paper, hearts (`Air`). All of it on one canvas over everybody,
 * so that fifteen people can throw at once. The rockets have a sky of their own (sky.ts).
 */
import { ART, art } from "../../lib/art";
import type { Throw } from "../../shared/protocol";

export type Air = "paper" | "bubbles" | "snow" | "gold" | "petals" | "hearts";
export type Things = {
  /** from whoever threw it to where they pointed, in the canvas's own px; `past`: only off the top of a phone, to the TV (a rocket too) */
  toss: (t: { what: Throw; from: [number, number]; to: [number, number]; color: string; past?: boolean }) => void;
  resize: () => void;
  stop: () => void;
  /** how much there is to see just now (the keepsake is taken when it's most) */
  full: () => number;
};

const PAPER = ["#ff5fa2", "#ffb82e", "#31b9ff", "#4be38f", "#b072ff", "#f5df3b", "#f5f4fd"];
const GOLD = ["#ffcf5e", "#ffe49a", "#e9a52c"];
/** the pictures they are drawn with (docs/ART.md; party/ by scripts/art/parties.py) */
const PICS: Partial<Record<Throw | "heart" | "star", string>> = {
  rocket: art("thumb", "rocket"),
  streamer: art("thumb", "popper"),
  beer: `${ART}/party/beer.webp`,
  champagne: `${ART}/party/champagne.webp`,
  coin: `${ART}/party/coin.webp`,
  cake: art("thumb", "cake"),
  rose: art("thumb", "rose"),
  gift: art("thumb", "gift"),
  heart: art("thumb", "heart"),
  star: art("thumb", "star"),
};
/** The picture of a thing to throw, for a button of it. */
export const picOf = (w: Throw) => PICS[w] ?? `${ART}/party/${w === "snow" ? "snowball" : w}.webp`;

type Kind = "paper" | "petal" | "drop" | "foam" | "coin" | "flake" | "bubble" | "heart" | "pic" | "cork" | "gleam";
type Bit = { kind: Kind; x: number; y: number; vx: number; vy: number; r: number; vr: number; s: number; c: string; at: number; life: number; g: number; drag: number; sway: number; seed: number; pic?: HTMLCanvasElement; floor?: boolean };
type Fly = { what: Throw; x0: number; y0: number; x1: number; y1: number; at: number; time: number; spin: number; grow: number; color: string; past: boolean; seed: number };
type Ribbon = { x: number; y: number; vx: number; vy: number; tail: number[]; c: string; at: number; life: number; w: number; seed: number };
type Splat = { pic: HTMLCanvasElement; x: number; y: number; s: number; r: number; at: number; life: number; slide: number };
type Balloon = { pic: HTMLCanvasElement; x: number; y: number; to: number; at: number; s: number; seed: number; lean: number };
type Jet = { x: number; y: number; vx: number; vy: number; at: number; time: number };

const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
const pick = <X>(list: readonly X[]) => list[Math.floor(Math.random() * list.length)];
/** `part` of `a` and the rest of `b`, both "#rrggbb" (an old iPad's canvas doesn't know color-mix) */
const mix = (a: string, b: string, part: number) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * part + parseInt(b.slice(i, i + 2), 16) * (1 - part)).toString(16).padStart(2, "0")).join("")}`;
/** a rounded bar's outline (nor roundRect) */
function bar(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
}

export function openThings(canvas: HTMLCanvasElement, { air, light = false, onHear }: { air: Air | null; /** a machine to go easy on */ light?: boolean; /** a thing leaves a hand, or gets there */ onHear?: (what: Throw, when: "go" | "land") => void }): Things {
  const c = canvas.getContext("2d")!;
  let w = 1;
  let h = 1;
  let k = 1;
  const resize = () => {
    w = canvas.offsetWidth || 1;
    h = canvas.offsetHeight || 1;
    const dpr = Math.min(light ? 1 : 1.5, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    k = Math.min(w, h * 0.9) / 390;
  };
  resize();
  const MOST = light ? 190 : 460;
  const some = (n: number) => Math.max(1, Math.round(n * rich));

  /* ---------- the pictures ---------- */
  const pics = new Map<string, HTMLCanvasElement>();
  const PX = 192;
  for (const [name, src] of Object.entries(PICS)) {
    const im = new Image();
    im.onload = () => {
      const p = document.createElement("canvas");
      p.width = p.height = PX;
      const x = p.getContext("2d")!;
      x.imageSmoothingQuality = "high";
      const fit = PX / Math.max(im.naturalWidth, im.naturalHeight);
      x.drawImage(im, (PX - im.naturalWidth * fit) / 2, (PX - im.naturalHeight * fit) / 2, im.naturalWidth * fit, im.naturalHeight * fit);
      pics.set(name, p);
    };
    im.src = src;
  }
  const paint = (size: number, draw: (x: CanvasRenderingContext2D) => void) => {
    const p = document.createElement("canvas");
    p.width = p.height = size;
    draw(p.getContext("2d")!);
    return p;
  };
  const balloons = new Map<string, HTMLCanvasElement>();
  const balloonOf = (color: string) => {
    let p = balloons.get(color);
    if (!p)
      balloons.set(color, (p = paint(160, (x) => {
        const g = x.createRadialGradient(58, 48, 6, 74, 72, 74);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.16, mix(color, "#ffffff", 0.62));
        g.addColorStop(0.55, color);
        g.addColorStop(1, mix(color, "#1a1030", 0.62));
        x.fillStyle = g;
        x.beginPath();
        x.ellipse(80, 70, 54, 64, 0, 0, 7);
        x.fill();
        x.beginPath();
        x.moveTo(80, 128);
        x.lineTo(70, 144);
        x.lineTo(90, 144);
        x.fill();
        x.fillStyle = "rgba(255,255,255,.75)";
        x.beginPath();
        x.ellipse(60, 42, 9, 17, 0.5, 0, 7);
        x.fill();
      })));
    return p;
  };
  /** something soft that has hit the glass: thrown out in arms, drops off the ends of them, and what runs down. `bits`: sprinkles in it; none: powder round it */
  const splatOf = (main: string, other: string, bits: readonly string[]) =>
    paint(340, (x) => {
      const lit = (col: string) => {
        const g = x.createLinearGradient(80, 40, 240, 270);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.34, col);
        g.addColorStop(1, mix(col, "#5a3a66", 0.74));
        return g;
      };
      const arms = (cx: number, cy: number, r: number, n: number, reach: number) => {
        const at = Array.from({ length: n * 2 }, (_, i) => {
          const a = (i / (n * 2)) * Math.PI * 2 + rnd(0.12, -0.12);
          const q = r * (i % 2 ? 1 + rnd(reach, reach * 0.25) : rnd(0.86, 0.72));
          return [cx + Math.cos(a) * q, cy + Math.sin(a) * q * 0.9] as const;
        });
        const mid = (i: number) => {
          const [p, q] = [at[i % at.length], at[(i + 1) % at.length]];
          return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] as const;
        };
        x.beginPath();
        x.moveTo(...mid(0));
        for (let i = 1; i <= at.length; i++) x.quadraticCurveTo(...at[i % at.length], ...mid(i));
        x.fill();
      };
      if (!bits.length)
        for (let i = 0; i < 90; i++) {
          const a = rnd(Math.PI * 2);
          const d = 60 + Math.random() ** 1.6 * 96;
          x.fillStyle = `rgba(255,255,255,${rnd(0.85, 0.25)})`;
          x.beginPath();
          x.arc(165 + Math.cos(a) * d, 145 + Math.sin(a) * d, rnd(7, 1.5), 0, 7);
          x.fill();
        }
      x.shadowColor = "rgba(40,16,54,.42)";
      x.shadowBlur = 12;
      x.shadowOffsetY = 6;
      x.fillStyle = lit(main);
      for (let i = 0; bits.length && i < 5; i++) {
        const dx = 104 + i * 28 + rnd(10);
        const len = rnd(118, 40);
        bar(x, dx - 9, 150, 18, len, 9);
        x.fill();
        x.beginPath();
        x.arc(dx, 146 + len, 12, 0, 7);
        x.fill();
      }
      arms(165, 138, bits.length ? 76 : 62, 11, 0.62);
      for (let i = 0; i < 11; i++) {
        const a = rnd(Math.PI * 2);
        x.beginPath();
        x.arc(165 + Math.cos(a) * rnd(146, 112), 138 + Math.sin(a) * rnd(126, 98), rnd(9, 3), 0, 7);
        x.fill();
      }
      x.shadowColor = "transparent";
      x.fillStyle = lit(other);
      arms(156, 128, bits.length ? 42 : 34, 8, 0.4);
      for (let i = 0; bits.length && i < 26; i++) {
        x.save();
        const a = rnd(Math.PI * 2);
        const d = rnd(74);
        x.translate(165 + Math.cos(a) * d, 138 + Math.sin(a) * d * 0.9);
        x.rotate(rnd(3));
        x.fillStyle = pick(bits);
        bar(x, -8, -3, 16, 6, 3);
        x.fill();
        x.restore();
      }
      if (bits.length) {
        // the cherry
        const g = x.createRadialGradient(158, 106, 2, 164, 114, 19);
        g.addColorStop(0, "#ffd0d8");
        g.addColorStop(0.3, "#ff3b56");
        g.addColorStop(1, "#a3112c");
        x.fillStyle = g;
        x.beginPath();
        x.arc(164, 114, 18, 0, 7);
        x.fill();
        x.strokeStyle = "#5a8f2f";
        x.lineWidth = 4;
        x.lineCap = "round";
        x.beginPath();
        x.moveTo(168, 98);
        x.quadraticCurveTo(174, 78, 194, 72);
        x.stroke();
      }
    });

  /* ---------- what there is in the air ---------- */
  let rich = light ? 0.55 : 1;
  let slow = 0;
  let bits: Bit[] = [];
  let flies: Fly[] = [];
  let ribbons: Ribbon[] = [];
  let splats: Splat[] = [];
  let ups: Balloon[] = [];
  let jets: Jet[] = [];
  const add = (b: Partial<Bit> & { kind: Kind; x: number; y: number }) => {
    if (bits.length >= MOST) return;
    bits.push({ vx: 0, vy: 0, r: rnd(6), vr: rnd(8, -4), s: 6 * k, c: "#fff", at: now, life: 2.4, g: 420 * k, drag: 1.1, sway: 0, seed: Math.random(), ...b });
  };
  const papers = (x: number, y: number, n: number, power = 320, colors: readonly string[] = PAPER) => {
    for (let i = some(n); i > 0; i--) {
      const a = rnd(Math.PI * 2);
      const v = rnd(power, power * 0.25) * k;
      add({ kind: "paper", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - power * 0.35 * k, vr: rnd(14, -7), s: rnd(9, 5) * k, c: pick(colors), life: rnd(3.4, 2), g: 210 * k, drag: 1.7, sway: 40 * k });
    }
  };
  let now = performance.now() / 1000;

  const land = (f: Fly) => {
    const { x1: x, y1: y } = f;
    onHear?.(f.what, "land");
    switch (f.what) {
      case "beer":
        for (let i = some(30); i > 0; i--) {
          const a = rnd(Math.PI * 2);
          const v = rnd(300, 70) * k;
          add({ kind: i % 3 ? "drop" : "foam", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90 * k, s: rnd(8, 3) * k, c: pick(["#ffb52e", "#ffa114", "#ffcf6b"]), life: rnd(1.5, 0.8), g: 640 * k, drag: 0.7 });
        }
        add({ kind: "pic", pic: pics.get("beer"), x, y, vx: rnd(60, -30) * k, vy: -140 * k, vr: rnd(5, -2.5), r: 0, s: 78 * k, life: 1.5, g: 520 * k, drag: 0.4 });
        break;
      case "cake":
        splats.push({ pic: splatOf("#fff1df", "#ff9cc5", ["#ff5fa2", "#31b9ff", "#ffb82e", "#4be38f", "#b072ff"]), x, y, s: rnd(196, 150) * k, r: rnd(0.8, -0.4), at: now, life: 3.6, slide: rnd(46, 24) * k });
        add({ kind: "drop", x, y, vx: 60 * k, vy: -220 * k, s: 11 * k, c: "#ff3b56", life: 1.8, g: 560 * k });
        break;
      case "snow":
        splats.push({ pic: splatOf("#eef4ff", "#ffffff", []), x, y, s: rnd(140, 100) * k, r: rnd(6), at: now, life: 2.2, slide: 16 * k });
        for (let i = some(18); i > 0; i--) add({ kind: "flake", x, y, vx: rnd(360, -180) * k, vy: rnd(200, -260) * k, s: rnd(6, 2.5) * k, life: rnd(1.4, 0.7), g: 300 * k, drag: 2 });
        break;
      case "rose":
        for (let i = some(20); i > 0; i--) {
          const a = rnd(Math.PI * 2);
          add({ kind: "petal", x, y, vx: Math.cos(a) * rnd(190, 40) * k, vy: Math.sin(a) * rnd(190, 40) * k - 40 * k, vr: rnd(5, -2.5), s: rnd(12, 7) * k, c: pick(["#ff3d6e", "#ff6f96", "#e5203f", "#ff94b4"]), life: rnd(4.2, 2.6), g: 62 * k, drag: 1.5, sway: 70 * k });
        }
        add({ kind: "pic", pic: pics.get("rose"), x, y, vy: -60 * k, r: 0, vr: 0.7, s: 70 * k, life: 1.6, g: 160 * k });
        break;
      case "coin":
        for (let i = some(17); i > 0; i--) add({ kind: "coin", x, y, vx: rnd(300, -150) * k, vy: rnd(-420, -150) * k, vr: rnd(12, 5), s: rnd(15, 10) * k, c: pick(GOLD), life: rnd(2.8, 2), g: 760 * k, drag: 0.25, floor: true });
        break;
      case "gift":
        papers(x, y, 26, 330);
        for (const name of ["heart", "star", "coin"]) add({ kind: "pic", pic: pics.get(name), x, y, vx: rnd(260, -130) * k, vy: rnd(-360, -230) * k, r: rnd(1, -0.5), vr: rnd(6, -3), s: 44 * k, life: 2, g: 560 * k, drag: 0.4 });
        break;
    }
  };

  /** the ones that happen in the hand that has them: nothing flies */
  const go = (f: Fly) => {
    const dx = f.x1 - f.x0;
    const dy = f.y1 - f.y0;
    const far = Math.hypot(dx, dy) || 1;
    if (f.what === "streamer") {
      // (thrown hard enough to get there with the air holding them back)
      const v = Math.min(980 * k, 190 * k + far * 2.2);
      const a = Math.atan2(dy, dx);
      for (let i = some(10); i > 0; i--) {
        const b = a + rnd(0.7, -0.35);
        const s = v * rnd(1.12, 0.5);
        ribbons.push({ x: f.x0, y: f.y0, vx: Math.cos(b) * s, vy: Math.sin(b) * s, tail: [f.x0, f.y0], c: i % 4 ? pick(PAPER) : f.color, at: now, life: rnd(4.4, 3), w: rnd(6.5, 4.5) * k, seed: Math.random() * 9 });
      }
      if (ribbons.length > 90) ribbons.splice(0, ribbons.length - 90);
      for (let i = some(20); i > 0; i--) {
        const b = a + rnd(0.9, -0.45);
        const s = v * rnd(0.95, 0.3);
        add({ kind: "paper", x: f.x0, y: f.y0, vx: Math.cos(b) * s, vy: Math.sin(b) * s, vr: rnd(16, -8), s: rnd(8, 5) * k, c: pick(PAPER), life: rnd(3.2, 1.8), g: 230 * k, drag: 1.6, sway: 40 * k });
      }
      return true;
    }
    if (f.what === "champagne") {
      const v = Math.min(900 * k, 260 * k + far * 1.6);
      jets.push({ x: f.x0, y: f.y0, vx: (dx / far) * v, vy: (dy / far) * v, at: now, time: 0.95 });
      add({ kind: "cork", x: f.x0, y: f.y0, vx: (dx / far) * v * 1.25, vy: (dy / far) * v * 1.25, vr: 18, s: 10 * k, c: "#c89a62", life: 1.9, g: 560 * k, drag: 0.35 });
      return true;
    }
    if (f.what === "balloon") {
      ups.push({ pic: balloonOf(f.color), x: f.x0 + dx * 0.55, y: Math.max(f.y0, h * 0.62), to: f.x1, at: now, s: rnd(92, 70) * k, seed: rnd(6), lean: rnd(0.3, -0.15) });
      if (ups.length > 26) ups.shift();
      return true;
    }
    return false;
  };

  /* ---------- what is always in the air here ---------- */
  let due = 0;
  const breathe = () => {
    if (!air || now < due) return;
    const every = { snow: 0.05, bubbles: 0.13, paper: 0.16, gold: 0.09, petals: 0.2, hearts: 0.3 }[air];
    due = now + every / rich;
    const x = rnd(w * 1.1, -w * 0.05);
    if (air === "snow") add({ kind: "flake", x, y: -10, vx: rnd(20, -20) * k, vy: rnd(78, 34) * k, s: rnd(5, 1.6) * k, life: 14, g: 0, drag: 0, sway: 26 * k });
    if (air === "bubbles") add({ kind: "bubble", x, y: h + 10, vy: rnd(-46, -110) * k, s: rnd(9, 3) * k, c: "#ffcf6b", life: 9, g: 0, drag: 0, sway: 18 * k });
    if (air === "paper") add({ kind: "paper", x, y: -12, vy: rnd(96, 54) * k, vr: rnd(7, -3.5), s: rnd(8, 5) * k, c: pick(PAPER), life: 13, g: 0, drag: 0, sway: 34 * k });
    if (air === "gold") add({ kind: "paper", x, y: -12, vy: rnd(130, 70) * k, vr: rnd(10, -5), s: rnd(8, 4) * k, c: pick([...GOLD, "#ff5a6e"]), life: 11, g: 0, drag: 0, sway: 30 * k });
    if (air === "petals") add({ kind: "petal", x, y: -12, vy: rnd(70, 40) * k, vr: rnd(3, -1.5), s: rnd(11, 7) * k, c: pick(["#ff6f96", "#ff94b4", "#ffd1de"]), life: 15, g: 0, drag: 0, sway: 52 * k });
    if (air === "hearts") add({ kind: "heart", x, y: h + 14, vy: rnd(-40, -84) * k, r: rnd(0.4, -0.2), vr: 0, s: rnd(13, 7) * k, c: pick(["#ff5f8f", "#ff9cc5", "#ffb27a"]), life: 13, g: 0, drag: 0, sway: 30 * k });
  };

  /* ---------- a frame ---------- */
  const shape: Record<Exclude<Kind, "pic">, (b: Bit, t: number) => void> = {
    paper: (b, t) => {
      c.scale(1, Math.cos(t * 5 + b.seed * 20) * 0.9 || 0.1);
      c.fillRect(-b.s * 0.5, -b.s * 0.8, b.s, b.s * 1.6);
    },
    petal: (b, t) => {
      c.scale(1, 0.45 + 0.5 * Math.abs(Math.cos(t * 1.7 + b.seed * 12)));
      c.beginPath();
      c.moveTo(0, -b.s);
      c.bezierCurveTo(b.s, -b.s * 0.7, b.s * 0.8, b.s * 0.7, 0, b.s);
      c.bezierCurveTo(-b.s * 0.8, b.s * 0.7, -b.s, -b.s * 0.7, 0, -b.s);
      c.fill();
    },
    drop: (b) => {
      c.beginPath();
      c.arc(0, 0, b.s, 0, 7);
      c.fill();
      c.fillStyle = "rgba(255,255,255,.6)";
      c.beginPath();
      c.arc(-b.s * 0.3, -b.s * 0.35, b.s * 0.3, 0, 7);
      c.fill();
    },
    foam: (b) => {
      c.fillStyle = "#fffaf0";
      c.beginPath();
      c.arc(0, 0, b.s, 0, 7);
      c.fill();
    },
    flake: (b) => {
      c.fillStyle = "#ffffff";
      c.beginPath();
      c.arc(0, 0, b.s * 0.7, 0, 7);
      c.fill();
    },
    bubble: (b) => {
      c.strokeStyle = b.c;
      c.lineWidth = Math.max(1, b.s * 0.22);
      c.beginPath();
      c.arc(0, 0, b.s, 0, 7);
      c.stroke();
      c.fillStyle = "rgba(255,255,255,.5)";
      c.beginPath();
      c.arc(-b.s * 0.32, -b.s * 0.34, b.s * 0.24, 0, 7);
      c.fill();
    },
    heart: (b) => {
      const s = b.s;
      c.beginPath();
      c.moveTo(0, s * 0.9);
      c.bezierCurveTo(-s * 1.5, -s * 0.2, -s * 0.8, -s * 1.2, 0, -s * 0.45);
      c.bezierCurveTo(s * 0.8, -s * 1.2, s * 1.5, -s * 0.2, 0, s * 0.9);
      c.fill();
    },
    coin: (b, t) => {
      const wide = Math.cos(t * 9 + b.seed * 9);
      c.scale(Math.max(0.12, Math.abs(wide)), 1);
      c.beginPath();
      c.arc(0, 0, b.s, 0, 7);
      c.fill();
      c.strokeStyle = "#b87a14";
      c.lineWidth = b.s * 0.16;
      c.stroke();
      c.fillStyle = "rgba(255,255,255,.7)";
      c.fillRect(-b.s * 0.12, -b.s * 0.5, b.s * 0.24, b.s);
    },
    cork: (b) => {
      bar(c, -b.s * 0.55, -b.s * 0.8, b.s * 1.1, b.s * 1.6, b.s * 0.3);
      c.fill();
    },
    gleam: (b) => {
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const q = i % 2 ? b.s * 0.16 : b.s;
        c.lineTo(Math.cos(a) * q, Math.sin(a) * q);
      }
      c.fill();
    },
  };
  let raf = 0;
  let last = 0;
  const frame = (ms: number) => {
    raf = requestAnimationFrame(frame);
    now = ms / 1000;
    const dt = Math.min(0.05, last ? now - last : 0.016);
    last = now;
    slow = dt > 0.026 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 18 && rich > 0.35) {
      rich = Math.max(0.35, rich - 0.2);
      slow = 0;
    }
    c.globalAlpha = 1;
    c.clearRect(0, 0, w, h);
    breathe();

    // balloons, behind the rest: up to where they were sent, and on after a while
    ups = ups.filter((b) => {
      const age = now - b.at;
      const up = Math.min(1, age / 1.5);
      const x = b.x + (b.to - b.x) * (1 - (1 - up) ** 2) + Math.sin(now * 1.3 + b.seed) * 9 * k;
      const y = b.y - (h * 0.42 * (1 - (1 - up) ** 2) + Math.max(0, age - 1.2) * 46 * k + age * 9 * k);
      if (y < -b.s * 1.6) return false;
      c.save();
      c.translate(x, y);
      c.rotate(b.lean + Math.sin(now * 1.1 + b.seed) * 0.08);
      c.strokeStyle = "rgba(255,255,255,.7)";
      c.lineWidth = 1.4 * k;
      c.beginPath();
      c.moveTo(0, b.s * 0.42);
      c.quadraticCurveTo(12 * k * Math.sin(now * 2 + b.seed), b.s * 0.9, 0, b.s * 1.35);
      c.stroke();
      const s = b.s * Math.min(1, 0.4 + age * 2.4);
      c.drawImage(b.pic, -s / 2, -s / 2, s, s);
      c.restore();
      return true;
    });

    // paper ribbons: the head flies, the rest follows where it has been, in curls
    c.lineCap = c.lineJoin = "round";
    ribbons = ribbons.filter((r) => {
      const age = now - r.at;
      if (age > r.life || r.tail[1] > h + 60) return false;
      const drag = Math.exp(-1.9 * dt);
      r.vx *= drag;
      r.vy = r.vy * drag + 230 * k * dt;
      r.x += (r.vx + Math.sin(now * 3 + r.seed) * 46 * k) * dt;
      r.y += r.vy * dt;
      r.tail.unshift(r.x, r.y);
      const long = light ? 40 : 60;
      if (r.tail.length > long) r.tail.length = long;
      const line = () => {
        c.beginPath();
        for (let i = 0; i < r.tail.length; i += 2) {
          const curl = Math.sin(i * 0.42 + now * 6 + r.seed) * Math.min(1, i / 14) * 7 * k;
          i ? c.lineTo(r.tail[i] + curl, r.tail[i + 1] + curl * 0.4) : c.moveTo(r.tail[i], r.tail[i + 1]);
        }
        c.stroke();
      };
      c.globalAlpha = Math.min(1, (r.life - age) * 1.8);
      c.strokeStyle = r.c;
      c.lineWidth = r.w;
      line();
      if (!light) {
        c.strokeStyle = "rgba(255,255,255,.42)";
        c.lineWidth = r.w * 0.5;
        c.setLineDash([r.w * 1.6, r.w * 2.4]);
        line();
        c.setLineDash([]);
      }
      return true;
    });

    // foam, for as long as a bottle has some
    jets = jets.filter((j) => {
      const age = now - j.at;
      if (age > j.time) return false;
      const push = 1 - (age / j.time) ** 2;
      for (let i = some(6); i > 0; i--) {
        const s = rnd(1.08, 0.72) * push;
        add({ kind: i % 3 ? "foam" : "drop", x: j.x, y: j.y, vx: j.vx * s + rnd(150, -75) * k, vy: j.vy * s + rnd(150, -75) * k, s: rnd(7.5, 2.4) * k, c: "#ffe7a8", life: rnd(1.7, 0.9), g: 620 * k, drag: 0.9 });
      }
      const p = pics.get("champagne");
      if (p) {
        c.save();
        c.globalAlpha = 1;
        c.translate(j.x, j.y);
        c.rotate(Math.atan2(j.vx, -j.vy));
        const s = 96 * k;
        c.drawImage(p, -s / 2, -s * 0.1, s, s);
        c.restore();
      }
      return true;
    });

    bits = bits.filter((b) => {
      const age = now - b.at;
      if (age > b.life || b.y > h + 40 || (b.vy < 0 && b.y < -40 && !b.g)) return false;
      const drag = Math.exp(-b.drag * dt);
      b.vx *= drag;
      b.vy = b.vy * drag + b.g * dt;
      b.x += (b.vx + (b.sway && Math.sin(now * 1.6 + b.seed * 20) * b.sway)) * dt;
      b.y += b.vy * dt;
      b.r += b.vr * dt;
      if (b.floor && b.y > h * 0.965 && b.vy > 0) {
        b.vy *= -0.42;
        b.y = h * 0.965;
      }
      c.globalAlpha = Math.max(0, Math.min(1, (b.life - age) / 0.45, b.g ? 1 : age / 0.4));
      c.save();
      c.translate(b.x, b.y);
      if (b.kind === "pic") {
        c.rotate(b.r);
        if (b.pic) c.drawImage(b.pic, -b.s / 2, -b.s / 2, b.s, b.s);
      } else {
        if (b.kind !== "coin") c.rotate(b.r);
        c.fillStyle = b.c;
        shape[b.kind](b, now);
      }
      c.restore();
      return true;
    });

    flies = flies.filter((f) => {
      const p = (now - f.at) / f.time;
      if (p < 0) return true;
      if (p >= 1) {
        if (!f.past) land(f);
        return false;
      }
      const x = f.x0 + (f.x1 - f.x0) * p;
      const y = f.y0 + (f.y1 - f.y0) * p - Math.sin(p * Math.PI) * 70 * k;
      const s = (62 + (f.grow - 62) * p * p) * k;
      c.globalAlpha = 1;
      c.save();
      c.translate(x, y);
      c.rotate(f.spin * p + (f.what === "beer" ? -0.2 : 0));
      const pic = f.what === "balloon" ? balloonOf(f.color) : pics.get(f.what);
      if (f.what === "snow") {
        const g = c.createRadialGradient(-s * 0.1, -s * 0.12, s * 0.03, 0, 0, s * 0.36);
        g.addColorStop(0, "#fff");
        g.addColorStop(1, "#c9dcff");
        c.fillStyle = g;
        c.beginPath();
        c.arc(0, 0, s * 0.34, 0, 7);
        c.fill();
      } else if (pic) c.drawImage(pic, -s / 2, -s / 2, s, s);
      c.restore();
      return true;
    });

    // on the glass itself, over everything
    splats = splats.filter((s) => {
      const age = now - s.at;
      if (age > s.life) return false;
      const size = s.s * (age < 0.1 ? 0.55 + age * 5.4 : 1.09 - Math.min(0.09, (age - 0.1) * 0.6));
      c.globalAlpha = Math.min(1, (s.life - age) / 0.7);
      c.save();
      c.translate(s.x, s.y + s.slide * Math.max(0, age - 0.5));
      c.rotate(s.r * 0.25);
      c.drawImage(s.pic, -size / 2, -size / 2, size, size);
      c.restore();
      return true;
    });
    if (splats.length > 14) splats.splice(0, splats.length - 14);
  };
  raf = requestAnimationFrame(frame);

  return {
    toss({ what, from, to, color, past = false }) {
      now = performance.now() / 1000;
      const lens = what === "cake" || what === "snow";
      const f: Fly = { what, x0: from[0], y0: from[1], x1: to[0], y1: to[1], at: now, time: past ? 0.42 : lens ? 0.62 : 0.56, spin: rnd(9, -4.5), grow: past ? 40 : lens ? 128 : 84, color, past, seed: Math.random() };
      onHear?.(what, "go");
      // (off a phone to the TV: everything goes the same way, as itself)
      if (past || !go(f)) flies.push(f);
      if (flies.length > 40) flies.shift();
    },
    resize,
    full: () => bits.length + ribbons.length * 3 + splats.length * 14 + ups.length * 8,
    stop() {
      cancelAnimationFrame(raf);
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}
