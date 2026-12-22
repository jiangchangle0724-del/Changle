import { describe, expect, it, vi } from 'vitest';

let en = false;
vi.mock('./i18n', () => ({ getLang: () => (en ? 'en' : 'zh'), tr: (zh: string, other: string) => (en ? other : zh) }));
const { versus } = await import('./results');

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
