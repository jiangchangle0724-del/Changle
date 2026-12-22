import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS } from '../achievements';
import { CHEERS, FX, fxBanner, type FxId } from '../crowd';
import { FESTS } from '../fest';
import { keyBanner, tideBanner } from '../mode-text';
import { EMOTES } from '../emotes';
import { PLAYER_COLORS } from '../physics/config';
import { FACES, PICS, plain, tint } from './pics';

/** 还有没有 emoji 漏在外面（有就是没画）。 */
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{23E9}-\u{23FF}]/u;

describe('字里的小图', () => {
  it('玩的人看得到的 emoji 都有自己画的：成就、观众、节日、横幅', () => {
    const lines = [
      ...ACHIEVEMENTS.map((a) => a.icon),
      ...CHEERS.map((c) => c.emoji),
      ...Object.values(FX).map((f) => f.emoji),
      ...(Object.keys(FX) as FxId[]).flatMap((f) => [fxBanner(f, 1).zh, fxBanner(f, -1).en]),
      ...Object.values(FESTS).map((f) => f.emoji),
      ...(['found', 'unlock', 'back', 'locked'] as const).map((p) => keyBanner(p)?.text ?? ''),
      ...['table', 'van', 'kitchen', 'snow', 'house', 'space'].map((w) => tideBanner('rise', w).text),
      '🛸 外卖到了！',
      '🥟 点心端到了',
      '🪙 大元宝送到顶了！',
      '🧧 阿一 拿到红包 1/3',
      '👀 观众在投票',
      '🏆 解锁',
      '你押中了！🎉',
      '📅 筷子桥',
      '🛠 我的关',
    ];
    for (const t of lines) expect(plain(t), t).not.toMatch(EMOJI);
  });

  it('去掉小图后只剩字，前后不留空格', () => {
    expect(plain('📅 汤圆填渠')).toBe('汤圆填渠');
    expect(plain('⛰️ 阿一 解锁「第一次到顶」')).toBe('阿一 解锁「第一次到顶」');
    expect(plain('你押中了！🎉')).toBe('你押中了！');
    expect(plain('没有小图')).toBe('没有小图');
  });

  it('说的每一句都有脸，脸能换成每个人的颜色', () => {
    for (const e of EMOTES) {
      expect(FACES[e.id], e.id).toBeTruthy();
      for (const c of PLAYER_COLORS) {
        const t = tint(FACES[e.id], c);
        expect(t).toContain(c);
        expect(t).not.toMatch(/#f58fae|#f7a9c0|#d5608a|#ffd0de/);
      }
      expect(tint(FACES[e.id], '')).toBe(FACES[e.id]);
    }
  });

  it('每一张都是画得出来的线条，没有写坏的数', () => {
    for (const [k, body] of Object.entries({ ...PICS, ...FACES })) {
      expect(body, k).not.toMatch(/NaN|undefined|\$\{/);
      expect(body.length, k).toBeGreaterThan(80);
    }
  });
});
