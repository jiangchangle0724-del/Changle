/**
 * 加入那一页（3.0，12-22）：扫码进来的人第一眼看到的。以前是一张表：房间码、名字、样子、道具、成就、长辈小孩模式、加入、回桌上、当观众。
 * 现在只问一件事：你叫什么。房间码扫码时就填好了；自己的糯米团扒在卡片上沿，不喜欢摇一下换一个。样子、道具进去了再挑。
 */
import './home.css';
import './join.css';
import { sfx } from '../audio/sfx';
import { getLang, onLang, setLang, tr } from '../i18n';
import type { Look } from '../look';
import { CODE_RE } from '../net/protocol';
import { HAND_AT } from '../pad/look-preview';
import { avatar, h } from './dom';
import { icon } from './icons';
import { mountLogo } from './logo';
import { randomName } from './names';

export interface JoinOptions {
  /** 二维码里带来的房间码（没有就空着，让人自己打）。 */
  code: string;
  name: string;
  look: () => Look;
  color: () => string;
  /** 摇一个新样子。 */
  shuffle: () => void;
  go: (code: string, name: string) => void;
  /** 联机桌：回到桌上。 */
  table?: () => void;
}
export interface JoinPage {
  readonly el: HTMLFormElement;
  /** 正在进去（按钮转着）；err：没进去，为什么。 */
  set(s: { busy?: boolean; err?: () => string }): void;
  show(on: boolean): void;
  readonly shown: boolean;
  code: string;
}

/** 人扒在卡片上沿：画布多大、身子中心在哪儿（和 drawLook 对着：中心在 60% 高的地方，身子半径是画布的五分之一）。 */
const PEEK = 220;
const UNIT = (PEEK * 0.2) / 24;

export function mountJoin(parent: HTMLElement, o: JoinOptions): JoinPage {
  const logo = mountLogo();
  const lang = h('button', { class: 'key small join-lang', id: 'langBtn', click: () => (sfx.tick(), setLang(getLang() === 'zh' ? 'en' : 'zh')) });

  // ---------- 房间码：四块牌子，字打在上面一个看不见的输入框里
  const codeIn = h('input', { id: 'code' });
  codeIn.value = o.code;
  codeIn.maxLength = 4;
  codeIn.autocomplete = 'off';
  codeIn.inputMode = 'text';
  codeIn.autocapitalize = 'characters';
  codeIn.spellcheck = false;
  const tiles = h('span', { class: 'code-tiles', aria: { hidden: 'true' } });
  const codeWord = h('label', { class: 'lab' });
  codeWord.htmlFor = 'code';
  const drawCode = (): void => {
    const v = codeIn.value.toUpperCase();
    const at = document.activeElement === codeIn ? Math.min(3, v.length) : -1;
    tiles.replaceChildren(...[0, 1, 2, 3].map((i) => h('i', { class: `${v[i] ? '' : 'empty'}${i === at ? ' at' : ''}`, text: v[i] ?? '' })));
    watch.href = CODE_RE.test(v) ? `../watch/?code=${v}` : '../watch/';
  };
  codeIn.addEventListener('input', () => {
    codeIn.value = codeIn.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    drawCode();
    say(null);
    // 四个字打完了：直接去起名字
    if (CODE_RE.test(codeIn.value)) nameIn.focus();
  });
  for (const t of ['focus', 'blur'] as const) codeIn.addEventListener(t, () => drawCode());

  // ---------- 名字：没写就用底下灰着的那个
  const nameIn = h('input', { id: 'name' });
  nameIn.value = o.name;
  nameIn.maxLength = 12;
  nameIn.setAttribute('autocomplete', 'nickname');
  nameIn.enterKeyHint = 'go';
  let given = randomName();

  // ---------- 糯米团：身子在卡片后面，两只手套在前面
  const body = h('span', { class: 'peek back', aria: { hidden: 'true' } });
  const hands = h('span', { class: 'peek front', aria: { hidden: 'true' } });
  const drawMe = (): void => {
    body.replaceChildren(avatar(o.look(), o.color(), PEEK, 'ava', 'peek'));
    const [hx, hy] = HAND_AT.peek;
    hands.replaceChildren(
      ...[-1, 1].map((s) => {
        const c = avatar(o.look(), o.color(), PEEK, 'ava', 'peek');
        c.style.clipPath = `circle(${(13.5 * UNIT).toFixed(1)}px at ${(PEEK / 2 + s * hx * UNIT).toFixed(1)}px ${(PEEK * 0.6 + hy * UNIT).toFixed(1)}px)`;
        return c;
      }),
    );
  };
  const shuffle = (): void => {
    sfx.tick();
    o.shuffle();
    given = randomName(given);
    nameIn.placeholder = given;
    drawMe();
    body.classList.remove('hop');
    void body.offsetWidth;
    body.classList.add('hop');
  };
  body.addEventListener('click', shuffle);
  const dice = h('button', { class: 'disc sun', id: 'shuffleBtn', click: shuffle }, icon('dice'));

  const err = h('p', { class: 'err', id: 'err', role: 'alert' });
  const go = h('button', { class: 'key sun big', id: 'joinBtn', type: 'submit' });
  const own = h('a', { href: '../' });
  const watch = h('a', { id: 'watchLink', href: '../watch/' });
  const table = o.table ? h('button', { id: 'tableBtn', click: () => (sfx.tick(), o.table?.()) }) : null;
  const card = h(
    'section',
    { class: 'join-card' },
    h('div', { class: 'join-code' }, codeWord, h('span', { class: 'code-box' }, tiles, codeIn)),
    nameIn,
    err,
    go,
  );
  const el = h('form', { class: 'door', id: 'join' }, logo.el, lang, h('div', { class: 'join-main' }, body, card, hands, dice), h('nav', { class: 'join-more' }, own, watch, table));
  el.noValidate = true;
  parent.append(el);

  let state: { busy?: boolean; err?: () => string } = {};
  const say = (s: typeof state | null): void => {
    if (s) state = s;
    else if (state.err) state = {};
    else return;
    draw();
  };
  el.addEventListener('submit', (e) => {
    e.preventDefault();
    if (state.busy) return;
    const code = codeIn.value.trim().toUpperCase();
    if (!CODE_RE.test(code)) {
      say({ err: () => tr('房间码是 4 个字，在电视或房主的手机上。', "The room code is 4 characters, on the TV or the host's phone.") });
      codeIn.focus();
      return;
    }
    sfx.tick();
    nameIn.blur();
    o.go(code, nameIn.value.trim().slice(0, 12) || given);
  });

  const draw = (): void => {
    lang.textContent = getLang() === 'zh' ? 'EN' : '中文';
    lang.setAttribute('aria-label', getLang() === 'zh' ? 'EN（换成英文）' : '中文 (switch to Chinese)');
    codeWord.textContent = tr('房间', 'Room');
    codeIn.setAttribute('aria-label', tr('房间码，4 个字', 'Room code, 4 characters'));
    nameIn.placeholder = given;
    nameIn.setAttribute('aria-label', tr('你的名字', 'Your name'));
    dice.setAttribute('aria-label', tr('换个样子', 'Another look'));
    err.textContent = state.err?.() ?? '';
    err.hidden = !state.err;
    go.disabled = !!state.busy;
    go.replaceChildren(...(state.busy ? [h('span', { class: 'spin' }), tr('正在进去…', 'Joining…')] : [icon('play'), tr('进去玩', "Let's go")]));
    own.textContent = tr('自己开一个房间', 'Open my own room');
    watch.textContent = tr('只看，不玩', 'Just watch');
    if (table) table.textContent = tr('回到桌上', 'Back to the table');
    drawCode();
  };
  onLang(() => {
    logo.draw();
    given = randomName();
    draw();
  });
  drawMe();
  draw();

  return {
    el,
    set: (s) => {
      state = s;
      draw();
    },
    show: (on) => {
      el.hidden = !on;
      if (on) drawMe();
    },
    get shown() {
      return !el.hidden;
    },
    get code() {
      return codeIn.value.trim().toUpperCase();
    },
    set code(c) {
      codeIn.value = c;
      drawCode();
    },
  };
}
