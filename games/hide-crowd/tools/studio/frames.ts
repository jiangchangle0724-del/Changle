// The studio (frames.mjs opens it in a browser): the rules in three pictures, played by the game's own
// people, one drawing at a time. Three little films, each a loop:
//   1 hide: you're the 团子 inside one of the passers-by (still: the page has the 团子 dive in and pop out)
//   2 walk: walk the way they walk (one stride of the walk they all share)
//   3 punch: spot another 团子, punch; it's knocked out of the body it was in
// And one for each of the other ways to play, with what the game itself draws for them (modeFx.ts):
//   hot: run where the flame leans, punch, it's theirs now, and 砰！
//   crown: it glints, you run over, punch, and it's yours
//   statues: walk while the big dumpling looks away; it turns, and one is still walking
import * as THREE from "three";
import { dangoPaint, paintDango, type DangoMood } from "../../src/client/dango";
import { hourAt } from "../../src/client/daylight";
import { LEGS, peopleKit, PERSON_SCALE, SCENE_PER_WORLD, setRim, setShine, WALK_SPEED, type PeopleKit, type Person } from "../../src/client/people";
import { addEffects } from "../../src/client/ui/effects";
import { addModeFx, type ModeFx, type ModeShow } from "../../src/client/ui/modeFx";
import { night, setLamps } from "../../src/client/ui/night";
import type { ArenaId, Mode } from "../../src/engine";

export const WIDE = 440;
export const TALL = 264;
/** drawn this much bigger, then made smaller: smooth edges */
const OVER = 2;
const NIGHT = "#0e0c22";
const PAPER = "#f5f3ff";
const GEL = "#7be55c";
const LEMON = "#f5df3b";

interface Set {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  floor: THREE.Texture;
}

/** a floor in a place's own colours, lit as it is at one hour there */
function stage(arena: ArenaId, hour: number, paint: (context: CanvasRenderingContext2D, size: number) => void, view: { high: number; pitch: number; y: number; x?: number }): Set {
  const scene = new THREE.Scene();
  const light = hourAt(arena, hour);
  const sky = new THREE.HemisphereLight();
  sky.color.setRGB(...light.sky);
  sky.groundColor.setRGB(...light.ground);
  sky.intensity = light.ambient * 1.08;
  const sun = new THREE.DirectionalLight();
  sun.color.setRGB(...light.sun);
  sun.intensity = Math.max(1.6, light.power) * 0.95;
  const round = THREE.MathUtils.degToRad(Math.max(-52, light.round));
  const up = THREE.MathUtils.degToRad(Math.max(38, light.up));
  sun.position.set(Math.sin(round) * Math.cos(up), Math.sin(up), Math.cos(round) * Math.cos(up)).multiplyScalar(20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 3;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 50 });
  const back = new THREE.DirectionalLight();
  back.color.setRGB(...light.back);
  back.intensity = light.backPower * 1.3;
  back.position.set(4, 9, -13);
  scene.add(sky, sun, back);
  setRim(`#${new THREE.Color(...light.back).getHexString()}`, light.rim);
  setShine(sky.color.r * sky.intensity, sky.color.g * sky.intensity, sky.color.b * sky.intensity);
  night.lampsOn.value = 0;
  setLamps([]);

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  paint(canvas.getContext("2d")!, 1024);
  const floor = new THREE.CanvasTexture(canvas);
  floor.colorSpace = THREE.SRGBColorSpace;
  floor.wrapS = floor.wrapT = THREE.RepeatWrapping;
  floor.repeat.set(5, 5);
  floor.anisotropy = 8;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: floor, roughness: 0.95 }));
  ground.receiveShadow = true;
  scene.add(ground);

  const camera = new THREE.PerspectiveCamera(20, WIDE / TALL, 0.5, 80);
  const away = view.high / 2 / Math.tan(THREE.MathUtils.degToRad(10));
  const pitch = THREE.MathUtils.degToRad(view.pitch);
  camera.position.set(view.x ?? 0, view.y + Math.sin(pitch) * away, Math.cos(pitch) * away);
  camera.lookAt(view.x ?? 0, view.y, 0);
  camera.updateMatrixWorld();
  return { scene, camera, floor };
}

/** flecks and bands, so a floor isn't one flat colour (its pattern repeats every 8 units) */
function flecks(context: CanvasRenderingContext2D, size: number, colors: string[], count: number, long: number): void {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let index = 0; index < count; index++) {
    context.fillStyle = colors[index % colors.length];
    context.globalAlpha = 0.5;
    context.fillRect(random() * size, random() * size, 2 + random() * long, 2 + random() * 3);
  }
  context.globalAlpha = 1;
}

/** a flat picture that faces the camera, over everything */
function card(scene: THREE.Scene, size: number, draw: (context: CanvasRenderingContext2D, size: number) => void): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  draw(canvas.getContext("2d")!, 256);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, toneMapped: false }));
  sprite.scale.setScalar(size);
  sprite.renderOrder = 20;
  scene.add(sprite);
  return sprite;
}

/** someone's 团子 over their head, with its tail (as marker.ts draws it) */
function dango(scene: THREE.Scene, seat: number, mood: DangoMood, tail = true): THREE.Sprite {
  const paint = dangoPaint(seat, NIGHT);
  return card(scene, 0.98, (context, size) => {
    if (tail) {
      context.beginPath();
      context.moveTo(size / 2 - 26, size - 66);
      context.lineTo(size / 2 + 26, size - 66);
      context.lineTo(size / 2, size - 16);
      context.closePath();
      context.lineJoin = "round";
      context.strokeStyle = NIGHT;
      context.lineWidth = 20;
      context.stroke();
      context.fillStyle = paint.body;
      context.fill();
    }
    paintDango(context, size / 2, 108, 200, mood, paint);
  });
}

function ring(scene: THREE.Scene, seat: number, x: number, z: number): void {
  const mesh = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.68, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: dangoPaint(seat, NIGHT).body, toneMapped: false, transparent: true, opacity: 0.92 }));
  mesh.position.set(x, 0.03, z);
  scene.add(mesh);
}

const OVERHEAD = 2.86;
const FRAME = 1000 / 60;

/** what a mode draws on the floor, over these people (their numbers are their bodies'), in the arena's own colours */
function modeOver(set: Set, mode: Mode, where: () => { x: number; z: number }[], group = new THREE.Group()): (time: number, show: Omit<ModeShow, "mode">, own?: number) => void {
  set.scene.add(group);
  const fx: ModeFx = addModeFx(
    group,
    mode,
    { core: LEMON, flame: "#ffb36b", edge: "#d4282c", gold: "#ffd58a", night: NIGHT, paper: "#fbf4e2", danger: "#ff8a7f", dough: "#fbf4e2", line: "#f6f2e8", font: "Unbounded, sans-serif" },
    { boom: "!", sneeze: "!", caught: "!" }
  );
  // (the film's words are for every language: an exclamation mark)
  const at = (body: number) => {
    const spot = where()[body];
    return spot ? { x: (spot.x - group.position.x) / group.scale.x, z: (spot.z - group.position.z) / group.scale.z, head: 1.66 } : null;
  };
  return (time, show, own) => {
    const me = own === undefined ? null : at(own);
    fx.update({ time, show: { mode, ...show }, receivedAt: Date.now(), own: me && { x: me.x, z: me.z, down: false }, at, camera: set.camera, reduced: false });
  };
}

let renderer: THREE.WebGLRenderer;
/** one drawing, as a PNG's address */
function shoot(set: Set): string {
  renderer.render(set.scene, set.camera);
  return renderer.domElement.toDataURL("image/png");
}

/** `person` somewhere, facing `turn` degrees round (0 the camera) */
function put(set: Set, kit: PeopleKit, look: number, x: number, z: number, turn: number): Person {
  const person = kit.spawn(look);
  person.root.position.set(x, 0, z);
  person.root.rotation.y = THREE.MathUtils.degToRad(turn);
  set.scene.add(person.root);
  return person;
}

const film: Record<string, (kit: PeopleKit) => string[]> = {
  hide(kit) {
    const set = stage("plaza", 0.12, (context, size) => {
      context.fillStyle = "#4b8d36";
      context.fillRect(0, 0, size, size);
      context.fillStyle = "#56993d";
      for (let band = 0; band < 4; band++) context.fillRect((band * size) / 4, 0, size / 8, size);
      flecks(context, size, ["#3f7a2c", "#74b04c"], 1_100, 9);
    }, { high: 4.0, pitch: 21, y: 1.5 });
    const cast = [put(set, kit, 13, -2.4, 0.1, 30), put(set, kit, 5, -1.3, -1.0, 14), put(set, kit, 0, 0, 0.35, 2), put(set, kit, 12, 1.3, -0.95, -16), put(set, kit, 3, 2.4, 0.15, -30)];
    let now = 0;
    for (let index = 0; index < 90; index++, now += FRAME) for (const person of cast) person.update(FRAME / 1000, now, 0, "idle", "hide", "calm", false);
    // (where the page puts the 团子 and its ring: ui/Frames.tsx)
    const on = (x: number, y: number, z: number) => {
      const at = new THREE.Vector3(x, y, z).project(set.camera);
      return [Math.round(((at.x + 1) / 2) * WIDE), Math.round(((1 - at.y) / 2) * TALL)];
    };
    console.log("the 团子 at", on(0, OVERHEAD, 0.35), "the ring at", on(0, 0.03, 0.35), "to", on(0.6, 0.03, 0.35), on(0, 0.03, 0.95), "the head at", on(0, 1.75, 0.35));
    return [shoot(set)];
  },

  walk(kit) {
    // (they go to the right, the camera with them: the slabs' joints slide the other way)
    const set = stage("gallery", 0.42, (context, size) => {
      context.fillStyle = "#a98a5c";
      context.fillRect(0, 0, size, size);
      flecks(context, size, ["#977849", "#bd9f70"], 900, 6);
      context.fillStyle = "#836640";
      for (let row = 0; row < 4; row++) {
        context.fillRect(0, (row * size) / 4, size, 7);
        for (let slab = 0; slab < 4; slab++) context.fillRect(((slab + (row % 2) / 2) * size) / 4, (row * size) / 4, 7, size / 4);
      }
    }, { high: 4.0, pitch: 21, y: 1.5 });
    const cast = [put(set, kit, 11, -2.05, 0, 62), put(set, kit, 0, 0, 0.1, 62), put(set, kit, 8, 2.05, 0, 62)];
    const marker = dango(set.scene, 0, "calm");
    marker.position.set(0.05, OVERHEAD, 0.1);
    marker.center.set(0.5, 0.42);
    ring(set.scene, 0, 0, 0.1);
    // one stride each, all in the same time
    const stride = (WALK as { duration: number }).duration * 1000;
    const pace = (person: Person) => (WALK_SPEED * PERSON_SCALE * person.size * LEGS) / SCENE_PER_WORLD;
    let now = 0;
    const COUNT = 8;
    const step = stride / Math.round(stride / FRAME);
    const strides = 5;
    const shots: string[] = [];
    const per = Math.round(stride / step);
    for (let index = 0; index < per * strides; index++, now += step) {
      for (const person of cast) person.update(step / 1000, now, pace(person), "walk", "hide", "calm", false);
      const last = index - per * (strides - 1);
      if (last >= 0 && Math.floor(((last + 1) * COUNT) / per) > Math.floor((last * COUNT) / per)) {
        const share = shots.length / COUNT;
        // (a slab is two units; a stride is about that)
        set.floor.offset.x = (share * 2) / 8;
        marker.position.y = OVERHEAD + Math.sin(share * Math.PI * 4) * 0.04;
        shots.push(shoot(set));
      }
    }
    return shots;
  },

  punch(kit) {
    const set = stage("market", 0.7, (context, size) => {
      context.fillStyle = "#565b82";
      context.fillRect(0, 0, size, size);
      flecks(context, size, ["#474b6e", "#6a7096"], 1_400, 5);
    }, { high: 4.0, pitch: 21, y: 1.5, x: 0.35 });
    const lamp = new THREE.PointLight("#ffb36b", 26, 14, 1.6);
    lamp.position.set(-2.5, 4.2, 2.5);
    set.scene.add(lamp);
    const you = put(set, kit, 0, -0.95, 0.15, 80);
    const them = put(set, kit, 12, 0.72, 0.05, -62);
    const passer = put(set, kit, 5, 2.75, -0.95, -24);
    const effects = addEffects(set.scene, { swoosh: PAPER, star: LEMON, rim: NIGHT, dust: "#8d92b8", smoke: "#8d92b8" });
    const yours = dango(set.scene, 0, "fierce");
    const glad = dango(set.scene, 0, "happy");
    const out = dango(set.scene, 1, "dizzy", false);
    for (const sprite of [yours, glad]) {
      sprite.center.set(0.5, 0.42);
      sprite.position.set(-0.95, OVERHEAD, 0.15);
    }
    ring(set.scene, 0, -0.95, 0.15);
    const point = card(set.scene, 1.15, (context, size) => {
      context.font = `800 150px Unbounded, sans-serif`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.lineJoin = "round";
      context.strokeStyle = NIGHT;
      context.lineWidth = 30;
      context.strokeText("+1", size / 2, size / 2);
      context.fillStyle = GEL;
      context.fillText("+1", size / 2, size / 2);
    });
    const HIT = 160;
    /** ms from the wind-up: when each drawing is taken */
    const TAKEN = [-60, 95, 175, 250, 340, 470, 640, 790];
    const shots: string[] = [];
    let now = 0;
    const cast = [you, them, passer];
    for (; now < 1_500; now += FRAME) for (const person of cast) person.update(FRAME / 1000, now, 0, "idle", "hide", "calm", false);
    const from = now;
    let struck = false;
    for (let into = -200; into <= 1_060; into += FRAME) {
      const at = from + 200 + into;
      const pose = into < 0 ? "idle" : into < HIT ? "windup" : into < HIT + 220 ? "punch" : "idle";
      you.update(FRAME / 1000, at, 0, pose, "swing", "calm", false);
      if (into >= HIT && !struck) {
        struck = true;
        effects.punch(-0.95, 0.15, THREE.MathUtils.degToRad(80), at);
        effects.impact(0.6, 1.3, 0.3, at);
        // (knocked down away from the blow)
        them.root.rotation.y = THREE.MathUtils.degToRad(-82);
      }
      them.update(FRAME / 1000, at, 0, into >= HIT ? "stunned" : "idle", "tag", "calm", false);
      passer.update(FRAME / 1000, at, 0, "idle", "hide", into > HIT + 60 ? "watch" : "calm", false);
      const flown = Math.min(1, Math.max(0, (into - HIT - 40) / 620));
      out.visible = into > HIT + 40;
      out.position.set(0.85 + flown * 0.95, 1.9 + Math.sin(flown * Math.PI * 0.62) * 1.32, 0.3);
      out.material.rotation = -flown * 0.42;
      out.scale.setScalar(0.62 + 0.36 * Math.min(1, flown * 2.2));
      yours.visible = into < HIT + 200;
      glad.visible = !yours.visible;
      const risen = Math.min(1, Math.max(0, (into - HIT - 300) / 320));
      point.visible = risen > 0;
      point.position.set(-2.15, 2.0 + risen * 0.62, 0.4);
      point.material.opacity = Math.min(1, risen * 2);
      effects.update(at, FRAME, set.camera, false);
      while (shots.length < TAKEN.length && into >= TAKEN[shots.length]) shots.push(shoot(set));
    }
    return shots;
  }
};

/** a run or a walk across, by the clock: where, and how fast (the rules' units a second) */
function going(from: number, to: number, start: number, end: number, now: number): { x: number; speed: number } {
  const k = Math.min(1, Math.max(0, (now - start) / (end - start)));
  return { x: from + (to - from) * k, speed: k > 0 && k < 1 ? Math.abs(to - from) / SCENE_PER_WORLD / ((end - start) / 1000) : 0 };
}
const turned = (person: Person, degrees: number) => (person.root.rotation.y = THREE.MathUtils.degToRad(degrees));

film.hot = (kit) => {
  const set = stage("plaza", 0.34, (context, size) => {
    context.fillStyle = "#4b8d36";
    context.fillRect(0, 0, size, size);
    context.fillStyle = "#56993d";
    for (let band = 0; band < 4; band++) context.fillRect((band * size) / 4, 0, size / 8, size);
    flecks(context, size, ["#3f7a2c", "#74b04c"], 1_100, 9);
  }, { high: 4.5, pitch: 24, y: 1.62 });
  const you = put(set, kit, 0, -2.3, 0.35, 88);
  const them = put(set, kit, 12, 1.25, 0.25, 28);
  const cast = [you, them, put(set, kit, 5, 2.75, -0.95, -24), put(set, kit, 3, -0.35, -1.35, 16)];
  const effects = addEffects(set.scene, { swoosh: PAPER, star: LEMON, rim: NIGHT, dust: "#8d92b8", smoke: "#cfc8bd" });
  const faces = { shock: dango(set.scene, 0, "shock"), happy: dango(set.scene, 0, "happy") };
  for (const face of Object.values(faces)) face.center.set(0.5, 0.42);
  const over = modeOver(set, "hot", () => cast.map((person) => ({ x: person.root.position.x, z: person.root.position.z })));
  const HIT = 900;
  const BOOM = 2_350;
  const TAKEN = [120, 460, 830, 950, 1_350, 2_000, 2_420, 2_640];
  const shots: string[] = [];
  let struck = false;
  for (let index = 0; index < 60; index++) for (const person of cast) person.update(FRAME / 1000, index * FRAME, 0, "idle", "hide", "calm", false);
  over(999, {});
  for (let into = 0; into <= 2_700; into += FRAME) {
    const at = 1_000 + into;
    const run = going(-2.3, -0.1, 0, 720, into);
    you.root.position.x = run.x;
    const pose = into < 720 ? "walk" : into < HIT - 160 ? "idle" : into < HIT ? "windup" : into < HIT + 220 ? "punch" : "idle";
    you.update(FRAME / 1000, at, run.speed, pose, "swing", "calm", false);
    if (into >= HIT && !struck) {
      struck = true;
      effects.punch(-0.1, 0.35, THREE.MathUtils.degToRad(88), at);
      effects.impact(1.05, 1.3, 0.45, at);
      turned(them, -88);
    }
    if (into > 1_800) turned(you, 60);
    them.update(FRAME / 1000, at, 0, into >= HIT && into < HIT + 750 ? "stunned" : into >= BOOM ? "stunned" : "idle", "tag", into > 1_700 ? "fright" : "calm", false);
    for (const passer of cast.slice(2)) passer.update(FRAME / 1000, at, 0, "idle", "hide", into > HIT + 60 ? "watch" : "calm", false);
    const mine = into < HIT + 60;
    faces.shock.visible = mine;
    faces.happy.visible = !mine;
    faces.shock.position.set(you.root.position.x, OVERHEAD, 0.35);
    faces.happy.position.set(you.root.position.x, OVERHEAD, 0.35);
    over(
      at,
      {
        mine: mine ? { heat: 0.35 + into / 2_200, lean: into < 600 ? 0 : null } : null,
        glow: !mine && into < BOOM ? { body: 1, seat: 1 } : null,
        haste: mine ? 0.2 : Math.min(1, (into - HIT) / 1_200),
        marks: into >= BOOM ? [{ id: 1, kind: "boom", body: 1 }] : []
      },
      mine ? 0 : undefined
    );
    if (into >= BOOM && into < BOOM + FRAME) effects.smoke(1.25, 0.25, at);
    effects.update(at, FRAME, set.camera, false);
    while (shots.length < TAKEN.length && into >= TAKEN[shots.length]) shots.push(shoot(set));
  }
  return shots;
};

film.crown = (kit) => {
  const set = stage("market", 0.7, (context, size) => {
    context.fillStyle = "#565b82";
    context.fillRect(0, 0, size, size);
    flecks(context, size, ["#474b6e", "#6a7096"], 1_400, 5);
  }, { high: 4.5, pitch: 24, y: 1.62 });
  const lamp = new THREE.PointLight("#ffb36b", 26, 14, 1.6);
  lamp.position.set(-2.5, 4.2, 2.5);
  set.scene.add(lamp);
  const you = put(set, kit, 0, -2.25, 0.35, 40);
  const them = put(set, kit, 8, 1.35, 0.2, -20);
  const cast = [you, them, put(set, kit, 11, 2.85, -0.8, -30), put(set, kit, 3, -0.3, -1.3, 10)];
  const effects = addEffects(set.scene, { swoosh: PAPER, star: LEMON, rim: NIGHT, dust: "#8d92b8", smoke: "#8d92b8" });
  const faces = { calm: dango(set.scene, 0, "calm"), happy: dango(set.scene, 0, "happy") };
  for (const face of Object.values(faces)) face.center.set(0.5, 0.42);
  ring(set.scene, 0, 0, 0.35);
  const feet = set.scene.children[set.scene.children.length - 1];
  const over = modeOver(set, "crown", () => cast.map((person) => ({ x: person.root.position.x, z: person.root.position.z })));
  const HIT = 1_700;
  const TAKEN = [80, 560, 800, 1_180, 1_640, 1_760, 2_060, 2_520];
  const shots: string[] = [];
  let struck = false;
  for (let index = 0; index < 60; index++) for (const person of cast) person.update(FRAME / 1000, index * FRAME, 0, "idle", "hide", "calm", false);
  over(999, {});
  for (let into = 0; into <= 2_600; into += FRAME) {
    const at = 1_000 + into;
    const run = going(-2.25, 0.02, 780, 1_480, into);
    you.root.position.x = run.x;
    if (into > 700) turned(you, 88);
    const pose = into < 780 ? "idle" : into < 1_480 ? "walk" : into < HIT - 160 ? "idle" : into < HIT ? "windup" : into < HIT + 220 ? "punch" : "idle";
    you.update(FRAME / 1000, at, run.speed, pose, "swing", "calm", false);
    if (into >= HIT && !struck) {
      struck = true;
      effects.punch(0.02, 0.35, THREE.MathUtils.degToRad(88), at);
      effects.impact(1.15, 1.3, 0.4, at);
      turned(them, -88);
    }
    if (into > 2_000) turned(you, 40);
    them.update(FRAME / 1000, at, 0, into >= HIT ? "stunned" : "idle", "tag", "calm", false);
    for (const passer of cast.slice(2)) passer.update(FRAME / 1000, at, 0, "idle", "hide", into > HIT + 60 ? "watch" : "calm", false);
    const won = into >= HIT + 240;
    faces.calm.visible = !won;
    faces.happy.visible = won;
    for (const face of Object.values(faces)) face.position.set(you.root.position.x, OVERHEAD, 0.35);
    feet.position.x = you.root.position.x;
    over(at, { crowned: won, marks: into >= 260 ? [{ id: 1, kind: "glint", body: 1 }] : [] }, 0);
    effects.update(at, FRAME, set.camera, false);
    while (shots.length < TAKEN.length && into >= TAKEN[shots.length]) shots.push(shoot(set));
  }
  return shots;
};

film.statues = (kit) => {
  const set = stage("gallery", 0.3, (context, size) => {
    context.fillStyle = "#a98a5c";
    context.fillRect(0, 0, size, size);
    flecks(context, size, ["#977849", "#bd9f70"], 900, 6);
    context.fillStyle = "#836640";
    for (let row = 0; row < 4; row++) {
      context.fillRect(0, (row * size) / 4, size, 7);
      for (let slab = 0; slab < 4; slab++) context.fillRect(((slab + (row % 2) / 2) * size) / 4, (row * size) / 4, 7, size / 4);
    }
  }, { high: 5.3, pitch: 27, y: 1.95 });
  const from = [-2.75, -1.15, 0.6];
  const cast = [put(set, kit, 0, from[0], 0.75, 88), put(set, kit, 12, from[1], 0.35, 88), put(set, kit, 11, from[2], 0.95, 88)];
  const effects = addEffects(set.scene, { swoosh: PAPER, star: LEMON, rim: NIGHT, dust: "#8d92b8", smoke: "#8d92b8" });
  const faces = { calm: dango(set.scene, 0, "calm"), happy: dango(set.scene, 0, "happy") };
  for (const face of Object.values(faces)) face.center.set(0.5, 0.42);
  ring(set.scene, 0, 0, 0.75);
  const feet = set.scene.children[set.scene.children.length - 1];
  // (the big dumpling, its lines with it, brought down to the film's size and in behind them)
  const group = new THREE.Group();
  group.scale.setScalar(0.62);
  group.position.set(-0.42, 0, 0.25);
  const over = modeOver(set, "statues", () => cast.map((person) => ({ x: person.root.position.x, z: person.root.position.z })), group);
  const CALL = 1_150;
  const STOP = 2_000;
  const SEEN = 2_420;
  const AWAY = 3_250;
  const TAKEN = [250, 760, 1_420, 2_150, 2_480, 2_860, 3_550, 3_950];
  const shots: string[] = [];
  for (let index = 0; index < 60; index++) for (const person of cast) person.update(FRAME / 1000, index * FRAME, 0, "idle", "hide", "calm", false);
  over(999, { beat: { phase: "go", n: 0, sinceMs: 1_000, laps: 1 } });
  /** how far each has walked by now: they stop with the stop, all but the one in the middle */
  const walked = (index: number, into: number) => {
    const first = Math.min(into, index === 1 ? SEEN : STOP - 80);
    const later = index === 1 ? 0 : Math.max(0, into - AWAY - 60);
    return (first + later) * 0.00062;
  };
  for (let into = 0; into <= 4_000; into += FRAME) {
    const at = 1_000 + into;
    cast.forEach((person, index) => {
      const before = walked(index, into - FRAME);
      const now = walked(index, into);
      const speed = Math.max(0, now - before) / SCENE_PER_WORLD / (FRAME / 1000);
      person.root.position.x = from[index] + now;
      const out = index === 1 && into >= SEEN;
      person.update(FRAME / 1000, at, out ? 0 : speed, out ? "stunned" : speed > 0.3 ? "walk" : "idle", "tag", into > SEEN && index !== 1 ? "watch" : "calm", false);
    });
    const x = cast[0].root.position.x;
    faces.calm.visible = into < STOP || into > AWAY;
    faces.happy.visible = !faces.calm.visible;
    for (const face of Object.values(faces)) face.position.set(x, OVERHEAD, 0.75);
    feet.position.x = x;
    const beat = into < CALL ? { phase: "go" as const, sinceMs: into } : into < STOP ? { phase: "call" as const, sinceMs: into - CALL, callMs: STOP - CALL } : into < AWAY ? { phase: "stop" as const, sinceMs: into - STOP } : { phase: "go" as const, sinceMs: into - AWAY };
    over(at, { beat: { ...beat, n: into < AWAY ? 0 : 1, laps: 1 }, marks: into >= SEEN ? [{ id: 1, kind: "caught", body: 1 }] : [] });
    effects.update(at, FRAME, set.camera, false);
    while (shots.length < TAKEN.length && into >= TAKEN[shots.length]) shots.push(shoot(set));
  }
  return shots;
};

let WALK: THREE.AnimationClip;

declare global {
  interface Window {
    studio: { ready: Promise<void>; film: (name: string) => string[] };
  }
}

let kit: PeopleKit;
window.studio = {
  ready: (async () => {
    renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(WIDE * OVER, TALL * OVER);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    document.body.appendChild(renderer.domElement);
    kit = await peopleKit();
    const someone = kit.spawn(0) as unknown as { walk: THREE.AnimationAction };
    WALK = someone.walk.getClip();
    await document.fonts.load("800 40px Unbounded");
  })(),
  film: (name) => film[name](kit)
};
