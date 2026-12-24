import { describe, expect, it } from 'vitest';
import { GRACE, Keep } from './keep';

describe('菜单开着的时候手不松', () => {
  it('抓着的那只接着抓，空着的那只不动；关上以后再多抓一会儿，然后松', () => {
    const k = new Keep();
    k.start([false, true]);
    expect(k.apply(false, false, [false, true], 0)).toEqual([false, true]);
    // 菜单开多久都不松
    expect(k.apply(false, false, [false, true], 600_000)).toEqual([false, true]);
    k.end(600_000);
    expect(k.apply(false, false, [false, true], 600_000 + GRACE - 1)).toEqual([false, true]);
    expect(k.apply(false, false, [false, true], 600_000 + GRACE)).toEqual([false, false]);
  });

  it('自己按了手套就交还给他：再抬起来就真松了', () => {
    const k = new Keep();
    k.start([true, true]);
    k.end(0);
    expect(k.apply(true, false, [true, true], 100)).toEqual([true, true]);
    expect(k.apply(false, false, [true, true], 200)).toEqual([false, true]);
  });

  it('开菜单的时候手指还按着，菜单开着才抬起来：也不松', () => {
    const k = new Keep();
    k.start([false, true]);
    expect(k.apply(false, true, [false, true], 0)).toEqual([false, true]);
    expect(k.apply(false, false, [false, true], 100)).toEqual([false, true]);
    // 一直按到菜单关上：交还给他
    k.end(200);
    expect(k.apply(false, true, [false, true], 300)).toEqual([false, true]);
    expect(k.apply(false, false, [false, true], 400)).toEqual([false, false]);
  });

  it('手滑了、摔了、换了一局：不再抓，也不会自己抓回去', () => {
    const k = new Keep();
    k.start([true, false]);
    expect(k.apply(false, false, [false, false], 10)).toEqual([false, false]);
    expect(k.apply(false, false, [true, false], 20)).toEqual([false, false]);
  });

  it('没开过菜单：按没按就是按没按', () => {
    const k = new Keep();
    expect(k.apply(false, true, [true, true], 0)).toEqual([false, true]);
  });
});
