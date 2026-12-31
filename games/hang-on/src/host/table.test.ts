/** 大屏听着桌子：谁收的算、什么时候大家一起回。 */
import { describe, expect, test } from 'vitest';
import { nameHere, TableWatch } from './table';

const on = (host: string) => ({ exists: true, game: 'hangon', host });
const off = (host: string, game: string | null = null) => ({ exists: true, game, host });
const all = () => true;
const none = () => false;

describe('桌上收了这局', () => {
  test('主人自己回桌上收的：再问一遍还是，就回', () => {
    const w = new TableWatch();
    expect(w.hear(on('Steve'), all)).toBe('stay');
    expect(w.hear(off('Steve'), none)).toBe('ask');
    expect(w.hear(off('Steve'), none)).toBe('go');
  });
  test('换了别的游戏也是收了', () => {
    const w = new TableWatch();
    w.hear(on('Steve'), all);
    w.hear(off('Steve', 'king'), none);
    expect(w.hear(off('Steve', 'king'), none)).toBe('go');
  });
  test('就一次不算：下一次又在玩了，从头数', () => {
    const w = new TableWatch();
    w.hear(on('Steve'), all);
    expect(w.hear(off('Steve'), all)).toBe('ask');
    expect(w.hear(on('Steve'), all)).toBe('stay');
    expect(w.hear(off('Steve'), all)).toBe('ask');
  });
  test('没问到、桌子没了的不算', () => {
    const w = new TableWatch();
    w.hear(on('Steve'), all);
    for (let i = 0; i < 5; i++) expect(w.hear(null, none)).toBe('stay');
    for (let i = 0; i < 5; i++) expect(w.hear({ exists: false, game: null, host: '' }, none)).toBe('stay');
  });
  test('主人还在这边玩，留在桌上的人收的不算', () => {
    const w = new TableWatch();
    w.hear(on('Steve'), all);
    w.hear(on('Kev'), all);
    for (let i = 0; i < 5; i++) expect(w.hear(off('Kev'), (n) => n === 'Steve')).toBe('stay');
    // 主人回来了，桌子还是没在玩：跟他走
    expect(w.hear(off('Steve'), none)).toBe('ask');
    expect(w.hear(off('Steve'), none)).toBe('go');
  });
  test('主人已经走了：桌子现在归谁就听谁的', () => {
    const w = new TableWatch();
    w.hear(on('Steve'), all);
    expect(w.hear(off('Mia'), (n) => n === 'Mia')).toBe('ask');
    expect(w.hear(off('Mia'), none)).toBe('go');
  });
  test('桌上的名字长，进来以后只有 12 个字：认得出是同一个人', () => {
    expect(nameHere('  Alexander  the G.')).toBe('Alexander th');
    const w = new TableWatch();
    w.hear(on('Alexander the G'), all);
    expect(w.hear(off('Kev'), (n) => n === 'Alexander th')).toBe('stay');
  });
});
