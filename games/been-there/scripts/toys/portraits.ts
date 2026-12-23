// The teams' faces while the 3D board is on (TeamFace in src/client/ui/common.tsx): each traveler from the
// chest up, a little from the side, in each of the game's moods, on nothing. Run by portraits.cjs.
import { ACESFilmicToneMapping, Color, DirectionalLight, HemisphereLight, PerspectiveCamera, PMREMGenerator, Scene, WebGLRenderer } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { readToy, Toy, type Act, type ToyIn, type Who } from "../../src/client/world3d/toy";

// (the order of the game's moods, art/characters.tsx Mood; each at its most telling moment)
const MOODS: [string, Act | null, number][] = [["idle", null, 0.5], ["happy", "cheer", 0.62], ["shock", "shock", 1.0], ["sad", "sad", 1.6], ["curious", "think", 1.2], ["smug", "smug", 1.1]];
/** How far down the frame's middle is from the top of the skull, and how much it takes in (the toy's lengths). */
const FRAME: Record<Who, { y: number; tall: number }> = {
  click: { y: 1.36, tall: 1.72 },
  snooze: { y: 1.5, tall: 1.98 },
  flaggy: { y: 1.5, tall: 1.98 },
  packy: { y: 1.42, tall: 1.86 },
  trunky: { y: 1.42, tall: 1.9 },
  globey: { y: 1.46, tall: 1.86 },
};
/** The winner on the poster (src/client/ui/reportPicture.ts): the same, a step back, so the whole hat and both hands are in it. */
const WIN = { up: 0.12, tall: 1.4 };

(window as unknown as { portraits: (files: Record<string, string>, cell: number, hero: number, win: number) => Promise<Record<string, string>> }).portraits = async (files, cell, hero, win) => {
  const r = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setClearColor(0x000000, 0);
  r.toneMapping = ACESFilmicToneMapping;
  r.toneMappingExposure = 1.0;
  const scene = new Scene();
  scene.environment = new PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const key = new DirectionalLight("#fff0dc", 2.1);
  key.position.set(-2.5, 3.4, 4);
  const rim = new DirectionalLight(new Color("#a9c6ff"), 2.2);
  rim.position.set(3.5, 2.5, -4);
  scene.add(new HemisphereLight("#e6ecff", "#4a3f60", 0.9), key, rim);
  const cam = new PerspectiveCamera(20, 1, 0.1, 40);
  const out: Record<string, string> = {};
  // (drawn at twice its size and brought down: the edges stay clean at a thumbnail's size)
  const shoot = async (who: Who, act: Act | null, t: number, size: number, back = false) => {
    const kit = await readToy(Uint8Array.from(atob(files[who]), (c) => c.charCodeAt(0)).buffer);
    const toy = new Toy(who, kit);
    toy.root.rotation.y = 0.3;
    scene.add(toy.root);
    const inn: ToyIn = { base: "idle", walk: null, drift: 0, air: 0, scared: false, mood: "idle", above: 0.12 };
    for (let k = 0; k < 60; k++) toy.update(1 / 60, inn);
    if (act) toy.do(act);
    for (let s = 0; s < t; s += 1 / 60) toy.update(1 / 60, inn);
    // (never in the middle of a blink)
    while (!act && toy.looks === "shut") toy.update(1 / 60, inn);
    const f = back ? { y: FRAME[who].y + WIN.up, tall: FRAME[who].tall * WIN.tall } : FRAME[who];
    const far = f.tall / 2 / Math.tan((10 * Math.PI) / 180);
    // (a jump doesn't take it out of its frame)
    const up = toy.root.children.length ? toy.mesh.skeleton.bones[0].parent!.position.y : 0;
    cam.position.set(0, f.y + up + far * 0.12, far);
    cam.lookAt(0, f.y + up, 0);
    r.setSize(size * 2, size * 2);
    r.render(scene, cam);
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d")!;
    g.imageSmoothingQuality = "high";
    g.drawImage(r.domElement, 0, 0, size, size);
    scene.remove(toy.root);
    return c;
  };
  for (const who of Object.keys(files) as Who[]) {
    const strip = document.createElement("canvas");
    strip.width = cell * MOODS.length;
    strip.height = cell;
    const g = strip.getContext("2d")!;
    for (const [i, [, act, t]] of MOODS.entries()) g.drawImage(await shoot(who, act, t, cell), i * cell, 0);
    out[`portrait-${who}`] = strip.toDataURL("image/webp", 0.86);
    out[`portrait-${who}-hero`] = (await shoot(who, "cheer", 0.62, hero)).toDataURL("image/webp", 0.86);
    out[`portrait-${who}-win`] = (await shoot(who, "cheer", 0.62, win, true)).toDataURL("image/webp", 0.86);
  }
  r.dispose();
  return out;
};
