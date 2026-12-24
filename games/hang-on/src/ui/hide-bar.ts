import { tr } from '../i18n';
import type { IconName } from './icons';

type Step = [IconName, string];

/** iPhone 自己的 Safari 是第几版（没写的当新的）；别的浏览器、微信里打开的是 0。 */
const safari = (ua: string): number => (/Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|MicroMessenger/i.test(ua) ? Number(/Version\/(\d+)/.exec(ua)?.[1] ?? 27) : 0);

/**
 * Safari 的「隐藏工具栏」在哪一步，按版本说：27 在地址栏左边三条横线里；18 到 26 那个键是方框下面两条线，还要再点里面的 ···；
 * 17 和以前是 aA。别的浏览器和微信里藏不了，不说。
 */
export function hideBar(ua: string): Step[] {
  const version = safari(ua);
  if (!version) return [];
  const back: Step = ['undo', tr('想叫回来，点屏幕边上那条小网址', 'To bring it back, tap the small address at the edge')];
  if (version < 18) return [['pageMenu', tr('点地址栏左边的「aA」', 'Tap aA, left of the address')], ['expand', tr('选「隐藏工具栏」', 'Choose Hide Toolbar')], back];
  const it = tr('点地址栏左边这个键', 'Tap this, left of the address');
  return version < 27
    ? [['pageBox', it], ['expand', tr('再点 ···，选「隐藏工具栏」', 'Then ···, then Hide Toolbar')], back]
    : [['pageMenu', it], ['expand', tr('选「隐藏工具栏」', 'Choose Hide Toolbar')], back];
}

/** 放到主屏幕，也按版本说：27 的「共享」在地址栏左边那个键里，26 在右边的 ··· 里，以前和别的浏览器就在工具栏上。 */
export function toHome(ua: string): Step[] {
  const version = safari(ua);
  return [
    [
      'export',
      version >= 27
        ? tr('点地址栏左边那个键，再点「共享」', 'Tap the button left of the address, then Share')
        : version === 26
          ? tr('点地址栏右边的 ···，再点「共享」', 'Tap ···, right of the address, then Share')
          : tr('点浏览器的「分享」，方框加箭头那个', 'Tap Share in the browser, the square with an arrow'),
    ],
    ['plus', tr('往下滑，选「添加到主屏幕」，再点「添加」', 'Scroll down, choose Add to Home Screen, then Add')],
    ['play', tr('以后从「抓紧了」的图标打开', 'From now on, open Hang On from its icon')],
  ];
}
