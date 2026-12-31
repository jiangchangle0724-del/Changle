/**
 * 暂停（3.0）：以前玩到一半没有暂停，顶上一排小牌子里藏着「回大厅」。现在左上角一个键打开这张纸：
 * 接着玩、重来、回大厅，和这台设备的几个开关。一个人玩是真停下来；有别人在玩时只是打开菜单，写清楚大家还在玩。
 */
import { sfx } from '../audio/sfx';
import { tr } from '../i18n';
import { h } from './dom';
import { icon } from './icons';
import { actionRow, settingRows, type FarSound } from './settings';
import { openSheet, type Sheet } from './sheet';
import { tableKey, type TableWay } from './table-key';

export interface PauseOptions {
  /** 真停下来了（一个人玩）。 */
  stopped: () => boolean;
  /** 有摇杆的设备才有左手模式。 */
  touch: boolean;
  /** 声音不归这台放（电视局的手柄）：管大屏的。 */
  sound?: () => FarSound | null;
  onClose: () => void;
  /** 重来这一关；没有这个权力的（加入的手机）不给。 */
  restart?: () => void;
  /** 自己回检查点（卡住了、掉到下面去了）；start：还没过检查点，回的是起点。这种玩法不能回就不给。 */
  back?: { start: boolean; go: () => void };
  /** 看陪练把这一段做一遍（12-24）：一个人玩、这一关有示范才给。 */
  watch?: () => void;
  /** 大家一起回房间；主机不在的时候（12-31）回不了，不给。 */
  lobby?: () => void;
  /** 主机不在，不想等了：自己先走（从桌子来的有「我先回桌上」，不用这个）。 */
  leave?: () => void;
  /** 联机桌：回到桌上（大家一起回，还是只有自己）。 */
  table?: TableWay;
  /** 再教我一遍怎么玩（马上教）。 */
  teach?: () => void;
  /** 房间码（有别人能进来的时候）。 */
  code?: () => string;
  /** 下面多放几行（加入的手机：换样子、连接怎么样）。 */
  more?: () => HTMLElement[];
}

export function openPause(o: PauseOptions): Sheet {
  return openSheet({
    title: () => (o.stopped() ? tr('暂停一下', 'Paused') : tr('菜单', 'Menu')),
    class: 'pause',
    width: '620px',
    onClose: o.onClose,
    body: (close) => {
      const act = (fn: () => void) => () => {
        sfx.tick();
        close();
        fn();
      };
      const code = o.code?.();
      return h(
        'div',
        { class: 'pause-grid' },
        h(
          'div',
          { class: 'pause-main' },
          h('button', { class: 'key sun big', id: 'resumeBtn', click: act(() => undefined) }, icon('play'), tr('接着玩', 'Resume')),
          h(
            'div',
            { class: 'pause-two' },
            o.restart ? h('button', { class: 'key', id: 'restartBtn', click: act(o.restart) }, icon('redo'), tr('重来', 'Restart')) : null,
            o.lobby ? h('button', { class: 'key', id: 'lobbyBtn', click: act(o.lobby) }, icon('users'), tr('回房间', 'Room')) : null,
            o.leave ? h('button', { class: 'key', id: 'leaveBtn', click: act(o.leave) }, icon('home'), tr('不等了，我先走', "Don't wait, leave")) : null,
          ),
          o.watch
            ? h(
                'button',
                { class: 'key small pause-back', id: 'watchBtn', click: act(o.watch) },
                icon('film'),
                h('span', {}, tr('看陪练做一遍', 'Watch the coach'), h('small', { text: tr('这一段怎么过', 'How to get past this part') })),
              )
            : null,
          o.back
            ? h(
                'button',
                { class: 'key small pause-back', id: 'backBtn', click: act(o.back.go) },
                icon('flag'),
                h('span', {}, o.back.start ? tr('卡住了？回起点', 'Stuck? Back to the start') : tr('卡住了？回检查点', 'Stuck? Back to the checkpoint'), h('small', { text: tr('算摔一次', 'Counts as a fall') })),
              )
            : null,
          o.table ? tableKey(o.table, 'key small pause-back', act) : null,
          o.stopped()
            ? null
            : h('p', {
                class: 'pause-note',
                text: o.lobby
                  ? tr('菜单开着的时候，大家还在玩。「回房间」是所有人一起回去。', 'The others keep playing while this is open. Room takes everyone back.')
                  : tr('现在停着，等那边回来就接着玩。走了也能用房间码再进来。', "It's on hold until they are back. If you leave, the room code lets you in again."),
              }),
          code ? h('p', { class: 'pause-code' }, tr('房间码', 'Room code'), h('b', { text: code })) : null,
        ),
        h('div', { class: 'pause-side' }, ...settingRows({ touch: o.touch, ...(o.sound ? { sound: o.sound() } : {}) }), o.teach ? actionRow('hand', tr('再教我一遍怎么玩', 'Teach me again'), '', act(o.teach)) : null, ...(o.more?.() ?? [])),
      );
    },
  });
}
