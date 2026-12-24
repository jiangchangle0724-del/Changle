/** 影子怎么收（12-24）：不像样的不要；每日一关的第一名，得是真的一步步爬上去的。 */
import { describe, expect, test } from 'vitest';
import { cleanClimb, climbed, FRAME_BYTES, FRAME_HZ, type Course } from './climb';

/** 一张一张摆出来的影子：[x, y, 死没死]。 */
function film(frames: readonly (readonly [number, number, boolean?])[]): string {
  const b = new DataView(new ArrayBuffer(frames.length * FRAME_BYTES));
  frames.forEach(([x, y, dead], i) => {
    b.setInt16(i * FRAME_BYTES, x);
    b.setInt16(i * FRAME_BYTES + 2, y);
    b.setUint8(i * FRAME_BYTES + 8, dead ? 4 : 0);
  });
  return btoa(String.fromCharCode(...new Uint8Array(b.buffer)));
}
const course: Course = { v: 'abc', from: [100, 536], to: [2400, 300, 120, 160], least: 5 };
/** 从 a 到 b 走 n 张。 */
const walk = (a: [number, number], b: [number, number], n: number): [number, number][] => Array.from({ length: n }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / (n - 1), a[1] + ((b[1] - a[1]) * i) / (n - 1)]);
const run = (frames: readonly (readonly [number, number, boolean?])[]) => ({ v: 'abc', cp: [], d: film(frames) });

describe('影子怎么收', () => {
  test('张数和用时对得上才要；检查点得一个比一个晚、不晚过到顶', () => {
    const d = film(walk([100, 536], [2450, 400], FRAME_HZ * 10));
    expect(cleanClimb({ v: 'abc', cp: [2, 5.123], d }, 10)).toEqual({ v: 'abc', cp: [2, 5.12], d });
    expect(cleanClimb({ v: 'abc', cp: [], d }, 30), '说跑了 30 秒，只有 10 秒的影子').toBeNull();
    expect(cleanClimb({ v: 'abc', cp: [5, 2], d }, 10)).toBeNull();
    expect(cleanClimb({ v: 'abc', cp: [11], d }, 10)).toBeNull();
    expect(cleanClimb({ v: 'A b', cp: [], d }, 10)).toBeNull();
    expect(cleanClimb({ v: 'abc', cp: [], d: '不是' }, 10)).toBeNull();
    expect(cleanClimb(null, 10)).toBeNull();
  });
  test('从出生点一步步走到终点的收', () => {
    expect(climbed(run(walk([100, 536], [2450, 400], 120)), course)).toBe(true);
    // 荡得飞快（一秒两千）也收
    expect(climbed(run(walk([100, 536], [2450, 400], 15)), course)).toBe(true);
  });
  test('凭空跳过一大截的不收；摔死了回检查点的那一跳不算', () => {
    const half = walk([100, 536], [900, 500], 40);
    const rest = walk([1700, 450], [2450, 400], 40);
    expect(climbed(run([...half, ...rest]), course)).toBe(false);
    const fell: [number, number, boolean][] = [[930, 900, true], [930, 1000, true]];
    expect(climbed(run([...half, ...fell, ...walk([300, 536], [2450, 400], 60)]), course)).toBe(true);
  });
  test('不是从出生点走的、没到终点的不收', () => {
    expect(climbed(run(walk([900, 536], [2450, 400], 60)), course)).toBe(false);
    expect(climbed(run(walk([100, 536], [1900, 400], 60)), course)).toBe(false);
    expect(climbed({ v: 'abc', cp: [], d: '' }, course)).toBe(false);
  });
});
