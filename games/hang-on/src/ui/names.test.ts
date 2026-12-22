import { expect, test } from 'vitest';
import { randomName } from './names';

test('没起名字的人：随便给一个，不会给和刚才一样的，也不超过 12 个字', () => {
  let was = '';
  for (let i = 0; i < 200; i++) {
    const n = randomName(was);
    expect(n).not.toBe(was);
    expect([...n].length).toBeGreaterThan(0);
    expect(n.length).toBeLessThanOrEqual(12);
    was = n;
  }
});
