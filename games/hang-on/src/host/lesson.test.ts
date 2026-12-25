/** 卡住了就叫陪练（12-24）：什么时候问、放哪一段、放起来对不对。 */
import { describe, expect, test } from 'vitest';
import { loadLesson, Tape, type LessonFile } from '../lessons';
import { FEST_LEVELS, SOLO_LEVELS } from '../levels';
import { forPlayers, type Level, type Pt } from '../physics/level';
import { clipAt, FALLS, IDLE_S, Lesson, Reach, Stuck, type World } from './lesson';

const ALONE = [...SOLO_LEVELS, ...FEST_LEVELS];
const levelOf = (id: string): Level => forPlayers(ALONE.find((l) => l.id === id) as Level, 1);
const tapeOf = async (id: string): Promise<Tape> => new Tape((await loadLesson(id)) as LessonFile);
const at = (t: Tape, i: number): Pt => ({ x: t.x[i]!, y: t.y[i]! });
/** 录到第 i 张，门和钥匙是什么样。 */
const world = (t: Tape, i: number): World => {
  const d = t.done(i);
  return { keys: d.keys.map((k) => ({ found: !!(k & 1), used: !!(k & 2) })), gates: d.gates.map((open) => ({ open })) };
};

describe('跟到哪儿了', () => {
  test.each(ALONE.map((l) => l.id))('%s：照着他走一遍，一路跟到头，不会当成卡住了', async (id) => {
    const t = await tapeOf(id);
    const reach = new Reach(t);
    const stuck = new Stuck(t, reach);
    let nags = 0;
    for (const l of t.legs) {
      for (let i = l.from; i < l.to; i++) {
        reach.step(at(t, i), l.cp, world(t, i));
        // 跟到的那一张就在旁边，不会落在后头老远
        expect(t.road(reach.at, i), `第 ${i} 张`).toBeLessThan(400);
        const was = stuck.on;
        stuck.step(0.05);
        if (stuck.on && !was) nags++;
      }
      if (l.to > l.from) expect(reach.at).toBe(l.to - 1);
    }
    // 录的时候自己也在一个地方等了二三十秒台子的，才可能问一句
    expect(nags).toBeLessThanOrEqual(1);
  });
  test('只往前不往后：摔回检查点，还记得你最远到了哪儿；没有好示范的那一段是 -1', async () => {
    const t = await tapeOf('table-01');
    const reach = new Reach(t);
    const leg = t.legs[0]!;
    for (let i = 0; i < 120; i++) reach.step(at(t, i), -1);
    const far = reach.at;
    expect(far).toBeGreaterThanOrEqual(119);
    reach.fell();
    for (let i = 0; i < 40; i++) reach.step(at(t, leg.from), -1);
    expect(reach.at).toBe(far);
    expect(reach.now).toBeLessThan(40);
    const none = new Reach(await tapeOf('house-41'));
    none.step({ x: 0, y: 0 }, 2);
    expect(none.at).toBe(-1);
  });
  test('钥匙还没拿、门还没开：不会当成你已经走到门后头', async () => {
    const t = await tapeOf('house-42');
    const last = t.n - 1;
    const key = Array.from({ length: t.n }, (_, i) => i).find((i) => (t.done(i).keys[0] ?? 0) & 1)!;
    expect(key).toBeGreaterThan(0);
    const leg = t.legOf(key);
    const reach = new Reach(t);
    const shut: World = { keys: [{ found: false, used: false }], gates: [{ open: 0 }] };
    for (let i = leg.from; i <= last; i++) reach.step(at(t, i), leg.cp, shut);
    expect(reach.at).toBeLessThan(key);
  });
  test('抄了别的路、已经在他走过的后头那一截旁边：从那儿放，不从老远的后面放', async () => {
    const t = await tapeOf('kitchen-26');
    const leg = t.legs[2]!;
    const reach = new Reach(t);
    reach.step(at(t, leg.from), leg.cp);
    const there = leg.to - 60;
    expect(reach.settle(at(t, there), world(t, there))).toBeGreaterThan(leg.from + 100);
  });
});

describe('什么时候问', () => {
  const idle = async (): Promise<{ t: Tape; reach: Reach; stuck: Stuck; tick: (dt: number, i?: number) => boolean }> => {
    const t = await tapeOf('table-01');
    const reach = new Reach(t);
    const stuck = new Stuck(t, reach);
    const tick = (dt: number, i = 0): boolean => {
      reach.step(at(t, i), -1);
      return stuck.step(dt);
    };
    return { t, reach, stuck, tick };
  };
  test('在一个地方摔了三次就问；往前走了一截就收回去，重新数', async () => {
    const { t, reach, stuck, tick } = await idle();
    tick(0.1);
    for (let k = 0; k < FALLS - 1; k++) stuck.fell();
    tick(0.1);
    expect(stuck.on).toBe(false);
    stuck.fell();
    tick(0.1);
    expect(stuck.on).toBe(true);
    // 他等着，又在这儿摔了三次：话再说一遍
    const said = stuck.nudge;
    for (let k = 0; k < FALLS; k++) stuck.fell();
    expect(stuck.nudge).toBe(said + 1);
    let j = 0;
    while (t.road(reach.at, j) < 200) j++;
    for (let i = 0; i <= j; i++) reach.step(at(t, i), -1);
    expect(tick(0.1, j)).toBe(true);
    expect(stuck.on).toBe(false);
    expect(stuck.falls).toBe(0);
  });
  test('十八秒没往前走就问；看完一遍再给他一会儿，键还在', async () => {
    const { stuck, tick } = await idle();
    for (let s = 0; s < IDLE_S - 1; s += 0.1) tick(0.1);
    expect(stuck.on).toBe(false);
    for (let s = 0; s < 20; s += 0.1) tick(0.1);
    expect(stuck.on).toBe(true);
    stuck.watched();
    tick(0.1);
    expect(stuck.on).toBe(true);
  });
  test('摔回检查点，再走一遍走了二十几秒：在往前走，不算停着没动', async () => {
    const t = await tapeOf('kitchen-26');
    const reach = new Reach(t);
    const stuck = new Stuck(t, reach);
    const leg = t.legs[4]!;
    const go = (to: number): void => {
      for (let i = leg.from; i < to; i++) {
        reach.step(at(t, i), leg.cp, world(t, i));
        stuck.step(0.05);
        expect(stuck.on, `第 ${i} 张`).toBe(false);
      }
    };
    expect(leg.to - leg.from).toBeGreaterThan(30 * 20);
    go(leg.to - 60);
    const far = reach.at;
    reach.fell();
    stuck.fell();
    go(leg.to - 60);
    expect(reach.at).toBe(far);
  });
  test('这一段没有好示范：不问', async () => {
    const t = await tapeOf('house-41');
    const reach = new Reach(t);
    const stuck = new Stuck(t, reach);
    for (let k = 0; k < 400; k++) {
      reach.step({ x: 400, y: 400 }, 1);
      stuck.fell();
      stuck.step(0.1);
    }
    expect(stuck.on).toBe(false);
  });
});

describe('放哪一段', () => {
  test.each(ALONE.map((l) => l.id))('%s：不管卡在哪儿，都放得出一段三到十七秒的，卡住的那一下在里面', async (id) => {
    const t = await tapeOf(id);
    for (const leg of t.legs) {
      for (let i = leg.from; i < leg.to; i += 4) {
        const c = clipAt(t, i);
        expect(c, `第 ${i} 张`).not.toBeNull();
        const [a, b] = c!;
        const s = (b - a) / 20;
        expect(s).toBeGreaterThan(Math.min(2.5, (leg.to - leg.from) / 20 - 0.1));
        expect(s).toBeLessThanOrEqual(17);
        // 从你到过的地方（或者他要动身的那一刻）出发，放到你前头去
        expect(a <= i || t.road(i, a) < 60, `${i}: ${a}-${b}`).toBe(true);
        expect(b).toBeGreaterThan(Math.min(i, leg.to - 2));
        expect(a).toBeGreaterThanOrEqual(0);
        expect(b).toBeLessThan(t.n);
        // 中间没有剪接的地方
        for (let k = a + 1; k <= b; k++) if (k === t.legOf(k).from) expect(t.joined(k)).toBe(true);
      }
    }
  });
  test('平常从一个站得住的地方出发，在下一个站得住的地方停', async () => {
    const t = await tapeOf('table-01');
    const stand = (i: number): boolean => t.rest.some(([a, b, s]) => s === 1 && i >= a && i <= b);
    let good = 0;
    let all = 0;
    for (let i = 0; i < t.n; i += 4) {
      const [a, b] = clipAt(t, i)!;
      all++;
      if (stand(a) && (stand(b) || b >= t.n - 2)) good++;
    }
    expect(good / all).toBeGreaterThan(0.85);
  });
});

describe('放', () => {
  test('从头放到尾：他在录的地方，响声一样一次，放完了手是空的', async () => {
    const t = await tapeOf('van-08');
    const level = levelOf('van-08');
    const clip = clipAt(t, 60)!;
    const l = new Lesson(t, level, clip);
    // 用的就是正在玩的那一份关卡，画面不用重摆
    expect(l.view.level).toBe(level);
    expect(Math.hypot(l.view.players[0]!.body.x - t.x[clip[0]]!, l.view.players[0]!.body.y - t.y[clip[0]]!)).toBeLessThan(1);
    expect(l.fingers).toEqual({ ax: 0, ay: 0, l: false, r: false });
    const heard: string[] = [];
    let pressed = false;
    let s = 0;
    for (; !l.done && s < 60; s += 1 / 60) {
      heard.push(...l.step(1 / 60).map((e) => JSON.stringify(e)));
      const p = l.view.players[0]!;
      const i = clip[0] + l.progress * (clip[1] - clip[0]);
      // 画的比录的晚一张
      const j = Math.max(clip[0], Math.floor(i) - 1);
      const near = Math.min(...[j, j + 1, Math.min(clip[1], j + 2)].map((k) => Math.hypot(p.body.x - t.x[k]!, p.body.y - t.y[k]!)));
      expect(near).toBeLessThan(60);
      pressed ||= l.fingers.l || l.fingers.r;
    }
    expect(l.done).toBe(true);
    expect(s).toBeLessThan((clip[1] - clip[0]) / 20 + 2);
    expect(pressed).toBe(true);
    expect(heard).toEqual(t.events(clip[0], clip[1]).map((e) => JSON.stringify(e)));
    expect(l.fingers).toEqual({ ax: 0, ay: 0, l: false, r: false });
  });
  test('放慢一点：久一点，别的一样；站着等台子的那几秒快进', async () => {
    const t = await tapeOf('kitchen-26');
    const level = levelOf('kitchen-26');
    const time = (l: Lesson): [number, boolean] => {
      let s = 0;
      let fast = false;
      for (; !l.done && s < 200; s += 1 / 60) {
        l.step(1 / 60);
        fast ||= l.fast;
      }
      return [s, fast];
    };
    const clip = clipAt(t, 200)!;
    const [plain] = time(new Lesson(t, level, clip));
    const [slow] = time(new Lesson(t, level, clip, 0.6));
    expect(slow).toBeGreaterThan(plain * 1.3);
    // 录的时候站着等了好几秒的一处：把它夹在中间放
    const w = await tapeOf('snow-31');
    const wait = w.rest.find(([a, b]) => b - a > 100 && a > 40 && Math.hypot(w.x[a]! - w.x[b]!, w.y[a]! - w.y[b]!) < 40)!;
    const [s, fast] = time(new Lesson(w, levelOf('snow-31'), [wait[0] - 30, wait[1] + 30]));
    expect(fast).toBe(true);
    expect(s).toBeLessThan((wait[1] - wait[0] + 60) / 20 - 2);
  });
  test('每一关从中间放起都画得出来：台子、箱子、绳子的个数和关卡对得上', async () => {
    for (const l of ALONE) {
      const t = await tapeOf(l.id);
      const level = forPlayers(l, 1);
      const leg = t.legs.find((x) => x.to > x.from)!;
      const lesson = new Lesson(t, level, clipAt(t, Math.floor((leg.from + leg.to) / 2))!);
      for (let i = 0; i < 90; i++) lesson.step(1 / 30);
      expect(lesson.view.ropes).toHaveLength(level.ropes?.length ?? 0);
      expect(lesson.view.gates).toHaveLength(level.gates?.length ?? 0);
      expect(lesson.view.fadings).toHaveLength(level.fading?.length ?? 0);
      expect(lesson.view.players).toHaveLength(1);
      expect(Number.isFinite(lesson.view.players[0]!.arms[1].hand.x)).toBe(true);
      expect(lesson.view.won).toBe(false);
    }
  });
});
