// A place's 3D set (tools/places builds the files): one small file of toy shapes, painted point by point,
// all drawn with one material, and a picture of the light on its floor. Loaded once per place and kept
// for the next round there.
import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { ArenaId } from "../../engine";
import { PLACE_FILES } from "../placeFiles";
import { LAMP_WAVE, night, patch, setLamps, type PlaceLamp } from "./night";

/** The one material every set is drawn with: its points' own colours, the soft dark in its corners, and its lights by night. */
export function toyMaterial(bright: number, far = false): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 });
  patch(material, `toy-${bright}${far ? "-far" : ""}`, (shader) => {
    Object.assign(shader.uniforms, { lampsOn: night.lampsOn, lampsPower: night.lampsPower, nightTime: night.nightTime, keeps: far ? night.farKeeps : night.setKeeps });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 color_1;\nvarying vec4 vNight;\nvarying float vAcross;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvNight = color_1;\nvAcross = (modelMatrix * vec4(transformed, 1.0)).x;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec4 vNight;\nvarying float vAcross;\nuniform float nightTime;\nuniform float keeps;${LAMP_WAVE}`)
      .replace("#include <color_fragment>", "diffuseColor.rgb *= vColor.rgb * vColor.rgb * mix(1.0, vColor.a, 0.3);")
      .replace("#include <aomap_fragment>", "#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= vColor.a * keeps;\nreflectedLight.directDiffuse *= keeps;")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
float twinkle = vNight.a > 0.01 ? 0.74 + 0.26 * sin(nightTime * (1.1 + 2.3 * vNight.a) + vNight.a * 43.0) : 1.0;
totalEmissiveRadiance += vNight.rgb * vNight.rgb * (${bright.toFixed(2)} * twinkle * lampWave(vAcross));`
      );
  });
  return material;
}

/** The glow round every light, in one draw: soft dots that face the camera, only added to the picture. */
function haloMaterial(bright: number, widest: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { lampsOn: night.lampsOn, lampsPower: night.lampsPower, nightTime: night.nightTime, pointScale: night.pointScale },
    vertexShader: `
attribute vec4 color;
uniform float nightTime;
uniform float pointScale;
varying vec3 vHalo;
${LAMP_WAVE}
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vec4 seen = viewMatrix * world;
  float wide = color.a * ${widest.toFixed(2)};
  float on = lampWave(world.x);
  float twinkle = uv.x > 0.01 ? 0.74 + 0.26 * sin(nightTime * (1.1 + 2.3 * uv.x) + uv.x * 43.0) : 1.0;
  vHalo = color.rgb * color.rgb * (${bright.toFixed(2)} * on * twinkle);
  // (a little nearer than its lamp, so the lamp itself doesn't cut it)
  gl_Position = projectionMatrix * vec4(seen.xy, seen.z + min(wide * 0.3, 0.6), 1.0);
  gl_PointSize = on > 0.0 ? wide * pointScale / max(0.1, -seen.z) : 0.0;
}`,
    fragmentShader: `
varying vec3 vHalo;
void main() {
  float away = length(gl_PointCoord - 0.5) * 2.0;
  if (away >= 1.0) discard;
  float soft = (1.0 - away) * (1.0 - away);
  gl_FragColor = vec4(vHalo * (soft * soft + 0.35 * soft), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    fog: false
  });
}

export interface Place {
  root: THREE.Object3D;
  /** one frame: what moves by itself; the view behind is only drawn when the camera (`eye`, looking at `look`) can see it */
  update(time: number, reduced: boolean, eye: THREE.Vector3, look: THREE.Vector3): void;
  /** hand this place's lamps and its floor's picture to everything they light */
  light(): void;
  dispose(): void;
}

/** the big wheel (tools/places/market.py): its middle, its cabins' circle, and how fast it turns (radians a second) */
const WHEEL = { x: 8.6, y: 8.6, z: -21, r: 7.2, cabins: 12, turn: 0.11 } as const;

/** How each thing moves: from where it stands (`home`), at `t` seconds; `turn` sets two of a kind apart. */
const MOVES: Record<string, (object: THREE.Object3D, home: THREE.Vector3, t: number, turn: number, name: string) => void> = {
  // a boat on the swell
  boat(object, home, t, turn) {
    object.position.y = home.y + Math.sin(t * 0.9 + turn) * 0.05;
    object.rotation.set(Math.sin(t * 0.7 + turn) * 0.045, 0, Math.sin(t * 0.55 + turn * 2) * 0.05);
    object.position.x = home.x + Math.sin(t * 0.05 + turn) * 1.1;
  },
  // the night market's big wheel, and its cabins, each the right way up all the way round
  wheel(object, _home, t) {
    object.rotation.z = -t * WHEEL.turn;
  },
  cabin(object, _home, t, _turn, name) {
    const angle = ((Number(name.slice(-2)) + 0.5) / WHEEL.cabins) * Math.PI * 2 + t * WHEEL.turn;
    object.position.set(WHEEL.x + Math.sin(angle) * WHEEL.r, WHEEL.y + Math.cos(angle) * WHEEL.r, WHEEL.z);
    object.rotation.z = Math.sin(t * 1.1 + angle * 3) * 0.06;
  },
  // the train on its rail, there and back again
  train(object, home, t) {
    const lap = (t * 9) % 260;
    object.position.x = home.x - 130 + lap;
  },
  // the harbour ferry, across and back
  ferry(object, home, t) {
    const way = Math.sin(t * 0.035);
    object.position.set(way * 26, home.y + Math.sin(t * 0.8) * 0.025, home.z);
  }
};

interface Extras {
  night: number;
  halo: number;
  lamps: PlaceLamp[];
  floor: { area: [number, number, number, number]; bright: number };
}

/** Fetch a pressed file and unpress it: with the browser's own tool, or on an older phone with a small one of ours. */
async function unpressed(address: string): Promise<ArrayBuffer> {
  const response = await fetch(address);
  if (!response.ok) throw new Error(String(response.status));
  const bytes = await response.arrayBuffer();
  const head = new Uint8Array(bytes, 0, 2);
  // (a server or a browser that already unpressed it on the way)
  if (head[0] !== 0x1f || head[1] !== 0x8b) return bytes;
  if (typeof DecompressionStream === "function") return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const { gunzipSync } = await import("three/addons/libs/fflate.module.js");
  return gunzipSync(new Uint8Array(bytes)).slice().buffer as ArrayBuffer;
}

export async function loadPlace(arena: ArenaId): Promise<Place> {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const [gltf, floor] = await Promise.all([unpressed(PLACE_FILES[arena].set).then((data) => loader.parseAsync(data, "")), new THREE.TextureLoader().loadAsync(PLACE_FILES[arena].floor).catch(() => null)]);
  const root = gltf.scene.children[0] ?? gltf.scene;
  const extras = root.userData as Extras;
  const material = toyMaterial(extras.night);
  const farMaterial = toyMaterial(extras.night, true);
  const glow = haloMaterial(extras.night, extras.halo);
  // (what stands round the floor casts its shadow by a plainer copy of itself, never seen: tools/places/pack.mjs)
  const unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const movers = new Map<string, { object: THREE.Object3D; home: THREE.Vector3 }>();
  /** what can only be seen from low down */
  const behind: THREE.Object3D[] = [];
  root.traverse((object) => {
    if (object instanceof THREE.Points) {
      object.material = glow;
      object.renderOrder = 6;
      object.frustumCulled = false;
    }
    if (!(object instanceof THREE.Mesh)) return;
    if (object.name === "shade") {
      object.material = unseen;
      object.castShadow = true;
      object.userData.noShadow = true;
      return;
    }
    object.material = material;
    if (object.name === "near") object.userData.lofty = true;
    else if (object.name === "far") {
      // (the view behind: too far off for the key light's shadow)
      object.material = farMaterial;
      object.userData.noShadow = true;
      behind.push(object);
    } else if (object.name === "air") object.userData.lofty = true;
    else movers.set(object.name, { object, home: object.position.clone() });
  });
  if (floor) {
    floor.generateMipmaps = false;
    floor.minFilter = THREE.LinearFilter;
    floor.colorSpace = THREE.NoColorSpace;
  }
  const still = new Set<string>();
  return {
    root,
    update(time, reduced, eye, look) {
      // (the camera looks down half its height of view less steeply at the top of the screen: past that, only floor)
      const down = Math.atan2(eye.y - look.y, Math.hypot(eye.x - look.x, eye.z - look.z));
      for (const object of behind) object.visible = down < 0.62;
      const t = time / 1000;
      for (const [name, { object, home }] of movers) {
        if (reduced && still.has(name)) continue;
        still.add(name);
        MOVES[name.replace(/-.*$/, "")]?.(object, home, t, name.length + name.charCodeAt(name.length - 1), name);
      }
    },
    light() {
      setLamps(extras.lamps);
      const [x0, z0, x1, z1] = extras.floor.area;
      night.floorLight.value = floor;
      night.floorArea.value.set(x0, z0, x1 - x0, z1 - z0);
      night.floorBright.value = floor ? extras.floor.bright : 0;
    },
    dispose() {
      root.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Points) object.geometry.dispose();
      });
      material.dispose();
      farMaterial.dispose();
      glow.dispose();
      unseen.dispose();
      if (floor && night.floorLight.value === floor) {
        night.floorLight.value = null;
        night.floorBright.value = 0;
      }
      floor?.dispose();
    }
  };
}
