// 看图就会 (grow-C11): every game on the board has three rule frames, short enough to read at a glance,
// and none of them drinks where the table has its own penalty (全家模式 included).
import { strict as assert } from "node:assert";
import { statSync } from "node:fs";
import { GAMES } from "../src/games/registry";
import { FRAMES, type RuleFrame } from "../src/games/rules/frames";
import { drinks, ICONS, MOTIONS, POSES, PROPS, type Actor, type Scene } from "../src/games/rules/kit";

const board = GAMES.filter((g) => g.ready && !g.hidden).map((g) => g.id);
const ZH_MAX = 20;
const EN_MAX = 48;
const DRINK_ZH = /喝|酒|杯/;
const DRINK_EN = /\bdrinks?\b|\bglass\b/i;

assert.equal(Object.keys(ICONS).length <= 30, true, "at most 30 lucide props");
assert.deepEqual(Object.keys(FRAMES).sort(), [...board].sort(), "frames for exactly the games on the board");

const zhLength = (s: string) => [...s.replace(/\s/g, "")].length;
const actors = (scene: Scene) => [scene.left, scene.center, scene.right].filter((a): a is Actor => !!a);

function checkScene(where: string, scene: Scene) {
  const all = actors(scene);
  assert(all.length || scene.players, `${where}: something on the stage`);
  for (const a of all) {
    if ("mascot" in a) assert(POSES.includes(a.mascot), `${where}: pose ${a.mascot}`);
    else {
      assert(PROPS.includes(a.prop), `${where}: prop ${a.prop}`);
      if (a.label) assert([...a.label].length <= 2, `${where}: label ${a.label}`);
    }
    if (a.motion) assert(MOTIONS.includes(a.motion), `${where}: motion ${a.motion}`);
  }
}

function checkWords(where: string, say: { zh: string; en: string }) {
  assert(zhLength(say.zh) <= ZH_MAX, `${where}: ${say.zh} is ${zhLength(say.zh)} characters`);
  assert(say.en.length <= EN_MAX, `${where}: "${say.en}" is ${say.en.length} characters`);
  assert(say.zh.trim() && say.en.trim(), `${where}: both languages`);
}

let count = 0;
for (const id of board) {
  const frames = FRAMES[id] as RuleFrame[];
  assert.equal(frames.length, 3, `${id}: three frames`);
  frames.forEach((frame, i) => {
    const where = `${id} ${i + 1}`;
    checkWords(where, frame.say);
    checkScene(where, frame.scene);
    // a photograph is there, and light enough for a card on a phone's connection
    const shots = [frame.photo, frame.custom?.photo, frame.family?.photo].flatMap((p) => (p ? [p.zh, p.en] : []));
    for (const file of new Set(shots)) {
      const { size } = statSync(new URL(`../public${file}`, import.meta.url));
      assert(size > 5_000 && size < 80_000, `${where}: ${file} is ${Math.round(size / 1024)} KB`);
    }
    const drinking = DRINK_ZH.test(frame.say.zh) || DRINK_EN.test(frame.say.en) || drinks(frame.scene);
    if (drinking) assert(frame.custom, `${where}: drinks, so it needs a penalty version`);
    for (const [kind, dry] of [["custom", frame.custom], ["family", frame.family]] as const) {
      if (!dry) continue;
      checkWords(`${where} ${kind}`, dry.say);
      assert(!DRINK_ZH.test(dry.say.zh) && !DRINK_EN.test(dry.say.en), `${where}: the ${kind} words don't drink`);
      const scene = dry.scene ?? frame.scene;
      checkScene(`${where} ${kind}`, scene);
      assert(!drinks(scene), `${where}: the ${kind} picture has no drink`);
    }
    count++;
  });
}

console.log(`ok ${board.length} games, ${count} frames: lengths, pictures, and a penalty version wherever one drinks`);
