/** iPhone 上怎么全屏（3.0 从对话框换成纸）：Safari 不让网页自己全屏。现在就能做的是藏起工具栏，一劳永逸的是加到主屏幕。 */
import { tr } from '../i18n';
import { h } from './dom';
import { hideBar, toHome } from './hide-bar';
import { icon, type IconName } from './icons';
import { canFullscreen, isFullscreen } from './settings';
import { openSheet, type Sheet } from './sheet';

/** 要不要告诉人怎么弄：手机、自己不能全屏、现在也不是全屏。 */
export const needsFullHelp = (): boolean => matchMedia('(pointer: coarse)').matches && !canFullscreen() && !isFullscreen();

/** 「共享」这种按键的名字连着括号不断行（整页是 keep-all，Safari 会在「 后面断开）。 */
const words = (text: string): HTMLElement => h('span', {}, ...text.split(/(「[^」]*」)/).map((part, i) => (i % 2 ? h('span', { class: 'key-name', text: part }) : part)));
const steps = (list: [IconName, string][]): HTMLElement => h('ol', { class: 'steps' }, ...list.map(([ic, text]) => h('li', {}, icon(ic), words(text))));

export function openFullHelp(): Sheet {
  return openSheet({
    title: () => tr('iPhone 上怎么全屏', 'Full screen on iPhone'),
    class: 'full-help',
    width: '560px',
    body: () => {
      const now = hideBar(navigator.userAgent);
      const home = steps(toHome(navigator.userAgent));
      if (!now.length)
        return [h('p', { text: tr('iPhone 的浏览器不让网页自己全屏。弄一次，以后就没有地址栏了：', 'iPhone browsers do not let web pages go full screen. Do this once and the address bar is gone:') }), home];
      return [
        h('h3', { text: tr('现在就能藏起工具栏', 'Hide the toolbar right now') }),
        steps(now),
        h('h3', { text: tr('或者放到主屏幕，弄一次以后都没有', 'Or use the Home Screen: once, and it stays gone') }),
        home,
      ];
    },
  });
}
