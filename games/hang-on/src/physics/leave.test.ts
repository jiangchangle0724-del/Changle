/**
 * 玩到一半有人走了、有人走开了、有人才来（12-24）。
 *
 * 以前谁走了都是收掉最后一个人的身体，后面的人跟着换到前一个人的身体里：手机局里房主排在最后，
 * 每走一个人他就被换一次。现在收掉的是走的那个人，别的人还是自己那个身体，手里抓着的、摔的次数、比分都跟着人走。
 */
import { describe, expect, test } from 'vitest';
import type { Level } from './level';
import { createSim, type PadInput, type Rules, type Sim, type SimEvent } from './world';
import { resultsOf } from '../results';

const dt = 1 / 60;
const idle: PadInput = { ax: 0, ay: 0, gl: false, gr: false };
function run(sim: Sim, seconds: number, inputs: (i: number) => PadInput = () => idle): SimEvent[] {
  const out: SimEvent[] = [];
  for (let k = 0; k < Math.round(seconds / dt); k++) {
    sim.players.forEach((_, i) => sim.setInput(i, inputs(i)));
    sim.step(dt);
    out.push(...sim.events);
  }
  return out;
}
/** 一大块平地，头顶一根横杆，右边终点，中间一个检查点。 */
function flat(extra: Partial<Level> = {}): Level {
  return {
    id: 'leave-test',
    world: 'table',
    w: 1600,
    h: 900,
    spawn: { x: 100, y: 500 },
    goal: { x: 1400, y: 380, w: 150, h: 150 },
    checkpoints: [{ x: 700, y: 516 }],
    rects: [
      { x: 0, y: 540, w: 1600, h: 200, kind: 'ground', material: 'wood' },
      { x: 300, y: 380, w: 700, h: 24, kind: 'peg', material: 'wood' },
    ],
    deathY: 1000,
    ...extra,
  };
}
const spots = [150, 420, 640, 860, 1080];
/** 五个人各站各的地方，颜色当记号。 */
async function five(rules: Rules = { mode: 'climb' }, level = flat()): Promise<Sim> {
  const sim = await createSim(level, 5, rules);
  sim.players.forEach((p, i) => {
    p.color = `#00000${i}`;
    p.deaths = i * 10;
    p.grabs = i;
    sim.teleport(i, spots[i]!, 516);
  });
  run(sim, 0.2);
  return sim;
}
const who = (sim: Sim): number[] => sim.players.map((p) => Number(p.color.slice(-1)));

describe('有人走了', () => {
  test('收掉的是他的身体；别的人原地不动，颜色、摔了几次、抓了几次都还是自己的，号往前挪', async () => {
    for (const k of [0, 2, 4]) {
      const sim = await five();
      const was = sim.players.map((p) => ({ x: p.body.x, y: p.body.y }));
      const bodies = sim.world.bodies.len();
      sim.dropPlayer(k);
      const left = [0, 1, 2, 3, 4].filter((i) => i !== k);
      expect(who(sim)).toEqual(left);
      expect(sim.players.map((p) => p.id)).toEqual([0, 1, 2, 3]);
      expect(sim.players.map((p) => p.deaths)).toEqual(left.map((i) => i * 10));
      sim.players.forEach((p, j) => expect(p.body).toMatchObject(was[left[j]!]!));
      // 一个身子、两只手各三节都收走了，没有留在世界里
      expect(bodies - sim.world.bodies.len()).toBe(7);
      run(sim, 0.5);
      sim.players.forEach((p, j) => expect(Math.abs(p.body.x - spots[left[j]!]!), `第 ${j} 个`).toBeLessThan(12));
      sim.destroy();
    }
  });

  test('走了以后各人还是管得动自己：推摇杆走的是自己，伸手抓的也是自己，事情记在自己头上', async () => {
    const sim = await five();
    sim.dropPlayer(1);
    // 原来的第 3 个人（现在第 2 个）往上伸手抓横杆，别的人不动
    sim.teleport(2, 860, 470);
    const evs = run(sim, 1, (i) => (i === 2 ? { ax: 0, ay: -1, gl: true, gr: true } : idle));
    expect(evs.filter((e) => e.type === 'grab').every((e) => e.type === 'grab' && e.player === 2)).toBe(true);
    expect(sim.players[2]!.arms.some((a) => a.grip)).toBe(true);
    const x = sim.players.map((p) => p.body.x);
    run(sim, 0.8, (i) => (i === 0 ? { ...idle, ax: 1 } : i === 2 ? { ax: 0, ay: -1, gl: true, gr: true } : idle));
    expect(sim.players[0]!.body.x).toBeGreaterThan(x[0]! + 20);
    expect(Math.abs(sim.players[1]!.body.x - x[1]!)).toBeLessThan(6);
    expect(Math.abs(sim.players[3]!.body.x - x[3]!)).toBeLessThan(6);
    sim.destroy();
  });

  test('抓着横杆的、手拉手的不会掉：走的不是他们就不松手；走的人被谁抓着，那只手松开', async () => {
    const sim = await five();
    // 3 号吊在横杆上，4 号抓着 3 号
    sim.teleport(3, 860, 470);
    run(sim, 1, (i) => (i === 3 ? { ax: 0, ay: -1, gl: true, gr: true } : idle));
    sim.teleport(4, sim.players[3]!.body.x + 6, sim.players[3]!.body.y + 62);
    const hold = (i: number): PadInput => (i === 3 || i === 4 ? { ax: 0, ay: -1, gl: true, gr: true } : idle);
    run(sim, 1.2, hold);
    const linked = sim.players[4]!.arms.some((a) => a.grip?.player === 3);
    expect(sim.players[3]!.arms.some((a) => a.grip?.rect)).toBe(true);
    sim.dropPlayer(0);
    expect(sim.players[2]!.arms.some((a) => a.grip?.rect), '吊着的还吊着').toBe(true);
    expect(sim.players[3]!.arms.some((a) => a.grip?.player === 2), '拉着的还是他').toBe(linked);
    run(sim, 0.5, (i) => hold(i + 1));
    expect(sim.players[2]!.dead).toBe(false);
    // 吊着的那个人走了：抓着他的手松开，没有手抓着不在的人
    sim.dropPlayer(2);
    expect(sim.players.flatMap((p) => p.arms).every((a) => a.grip?.player === undefined || a.grip.player < sim.players.length)).toBe(true);
    run(sim, 1);
    expect(who(sim)).toEqual([1, 2, 4]);
    sim.destroy();
  });

  test('比谁先、坐不住、抢元宝、接红包：名次、秒数、个数跟着人走，走了的不在名单上', async () => {
    const race = await five({ mode: 'race' });
    race.teleport(3, 1470, 516);
    run(race, 0.1);
    race.teleport(1, 1470, 516);
    run(race, 0.1);
    race.teleport(4, 700, 516);
    run(race, 0.1);
    expect(race.finishOrder).toEqual([3, 1]);
    race.dropPlayer(0);
    expect(race.finishOrder).toEqual([2, 0]);
    expect(race.passedBy(3), '自己过的检查点还是自己的').toBe(0);
    race.dropPlayer(2);
    expect(race.finishOrder).toEqual([0]);
    expect(resultsOf(race).order!.map(([i]) => i)).toEqual([0, 1, 2]);
    race.destroy();

    const last = await five({ mode: 'last' });
    last.teleport(2, 640, 1100);
    run(last, 0.1);
    last.teleport(0, 150, 1100);
    run(last, 0.1);
    expect(last.outOrder).toEqual([2, 0]);
    last.dropPlayer(1);
    expect(last.outOrder).toEqual([1, 0]);
    expect(last.players.map((p) => p.out)).toEqual([true, true, false, false]);
    run(last, 1);
    expect(last.won).toBe(false);
    last.destroy();

    const gold = await five({ mode: 'gold' }, flat({ ingot: { x: 760, y: 500 }, spawns: spots.map((x) => ({ x, y: 516 })) }));
    Object.assign(gold.gold!, { holdT: [0, 1, 2, 3, 4], holder: 3 });
    gold.dropPlayer(2);
    expect(gold.gold).toMatchObject({ holdT: [0, 1, 3, 4], holder: 2 });
    gold.dropPlayer(2);
    expect(gold.gold).toMatchObject({ holdT: [0, 1, 4], holder: -1 });
    gold.destroy();

    const rain = await five({ mode: 'rain' }, flat({ ingot: { x: 760, y: 500 }, spawns: spots.map((x) => ({ x, y: 516 })) }));
    rain.rain!.caught = [5, 6, 7, 8, 9];
    rain.dropPlayer(0);
    expect(rain.rain!.caught).toEqual([6, 7, 8, 9]);
    rain.destroy();
  });

  test('他走了以后才来的人从头开始：不接着用他的检查点、比分、停好的地方', async () => {
    const race = await five({ mode: 'race' });
    race.teleport(4, 700, 516);
    run(race, 0.1);
    race.dropPlayer(4);
    race.setPlayers(5);
    expect(race.passedBy(4)).toBe(-1);
    race.destroy();
    const last = await five({ mode: 'last' });
    last.teleport(4, 1080, 1100);
    run(last, 3);
    last.dropPlayer(4);
    expect(last.outOrder).toEqual([]);
    last.setPlayers(5);
    last.teleport(4, 1080, 1100);
    run(last, 3);
    // 掉下去的停在画面外面，不会一直往下掉
    expect(last.players[4]!.out).toBe(true);
    expect(last.players[4]!.body.y).toBeLessThan(1500);
    last.destroy();
  });

  test('每个人一份的数都记得跟着挪：多了一样新的，lists 里也要加', async () => {
    const sim = await five({ mode: 'race' });
    // 和真人玩的局面一样（顺手、手不许卡住），用得着的单子都建出来
    sim.live = true;
    sim.loosen();
    for (let i = 0; i < 5; i++) sim.teleport(i, 700, 516);
    run(sim, 0.5, () => ({ ax: 0.3, ay: -1, gl: true, gr: true }));
    // 五个人的局面里，长度正好是五的单子
    const lists = Object.entries(sim as unknown as Record<string, unknown>).filter(([, v]) => Array.isArray(v) && v.length === 5).map(([k]) => k);
    expect(lists).toEqual(expect.arrayContaining(['players', 'leads', 'offSolid', 'airCut', 'cpOf']));
    const known = ['players', 'leads', 'sneezes', 'gravSign', 'offSolid', 'airCut', 'squashed', 'cpOf'];
    expect(lists.filter((k) => !known.includes(k))).toEqual([]);
    sim.destroy();
  });
});

describe('有人走开了（手机断了、切出去了）', () => {
  test('一起闯关：别的人都到了就过关，不等他；他回来了还是要他到', async () => {
    const sim = await five();
    for (const i of [0, 1, 2, 3]) sim.teleport(i, 1420 + i * 30, 516);
    run(sim, 0.3);
    expect(sim.won, '他还在就等他').toBe(false);
    sim.setAway(4, true);
    run(sim, 0.1);
    expect(sim.won).toBe(true);
    expect(sim.players[4]!.body.x).toBeLessThan(1200);
    sim.destroy();
  });

  test('都走开了不算过关', async () => {
    const sim = await five();
    sim.players.forEach((_, i) => sim.setAway(i, true));
    run(sim, 0.3);
    expect(sim.won).toBe(false);
    sim.destroy();
  });

  test('比谁先：只剩走开的人没到就完', async () => {
    const sim = await five({ mode: 'race' });
    sim.setAway(4, true);
    sim.setAway(3, true);
    for (const i of [1, 0]) {
      sim.teleport(i, 1470, 516);
      run(sim, 0.1);
    }
    expect(sim.won).toBe(true);
    expect(sim.winners).toEqual([1]);
    sim.destroy();
  });
});

describe('坐不住打到一半才来的人', () => {
  test('这一局先看着：不算撑到最后，排在最后面，不写秒数', async () => {
    const sim = await createSim(flat(), 2, { mode: 'last' });
    run(sim, 4);
    sim.setPlayers(3);
    sim.sitOut(2);
    run(sim, 0.2);
    expect(sim.players[2]).toMatchObject({ dead: true, out: true, deaths: 0 });
    expect(sim.won).toBe(false);
    sim.teleport(0, 150, 1100);
    run(sim, 0.2);
    expect(sim.won).toBe(true);
    expect(sim.winners).toEqual([1]);
    expect(resultsOf(sim).order!.map(([i, t]) => [i, t === null])).toEqual([[1, false], [0, false], [2, true]]);
    sim.destroy();
  });
});
