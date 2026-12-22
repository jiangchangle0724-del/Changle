// The sky over a place: only seen when the camera comes down low (a round's opening, the replay, the
// winner's ring). A dome in one draw: overhead to the horizon, the glow round the sun, a moon, the stars.
import * as THREE from "three";
import type { Hour, Rgb } from "../daylight";

const VERTEX = `
varying vec3 vWay;
void main() {
  vWay = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAGMENT = `
uniform vec3 zenith;
uniform vec3 horizon;
uniform vec3 glow;
uniform vec3 sunWay;
uniform vec3 moonWay;
uniform float stars;
uniform float time;
varying vec3 vWay;
float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
void main() {
  vec3 way = normalize(vWay);
  float up = clamp(way.y, 0.0, 1.0);
  vec3 color = mix(horizon, zenith, pow(smoothstep(0.0, 0.62, up), 0.72));
  // the sun's glow, widest along the horizon
  float near = max(0.0, dot(normalize(way * vec3(1.0, 1.7, 1.0)), sunWay));
  color += glow * (0.55 * pow(near, 7.0) + 0.5 * pow(near, 48.0)) * (1.0 - 0.75 * stars);
  if (stars > 0.01) {
    vec3 cell = floor(way * 62.0);
    vec3 offset = fract(way * 62.0) - 0.5;
    float lucky = hash(cell);
    float star = step(0.985, lucky) * smoothstep(0.32, 0.04, length(offset + 0.25 * (vec3(hash(cell + 1.0), hash(cell + 2.0), hash(cell + 3.0)) - 0.5)));
    color += vec3(0.95, 0.97, 1.0) * star * stars * smoothstep(0.05, 0.3, up) * (0.65 + 0.35 * sin(time * (1.0 + 3.0 * lucky) + lucky * 700.0));
    float moon = dot(way, moonWay);
    color += vec3(1.0, 0.96, 0.86) * stars * (1.25 * smoothstep(0.99905, 0.9993, moon) + 0.16 * pow(max(0.0, moon), 220.0));
  }
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export interface Sky {
  update(hour: Hour, time: number, reduced: boolean): void;
  dispose(): void;
}

export function addSky(scene: THREE.Scene): Sky {
  const uniforms = {
    zenith: { value: new THREE.Vector3() },
    horizon: { value: new THREE.Vector3() },
    glow: { value: new THREE.Vector3() },
    sunWay: { value: new THREE.Vector3(0, 0, -1) },
    moonWay: { value: new THREE.Vector3(0.36, 0.2, -1).normalize() },
    stars: { value: 0 },
    time: { value: 0 }
  };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.BackSide, depthWrite: false, fog: false });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), material);
  dome.name = "sky";
  dome.userData.noShadow = true;
  dome.frustumCulled = false;
  // (after everything solid: only what's left of the screen is painted)
  dome.renderOrder = 5;
  scene.add(dome);
  const set = (vector: THREE.Vector3, color: Rgb) => vector.set(color[0], color[1], color[2]);
  return {
    update(hour, time, reduced) {
      set(uniforms.zenith.value, hour.zenith);
      set(uniforms.horizon.value, hour.horizon);
      set(uniforms.glow.value, hour.glow);
      // (the sun goes down behind the place, on its left, wherever the light comes from)
      uniforms.sunWay.value.set(-0.75, Math.max(0.02, Math.sin((hour.up * Math.PI) / 180) * 0.6), -1).normalize();
      uniforms.stars.value = hour.stars;
      if (!reduced) uniforms.time.value = time / 1000;
    },
    dispose() {
      scene.remove(dome);
      dome.geometry.dispose();
      material.dispose();
    }
  };
}
