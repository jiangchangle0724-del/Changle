// The things in the middle of the board on a stand, one to a cell (sheet.cjs), to judge them by.
import { ACESFilmicToneMapping, Bone, Color, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, Skeleton, SkinnedMesh, WebGLRenderer } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { readMesh, vinyl, type Head } from "../../src/client/world3d/toy";

interface Shot { names: string[]; cols: number; size: number; pitch: number; yaw?: number; wide?: number; aim?: number; night?: number; tall?: number }
(window as unknown as { shoot: (file: string, s: Shot) => Promise<string> }).shoot = async (b64, s) => {
  const { geo, head } = await readMesh<Head & { joints: string[] }>(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer);
  const r = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.toneMapping = ACESFilmicToneMapping;
  r.toneMappingExposure = 1.05;
  r.shadowMap.enabled = true;
  r.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  scene.background = new Color(s.night ? "#1c2036" : "#7fc4e8");
  scene.environment = new PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = s.night ? 0.25 : 0.6;
  const key = new DirectionalLight("#fff0dc", s.night ? 0.5 : 2.3);
  key.position.set(-3, 6, 3.4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -0.5, right: 0.5, top: 0.6, bottom: -0.4, near: 1, far: 14 });
  key.shadow.normalBias = 0.004;
  key.shadow.radius = 3;
  const rim = new DirectionalLight("#9cc0ff", 1.5);
  rim.position.set(3, 3, -5);
  const floor = new Mesh(new PlaneGeometry(20, 20), new MeshStandardMaterial({ color: "#8fd46a", roughness: 0.6 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(new HemisphereLight("#dfe7ff", "#2b2342", s.night ? 0.35 : 1.05), key, rim, floor);
  const bones = head.joints.map(() => new Bone());
  const mesh = new SkinnedMesh(geo, vinyl(null, { value: s.night ?? 0 }));
  for (const b of bones) mesh.add(b);
  mesh.bind(new Skeleton(bones));
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  const out = document.createElement("canvas");
  const rows = Math.ceil(s.names.length / s.cols), h = Math.round(s.size * (s.tall ?? 1.15));
  out.width = s.cols * s.size;
  out.height = rows * h;
  const g = out.getContext("2d")!;
  r.setSize(s.size, h);
  const cam = new PerspectiveCamera(22, s.size / h, 0.1, 60);
  const a = (s.pitch * Math.PI) / 180, aim = s.aim ?? 0.17, far = (s.wide ?? 0.5) / (2 * Math.tan((11 * Math.PI) / 180)) ;
  cam.position.set(0, aim + Math.sin(a) * far, Math.cos(a) * far);
  cam.lookAt(0, aim, 0);
  for (const [i, n] of s.names.entries()) {
    bones.forEach((b, k) => {
      b.scale.setScalar(head.joints[k] === n || (n.startsWith("mark-") && head.joints[k] === n.replace("mark", "plate")) ? 1 : 0);
      b.position.set(0, head.joints[k] === n.replace("mark", "plate") && n.startsWith("mark-") ? -0.02 : 0, 0);
      b.rotation.y = ((s.yaw ?? 0) * Math.PI) / 180;
    });
    r.render(scene, cam);
    g.drawImage(r.domElement, (i % s.cols) * s.size, Math.floor(i / s.cols) * h);
    g.fillStyle = "#1c2036";
    g.font = `600 ${Math.round(s.size / 14)}px sans-serif`;
    g.fillText(n.replace("mark-", ""), (i % s.cols) * s.size + 8, Math.floor(i / s.cols) * h + s.size / 11);
  }
  r.dispose();
  return out.toDataURL("image/png");
};
