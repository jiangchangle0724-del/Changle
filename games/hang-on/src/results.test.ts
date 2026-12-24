import { describe, expect, it, vi } from 'vitest';

let en = false;
vi.mock('./i18n', () => ({ getLang: () => (en ? 'en' : 'zh'), tr: (zh: string, other: string) => (en ? other : zh) }));
const { resultsTitle, versus } = await import('./results');

describe('结算：和自己最快的一次比', () => {
  it('快了、慢了、一样；不到零点一秒也说得出来，不写「快了 0.0 秒」', () => {
    expect(versus(18.2, 21.6)).toBe('比自己最快又快了 3.4 秒！');
    expect(versus(23.7, 21.6)).toBe('离自己最快还差 2.1 秒');
    expect(versus(21.56, 21.6)).toBe('比自己最快又快了 0.04 秒！');
    expect(versus(21.6, 21.6)).toBe('和自己最快一样快');
    en = true;
    expect(versus(18.2, 21.6)).toBe('Your best by 3.4 s!');
    expect(versus(23.7, 21.6)).toBe('2.1 s off your best');
  });
});

describe('派对夜时间到了（12-23）', () => {
  const r = { time: 180, deaths: [0, 0], grabs: [1, 1], betrayals: [], late: true } as Parameters<typeof resultsTitle>[0];
  it('一起闯关没到顶：写时间到，不写到顶了；别的玩法照样写谁赢', () => {
    en = false;
    expect(resultsTitle(r, () => '阿一')).toBe('时间到，差一点！');
    expect(resultsTitle({ ...r, mode: 'race', winners: [1] }, () => '阿一')).toBe('阿一 第一！');
    expect(resultsTitle({ ...r, late: undefined }, () => '阿一')).toBe('到顶了！');
    en = true;
    expect(resultsTitle(r, () => 'A')).toBe("Time's up, so close!");
    en = false;
  });
});
