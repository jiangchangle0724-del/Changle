import { BULBS, OUTER, type Extra, type Show } from "../engine";
import { NIGHT } from "../face";
import { fitName } from "../../posterKit";
import { BOX, DOING, FEET, type Figure } from "./cast";
import { sizeOf, STAND, thick, type Director } from "./director";

/**
 * 命运转盘 · the end of the night on a phone that draws the wheel flat (flat.ts): the same show from the same
 * director (deep.ts is the one in 3D). flat.ts draws the wheel, squashed as it lies down; this stands everybody
 * on it. Lengths are in disc radii, as there.
 */

const DEG = Math.PI / 180;
const DISPLAY = `"Unbounded Variable", "Unbounded", "PingFang SC", "Noto Sans SC", "Noto Sans CJK SC", sans-serif`;
const shade = (hex: string, to: string, k: number) => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [a, b] = [p(hex), p(to)];
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(",")})`;
};

export function stage(kit: { g: CanvasRenderingContext2D; ratio: () => number; size: () => { W: number; H: number; px: number; py: number; pr: number }; host: () => HTMLImageElement | null }, by: Show): Extra {
  const show = by as Director;
  const { g } = kit;
  const { cast, plan } = show;
  const guests = cast.guests;
  const n = guests.length;
  const size = sizeOf(n);
  const high = thick(plan.most);
  const wide = size * 0.4;
  /** the same figures, only their shape and all night: laid over them when the light is on somebody else */
  const nights = new Map<Figure, HTMLCanvasElement>();
  const nightOf = (f: Figure) => {
    let c = nights.get(f);
    if (!c) {
      c = document.createElement("canvas");
      c.width = f.sheet.width;
      c.height = f.sheet.height;
      const pen = c.getContext("2d")!;
      pen.drawImage(f.sheet, 0, 0);
      pen.globalCompositeOperation = "source-in";
      pen.fillStyle = NIGHT;
      pen.fillRect(0, 0, c.width, c.height);
      nights.set(f, c);
    }
    return c;
  };
  type Bit = { x: number; y: number; vx: number; vy: number; r: number; w: number; s: number; life: number; c: string };
  const bits: Bit[] = [];
  let was = show.moment.t;

  const view = () => {
    const { px, py, pr } = kit.size();
    const e = show.moment.eye;
    const up = e.high * e.k * DEG;
    const zoom = 1 + (e.size - 1) * e.k;
    const u = (pr / OUTER) * zoom;
    const [sin, cos] = [Math.sin(up), Math.cos(up)];
    // the middle of the stage, so that what the eye looks at is where it should be
    const down = e.down * e.k * pr + u * (e.y * cos - e.z * sin) * e.k;
    return { px, u, sin, cos, zoom, down, x0: px, y0: py + down };
  };

  return {
    lay: () => {
      const v = view();
      const m = show.moment;
      return { tall: Math.max(0.02, Math.cos((90 * m.tip - m.rock) * DEG - Math.asin(v.sin))), size: v.zoom, down: v.down, flap: Math.max(0.001, m.flap), host: m.tip > 0.02 };
    },
    draw(look, dt) {
      const m = show.moment;
      const t = m.t;
      const v = view();
      const { W, H } = kit.size();
      const r = kit.ratio();
      const { u, sin, cos } = v;
      /** a place over the stage: across, up, toward the eye */
      const at = (x: number, y: number, z: number) => [v.x0 + u * x, v.y0 - u * (y * cos - z * sin)] as const;
      g.setTransform(r, 0, 0, r, 0, 0);
      g.globalAlpha = 1;

      if (m.wave >= 0) {
        g.globalAlpha = 0.7 * (1 - m.wave) ** 1.5;
        g.strokeStyle = "#ffd9a0";
        g.lineWidth = u * 0.05;
        const w = u * (1.2 + 3 * m.wave);
        g.beginPath();
        g.ellipse(v.x0, v.y0, w, w * Math.max(0.05, sin), 0, 0, 7);
        g.stroke();
        g.globalAlpha = 1;
      }

      /* light up from the rim: the far side behind everybody, the near side over them */
      const beams = (near: boolean) => {
        if (m.beam < 0.02) return;
        g.save();
        g.globalCompositeOperation = "lighter";
        const tall = u * cos * (0.5 + 0.7 * Math.min(1.2, m.beam));
        for (let i = 0; i < BULBS; i++) {
          const a = (i / BULBS) * 2 * Math.PI;
          if (Math.sin(a) > 0 !== near) continue;
          const [x, y] = at(1.1 * Math.cos(a), 0, 1.1 * Math.sin(a));
          const up = g.createLinearGradient(0, y, 0, y - tall);
          const c = m.spot ? guests[m.spot.i].color : i % 2 ? "#ffd9b0" : "#ff9ccb";
          up.addColorStop(0, c);
          up.addColorStop(1, `${c}00`);
          g.globalAlpha = Math.min(1, m.beam) * (near ? 0.2 : 0.42);
          g.fillStyle = up;
          g.fillRect(x - u * 0.03, y - tall, u * 0.06, tall);
        }
        g.restore();
      };
      beams(false);

      /* everybody and 骰子团子, the ones at the back first */
      const list: { z: number; draw: () => void }[] = [];
      const host = kit.host();
      if (host && m.tip > 0.02) {
        list.push({
          z: 0,
          draw: () => {
            // (from the hub, where flat.ts has it, onto its feet in the middle of the stage)
            const [x, y] = at(0, 0.13, 0);
            const s = u * (0.976 + (0.526 - 0.976) * m.tip);
            g.save();
            g.translate(x, v.y0 + 0.158 * u + (y - v.y0 - 0.158 * u) * m.tip);
            g.rotate(-look.lean);
            g.scale(1 + look.squash * 0.5, 1 - look.squash);
            g.drawImage(host, -s / 2, -s * 0.706, s, s);
            g.restore();
          },
        });
      }
      guests.forEach((who, i) => {
        const born = m.born[i];
        if (born <= 0.01) return;
        const a = (m.turned + plan.mid[i]) * DEG;
        const x = STAND * Math.sin(a);
        const z = -STAND * Math.cos(a);
        const up = m.level[i] * high;
        const k = 1 + 0.17 * (z / STAND);
        const lit = m.spot?.i === i ? m.spot.k : 0;
        list.push({
          z,
          draw: () => {
            const w = u * wide * k;
            const flat = w * Math.max(0.08, sin);
            const step = u * high * cos;
            // the ring they stand in, and their counters
            const [bx, by] = at(x, 0.02, z);
            g.strokeStyle = "#ffcf6b";
            g.lineWidth = Math.max(1, u * 0.018);
            g.beginPath();
            g.ellipse(bx, by, w * 1.2, flat * 1.2, 0, 0, 7);
            g.stroke();
            for (let j = 0; j < plan.stack[i]; j++) {
              const h = up - (plan.stack[i] - j) * high;
              if (h <= -high * 0.98) continue;
              const [cx, foot] = at(x, Math.max(0, h) + 0.02, z);
              const thickness = step * Math.min(1, 1 + h / high) * 0.94;
              const c = j % 2 ? shade(who.color, "#ffffff", 0.28) : who.color;
              const side = g.createLinearGradient(cx - w, 0, cx + w, 0);
              side.addColorStop(0, shade(who.color, NIGHT, 0.45));
              side.addColorStop(0.32, c);
              side.addColorStop(0.5, shade(who.color, "#ffffff", 0.45));
              side.addColorStop(1, shade(who.color, NIGHT, 0.5));
              g.fillStyle = side;
              g.beginPath();
              g.ellipse(cx, foot, w, flat, 0, 0, Math.PI);
              g.lineTo(cx - w, foot - thickness);
              g.ellipse(cx, foot - thickness, w, flat, 0, Math.PI, 2 * Math.PI);
              g.closePath();
              g.fill();
              g.strokeStyle = "#ffcf6b";
              g.lineWidth = Math.max(0.8, thickness * 0.16);
              g.beginPath();
              g.ellipse(cx, foot - thickness * 0.5, w, flat, 0, 0, Math.PI);
              g.stroke();
              g.fillStyle = shade(who.color, "#ffffff", 0.22);
              g.beginPath();
              g.ellipse(cx, foot - thickness, w, flat, 0, 0, 7);
              g.fill();
            }
            // (a lamp on somebody else leaves them in the dark, as the lights of the 3D do)
            const dark = m.spot && !lit ? 0.42 * m.spot.k : 0;
            if (dark && plan.stack[i]) {
              const [cx, low] = at(x, 0.02, z);
              const head = at(x, up + 0.02, z)[1];
              g.globalAlpha = dark;
              g.fillStyle = NIGHT;
              g.beginPath();
              g.ellipse(cx, low, w, flat, 0, 0, Math.PI);
              g.lineTo(cx - w, head);
              g.ellipse(cx, head, w, flat, 0, Math.PI, 2 * Math.PI);
              g.closePath();
              g.fill();
              g.globalAlpha = 1;
            }
            const jump = born < 1.4 ? Math.max(0, Math.sin(Math.min(1, (t - plan.pop[i]) / 0.42) * Math.PI)) * 0.26 : 0;
            const hop = lit * Math.abs(Math.sin(t * 5.2)) * 0.05;
            const [fx, fy] = at(x, up + 0.02 + jump + hop, z);
            const f = cast.figures?.[i];
            const s = ((u * size * k) / BOX) * Math.min(1.1, born);
            if (f) {
              const tread = m.level[i] % 1;
              const squash = tread > 0.02 && tread < 0.98 ? 0.07 * Math.sin(tread * Math.PI) : 0.012 * Math.sin(t * 2.6 + i * 1.7);
              g.save();
              g.translate(fx, fy);
              g.scale(1 + squash, 1 - squash);
              g.drawImage(f.sheet, DOING.indexOf(m.doing[i]) * f.cell, 0, f.cell, f.cell, -s / 2, -s * FEET, s, s);
              if (dark) {
                g.globalAlpha = dark;
                g.drawImage(nightOf(f), DOING.indexOf(m.doing[i]) * f.cell, 0, f.cell, f.cell, -s / 2, -s * FEET, s, s);
              }
              g.restore();
              if (f.crown && m.crown[i] > 0) g.drawImage(f.crown, fx - s / 2, fy - s * FEET - u * (1 - m.crown[i] ** 2) * 0.9, s, s);
            }
            // how often, over their head, and their name at their feet
            g.textAlign = "center";
            g.textBaseline = "middle";
            g.lineJoin = "round";
            if (m.shown[i] > 0.01 && plan.max) {
              // (a badge in their colour, so that two next to each other are not one number)
              const digits = `${m.count[i]}`;
              const h = u * (n > 9 ? 0.15 : 0.175) * k;
              const w3 = h * [0, 1, 1.24, 1.45][Math.min(3, digits.length)];
              const y = fy - u * size * k * 0.93 - h * 0.5 - (f?.crown ? u * 0.08 * m.crown[i] : 0);
              g.globalAlpha = m.shown[i] * (0.65 + 0.35 * ((z / STAND + 1) / 2));
              g.fillStyle = who.color;
              g.strokeStyle = NIGHT;
              g.lineWidth = h * 0.085;
              g.beginPath();
              if (typeof g.roundRect === "function") g.roundRect(fx - w3 / 2, y - h / 2, w3, h, h / 2);
              else g.ellipse(fx, y, w3 / 2, h / 2, 0, 0, 7);
              g.fill();
              g.stroke();
              g.font = `900 ${h * (digits.length > 2 ? 0.48 : digits.length > 1 ? 0.56 : 0.64)}px ${DISPLAY}`;
              g.fillStyle = NIGHT;
              g.fillText(digits, fx, y + h * 0.02);
            }
            const near = Math.max(0, Math.min(1, (z / STAND - (n > 7 ? 0.35 : -0.35)) * 3.2)) * m.says * (m.spot && !lit ? 1 - m.spot.k : 1);
            if (near > 0.01) {
              const em = u * Math.min(0.066, size * 0.15) * k;
              const [px, py] = at(x, 0, z + wide * 1.1);
              g.globalAlpha = near;
              g.font = `800 ${em}px ${DISPLAY}`;
              const name = fitName(who.name, em * 5.6, (q) => g.measureText(q).width);
              const w2 = g.measureText(name).width + em * 1.2;
              g.fillStyle = who.color;
              g.strokeStyle = NIGHT;
              g.lineWidth = em * 0.14;
              g.beginPath();
              if (typeof g.roundRect === "function") g.roundRect(px - w2 / 2, py - em * 0.8, w2, em * 1.6, em * 0.8);
              else g.rect(px - w2 / 2, py - em * 0.8, w2, em * 1.6);
              g.fill();
              g.stroke();
              g.fillStyle = NIGHT;
              g.fillText(name, px, py + em * 0.04);
            }
            g.globalAlpha = 1;
          },
        });
      });
      list.sort((a, b) => a.z - b.z).forEach((x) => x.draw());

      /* a lamp on somebody */
      if (m.spot) {
        const i = m.spot.i;
        const a = (m.turned + plan.mid[i]) * DEG;
        const [x, y] = at(STAND * Math.sin(a), m.level[i] * high, -STAND * Math.cos(a));
        const w = u * size * 0.8;
        g.save();
        g.globalCompositeOperation = "lighter";
        const down = g.createLinearGradient(0, y - u * 2.4, 0, y);
        down.addColorStop(0, "#fff3dc");
        down.addColorStop(1, "#fff3dc00");
        g.fillStyle = down;
        // (light has no edge: one cone inside another)
        for (let q = 0; q < 6; q++) {
          const k = 1 - q * 0.12;
          g.globalAlpha = 0.075 * m.spot.k;
          g.beginPath();
          g.moveTo(x - w * 0.12 * k, y - u * 2.4);
          g.lineTo(x + w * 0.12 * k, y - u * 2.4);
          g.lineTo(x + w * k, y + u * 0.05);
          g.lineTo(x - w * k, y + u * 0.05);
          g.fill();
        }
        g.restore();
      }
      beams(true);

      /* paper in the air */
      const passed = (x: number) => was < x && t >= x && t - x < 0.6;
      const tints = [...guests.map((q) => q.color), "#fff4cf", "#ffd070"];
      const one = (x: number, y: number, vx: number, vy: number) => bits.length < 110 && bits.push({ x, y, vx, vy, r: Math.random() * 6, w: (Math.random() - 0.5) * 12, s: 5 + Math.random() * 6, life: 4.5, c: tints[Math.floor(Math.random() * tints.length)] });
      if (!show.still) {
        if (passed(plan.boom))
          for (let q = 0; q < 46; q++) {
            const a = Math.random() * 7;
            one(v.x0 + u * 1.1 * Math.cos(a), v.y0 + u * 1.1 * Math.sin(a) * sin, Math.cos(a) * 70, -260 - Math.random() * 240);
          }
        if (plan.stops.some((s) => s.key === "chosen" && passed(s.at))) for (let q = 0; q < 110; q++) one(Math.random() * W, -20 - Math.random() * H * 0.4, (Math.random() - 0.5) * 60, 120 + Math.random() * 120);
      }
      was = t;
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i];
        b.life -= dt;
        b.vy = Math.min(190, b.vy + 520 * dt);
        b.vx *= 1 - 0.6 * dt;
        b.r += b.w * dt;
        b.x += (b.vx + Math.sin(b.r) * 24) * dt;
        b.y += b.vy * dt;
        if (b.life <= 0 || b.y > H + 20) {
          bits.splice(i, 1);
          continue;
        }
        g.save();
        g.translate(b.x, b.y);
        g.rotate(b.r);
        g.scale(1, Math.cos(b.r * 1.7));
        g.fillStyle = b.c;
        g.fillRect(-b.s / 2, -b.s * 0.3, b.s, b.s * 0.6);
        g.restore();
      }
    },
    dispose() {
      bits.length = 0;
    },
  };
}
