/**
 * 国王游戏 · the slips and the finger on them. Slide across and they lean out of the way with a click;
 * pull and one comes up under the finger, notch by notch; past the rim it jumps free, turns over and
 * stands above the finger, its number to whoever holds it. Let go and it shows its back again.
 */
import * as THREE from "three";
import type { Kit } from "./kit";
import { CUP, makeSlips, SLIP, type Slip } from "./props";
import { clamp, hash, mix, Spring, Spring3 } from "./spring";

export type Mark = number | "king";
export type DealCue = "tick" | "notch" | "pop" | "drop" | "flip" | "stow" | "deal";

const REST_Y = CUP.floor + SLIP.h / 2;
/** pulled this far, its foot is over the rim */
const FREE = CUP.rim - CUP.floor - 0.12;

type Stick = { slip: Slip; x: number; z: number; lean: number; tip: number; turn: number; up: number; lift: Spring; part: Spring; down: Spring; wait: number; out: boolean };

export type Deal = ReturnType<typeof makeDeal>;

export function makeDeal(
  kit: Kit,
  o: {
    camera: THREE.PerspectiveCamera;
    /** the picture's size, and the part of it nothing covers (CSS pixels) */
    size: () => { w: number; h: number; focal: number; safe: { x: number; y: number; w: number; h: number } };
    cup: THREE.Object3D;
    cue: (c: DealCue, k?: number) => void;
    /** out of the cup: which one */
    onOut: (slot: number) => void;
    /** its front is toward its owner (or not) */
    onFace: (up: boolean) => void;
    calm: boolean;
  },
) {
  const make = makeSlips(kit);
  const group = new THREE.Group();
  group.name = "slips";
  o.cup.add(group);
  /** the one that's out of the cup */
  const mine = make.one(true);
  mine.root.visible = false;
  const loose = new THREE.Group();
  loose.add(mine.root);
  const shade = new THREE.Mesh(kit.card, kit.keep(new THREE.MeshBasicMaterial({ map: kit.soft, color: 0x07051a, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })));
  shade.renderOrder = 8;
  loose.add(shade);

  let sticks: Stick[] = [];
  /** fingers may touch them */
  let open = false;
  let mode: "cup" | "held" | "rest" | "stow" | "none" = "none";
  let hot = -1;
  let held = -1;
  let locked = false;
  let grab = { id: -1, x: 0, y: 0, x0: 0, y0: 0, base: 0 };
  const pull = new Spring(0, 0, 5, 0.7);
  let notch = 0;
  /** nobody has touched them for a while (seconds left): one puts its head up and drops back, to say how it's done */
  let bored = 2.4;
  let mark: Mark | null = null;
  let peeking = false;
  let faceUp = false;
  let stowTo: (() => THREE.Vector3) | null = null;
  let stowed: (() => void) | null = null;
  let stowAt = 0;
  let t = 0;
  const at = new Spring3(0, 0, 0, 3.4, 0.82);
  const size = new Spring(1, 1, 3.4, 0.85);
  const face = new Spring(1, 1, 2.6, 0.72);
  const toCam = new Spring(0, 0, 3.6, 1);
  const swing = new Spring(0, 0, 2.2, 0.32);
  const from = new THREE.Quaternion();
  const q = new THREE.Quaternion();
  const q2 = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const up = new THREE.Vector3();
  const right = new THREE.Vector3();

  const place = (s: Stick) => {
    const l = s.lift.x;
    const p = s.part.x;
    const { root } = s.slip;
    // it slides along its own length, so it leaves the way it leans
    const a = s.lean * (1 - 0.65 * clamp(l * 1.6)) + p * 0.16;
    root.rotation.set(s.tip * (1 - 0.5 * clamp(l)), Math.PI + s.turn, 0, "ZXY");
    root.rotation.z = -a;
    const y = REST_Y + s.up + l + s.down.x;
    root.position.set(s.x + Math.sin(a) * (y - CUP.floor) * 0.62 + p * 0.05, y, s.z + 0.02 * clamp(l * 3));
  };

  /** Where one's head is on the screen. */
  const headOf = (s: Stick, out: THREE.Vector3) => {
    out.set(0, SLIP.h / 2 - 0.16, 0);
    s.slip.root.localToWorld(out);
    return toScreen(out);
  };
  const toScreen = (p: THREE.Vector3) => {
    const { w, h } = o.size();
    p.project(o.camera);
    p.set(((p.x + 1) / 2) * w, ((1 - p.y) / 2) * h, p.z);
    return p;
  };
  /** The place in the room under a screen point, `d` in front of the camera. */
  const under = (x: number, y: number, d: number, out: THREE.Vector3) => {
    const { w, h } = o.size();
    out.set((x / w) * 2 - 1, 1 - (y / h) * 2, 0.5).unproject(o.camera).sub(o.camera.position);
    const f = o.camera.getWorldDirection(v2);
    return out.multiplyScalar(d / out.dot(f)).add(o.camera.position);
  };
  /** how many pixels one unit is where the cup stands */
  const perUnit = () => {
    v.set(0, CUP.rim, 0);
    o.cup.localToWorld(v);
    const d = v.sub(o.camera.position).dot(o.camera.getWorldDirection(v2));
    return o.size().focal / d;
  };

  const nearest = (x: number) => {
    let best = -1;
    let far = Infinity;
    sticks.forEach((s, i) => {
      if (s.out) return;
      const h = headOf(s, v);
      // (the front row a touch easier to catch than the one behind it)
      const d = Math.abs(h.x - x) - s.z * 3;
      if (d < far) {
        far = d;
        best = i;
      }
    });
    return best;
  };

  const heat = (i: number, quiet = false) => {
    if (i === hot) return;
    hot = i;
    sticks.forEach((s, j) => {
      // (one on its way out in someone else's hand goes on up)
      if (s.out) return;
      const d = j - i;
      s.lift.freq = 5.4;
      s.lift.damp = 0.62;
      s.lift.to = j === i ? 0.17 : 0;
      s.part.to = i < 0 || j === i ? 0 : Math.sign(s.x - sticks[i].x || d) * Math.max(0, 1 - Math.abs(s.x - sticks[i].x) / 0.42);
    });
    if (i >= 0 && !quiet) o.cue("tick", i);
  };

  /** how big and how far off the one in hand is */
  const handSize = () => {
    const { w, h, safe } = o.size();
    // wide enough to read across a hand, never taller than what's free
    const px = Math.min(Math.max(w, 340) * 0.32, 168, (safe.h * 0.74 * SLIP.w) / SLIP.h, h * 0.2);
    return px;
  };
  const DEPTH = 3.6;

  const free = (slot: number, vy: number) => {
    const s = sticks[slot];
    held = slot;
    mode = "held";
    s.out = true;
    s.slip.root.updateWorldMatrix(true, false);
    s.slip.root.matrixWorld.decompose(v, q, v2);
    at.set(v.x, v.y, v.z);
    at.y.v = vy;
    at.tune(3.6, 0.78);
    size.set(1);
    // (its own turn is undone: the half turn that shows the front is `face`)
    from.copy(q).multiply(q2.setFromAxisAngle(v2.set(0, 1, 0), Math.PI));
    toCam.set(0);
    face.set(1);
    swing.set(0);
    s.slip.root.visible = false;
    mine.root.visible = true;
    mine.show(mark);
    pull.set(0);
    heat(-1, true);
    o.cue("pop", slot);
    o.onOut(slot);
  };

  const showFace = (on: boolean, quiet = false) => {
    if (on === faceUp) return;
    faceUp = on;
    face.to = on ? 0 : 1;
    // hiding is quicker than showing
    face.freq = on ? 2.7 : 4.6;
    face.damp = on ? 0.62 : 0.9;
    if (!quiet) o.cue("flip", on ? 1 : 0);
    o.onFace(on);
  };

  const overMine = (x: number, y: number) => {
    v.copy(mine.root.position);
    toScreen(v);
    const px = handSize();
    return Math.abs(x - v.x) < px * 0.5 + 26 && Math.abs(y - v.y) < (px * SLIP.h) / SLIP.w / 2 + 26;
  };

  return {
    group: loose,
    slips: make,
    get mode() {
      return mode;
    },
    get slot() {
      return held;
    },
    /** `total` slips in the cup, some already gone. `fresh`: they drop in one after another (`from` this one on: the ones before are in already). */
    fill(total: number, taken: number[], fresh: boolean, from = 0) {
      const same = sticks.length === total;
      if (!same) {
        for (const s of sticks) group.remove(s.slip.root);
        sticks = Array.from({ length: total }, (_, i) => {
          const slip = make.one();
          group.add(slip.root);
          const u = total > 1 ? (i / (total - 1)) * 2 - 1 : 0;
          const back = total > 5 && i % 2 === 1;
          const wide = Math.min(1, 0.42 + total * 0.075);
          return {
            slip,
            x: u * 0.42 * wide,
            z: (back ? -0.2 : 0.12) + (hash(i * 7.7) - 0.5) * 0.08 + (1 - u * u) * 0.1,
            lean: u * 0.36 * wide + (hash(i * 3.3) - 0.5) * 0.05,
            tip: back ? -0.1 : 0.05,
            turn: (hash(i * 5.1) - 0.5) * 0.3 + u * 0.12,
            up: (hash(i * 9.4) - 0.5) * 0.13 + (back ? 0.13 : 0),
            lift: new Spring(0, 0, 5.4, 0.62),
            part: new Spring(0, 0, 4.4, 0.8),
            down: new Spring(0, 0, 3.1, 0.62),
            wait: -1,
            out: false,
          };
        });
      }
      sticks.forEach((s, i) => {
        s.out = taken.includes(i);
        s.slip.root.visible = !s.out;
        s.lift.set(0);
        s.part.set(0);
        if (fresh && !o.calm && !s.out && i >= from) {
          s.down.set(3.4);
          s.down.to = 3.4;
          s.wait = (from ? 0.05 : 0.25) + (i - from) * Math.min(0.085, 0.9 / total);
          s.slip.root.visible = false;
        } else {
          s.down.set(0);
          s.wait = -1;
        }
        place(s);
      });
      hot = -1;
      if (mode === "none" || fresh) mode = "cup";
    },
    /** one more is gone (someone else's hand) */
    take(slot: number) {
      const s = sticks[slot];
      if (!s || s.out) return;
      s.out = true;
      s.lift.to = 3.2;
      s.lift.freq = 2.2;
      s.lift.damp = 1;
      s.wait = -2;
    },
    /** whether a finger may pull one now */
    allow(on: boolean) {
      open = on;
      if (!on) heat(-1, true);
    },
    /** what the one in hand says; `null`: not known yet */
    tell(m: Mark | null) {
      mark = m;
      mine.show(m);
    },
    /** one comes up by itself (the button) */
    pullOne() {
      if (mode !== "cup") return false;
      const left = sticks.map((s, i) => (s.out ? -1 : i)).filter((i) => i >= 0);
      if (!left.length) return false;
      const i = hot >= 0 && !sticks[hot].out ? hot : left[Math.floor(Math.random() * left.length)];
      free(i, 5);
      mode = "rest";
      showFace(false, true);
      return true;
    },
    /** hold to look (the button, or a finger on the slip) */
    peek(on: boolean) {
      if (mode !== "rest" && mode !== "held") return;
      peeking = on;
      if (mode === "rest") showFace(on);
    },
    /** into someone's hand: it flies there and it's gone */
    stow(to: () => THREE.Vector3, done: () => void) {
      if (mode !== "rest" && mode !== "held") {
        done();
        return;
      }
      showFace(false, true);
      mode = "stow";
      stowTo = to;
      stowed = done;
      stowAt = 0;
      o.cue("stow");
    },
    /** nothing in hand */
    clear() {
      mine.root.visible = false;
      mode = "cup";
      held = -1;
      mark = null;
      peeking = false;
      faceUp = false;
      stowed = null;
      shade.visible = false;
    },

    /* the finger (picture pixels) */
    down(id: number, x: number, y: number) {
      if (grab.id !== -1) return false;
      if (mode === "rest") {
        if (!overMine(x, y)) return false;
        grab = { id, x, y, x0: x, y0: y, base: 0 };
        peeking = true;
        showFace(true);
        return true;
      }
      if (mode !== "cup" || !open || !sticks.length) return false;
      // near enough to the slips, or the cup itself
      const near = nearest(x);
      if (near < 0) return false;
      const { x: hx, y: hy } = headOf(sticks[near], v);
      // (what's in v is gone after this: they share it)
      const u = perUnit();
      if (y < hy - u * 0.75 || y > hy + u * 2.1 || Math.abs(x - hx) > u * 0.9) return false;
      grab = { id, x, y, x0: x, y0: y, base: 0 };
      locked = false;
      notch = 0;
      heat(near);
      return true;
    },
    move(id: number, x: number, y: number) {
      if (id !== grab.id) return;
      const px = x - grab.x;
      grab.x = x;
      grab.y = y;
      if (mode === "held") {
        swing.v += clamp(px, -40, 40) * -0.05;
        return;
      }
      if (mode !== "cup" || hot < 0) return;
      const u = perUnit();
      if (!locked) {
        const dy = grab.y0 - y;
        // sideways: another one; up: this one
        if (dy > 12 && dy > Math.abs(x - grab.x0) * 0.8) {
          locked = true;
          grab.y0 = y + 6;
          grab.base = 0.17;
        } else {
          heat(nearest(x));
          if (Math.abs(x - grab.x0) > 14) {
            grab.x0 = x;
            grab.y0 = Math.max(y, grab.y0 - 0) === y ? y : grab.y0;
          }
          return;
        }
      }
      const raw = (grab.y0 - y) / u;
      if (raw < -0.08) {
        locked = false;
        grab.x0 = x;
        grab.y0 = y;
        return;
      }
      // one to one under the finger
      pull.to = grab.base + Math.max(0, raw);
      const s = sticks[hot];
      s.lift.to = pull.to;
      s.lift.freq = 11;
      s.lift.damp = 1;
      const n = Math.floor(pull.to / 0.115);
      if (n !== notch) {
        notch = n;
        o.cue("notch", clamp(pull.to / FREE));
      }
      if (pull.to > FREE) {
        const i = hot;
        free(i, 7);
        grab.x0 = x;
        showFace(true, true);
      }
    },
    up(id: number) {
      if (id !== grab.id) return;
      grab.id = -1;
      if (mode === "held") {
        mode = "rest";
        at.tune(2.6, 0.86);
        showFace(peeking);
        return;
      }
      if (mode === "rest") {
        peeking = false;
        showFace(false);
        return;
      }
      if (mode === "cup" && hot >= 0) {
        const s = sticks[hot];
        // let go too soon: it drops back in
        if (s.lift.x > 0.3) o.cue("drop");
        s.lift.freq = 5.4;
        s.lift.damp = 0.62;
        heat(-1, true);
      }
      locked = false;
    },

    step(dt: number) {
      t += dt;
      if (open && mode === "cup" && grab.id === -1 && hot < 0 && !o.calm) {
        bored -= dt;
        if (bored <= 0) {
          bored = 3.8;
          const left = sticks.filter((s) => !s.out && s.wait === -1 && s.slip.root.visible);
          const s = left[Math.floor(Math.random() * left.length)];
          if (s) {
            s.lift.freq = 2.6;
            s.lift.damp = 0.55;
            s.lift.v = 8;
          }
        }
      } else bored = 2.4;
      for (const s of sticks) {
        if (s.wait > 0) {
          s.wait -= dt;
          if (s.wait <= 0) {
            s.wait = -1;
            s.slip.root.visible = true;
            s.down.x = 3.2;
            s.down.v = -7;
            s.down.to = 0;
            o.cue("deal", sticks.indexOf(s) / Math.max(1, sticks.length));
          } else continue;
        }
        if (s.wait === -2) {
          s.lift.step(dt);
          if (s.lift.x > 2.4) {
            s.slip.root.visible = false;
            s.wait = -1;
          }
          place(s);
          continue;
        }
        if (s.out) continue;
        s.lift.step(dt);
        s.part.step(dt);
        s.down.step(dt);
        place(s);
      }
      if (!mine.root.visible) return;
      const { focal, safe, w } = o.size();
      const px = handSize();
      up.set(0, 1, 0).applyQuaternion(o.camera.quaternion);
      right.set(1, 0, 0).applyQuaternion(o.camera.quaternion);
      const tall = (px * SLIP.h) / SLIP.w;
      if (mode === "held") {
        // above the finger, never out of the picture
        const cx = clamp(grab.x, px * 0.62 + 6, w - px * 0.62 - 6);
        const cy = clamp(grab.y - tall * 0.27, safe.y + tall / 2, safe.y + safe.h + tall * 0.3);
        under(cx, cy, DEPTH, v);
        at.to(v.x, v.y, v.z);
        at.tune(mix(3.4, 9, clamp(toCam.x)), mix(0.8, 1, clamp(toCam.x)));
        size.to = ((px / focal) * DEPTH) / SLIP.w;
        toCam.to = 1;
      } else if (mode === "rest") {
        const big = peeking ? 1.06 : 0.92;
        const bob = o.calm ? 0 : Math.sin(t * 1.7) * 5;
        under(safe.x + safe.w / 2, safe.y + safe.h * 0.5 + bob, DEPTH, v);
        at.to(v.x, v.y, v.z);
        size.to = (((px * big) / focal) * DEPTH) / SLIP.w;
        toCam.to = 1;
      } else if (mode === "stow") {
        stowAt += dt;
        const to = stowTo!();
        at.tune(3, 1);
        at.to(to.x, to.y, to.z);
        size.freq = 3;
        size.to = 0.32;
        const near = v.set(at.x.x, at.y.x, at.z.x).distanceTo(to) < 0.22;
        if (near || stowAt > 0.7 || o.calm) {
          mine.root.visible = false;
          shade.visible = false;
          const f = stowed;
          stowed = null;
          mode = "none";
          size.freq = 3.4;
          f?.();
          return;
        }
      }
      if (o.calm) {
        at.set(at.x.to, at.y.to, at.z.to);
        size.set(size.to);
        toCam.set(1);
        face.set(face.to);
        swing.set(0);
      }
      at.step(dt);
      size.step(dt);
      toCam.step(dt);
      face.step(dt);
      swing.step(dt);
      const { root } = mine;
      root.position.set(at.x.x, at.y.x, at.z.x);
      root.scale.setScalar(Math.max(0.01, size.x));
      q.copy(from).slerp(o.camera.quaternion, clamp(toCam.x));
      e.set(0, face.x * Math.PI, clamp(swing.x, -0.5, 0.5));
      q2.setFromEuler(e);
      root.quaternion.copy(q).multiply(q2);
      // its shadow over the room behind it
      shade.visible = mode === "held" || mode === "rest";
      (shade.material as THREE.MeshBasicMaterial).opacity = 0.62 * clamp(toCam.x);
      shade.position.copy(root.position).addScaledVector(o.camera.getWorldDirection(v2), 0.5);
      shade.quaternion.copy(o.camera.quaternion);
      shade.scale.set(size.x * SLIP.w * 3.6, size.x * SLIP.h * 1.5, 1);
    },
  };
}
