import * as THREE from "three";
import type { Face } from "./faces";
import type { Float } from "./float";
import { BAR_R, POLE_X, barHeight, type Rig } from "./figure";
import { SKIN, type Look } from "./looks";
import type { Festive } from "../season";
import type { Fireworks } from "./fireworks";
import { pressed } from "./hats";
import { STEP_DEEP } from "./places";
import { CONE, HAT, HEAD } from "./shapes";
import { BAR_LEN, PEGS, POLE_H } from "./stands";

/**
 * The same stage without a graphics chip: the same people doing the same moves in front of the same
 * camera (world.ts works all of that out either way), painted with flat round strokes on an ordinary
 * canvas, their mirror image in the water included. Phones without WebGL get this, and phones too
 * slow for the 3D; the checks' browsers do too, because they draw in software.
 */

type Paint = (g: CanvasRenderingContext2D) => void;
type Spot = { x: number; y: number; d: number; k: number };

export type Painter = {
  size(w: number, h: number, dpr: number): void;
  /** One person's picture, for this frame. */
  person(rig: Rig, look: Look, face: Face, phone: boolean, scale: number, /** how far up their hat stands (0: they have none) */ hat: number): void;
  draw(o: { camera: THREE.PerspectiveCamera; t: number; horizon: number; gel: string; bar: THREE.Object3D; stands: THREE.Object3D; plinth: THREE.Object3D; plinthH: number; /** the steps at the back of the photo: as wide and as tall as they're scaled */ risers: THREE.Object3D[]; crown: THREE.Object3D; bits: THREE.InstancedMesh[]; fire: Fireworks; tags: THREE.InstancedMesh; /** how tall a name is (pixels) */ line: number; rings: THREE.Vector4[]; mirror: boolean; still: boolean; float: Float; festive: Festive }): void;
};

/** The outline round some points (the ones inside left out), in order. */
function outline(points: Spot[]): Spot[] {
  const p = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const half = (from: Spot[]) => {
    const out: Spot[] = [];
    for (const q of from) {
      while (out.length > 1 && (out[out.length - 1].x - out[out.length - 2].x) * (q.y - out[out.length - 2].y) - (out[out.length - 1].y - out[out.length - 2].y) * (q.x - out[out.length - 2].x) <= 0) out.pop();
      out.push(q);
    }
    out.pop();
    return out;
  };
  return [...half(p), ...half(p.reverse())];
}

/** A colour darker (k below 0) or lighter; worked out once for each. */
const shades = new Map<string, string>();
const shade = (hex: string, k: number) => {
  const key = hex + k;
  let to = shades.get(key);
  if (!to) {
    const c = new THREE.Color(hex);
    to = `#${(k < 0 ? c.multiplyScalar(1 + k) : c.lerp(new THREE.Color(0xffffff), k)).getHexString()}`;
    if (shades.size > 400) shades.clear();
    shades.set(key, to);
  }
  return to;
};
const NIGHT = "#15123a";
const STEEL = "#2c2765";
const INK = "#2a1930";

export function makePainter(canvas: HTMLCanvasElement): Painter {
  const main = canvas.getContext("2d");
  if (!main) throw new Error("no canvas");
  const pool = document.createElement("canvas");
  const under = pool.getContext("2d")!;
  let W = 1;
  let H = 1;
  let dpr = 1;
  let people: { rig: Rig; look: Look; face: Face; phone: boolean; scale: number; hat: number }[] = [];
  const view = new THREE.Matrix4();
  const a = new THREE.Vector4();
  const v = new THREE.Vector3();
  const z = new THREE.Vector3();
  const eye = new THREE.Vector3();
  const m = new THREE.Matrix4();
  const hatAt = new THREE.Matrix4();
  const c = new THREE.Color();
  let focal = 1;
  /** 1 for the picture, -1 for its mirror image. */
  let up = 1;

  const spot = (p: THREE.Vector3): Spot => {
    a.set(p.x, p.y * up, p.z, 1).applyMatrix4(view);
    const d = Math.max(0.05, a.w);
    return { x: ((a.x / d) * 0.5 + 0.5) * W, y: (0.5 - (a.y / d) * 0.5) * H, d, k: focal / d };
  };
  const on = (o: THREE.Object3D, x: number, y: number, zz: number) => spot(v.set(x, y, zz).applyMatrix4(o.matrixWorld));

  const line = (g: CanvasRenderingContext2D, p: Spot, q: Spot, r: number, color: string) => {
    g.strokeStyle = color;
    g.lineWidth = Math.max(0.6, r * (p.k + q.k));
    g.beginPath();
    g.moveTo(p.x, p.y);
    g.lineTo(q.x + 0.01, q.y);
    g.stroke();
  };
  const dot = (g: CanvasRenderingContext2D, p: Spot, r: number, color: string, ry = r) => {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(p.x, p.y, Math.max(0.3, r * p.k), Math.max(0.3, ry * p.k), 0, 0, Math.PI * 2);
    g.fill();
  };

  /** A Santa hat: `at` says where a spot by a head's middle is on the canvas. From whichever side it is seen: the outline of its brim and its cone, then the end that hangs. */
  const santa = (g: CanvasRenderingContext2D, at: (x: number, y: number, z: number) => Spot, size: number) => {
    const round = (r: number, y: number, tip: number, n: number) =>
      Array.from({ length: n }, (_, i) => {
        const t = (i / n) * Math.PI * 2;
        return at(Math.sin(t) * r, y + Math.cos(t) * r * tip, Math.cos(t) * r);
      });
    const brim = round(HAT.wide, HAT.brim, 0.2, 14);
    const [, , over, bend, tip] = HAT.path.map((p) => at(...p));
    // (the half of the brim on this side of the head: the head is in front of the other)
    const near = brim.reduce((k, q, i) => (q.d < brim[k].d ? i : k), 0);
    const front = Array.from({ length: 7 }, (_, i) => brim[(near - 3 + i + 14) % 14]);
    const red = outline([...front, ...round(0.135, 0.2, 0, 8), ...round(0.075, 0.272, 0, 6), over]);
    const along = (points: Spot[], close: boolean) => {
      g.beginPath();
      points.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
      if (close) g.closePath();
    };
    g.lineCap = "round";
    g.lineJoin = "round";
    g.fillStyle = "#e8304a";
    along(red, true);
    g.fill();
    g.strokeStyle = "#e8304a";
    g.lineWidth = 0.1 * size * over.k;
    g.beginPath();
    g.moveTo(over.x, over.y);
    g.quadraticCurveTo(bend.x, bend.y, tip.x, tip.y);
    g.stroke();
    g.strokeStyle = "#f7f4ff";
    g.lineWidth = 0.082 * size * brim[0].k;
    along(front, false);
    g.stroke();
    dot(g, tip, HAT.ball * 1.1 * size, "#f7f4ff");
  };

  /** A paper cone, from whichever side: its outline in the wearer's colour, its gold bands and foot, and the bobble. */
  const cone = (g: CanvasRenderingContext2D, at: (x: number, y: number, z: number) => Spot, size: number, color: string) => {
    const [foot, tip] = [CONE.foot, CONE.tip];
    /** a hoop round the cone, `k` of the way up it */
    const hoop = (k: number) =>
      Array.from({ length: 12 }, (_, i) => {
        const t = (i / 12) * Math.PI * 2;
        const r = CONE.wide * (1 - k);
        return at(foot[0] + (tip[0] - foot[0]) * k + Math.sin(t) * r, foot[1] + (tip[1] - foot[1]) * k, foot[2] + (tip[2] - foot[2]) * k + Math.cos(t) * r);
      });
    const shape = (points: Spot[], fill: string) => {
      g.fillStyle = fill;
      g.beginPath();
      points.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
      g.closePath();
      g.fill();
    };
    const top = at(...tip);
    const rings = Array.from({ length: CONE.bands }, (_, i) => hoop(i / CONE.bands));
    rings.forEach((r, i) => shape(outline([...r, ...(rings[i + 1] ?? [top])]), i % 2 ? "#ffcf4d" : color));
    // (the half of the foot on this side of the head)
    const near = rings[0].reduce((k, q, i) => (q.d < rings[0][k].d ? i : k), 0);
    g.strokeStyle = "#ffcf4d";
    g.lineWidth = 0.028 * size * top.k;
    g.lineCap = "round";
    g.beginPath();
    for (let i = -3; i <= 3; i++) {
      const q = rings[0][(near + i + 12) % 12];
      if (i > -3) g.lineTo(q.x, q.y);
      else g.moveTo(q.x, q.y);
    }
    g.stroke();
    dot(g, top, CONE.ball * size, "#f7f4ff");
  };
  /** The season's hat. */
  let season: Festive = null;
  const wear = (g: CanvasRenderingContext2D, at: (x: number, y: number, z: number) => Spot, size: number, color: string) => (season === "nye" ? cone(g, at, size, color) : santa(g, at, size));

  /** Someone's body as round strokes, the far ones first. */
  const body = ({ rig, look, face, phone, scale, hat }: (typeof people)[number]) => {
    const M = rig.meshes;
    const parts: { d: number; paint: Paint }[] = [];
    const limb = (i: number, from: [number, number, number], to: [number, number, number], r: number, color: string, near = 0) => {
      const p = on(M[i], ...from);
      const q = on(M[i], ...to);
      const w = r * scale;
      const dark = shade(color, -0.2);
      parts.push({
        d: (p.d + q.d) / 2 - near,
        paint: (g) => {
          line(g, p, q, w, dark);
          // (lit from a little to the left and above)
          const s = (w * (p.k + q.k)) / 2;
          line(g, { ...p, x: p.x - s * 0.13, y: p.y - s * 0.12 * up }, { ...q, x: q.x - s * 0.13, y: q.y - s * 0.12 * up }, w * 0.83, color);
        },
      });
    };
    for (const [arm, fore, hand, thigh, shin, foot] of [[6, 7, 8, 9, 10, 11], [12, 13, 14, 15, 16, 17]]) {
      limb(thigh, [0, -0.18, 0], [0, -0.44, 0], 0.057, SKIN);
      limb(thigh, [0, -0.01, 0], [0, -0.2, 0], 0.084, look.shorts, 0.02);
      limb(shin, [0, -0.02, 0], [0, -0.32, 0], 0.05, SKIN);
      limb(shin, [0, -0.33, 0], [0, -0.41, 0], 0.047, "#f7f4ff", 0.01);
      limb(foot, [0, -0.036, -0.035], [0, -0.044, 0.1], 0.052, look.shoe, 0.03);
      limb(arm, [0, -0.1, 0], [0, -0.25, 0], 0.04, SKIN);
      limb(arm, [0, 0, 0], [0, -0.1, 0], 0.064, look.shirt, 0.03);
      limb(fore, [0, 0, 0], [0, -0.21, 0], 0.039, SKIN, 0.02);
      limb(hand, [0, -0.006, 0], [0, 0.004, 0], 0.052, SKIN, 0.05);
    }
    limb(0, [-0.045, -0.012, 0], [0.045, -0.012, 0], 0.112, look.shorts);
    limb(1, [0, 0.1, 0], [0, 0.29, 0], 0.155, look.shirt, 0.01);
    limb(1, [0, 0.02, 0], [0, 0.12, 0], 0.146, look.shirt, 0.008);
    limb(2, [0, -0.02, 0], [0, 0.05, 0], 0.048, SKIN);

    // the head: hair, the face in front of it or behind, whichever way it is turned
    const head = M[3];
    z.set(0, 0, 1).transformDirection(head.matrixWorld);
    v.setFromMatrixPosition(head.matrixWorld);
    const facing = z.dot(eye.clone().sub(v).normalize());
    const mid = on(head, 0, 0, 0);
    const R = scale;
    const wild = look.hair === 3;
    const tail = look.hair === 1 || look.hair === 6;
    const crownOf: Paint = (g) => {
      dot(g, on(head, 0, 0.018, -0.014), (HEAD.x + 0.024) * R, shade(look.hairColor, -0.25), (HEAD.y + 0.02) * R);
      dot(g, on(head, -0.008, 0.026, -0.012), (HEAD.x + 0.014) * R, look.hairColor, (HEAD.y + 0.01) * R);
      if (wild) for (let i = 0; i < 9; i++) dot(g, on(head, Math.cos((i / 8) * Math.PI) * 0.16, 0.05 + Math.sin((i / 8) * Math.PI) * 0.13, -0.02), 0.056 * R, i % 2 ? look.hairColor : shade(look.hairColor, 0.08));
      if (look.hair === 2) for (const s of [-1, 1]) dot(g, on(head, s * 0.112, 0.14, -0.066), 0.062 * R, look.hairColor);
      if (look.hair === 8) dot(g, on(head, 0, 0.19, -0.08), 0.064 * R, look.hairColor);
      if (look.hair === 4) for (const s of [-1, 1]) line(g, on(head, s * 0.135, 0.02, -0.02), on(head, s * 0.14, -0.1, 0), 0.05 * R, look.hairColor);
      if (look.hair === 9) for (const s of [-1, 1]) for (const [y, r] of [[-0.03, 0.036], [-0.09, 0.034], [-0.15, 0.03]]) dot(g, on(head, s * 0.142, y, 0), r * R, look.hairColor);
      if (tail) line(g, on(rig.tail, 0, 0, 0), on(rig.tail, 0, -0.22, 0), (look.hair === 6 ? 0.11 : 0.046) * R, look.hairColor);
    };
    const skin: Paint = (g) => {
      const p = on(head, 0, -0.022, 0.036);
      dot(g, p, (HEAD.x - 0.004) * R, shade(SKIN, -0.14), (HEAD.y - 0.014) * R);
      dot(g, { ...p, x: p.x - 0.012 * p.k, y: p.y - 0.01 * p.k * up }, (HEAD.x - 0.017) * R, SKIN, (HEAD.y - 0.026) * R);
    };
    parts.push({
      d: mid.d - 0.02,
      paint: (g) => {
        if (facing > -0.05) crownOf(g);
        skin(g);
        if (facing <= -0.05) crownOf(g);
        if (facing > 0.12) features(g, head, face, R);
        if (hat && season) wear(g, (x, y, zz) => on(head, x, pressed(season!, y, hat), zz), R, look.shirt);
      },
    });
    if (phone) {
      const at = M[18];
      const corners = [[-0.043, -0.084], [0.043, -0.084], [0.043, 0.084], [-0.043, 0.084]].map(([x, y]) => on(at, x, y, 0.006));
      parts.push({
        d: on(at, 0, 0, 0.02).d - 0.12,
        paint: (g) => {
          g.lineJoin = "round";
          g.beginPath();
          corners.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
          g.closePath();
          g.strokeStyle = NIGHT;
          g.lineWidth = 0.022 * corners[0].k;
          g.stroke();
          g.fillStyle = gelNow;
          g.fill();
        },
      });
    }
    parts.sort((p, q) => q.d - p.d);
    return (g: CanvasRenderingContext2D) => parts.forEach((p) => p.paint(g));
  };

  let gelNow = "#b6e83a";
  /** The face: two eyes, brows when they mean it, a mouth. */
  const features = (g: CanvasRenderingContext2D, head: THREE.Object3D, face: Face, R: number) => {
    const ink = (x0: number, y0: number, x1: number, y1: number, w = 0.011, bend = 0) => {
      const p = on(head, x0, y0, HEAD.z - 0.004);
      const q = on(head, x1, y1, HEAD.z - 0.004);
      const n = on(head, (x0 + x1) / 2, (y0 + y1) / 2 + bend, HEAD.z + 0.004);
      g.strokeStyle = INK;
      g.lineWidth = w * p.k * R;
      g.beginPath();
      g.moveTo(p.x, p.y);
      g.quadraticCurveTo(n.x, n.y, q.x, q.y);
      g.stroke();
    };
    for (const s of [-1, 1]) {
      const x = s * 0.056;
      if (face === "blink" || face === "strain") ink(x - 0.02, 0.002, x + 0.02, 0.002, 0.011, face === "strain" ? 0.016 : -0.012);
      else if (face === "joy") ink(x - 0.021, -0.004, x + 0.021, -0.004, 0.012, 0.034);
      else dot(g, on(head, x, 0.002, HEAD.z - 0.006), 0.0165 * R, INK, 0.022 * R);
      if (face === "focus" || face === "strain") ink(x - s * 0.026, 0.036, x + s * 0.022, 0.05, 0.01);
      if (face === "sad") ink(x - s * 0.022, 0.054, x + s * 0.024, 0.04, 0.009);
    }
    if (face === "joy") {
      const l = on(head, -0.042, -0.05, HEAD.z - 0.012);
      const r = on(head, 0.042, -0.05, HEAD.z - 0.012);
      const b = on(head, 0, -0.125, HEAD.z - 0.01);
      g.fillStyle = "#a02448";
      g.beginPath();
      g.moveTo(l.x, l.y);
      g.quadraticCurveTo(b.x, b.y, r.x, r.y);
      g.closePath();
      g.fill();
    } else if (face === "oops" || face === "dizzy") dot(g, on(head, 0, -0.072, HEAD.z - 0.01), 0.018 * R, "#a02448", 0.022 * R);
    else if (face === "sad") ink(-0.028, -0.082, 0.028, -0.082, 0.01, 0.034);
    else if (face === "focus" || face === "strain") ink(-0.024, -0.072, 0.024, -0.072, 0.011, 0);
    else ink(-0.03, -0.062, 0.03, -0.062, 0.011, -0.038);
  };

  return {
    size(w, h, ratio) {
      W = w;
      H = h;
      dpr = ratio;
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      pool.width = Math.round(w);
      pool.height = Math.round(h);
    },
    person(rig, look, face, phone, scale, hat) {
      people.push({ rig, look, face, phone, scale, hat });
    },
    draw(o) {
      gelNow = o.gel;
      season = o.festive;
      o.camera.updateMatrixWorld();
      o.bar.parent?.updateMatrixWorld(true);
      view.multiplyMatrices(o.camera.projectionMatrix, o.camera.matrixWorldInverse);
      focal = (o.camera.projectionMatrix.elements[5] * H) / 2;
      eye.copy(o.camera.position);

      /** Everything that stands on the water, the far things first. */
      const things = () => {
        const out: { d: number; paint: Paint }[] = [];
        for (const p of people) out.push({ d: spot(v.setFromMatrixPosition(p.rig.root.matrixWorld)).d, paint: body(p) });
        // the fireworks, behind everything: each streak from its tail to its head, light on light (not in the water: a phone that has the stage flat has enough to do)
        if (o.fire.mesh.visible && up > 0) {
          out.push({
            d: Infinity,
            paint: (g) => {
              const { mesh, bright } = o.fire;
              g.save();
              g.globalCompositeOperation = "lighter";
              g.lineCap = "round";
              for (let i = 0; i < mesh.count; i++) {
                mesh.getMatrixAt(i, m);
                mesh.getColorAt(i, c);
                const e = m.elements;
                const wide = Math.hypot(e[0], e[1], e[2]);
                const color = `#${c.getHexString()}`;
                const head = spot(v.set(e[12] + e[4] * 0.3, e[13] + e[5] * 0.3, e[14] + e[6] * 0.3));
                if (wide * head.k > 34) {
                  // (the flash as it opens)
                  const r = wide * head.k * 0.5;
                  const soft = g.createRadialGradient(head.x, head.y, 0, head.x, head.y, r);
                  soft.addColorStop(0, color);
                  soft.addColorStop(1, `${color}00`);
                  g.globalAlpha = bright[i];
                  g.fillStyle = soft;
                  g.fillRect(head.x - r, head.y - r, r * 2, r * 2);
                  continue;
                }
                const tail = spot(v.set(e[12] - e[4] * 0.42, e[13] - e[5] * 0.42, e[14] - e[6] * 0.42));
                g.globalAlpha = Math.min(1, bright[i]);
                g.strokeStyle = color;
                g.lineWidth = Math.max(0.8, wide * head.k * 0.36);
                g.beginPath();
                g.moveTo(tail.x, tail.y);
                g.lineTo(head.x, head.y);
                g.stroke();
              }
              g.restore();
            },
          });
        }
        if (o.stands.visible) {
          const y0 = o.stands.position.y;
          for (const x of [-POLE_X, POLE_X]) {
            const foot = spot(v.set(x, y0 + 0.016, 0));
            const top = spot(v.set(x, y0 + POLE_H, 0));
            out.push({
              d: foot.d,
              paint: (g) => {
                const flat = Math.max(0.12, Math.abs(foot.y - o.horizon) / (foot.k * 9));
                dot(g, foot, 0.225, STEEL, 0.225 * flat);
                g.strokeStyle = o.gel;
                g.lineWidth = 0.018 * foot.k;
                g.beginPath();
                g.ellipse(foot.x, foot.y, 0.205 * foot.k, 0.205 * flat * foot.k, 0, 0, Math.PI * 2);
                g.stroke();
                for (const deg of PEGS) line(g, spot(v.set(x, y0 + barHeight(deg) - BAR_R, 0)), spot(v.set(x - Math.sign(x) * 0.1, y0 + barHeight(deg) - BAR_R, 0)), 0.011, STEEL);
                line(g, foot, top, 0.034, STEEL);
                line(g, foot, top, 0.007, o.gel);
                dot(g, top, 0.053, STEEL);
              },
            });
          }
          const l = on(o.bar, -BAR_LEN / 2, 0, 0);
          const r = on(o.bar, BAR_LEN / 2, 0, 0);
          out.push({
            d: (l.d + r.d) / 2,
            paint: (g) => {
              // its light, in a few wider and fainter strokes (a real blur costs a slow phone a third of the frame)
              const lit = g.globalAlpha;
              for (const [wide, k] of [[5.6, 0.07], [3.6, 0.12], [2.1, 0.22]]) {
                g.globalAlpha = lit * k;
                line(g, l, r, BAR_R * wide, o.gel);
              }
              g.globalAlpha = lit;
              line(g, l, r, BAR_R, o.gel);
              g.save();
              g.lineCap = "butt";
              const step = 0.092 * l.k;
              g.setLineDash([step, step]);
              line(g, l, r, BAR_R, shade(o.gel, -0.42));
              g.restore();
              for (const e of [l, r]) dot(g, e, 0.045, STEEL);
            },
          });
        }
        if (o.plinth.visible) {
          const at = o.plinth.position;
          const foot = spot(v.set(at.x, Math.max(0, at.y), at.z));
          const top = spot(v.set(at.x, at.y + o.plinthH, at.z));
          out.push({
            d: foot.d + 0.4,
            paint: (g) => {
              const flat = Math.max(0.1, Math.abs(top.y - o.horizon) / (top.k * 9));
              const rx = 0.48 * foot.k;
              g.fillStyle = STEEL;
              g.beginPath();
              g.ellipse(foot.x, foot.y, rx, rx * flat, 0, 0, Math.PI * 2);
              g.fill();
              g.fillRect(foot.x - rx, Math.min(top.y, foot.y), rx * 2, Math.abs(top.y - foot.y));
              dot(g, top, 0.47, shade(STEEL, 0.1), 0.47 * flat);
              g.strokeStyle = o.gel;
              g.lineWidth = 0.022 * top.k;
              g.stroke();
            },
          });
        }
        for (const r of o.risers) {
          if (!r.visible || r.position.y <= 0) continue;
          const [half, front, back] = [r.scale.x / 2, r.position.z + STEP_DEEP / 2, r.position.z - STEP_DEEP / 2];
          const at = (s: number, y: number, z: number) => spot(v.set(r.position.x + s * half, y, z));
          const [a, b, c1, d, e, f] = [at(-1, 0, front), at(1, 0, front), at(1, r.position.y, front), at(-1, r.position.y, front), at(1, r.position.y, back), at(-1, r.position.y, back)];
          const area = (g: CanvasRenderingContext2D, color: string, ...p: { x: number; y: number }[]) => {
            g.fillStyle = color;
            g.beginPath();
            p.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
            g.closePath();
            g.fill();
          };
          out.push({
            d: a.d + STEP_DEEP + 0.4,
            paint: (g) => {
              area(g, shade(STEEL, 0.1), d, c1, e, f);
              area(g, STEEL, a, b, c1, d);
              line(g, d, c1, 0.011, o.gel);
            },
          });
        }
        // the mascot: the far side of its ring, its picture, the near side
        const pic = o.float.group.visible ? o.float.picture() : null;
        if (pic) {
          const s = o.float.size;
          const at = o.float.group.position;
          const inner = o.float.group.children[0];
          const y = inner.position.y;
          const p = spot(v.set(at.x, y, at.z));
          const roll = inner.rotation.z;
          out.push({
            d: p.d,
            paint: (g) => {
              const flat = Math.max(0.1, Math.abs(p.y - o.horizon) / (p.k * p.d));
              const rx = s.ring * p.k;
              const wide = s.tube * 2 * p.k;
              g.save();
              // (what is under the water stays there)
              const line = spot(v.set(at.x, 0, at.z));
              g.beginPath();
              if (up > 0) g.rect(p.x - 400, line.y - 800, 800, 800 + (rx * flat + wide) * 1.1);
              else g.rect(p.x - 400, line.y - (rx * flat + wide) * 1.1, 800, 800);
              g.clip();
              g.translate(p.x, p.y);
              g.rotate(-roll * up);
              g.lineCap = "butt";
              const half = (from: number) => {
                for (let i = 0; i < 4; i++) {
                  g.strokeStyle = i % 2 ? o.gel : "#f6f3ff";
                  g.lineWidth = wide;
                  g.beginPath();
                  g.ellipse(0, 0, rx, rx * flat, 0, from + (i * Math.PI) / 4, from + ((i + 1) * Math.PI) / 4 + 0.02);
                  g.stroke();
                }
              };
              half(Math.PI);
              g.save();
              g.scale(1, up);
              const w = s.w * p.k;
              const h = s.h * p.k;
              const size = (pic as HTMLImageElement).naturalWidth || 360;
              g.drawImage(pic, 0, 0, size, size * s.cut, -w / 2, s.sink * p.k - h, w, h);
              g.restore();
              half(0);
              g.restore();
              if (o.festive) {
                const brow = o.float.brow(hatAt, o.festive);
                wear(g, (x, y, zz) => spot(v.set(x, y, zz).applyMatrix4(brow)), 1.12, o.gel);
              }
            },
          });
        }
        if (o.crown.visible) {
          const p = spot(v.setFromMatrixPosition(o.crown.matrix));
          out.push({
            d: p.d - 0.6,
            paint: (g) => {
              const s = p.k * 0.1;
              g.fillStyle = "#ffc64a";
              g.beginPath();
              g.moveTo(p.x - s, p.y + s * 0.25 * up);
              for (const [x, y] of [[-1.05, -1], [-0.5, -0.3], [0, -1.2], [0.5, -0.3], [1.05, -1], [1, 0.25]]) g.lineTo(p.x + x * s, p.y + y * s * up);
              g.closePath();
              g.fill();
            },
          });
        }
        for (const mesh of o.bits)
          for (let i = 0; i < mesh.count; i++) {
            mesh.getMatrixAt(i, m);
            if (mesh.instanceColor) mesh.getColorAt(i, c);
            const color = `#${c.getHexString()}`;
            const p = spot(v.setFromMatrixPosition(m));
            const e = m.elements;
            const px = e[12];
            const py = e[13];
            const pz = e[14];
            if (mesh === o.bits[0]) {
              const q = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([x, y]) => spot(v.set(px + e[0] * x + e[4] * y, py + e[1] * x + e[5] * y, pz + e[2] * x + e[6] * y)));
              out.push({
                d: p.d,
                paint: (g) => {
                  g.fillStyle = color;
                  g.beginPath();
                  q.forEach((s, k) => (k ? g.lineTo(s.x, s.y) : g.moveTo(s.x, s.y)));
                  g.fill();
                },
              });
            } else {
              const r = Math.hypot(e[0], e[1], e[2]);
              const lamp = mesh === o.bits[2];
              out.push({ d: p.d, paint: (g) => (lamp ? (dot(g, p, r * 0.46, "#ff9d2e", r * 0.62), dot(g, { ...p, y: p.y + r * 0.2 * p.k * up }, r * 0.26, "#ffe08a", r * 0.34)) : dot(g, p, r * 0.5, color)) });
            }
          }
        return out.sort((p, q) => (q.d === p.d ? 0 : q.d - p.d));
      };
      const start = (g: CanvasRenderingContext2D, k: number, w: number, h: number) => {
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, w, h);
        g.setTransform(k, 0, 0, k, 0, 0);
        g.lineCap = "round";
        g.lineJoin = "round";
      };

      start(main, dpr, canvas.width, canvas.height);
      // rings in the water
      for (const r of o.rings) {
        const age = o.t - r.z;
        if (r.w <= 0 || age < 0 || age > 2.4) continue;
        up = 1;
        const p = spot(v.set(r.x, 0, r.y));
        const rx = (0.1 + age * 0.95) * p.k;
        main.globalAlpha = Math.min(0.8, r.w * 0.7) * Math.exp(-age * 1.5);
        main.strokeStyle = o.gel;
        main.lineWidth = (0.03 + age * 0.03) * p.k;
        main.beginPath();
        main.ellipse(p.x, p.y, rx, (rx * Math.max(0, p.y - o.horizon)) / (p.k * Math.max(1, p.d)), 0, 0, Math.PI * 2);
        main.stroke();
      }
      main.globalAlpha = 1;
      if (o.mirror) {
        up = -1;
        start(under, 1, pool.width, pool.height);
        for (const x of things()) x.paint(under);
        // broken up by the ripples: a slice at a time, each a little to one side
        const step = 5;
        for (let y = Math.max(0, Math.floor(o.horizon)); y < H; y += step) {
          const far = (y - o.horizon) / H;
          const off = o.still ? 0 : (Math.sin(y * 0.19 + o.t * 2.1) + Math.sin(y * 0.083 - o.t * 1.4)) * (0.6 + far * 4.5);
          main.globalAlpha = Math.max(0, 0.5 - far * 0.42);
          main.drawImage(pool, 0, y, pool.width, step, off, y, W, step);
        }
        main.globalAlpha = 1;
      }
      up = 1;
      // the patch under the feet
      main.fillStyle = "rgba(10,6,34,0.3)";
      for (const p of people) {
        const f = spot(v.set(p.rig.root.matrixWorld.elements[12], 0, p.rig.root.matrixWorld.elements[14]));
        if (p.rig.root.position.y > 0.05) continue;
        main.beginPath();
        main.ellipse(f.x, f.y, 0.3 * f.k * p.scale, 0.07 * f.k * p.scale, 0, 0, Math.PI * 2);
        main.fill();
      }
      for (const x of things()) x.paint(main);
      // names, over everything, on the signs the 3D uses
      if (o.tags.visible) {
        const sheet = ((o.tags.material as THREE.MeshBasicMaterial).map as THREE.CanvasTexture).image as HTMLCanvasElement;
        const rows = o.tags.geometry.getAttribute("aRow");
        for (let i = 0; i < o.tags.count; i++) {
          o.tags.getMatrixAt(i, m);
          const p = spot(v.setFromMatrixPosition(m));
          main.drawImage(sheet, 0, rows.getX(i) * 64, 384, 64, p.x - o.line * 3, p.y - o.line / 2, o.line * 6, o.line);
        }
      }
      people = [];
    },
  };
}
