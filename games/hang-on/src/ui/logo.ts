/** 招牌（3.0）：两只手套扒着字。大厅和加入那页共用。 */
import { getLang } from '../i18n';
import { h } from './dom';
import { glove } from './glyphs';

export interface Logo {
  readonly el: HTMLElement;
  /** 换了语言重画。 */
  draw(): void;
}

export function mountLogo(): Logo {
  const word = h('span', { class: 'logo' });
  const sub = h('small');
  const el = h('header', { class: 'brand' }, h('h1', {}, word, sub));
  const draw = (): void => {
    const zh = getLang() === 'zh';
    word.replaceChildren(glove('l', true), ...(zh ? ['抓', '紧', '了'] : ['H', 'a', 'n', 'g', '\u00a0', 'O', 'n']).map((c) => h('i', { text: c })), glove('r', true));
    sub.textContent = zh ? 'Hang On' : '抓紧了';
  };
  draw();
  return { el, draw };
}
