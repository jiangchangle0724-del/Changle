/**
 * 大屏上说一声：声音还没出来，点一下屏幕就有（12-26 Steve：「大屏幕没有声音，也没有点一下屏幕有声音的提示」）。
 * 浏览器不让一页自己出声，要人点过一下；从桌子那页换到这页，全屏也没了，点的那一下顺手全屏回去。
 * 说法照主站的大屏（site/src/tv/TvApp.tsx 的 FirstClick），两边看着是一回事。点在哪儿都行，点这一条也行。
 */
import './sound-ask.css';
import { tr } from '../i18n';
import { h } from './dom';
import { icon } from './icons';

/** 差什么：声音、全屏、两样都差；off：有人在这台上关了声音；null：什么都不差。 */
export type Ask = 'sound' | 'full' | 'both' | 'off' | null;

/** 停在那儿这么久才说（能自己响的浏览器一眨眼就响了，不闪一下）；好了以后过一会儿再收（正点着它的手指还没抬完）。 */
const COMES = 700;
const GOES = 400;

/** Mac 上的 Safari：每个网站能不能自己出声可以设，设过一次以后大屏一打开就响。 */
const macSafari = (): boolean => /Macintosh/.test(navigator.userAgent) && /Safari\//.test(navigator.userAgent) && !/Chrome|Chromium|Edg|Firefox|OPR/.test(navigator.userAgent) && navigator.maxTouchPoints < 2;

function words(a: Exclude<Ask, null>, touch: boolean): { text: string; more?: string } {
  if (a === 'off') return { text: tr('声音关着，点这里打开', 'Sound is off. Tap to turn it on') };
  if (a === 'full') return { text: tr('点一下屏幕，进入全屏', 'Click anywhere for full screen') };
  const text =
    a === 'both'
      ? touch
        ? tr('点一下屏幕：全屏，打开声音', 'Tap anywhere for full screen and sound')
        : tr('点一下屏幕：全屏，打开声音', 'Click anywhere for full screen and sound')
      : touch
        ? tr('点一下屏幕，打开声音', 'Tap anywhere to turn the sound on')
        : tr('点一下屏幕，打开声音', 'Click anywhere to turn the sound on');
  // 投在电视上的手机、平板：点电视没有用
  if (touch) return { text, more: tr('投到电视上的，点投屏的那台', 'Mirroring to a TV? Tap this device, not the TV') };
  if (macSafari()) return { text, more: tr('想以后一打开就有声音：Safari 设置 > 网站 > 自动播放，changle.ca 选「允许全部自动播放」', 'For sound without the click next time: Safari Settings > Websites > Auto-Play, set changle.ca to Allow All Auto-Play') };
  return { text };
}

export interface SoundAsk {
  set(a: Ask): void;
}

/** touch：这台是手机、平板当大屏；go：点了这一条。 */
export function mountSoundAsk(parent: HTMLElement, o: { touch: boolean; go: (a: Exclude<Ask, null>) => void }): SoundAsk {
  let want: Ask = null;
  let shown: Ask = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const box = h('div', { class: 'sound-ask', id: 'soundAsk', role: 'status', hidden: true });
  parent.append(box);
  const draw = (): void => {
    timer = null;
    shown = want;
    box.hidden = !shown;
    if (!shown) return box.replaceChildren();
    const a = shown;
    const w = words(a, o.touch);
    box.dataset.ask = a;
    box.replaceChildren(h('button', { click: () => o.go(a) }, icon(a === 'full' ? 'expand' : a === 'off' ? 'mute' : 'sound'), h('span', {}, w.text, w.more ? h('small', { text: w.more }) : null)));
  };
  return {
    set(a) {
      if (a === want) return;
      want = a;
      if (timer) clearTimeout(timer);
      timer = null;
      if (a === shown) return;
      timer = setTimeout(draw, shown ? GOES : COMES);
    },
  };
}
