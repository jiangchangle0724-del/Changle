/** iPhone 上怎么全屏（3.0 从对话框换成纸）：Safari 不让网页自己全屏，加到主屏幕就没有地址栏了。 */
import { tr } from '../i18n';
import { h } from './dom';
import { icon } from './icons';
import { canFullscreen, isFullscreen } from './settings';
import { openSheet, type Sheet } from './sheet';

/** 要不要告诉人怎么弄：手机、自己不能全屏、现在也不是全屏。 */
export const needsFullHelp = (): boolean => matchMedia('(pointer: coarse)').matches && !canFullscreen() && !isFullscreen();

export function openFullHelp(): Sheet {
  return openSheet({
    title: () => tr('iPhone 上怎么全屏', 'Full screen on iPhone'),
    class: 'full-help',
    width: '560px',
    body: () => [
      h('p', { text: tr('iPhone 的浏览器不让网页自己全屏。弄一次，以后就没有地址栏了：', 'iPhone browsers do not let web pages go full screen. Do this once and the address bar is gone:') }),
      h(
        'ol',
        { class: 'steps' },
        h('li', {}, icon('share'), h('span', { text: tr('点浏览器的「分享」（方框加箭头那个）', 'Tap Share in the browser (the square with an arrow)') })),
        h('li', {}, icon('expand'), h('span', { text: tr('选「添加到主屏幕」，再点「添加」', 'Choose Add to Home Screen, then Add') })),
        h('li', {}, icon('play'), h('span', { text: tr('以后从主屏幕上「抓紧了」的图标打开', 'From now on, open Hang On from its icon') })),
      ),
    ],
  });
}
