import * as THREE from "three";

/**
 * The floor is a film of still water, as wide as the sky it mirrors (the sky itself, and its mirror
 * image under the horizon, are the page's: Backdrop.tsx). This plane adds what stands on it: the
 * people, the stands and the bar upside down in it, a little broken up by the ripples; the rings that
 * run out from every step, splash and beat; and the glitter under the sun.
 *
 * The mirror image is the scene drawn once more from under the floor into a small picture. A phone
 * that finds that too much does without it (`plain`): the rings and the glitter stay.
 */

const RINGS = 8;

export type Water = {
  mesh: THREE.Mesh;
  /** the rings running out over it now: x, z, when each began, how strong (painter.ts draws them its own way) */
  rings: THREE.Vector4[];
  /** Draw the mirror image for this camera (call before the scene itself is drawn, the water hidden meanwhile). */
  mirror(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera): void;
  size(w: number, h: number): void;
  /** Without the mirror image from now on (true), or with it again. */
  plain(on: boolean): void;
  /** A ring running out from (x, z), `k` strong (a step is 0.35, a splash 1.4). */
  ring(x: number, z: number, t: number, k: number): void;
  /** This moment's clock, colours, and how much the sun (or the moon) glitters on it. */
  update(t: number, gel: THREE.Color, sun: THREE.Color, glitter: number, calm: boolean): void;
  dispose(): void;
};

const VERT = /* glsl */ `
  uniform mat4 uMirror;
  varying vec4 vUv;
  varying vec3 vAt;
  void main() {
    vec4 at = modelMatrix * vec4(position, 1.0);
    vAt = at.xyz;
    vUv = uMirror * at;
    gl_Position = projectionMatrix * viewMatrix * at;
  }`;

const FRAG = /* glsl */ `
  uniform sampler2D uImage;
  uniform float uHas;
  uniform float uTime;
  uniform float uCalm;
  uniform vec3 uGel;
  uniform vec3 uSun;
  uniform float uGlitter;
  uniform vec4 uRings[${RINGS}];
  varying vec4 vUv;
  varying vec3 vAt;

  // slow swells crossing each other: which way the water leans here
  vec2 swell(vec2 p, float t) {
    vec2 a = vec2(cos(p.x * 3.1 + p.y * 1.3 + t * 0.9), cos(p.y * 3.7 - p.x * 0.8 - t * 0.7));
    vec2 b = vec2(cos(p.x * 8.3 - p.y * 5.1 - t * 1.6), cos(p.y * 9.7 + p.x * 4.4 + t * 1.9));
    vec2 c = vec2(cos(p.x * 21.0 + p.y * 9.0 + t * 2.7), cos(p.y * 24.0 - p.x * 11.0 - t * 3.1));
    return a * 0.42 + b * 0.36 + c * 0.22;
  }
  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    vec3 toEye = cameraPosition - vAt;
    float far = length(toEye);
    vec3 eye = toEye / far;
    vec2 lean = swell(vAt.xz, uTime) * 0.0085 * (1.0 - 0.75 * uCalm);
    float lit = 0.0;
    for (int i = 0; i < ${RINGS}; i++) {
      vec4 r = uRings[i];
      if (r.w <= 0.0) continue;
      float age = uTime - r.z;
      if (age < 0.0 || age > 3.2) continue;
      vec2 d = vAt.xz - r.xy;
      // (a ring on the floor is round from above; seen this low it's the ellipse it should be)
      float l = length(d) + 1e-4;
      float at = 0.1 + age * 0.95;
      float wide = 0.05 + age * 0.07;
      float w = exp(-pow((l - at) / wide, 2.0)) * r.w * exp(-age * 1.35);
      lean += (d / l) * w * cos((l - at) * 34.0) * 0.022;
      lit += w * (0.55 + 0.45 * cos((l - at) * 26.0));
      // a second, smaller ring behind the first
      float at2 = at * 0.55;
      float w2 = exp(-pow((l - at2) / wide, 2.0)) * r.w * exp(-age * 1.8) * 0.5;
      lean += (d / l) * w2 * cos((l - at2) * 34.0) * 0.022;
      lit += w2 * 0.6;
    }
    // looking down into it the water is clearer, looking along it more of a mirror
    float along = pow(1.0 - clamp(eye.y, 0.0, 1.0), 2.5);
    vec4 image = vec4(0.0);
    if (uHas > 0.5) {
      vec2 uv = vUv.xy / vUv.w + lean * vec2(1.0, 1.5);
      image = texture2D(uImage, uv);
      image *= 0.36 + 0.4 * along;
    }
    // the light's own path on the water, toward whoever is looking: glints that come and go, thick
    // under the horizon and gone before they reach the people
    vec2 look = normalize(-eye.xz);
    vec2 side = vec2(-look.y, look.x);
    vec2 from = vAt.xz - cameraPosition.xz;
    float ahead = dot(from, look);
    float off = dot(from, side) / (0.2 + 0.085 * ahead);
    float path = exp(-off * off * 1.6) * smoothstep(9.0, 15.0, ahead);
    vec2 cell = vec2(dot(vAt.xz, side) * 3.2, dot(vAt.xz, look) * 1.5);
    float n = hash(floor(cell));
    float glint = smoothstep(0.35, 1.0, sin(uTime * (1.2 + n * 2.4) * (1.0 - 0.6 * uCalm) + n * 40.0)) * step(0.42, n);
    vec2 inCell = fract(cell) - 0.5;
    glint *= smoothstep(0.5, 0.0, length(inCell * vec2(1.0, 1.3)));
    float sun = path * glint * uGlitter * smoothstep(27.0, 22.0, far);

    float ring = clamp(lit, 0.0, 1.2);
    vec3 color = image.rgb + uGel * ring * 0.62 + uSun * sun * 0.9;
    float alpha = clamp(image.a + ring * 0.42 + sun * 0.8, 0.0, 1.0);
    // (nothing of this reaches the plane's edge)
    float edge = smoothstep(27.0, 18.0, length(vAt.xz));
    gl_FragColor = vec4(color, alpha) * edge;
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function makeWater(): Water {
  const target = new THREE.WebGLRenderTarget(256, 256, { type: THREE.HalfFloatType, depthBuffer: true });
  target.texture.generateMipmaps = false;
  const rings = Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, -100, 0));
  const uniforms = {
    uMirror: { value: new THREE.Matrix4() },
    uImage: { value: target.texture },
    uHas: { value: 1 },
    uTime: { value: 0 },
    uCalm: { value: 0 },
    uGel: { value: new THREE.Color() },
    uSun: { value: new THREE.Color() },
    uGlitter: { value: 0 },
    uRings: { value: rings },
  };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, premultipliedAlpha: true });
  const geo = new THREE.PlaneGeometry(56, 56);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -5;

  const under = new THREE.PerspectiveCamera();
  const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const dir = new THREE.Vector3();
  const was = new THREE.Color();
  let next = 0;
  let off = false;
  return {
    mesh,
    rings,
    mirror(renderer, scene, camera) {
      if (off) return;
      camera.updateMatrixWorld();
      // the same camera as far under the floor as it is over it, looking up as steeply
      camera.getWorldDirection(dir);
      under.position.set(camera.position.x, -camera.position.y, camera.position.z);
      under.up.set(0, 1, 0);
      under.lookAt(under.position.x + dir.x, under.position.y - dir.y, under.position.z + dir.z);
      under.updateMatrixWorld();
      // (its picture is upside down to the camera's, so a view shifted up is shifted down here)
      under.projectionMatrix.copy(camera.projectionMatrix);
      under.projectionMatrix.elements[9] *= -1;
      under.projectionMatrixInverse.copy(under.projectionMatrix).invert();
      uniforms.uMirror.value.copy(bias).multiply(under.projectionMatrix).multiply(under.matrixWorldInverse);
      const alpha = renderer.getClearAlpha();
      renderer.getClearColor(was);
      const tone = renderer.toneMapping;
      renderer.toneMapping = THREE.NoToneMapping;
      mesh.visible = false;
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(scene, under);
      renderer.setRenderTarget(null);
      renderer.setClearColor(was, alpha);
      renderer.toneMapping = tone;
      mesh.visible = true;
    },
    size(w, h) {
      target.setSize(Math.max(2, Math.round(w)), Math.max(2, Math.round(h)));
    },
    plain(on) {
      off = on;
      uniforms.uHas.value = on ? 0 : 1;
      if (on) target.setSize(2, 2);
    },
    ring(x, z, t, k) {
      rings[next].set(x, z, t, k);
      next = (next + 1) % RINGS;
    },
    update(t, gel, sun, glitter, calm) {
      uniforms.uTime.value = t;
      uniforms.uGel.value.copy(gel);
      uniforms.uSun.value.copy(sun);
      uniforms.uGlitter.value = glitter;
      uniforms.uCalm.value = calm ? 1 : 0;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      target.dispose();
    },
  };
}
