import { expect, it } from 'vitest';
import { hideBar, toHome } from './hide-bar';

const iphone = (tail: string): string => `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${tail}`;
const safari = (v: string): string => iphone(`Version/${v} Mobile/15E148 Safari/604.1`);

it('每个版本的 Safari 说它自己的按法：27 三条横线，18 到 26 方框加两条线再点 ···，17 和以前是 aA', () => {
  expect(hideBar(safari('27.1')).slice(0, 2)).toEqual([['pageMenu', '点地址栏左边这个键'], ['expand', '选「隐藏工具栏」']]);
  for (const v of ['18.5', '26.4'])
    expect(hideBar(safari(v)).slice(0, 2)).toEqual([['pageBox', '点地址栏左边这个键'], ['expand', '再点 ···，选「隐藏工具栏」']]);
  expect(hideBar(safari('16.7')).map((s) => s[1]).slice(0, 2)).toEqual(['点地址栏左边的「aA」', '选「隐藏工具栏」']);
});

it('微信和别的浏览器藏不了工具栏，就不说', () => {
  expect(hideBar(iphone('Mobile/15E148 MicroMessenger/8.0.60 NetType/WIFI Language/zh_CN'))).toEqual([]);
  expect(hideBar(iphone('CriOS/143.0.7499.40 Mobile/15E148 Safari/604.1'))).toEqual([]);
});

it('放到主屏幕也说各自的「共享」在哪', () => {
  const first = (ua: string): string | undefined => toHome(ua)[0]?.[1];
  expect(first(safari('27.1'))).toBe('点地址栏左边那个键，再点「共享」');
  expect(first(safari('26.4'))).toBe('点地址栏右边的 ···，再点「共享」');
  expect(first(safari('18.5'))).toBe('点浏览器的「分享」，方框加箭头那个');
  expect(first(iphone('CriOS/143.0.7499.40 Mobile/15E148 Safari/604.1'))).toBe('点浏览器的「分享」，方框加箭头那个');
});
