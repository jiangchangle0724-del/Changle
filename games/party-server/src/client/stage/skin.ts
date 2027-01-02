// How light falls on skin, for the head (head.ts) and the rest of a teacher (teacher.ts): it goes in and comes
// out a little further on, redder, so there's no hard line where the light ends; and it shows through where a
// shape turns away. Close up, pores.
import { ShaderChunk } from "three";

export const SKIN_GLSL = /* glsl */ `
float rnd2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(rnd2(i), rnd2(i + vec2(1.0, 0.0)), f.x), mix(rnd2(i + vec2(0.0, 1.0)), rnd2(i + vec2(1.0, 1.0)), f.x), f.y);
}
/** pores: small round dips, none quite like the next */
float pores(vec2 uv) {
  vec2 q = uv * 240.0, i = floor(q), f = fract(q);
  float k = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(float(x), float(y)), c = o + 0.15 + 0.7 * vec2(rnd2(i + o), rnd2(i + o + 19.7)) - f;
    k = max(k, (1.0 - smoothstep(0.08, 0.42, length(c))) * (0.4 + 0.6 * rnd2(i + o + 7.3)));
  }
  return k;
}
/** a surface that stands up by h (m) */
vec3 raised(vec3 n, vec3 toEye, float h, float face) {
  vec3 sx = dFdx(-toEye), sy = dFdy(-toEye);
  vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1) * face;
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  float steep = length(g) / (abs(det) + 1e-12);
  return normalize(abs(det) * n - g * smoothstep(2.2, 0.9, steep));
}
/** light that comes through skin from the other side of an edge */
vec3 through(vec3 base, vec3 n, vec3 v, float open) {
  vec3 L = normalize((viewMatrix * vec4(-0.34, 0.66, 0.67, 0.0)).xyz);
  float ndl = dot(n, L);
  float k = smoothstep(-0.40, 0.08, ndl) * (1.0 - smoothstep(0.08, 0.55, ndl));
  return base * vec3(0.30, 0.070, 0.045) * k * 0.50 * open;
}
float skinSoft = 0.0;
`;

/** three.js's own light, but on skin it doesn't stop at once where the surface turns away: the red goes furthest */
export const LIGHT_PARS = ShaderChunk.lights_physical_pars_fragment.replace(
  "vec3 irradiance = dotNL * directLight.color;",
  `vec3 irradiance = dotNL * directLight.color;
	vec3 lit_ = irradiance;
	if ( skinSoft > 0.0 ) {
		float raw = dot( geometryNormal, directLight.direction );
		vec3 w = vec3( 0.34, 0.15, 0.10 );
		vec3 s = saturate( ( raw + w ) / ( 1.0 + w ) );
		lit_ = mix( irradiance, s * s * ( 1.0 + w * 0.6 ) / ( s + w * 0.35 ) * directLight.color, skinSoft );
	}`,
).replace("reflectedLight.directDiffuse += irradiance * BRDF_Lambert", "reflectedLight.directDiffuse += lit_ * BRDF_Lambert");
if (!LIGHT_PARS.includes("lit_ * BRDF")) throw new Error("three.js's light has changed: see skin.ts");
