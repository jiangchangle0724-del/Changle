// Load the processed travelers and clips exactly as the game does, and film them.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
const env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
(window as any).check = async (key: string, base: string, gesture: string | null, times: number[], yaw = 0.5) => {
  const [g, a] = await Promise.all([loader.loadAsync(`/final/${key}.glb`), loader.loadAsync('/final/anims.glb')]);
  const hipsY = Number(g.scene.children[0]?.userData?.hipsY) || 0.86;
  const canon = Number(a.scene.children[0]?.userData?.hipsY) || 0.86;
  const k = hipsY / canon;
  const fit = (c: THREE.AnimationClip) => new THREE.AnimationClip(c.name, c.duration, c.tracks.map((t) => { if (!/Hips\.position$/.test(t.name)) return t; const u = t.clone(); for (let i = 0; i < u.values.length; i++) u.values[i] *= k; return u; }));
  const clips = new Map(a.animations.map((c) => [c.name, c]));
  const mixer = new THREE.AnimationMixer(g.scene);
  const idle = fit(clips.get('idle')!);
  const b = mixer.clipAction(base === 'idle' ? idle : fit(clips.get(base)!));
  b.play();
  if (gesture) {
    const own = gesture === 'nod' || gesture === 'shake';
    const add = THREE.AnimationUtils.makeClipAdditive(fit(clips.get(gesture)!), 0, own ? undefined : idle);
    const ga = mixer.clipAction(add);
    ga.blendMode = THREE.AdditiveAnimationBlendMode;
    ga.play();
  }
  const names: string[] = [];
  g.scene.traverse((o) => names.push(o.name));
  const unbound = a.animations[0].tracks.map((t) => t.name.split('.')[0]).filter((n) => !g.scene.getObjectByName(n));
  const imgs: string[] = [];
  const W = 384, H = 576;
  renderer.setSize(W, H);
  for (const t of times) {
    mixer.setTime(t);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#1b2340');
    scene.environment = env;
    scene.environmentIntensity = 0.5;
    const key = new THREE.DirectionalLight('#fff1dc', 2.6); key.position.set(1.5, 3, 2.2);
    scene.add(key, new THREE.HemisphereLight('#bcd2ff', '#3a2c22', 0.7));
    const holder = new THREE.Group(); holder.rotation.y = yaw; holder.add(g.scene); scene.add(holder);
    const cam = new THREE.PerspectiveCamera(30, W / H, 0.01, 100); cam.position.set(0, 1.0, 4.4); cam.lookAt(0, 0.9, 0);
    renderer.render(scene, cam);
    imgs.push(renderer.domElement.toDataURL('image/png'));
  }
  return { imgs, hipsY, canon, unbound: unbound.slice(0, 10), nodes: names.length, dupes: names.filter((n) => /_\d+$/.test(n)).slice(0, 10) };
};
(window as any).checkReady = true;
