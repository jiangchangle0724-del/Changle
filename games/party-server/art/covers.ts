// The songs' covers and the players' portraits, drawn by the TV's own dancers (src/client/stage): the
// teacher dressed for each song, caught in its pose (shared/signature.ts), and each 团子: its face, and
// itself standing and jumping. Run by scripts/covers.cjs, which saves them as assets/covers/<id>.webp
// and assets/people/<look>.webp, <look>-a.webp, <look>-b.webp.
import { AmbientLight, Color, DirectionalLight, NeutralToneMapping, PMREMGenerator, PerspectiveCamera, SRGBColorSpace, Scene, WebGLRenderer } from "three";
import { poseOf } from "../src/client/coach/moves";
import { exaggerate } from "../src/client/coach/pose";
import { faceOf, styleOf } from "../src/client/coach/style";
import { Dancer } from "../src/client/stage/dancer";
import { playerDress } from "../src/client/stage/dress";
import { gripsOf, handsOf } from "../src/client/stage/hands";
import { envScene } from "../src/client/stage/light";
import { unpack } from "../src/client/stage/pack";
import { outfitOf } from "../src/client/stage/outfits";
import type { Teacher } from "../src/client/stage/teacher";
import { Wardrobe } from "../src/client/stage/wardrobe";
import { LOOKS } from "../src/shared/looks";
import { COVERED, signatureOf } from "../src/shared/signature";
import { themeOf } from "../src/shared/themes";

/** Drawn this many times bigger, then brought down: smooth edges. */
const OVER = 3;

async function ready() {
  const pack = unpack(new Uint8Array(await (await fetch("/dancer.gz")).arrayBuffer()));
  const r = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.outputColorSpace = SRGBColorSpace;
  r.toneMapping = NeutralToneMapping;
  r.toneMappingExposure = 1.06;
  r.setClearColor(0, 0);
  const scene = new Scene();
  scene.environment = new PMREMGenerator(r).fromScene(envScene(), 0.03).texture;
  scene.environmentIntensity = 1.0;
  scene.add(new AmbientLight("#ffffff", 0.25));
  const key = new DirectionalLight("#fff4e6", 2.2);
  key.position.set(-2.6, 4.6, 5.2);
  scene.add(key);
  const cam = new PerspectiveCamera(20, 1, 0.1, 40);
  const wardrobe = new Wardrobe((n) => `/coach/${n}.gz`);
  let coach: Teacher | null = null;
  const player = new Dancer(pack, { small: true, build: { head: 1.3 } });
  player.mesh.castShadow = player.mesh.receiveShadow = false;

  /** The scene at w × h, as a webp's data URL. */
  const take = (w: number, h: number, q: number): string => {
    r.setSize(w * OVER, h * OVER, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    r.clear();
    r.render(scene, cam);
    // (in halves, so nothing is skipped on the way down)
    let from: HTMLCanvasElement = r.domElement;
    let at = OVER;
    while (at > 1) {
      const next = Math.max(1, at / 2);
      const c = document.createElement("canvas");
      c.width = Math.round(w * next);
      c.height = Math.round(h * next);
      const g = c.getContext("2d")!;
      g.imageSmoothingQuality = "high";
      g.drawImage(from, 0, 0, c.width, c.height);
      from = c;
      at = next;
    }
    return from.toDataURL("image/webp", q);
  };

  /** Where the picture begins and ends (px of a small one). */
  const reach = (w: number, h: number) => {
    const W = Math.round(w / 2);
    const H = Math.round(h / 2);
    r.setSize(W, H, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    r.clear();
    r.render(scene, cam);
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d")!;
    g.drawImage(r.domElement, 0, 0);
    const px = g.getImageData(0, 0, W, H).data;
    let [top, left, right] = [H, W, 0];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (px[(y * W + x) * 4 + 3]! < 90) continue;
        // (below the hips only the feet stick out: they're cut off anyway)
        if (y < H * 0.66) {
          left = Math.min(left, x);
          right = Math.max(right, x);
        }
        top = Math.min(top, y);
      }
    return { top, left, right, w: W, h: H };
  };

  /** `tall` metres in view at the dancer, the picture's middle at height y, seen from a little below. */
  const look = (tall: number, y: number, x = 0) => {
    const dist = tall / (2 * Math.tan((cam.fov * Math.PI) / 360));
    cam.position.set(x - 0.35, y - 0.34, dist);
    cam.lookAt(x, y, 0);
  };

  async function cover(id: string, w: number, h: number, q = 0.86, as?: { move: string; at: number }): Promise<string> {
    const song = id;
    const sig = signatureOf(id)!;
    const [move, at] = as ? [as.move, as.at] : sig.pose;
    scene.remove(player.mesh);
    if (coach) {
      scene.remove(coach.mesh);
      coach.dispose();
    }
    await wardrobe.suit(outfitOf(song).suit);
    coach = wardrobe.dressed(song)!;
    coach.cutOut = true;
    coach.mesh.traverse((o) => { o.castShadow = o.receiveShadow = false; });
    scene.add(coach.mesh);
    const doing = { kind: "move", id: move } as const;
    const st = styleOf(song);
    const pose = exaggerate(poseOf(doing, at, 0), st.big);
    coach.setFace(faceOf(move, at) ?? (st.face === "smile" ? "grin" : st.face));
    coach.setHands(...gripsOf(doing, at));
    coach.bones.still();
    coach.frame({ ...pose, rx: 0, rz: 0, px: pose.px * 0.4 }, 0);
    const t = themeOf(song);
    coach.rim(new Color(t.a).lerp(new Color("#ffffff"), 0.35), new Color(t.neon).lerp(new Color("#ffffff"), 0.2), 1.0);
    // looked at once from further off, to see how far its hands and its hat reach; then as big as fits:
    // cut off above the knees, nothing else out of the picture
    const TALL = 3.2;
    look(TALL, 1.3);
    const b = reach(w, h);
    const m = (px: number) => (px / b.h) * TALL;
    const top = 1.3 + TALL / 2 - m(b.top);
    const wide = m(b.right - b.left);
    let tall = Math.max((top - 0.50) / 0.955, Math.min(2.02, (wide / 0.96) * (h / w)));
    let mid = m((b.left + b.right) / 2 - b.w / 2);
    let head = top;
    const aim = () => look(tall, head + tall * 0.035 - tall / 2, mid);
    aim();
    // nearer by, a hand held out at the camera grows and can leave the picture: then a little further off
    for (let k = 0; k < 8; k++) {
      const c = reach(w, h);
      const out = [c.top < 2, c.left < 2, c.right > c.w - 3];
      if (!out.some(Boolean)) break;
      tall *= 1.05;
      if (out[0]) head += tall * 0.02;
      if (out[1] !== out[2]) mid += tall * (out[2] ? 0.03 : -0.03);
      aim();
    }
    return take(w, h, q);
  }

  function person(k: number, w: number, h: number, q = 0.86): string {
    if (coach) scene.remove(coach.mesh);
    scene.add(player.mesh);
    player.wear(playerDress(k));
    player.setFace("grin");
    player.setHands("open", "open");
    player.bones.still();
    player.frame(poseOf({ kind: "idle" }, 0, 4), 0);
    player.rim(new Color(LOOKS[k]!.color).lerp(new Color("#ffffff"), 0.5), new Color("#ffffff"), 0.9);
    look(1.34, 1.60);
    return take(w, h, q);
  }
  /** The whole 团子: standing with a hand up (0), or in the air with both (1), for its player's phone. */
  function whole(k: number, up: boolean, w: number, h: number, q = 0.86): string {
    if (coach) scene.remove(coach.mesh);
    scene.add(player.mesh);
    player.wear(playerDress(k));
    player.setFace(up ? "laugh" : "grin");
    player.setHands(...handsOf(up ? { kind: "cheer" } : { kind: "idle" }, 0));
    player.bones.still();
    player.frame(up ? { ...poseOf({ kind: "cheer" }, 0, 0), py: 0.05 } : poseOf({ kind: "idle" }, 0, 1), 0);
    player.rim(new Color(LOOKS[k]!.color).lerp(new Color("#ffffff"), 0.5), new Color("#ffffff"), 0.9);
    look(2.48, 1.15);
    return take(w, h, q);
  }
  Object.assign(window, { cover, person, whole, ids: COVERED, looks: LOOKS.length, moves: Object.fromEntries(COVERED.map((id) => [id, signatureOf(id)!.moves])), ready: true });
}
ready().catch((e) => {
  document.title = `failed: ${e}`;
  console.error(e);
});
