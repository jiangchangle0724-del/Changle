/**
 * 联机桌上「回桌上」那个键（12-26）：暂停那张纸、设置里是同一个，大厅角上那个小的在 home.ts。
 * 键上写清楚谁回去：大屏、桌子主人的手机按了是大家一起回、这局就没了，所以要按两下；别的人按了只有自己走，大家接着玩。
 * （以前谁的手机上都写「结束，回到桌上」，按了却只有自己走。）
 */
import { sfx } from '../audio/sfx';
import { tr } from '../i18n';
import { h } from './dom';
import { icon } from './icons';

export interface TableWay {
  go(): void;
  /** 大屏和每部手机一起回去，这局结束。 */
  ends: boolean;
}

/** 第一下变红以后，多久没按第二下就算了。 */
const SURE_MS = 3000;

/** 小键和它的名字：大厅角上那个只放得下两三个字，全文念给看不见的人听。 */
export const tableName = (ends: boolean): string => (ends ? tr('大家一起回桌上，这局就结束了', 'Everyone back to the table. This ends the game') : tr('我先回桌上，大家接着玩', 'Just me, back to the table. The others play on'));

/** cls：长什么样（暂停里的键、设置里的一行）；wrap：真要走的时候外面包一层（暂停先把纸收起来）。 */
export function tableKey(way: TableWay, cls: string, wrap?: (fn: () => void) => () => void): HTMLButtonElement {
  const leave = wrap ? wrap(way.go) : (): void => (sfx.tick(), way.go());
  let armed: ReturnType<typeof setTimeout> | null = null;
  const b = h('button', { class: cls, id: 'tableBtn' });
  const draw = (): void => {
    b.classList.toggle('armed', !!armed);
    b.replaceChildren(
      icon('exit'),
      h(
        'span',
        {},
        armed ? tr('再按一下，大家一起回', 'Tap again to take everyone') : way.ends ? tr('大家一起回桌上', 'Everyone back to the table') : tr('我先回桌上', 'Just me, back to the table'),
        h('small', { text: way.ends ? tr('这局结束，大屏和手机都回去', 'Ends the game on every screen') : tr('大家接着玩，你随时能回来', 'The others play on. Come back any time') }),
      ),
    );
  };
  b.addEventListener('click', () => {
    if (!way.ends || armed) {
      if (armed) clearTimeout(armed);
      return leave();
    }
    sfx.tick();
    armed = setTimeout(() => {
      armed = null;
      draw();
    }, SURE_MS);
    draw();
  });
  draw();
  return b;
}
