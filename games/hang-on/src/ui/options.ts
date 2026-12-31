/** 大厅的设置（3.0）：这一局怎么玩（大家的）、这台设备的开关、连接和别的页面。以前是大厅底下两排键，名字又长，挤成一团。 */
import { tr } from '../i18n';
import type { Menu, PadCmd } from '../net/protocol';
import { h } from './dom';
import { icon } from './icons';
import { taught, teachAgain } from './coach';
import { actionRow, settingRows, soundRow, toggleRow, type FarSound } from './settings';
import { openSheet, type Sheet } from './sheet';
import { tableKey, type TableWay } from './table-key';

export interface OptionsInput {
  menu: () => Menu;
  cmd: (c: PadCmd) => void;
  /** 这台设备上玩的人的长辈小孩模式；没有自己玩的人（电视）不写。 */
  easy?: { on: () => boolean; set: (on: boolean) => void };
  /** 影子：一个人闯关时和自己最快的一次一起出发（跑物理的那台才有）。 */
  shadow?: { on: () => boolean; set: (on: boolean) => void };
  touch: boolean;
  /** 声音不归这台放（电视局的手柄）：管大屏的。 */
  sound?: () => FarSound | null;
  /** 连得怎么样（一行一个：名字、直连还是绕路、延迟）。 */
  links?: () => { name: string; text: string; bad: boolean }[];
  /** 换成电视局 / 手机局；联机桌上不给换。 */
  swap?: { tv: boolean; go: () => void };
  /** 联机桌：回到桌上（大家一起回，还是只有自己）。 */
  table?: TableWay;
  /** 关卡编辑器（电脑上开的大屏才有）。 */
  editor?: string;
  /** 这台设备上有自己玩的人：可以再教一遍。 */
  teach?: boolean;
  /** iPhone 上怎么全屏。 */
  fullHelp?: () => void;
  onClose: () => void;
}

export function openOptions(o: OptionsInput): Sheet {
  const sheet: Sheet = openSheet({
    title: () => tr('设置', 'Settings'),
    class: 'options',
    width: '780px',
    onClose: o.onClose,
    body: () => {
      const m = o.menu();
      // 大屏的声音是大家的，不归这台：和这一局的开关放一起
      const far = o.sound?.();
      const round = [
        far ? soundRow(far) : null,
        m.slow === undefined ? null : toggleRow('slow', tr('慢一点', 'Slower'), !!m.slow, (on) => o.cmd({ do: 'slow', on }), tr('全场慢到 0.8 倍，家里有老人小孩时开', 'Everything at 0.8× speed, for kids and grandparents')),
        m.escort === undefined ? null : toggleRow('coins', tr('护送大元宝', 'Gold escort'), !!m.escort, (on) => o.cmd({ do: 'escort', on }), tr('起点放一个大元宝，一起扛到终点', 'Carry a big gold ingot to the top together')),
        o.easy ? toggleRow('sprout', tr('我用长辈小孩模式', 'Easy hands for me'), o.easy.on(), o.easy.set, tr('掉的时候手自己抓，不会手酸。只管你自己', 'Your hands grab on their own when you fall, and never tire')) : null,
      ].filter((x): x is HTMLButtonElement => !!x);
      const links = o.links?.() ?? [];
      return h(
        'div',
        { class: 'opt-grid' },
        h(
          'div',
          {},
          ...(round.length ? [h('h3', { text: tr('这一局怎么玩', 'This game') }), ...round] : []),
          links.length ? h('h3', { text: tr('连接', 'Connection') }) : null,
          links.length ? h('ul', { class: 'link-list' }, ...links.map((l) => h('li', { class: l.bad ? 'bad' : '' }, h('b', { text: l.name }), h('span', { text: l.text })))) : null,
        ),
        h(
          'div',
          {},
          h('h3', { text: tr('这台设备', 'This device') }),
          ...settingRows({ touch: o.touch, ...(o.sound ? { sound: null } : {}) }),
          o.shadow ? toggleRow('shadow', tr('影子', 'Shadow'), o.shadow.on(), o.shadow.set, tr('一个人闯关时，和自己最快的一次一起跑', 'Solo, your own best run climbs beside you')) : null,
          o.teach
            ? actionRow('hand', tr('再教我一遍怎么玩', 'Teach me again'), taught() ? '' : tr('下一局就教', 'Next game'), () => {
                teachAgain();
                sheet.redraw();
              })
            : null,
          o.fullHelp ? actionRow('expand', tr('全屏', 'Full screen'), tr('怎么弄', 'How'), o.fullHelp) : null,
          o.swap
            ? actionRow(
                o.swap.tv ? 'phone' : 'tv',
                o.swap.tv ? tr('改成大家各看各的手机', 'Play on phones instead') : tr('把这台设备放到电视上', 'Put this device on the TV'),
                tr('换', 'Switch'),
                o.swap.go,
                o.swap.tv ? tr('这部手机也一起玩，每部手机上都有画面', 'This phone plays too, and every phone shows the game') : tr('这台只当大屏，大家的手机当手柄', 'It becomes the big screen, phones become controllers'),
              )
            : null,
          o.table ? tableKey(o.table, 'row-tog') : null,
          o.editor ? h('a', { class: 'row-tog', href: o.editor }, icon('hammer'), h('span', {}, tr('自己做一关', 'Make a level'), h('small', { text: tr('关卡编辑器，做好了发给朋友玩', 'The level editor. Share what you build') })), h('span', { class: 'val' }, icon('right'))) : null,
        ),
      );
    },
  });
  return sheet;
}
