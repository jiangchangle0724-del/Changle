// A teacher's hair: thin strips of strands in layers (art/coach/hair.py says where each runs), the strands
// themselves drawn here: some longer than others, thinning out at a strip's sides and its end, each its own
// shade, with the two shines hair has: a white one and a deeper one in its own colour. What isn't a strand
// isn't drawn: a point covers as many of the pixel's samples as there's hair in it (alpha to coverage), so
// nothing has to be sorted, and without samples (the floor's mirror, a cut-out picture) it's there or not.
import { Color, CustomBlending, DoubleSide, MeshStandardMaterial, OneFactor, Vector2, Vector4, ZeroFactor } from "three";

export interface HairUniforms {
  uHair: { value: Color };
  /** the colour it runs into, and how much; from where to where along it */
  uTip: { value: Vector4 };
  uTipAt: { value: Vector2 };
  /** 1: whole samples only (no alpha to coverage here) */
  uHard: { value: number };
  uRimA: { value: Color };
  uRimB: { value: Color };
  uRim: { value: number };
  uFlash: { value: Vector4 };
}

export const hairUniforms = (): HairUniforms => ({
  uHair: { value: new Color("#2a1a1c") },
  uTip: { value: new Vector4() },
  uTipAt: { value: new Vector2(0.5, 1) },
  uHard: { value: 0 },
  uRimA: { value: new Color("#ff5fa2") },
  uRimB: { value: new Color("#31b9ff") },
  uRim: { value: 0.9 },
  uFlash: { value: new Vector4(1, 1, 1, 0) },
});

const VERT = /* glsl */ `
attribute vec4 aTag;
attribute vec4 aRun;
varying vec4 vTag;
varying float vAcross;
varying vec3 vRun;
`;

const FRAG = /* glsl */ `
varying vec4 vTag;
varying float vAcross;
varying vec3 vRun;
uniform vec3 uHair;
uniform vec4 uTip;
uniform vec2 uTipAt;
uniform float uHard;
uniform vec3 uRimA;
uniform vec3 uRimB;
uniform float uRim;
uniform vec4 uFlash;
float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float strand(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash1(i), hash1(i + 1.0), f); }
`;

const COLOR = /* glsl */ `
float seed = floor(vTag.w * 255.0 + 0.5), along = vTag.y;
// strands lean a little as they go, and not all the same way
float x = vAcross + 0.10 * sin(along * 5.0 + seed) * along;
float w1 = fwidth(x * 5.0), w2 = fwidth(x * 13.0), w3 = fwidth(x * 31.0);
float s1 = strand(x * 5.0 + seed * 3.7), s2 = strand(x * 13.0 + seed * 7.1), s3 = strand(x * 31.0 + seed * 1.3);
float k2 = clamp(1.3 - w2, 0.0, 1.0), k3 = clamp(1.3 - w3, 0.0, 1.0);
float n = 0.5 + (s1 - 0.5) * 0.62 + (s2 - 0.5) * 0.50 * k2 + (s3 - 0.5) * 0.42 * k3;
float side = smoothstep(1.0, 0.45, abs(vAcross));
float end_ = smoothstep(1.0, 0.55, along + 0.16 * (s2 - 0.5) * k2);
// (and no two start at the same place: where you see them come out of the skin there's no edge)
float cover = side * mix(0.12, 1.0, end_) * mix(0.10, 1.0, smoothstep(-0.02, 0.09, along + 0.10 * (s2 - 0.5) * k2)) * smoothstep(0.0, 0.006, along);
float th = 1.0 - cover;
float soft = 0.10 + 0.25 * (1.0 - k2);
float alpha = smoothstep(th - soft, th + soft, n + 0.24 * cover);
if (uHard > 0.5) { if (alpha < 0.42) discard; alpha = 1.0; }
else if (alpha < 0.05) discard;
float shade = 1.0 + (hash1(seed * 0.37) - 0.5) * 0.10 + (s1 - 0.5) * 0.22 + (s2 - 0.5) * 0.44 * k2 + (s3 - 0.5) * 0.44 * k3;
vec3 base = mix(uHair, uTip.rgb, smoothstep(uTipAt.x, uTipAt.y, along + (s1 - 0.5) * 0.22) * uTip.a * step(127.5, seed));
base *= shade * vec3(1.0 + 0.10 * (s2 - 0.5), 1.0, 1.0 - 0.10 * (s2 - 0.5));
diffuseColor = vec4(base, alpha);`;

const NORMAL = /* glsl */ `
// (a strip is lit as part of the head it lies on, whichever side of it you see)
normal = normalize(vNormal);
vec3 smoothN = normal;
vec3 T = normalize(vRun - normal * dot(vRun, normal) + 1e-5);
vec3 B = cross(normal, T);
normal = normalize(normal + B * ((s1 - 0.5) * 0.30 + (s2 - 0.5) * 0.50 * k2 + (s3 - 0.5) * 0.34 * k3));`;

const LIGHT = /* glsl */ `
float lit = vTag.z;
reflectedLight.indirectDiffuse *= mix(0.16, 1.0, lit * lit);
reflectedLight.indirectSpecular *= lit * lit * 0.35;
reflectedLight.directDiffuse *= mix(0.30, 1.0, lit);
reflectedLight.directSpecular *= 0.0;`;

const LAST = /* glsl */ `
{
  vec3 V = normalize(vViewPosition);
  float lit2 = mix(0.15, 1.0, lit * lit);
  #if NUM_DIR_LIGHTS > 0
  vec3 L = directionalLights[0].direction;
  vec3 C = min(directionalLights[0].color * 0.42, vec3(1.3));
  #else
  vec3 L = normalize((viewMatrix * vec4(-0.34, 0.66, 0.67, 0.0)).xyz), C = vec3(1.0);
  #endif
  vec3 H = normalize(L + V);
  // the two shines run across the strands, one nearer the root, one nearer the tip and in the hair's own colour
  float j = (s2 - 0.5) * k2 + (hash1(seed * 0.71) - 0.5) * 0.45 + (s1 - 0.5) * 0.5;
  float t1 = dot(normalize(T + smoothN * (-0.10 + 0.22 * j)), H), t2 = dot(normalize(T + smoothN * (0.16 + 0.30 * j)), H);
  float k1 = pow(sqrt(max(0.0, 1.0 - t1 * t1)), 190.0), kk = pow(sqrt(max(0.0, 1.0 - t2 * t2)), 34.0);
  float face_ = smoothstep(-0.25, 0.55, dot(smoothN, L));
  outgoingLight += (vec3(1.0, 0.95, 0.92) * k1 * 0.20 * (0.5 + s3) + (base * 2.1 + 0.012) * kk * 0.55) * C * face_ * lit2 * (0.72 + 0.56 * s1);
  // light from behind comes through its edges
  float edge = pow(1.0 - saturate(abs(dot(smoothN, V))), 2.2);
  vec3 rim = mix(uRimA, uRimB, smoothstep(-0.35, 0.35, smoothN.x));
  outgoingLight += rim * (0.35 + 1.5 * base) * edge * uRim * lit2 * (0.55 + 0.45 * smoothstep(-0.6, 0.5, smoothN.y)) * (0.45 + 1.1 * s2);
}
#include <opaque_fragment>`;

export function hairMaterial(u: HairUniforms): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, side: DoubleSide, alphaToCoverage: true });
  // (its alpha says how many samples it covers; what's written stays opaque, or the page would show through the hair)
  Object.assign(m, { blending: CustomBlending, blendSrc: OneFactor, blendDst: ZeroFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneFactor });
  m.customProgramCacheKey = () => "hair";
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${VERT}`).replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
vTag = aTag;
vAcross = aRun.w;
#ifdef USE_SKINNING
vRun = (modelViewMatrix * vec4((bindMatrixInverse * (skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW) * bindMatrix * vec4(aRun.xyz, 0.0)).xyz, 0.0)).xyz;
#else
vRun = (modelViewMatrix * vec4(aRun.xyz, 0.0)).xyz;
#endif`,
    );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAG}`)
      .replace("#include <color_fragment>", COLOR)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = 0.62;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = 0.0;")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${NORMAL}`)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += uFlash.rgb * uFlash.w;")
      .replace("#include <aomap_fragment>", LIGHT)
      .replace("#include <opaque_fragment>", LAST);
  };
  return m;
}
