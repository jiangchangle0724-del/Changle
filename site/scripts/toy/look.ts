/**
 * Contact sheets of the toy: ?sheet=hair (or wear, tops, specs, beards, moves, random), &cols=5, &cell=240,
 * &yaw=-26, &view=head, &t=0.5 (how far into a move). Without `sheet`: one, alive.
 */
import { FIRST_TOY, randomToy, TOY_BEARDS, TOY_BROW, TOY_CHEEK, TOY_EYE, TOY_HAIRS, TOY_MOUTH, TOY_SPECS, TOY_TOPS, TOY_WEAR, type Toy } from "../../src/shared/toy";
import { MOVE, MOVES, type MoveId } from "../../src/account/toy/moves";
import { ToyStage, type View } from "../../src/account/toy/stage";

const q = new URLSearchParams(location.search);
const canvas = document.getElementById("c") as HTMLCanvasElement;
const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const rnd = seeded(Number(q.get("seed") ?? 7));
const base: Toy = { ...FIRST_TOY, ...(JSON.parse(q.get("toy") ?? "{}") as Partial<Toy>) };
const stage = new ToyStage({ canvas, toy: base, color: "#b072ff", still: q.has("still") || q.has("sheet"), view: (q.get("view") as View) ?? "full" });
Object.assign(window, { stage, base, randomToy, MOVES });
await stage.ready;
const what = q.get("sheet");
const strips = q.get("strip")?.split(",") as MoveId[] | undefined;
if (strips) {
  // a move as it really runs (springs, hair, what floats out), frame by frame: ?strip=wave,flip&n=12&every=0.12&from=0.2
  stage.stop();
  const n = Number(q.get("n") ?? 12);
  const every = Number(q.get("every") ?? 0.12);
  const sheet = document.getElementById("sheet")!;
  const cell = Number(q.get("cell") ?? 130);
  canvas.style.cssText = `width:${cell}px;height:${Math.round(cell * 1.25)}px;position:fixed;left:-999px`;
  stage.resize();
  sheet.style.gridTemplateColumns = `repeat(${n}, ${cell}px)`;
  const run = (s: number) => { for (let i = 0; i < Math.round(s * 60); i++) stage.step(1 / 60); };
  run(1.5);
  for (const id of strips) {
    const poke = id.startsWith("!") ? id.slice(1) : "";
    if (poke === "spin") Object.assign(stage, { spin: 24, windup: 0 });
    else if (poke) (stage.play("idle"), stage.poke(poke as "head"));
    else stage.play(id);
    await new Promise((ok) => setTimeout(ok, 250));
    run(Number(q.get("from") ?? 0.1));
    for (let i = 0; i < n; i++) {
      stage.draw();
      const f = document.createElement("figure");
      const img = new Image();
      img.src = canvas.toDataURL();
      f.append(img, Object.assign(document.createElement("figcaption"), { textContent: i ? "" : id }));
      sheet.append(f);
      await img.decode();
      run(every);
    }
  }
} else if (what) {
  canvas.style.display = "none";
  const cell = Number(q.get("cell") ?? 240);
  const yaw = Number(q.get("yaw") ?? 26);
  const many = Number(q.get("n") ?? 15);
  const lists: Record<string, [string, Partial<Toy> & { move?: MoveId }][]> = {
    hair: TOY_HAIRS.map((h, i) => [h.zh, { hair: h.id, hairColor: [1, 0, 4, 5, 0, 3, 2, 10, 0, 9, 1, 0, 11, 0, 2, 3, 0, 5, 13, 1, 0][i], skin: [1, 0, 2, 3, 5][i % 5] }]),
    wear: TOY_WEAR.map((w, i) => [w.zh, { wear: w.id, color: w.c, hair: (["messy", "curtain", "crop", "bob", "bun", "bowl", "twin", "sidepart", "buns", "pony", "mohawk", "bun", "curly", "spiky", "wavy"] as const)[i], hairColor: [1, 0, 0, 0, 2, 2, 10, 4, 0, 1, 13, 0, 3, 7, 3][i], skin: [1, 0, 5, 2][i % 4] }]),
    tops: TOY_TOPS.map((w, i) => [w.zh, { top: w.id, topColor: "c" in w ? w.c : -1, hair: (["messy", "messy", "bob", "wolf", "spiky", "messy", "curly", "curtain", "bun", "wavy", "sidepart", "bob", "twin", "long", "wavy", "crop", "bowl", "bowl", "slick"] as const)[i], hairColor: [1, 1, 0, 0, 0, 1, 3, 0, 2, 4, 10, 3, 5, 0, 2, 0, 0, 9, 13][i], skin: [1, 0, 2, 3][i % 4] }]),
    specs: TOY_SPECS.map((w, i) => [w.zh, { specs: w.id, frame: [0, 1, 0, 0, 5, 2, 0, 0][i], hair: (["messy", "messy", "curtain", "slick", "buns", "afro", "crop", "pony"] as const)[i], hairColor: [1, 1, 0, 4, 10, 0, 0, 1][i] }]),
    beards: TOY_BEARDS.map((w, i) => [w.zh, { beard: w.id, hair: (["messy", "sidepart", "mohawk", "dad"] as const)[i] }]),
    eyes: TOY_EYE.map((w, i) => [w.zh, { eye: w.id, iris: i % 8, hair: "crop" as const }]),
    mouths: TOY_MOUTH.map((w) => [w.zh, { mouth: w.id, hair: "crop" as const }]),
    brows: [...TOY_BROW.map((w): [string, Partial<Toy>] => [w.zh, { brow: w.id, hair: "crop" }]), ...TOY_CHEEK.map((w): [string, Partial<Toy>] => [w.zh, { cheek: w.id, hair: "crop" }])],
    moves: MOVES.map((m) => [m.zh, { move: m.id }]),
    random: Array.from({ length: many }, (_, i) => [String(i + 1), randomToy(rnd)]),
  };
  const list = lists[what] ?? [];
  const sheet = document.getElementById("sheet")!;
  sheet.style.gridTemplateColumns = `repeat(${q.get("cols") ?? 5}, ${cell}px)`;
  const tall = Math.round(cell * Number(q.get("ratio") ?? 1.15));
  for (const [name, o] of list) {
    const { move, ...toy } = o;
    await stage.dress({ ...base, ...toy });
    if (move) stage.play(move);
    await new Promise((ok) => setTimeout(ok, move ? 60 : 0));
    const pic = stage.shot({ w: cell, h: tall, yaw, view: (q.get("view") as View) ?? "full", stand: true, move, at: move ? Number(q.get("t") ?? 0.45) * MOVE[move].loop : 0 });
    const f = document.createElement("figure");
    const img = new Image();
    img.src = pic.toDataURL();
    f.append(img, Object.assign(document.createElement("figcaption"), { textContent: name }));
    sheet.append(f);
    await img.decode();
  }
}
document.title = "done";
