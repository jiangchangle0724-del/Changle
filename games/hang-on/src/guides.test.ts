/**
 * 陪练（12-24，`npm run guide` 做的）：每日一关里的每一关都有一份，和现在这一版关卡对得上，等人的地方站得住；
 * 服务器看成绩信不信得过用的 courses.json 也是现在这一版的。改了关卡没重跑，这里会红。
 */
import { describe, expect, test } from 'vitest';
import { climbed, type Course } from './climb';
import { cleanClimb } from './climb';
import { loadGuide } from './guides';
import table from './guides/courses.json';
import { HZ, Shadow, stamp } from './host/shadow';
import { DAILY_LEVELS } from './levels';
import { CFG } from './physics/config';
import { forPlayers } from './physics/level';

const courses = table as unknown as Record<string, Course>;

describe('陪练', () => {
  test('每日一关有几关就有几份，不多不少', () => {
    expect(Object.keys(courses).sort()).toEqual(DAILY_LEVELS.map((l) => l.id).sort());
  });
  test.each(DAILY_LEVELS.map((l) => [l.id, l] as const))('%s：爬的是现在这一版，服务器自己那一关也过得了，等人的地方脚下有台子', async (id, raw) => {
    const level = forPlayers(raw, 1);
    const g = await loadGuide(id);
    const k = courses[id] as Course;
    if (!g) throw new Error('没有这一份，跑一下 npm run guide');
    expect(g.v, '关卡改过了，跑一下 npm run guide').toBe(stamp(level));
    expect(k.v).toBe(g.v);
    expect([k.from, k.to]).toEqual([[level.spawn.x, level.spawn.y], [level.goal.x, level.goal.y, level.goal.w, level.goal.h]]);
    expect(cleanClimb(g, g.t)).not.toBeNull();
    expect(climbed(g, k)).toBe(true);
    // 再快也快不过的那条线，比录好的那一遍、比高手的时间都宽得多
    expect(k.least).toBeLessThanOrEqual(g.t * 0.45);
    expect(k.least).toBeLessThan((level.par?.seconds ?? 60) * 0.2);
    let last = 0;
    expect(g.stops.length).toBeGreaterThanOrEqual(3);
    for (const [f, x, y, leave, beat] of g.stops) {
      expect(f).toBeGreaterThan(last + HZ / 2);
      expect(leave).toBeGreaterThanOrEqual(f);
      last = leave;
      expect(beat).toBeGreaterThanOrEqual(0);
      // 停下来、动身的时候都在那儿旁边；脚下是一块台子，失重区里就飘着
      const run = new Shadow(g);
      for (const i of [f, leave]) {
        const p = run.at(i / HZ)!;
        expect(Math.hypot(p.body.x - x, p.body.y - y)).toBeLessThan(80);
        expect(p.dead).toBe(false);
      }
      const ground = level.rects.some((r) => Math.abs(r.y - (y + CFG.bodyR)) <= 1 && x > r.x && x < r.x + r.w);
      expect(ground || (level.zerog ?? []).some((r) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h), `(${x}, ${y})`).toBe(true);
    }
    expect(last).toBeLessThan(g.t * HZ);
    expect(g.end[0]).toBeGreaterThan(level.goal.x - 240);
  });
  test('不在每日一关里的关没有陪练', async () => {
    expect(await loadGuide('courses')).toBeNull();
    expect(await loadGuide('van-19')).toBeNull();
  });
});
