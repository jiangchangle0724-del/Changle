import * as THREE from "three";
import { FACE_COLS, FACE_ROWS, FACES, faceSheet, type Face } from "./faces";
import type { Parts, Rig } from "./figure";
import { SKIN, type Look } from "./looks";
import type { Festive } from "../season";
import { HAIRS, SLOT, SLOTS, cone, santa, type Hair } from "./shapes";

/**
 * Draws everybody. The figures (figure.ts) are skeletons that are never drawn themselves; every
 * frame each hands over where its parts are, and all the left and right arms of everyone go to the
 * screen in one draw call, all the shoes in another, and so on: fifteen people cost what one does,
 * and the water can mirror them for the same again.
 *
 * Whose arm it is says a number on each copy; the colours are read from that person's row of a small
 * table (SLOT in shapes.ts: skin, shirt, trim...). The faces are one sheet of drawings, and which one
 * someone wears is a number too.
 */

/** The most people at once: fifteen players and a few over. */
export const CREW = 20;

export type Crew = {
  group: THREE.Group;
  /** One person's colours (`row`: their number in the table). */
  paint(row: number, look: Look): void;
  /** Light the screen of someone's phone (0 to 1), in this colour. */
  screen(row: number, color: THREE.Color, glow: number): void;
  begin(): void;
  put(rig: Rig, row: number, hair: number, face: Face, phone: boolean): void;
  /** The season's hat on a head (its middle at `head`), in the colours of somebody's row of the table. */
  hat(head: THREE.Matrix4, row: number): void;
  /** Where this hairstyle's hanging part is fixed, from the head's middle (null: it has none). */
  pivot(hair: number): [number, number, number] | null;
  end(): void;
  /** The light from behind that outlines everyone, and how much the faces' ink takes of the room's light. */
  light(rim: THREE.Color, faces: number): void;
  dispose(): void;
};

type Batch = { mesh: THREE.InstancedMesh; row: THREE.InstancedBufferAttribute; n: number; extra?: THREE.InstancedBufferAttribute };

export function makeCrew(parts: Parts, festive: Festive = null): Crew {
  const group = new THREE.Group();
  // ---- the colour table: a row a person, a column a colour; the last number is how much it glows
  const data = new Uint8Array(SLOTS * CREW * 4);
  const table = new THREE.DataTexture(data, SLOTS, CREW, THREE.RGBAFormat, THREE.UnsignedByteType);
  table.colorSpace = THREE.SRGBColorSpace;
  table.magFilter = table.minFilter = THREE.NearestFilter;
  table.needsUpdate = true;
  const tmp = new THREE.Color();
  const set = (row: number, slot: number, color: string | THREE.Color, glow = 0) => {
    tmp.set(color);
    // (the table is read as sRGB: the numbers go in as they'd be typed)
    const hex = tmp.getHex(THREE.SRGBColorSpace);
    const i = (row * SLOTS + slot) * 4;
    data[i] = (hex >> 16) & 255;
    data[i + 1] = (hex >> 8) & 255;
    data[i + 2] = hex & 255;
    data[i + 3] = Math.round(glow * 255);
    table.needsUpdate = true;
  };

  const rim = { value: new THREE.Color(0xffffff) };
  const cloth = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0 });
  cloth.onBeforeCompile = (s) => {
    s.uniforms.uTable = { value: table };
    s.uniforms.uRim = rim;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float slot;\nattribute float aRow;\nuniform sampler2D uTable;\nvarying vec4 vTint;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvTint = texelFetch(uTable, ivec2(int(slot + 0.5), int(aRow + 0.5)), 0);");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec4 vTint;\nuniform vec3 uRim;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= vTint.rgb;")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += vTint.rgb * vTint.a * 1.5;
        float edge = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
        // the light from behind: it catches the edges, the ones that face up most
        totalEmissiveRadiance += uRim * edge * edge * edge * (0.45 + 0.55 * saturate(normal.y + 0.35));`,
      );
  };
  cloth.customProgramCacheKey = () => "limbo-crew";

  const sheet = faceSheet();
  const ink = new THREE.MeshBasicMaterial({ map: sheet, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  ink.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aFace;")
      .replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>
        // (its own drawing on the sheet, a hair in from the edges so no neighbour's shows)
        vMapUv = (vec2(mod(aFace + 0.5, ${FACE_COLS}.0) - 0.5, ${FACE_ROWS - 1}.0 - floor((aFace + 0.5) / ${FACE_COLS}.0)) + 0.01 + uv * 0.98) / vec2(${FACE_COLS}.0, ${FACE_ROWS}.0);`,
      );
  };
  ink.customProgramCacheKey = () => "limbo-face";

  const batches: Batch[] = [];
  const batch = (g: THREE.BufferGeometry, max: number, m: THREE.Material, order = 0): Batch => {
    // (a copy of the shape for the crew: the numbers on the copies belong to it, not to the shape others measure)
    const own = g.clone();
    const row = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
    row.setUsage(THREE.DynamicDrawUsage);
    own.setAttribute("aRow", row);
    const mesh = new THREE.InstancedMesh(own, m, max);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.renderOrder = order;
    group.add(mesh);
    const b: Batch = { mesh, row, n: 0 };
    batches.push(b);
    return b;
  };
  const one = (g: THREE.BufferGeometry) => batch(g, CREW, cloth);
  const two = (g: THREE.BufferGeometry) => batch(g, CREW * 2, cloth);
  const by = {
    pelvis: one(parts.pelvis),
    chest: one(parts.chest),
    neck: one(parts.neck),
    head: one(parts.head),
    upperArm: two(parts.upperArm),
    forearm: two(parts.forearm),
    hand: two(parts.hand),
    thigh: two(parts.thigh),
    shin: two(parts.shin),
    foot: two(parts.foot),
    phone: one(parts.phone),
  };
  const faces = batch(parts.eyes, CREW, ink, 1);
  const faceNo = new THREE.InstancedBufferAttribute(new Float32Array(CREW), 1);
  faceNo.setUsage(THREE.DynamicDrawUsage);
  faces.mesh.geometry.setAttribute("aFace", faceNo);
  faces.extra = faceNo;
  // the hairstyles, each made the first time someone wears it
  const hairs: ({ on: Batch; tail: Batch | null; made: Hair } | undefined)[] = [];
  const hair = (i: number) => {
    const k = ((i % HAIRS.length) + HAIRS.length) % HAIRS.length;
    let h = hairs[k];
    if (!h) {
      const made = HAIRS[k]();
      h = { on: one(made.on), tail: made.tail ? one(made.tail) : null, made };
      hairs[k] = h;
    }
    return h;
  };
  let hats: Batch | null = null;
  const give = (b: Batch, m: THREE.Matrix4, row: number) => {
    if (b.n >= b.mesh.instanceMatrix.count) return;
    m.toArray(b.mesh.instanceMatrix.array, b.n * 16);
    (b.row.array as Float32Array)[b.n] = row;
    b.n++;
  };

  return {
    group,
    paint(row, look) {
      set(row, SLOT.skin, SKIN);
      set(row, SLOT.shirt, look.shirt);
      set(row, SLOT.trim, look.trim);
      set(row, SLOT.shorts, look.shorts);
      set(row, SLOT.hair, look.hairColor);
      set(row, SLOT.shoe, look.shoe);
      set(row, SLOT.white, "#f7f4ff");
      set(row, SLOT.hat, festive === "nye" ? "#ffcf4d" : "#e8304a");
      set(row, SLOT.glow, "#b6e83a", 1);
    },
    screen(row, color, glow) {
      set(row, SLOT.glow, color, glow);
    },
    begin() {
      for (const b of batches) b.n = 0;
    },
    put(rig, row, style, face, phone) {
      const { meshes } = rig;
      // (the order buildFigure made them in: figure.ts)
      give(by.pelvis, meshes[0].matrixWorld, row);
      give(by.chest, meshes[1].matrixWorld, row);
      give(by.neck, meshes[2].matrixWorld, row);
      give(by.head, meshes[3].matrixWorld, row);
      const h = hair(style);
      give(h.on, meshes[4].matrixWorld, row);
      if (h.tail) give(h.tail, rig.tail.matrixWorld, row);
      if (faces.n < CREW) (faceNo.array as Float32Array)[faces.n] = FACES[face];
      give(faces, meshes[5].matrixWorld, row);
      for (const k of [6, 12]) {
        give(by.upperArm, meshes[k].matrixWorld, row);
        give(by.forearm, meshes[k + 1].matrixWorld, row);
        give(by.hand, meshes[k + 2].matrixWorld, row);
        give(by.thigh, meshes[k + 3].matrixWorld, row);
        give(by.shin, meshes[k + 4].matrixWorld, row);
        give(by.foot, meshes[k + 5].matrixWorld, row);
      }
      if (phone) give(by.phone, meshes[18].matrixWorld, row);
    },
    hat(head, row) {
      hats ??= one(festive === "nye" ? cone() : santa());
      give(hats, head, row);
    },
    end() {
      for (const b of batches) {
        b.mesh.count = b.n;
        b.mesh.visible = b.n > 0;
        if (!b.n) continue;
        b.mesh.instanceMatrix.needsUpdate = true;
        b.row.needsUpdate = true;
        if (b.extra) b.extra.needsUpdate = true;
      }
    },
    pivot: (i) => hair(i).made.pivot ?? null,
    light(color, k) {
      rim.value.copy(color);
      ink.color.setScalar(k);
    },
    dispose() {
      for (const b of batches) {
        b.mesh.geometry.dispose();
        b.mesh.dispose();
      }
      for (const h of hairs) {
        h?.made.on.dispose();
        h?.made.tail?.dispose();
      }
      cloth.dispose();
      ink.dispose();
      sheet.dispose();
      table.dispose();
    },
  };
}
