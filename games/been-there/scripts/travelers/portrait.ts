// Portraits of the travelers for the game's chips: each character in each mood (its gesture at its
// most telling moment), waist up, studio-lit, on nothing (the page puts a ring of the team's colour
// round it). Loads the shipped travelers and clips as the game does.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
const env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
let animsP: Promise<any> | null = null;

interface Opts { yaw?: number; dist?: number; drop?: number; lift?: number; fov?: number; base?: string; baseT?: number }

(window as any).names = async (key: string) => {
  const g = await loader.loadAsync(`/final/${key}.glb`);
  const n: string[] = [];
  g.scene.traverse((o) => n.push(o.name));
  return n;
};

(window as any).portrait = async (key: string, gesture: string | null, times: number[], size: number, o: Opts = {}) => {
  const g = await loader.loadAsync(`/final/${key}.glb`);
  animsP = animsP ?? loader.loadAsync('/final/anims.glb');
  const a = await animsP;
  const hipsY = Number(g.scene.children[0]?.userData?.hipsY) || 0.86;
  const canon = Number(a.scene.children[0]?.userData?.hipsY) || 0.86;
  const k = hipsY / canon;
  const fit = (c: THREE.AnimationClip) =>
    new THREE.AnimationClip(c.name, c.duration, c.tracks.map((t) => {
      if (!/Hips\.position$/.test(t.name)) return t;
      const u = t.clone();
      for (let i = 0; i < u.values.length; i++) u.values[i] *= k;
      return u;
    }));
  const clips = new Map<string, THREE.AnimationClip>(a.animations.map((c: THREE.AnimationClip) => [c.name, c]));
  const scene = new THREE.Scene();
  scene.environment = env;
  scene.environmentIntensity = 0.55;
  const keyL = new THREE.DirectionalLight('#fff0dc', 2.7);
  keyL.position.set(-1.4, 2.6, 2.4);
  const rim = new THREE.DirectionalLight('#9cc0ff', 2.2);
  rim.position.set(1.8, 1.6, -2.2);
  const fill = new THREE.DirectionalLight('#cfd9ff', 0.6);
  fill.position.set(2.2, 0.6, 1.6);
  scene.add(keyL, rim, fill, new THREE.HemisphereLight('#dfe7ff', '#2b2342', 0.6));
  const body = g.scene;
  scene.add(body);
  body.updateMatrixWorld(true);
  // what it holds, kept upright as the game does (world3d/main.ts holdUp)
  const bq = body.getWorldQuaternion(new THREE.Quaternion()).invert();
  const upright: { node: THREE.Object3D; rel: THREE.Quaternion; own: THREE.Quaternion }[] = [];
  body.traverse((n) => {
    if (n.name.startsWith('prop-up')) upright.push({ node: n, rel: bq.clone().multiply(n.getWorldQuaternion(new THREE.Quaternion())), own: n.quaternion.clone() });
  });
  const mixer = new THREE.AnimationMixer(body);
  const idle = fit(clips.get('idle')!);
  const baseClip = o.base && o.base !== 'idle' ? fit(clips.get(o.base)!) : idle;
  const ba = mixer.clipAction(baseClip);
  ba.play();
  let ga: THREE.AnimationAction | null = null;
  if (gesture) {
    const own = gesture === 'nod' || gesture === 'shake';
    // (a copy: makeClipAdditive changes the clip it's given, and the clips are loaded once)
    const add = THREE.AnimationUtils.makeClipAdditive(fit(clips.get(gesture)!.clone()), 0, own ? undefined : idle);
    ga = mixer.clipAction(add);
    ga.blendMode = THREE.AdditiveAnimationBlendMode;
    ga.play();
  }
  renderer.setSize(size, size);
  const cam = new THREE.PerspectiveCamera(o.fov ?? 24, 1, 0.01, 100);
  const out: string[] = [];
  for (const t of times) {
    mixer.setTime(t);
    body.updateMatrixWorld(true);
    if (upright.length) {
      const bw = body.getWorldQuaternion(new THREE.Quaternion());
      for (const u of upright) {
        const hand = u.node.parent!.getWorldQuaternion(new THREE.Quaternion());
        const want = bw.clone().multiply(u.rel);
        u.node.quaternion.copy(u.own).slerp(hand.invert().multiply(want), 0.88);
      }
      body.updateMatrixWorld(true);
    }
    // waist up, a little from the side and above, the head a third down
    let head: THREE.Object3D | undefined;
    body.traverse((n) => { if (!head && /head$/i.test(n.name) && !/top|end|nub/i.test(n.name)) head = n; });
    const h = head ? head.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 1.6, 0);
    const look = new THREE.Vector3(0, h.y - (o.drop ?? 0.2), 0);
    const yaw = o.yaw ?? 0.42;
    const d = o.dist ?? 2.0;
    cam.position.set(Math.sin(yaw) * d, look.y + (o.lift ?? 0.12), Math.cos(yaw) * d);
    cam.lookAt(look);
    renderer.render(scene, cam);
    out.push(renderer.domElement.toDataURL('image/png'));
  }
  return out;
};
(window as any).portraitReady = true;
