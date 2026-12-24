/**
 * The light that spills (Dec 24; Steve: "惊艳美丽"): what's brightest on her (a sequin, a pearl, the lamps' edge on her hair)
 * glows a little past its own outline, as a lens sees it. Her picture as it was just drawn is copied, made small, its bright
 * parts kept and softened twice (near and wide), and added on top. Added, not laid over: her canvas is see-through, and what's
 * behind it only gets lighter. A few small passes; a TV too slow for them does without (Dancer3D.tsx).
 */
import * as THREE from "three";

const VERT = "varying vec2 u; void main() { u = position.xy * .5 + .5; gl_Position = vec4( position.xy, 0., 1. ); }";
/** her picture small, only what's bright in it */
const BRIGHT = `varying vec2 u; uniform sampler2D seen; uniform vec2 px;
vec3 at( vec2 o ) { vec3 c = texture2D( seen, u + o * px ).rgb; float l = max( c.r, max( c.g, c.b ) ); return c * smoothstep( .80, 1.0, l ); }
void main() { gl_FragColor = vec4( ( at( vec2( -1.1, -1.1 ) ) + at( vec2( 1.1, -1.1 ) ) + at( vec2( -1.1, 1.1 ) ) + at( vec2( 1.1, 1.1 ) ) + at( vec2( 0. ) ) * 2. ) / 6., 1. ); }`;
/** softened one way (nine places, five looks) */
const SOFT = `varying vec2 u; uniform sampler2D seen; uniform vec2 way;
void main() { vec3 c = texture2D( seen, u ).rgb * .227; c += ( texture2D( seen, u + way * 1.385 ).rgb + texture2D( seen, u - way * 1.385 ).rgb ) * .316; c += ( texture2D( seen, u + way * 3.231 ).rgb + texture2D( seen, u - way * 3.231 ).rgb ) * .0703; gl_FragColor = vec4( c, 1. ); }`;
const ADD = `varying vec2 u; uniform sampler2D near; uniform sampler2D wide; uniform float much;
void main() { vec3 c = texture2D( near, u ).rgb * .30 + texture2D( wide, u ).rgb * .34; gl_FragColor = vec4( c * much, 0. ); }`;

export type Glow = {
  /** after her picture is drawn, each frame */
  draw: () => void;
  on: () => boolean;
  plain: () => void;
  dispose: () => void;
};

export function makeGlow(renderer: THREE.WebGLRenderer, much = 1): Glow {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const seen = new THREE.FramebufferTexture(size.x, size.y);
  seen.minFilter = seen.magFilter = THREE.LinearFilter;
  const target = (k: number) => new THREE.WebGLRenderTarget(Math.max(16, Math.round(size.x / k)), Math.max(16, Math.round(size.y / k)), { depthBuffer: false, type: THREE.UnsignedByteType });
  const [a, b, c, d] = [target(4), target(4), target(12), target(12)];
  const tri = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const scene = new THREE.Scene();
  const eye = new THREE.Camera();
  const mesh = new THREE.Mesh(tri);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  const bright = pass(BRIGHT, { seen: { value: seen }, px: { value: new THREE.Vector2(1 / size.x, 1 / size.y) } });
  const soft = pass(SOFT, { seen: { value: null }, way: { value: new THREE.Vector2() } });
  const add = pass(ADD, { near: { value: a.texture }, wide: { value: c.texture }, much: { value: much } });
  add.blending = THREE.CustomBlending;
  // (into what's dark: what's bright already hardly takes any more, so her face and white cloth keep their drawing)
  add.blendSrc = THREE.OneMinusDstColorFactor;
  add.blendDst = THREE.OneFactor;
  add.blendSrcAlpha = THREE.ZeroFactor;
  add.blendDstAlpha = THREE.OneFactor;
  add.premultipliedAlpha = true;
  add.transparent = true;
  let on = true;
  const put = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => {
    mesh.material = m;
    renderer.setRenderTarget(to);
    renderer.render(scene, eye);
  };
  const blur = (from: THREE.WebGLRenderTarget, x: THREE.WebGLRenderTarget, y: THREE.WebGLRenderTarget) => {
    soft.uniforms.seen.value = from.texture;
    soft.uniforms.way.value.set(1 / x.width, 0);
    put(soft, x);
    soft.uniforms.seen.value = x.texture;
    soft.uniforms.way.value.set(0, 1 / y.height);
    put(soft, y);
  };
  return {
    draw() {
      if (!on) return;
      renderer.copyFramebufferToTexture(seen);
      const clears = renderer.autoClear;
      const shades = renderer.shadowMap.autoUpdate;
      renderer.autoClear = false;
      renderer.shadowMap.autoUpdate = false;
      put(bright, a);
      blur(a, b, a);
      blur(a, d, c);
      blur(c, d, c);
      put(add, null);
      renderer.autoClear = clears;
      renderer.shadowMap.autoUpdate = shades;
    },
    on: () => on,
    plain: () => void (on = false),
    dispose() {
      for (const t of [a, b, c, d]) t.dispose();
      seen.dispose();
      tri.dispose();
      for (const m of [bright, soft, add]) m.dispose();
    },
  };
}
