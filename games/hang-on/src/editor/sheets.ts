/** 编辑器的几张纸：这一关（名字、地方、大小）、新的一关、我的关、分享、试玩到顶了。 */
import { sfx } from '../audio/sfx';
import { CUSTOM_NAME_MAX, CUSTOM_WORLDS, decodeLevel, encodeLevel, type CustomWorld } from '../custom';
import { pickLang, tr } from '../i18n';
import type { Level } from '../physics/level';
import { h } from '../ui/dom';
import { star } from '../ui/glyphs';
import { icon } from '../ui/icons';
import { openSheet, type Sheet } from '../ui/sheet';
import { shot } from '../ui/shots';
import { mini } from './mini';
import { SIZES, tidy } from './model';
import { TEMPLATES } from './templates';
import { toolArt } from './tool-art';
import { WORLD_TEXT } from './words';

export interface Desk {
  level(): Level;
  /** 改这一关（撤销得回来）。 */
  change(next: Level): void;
  /** 换成另一关：said 是底下冒的那一句。 */
  swap(next: Level, said: string): void;
  setWorld(w: CustomWorld): void;
  setSize(w: number, h: number): void;
  play(): void;
  picture(): HTMLCanvasElement;
  say(text: string): void;
}

// ---------------------------------------------------------------- 存在这台设备上的

const MINE = 'hang-on:editor:mine';
export interface Mine {
  code: string;
  name: string;
  at: number;
}
export const store = {
  get<T>(k: string): T | null {
    try {
      const v = localStorage.getItem(k);
      return v ? (JSON.parse(v) as T) : null;
    } catch {
      return null;
    }
  },
  set(k: string, v: unknown): void {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {
      // 存不下就算了
    }
  },
};
const mine = (): Mine[] => (store.get<Mine[]>(MINE) ?? []).filter((m) => m && typeof m.code === 'string');

// ---------------------------------------------------------------- 这一关

export const sizeName = (l: Pick<Level, 'w' | 'h'>): string => {
  const s = SIZES.find((x) => x.w === l.w && x.h === l.h);
  return s ? tr(s.zh, s.en) : `${l.w} × ${l.h}`;
};

export function openLevel(d: Desk): Sheet {
  const sheet = openSheet({
    title: () => tr('这一关', 'This level'),
    class: 'ed-sheet',
    width: '680px',
    body: () => {
      const l = d.level();
      const name = h('input', { class: 'ed-name', id: 'name', label: tr('关的名字', 'Level name') });
      name.maxLength = CUSTOM_NAME_MAX;
      name.placeholder = tr('起个名字', 'Give it a name');
      name.value = l.name?.zh ?? '';
      name.addEventListener('change', () => {
        const n = name.value.trim() || tr('我的关', 'My level');
        d.change(tidy({ ...d.level(), name: { zh: n, en: n } }));
      });
      name.addEventListener('keydown', (e) => e.key === 'Enter' && name.blur());
      const worlds = h(
        'div',
        { class: 'ed-cards', id: 'worlds', role: 'radiogroup', label: tr('在哪儿', 'Where') },
        ...CUSTOM_WORLDS.map((w) =>
          h(
            'button',
            { class: 'ed-card', role: 'radio', aria: { checked: String(l.world === w) }, data: { world: w }, click: () => (sfx.tick(), d.setWorld(w), sheet.redraw()) },
            shot('', w),
            h('span', { text: pickLang(WORLD_TEXT[w]) }),
          ),
        ),
      );
      const sizes = h(
        'div',
        { class: 'ed-sizes', id: 'sizes', role: 'radiogroup', label: tr('多大', 'How big') },
        ...SIZES.map((s) => {
          const k = 44 / 2160;
          return h(
            'button',
            { class: 'ed-size', role: 'radio', aria: { checked: String(s.w === l.w && s.h === l.h) }, data: { size: `${s.w}x${s.h}` }, click: () => (sfx.tick(), d.setSize(s.w, s.h), sheet.redraw()) },
            h('i', { style: `width:${Math.round(s.w * k)}px;height:${Math.round(s.h * k)}px;--n:${Math.round(s.w / 1280)}` }),
            h('span', { text: tr(s.zh, s.en) }),
          );
        }),
      );
      return [name, h('h3', { text: tr('在哪儿', 'Where') }), worlds, h('h3', { text: tr('多大', 'How big') }), sizes];
    },
  });
  return sheet;
}

// ---------------------------------------------------------------- 新的一关

export function openNew(d: Desk): Sheet {
  const sheet = openSheet({
    title: () => tr('新的一关', 'New level'),
    class: 'ed-sheet',
    width: '680px',
    body: () => [
      h(
        'div',
        { class: 'ed-cards', id: 'templates' },
        ...TEMPLATES.map((t) => {
          const l = t.make();
          const name = tr('我的关', 'My level');
          return h(
            'button',
            { class: 'ed-card', data: { template: t.id }, click: () => (sheet.close(), d.swap({ ...l, name: { zh: name, en: name } }, tr('换成新的了，点撤销能回来', 'New level. Undo brings the old one back'))) },
            mini(l, 180, 101),
            h('span', { text: tr(t.zh, t.en) }),
          );
        }),
      ),
    ],
  });
  return sheet;
}

// ---------------------------------------------------------------- 我的关

export function openMine(d: Desk): Sheet {
  /** 要删的那一关：第一下先问一句，第二下才删。 */
  let sure = '';
  const sheet = openSheet({
    title: () => tr('我的关', 'My levels'),
    class: 'ed-sheet',
    width: '760px',
    body: () => {
      const list = mine();
      if (!list.length) return h('div', { class: 'ed-empty', id: 'mineNone' }, toolArt('goal'), h('b', { text: tr('还没有', 'Nothing here yet') }), h('p', { text: tr('按过「分享」的关会存在这台设备上，在这里接着改', 'Levels you share are kept on this device, so you can come back to them') }));
      return h(
        'ul',
        { class: 'ed-cards ed-mine', id: 'mineList' },
        ...list.map((m) => {
          const day = new Date(m.at);
          const pic = h('span', { class: 'mini' });
          const open = async (): Promise<void> => {
            const l = await decodeLevel(m.code);
            if (!l) return d.say(tr('这一关打不开了', 'This one will not open'));
            sheet.close();
            d.swap(l, tr(`打开了「${m.name}」`, `Opened "${m.name}"`));
          };
          void decodeLevel(m.code).then((l) => l && pic.replaceWith(mini(l, 200, 112)));
          return h(
            'li',
            { class: 'ed-card' },
            pic,
            h('span', { text: `${m.name || tr('没起名字', 'Untitled')} · ${day.getMonth() + 1}/${day.getDate()}` }),
            h(
              'div',
              { class: 'two' },
              h('button', { class: 'key small sun', text: tr('打开', 'Open'), click: () => void open() }),
              h('button', {
                class: sure === m.code ? 'key small coral' : 'key small',
                label: tr(`删掉「${m.name}」`, `Delete "${m.name}"`),
                text: sure === m.code ? tr('真删', 'Sure?') : tr('删掉', 'Delete'),
                click: () => {
                  if (sure !== m.code) sure = m.code;
                  else {
                    sure = '';
                    store.set(
                      MINE,
                      mine().filter((x) => x.code !== m.code),
                    );
                  }
                  sheet.redraw();
                },
              }),
            ),
          );
        }),
      );
    },
  });
  return sheet;
}

// ---------------------------------------------------------------- 分享

/** 复制；浏览器不让的话把框里的字选上，能长按复制。 */
async function copy(field: HTMLInputElement, btn: HTMLElement): Promise<void> {
  let ok = false;
  try {
    await navigator.clipboard.writeText(field.value);
    ok = true;
  } catch {
    field.focus();
    field.select();
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
  }
  const was = [...btn.childNodes];
  btn.replaceChildren(...(ok ? [icon('check'), tr('复制好了', 'Copied')] : [tr('链接选上了，长按复制', 'Selected: long-press to copy')]));
  setTimeout(() => btn.replaceChildren(...was), 1800);
}

export async function openShare(d: Desk): Promise<Sheet | null> {
  const l = d.level();
  const code = await encodeLevel(l).catch(() => '');
  if (!code) {
    d.say(tr('这台设备太旧了，做不了链接。换一台新一点的打开再分享', 'This device is too old to make the link. Try sharing from a newer one'));
    return null;
  }
  const play = `${location.origin}/hang-on/?custom=${code}`;
  const edit = `${location.origin}/hang-on/editor/#${code}`;
  history.replaceState(history.state, '', `#${code}`);
  const list = mine().filter((m) => m.code !== code);
  list.unshift({ code, name: l.name?.zh ?? '', at: Date.now() });
  store.set(MINE, list.slice(0, 30));
  const picture = d.picture();
  const name = l.name?.zh ?? '';
  return openSheet({
    title: () => tr('做好了，发给朋友', 'Ready to share'),
    class: 'ed-sheet',
    width: '800px',
    body: () => {
      const link = (value: string, id: string, label: string): HTMLInputElement => {
        const f = h('input', { class: 'url', id, label });
        f.readOnly = true;
        f.value = value;
        return f;
      };
      const playUrl = link(play, 'playUrl', tr('玩这一关的链接', 'Link to play this level'));
      const editUrl = link(edit, 'editUrl', tr('接着改的链接', 'Link to keep editing'));
      const send = (): void => void navigator.share?.({ title: `${name} · ${tr('抓紧了', 'Hang On')}`, text: tr(`我做了一关「${name}」，来试试爬不爬得上去`, `I made a level called "${name}". Can you climb it?`), url: play }).catch(() => {});
      return h(
        'div',
        { class: 'ed-share' },
        h('div', { class: 'pic-big' }, picture, h('b', { text: name })),
        h(
          'div',
          { class: 'acts' },
          h('p', { text: tr('整关都在链接里，不存在服务器上。谁打开都能玩，手机、电脑、电视都行。', 'The whole level is in the link; nothing is kept on a server. Anyone can open it on a phone, a computer or a TV.') }),
          typeof navigator.share === 'function' ? h('button', { class: 'key sun', id: 'sendBtn', click: send }, icon('share'), tr('发给朋友', 'Send to a friend')) : null,
          h('button', { class: typeof navigator.share === 'function' ? 'key' : 'key sun', id: 'copyPlay', click: (e) => void copy(playUrl, e.currentTarget as HTMLElement) }, icon('link'), tr('复制链接', 'Copy the link')),
          playUrl,
          h('a', { class: 'key', id: 'openPlay', href: play }, icon('play'), tr('和朋友一起玩这一关', 'Play it with friends')),
          h('button', { class: 'key small', id: 'copyEdit', click: (e) => void copy(editUrl, e.currentTarget as HTMLElement) }, icon('pencil'), tr('让朋友接着改：复制另一个链接', 'Let a friend edit it: copy the other link')),
          editUrl,
        ),
      );
    },
  });
}

// ---------------------------------------------------------------- 试玩到顶了

export function openWon(r: { time: number; falls: number }, act: { again(): void; back(): void; share(): void }): Sheet {
  sfx.star(2);
  let next: (() => void) | null = act.back;
  const go = (fn: () => void): void => {
    next = null;
    sheet.close();
    fn();
  };
  const sheet = openSheet({
    title: () => tr('到顶了！', 'Made it!'),
    class: 'ed-sheet',
    width: '460px',
    onClose: () => next?.(),
    body: () =>
      h(
        'div',
        { class: 'ed-won', id: 'won' },
        h('div', { class: 'stars3' }, star(true), star(true), star(true)),
        h('p', { text: tr(`${r.time.toFixed(1)} 秒，${r.falls ? `摔了 ${r.falls} 次` : '一次没摔'}。这一关爬得上去，可以分享了`, `${r.time.toFixed(1)} s, ${r.falls ? `${r.falls} ${r.falls === 1 ? 'fall' : 'falls'}` : 'no falls'}. It can be climbed, so it is ready to share`) }),
        h(
          'div',
          { class: 'foot' },
          h('button', { class: 'key sun', id: 'wonShare', click: () => go(act.share) }, icon('share'), tr('分享', 'Share')),
          h('button', { class: 'key', id: 'againBtn', click: () => go(act.again) }, icon('redo'), tr('再来一次', 'Again')),
          h('button', { class: 'key', id: 'back2Btn', click: () => go(act.back) }, icon('pencil'), tr('回去改', 'Edit')),
        ),
      ),
  });
  return sheet;
}
