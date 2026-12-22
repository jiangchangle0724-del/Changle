/**
 * 换装（3.0）：左边一个大的自己，右边一格一格都是图，点哪个戴哪个，马上看得到。以前是六行 ‹ 名字 ›，只有字。
 * 名字、道具也在这里：跟「我」有关的都在一张纸上。扭蛋机里没扭到的画成一把锁。
 */
import { sfx } from '../audio/sfx';
import { pickLang, tr } from '../i18n';
import { ITEM_IDS, type ItemId } from '../items';
import { itemHint, itemName } from '../item-text';
import { ARM_COLORS, DEFAULT_LOOK, isLocked, LOOK_KEYS, LOOK_LISTS, LOOK_NAMES, randomLook, type Look, type LookKey } from '../look';
import { avatar, h } from './dom';
import { itemArt } from './glyphs';
import { icon } from './icons';
import { openSheet, type Sheet } from './sheet';

export type Tab = LookKey | 'item';
export interface WardrobeOptions {
  look: () => Look;
  color: () => string;
  name: () => string;
  /** 这台主机上扭蛋机里扭到了哪些。 */
  unlocked: () => ReadonlySet<string>;
  /** 现在这个玩法有没有道具；没有也能先选好。 */
  item: () => ItemId;
  setLook(l: Look): void;
  setName(n: string): void;
  setItem(id: ItemId): void;
  onClose: () => void;
}

export function openWardrobe(o: WardrobeOptions, first: Tab = 'hat'): Sheet {
  let tab: Tab = first;
  const sheet = openSheet({
    title: () => tr('我的样子', 'My look'),
    class: 'wardrobe',
    width: '820px',
    onClose: o.onClose,
    body: () => {
      const look = o.look();
      const open = o.unlocked();
      const big = h('div', { class: 'me-big' }, avatar(look, o.color(), 210));
      const name = h('input', { class: 'me-name', id: 'myName' });
      name.maxLength = 12;
      name.value = o.name();
      name.placeholder = tr('起个名字', 'Your name');
      name.setAttribute('aria-label', tr('你的名字', 'Your name'));
      name.setAttribute('autocomplete', 'nickname');
      name.addEventListener('change', () => o.setName(name.value.trim().slice(0, 12)));
      name.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') name.blur();
      });
      const wear = (l: Look): void => {
        o.setLook(l);
        sheet.redraw();
        sheet.el.querySelector('.me-big')?.classList.add('hop');
      };
      const tabs: Tab[] = [...LOOK_KEYS, 'item'];
      const tabBtn = (t: Tab): HTMLButtonElement =>
        h(
          'button',
          {
            role: 'tab',
            aria: { selected: String(t === tab) },
            data: { tab: t },
            click: () => {
              sfx.tick();
              tab = t;
              sheet.redraw();
            },
          },
          t === 'item' ? tr('道具', 'Item') : pickLang(LOOK_NAMES.label[t]),
        );
      const cell = (label: string, on: boolean, pic: Node, pick: () => void, locked = false): HTMLButtonElement =>
        h('button', { class: `opt${on ? ' on' : ''}${locked ? ' locked' : ''}`, role: 'radio', aria: { checked: String(on), ...(locked ? { disabled: 'true' } : {}) }, title: locked ? tr('在扭蛋机里扭', 'Win it in the prize machine') : label, click: pick }, pic, h('span', { text: label }));
      const options = (): HTMLElement => {
        if (tab === 'item')
          return h(
            'div',
            { class: 'opts items', role: 'radiogroup', label: tr('带一样道具', 'Pick an item') },
            ...ITEM_IDS.map((id) => {
              const b = cell(itemName(id), id === o.item(), itemArt(id), () => {
                sfx.tick();
                o.setItem(id);
                sheet.redraw();
              });
              b.append(h('small', { text: itemHint(id) }));
              b.dataset.item = id;
              return b;
            }),
          );
        const key = tab;
        const names = LOOK_NAMES[key] as Record<string, { zh: string; en: string }>;
        return h(
          'div',
          { class: 'opts', role: 'radiogroup', label: pickLang(LOOK_NAMES.label[key]) },
          ...(LOOK_LISTS[key] as readonly string[]).map((v) => {
            const locked = isLocked(key, v, open);
            const pic =
              key === 'voice'
                ? icon('sound')
                : key === 'arms'
                  ? h('i', { class: 'sleeve', style: `--c:${ARM_COLORS[v as keyof typeof ARM_COLORS]}` })
                  : avatar({ ...DEFAULT_LOOK, eyes: look.eyes, [key]: v } as Look, o.color(), 74);
            const b = cell(pickLang(names[v]), look[key] === v, pic, () => {
              if (locked) {
                sfx.tick();
                b.classList.remove('nope');
                void b.offsetWidth;
                b.classList.add('nope');
                return;
              }
              sfx.tick();
              const next = { ...look, [key]: v } as Look;
              wear(next);
              if (key === 'voice') void sfx.previewVoice(next.voice);
            }, locked);
            if (locked) b.append(h('i', { class: 'lock' }, icon('lock')));
            return b;
          }),
        );
      };
      // 整张纸重画以后，选着的那一格还在看得见的地方（一打开就是「道具」时它在最右边）
      const row = h('div', { class: 'tabs', role: 'tablist' }, ...tabs.map(tabBtn));
      queueMicrotask(() => {
        const on = row.querySelector<HTMLElement>('[aria-selected="true"]');
        if (on) row.scrollLeft = Math.max(0, Math.min(on.offsetLeft - 8, on.offsetLeft + on.offsetWidth + 8 - row.clientWidth));
      });
      return h(
        'div',
        { class: 'ward' },
        h(
          'div',
          { class: 'ward-me' },
          big,
          name,
          h('button', { class: 'key small', id: 'lookRandom', click: () => (sfx.tick(), wear(randomLook(Math.random, open))) }, icon('dice'), tr('随便来一个', 'Surprise me')),
        ),
        h('div', { class: 'ward-side' }, row, options()),
      );
    },
  });
  return sheet;
}
