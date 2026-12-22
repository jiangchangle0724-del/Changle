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
  pose: Pose & { /** one foot off the floor (0 to 1) */ foot?: number };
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

type One = { look: Look; d: Dumpling; seed: number; pieces: Piece[]; eyes: { e: THREE_NS.Object3D; cross: THREE_NS.Object3D }[]; flat: THREE_NS.Object3D; foot: THREE_NS.Object3D | null; worn: Prop | null };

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
  const batches = new Map<string, Batch>();
  const ones = new Map<string, One>();
  /** the pieces too small to throw a shadow worth having */
  const small = new Set<THREE_NS.BufferGeometry>([kit.geo.eye, kit.geo.glint, kit.geo.cheek, kit.geo.smile, kit.geo.mouth, kit.geo.tongue, kit.geo.pip, kit.geo.star, kit.geo.lens, line]);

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

  const seedOf = (id: string) => {
    let h = 17;
    for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return (h % 97) / 97;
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
    // the foot a pose can lift off the floor
    let foot: THREE_NS.Object3D | null = null;
    d.root.traverse((x) => {
      const m = x as THREE_NS.Mesh;
      if (m.isMesh && m.geometry === kit.geo.foot && m.position.x > 0) foot = m;
    });
    const face = eyes[0]?.e.parent;
    flat = new THREE.Mesh(line, kit.mat.ink);
    flat.userData.fz = "flat";
    flat.rotation.z = Math.PI / 2;
    flat.position.set(0, 0.462, 0.012);
    face?.add(flat);
    d.root.matrixAutoUpdate = false;
    return { look, d, seed, pieces: [], eyes, flat, foot, worn: null };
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
      if (o.foot) {
        const up = s.pose.foot ?? 0;
        o.foot.position.set(0.215 + 0.07 * up, 0.062 + 0.12 * up, 0.1 + 0.12 * up);
        if (up) o.foot.rotation.x = -0.55 * up;
      }
      o.flat.visible = stiff && s.eyes !== "open" && s.pose.open < 0.4;
      place(o, s);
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
      kit.dispose();
    },
  };
}
