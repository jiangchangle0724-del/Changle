/**
 * Her stage (Dec 2; Steve: "继续深度优化，我要这是你见过最惊艳的"): what makes her look lit by the room
 * rather than laid over it. A glossy floor she's mirrored in, blurred and fading the further from her
 * feet; a follow spot from above her, its beam in the haze and its pool round her feet; both in the
 * room's colour and the look's strength (the stage's --gel, --beam-k, --flash-k: the CSS beams' own),
 * and the lights catching each beat in the looks that flash (none with reduced motion).
 *
 * Her canvas reaches below her feet for it (dj.css .dj-coach-3d): the camera is the one she always had,
 * the picture only goes on further down (setViewOffset), so she's the same size, in the same place.
 */
import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";

export type Stage = {
  /**
   * each frame: where she stands (x, m), the song's beat (none: no song), the room's colour, the look's
   * beam and flash strength; back how much the lights lift on this beat (0 to 1: her rim lights too)
   */
  update: (x: number, beat: number | null, gel: string, beamK: number, flashK: number) => number;
  /** whether the floor still mirrors her, and taking that away (a TV too slow for it: she's drawn twice) */
  mirrored: () => boolean;
  plain: () => void;
  dispose: () => void;
};

/** how deep (m) the mirror shows her, and how blurred it gets there (texture pixels) */
const DEPTH = 0.6;
const BLUR = 3.5;

const FLOOR = {
  name: "StageFloor",
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    strength: { value: 0.5 },
    texel: { value: new THREE.Vector2(1 / 512, 1 / 512) },
    // (the line her feet stand on and the mirror's depth, in the canvas's pixels from its bottom)
    footY: { value: 0 },
    spanY: { value: 100 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform float strength;
    uniform vec2 texel;
    uniform float footY;
    uniform float spanY;
    varying vec4 vUv;
    #include <logdepthbuf_pars_fragment>
    void main() {
      #include <logdepthbuf_fragment>
      // how far below her feet this is, 0 at them to 1 where the mirror has faded out
      float d = clamp((footY - gl_FragCoord.y) / spanY, 0.0, 1.0);
      vec2 uv = vUv.xy / vUv.w;
      // a floor that shines, not a mirror: blurrier the further from her
      vec2 r = texel * mix(0.6, ${BLUR.toFixed(1)}, d);
      vec4 c = texture2D(tDiffuse, uv) * 0.28;
      c += texture2D(tDiffuse, uv + vec2(r.x, 0.0)) * 0.18;
      c += texture2D(tDiffuse, uv - vec2(r.x, 0.0)) * 0.18;
      c += texture2D(tDiffuse, uv + vec2(0.0, r.y)) * 0.18;
      c += texture2D(tDiffuse, uv - vec2(0.0, r.y)) * 0.18;
      float fade = (1.0 - d) * (1.0 - d);
      float a = c.a * fade * strength;
      gl_FragColor = vec4(c.rgb / max(c.a, 0.001) * color, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

const BEAM = {
  vertexShader: /* glsl */ `
    varying vec3 vN;
    varying vec3 vV;
    varying float vH;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.0);
      vN = normalize(mat3(modelMatrix) * normal);
      vV = normalize(cameraPosition - w.xyz);
      vH = uv.y;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform float strength;
    uniform float time;
    uniform float topY;
    uniform float wide;
    varying vec3 vN;
    varying vec3 vV;
    varying float vH;
    void main() {
      // the beam's middle (the most haze looked through) brightest, its edges soft
      float core = pow(abs(dot(normalize(vN), normalize(vV))), 2.2);
      // from the lamp down to her: strong near it, faint at the floor; the haze drifting through it
      float along = mix(0.25, 1.0, vH);
      float haze = 0.82 + 0.18 * sin(vH * 9.0 + time * 0.7) * sin(vH * 4.0 - time * 0.45 + core * 3.0);
      // coming out of the haze at the top of her canvas, not cut off there
      float top = smoothstep(topY, topY * 0.7, gl_FragCoord.y);
      // and never cut off at her canvas's sides
      float side = smoothstep(0.0, wide * 0.2, gl_FragCoord.x) * smoothstep(wide, wide * 0.8, gl_FragCoord.x);
      gl_FragColor = vec4(color * core * along * haze * top * side * strength, 0.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

const POOL = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D map;
    uniform vec3 color;
    uniform float strength;
    uniform float wide;
    varying vec2 vUv;
    void main() {
      float a = texture2D(map, vUv).a;
      float side = smoothstep(0.0, wide * 0.2, gl_FragCoord.x) * smoothstep(wide, wide * 0.8, gl_FragCoord.x);
      gl_FragColor = vec4(color * a * side * strength, 0.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

const pool = () => {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  if (g) {
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, "rgba(255,255,255,1)");
    grd.addColorStop(0.35, "rgba(255,255,255,0.55)");
    grd.addColorStop(0.7, "rgba(255,255,255,0.12)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
  }
  const t = new THREE.CanvasTexture(c);
  return t;
};

/**
 * Light added to what's behind her canvas, not laid over it: her canvas is see-through, so its colour
 * goes on the page's and its see-through-ness stays as it was (alpha 0 in, colour added).
 */
const glowing = (m: THREE.Material) => {
  m.blending = THREE.CustomBlending;
  m.blendEquation = THREE.AddEquation;
  m.blendSrc = THREE.OneFactor;
  m.blendDst = THREE.OneFactor;
  m.blendSrcAlpha = THREE.ZeroFactor;
  m.blendDstAlpha = THREE.OneFactor;
  m.premultipliedAlpha = true;
};

/**
 * The stage round her, in her scene. `hide` are things the mirror mustn't show (her shadow on the floor,
 * the flash she changes outfits in). `still`: reduced motion (no beat in the lights).
 */
export function makeStage(scene: THREE.Scene, renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, hide: THREE.Object3D[], still: () => boolean): Stage {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  // (half her canvas's pixels: it's blurred anyway, and it's drawn a second time each frame)
  const tw = Math.max(64, Math.round(size.x / 2));
  const th = Math.max(64, Math.round(size.y / 2));
  const mirror = new Reflector(new THREE.PlaneGeometry(8, 6), { textureWidth: tw, textureHeight: th, multisample: 0, clipBias: 0.002, color: new THREE.Color(0xffffff), shader: FLOOR });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.y = -0.001;
  const mat = mirror.material as THREE.ShaderMaterial;
  mat.transparent = true;
  mat.depthWrite = false;
  mat.uniforms.texel.value.set(1 / tw, 1 / th);
  // (the mirror draws her again, without the things on the floor or in the air)
  const beamMat = new THREE.ShaderMaterial({ uniforms: { color: { value: new THREE.Color() }, strength: { value: 0 }, time: { value: 0 }, topY: { value: size.y }, wide: { value: size.x } }, vertexShader: BEAM.vertexShader, fragmentShader: BEAM.fragmentShader, transparent: true, depthWrite: false });
  glowing(beamMat);
  // (its far side: the haze behind her, and she stands out against it. Its near side, in front of her, washed out her face)
  beamMat.side = THREE.BackSide;
  // the follow spot: from above her canvas down to the floor round her
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.46, 4.4, 40, 1, true), beamMat);
  beam.position.y = 2.2;
  beam.renderOrder = 2;
  const poolTex = pool();
  // (the pool's brightness is its colour: added light, the texture's falloff in it)
  const poolMat = new THREE.ShaderMaterial({ uniforms: { map: { value: poolTex }, color: { value: new THREE.Color() }, strength: { value: 0 }, wide: { value: size.x } }, vertexShader: POOL.vertexShader, fragmentShader: POOL.fragmentShader, transparent: true, depthWrite: false });
  glowing(poolMat);
  const spot = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25), poolMat);
  spot.rotation.x = -Math.PI / 2;
  spot.position.y = 0.002;
  spot.renderOrder = 1;
  scene.add(mirror, beam, spot);
  const draw = mirror.onBeforeRender.bind(mirror);
  mirror.onBeforeRender = (...a: Parameters<typeof draw>) => {
    const shown = [beam, spot, ...hide].map((o) => o.visible);
    for (const o of [beam, spot, ...hide]) o.visible = false;
    draw(...a);
    [beam, spot, ...hide].forEach((o, i) => (o.visible = shown[i]));
  };
  // where her feet are on the canvas, and how far down the mirror goes, in drawing-buffer pixels
  const at = new THREE.Vector3();
  const placeFeet = () => {
    renderer.getDrawingBufferSize(size);
    at.set(0, 0, 0).project(camera);
    const foot = ((at.y + 1) / 2) * size.y;
    at.set(0, -DEPTH, 0).project(camera);
    const low = ((at.y + 1) / 2) * size.y;
    mat.uniforms.footY.value = foot;
    mat.uniforms.spanY.value = Math.max(1, foot - low);
  };
  placeFeet();
  const gelC = new THREE.Color();
  const warm = new THREE.Color(0xfff1e0);
  const tint = new THREE.Color();
  const poolTint = new THREE.Color();
  let gelWas = "";
  const t0 = performance.now();
  return {
    update(x, beat, gel, beamK, flashK) {
      if (gel !== gelWas) {
        gelWas = gel;
        gelC.set(gel);
        // the floor a little in the room's colour, the spot mostly warm white with some of it
        (mat.uniforms.color.value as THREE.Color).copy(warm).lerp(gelC, 0.3).multiplyScalar(0.8);
        tint.copy(warm).lerp(gelC, 0.35);
        beamMat.uniforms.color.value.copy(tint);
        poolMat.uniforms.color.value.copy(poolTint.copy(warm).lerp(gelC, 0.18));
      }
      // the beat: a lift on each one, falling away before the next (the looks that flash)
      const lift = beat === null || still() ? 0 : Math.exp(-(beat - Math.floor(beat)) * 6) * Math.min(1, flashK);
      beam.position.x = spot.position.x = x;
      beamMat.uniforms.strength.value = 0.2 * beamK * (1 + 0.5 * lift);
      beamMat.uniforms.time.value = still() ? 0 : (performance.now() - t0) / 1000;
      poolMat.uniforms.strength.value = Math.min(0.45, 0.2 * beamK * (1 + 0.6 * lift));
      mat.uniforms.strength.value = 0.55;
      return lift;
    },
    mirrored: () => mirror.visible,
    plain() {
      mirror.visible = false;
    },
    dispose() {
      scene.remove(mirror, beam, spot);
      mirror.dispose();
      mirror.geometry.dispose();
      beam.geometry.dispose();
      beamMat.dispose();
      spot.geometry.dispose();
      poolMat.dispose();
      poolTex.dispose();
    },
  };
}

export type Lamps = {
  /** the floor her shadow falls on (nothing to see but the shadow) */
  floor: THREE.Object3D;
  /** the room's colour: on her edges from behind, one side a little cooler than the other, and in what shines on her */
  gel: (color: string) => void;
  /** how much the lights lift on this beat (0 to 1) */
  lift: (k: number) => void;
  /** no cast shadows (a TV too slow for them) */
  plain: () => void;
  dispose: () => void;
};

/**
 * The light on her (Dec 22, with the figure made over: her skin, hair and clothes are lit as they'd be). A warm key from the
 * front and above, which casts her shadows on herself and on the floor; a soft fill from the other side; the room's colour
 * from behind her on both edges; and a small room of lit panels round her, seen only in what shines (sequins, satin, leather,
 * her eyes). `light`: an iPhone or iPad as the speaker (a smaller shadow map).
 */
export function stageLight(scene: THREE.Scene, renderer: THREE.WebGLRenderer, light: boolean): Lamps {
  // (Dec 24: less of it from straight in front, so she has a lit side and a shaded one: white cloth had no folds left in it)
  const hemi = new THREE.HemisphereLight(0xfff0f4, 0x2c1c34, 0.4);
  const key = new THREE.DirectionalLight(0xfff0e2, 1.9);
  key.position.set(1.9, 3.5, 3.7);
  key.target.position.set(0, 0.95, 0);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(light ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -1.1, right: 1.1, top: 1.2, bottom: -1.05, near: 0.5, far: 9 });
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.006;
  key.shadow.radius = 4;
  key.shadow.intensity = 0.85;
  const fill = new THREE.DirectionalLight(0xffe4ee, 0.5);
  fill.position.set(-2.4, 1.2, 3.6);
  const left = new THREE.DirectionalLight(0xffffff, RIM);
  left.position.set(-3, 2.3, -2.2);
  const right = new THREE.DirectionalLight(0xffffff, RIM);
  right.position.set(3, 2.3, -2.4);
  const all = [hemi, key, key.target, fill, left, right];
  scene.add(...all);

  // her shadow on the floor, gone before her canvas's sides
  const wide = { value: renderer.getDrawingBufferSize(new THREE.Vector2()).x };
  const mat = new THREE.ShadowMaterial({ opacity: 0.34 });
  mat.onBeforeCompile = (s) => {
    s.uniforms.wide = wide;
    s.fragmentShader = s.fragmentShader
      .replace("void main() {", "uniform float wide;\nvoid main() {")
      .replace("#include <tonemapping_fragment>", "gl_FragColor.a *= smoothstep( 0., wide * .22, gl_FragCoord.x ) * smoothstep( wide, wide * .78, gl_FragCoord.x );\n#include <tonemapping_fragment>");
  };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), mat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.001;
  floor.receiveShadow = true;
  scene.add(floor);

  // the lit panels, looked at from where she stands
  const room = new THREE.Scene();
  const panel = (color: THREE.ColorRepresentation, bright: number, w: number, h: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(bright), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
    return m.material;
  };
  room.background = new THREE.Color(0x0a0610);
  panel(0xffe9d6, 9, 7, 7, 3, 9, 9);
  const sideL = panel(0xffffff, 7, 5, 12, -14, 3, -5);
  const sideR = panel(0xffffff, 7, 5, 12, 14, 3, -6);
  panel(0xffd9c0, 1.2, 16, 4, 0, -8, 9);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let seen: THREE.WebGLRenderTarget | null = null;
  scene.environmentIntensity = 0.62;
  const c = new THREE.Color();
  const hsl = { h: 0, s: 0, l: 0 };
  return {
    floor,
    gel(color) {
      c.set(color).getHSL(hsl);
      // (a pale gel still colours her edges; and never so dark there's none)
      const s = Math.min(1, hsl.s * 1.1 + 0.1);
      const l = Math.min(0.62, Math.max(0.5, hsl.l));
      left.color.setHSL(hsl.h, s, l);
      right.color.setHSL((hsl.h + 0.86) % 1, s, l);
      sideL.color.copy(left.color).multiplyScalar(7);
      sideR.color.copy(right.color).multiplyScalar(7);
      const was = seen;
      seen = pmrem.fromScene(room, 0.02);
      scene.environment = seen.texture;
      was?.dispose();
    },
    lift(k) {
      left.intensity = right.intensity = RIM * (1 + 0.35 * k);
    },
    plain() {
      renderer.shadowMap.enabled = false;
      key.castShadow = false;
      floor.visible = false;
      scene.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | undefined;
        if (m && !Array.isArray(m)) m.needsUpdate = true;
      });
    },
    dispose() {
      scene.remove(...all, floor);
      key.shadow.dispose();
      floor.geometry.dispose();
      mat.dispose();
      room.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        (m.material as THREE.Material | undefined)?.dispose();
      });
      seen?.dispose();
      pmrem.dispose();
    },
  };
}
const RIM = 3.0;
