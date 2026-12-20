import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  Scene,
  SRGBColorSpace,
  Vector3,
} from "three";
import type { BuildingIn } from "./main";

// A city's houses and hotel as little models standing on its space, facing out to the table's edge:
// green houses with a darker roof, a door and a lit window; a coral hotel of three lit floors with its
// owner's colour on the sign. They come up out of the board as they're built (overshooting, then
// settling), sink back when sold, and jump when rent is paid there.
const HOUSE = { w: 11, h: 9, d: 10, roof: 7 };
const LOT = { out: 4, scale: 1.75 };
const HOTEL = { w: 20, h: 26, d: 14 };
function roof() {
  // (a triangular prism: the roof's gable, along x)
  const prism = new BufferGeometry();
  const hw = HOUSE.w / 2 + 0.8;
  const hd = HOUSE.d / 2 + 0.6;
  const r = HOUSE.roof;
  const p = [
    [-hw, 0, -hd],
    [hw, 0, -hd],
    [0, r, -hd],
    [-hw, 0, hd],
    [0, r, hd],
    [hw, 0, hd],
    // the two slopes
    [-hw, 0, -hd],
    [0, r, -hd],
    [0, r, hd],
    [-hw, 0, -hd],
    [0, r, hd],
    [-hw, 0, hd],
    [hw, 0, -hd],
    [hw, 0, hd],
    [0, r, hd],
    [hw, 0, -hd],
    [0, r, hd],
    [0, r, -hd],
  ].flat();
  // (each face wound to face out)
  for (let i = 0; i < p.length; i += 9)
    for (let k = 0; k < 3; k++)
      [p[i + 3 + k], p[i + 6 + k]] = [p[i + 6 + k], p[i + 3 + k]];
  prism.setAttribute("position", new BufferAttribute(new Float32Array(p), 3));
  prism.computeVertexNormals();
  return prism;
}
// The same 128 x 160 window painting, also available without a DOM.
function windows() {
  const pixels = new Uint8Array(128 * 160 * 4);
  function rect(x: number, y: number, w: number, h: number, rgb: number) {
    for (let row = y; row < y + h; row++) {
      let j = ((159 - row) * 128 + x) * 4;
      for (let i = 0; i < w; i++) {
        pixels[j++] = rgb >> 16;
        pixels[j++] = rgb >> 8;
        pixels[j++] = rgb;
        pixels[j++] = 255;
      }
    }
  }
  rect(0, 0, 128, 160, 0xff8a6b);
  for (let f = 1; f < 3; f++) rect(0, f * 53 - 2, 128, 4, 0xcf6249);
  for (let f = 0; f < 3; f++)
    for (let i = 0; i < 4; i++)
      rect(
        12 + i * 28,
        14 + f * 53,
        18,
        24,
        (f + i) % 3 === 0 ? 0xffd58a : 0xffe9c4,
      );
  const map = new DataTexture(pixels, 128, 160);
  map.colorSpace = SRGBColorSpace;
  map.generateMipmaps = true;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.needsUpdate = true;
  return map;
}

// Bake the parts into one triangle list. Each face carries its own paint,
// roughness and glow. Only the sign takes its paint from the instance.
/** How much of its glow a building shows (0 to 1) when the room's lamp is `night` on (0 by day, 1 at
 * night): each comes on at its own moment across the dusk, from its place round the ring (`u`: 0 at
 * the Departure space, to 1 all the way round), so a street lights up along itself; a hotel's
 * windows (`late`) a little after its sign. The buildings' program does this same sum. */
export function glowAt(night: number, u: number, late = false): number {
  const t0 = 0.1 + 0.5 * u + (late ? 0.08 : 0);
  const x = Math.max(0, Math.min(1, (night - t0) / 0.12));
  return x * x * (3 - 2 * x);
}
/** Lit, a window is this many times as bright as its paint says. */
const LIT = 1.8;

function buildings(hotel: boolean, capacity: number, night: { value: number }) {
  const positions: number[] = [],
    normals: number[] = [],
    uv: number[] = [];
  const colors: number[] = [],
    finish: number[] = [];
  const box = new BoxGeometry().toNonIndexed();
  const color = new Color();
  type XYZ = [number, number, number];
  function part(
    [w, h, d]: XYZ,
    [x, y, z]: XYZ,
    paint: number,
    roughness: number,
    glow = 0,
    kind?: "roof" | "body" | "sign",
  ) {
    const a = (kind === "roof" ? roof() : box).attributes;
    for (let i = 0; i < a.position.count; i++) {
      positions.push(
        x + w * a.position.getX(i),
        y + h * a.position.getY(i),
        z + d * a.position.getZ(i),
      );
      const ny = a.normal.getY(i),
        nz = a.normal.getZ(i);
      normals.push(a.normal.getX(i), ny, nz);
      uv.push(a.uv?.getX(i) ?? 0, a.uv?.getY(i) ?? 0);
      const facade = kind === "body" && nz !== 0;
      const cap = kind === "body" && ny !== 0;
      color.setHex(cap ? 0x9e4636 : facade ? 0xffffff : paint);
      colors.push(color.r, color.g, color.b);
      // The third component selects the window texture (+1), owner (-1) or plain paint (0).
      finish.push(
        cap ? 0.55 : roughness,
        facade ? 0.35 : glow,
        facade ? 1 : kind === "sign" ? -1 : 0,
      );
    }
  }
  if (hotel) {
    const { w, h, d } = HOTEL;
    part([w, h, d], [0, h / 2, 0], 0xff8a6b, 0.5, 0, "body");
    part([w + 1.6, 2, d + 1.6], [0, h + 1, 0], 0x9e4636, 0.55);
    part([w * 0.7, 5, 1.2], [0, h + 5, d / 2 - 1], 0xffffff, 0.4, 0.25, "sign");
  } else {
    const { w, h, d } = HOUSE;
    part([w, h, d], [0, h / 2, 0], 0x5fc48a, 0.55);
    part([1, 1, 1], [0, h, 0], 0x2c6e4c, 0.6, 0, "roof");
    part([2.6, 4.8, 0.4], [-2.2, 2.4, d / 2 + 0.15], 0x1f3b2c, 0.8);
    part([2.6, 2.4, 0.4], [2.4, 5, d / 2 + 0.15], 0xffe9c4, 0.4, 0.9);
    // (windows on the other three walls too: at night a house shows a lit one from anywhere round the table)
    part([2.6, 2.4, 0.4], [-2.6, 5, -d / 2 - 0.15], 0xffe9c4, 0.4, 0.9);
    part([2.6, 2.4, 0.4], [2.6, 5, -d / 2 - 0.15], 0xffe9c4, 0.4, 0.9);
    part([0.4, 2.4, 2.8], [w / 2 + 0.15, 5, 0], 0xffe9c4, 0.4, 0.9);
    part([0.4, 2.4, 2.8], [-w / 2 - 0.15, 5, 0], 0xffe9c4, 0.4, 0.9);
  }
  const geometry = new BufferGeometry();
  for (const [key, values] of Object.entries({
    position: positions,
    normal: normals,
    uv,
    color: colors,
    finish,
  }))
    geometry.setAttribute(
      key,
      new BufferAttribute(new Float32Array(values), key === "uv" ? 2 : 3),
    );
  const material = new MeshStandardMaterial({
    vertexColors: true,
    map: hotel ? windows() : null,
    emissive: 0xffcf87,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.night = night;
    shader.vertexShader =
      "attribute vec3 finish; uniform float night; varying vec3 vFinish; varying float vLit;\n" +
      shader.vertexShader.replace(
        "#include <color_vertex>",
        `
        vFinish = finish;
        #ifdef USE_INSTANCING
          // (glowAt: where this building stands round the ring, from the Departure space)
          vec2 at = instanceMatrix[3].xz;
          float t0 = 0.1 + 0.5 * fract(atan(at.x, -at.y) / 6.2831853 + 0.5) + (finish.z > 0.5 ? 0.08 : 0.0);
          vLit = smoothstep(t0, t0 + 0.12, night) * ${LIT.toFixed(1)};
        #else
          vLit = 0.0;
        #endif
        vColor = vec4(color, 1.0);
        #ifdef USE_INSTANCING_COLOR
          if (finish.z < 0.0) vColor.rgb *= instanceColor.rgb;
        #endif`,
      );
    shader.fragmentShader =
      "varying vec3 vFinish; varying float vLit;\n" +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
        #ifdef USE_MAP
          if (vFinish.z > 0.5) diffuseColor *= texture2D(map, vMapUv);
        #endif`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          "float roughnessFactor = vFinish.x;",
        )
        .replace(
          "#include <emissivemap_fragment>",
          `
        #ifdef USE_MAP
          totalEmissiveRadiance = diffuseColor.rgb * vFinish.y * vLit;
        #else
          totalEmissiveRadiance *= vFinish.y * vLit;
        #endif`,
        );
  };
  const mesh = new InstancedMesh(geometry, material, capacity);
  if (hotel) mesh.setColorAt(0, new Color());
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}

const rise = (t: number) => {
  // up out of the board in 0.45 s, past its height, and back: an ease out with overshoot
  if (t >= 1) return 1;
  if (t <= 0) return 0;
  const c = 2.2;
  const u = t - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
};
const CITIES = 22;
const MOTES = 10;
const PARTS_PER_LOT = 8;

// All puffs share one draw, including when their ages (and opacities) differ.
class Dust {
  private puffs = Array.from({ length: 8 }, () => ({
    born: -Infinity,
    bits: Array.from({ length: MOTES }, () => ({
      position: new Vector3(),
      velocity: new Vector3(),
      size: 0,
    })),
  }));
  private matrix = new Matrix4();
  private alpha = new InstancedBufferAttribute(
    new Float32Array(this.puffs.length * MOTES),
    1,
  );
  mesh = new InstancedMesh(
    new BoxGeometry(),
    new MeshBasicMaterial({
      color: "#f1e6cf",
      transparent: true,
      depthWrite: false,
    }),
    this.alpha.count,
  );

  constructor() {
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.geometry.setAttribute("fade", this.alpha);
    this.mesh.material.onBeforeCompile = (shader) => {
      shader.vertexShader =
        "attribute float fade; varying float vFade;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvFade = fade;",
        );
      shader.fragmentShader =
        "varying float vFade;\n" +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          "diffuseColor.a *= vFade;\n#include <opaque_fragment>",
        );
    };
  }

  puff(base: Vector3, at: number) {
    // Reuse a free slot, or the oldest puff if the board changes all at once.
    let puff = this.puffs[0];
    for (const p of this.puffs) if (p.born < puff.born) puff = p;
    puff.born = at;
    for (let i = 0; i < MOTES; i++) {
      const bit = puff.bits[i];
      bit.size = 1.2 + Math.random() * 1.6;
      const a = (i / MOTES) * Math.PI * 2 + Math.random() * 0.5;
      bit.position.set(Math.cos(a) * 8, 1, Math.sin(a) * 8).add(base);
      bit.velocity.set(
        Math.cos(a) * (30 + Math.random() * 30),
        55 + Math.random() * 45,
        Math.sin(a) * (30 + Math.random() * 30),
      );
    }
  }

  update(now: number, dt: number) {
    let n = 0;
    for (const puff of this.puffs) {
      const age = (now - puff.born) / 1000;
      if (age < 0 || age > 0.7) continue;
      for (const { position, velocity, size } of puff.bits) {
        velocity.y -= 260 * dt;
        position.addScaledVector(velocity, dt);
        if (position.y < 0.5) position.y = 0.5;
        this.mesh.setMatrixAt(
          n,
          this.matrix.makeScale(size, size, size).setPosition(position),
        );
        this.alpha.setX(n++, 0.9 * (1 - age / 0.7));
      }
    }
    this.mesh.count = n;
    if (n) this.mesh.instanceMatrix.needsUpdate = this.alpha.needsUpdate = true;
  }
}

function part() {
  return {
    x: 0,
    born: 0,
    dying: 0,
    hotel: false,
    color: new Color(),
    slot: -1,
    up: -1,
    jump: -1,
  };
}
type Part = ReturnType<typeof part>;
class Lot {
  group = new Object3D();
  n = 0;
  owner: string | null = null;
  parts: Part[] = [];
  // Room for two overlapping rows during a change of hands.
  free = Array.from({ length: PARTS_PER_LOT }, part);
  bounce = -1;
  rent = false;
  seen = false;
}

export class Town {
  lots = new Map<number, Lot>();
  private free = Array.from({ length: CITIES }, () => new Lot());
  /** How far on the room's lamp is (0 by day, 1 at night): the windows glow with it (glowAt). */
  private dark = { value: 0 };
  houses = buildings(false, CITIES * PARTS_PER_LOT, this.dark);
  hotels = buildings(true, CITIES * PARTS_PER_LOT, this.dark);
  dust = new Dust();
  sent = 0;
  private first = true;
  private matrix = new Matrix4();
  private position = new Vector3();

  constructor(scene: Scene) {
    scene.add(this.houses, this.hotels, this.dust.mesh);
  }

  /** The room's lamp (room.ts): one number, no upload. */
  night(lamp: number): void {
    this.dark.value = lamp;
  }
  get lamp(): number {
    return this.dark.value;
  }

  update(list: BuildingIn[], now: number, dt: number) {
    this.dust.update(now, dt);
    for (const lot of this.lots.values()) lot.seen = false;
    for (const b of list) {
      let lot = this.lots.get(b.at);
      if (!lot) {
        lot = this.free.pop()!;
        const group = lot.group;
        group.position.set(
          b.x + Math.sin(b.angle) * LOT.out,
          0,
          b.y - Math.cos(b.angle) * LOT.out,
        );
        group.scale.setScalar(LOT.scale);
        group.rotation.y = Math.atan2(Math.sin(b.angle), -Math.cos(b.angle));
        group.updateMatrix();
        lot.owner = b.owner;
        lot.bounce = -1;
        lot.rent = false;
        this.lots.set(b.at, lot);
      }
      lot.seen = true;
      this.build(lot, b.n, b.owner, now);
      if (b.rent && !lot.rent) lot.bounce = now;
      lot.rent = b.rent;
    }
    this.first = false;
    let houses = 0,
      hotels = 0;
    let houseMoved = false,
      hotelMoved = false,
      painted = false;
    for (const [at, lot] of this.lots) {
      if (!lot.seen) this.build(lot, 0, lot.owner, now);
      const jump =
        lot.bounce >= 0 && now - lot.bounce < 420
          ? Math.sin(((now - lot.bounce) / 420) * Math.PI)
          : 0;
      let count = 0;
      for (const p of lot.parts) {
        if (p.dying && now - p.dying > 450) {
          lot.free.push(p);
          continue;
        }
        lot.parts[count++] = p;
        const up = p.dying
          ? 1 - Math.min(1, (now - p.dying) / 450)
          : rise(Math.min(1, (now - p.born) / 450));
        if (up <= 0.002) {
          p.slot = -1;
          continue;
        }
        // Pack visible instances. A neighbour leaving can change our slot
        // even when the building itself is at rest.
        const slot = p.hotel ? hotels++ : houses++;
        if (slot === p.slot && up === p.up && jump === p.jump) continue;
        if (p.hotel && slot !== p.slot) {
          this.hotels.setColorAt(slot, p.color);
          painted = true;
        }
        p.slot = slot;
        p.up = up;
        p.jump = jump;
        this.matrix
          .makeScale(
            1 + 0.08 * jump,
            Math.max(0.001, up) * (1 + 0.18 * jump),
            1 + 0.08 * jump,
          )
          .setPosition(p.x, 0, 0)
          .premultiply(lot.group.matrix);
        (p.hotel ? this.hotels : this.houses).setMatrixAt(slot, this.matrix);
        if (p.hotel) hotelMoved = true;
        else houseMoved = true;
      }
      lot.parts.length = count;
      if (!count && !lot.n) {
        this.lots.delete(at);
        this.free.push(lot);
      }
    }
    this.houses.count = houses;
    this.hotels.count = hotels;
    if (houseMoved) this.houses.instanceMatrix.needsUpdate = true;
    if (hotelMoved) this.hotels.instanceMatrix.needsUpdate = true;
    if (painted) this.hotels.instanceColor!.needsUpdate = true;
    if (houseMoved || hotelMoved) this.sent++;
  }

  private build(lot: Lot, n: number, owner: string | null, now: number) {
    if (n === lot.n && owner === lot.owner) return;
    const hotel = n >= 5;
    const target = hotel ? 1 : n;
    const gap = n <= 3 ? 18.6 : 15;
    let kept = 0;
    for (const p of lot.parts) {
      if (p.dying) continue;
      if (p.hotel !== hotel || owner !== lot.owner || kept >= target) {
        p.dying = now || Number.EPSILON; // zero means still standing
      } else {
        p.x = (kept++ - (target - 1) / 2) * gap;
        p.slot = -1;
      }
    }
    for (let i = kept; i < target; i++) {
      // If another sale interrupts two overlapping rows, reclaim the oldest departure.
      const p = lot.free.pop() ?? lot.parts.shift()!;
      p.hotel = hotel;
      p.x = (i - (target - 1) / 2) * gap;
      p.born = this.first ? -Infinity : now + (i - kept) * 140;
      p.dying = 0;
      p.slot = -1;
      if (hotel) p.color.set(owner ?? "#f1e6cf");
      lot.parts.push(p);
      if (!this.first)
        this.dust.puff(
          this.position.set(p.x, 0, 0).applyMatrix4(lot.group.matrix),
          p.born,
        );
    }
    lot.n = n;
    lot.owner = owner;
  }
}
