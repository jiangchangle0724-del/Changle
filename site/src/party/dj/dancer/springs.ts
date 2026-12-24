/**
 * Her hair, hanging and swinging as she moves (Steve on Nov 18: "头发，看起来还有点僵硬…跳动时裙子和衣服的物理逻辑惯性").
 *
 * scripts/dj-dancer gathers it into sixteen locks, six joints each. A lock hangs: each joint is drawn to where it hung
 * when the hair was made, upright, however she leans, turned as her head is turned at its top and as her chest is lower
 * down; what it was doing carries it on; its length is kept; and it's kept off her head, neck, shoulders, arms, chest and
 * back. The dance sets her other bones first; these follow, a sixtieth of a second at a time.
 *
 * (Until Dec 23 each joint went on the way the one above it pointed: a lock pushed off a lifted shoulder stuck out from
 * there like a wing, or folded up on itself.)
 */
import * as THREE from "three";
import type { Field } from "./solid";

type V3 = [number, number, number];
/** The round shapes on her bones that hair is kept off (metres, from the bone). */
export type Round = { bone: string; a: V3; b?: V3; r: number };
/** One joint: where it starts and where its tip is from there, as she stands at rest; how near her own shape its tip may come. */
export type HairJoint = { name: string; at: V3; tail: V3; near: number };

export type Springs = {
  /** after the dance has posed her: her hair moves on `dt` seconds (her world matrices are worked out here) */
  update(root: THREE.Object3D, dt: number): void;
  /** the air round her from now on (m/s; alive.ts `breeze`) */
  air(wind: readonly [number, number, number]): void;
  /** hanging still again (a new model, or she was away) */
  reset(): void;
  /** everything it remembers moved by this much (she was put somewhere else, her hair with her) */
  shift(by: THREE.Vector3): void;
};

type Joint = {
  bone: THREE.Object3D;
  /** its tip from its start at rest: which way, and how far */
  way: THREE.Vector3;
  len: number;
  /** its tip at rest, from her chest's bone */
  lay: THREE.Vector3;
  cur: THREE.Vector3;
  prev: THREE.Vector3;
  near: number;
  /** how near each round shape its tip may come: its skin, or where it lay at rest if that was nearer */
  off: number[];
  /** it lies down her back */
  back: boolean;
};

const STEP = 1 / 60;
/** down a lock, joint by joint: how strongly it's drawn to where it hangs (a part of the way, each step), how much of its
 *  going is lost, how far its rest goes upright however her head leans, and how far it turns with her chest, not her head */
const PULL = [0.17, 0.12, 0.088, 0.068, 0.055, 0.047];
const DRAG = [0.34, 0.31, 0.29, 0.27, 0.255, 0.245];
const UPRIGHT = [0.4, 0.8, 1, 1, 1, 1];
const CHEST = [0, 0.12, 0.35, 0.65, 0.85, 0.95];
/** and how far it stays where it lay on her chest or her back, as she turns her head: hair lies on her, and doesn't slide freely */
const LIES = [0, 0.05, 0.18, 0.34, 0.45, 0.5];
/** no joint bends more than this from the one above it, nor swings further than this from how it hangs (their cosines), nor
 *  goes further than this in a step (metres); and how much of its going it loses lying on her */
const BEND = Math.cos(0.5);
const SWING = Math.cos(1.1);
const FASTEST = 0.05;
const RUB = 0.4;
/** what lies down her back stays behind her shoulders, this far behind her chest's bone (metres), from the height of her collarbones
 *  down (over her chest's bone: all of it, none of it). (Dec 24: when she turned her head a lock came round in front of her shoulder,
 *  couldn't get back over it, and lay across her throat like a scarf: in one picture of five.) */
const BEHIND = -0.03;
const LEVEL = [0.1, 0.15] as const;
/** how far the air takes a joint in a step (metres, for a metre a second of it): its ends most, its top not at all */
const BLOWN = [0, 0.0003, 0.001, 0.0018, 0.0025, 0.003];

const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _d = new THREE.Vector3();
const _n = new THREE.Vector3();
const _o = new THREE.Vector3();
const _p = new THREE.Vector3();
const _w = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _head = new THREE.Quaternion();
const _headUp = new THREE.Quaternion();
const _chestUp = new THREE.Quaternion();
const _hang = new THREE.Quaternion();
const _turn = new THREE.Quaternion();
const _up = new THREE.Quaternion();
const _c = new THREE.Vector3();
const _inv = new THREE.Matrix4();

/** where on the line a-b (or at a) a place is nearest */
function nearest(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3 | null, out: THREE.Vector3) {
  if (!b) return out.copy(a);
  out.subVectors(b, a);
  const l = out.lengthSq();
  const t = l > 1e-12 ? Math.min(1, Math.max(0, ((p.x - a.x) * out.x + (p.y - a.y) * out.y + (p.z - a.z) * out.z) / l)) : 0;
  return out.multiplyScalar(t).add(a);
}
/** a way (a unit vector) no further from another than `c` (the most's cosine) */
function within(way: THREE.Vector3, from: THREE.Vector3, c: number) {
  const x = way.dot(from);
  if (x >= c) return;
  way.addScaledVector(from, -x);
  const side = way.length();
  if (side > 1e-6) way.multiplyScalar(Math.sqrt(1 - c * c) / side);
  way.addScaledVector(from, c);
}
/** a turn, with only what of it turns her about the upright (from which way her right side points: nodding doesn't change it) */
function upright(q: THREE.Quaternion, out: THREE.Quaternion) {
  _a.set(1, 0, 0).applyQuaternion(q);
  return out.setFromAxisAngle(UP, Math.atan2(-_a.z, _a.x));
}

export function makeSprings(chains: HairJoint[][], round: Record<string, Round>, bones: Map<string, THREE.Object3D>, rest: Record<string, V3>, her: Field): Springs | null {
  const head = bones.get("Head");
  const chest = bones.get("Spine2");
  if (!head || !chest || !chains.length) return null;
  const shapes = Object.values(round)
    .filter((c) => bones.has(c.bone) && rest[c.bone])
    .map((c) => ({ bone: bones.get(c.bone)!, at: rest[c.bone], a: new THREE.Vector3(...c.a), b: c.b ? new THREE.Vector3(...c.b) : null, r: c.r, wa: new THREE.Vector3(), wb: new THREE.Vector3() }));
  const locks = chains.map((c) => ({
    root: new THREE.Vector3(...c[0].at).sub(new THREE.Vector3(...rest.Head)),
    joints: c.map((j): Joint => {
      const way = new THREE.Vector3(...j.tail);
      const len = way.length();
      const tip = new THREE.Vector3(...j.at).add(way);
      return {
        bone: bones.get(j.name)!,
        way: way.normalize(),
        len,
        lay: tip.clone().sub(new THREE.Vector3(...rest.Spine2)),
        cur: new THREE.Vector3(),
        prev: new THREE.Vector3(),
        near: j.near,
        off: shapes.map((s) => {
          const at = _o.set(...s.at);
          const d = nearest(tip, _a.copy(s.a).add(at), s.b ? _b.copy(s.b).add(at) : null, _p).distanceTo(tip);
          return Math.min(s.r, d - 0.001);
        }),
        back: tip.z - rest.Spine2[2] < -0.04 && tip.y - rest.Spine2[1] < 0.13,
      };
    }),
  }));
  let fresh = true;
  let left = 0;
  let time = 0;
  const wind = new THREE.Vector3();

  /** which way joint `k` hangs now, from which way it hung at rest */
  const hangs = (k: number) => _hang.copy(_head).slerp(_headUp, UPRIGHT[k] ?? 1).slerp(_chestUp, CHEST[k] ?? 1);
  /** a tip out of her, if it's in her; whether it was */
  const clear = (at: THREE.Vector3, j: Joint) => {
    let pushed = false;
    shapes.forEach((s, i) => {
      nearest(at, s.wa, s.b ? s.wb : null, _o);
      const d = _s.subVectors(at, _o).length();
      if (d >= j.off[i]) return;
      at.addScaledVector(d > 1e-6 ? _s.divideScalar(d) : _s.set(0, 0, 1), j.off[i] - d);
      pushed = true;
    });
    if (j.back) {
      _c.copy(at).applyMatrix4(_inv);
      const t = Math.min(1, Math.max(0, (LEVEL[1] - _c.y) / (LEVEL[1] - LEVEL[0])));
      const over = (_c.z - BEHIND) * t;
      if (over > 1e-4) {
        _c.z -= over;
        at.copy(_c.applyMatrix4(chest.matrixWorld));
        pushed = true;
      }
    }
    const deep = her.depth(at.x, at.y, at.z, j.near);
    if (deep > 0) {
      at.x += her.out[0] * deep;
      at.y += her.out[1] * deep;
      at.z += her.out[2] * deep;
      pushed = true;
    }
    return pushed;
  };
  /** the joints' bones set: each turned from how it hangs to where its tip is, and a little as its neighbours are (hair curves, it has no corners) */
  const turns = Array.from({ length: Math.max(...chains.map((c) => c.length)) }, () => new THREE.Quaternion());
  const pose = () => {
    for (const l of locks) {
      _p.copy(l.root).applyMatrix4(head.matrixWorld);
      l.joints.forEach((j, k) => {
        hangs(k);
        turns[k].setFromUnitVectors(_a.copy(j.way).applyQuaternion(_hang), _b.subVectors(j.cur, _p).normalize()).multiply(_hang);
        _p.copy(j.cur);
      });
      const n = l.joints.length;
      _p.copy(l.root).applyMatrix4(head.matrixWorld);
      _up.copy(_head);
      l.joints.forEach((j, k) => {
        _turn.copy(turns[k]);
        if (k + 1 < n) _turn.slerp(turns[k + 1], 0.25);
        _turn.slerp(_up, k ? 0.3 : 0.12);
        // (still out of her)
        _a.copy(j.way).applyQuaternion(_turn);
        _n.copy(_p).addScaledVector(_a, j.len);
        if (clear(_n, j)) {
          _turn.premultiply(_q.setFromUnitVectors(_a, _b.subVectors(_n, _p).normalize()));
          _n.copy(_p).addScaledVector(_b, j.len);
        }
        j.bone.quaternion.copy(_q.copy(_up).invert()).multiply(_turn).normalize();
        _up.copy(_turn);
        _p.copy(_n);
      });
    }
  };
  const step = () => {
    time += STEP;
    const blows = wind.lengthSq() > 0;
    for (const s of shapes) {
      s.wa.copy(s.a).applyMatrix4(s.bone.matrixWorld);
      if (s.b) s.wb.copy(s.b).applyMatrix4(s.bone.matrixWorld);
    }
    locks.forEach((l, li) => {
      _p.copy(l.root).applyMatrix4(head.matrixWorld);
      // (how the joint above is turned from how it hangs: the next bends no more than so far from that)
      _turn.identity();
      l.joints.forEach((j, k) => {
        _d.copy(j.way).applyQuaternion(hangs(k));
        _n.copy(_d).multiplyScalar(j.len).add(_p).lerp(_o.copy(j.lay).applyMatrix4(chest.matrixWorld), LIES[k] ?? 0.5);
        _d.subVectors(_n, _p).normalize();
        _n.copy(_d).multiplyScalar(j.len).add(_p);
        if (!fresh) {
          // carried on, and drawn to where it hangs
          _w.subVectors(j.cur, j.prev).multiplyScalar(1 - (DRAG[k] ?? 0.11)).clampLength(0, FASTEST);
          _n.sub(j.cur).multiplyScalar(PULL[k] ?? 0.023).add(_w).add(j.cur);
          // (the air takes each lock a little after the one beside it)
          if (blows) _n.addScaledVector(wind, (BLOWN[k] ?? 0.003) * (1 + 0.55 * Math.sin(time * 2.3 - li * 0.9 - k * 0.5) + 0.25 * Math.sin(time * 5.1 + li * 2.3)));
        }
        _n.sub(_p).setLength(j.len).add(_p);
        _w.copy(_n);
        _b.copy(_d).applyQuaternion(_turn);
        let on = false;
        for (let pass = 0; pass < 4; pass++) {
          const pushed = clear(_n, j);
          // its length, and no sharper a bend than hair lies in
          _s.subVectors(_n, _p).normalize();
          within(_s, _d, SWING);
          within(_s, _b, BEND);
          _n.copy(_p).addScaledVector(_s, j.len);
          on ||= pushed;
          if (!pushed) break;
        }
        // (where it was goes with what pushed it: being pushed isn't being thrown)
        if (fresh) j.prev.copy(_n);
        else {
          j.prev.copy(j.cur).add(_n).sub(_w);
          if (on) j.prev.lerp(_n, RUB);
        }
        j.cur.copy(_n);
        _turn.setFromUnitVectors(_d, _s.subVectors(_n, _p).normalize());
        _p.copy(_n);
      });
    });
    fresh = false;
  };

  return {
    update(root, dt) {
      root.updateMatrixWorld(true);
      her.bone(chest.matrixWorld.elements);
      _inv.copy(chest.matrixWorld).invert();
      head.matrixWorld.decompose(_s, _head, _w);
      chest.matrixWorld.decompose(_s, _q, _w);
      upright(_head, _headUp);
      upright(_q, _chestUp);
      // (a long gap, a tab put away: hanging again, rather than flung)
      if (!(dt > 0) || dt > 0.25) {
        fresh = true;
        left = 0;
      }
      left = Math.min(left + Math.max(0, Math.min(dt, 0.25)), STEP * 10);
      if (fresh) step();
      while (left >= STEP) {
        step();
        left -= STEP;
      }
      pose();
    },
    air(w) {
      wind.set(...w);
    },
    reset() {
      fresh = true;
    },
    shift(by) {
      for (const l of locks)
        for (const j of l.joints) {
          j.cur.add(by);
          j.prev.add(by);
        }
    },
  };
}
