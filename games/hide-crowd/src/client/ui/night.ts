// The lamps by night. Each place's file (tools/places) says where its lamps are and how they shine: what
// they throw on the place itself is baked into its points and its floor's picture, shadows and all; the
// people (and whatever else moves) are lit by the same lamps as they walk under them, worked out for each
// point in the shader. No light of three.js's own is added, so no shader is ever built mid-round. One set
// of values for the whole page: there is one arena at a time.
import * as THREE from "three";

/** the most lamps that light the people in a place */
export const LAMPS_MAX = 24;

export const night = {
  /** 0: every lamp off; 1: all on; between, one after another from the left */
  lampsOn: { value: 0 },
  /** 1, or less while the power's out (the transit hall's blackout) or the house lights are down (the theatre) */
  lampsPower: { value: 1 },
  /** a halo's size on the screen: the drawing's height in pixels over twice the tangent of half the camera's view */
  pointScale: { value: 1_000 },
  /** seconds, for the twinkling */
  nightTime: { value: 0 },
  lampAt: { value: Array.from({ length: LAMPS_MAX }, () => new THREE.Vector4(0, -100, 0, 1)) },
  lampColor: { value: Array.from({ length: LAMPS_MAX }, () => new THREE.Vector3()) },
  /** the floor's picture: from where to where (x, z, width, depth), and what its brightest point stands for */
  floorLight: { value: null as THREE.Texture | null },
  floorArea: { value: new THREE.Vector4(-15, -13, 30, 20) },
  floorBright: { value: 0 },
  /** how much of the sky's light the floor keeps by night: darker than the people on it, so they stand out and the lamps' pools show */
  floorKeeps: { value: 1 },
  /** the same for what stands round it, and for the view behind (its windows are its light) */
  setKeeps: { value: 1 },
  farKeeps: { value: 1 }
};

export interface PlaceLamp {
  at: readonly [number, number, number];
  color: readonly [number, number, number];
  reach: number;
}

/** the last lamp is the winner's: a spotlight on the middle of the ring (`setSpotlight`) */
const SPOTLIGHT = LAMPS_MAX - 1;

export function setSpotlight(x: number, z: number, strength: number): void {
  night.lampAt.value[SPOTLIGHT].set(x + 0.6, 4.1, z + 2.6, 8.5);
  night.lampColor.value[SPOTLIGHT].set(1, 0.86, 0.68).multiplyScalar(strength);
}

export function setLamps(lamps: readonly PlaceLamp[]): void {
  setSpotlight(0, 0, 0);
  for (let index = 0; index < SPOTLIGHT; index++) {
    const lamp = lamps[index];
    night.lampAt.value[index].set(lamp?.at[0] ?? 0, lamp?.at[1] ?? -100, lamp?.at[2] ?? 0, lamp?.reach ?? 1);
    night.lampColor.value[index].set(...((lamp?.color as [number, number, number] | undefined) ?? [0, 0, 0]));
  }
}

/** Whether the lamp over a point x across the place is on yet: they come on from the left, each with a quick fade. */
export const LAMP_WAVE = `
uniform float lampsOn;
uniform float lampsPower;
float lampWave(float x) {
  float turn = 0.06 + 0.66 * clamp(x / 34.0 + 0.5, 0.0, 1.0);
  return smoothstep(turn, turn + 0.16, lampsOn) * lampsPower;
}`;

/** What the lamps throw on a point (the same sums as tools/places/bake.c, a little softer round the edges). */
const LAMPS_ON = `
uniform vec4 lampAt[${LAMPS_MAX}];
uniform vec3 lampColor[${LAMPS_MAX}];
vec3 lampsOnPoint(vec3 p, vec3 n) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < ${LAMPS_MAX}; i++) {
    vec3 to = lampAt[i].xyz - p;
    float far = length(to);
    float x = far / lampAt[i].w;
    if (x >= 1.0) continue;
    float edge = 1.0 - x * x * x * x;
    float face = max(0.0, (dot(n, to / max(far, 0.001)) + 0.4) / 1.4);
    sum += lampColor[i] * (face * edge * edge / (1.0 + 0.55 * far * far) * lampWave(lampAt[i].x));
  }
  return sum;
}`;

type Patch = NonNullable<THREE.Material["onBeforeCompile"]>;

/** Add to what a material already does to its shader, under a name of its own (three.js shares programs by it). */
export function patch(material: THREE.Material, name: string, change: Patch): void {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    change.call(material, shader, renderer);
  };
  material.customProgramCacheKey = () => `${key.call(material)}|${name}`;
  material.needsUpdate = true;
}

/** Something that gives off its own colour by night (a paper lantern): how much, of its colour. */
export function ownGlow(material: THREE.MeshStandardMaterial, strength: number): void {
  patch(material, `own-glow-${strength}`, (shader) => {
    shader.uniforms.ownNight = night.lampsOn;
    shader.uniforms.ownPower = night.lampsPower;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float ownNight;\nuniform float ownPower;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (${strength.toFixed(2)} * ownNight * ownPower);`);
  });
}

const lit = new WeakSet<THREE.Material>();

/** Light something that moves, or was made in code, by the place's lamps: a person, the bike, a lantern in a hand. */
export function underLamps(material: THREE.MeshStandardMaterial): void {
  if (lit.has(material)) return;
  lit.add(material);
  patch(material, "lamps", (shader) => {
    Object.assign(shader.uniforms, { lampsOn: night.lampsOn, lampsPower: night.lampsPower, lampAt: night.lampAt, lampColor: night.lampColor });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vLamps;${LAMP_WAVE}${LAMPS_ON}`)
      .replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>
vec4 lampPoint = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
lampPoint = instanceMatrix * lampPoint;
#endif
vLamps = lampsOnPoint((modelMatrix * lampPoint).xyz, normalize(transpose(mat3(viewMatrix)) * transformedNormal));`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vLamps;")
      .replace("#include <opaque_fragment>", "outgoingLight += diffuseColor.rgb * vLamps;\n#include <opaque_fragment>");
  });
}

/**
 * Light a floor by its picture: the lamps' pools by night, and by day and night the soft dark round
 * everything that stands on it.
 */
export function lampFloor(material: THREE.MeshStandardMaterial): void {
  if (lit.has(material)) return;
  lit.add(material);
  patch(material, "lamp-floor", (shader) => {
    Object.assign(shader.uniforms, { lampsOn: night.lampsOn, lampsPower: night.lampsPower, floorLight: night.floorLight, floorArea: night.floorArea, floorBright: night.floorBright, floorKeeps: night.floorKeeps });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vFloor;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvFloor = (modelMatrix * vec4(transformed, 1.0)).xz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec2 vFloor;\nuniform sampler2D floorLight;\nuniform vec4 floorArea;\nuniform float floorBright;\nuniform float floorKeeps;${LAMP_WAVE}`)
      .replace(
        "#include <aomap_fragment>",
        `#include <aomap_fragment>
vec2 floorAt = clamp((vFloor - floorArea.xy) / floorArea.zw, vec2(0.003), vec2(0.997));
float floorOpen = floorBright > 0.0 ? texture2D(floorLight, vec2(floorAt.x, 0.5 - 0.5 * floorAt.y)).g : 1.0;
reflectedLight.indirectDiffuse *= floorOpen * floorKeeps;
reflectedLight.directDiffuse *= mix(1.0, floorOpen, 0.55) * floorKeeps;`
      )
      .replace(
        "#include <opaque_fragment>",
        `if (floorBright > 0.0) {
  vec3 floorLit = texture2D(floorLight, vec2(floorAt.x, 1.0 - 0.5 * floorAt.y)).rgb;
  outgoingLight += diffuseColor.rgb * floorLit * floorLit * (floorBright * lampWave(vFloor.x));
}
#include <opaque_fragment>`
      );
  });
}
