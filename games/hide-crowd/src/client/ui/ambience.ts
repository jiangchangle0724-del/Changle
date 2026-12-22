// The places' small life (2026-12-03, the look one step up again): the seawall's sea shimmers, with
// glints that come and go (bright enough to glow on the big screen), and the night market's stalls
// steam over their counters. Nothing to do with the game, the same on every screen; with reduced
// motion the sea holds still and there's no steam.
import * as THREE from "three";
import { ARENA, STALLS } from "../../engine";
import type { Hour } from "../daylight";
import { SCENE_PER_WORLD } from "../people";

const sceneX = (x: number) => (x - ARENA.width / 2) * SCENE_PER_WORLD;

/**
 * The sea: bands of light rolling over it and glints, worked into its own material's shader. Towards the
 * horizon it takes the sky's colour, as still water does; by night the lights over the water stand in it
 * as long, shaking streaks.
 */
export function shimmer(material: THREE.MeshStandardMaterial): { update(time: number, reduced: boolean, hour: Hour): void } {
  const uniforms = { seaTime: { value: 0 }, seaSky: { value: new THREE.Vector3() }, seaGlow: { value: new THREE.Vector3() }, seaNight: { value: 0 } };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSea;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvSea = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSea;\nuniform float seaTime;\nuniform vec3 seaSky;\nuniform vec3 seaGlow;\nuniform float seaNight;\nfloat seaHash(float n) { return fract(sin(n * 91.345) * 47453.5453); }")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
float seaWave = sin(vSea.x * 1.6 + seaTime * 0.8) * sin(vSea.z * 2.2 - seaTime * 0.6) + 0.5 * sin((vSea.x + vSea.z) * 3.3 + seaTime * 1.2);
diffuseColor.rgb *= 0.88 + 0.2 * smoothstep(0.2, 1.3, seaWave);
// (seen from low down it's more sky than sea)
vec3 seaWay = normalize(cameraPosition - vSea);
float seaMirror = pow(1.0 - clamp(seaWay.y, 0.0, 1.0), 4.0);
diffuseColor.rgb *= 1.0 - 0.8 * seaMirror;`
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
totalEmissiveRadiance += seaSky * (0.06 + 0.8 * seaMirror) * (0.9 + 0.12 * seaWave);
totalEmissiveRadiance += seaGlow * seaMirror * exp(-abs(vSea.x + 24.0) * 0.07) * (0.45 + 0.35 * seaWave);
float seaGlint = sin(vSea.x * 17.0 + seaTime * 1.9) * sin(vSea.z * 23.0 - seaTime * 1.5) * sin((vSea.x - vSea.z) * 11.0 + seaTime * 2.6);
// (sparse: only where a slow, wide swell is up do the glints come)
float seaPatch = smoothstep(0.35, 1.0, sin(vSea.x * 0.7 - seaTime * 0.35) * sin(vSea.z * 0.9 + seaTime * 0.25) + 0.3);
totalEmissiveRadiance += vec3(smoothstep(0.9, 0.99, seaGlint) * seaPatch * 2.2) * (1.0 - 0.75 * seaNight);
if (seaNight > 0.01) {
  // (a streak for each light over the water, straight towards whoever looks, broken by the swell)
  float seaLane = (vSea.x - cameraPosition.x) / max(1.0, cameraPosition.z - vSea.z) * 34.0 + 0.22 * sin(vSea.z * 5.0 + seaTime * 1.4) + 0.14 * sin(vSea.z * 11.0 - seaTime * 2.1);
  float seaCell = floor(seaLane);
  float seaLucky = seaHash(seaCell);
  float seaStreak = smoothstep(0.5, 0.08, abs(fract(seaLane) - 0.5)) * step(0.35, seaLucky);
  vec3 seaLamp = mix(vec3(1.0, 0.62, 0.26), mix(vec3(1.0, 0.85, 0.6), vec3(0.6, 0.75, 1.0), step(0.86, seaLucky)), step(0.6, seaLucky));
  totalEmissiveRadiance += seaLamp * seaStreak * seaNight * smoothstep(-9.0, -26.0, vSea.z) * (0.22 + 0.5 * seaHash(seaCell + 7.0)) * (0.65 + 0.35 * sin(vSea.z * 7.0 + seaTime * 2.0 + seaCell));
}`
      );
  };
  material.customProgramCacheKey = () => "sea-shimmer";
  material.needsUpdate = true;
  return {
    update(time, reduced, hour) {
      uniforms.seaSky.value.set(...hour.horizon);
      uniforms.seaGlow.value.set(...hour.glow).multiplyScalar(Math.max(0, 1 - hour.stars * 1.4) * (hour.up < 30 ? 1 : 0.35));
      uniforms.seaNight.value = hour.lamps;
      if (!reduced) uniforms.seaTime.value = time / 1000;
    }
  };
}

/** How many puffs of steam over each stall, how long one lasts (ms), and where the counters are (scene units). */
const PUFFS = 6;
const PUFF_MS = 2_600;
const COUNTER = { y: 1.3, z: -4.3 };

/** A soft round puff: white in the middle, nothing at the rim. */
function puffTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  if (context) {
    const fade = context.createRadialGradient(32, 32, 2, 32, 32, 31);
    fade.addColorStop(0, "rgba(255,255,255,1)");
    fade.addColorStop(0.45, "rgba(255,255,255,0.55)");
    fade.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = fade;
    context.fillRect(0, 0, 64, 64);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** The night market's steam: soft puffs rising from each stall's counter, swelling and fading (one draw). */
export function addSteam(scene: THREE.Scene, color: string): { update(time: number, camera: THREE.Camera, reduced: boolean): void; dispose(): void } {
  const texture = puffTexture();
  const geometry = new THREE.PlaneGeometry(1, 1);
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const count = STALLS.length * PUFFS;
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.name = "steam";
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  const base = new THREE.Color(color);
  const tint = new THREE.Color();
  const dummy = new THREE.Object3D();
  for (let index = 0; index < count; index++) mesh.setColorAt(index, tint.setRGB(0, 0, 0));
  scene.add(mesh);
  return {
    update(time, camera, reduced) {
      mesh.visible = !reduced;
      if (reduced) return;
      for (let index = 0; index < count; index++) {
        const stall = Math.floor(index / PUFFS);
        // (each puff its own place in its rise, so the steam never comes in waves)
        const phase = (time / PUFF_MS + ((index * 0.61803) % 1)) % 1;
        const sway = Math.sin(time / 900 + index * 1.7) * 0.12;
        dummy.position.set(sceneX(STALLS[stall]) + ((index % PUFFS) - (PUFFS - 1) / 2) * 0.16 + sway * phase, COUNTER.y + phase * 1.5, COUNTER.z + phase * 0.3);
        dummy.quaternion.copy(camera.quaternion);
        dummy.scale.setScalar(0.32 + phase * 0.62);
        dummy.updateMatrix();
        mesh.setMatrixAt(index, dummy.matrix);
        // (it comes up thick and thins out: additive, so a darker colour is a fainter puff)
        const strength = Math.sin(phase * Math.PI) * (1 - phase * 0.5) * 0.5;
        mesh.setColorAt(index, tint.copy(base).multiplyScalar(strength));
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    dispose() {
      scene.remove(mesh);
      geometry.dispose();
      material.dispose();
      texture.dispose();
    }
  };
}
