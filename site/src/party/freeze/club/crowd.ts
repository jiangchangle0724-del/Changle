/**
 * 木头人蹦迪 · everyone on the floor (Dec 21): the site's 骰子团子 (dj/crowd/dumpling3d.ts builds one and
 * moves it), drawn all together. Each kind of piece (bodies, arms, eyes, hats…) is one batch for the
 * whole crowd, so fifteen of them cost a phone about as much as one; and each piece carries its own
 * colour, shine, and how much of it is wood, cracked or gold, which wood.ts turns into the picture.
 */
import type * as THREE_NS from "three";
import type { RoundedBoxGeometry as RoundedBox } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { makeDumpling, makeKit, type Dumpling } from "../../dj/crowd/dumpling3d";
import type { Pose, Prop } from "../../dj/crowd/moves";
import { bonesOf, seedOf, THICK, type At, type Rig } from "./statue";
import { WOOD_GLSL, type ClubUniforms } from "./wood";

type Three = typeof THREE_NS;

export type Look = { id: string; color: string; prop: Prop };

export type Eyes = "open" | "blank" | "cross";

/** How one of them is, this frame. */
export type Stand = {
  id: string;
  x: number;
  y: number;
  z: number;
  size: number;
  /** turned round where it stands */
  face: number;
  /** pushed over: how far (0 up, 1 flat on the floor) and which way (radians on the floor, 0 to the right) */
  fall: number;
  fallTo: number;
  pose: Pose;
  /** the shape its arms and legs make, and how far they are out of it (0: a 团子 on two stubs) */
  rig: Rig | null;
  limb: number;
  /** seconds, for its breath and blinks, and since the last frame (0: stopped dead) */
  t: number;
  dt: number;
  eyes: Eyes;
  /** wood of its own, whatever the room does (0 to 1), from the feet up */
  wood: number;
  crack: number;
  gold: number;
  /** a light in its hand */
  light: boolean;
  /** 1 lit as usual; the ones out watch from the dark */
  bright: number;
  asleep?: boolean;
};

/** which piece of a 团子 a mesh is, for what the wood does to it */
type Tag = "piece" | "glint" | "smile" | "mouth" | "cheek" | "cross" | "flat" | "eye";

type Piece = { mesh: THREE_NS.Mesh; tag: Tag; batch: Batch; own: number };

type Batch = {
  geo: THREE_NS.BufferGeometry;
  sheer: boolean;
  shadow: boolean;
  need: number;
  size: number;
  n: number;
  mesh: THREE_NS.InstancedMesh | null;
  mirror: THREE_NS.InstancedMesh | null;
  color: THREE_NS.InstancedBufferAttribute | null;
  surf: THREE_NS.InstancedBufferAttribute | null;
  state: THREE_NS.InstancedBufferAttribute | null;
};

type One = { look: Look; d: Dumpling; seed: number; pieces: Piece[]; eyes: { e: THREE_NS.Object3D; cross: THREE_NS.Object3D }[]; flat: THREE_NS.Object3D; /** all of it but the root: what squashes, and is lifted by its legs */ all: THREE_NS.Object3D; /** the stubs it dances with, and its shoes */ stubs: THREE_NS.Object3D[]; feet: THREE_NS.Object3D[]; worn: Prop | null };

/** The crowd's own part of three's standard material: colour and shine from the piece, and the wood. */
function patch(m: THREE_NS.MeshStandardMaterial, u: ClubUniforms, kind: "solid" | "sheer" | "mirror") {
  const mirror = kind === "mirror";
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
attribute vec3 iColor;
attribute vec4 iSurf;
attribute vec4 iState;
varying vec3 vFzC;
varying vec4 vFzS;
varying vec4 vFzT;
varying vec3 vFzL;
varying vec3 vFzW;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vFzC = iColor;
vFzS = iSurf;
vFzT = iState;
#ifdef USE_INSTANCING
vFzL = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
vFzW = (instanceMatrix * vec4(transformed, 1.0)).xyz;
#endif`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vFzC;
varying vec4 vFzS;
varying vec4 vFzT;
varying vec3 vFzL;
varying vec3 vFzW;
${WOOD_GLSL}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
vec2 fzAt = fzFront(vFzW);
float fzSeed = fract(vFzT.w);
// its own wood climbs from the feet (T.x), the room's comes across the floor
float fzWd = max(fzAt.x, smoothstep(0.0, 0.12, vFzT.x * 1.5 - vFzW.y * 0.9 - texture2D(uNoise, vFzL.xy * 0.5).r * 0.25));
fzWd = max(fzWd, step(0.995, vFzT.x));
vec2 fzG = fzGrain(vFzL * vec3(0.92, 0.7, 0.92), fzSeed);
// a wash of its own colour over the wood, so everyone is still themselves
vec3 fzWoodC = fzWoodColor(fzG.x, fzSeed);
float fzMax = max(vFzC.r, max(vFzC.g, vFzC.b));
float fzSat = (fzMax - min(vFzC.r, min(vFzC.g, vFzC.b))) / max(0.02, fzMax);
fzWoodC = mix(fzWoodC, vFzC * (dot(fzWoodC, vec3(0.3, 0.55, 0.15)) * 2.7 + 0.01), 0.6 * fzSat * (1.0 - vFzS.w));
// what was drawn in ink is burnt in
fzWoodC = mix(fzWoodC, vec3(0.032, 0.014, 0.007), vFzS.w);
float fzLit = step(0.9, vFzS.z);
vec3 fzBase = vFzC * (1.0 - 0.85 * fzLit);
float fzGold = vFzT.z;
vec3 fzGoldC = mix(vec3(1.0, 0.61, 0.11), vec3(0.70, 0.34, 0.03), fzG.x * 0.5);
diffuseColor.rgb = mix(mix(fzBase, fzWoodC, fzWd), mix(fzGoldC, vec3(0.10, 0.04, 0.01), vFzS.w), fzGold);
// cracks: the living colour shows through the shell
float fzCr = texture2D(uNoise, (vFzL.xy + vFzL.zz * vec2(0.71, 0.23)) * 0.36 + fzSeed * 5.0).b;
float fzLine = (1.0 - smoothstep(0.0, 0.05 + 0.13 * vFzT.y, fzCr)) * smoothstep(0.02, 0.2, vFzT.y) * fzWd;
fzLine *= smoothstep(1.02 - vFzT.y * 1.05, 1.25 - vFzT.y * 1.05, texture2D(uNoise, vFzL.xy * 0.31 + fzSeed).r + 0.35);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02, 0.008, 0.004), fzLine);
${kind === "sheer" ? "diffuseColor.rgb = vFzC * mix(1.0, 0.9, fzWd);" : ""}
${mirror ? "diffuseColor.rgb *= exp(-max(0.0, vFzW.y) * 1.15);" : ""}`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
roughnessFactor = mix(mix(vFzS.x, 0.6 - 0.16 * fzG.x, fzWd), 0.2 + 0.12 * fzG.x, fzGold);`,
      )
      .replace(
        "#include <metalnessmap_fragment>",
        `#include <metalnessmap_fragment>
metalnessFactor = mix(vFzS.y * (1.0 - fzWd), 0.52 * (1.0 - vFzS.w), fzGold);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
${mirror ? "" : "normal = fzRelief(-vViewPosition, normal, fzG.y * 0.0042 * max(fzWd, fzGold) + fzCr * 0.03 * fzLine, 1.0);"}`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
totalEmissiveRadiance = vFzC * vFzS.z * (1.0 - fzWd) * (1.0 - fzGold) * mix(0.35, 1.0, uPower);
totalEmissiveRadiance += vec3(1.0, 0.30, 0.04) * fzAt.y * 0.6;
totalEmissiveRadiance += vFzC * fzLine * 2.4 * vFzT.y;
totalEmissiveRadiance += vec3(0.30, 0.155, 0.02) * fzGold * (1.0 - vFzS.w) * (1.0 - 0.5 * fzG.x);
${mirror ? "totalEmissiveRadiance *= exp(-max(0.0, vFzW.y) * 1.15);" : ""}`,
      );
  };
  m.customProgramCacheKey = () => `fz-crowd-${kind}`;
  return m;
}

export type Crowd = ReturnType<typeof makeCrowd>;

export function makeCrowd(THREE: Three, RoundedBoxGeometry: typeof RoundedBox, u: ClubUniforms) {
  const kit = makeKit(THREE, RoundedBoxGeometry);
  const group = new THREE.Group();
  const mirror = new THREE.Group();
  mirror.scale.y = -1;
  const solid = patch(new THREE.MeshStandardMaterial({ roughness: 0.4 }), u, "solid");
  const sheer = patch(new THREE.MeshStandardMaterial({ roughness: 0.7, transparent: true, opacity: 0.42, depthWrite: false }), u, "sheer");
  const below = patch(new THREE.MeshStandardMaterial({ roughness: 0.5 }), u, "mirror");
  const line = new THREE.CapsuleGeometry(0.019, 0.085, 4, 10);
  // the arms and legs a statue has: a turned stick a bone long, a ball where two meet, a mitten and its
  // thumb, and what a selfie is taken with
  const shaft = new THREE.CylinderGeometry(THICK * 0.86, THICK, 1, 14, 1, true).translate(0, 0.5, 0);
  const joint = new THREE.SphereGeometry(THICK * 1.24, 14, 10);
  const mitt = new THREE.SphereGeometry(0.094, 16, 12);
  const thumb = new THREE.SphereGeometry(0.043, 10, 8);
  const slab = new RoundedBoxGeometry(0.15, 0.27, 0.03, 2, 0.014);
  const LIMBS: [geo: THREE_NS.BufferGeometry, each: number][] = [
    [shaft, 8],
    [joint, 8],
    [mitt, 2],
    [thumb, 2],
    [slab, 1],
  ];
  const batches = new Map<string, Batch>();
  const ones = new Map<string, One>();
  /** the pieces too small to throw a shadow worth having */
  const small = new Set<THREE_NS.BufferGeometry>([kit.geo.eye, kit.geo.glint, kit.geo.cheek, kit.geo.smile, kit.geo.mouth, kit.geo.tongue, kit.geo.pip, kit.geo.star, kit.geo.lens, line, thumb]);

  const batchFor = (geo: THREE_NS.BufferGeometry, isSheer: boolean) => {
    const key = `${geo.uuid}${isSheer ? "~" : ""}`;
    let b = batches.get(key);
    if (!b) {
      b = { geo, sheer: isSheer, shadow: !small.has(geo), need: 0, size: 0, n: 0, mesh: null, mirror: null, color: null, surf: null, state: null };
      batches.set(key, b);
    }
    return b;
  };
  const grow = (b: Batch) => {
    if (b.need <= b.size) return;
    const size = Math.max(4, Math.ceil(b.need * 1.3));
    if (b.mesh) {
      group.remove(b.mesh);
      b.mesh.geometry.dispose();
      b.mesh.dispose();
    }
    if (b.mirror) mirror.remove(b.mirror);
    // the shape's own numbers are shared; only what differs from one piece to the next is new
    const g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(b.geo.attributes)) g.setAttribute(name, a);
    g.setIndex(b.geo.index);
    const make = (k: number) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(size * k), k);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    b.color = make(3);
    b.surf = make(4);
    b.state = make(4);
    g.setAttribute("iColor", b.color);
    g.setAttribute("iSurf", b.surf);
    g.setAttribute("iState", b.state);
    b.mesh = new THREE.InstancedMesh(g, b.sheer ? sheer : solid, size);
    b.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    b.mesh.frustumCulled = false;
    b.mesh.castShadow = b.shadow;
    b.mesh.receiveShadow = !b.sheer;
    b.mesh.renderOrder = b.sheer ? 3 : 0;
    group.add(b.mesh);
    if (!b.sheer) {
      b.mirror = new THREE.InstancedMesh(g, below, size);
      b.mirror.instanceMatrix = b.mesh.instanceMatrix;
      b.mirror.frustumCulled = false;
      b.mirror.renderOrder = -2;
      mirror.add(b.mirror);
    }
    b.size = size;
  };

  const tagOf = (g: THREE_NS.BufferGeometry): Tag => {
    const k = kit.geo;
    return g === k.glint ? "glint" : g === k.eye ? "eye" : g === k.smile ? "smile" : g === k.mouth || g === k.tongue ? "mouth" : g === k.cheek ? "cheek" : "piece";
  };

  const harvest = (o: One) => {
    o.pieces = [];
    let i = 0;
    o.d.root.traverse((x) => {
      const m = x as THREE_NS.Mesh;
      if (!m.isMesh) return;
      const tag = (m.userData.fz as Tag | undefined) ?? tagOf(m.geometry);
      o.pieces.push({ mesh: m, tag, batch: batchFor(m.geometry, tag === "cheek"), own: (i++ * 0.37) % 1 });
    });
  };

  const make = (look: Look): One => {
    const seed = seedOf(look.id);
    const d = makeDumpling(kit, seed);
    // the faces only this game has: knocked over, its eyes are two crosses; as wood, its mouth is a line
    const eyes: One["eyes"] = [];
    let flat: THREE_NS.Object3D | null = null;
    d.root.traverse((x) => {
      const m = x as THREE_NS.Mesh;
      if (m.isMesh && m.geometry === kit.geo.eye && m.parent) eyes.push({ e: m.parent, cross: new THREE.Group() });
    });
    for (const { e, cross } of eyes) {
      const face = e.parent!;
      cross.position.copy(e.position);
      cross.position.z += 0.028;
      for (const s of [-1, 1]) {
        const bar = new THREE.Mesh(line, kit.mat.ink);
        bar.rotation.z = (Math.PI / 4) * s;
        bar.userData.fz = "cross";
        cross.add(bar);
      }
      face.add(cross);
    }
    const all = d.root.children[0];
    const stubs: THREE_NS.Object3D[] = [];
    const feet: THREE_NS.Object3D[] = [];
    d.root.traverse((x) => {
      const m = x as THREE_NS.Mesh;
      if (m.isMesh && m.geometry === kit.geo.foot) feet.push(m);
      if (m.isMesh && m.geometry === kit.geo.arm && m.parent) stubs.push(m.parent);
    });
    feet.sort((a, b) => a.position.x - b.position.x);
    const face = eyes[0]?.e.parent;
    flat = new THREE.Mesh(line, kit.mat.ink);
    flat.userData.fz = "flat";
    flat.rotation.z = Math.PI / 2;
    flat.position.set(0, 0.462, 0.012);
    face?.add(flat);
    d.root.matrixAutoUpdate = false;
    return { look, d, seed, pieces: [], eyes, flat, all, stubs, feet, worn: null };
  };

  const sync = (looks: Look[]) => {
    for (const [id, o] of ones)
      if (!looks.some((l) => l.id === id)) {
        o.d.dispose();
        ones.delete(id);
      }
    for (const look of looks) {
      let o = ones.get(look.id);
      if (!o) ones.set(look.id, (o = make(look)));
      o.look = look;
      o.d.setColor(look.color, false);
      if (o.worn !== look.prop || !o.pieces.length) {
        o.d.wear(look.prop);
        o.worn = look.prop;
        harvest(o);
      }
    }
    for (const b of batches.values()) b.need = 0;
    for (const o of ones.values()) for (const p of o.pieces) p.batch.need++;
    for (const [geo, each] of LIMBS) batchFor(geo, false).need += each * ones.size;
    for (const b of batches.values()) grow(b);
  };

  const at = new THREE.Matrix4();
  const spin = new THREE.Matrix4();
  const shift = new THREE.Matrix4();
  const axis = new THREE.Vector3();
  const color = new THREE.Color();
  /** the edge of the foot it goes over on, in its own heights */
  const EDGE = 0.46;

  const place = (o: One, s: Stand) => {
    const m = o.d.root.matrix;
    m.makeTranslation(s.x, s.y, s.z);
    if (s.fall !== 0) {
      const dx = Math.cos(s.fallTo);
      const dz = -Math.sin(s.fallTo);
      axis.set(dz, 0, -dx);
      m.multiply(shift.makeTranslation(dx * EDGE * s.size, 0, dz * EDGE * s.size));
      m.multiply(spin.makeRotationAxis(axis, (s.fall * Math.PI) / 2));
      m.multiply(shift.makeTranslation(-dx * EDGE * s.size, 0, -dz * EDGE * s.size));
    }
    m.multiply(at.makeRotationY(s.face));
    m.multiply(at.makeScale(s.size, s.size, s.size));
    o.d.root.matrixWorldNeedsUpdate = true;
    o.d.root.updateMatrixWorld(true);
  };

  const shown = (x: THREE_NS.Object3D, root: THREE_NS.Object3D) => {
    for (let o: THREE_NS.Object3D | null = x; o && o !== root; o = o.parent) if (!o.visible) return false;
    return true;
  };

  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  const way = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const quat = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const here = new THREE.Matrix4();
  const base = new THREE.Matrix4();
  const ownWood = new THREE.Color();
  const deep = new THREE.Color(0x3a1e10);
  /** One piece of an arm or a leg, where `here` says, in this colour. */
  const lay = (geo: THREE_NS.BufferGeometry, o: One, s: Stand, c: THREE_NS.Color, own: number, ink = 0) => {
    const b = batches.get(geo.uuid);
    if (!b?.mesh || b.n >= b.size) return;
    const i = b.n++;
    b.mesh.setMatrixAt(i, here.premultiply(base));
    b.color!.setXYZ(i, c.r * s.bright, c.g * s.bright, c.b * s.bright);
    b.surf!.setXYZW(i, 0.42, 0, 0.13 * (1 - ink), ink);
    b.state!.setXYZW(i, s.wood, s.crack, s.gold, (o.seed + own) % 1);
  };
  const set = (p: At, v: THREE_NS.Vector3) => v.set(p[0], p[1], p[2]);
  /** The arms and legs it has while it's a statue. `fat`: they come out thin, and fill. */
  const stick = (o: One, s: Stand, bones: ReturnType<typeof bonesOf>, fat: number) => {
    // (up with the body when it jumps)
    base.copy(o.d.root.matrix).multiply(shift.makeTranslation(s.pose.x, s.pose.y, 0));
    ownWood.copy(o.d.skin.color);
    const ball = color.copy(ownWood).lerp(deep, 0.3);
    let own = 0.11;
    const all = [...bones.arms, ...bones.legs];
    all.forEach((l, n) => {
      const arm = n < 2;
      for (let i = 0; i < 2; i++) {
        set(l[i], from);
        way.subVectors(set(l[i + 1], to), from);
        const long = way.length();
        if (long < 0.004) continue;
        quat.setFromUnitVectors(UP, way.divideScalar(long));
        const thick = fat * (arm ? 1 : 1.12);
        here.compose(from, quat, size.set(thick, long, thick));
        lay(shaft, o, s, ownWood, (own += 0.17));
        here.compose(from, quat, size.setScalar(thick * (i ? 1 : 1.1)));
        lay(joint, o, s, ball, own);
      }
      set(l[2], to);
      if (arm) {
        // a mitten, its thumb towards the head
        here.compose(to, quat, size.set(fat * 0.92, fat * 1.12, fat * 0.8));
        lay(mitt, o, s, ownWood, own);
        const side = n ? -1 : 1;
        from.set(side * 0.082 * fat, 0.022 * fat, 0.03 * fat).applyQuaternion(quat).add(to);
        here.compose(from, quat, size.setScalar(fat));
        lay(thumb, o, s, ownWood, own);
        if (n && s.rig?.phone) {
          from.set(0.02, 0.1, 0.05).multiplyScalar(fat).add(to);
          here.compose(from, quat.identity(), size.setScalar(fat));
          lay(slab, o, s, kit.mat.dark.color, own, 1);
        }
      } else {
        // the shoe it dances in, flat under a leg it stands on, following one that's off the floor
        const f = o.feet[n - 2];
        const off = Math.min(1, Math.max(0, (to.y - 0.085) * 9));
        f.matrixWorld.compose(from.set(to.x + 0.01 * (n === 2 ? -1 : 1), to.y - 0.014, to.z + 0.055 * (1 - off * 0.4)), quat.identity(), size.set(0.82, 0.54, 1.02));
        if (off) f.matrixWorld.multiply(spin.makeRotationZ(-Math.atan2(way.x, -way.y) * 0.8 * off)).multiply(at.makeRotationX(0.5 * off));
        f.matrixWorld.premultiply(base);
      }
    });
  };

  /** Put everyone where they are this frame. */
  const draw = (stands: Stand[], woodAt: (x: number, y: number, z: number) => number) => {
    for (const b of batches.values()) b.n = 0;
    for (const s of stands) {
      const o = ones.get(s.id);
      if (!o) continue;
      const wood = Math.max(s.wood, woodAt(s.x, s.y + 0.5 * s.size, s.z));
      const stiff = wood > 0.5 || s.gold > 0.5;
      o.d.pose(s.pose, s.t, s.dt, !!s.asleep, s.light && !stiff);
      for (const { e, cross } of o.eyes) {
        cross.visible = s.eyes === "cross";
        e.visible = s.eyes !== "cross";
        // stopped dead: wide open, and nothing in them
        if (s.eyes === "blank") e.scale.set(1.06, 1.02, 1);
        else e.scale.x = 1;
      }
      // its arms and legs: the body goes up on them, and the stubs and shoes go where they end
      const k = s.rig ? s.limb : 0;
      const bones = s.rig && k > 0.01 ? bonesOf(s.rig, k) : null;
      for (const a of o.stubs) a.visible = !bones;
      if (bones) {
        o.all.position.y += bones.lift;
        o.all.scale.multiplyScalar(bones.body);
      }
      o.flat.visible = stiff && s.eyes !== "open" && s.pose.open < 0.4;
      place(o, s);
      if (bones) stick(o, s, bones, Math.min(1, k * 1.4));
      for (const p of o.pieces) {
        if (p.tag === "glint" && (stiff || s.eyes !== "open")) continue;
        if (p.tag === "smile" && o.flat.visible) continue;
        if (!shown(p.mesh, o.d.root)) continue;
        const b = p.batch;
        const i = b.n++;
        b.mesh!.setMatrixAt(i, p.mesh.matrixWorld);
        const m = p.mesh.material as THREE_NS.MeshStandardMaterial;
        const lit = !m.isMeshStandardMaterial;
        color.copy(m.color).multiplyScalar(s.bright);
        b.color!.setXYZ(i, color.r, color.g, color.b);
        const dark = m === kit.mat.ink || m === kit.mat.glass || m === kit.mat.dark || (m as unknown) === kit.mat.mouth;
        const skin = m === o.d.skin;
        b.surf!.setXYZW(i, lit ? 0.7 : m.roughness, lit ? 0 : m.metalness, lit ? (p.tag === "mouth" || p.tag === "cheek" ? 0.35 : 1) : skin ? 0.13 : (m.emissiveIntensity > 0 && m.emissive.getHex() ? 0.35 : 0), dark ? 1 : 0);
        b.state!.setXYZW(i, s.wood, s.crack, s.gold, (o.seed + p.own) % 1);
      }
    }
    for (const b of batches.values()) {
      if (!b.mesh) continue;
      b.mesh.count = b.n;
      b.mesh.visible = b.n > 0;
      if (b.mirror) {
        b.mirror.count = b.n;
        b.mirror.visible = b.n > 0;
      }
      b.mesh.instanceMatrix.needsUpdate = true;
      b.color!.needsUpdate = b.surf!.needsUpdate = b.state!.needsUpdate = true;
    }
  };

  return {
    group,
    mirror,
    sync,
    draw,
    seed: (id: string) => ones.get(id)?.seed ?? seedOf(id),
    dispose() {
      for (const o of ones.values()) o.d.dispose();
      ones.clear();
      for (const b of batches.values()) {
        b.mesh?.geometry.dispose();
        b.mesh?.dispose();
      }
      batches.clear();
      solid.dispose();
      sheer.dispose();
      below.dispose();
      line.dispose();
      for (const [geo] of LIMBS) geo.dispose();
      kit.dispose();
    },
  };
}
