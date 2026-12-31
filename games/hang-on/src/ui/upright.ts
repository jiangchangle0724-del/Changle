/**
 * 手机投到电视上当大屏，人还竖着拿（12-26）：整块画面照横着的样子缩到屏幕那么宽、放在中间，底下写一句「把手机横过来」。
 * 以前大厅照竖屏硬排，二维码和关卡卡片都切掉了；开了局整块转 90 度，电视上看就是横躺着的。主站的大屏也是这么放的
 * （site/src/tv/TvApp.tsx 的 TvUpright）。横过来以后和电脑上一样铺满。平板竖着摆在桌上自己就是大屏，照竖屏排，不缩。
 */
import { onLang, tr } from '../i18n';
import { h } from './dom';
import { shrink } from './frame';
import { icon } from './icons';

/** 照一部横着的手机那么大来排，再整块缩小。 */
const W = 844;
const H = 475;

export function mountUpright(): void {
  const q = matchMedia('(orientation: portrait)');
  const big = h('b');
  const small = h('small');
  const word = h('div', { class: 'upright-word', id: 'uprightWord', role: 'status', hidden: true }, icon('phone'), h('span', {}, big, small));
  document.body.append(word);
  const say = (): void => {
    big.textContent = tr('把手机横过来，电视上就是满屏', 'Turn the phone sideways to fill the TV');
    small.textContent = tr('锁了屏幕方向的话，先解开', 'If rotation is locked, unlock it first');
  };
  const apply = (): void => {
    const on = q.matches;
    document.body.classList.toggle('upright', on);
    word.hidden = !on;
    if (!on) return shrink(null);
    const k = innerWidth / W;
    const y = Math.max(0, Math.round(innerHeight * 0.44 - (H * k) / 2));
    shrink({ k, x: 0, y });
    for (const [key, v] of Object.entries({ '--fit': String(k), '--fit-top': `${y}px`, '--fit-end': `${Math.round(y + H * k)}px` })) document.body.style.setProperty(key, v);
  };
  q.addEventListener('change', apply);
  for (const type of ['resize', 'orientationchange', 'pageshow'] as const) addEventListener(type, apply);
  onLang(say);
  say();
  apply();
}
