/** 来追我（12-24）的两张纸：「谁追过」；发出去以前、在榜上改名时问的「朋友看到的名字」。 */
import { sfx } from '../audio/sfx';
import type { ChaseView } from '../chase';
import { tr } from '../i18n';
import type { Look } from '../look';
import { chaseCount, chaseRows } from './chase';
import { avatar, h } from './dom';
import { icon } from './icons';
import { randomName } from './names';
import { openSheet, type Sheet } from './sheet';

/**
 * 「谁追过」：点大厅的卡片、有人来追过的那一条开的。
 * run：去那一关再跑一次（自己发出去的，被人追上了好追回来）；again：再发给别人；leave：不追了。
 */
export function openChaseBoard(o: { view: () => ChaseView | null; level: () => string; run?: () => void; again?: () => void; leave?: () => void; onClose: () => void }): Sheet {
  const go = (close: () => void, fn: () => void) => (): void => {
    sfx.tick();
    close();
    fn();
  };
  const sheet = openSheet({
    title: () => tr('谁追过', 'Who has tried'),
    class: 'chase-board',
    width: '560px',
    onClose: o.onClose,
    body: (close) => {
      const v = o.view();
      if (!v) return h('p', { class: 'bnote', text: tr('正在拿…', 'Loading…') });
      return h(
        'div',
        { class: 'chase-list' },
        h('p', { class: 'chase-sum', text: [o.level(), chaseCount(v) || tr('还没有人追过', 'Nobody has tried yet')].join(' · ') }),
        h('ol', { class: 'chase-rows' }, ...chaseRows(v, null)),
        h(
          'div',
          { class: 'foot' },
          o.run ? h('button', { class: 'key sun', id: 'chaseRun', click: go(close, o.run) }, icon('run'), v.won ? tr('去追回来', 'Win it back') : tr('再跑快一点', 'Beat my own time')) : null,
          o.again ? h('button', { class: 'key', id: 'chaseResend', click: go(close, o.again) }, icon('share'), tr('再发给别人', 'Send it again')) : null,
          o.leave ? h('button', { class: 'key', id: 'chaseLeave2', click: go(close, o.leave) }, icon('climb'), tr('不追了，自己玩', 'Just play')) : null,
        ),
      );
    },
  });
  return sheet;
}

/** 朋友看到的名字：发出去以前、榜上改名都用它。没起过名字的先给一样吃的，不喜欢摇一个。 */
export function openNamer(o: { name: string; given?: string; look: Look; color: string; line: string; ok: string; done: (name: string) => void; onClose?: () => void }): Sheet {
  let given = o.name || o.given || randomName();
  const input = h('input', { class: 'me-name', id: 'chaseName' });
  input.maxLength = 12;
  input.value = o.name;
  input.placeholder = given;
  input.setAttribute('autocomplete', 'nickname');
  input.enterKeyHint = 'done';
  let sent = false;
  const sheet = openSheet({
    title: () => tr('朋友看到的名字', 'The name they will see'),
    class: 'namer',
    width: '520px',
    ...(o.onClose ? { onClose: () => !sent && o.onClose?.() } : {}),
    body: () => {
      input.setAttribute('aria-label', tr('你的名字', 'Your name'));
      const form = h(
        'form',
        { class: 'namer-body' },
        avatar(o.look, o.color, 104, 'ava', 'cheer'),
        h('p', { class: 'namer-line', text: o.line }),
        h('div', { class: 'namer-row' }, input, h('button', { class: 'disc sun', id: 'chaseDice', label: tr('摇一个', 'Shuffle'), click: () => (sfx.tick(), (given = randomName(given)), (input.placeholder = given), (input.value = '')) }, icon('dice'))),
        h('button', { class: 'key sun', id: 'chaseNameOk', type: 'submit' }, icon('check'), o.ok),
      );
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        sfx.tick();
        sent = true;
        const name = input.value.trim().slice(0, 12) || given;
        sheet.close();
        o.done(name);
      });
      return form;
    },
  });
  return sheet;
}
