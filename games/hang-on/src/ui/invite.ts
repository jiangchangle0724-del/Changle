/** 邀请（3.0）：大二维码、四个大字的房间码、分享或复制链接；下面说怎么放到电视上、想只看的朋友去哪。 */
import qrcode from 'qrcode-generator';
import { sfx } from '../audio/sfx';
import { tr } from '../i18n';
import { track, type Where } from '../track';
import { h } from './dom';
import { icon } from './icons';
import { openSheet, type Sheet } from './sheet';

/** 一段地址的二维码（SVG 字符串）。 */
export function qrSvg(text: string): string {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  return qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
}

/** 手机分享面板拿到的：苹果的只给链接，话当标题（话和链接一起给，面板里的「拷贝」只拷走话，链接没了）；别的手机都给。 */
export const withLink = (words: string, url: string, title = words): ShareData => {
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return apple ? { title: words, url } : { title, text: words, url };
};

export async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // 微信里不给写剪贴板：放进一个输入框里选中再复制
    const t = h('textarea', { style: 'position:fixed;left:0;top:0;opacity:0' });
    t.value = text;
    document.body.append(t);
    t.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    t.remove();
    return ok;
  }
}

/** picture：画一张邀请图（电视上没有这个键：图在电视上发不出去）。 */
export function openInvite(o: { code: string; origin: string; seats: () => string; where: Where; tv: boolean; picture?: (url: string) => void; onClose: () => void }): Sheet {
  const url = (from: string): string => `${o.origin}/hang-on/r/${o.code}?from=${from}`;
  const watch = `${o.origin}/hang-on/watch/?code=${o.code}`;
  const note = h('p', { class: 'inv-note', role: 'status' });
  const share = async (): Promise<void> => {
    sfx.tick();
    track('share', o.where, 'invite');
    const link = url('friend');
    if (navigator.share) {
      try {
        await navigator.share(withLink(tr(`来玩「抓紧了」，房间码 ${o.code}`, `Play Hang On with me. Room code ${o.code}`), link, tr('抓紧了', 'Hang On')));
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return;
      }
    }
    note.textContent = (await copy(link)) ? tr('链接复制好了，发给朋友就行', 'Link copied. Send it to a friend') : link;
  };
  return openSheet({
    title: () => tr('邀请朋友', 'Invite friends'),
    class: 'invite',
    width: '680px',
    onClose: o.onClose,
    body: () => {
      const qr = h('div', { class: 'qr', role: 'img', label: tr('加入二维码', 'Join QR code') });
      qr.innerHTML = qrSvg(url('qr'));
      // 微信里网页发不出链接（只能复制），发图最顺手：图放前面
      const wechat = !!o.picture && /MicroMessenger/i.test(navigator.userAgent);
      const link = h('button', { class: wechat ? 'key' : 'key sun', id: 'shareBtn', click: () => void share() }, icon('share'), tr('把链接发给朋友', 'Send the link'));
      const pic = o.picture ? h('button', { class: wechat ? 'key sun' : 'key', id: 'invitePic', click: () => (sfx.tick(), o.picture?.(url('friend'))) }, icon('camera'), tr('来一张邀请图，发到群里', 'Make an invitation picture')) : null;
      return h(
        'div',
        { class: 'inv' },
        qr,
        h(
          'div',
          { class: 'inv-side' },
          h('p', { class: 'inv-how' }, tr('朋友用手机相机扫一下，起个名字就进来了。', 'Friends point their phone camera at this, pick a name, and they are in.'), h('b', { text: o.seats() })),
          h('p', { class: 'inv-code' }, h('span', { text: tr('房间码', 'Room code') }), h('span', { class: 'code-tiles', id: 'inviteCode' }, ...[...o.code].map((c) => h('i', { text: c })))),
          ...(wechat ? [pic, link] : [link, pic]),
          note,
          o.tv ? null : h('p', { class: 'inv-tv' }, icon('tv'), h('span', {}, tr('想放在电视上玩？电视或电脑打开 ', 'Want it on the TV? Open '), h('span', { class: 'nb', text: 'changle.ca/hang-on' }), tr('，手机就是手柄。', ' on the TV or a computer, and phones become the controllers.'))),
          h(
            'button',
            {
              class: 'inv-watch',
              click: () => {
                sfx.tick();
                void copy(watch).then((ok) => (note.textContent = ok ? tr('观看链接复制好了：能起哄、押谁先掉', 'Watch link copied: they can cheer and bet on who falls first') : watch));
              },
            },
            icon('eye'),
            tr('只想看的朋友，复制观看链接', 'Copy a watch-only link'),
          ),
        ),
      );
    },
  });
}
