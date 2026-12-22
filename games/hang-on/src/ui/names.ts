/** 没起名字的人叫什么（3.0）：以前大家都叫「糯米团」，一屏四个分不清。随便给一样吃的，不喜欢再摇一个。 */
import { tr } from '../i18n';

const NAMES: readonly (readonly [string, string])[] = [
  ['汤圆', 'Tangyuan'],
  ['麻薯', 'Mochi'],
  ['小笼包', 'Soup Bun'],
  ['烧卖', 'Siu Mai'],
  ['春卷', 'Spring Roll'],
  ['馄饨', 'Wonton'],
  ['锅贴', 'Potsticker'],
  ['粽子', 'Zongzi'],
  ['麻花', 'Twist'],
  ['豆沙包', 'Bean Bun'],
  ['虾饺', 'Har Gow'],
  ['肠粉', 'Rice Roll'],
  ['芝麻球', 'Sesame Ball'],
  ['蛋挞', 'Egg Tart'],
  ['年糕', 'Rice Cake'],
  ['青团', 'Matcha Bun'],
  ['糯米团', 'Dumpling'],
  ['奶黄包', 'Custard Bun'],
  ['珍珠', 'Boba'],
  ['油条', 'Youtiao'],
];

/** 摇一个，尽量和上一个不一样。 */
export function randomName(not = '', rnd: () => number = Math.random): string {
  const list = NAMES.map(([zh, en]) => tr(zh, en)).filter((n) => n !== not);
  return list[Math.floor(rnd() * list.length)] ?? tr('糯米团', 'Dumpling');
}
