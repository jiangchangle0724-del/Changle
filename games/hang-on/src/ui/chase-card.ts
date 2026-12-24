/**
 * 来追我（12-24）发出去的那一张：先把影子放到服务器上换一条链接，再画一张图（自己举着手，身后一串影子，几秒，一个扫了就能追的码）。
 * 发链接、发图都行；微信里长按图就能转发。
 */
import qrcode from 'qrcode-generator';
import { sfx } from '../audio/sfx';
import { chaseTime, chaseWords } from '../chase';
import { getLang, tr } from '../i18n';
import type { Look } from '../look';
import { drawLook } from '../pad/look-preview';
import { PLATES, type PlateId } from '../render/plates';
import { GHOST } from './chase';
import { h } from './dom';
import { glove } from './glyphs';
import { icon } from './icons';
import { copy } from './invite';
import { box, CARD, drawBack, drawLogo, INK, openPicture, PAPER, picture, SUN, svgPicture, words } from './share-card';
import type { Sheet } from './sheet';

export interface ChaseCard {
  name: string;
  look: Look;
  color: string;
  t: number;
  /** 关名（「3. 筷子桥」）和它的世界。 */
  level: string;
  world: string;
  /** 回敬的：刚追上了谁。 */
  beat?: string;
}

export async function drawChase(m: ChaseCard, url: string): Promise<HTMLCanvasElement> {
  const c = document.createElement('canvas');
  c.width = CARD.w;
  c.height = CARD.h;
  const g = c.getContext('2d');
  if (!g) throw new Error('no 2d context');
  // （感叹号用半角的：全角的占一格，每个系统的字体画在格子里的地方还不一样，居不了中）
  const shout = m.beat ? tr('轮到你了!', 'Your turn!') : tr('来追我!', 'Catch me!');
  const line = m.beat ? tr(`${m.name} 追上了 ${m.beat}`, `${m.name} caught ${m.beat}`) : tr(`${m.name} 到顶了`, `${m.name} made it to the top`);
  const clock = chaseTime(m.t, getLang());
  const scan = tr('扫一下，马上开追', 'Scan to start the chase');
  const how = tr('同一关，影子陪着你爬', 'Same level, my shadow beside you');
  const free = tr('不用下载，打开就玩', 'Nothing to install');
  await document.fonts?.load("800 60px 'HO'", `${shout}${line}${clock}${scan}${how}${free}${m.level}抓紧了 Hang On`).catch(() => undefined);
  const [plate, gl, gr] = await Promise.all([picture(PLATES[m.world as PlateId] ?? PLATES.table ?? ''), svgPicture(glove('l', true), 160), svgPicture(glove('r', true), 160)]);
  drawBack(g, plate, true);
  drawLogo(g, gl, gr);

  // ---- 喊的那一句：斜着的大字
  g.save();
  g.translate(CARD.w / 2, 384);
  g.rotate(-0.055);
  words(g, shout, 0, 0, { size: 184, color: PAPER, max: 980, align: 'center', edge: 42 });
  g.restore();

  // ---- 跑的人：越往左下越淡的影子，自己在最前面举着手
  const one = (x: number, y: number, px: number, color: string, alpha: number, pose: 'stand' | 'cheer'): void => {
    const a = document.createElement('canvas');
    a.width = a.height = Math.round(px * 1.4);
    drawLook(a, m.look, color, pose);
    g.globalAlpha = alpha;
    g.drawImage(a, x - px / 2, y - px / 2, px, px);
    g.globalAlpha = 1;
  };
  // 几道往上冲的线
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(207,227,255,.55)';
  for (const [x, y, l, w] of [[120, 1000, 90, 10], [270, 1012, 130, 12], [392, 1030, 110, 9]] as const) {
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - l * 0.72, y + l * 0.62);
    g.stroke();
  }
  g.restore();
  one(178, 908, 300, GHOST, 0.32, 'cheer');
  one(296, 838, 380, GHOST, 0.5, 'cheer');
  one(486, 736, 560, m.color, 1, 'cheer');

  // ---- 几秒：斜着的牌子，底下是谁、哪一关
  g.save();
  g.translate(772, 868);
  g.rotate(-0.04);
  g.font = "800 128px 'HO', 'PingFang SC', 'Noto Sans SC', system-ui, sans-serif";
  const w = Math.min(520, g.measureText(clock).width + 84);
  box(g, -w / 2, -92, w, 158, 46);
  g.fillStyle = INK;
  g.fill();
  box(g, -w / 2 + 10, -82, w - 20, 126, 38);
  g.fillStyle = SUN;
  g.fill();
  words(g, clock, 0, 26, { size: 118, color: INK, max: w - 64, align: 'center' });
  g.restore();
  words(g, line, 772, 990, { size: 48, color: PAPER, max: 540, align: 'center', edge: 13 });
  words(g, m.level, 772, 1048, { size: 36, color: '#cfe3ff', max: 520, align: 'center', edge: 11 });

  // ---- 底下一块：码大一点，隔着屏幕也扫得到
  const top = 1092;
  box(g, 46, top, 988, 312, 44);
  g.fillStyle = PAPER;
  g.fill();
  g.lineWidth = 10;
  g.strokeStyle = INK;
  g.stroke();
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  const count = qr.getModuleCount();
  const cell = Math.floor(272 / count);
  const qw = cell * count;
  const qx = 1034 - 24 - qw;
  const qy = Math.round(top + (312 - qw) / 2);
  g.fillStyle = '#fff';
  box(g, qx - 12, qy - 12, qw + 24, qw + 24, 14);
  g.fill();
  g.fillStyle = '#1a1226';
  for (let r = 0; r < count; r++) for (let k = 0; k < count; k++) if (qr.isDark(r, k)) g.fillRect(qx + k * cell, qy + r * cell, cell, cell);
  const room = qx - 40 - 90;
  words(g, scan, 88, top + 118, { size: 66, color: INK, max: room });
  words(g, how, 90, top + 186, { size: 42, color: INK, max: room });
  words(g, `${free} · changle.ca`, 90, top + 244, { size: 34, color: '#6d5a86', max: room });
  return c;
}

/**
 * 打开发出去的那张纸。link：把影子放上去、换回两条地址（发给朋友的、图上码里的），没放成就抛；
 * sent：真发了、真复制了、真存了，记一次。extra：图画好以后多说的一句（发的是以前最快的那次）。
 */
export function openChaseCard(m: ChaseCard, o: { link: () => Promise<{ friend: string; qr: string }>; sent: () => void; extra?: string; onClose: () => void }): Sheet {
  let url = '';
  let said = '';
  const wechat = /MicroMessenger/i.test(navigator.userAgent);
  const canShare = !!navigator.share;
  const was = { url: new URL(location.href), title: document.title };
  let open = true;
  const note = (text: string): void => {
    said = text;
    sheet.el.querySelector('.card-note')?.replaceChildren(text);
  };
  const send = async (): Promise<void> => {
    sfx.tick();
    const w = chaseWords({ name: m.name, t: m.t, lang: getLang(), ...(m.beat ? { beat: m.beat } : {}) });
    if (canShare) {
      try {
        await navigator.share({ title: w.title, text: w.title, url });
        o.sent();
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return;
      }
    }
    const ok = await copy(`${w.title} ${url}`);
    if (ok) o.sent();
    note(ok ? tr('复制好了，去聊天里粘贴发给朋友', 'Copied. Paste it into a chat') : url);
  };
  const sheet = openPicture({
    title: () => (m.beat ? tr(`回敬 ${m.beat}`, `Send it back to ${m.beat}`) : tr('让朋友来追', 'Challenge a friend')),
    alt: tr(`${m.name} ${chaseTime(m.t, 'zh')}，来追我`, `${m.name}, ${chaseTime(m.t, 'en')}. Catch me`),
    draw: async () => {
      const l = await o.link();
      url = l.friend;
      // 这张纸开着的时候，这一页的地址和标题就是这条链接：在微信里直接点右上角转发，发出去的也是它
      if (open) address(new URL(url), chaseWords({ name: m.name, t: m.t, lang: getLang(), ...(m.beat ? { beat: m.beat } : {}) }).title);
      return drawChase(m, l.qr);
    },
    sent: o.sent,
    width: '780px',
    // 微信里、没有系统分享的电脑上，这个键是复制
    lead: () => h('button', { class: wechat ? 'key' : 'key sun', id: 'chaseSend', click: () => void send() }, ...(canShare ? [icon('share'), tr('把链接发给朋友', 'Send the link')] : [icon('copy'), tr('复制链接', 'Copy the link')])),
    sorry: () => tr('影子没放上去，网好一点再试', 'Could not upload your shadow. Check the connection'),
    hint: () => said || [o.extra, wechat ? tr('长按图片，发给朋友', 'Press and hold the picture to send it') : tr('发链接、发图都行，30 天里都能追', 'Link or picture, both work for 30 days')].filter(Boolean).join(tr('。', '. ')),
    onClose: () => {
      open = false;
      address(was.url, was.title);
      o.onClose();
    },
  });
  return sheet;
}
/** 换地址栏里的地址和标题，不重开这一页。 */
function address(url: URL, title: string): void {
  try {
    history.replaceState(history.state, '', url.pathname + url.search);
    document.title = title;
  } catch {
    // 不让换就算了：复制、发图都还在
  }
}
