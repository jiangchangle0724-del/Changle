// The places' small life (2026-12-03, the look one step up again): the seawall's sea shimmers, with
// glints that come and go (bright enough to glow on the big screen), and the night market's stalls
// steam over their counters. Nothing to do with the game, the same on every screen; with reduced
// motion the sea holds still and there's no steam.
import * as THREE from "three";
import { ARENA, STALLS } from "../../engine";
import { SCENE_PER_WORLD } from "../people";

const sceneX = (x: number) => (x - ARENA.width / 2) * SCENE_PER_WORLD;

/** The sea: bands of light rolling over it and glints, worked into its own material's shader. */
export function shimmer(material: THREE.MeshStandardMaterial): { update(time: number, reduced: boolean): void } {
  const clock = { value: 0 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.seaTime = clock;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vSea;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvSea = (modelMatrix * vec4(transformed, 1.0)).xz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vSea;\nuniform float seaTime;")
      .replace(
        "#include <color_fragment>",
        [
          "#include <color_fragment>",
          "float seaWave = sin(vSea.x * 1.6 + seaTime * 0.8) * sin(vSea.y * 2.2 - seaTime * 0.6) + 0.5 * sin((vSea.x + vSea.y) * 3.3 + seaTime * 1.2);",
          "diffuseColor.rgb *= 0.88 + 0.2 * smoothstep(0.2, 1.3, seaWave);"
        ].join("\n")
      )
      .replace(
        "#include <emissivemap_fragment>",
        [
          "#include <emissivemap_fragment>",
          "float seaGlint = sin(vSea.x * 17.0 + seaTime * 1.9) * sin(vSea.y * 23.0 - seaTime * 1.5) * sin((vSea.x - vSea.y) * 11.0 + seaTime * 2.6);",
          // (sparse: only where a slow, wide swell is up do the glints come)
          "float seaPatch = smoothstep(0.35, 1.0, sin(vSea.x * 0.7 - seaTime * 0.35) * sin(vSea.y * 0.9 + seaTime * 0.25) + 0.3);",
          "totalEmissiveRadiance += vec3(smoothstep(0.9, 0.99, seaGlint) * seaPatch * 2.2);"
        ].join("\n")
      );
  };
  material.customProgramCacheKey = () => "sea-shimmer";
  material.needsUpdate = true;
  return {
    update(time, reduced) {
      if (!reduced) clock.value = time / 1000;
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
