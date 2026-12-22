/**
 * 邀请图（12-22）：群里发一张图比发一串网址好认，微信里长按就能扫。一张竖图：招牌、谁在喊你、一个大码，
 * 已经在房间里的人扒在码的上沿往外看，底下四个大字的房间码。全在自己手机上画，不上传。
 */
import qrcode from 'qrcode-generator';
import { tr } from '../i18n';
import { GLOVES, type Look } from '../look';
import { drawLook, HAND_AT } from '../pad/look-preview';
import { PLATES, type PlateId } from '../render/plates';
import { glove } from './glyphs';
import { box, CARD, drawBack, drawLogo, INK, openPicture, PAPER, picture, SUN, svgPicture, words } from './share-card';
import type { Sheet } from './sheet';

export interface InviteCard {
  /** 扫了去哪：这个房间。 */
  url: string;
  code: string;
  /** 谁在喊（房主的名字，没起名字就不写）。 */
  host?: string;
  world: string;
  /** 已经在房间里的人，最多画六个。 */
  people: { color: string; look: Look }[];
}

/** 码在图上的格子数和每格多大（测试也用）：白边至少留四格。 */
export const QR = { x: 260, y: 520, size: 560 } as const;

export async function drawInvite(m: InviteCard): Promise<HTMLCanvasElement> {
  const c = document.createElement('canvas');
  c.width = CARD.w;
  c.height = CARD.h;
  const g = c.getContext('2d');
  if (!g) throw new Error('no 2d context');
  const line = m.host ? tr(`${m.host} 喊你一起爬`, `Climb with ${m.host}`) : tr('来一起爬，就差你了', 'Come climb with us');
  const how = tr('长按识别，或者用相机扫', 'Scan it with your camera');
  const free = tr('不用下载，打开就玩', 'Nothing to install');
  const label = tr('房间码', 'Room code');
  await document.fonts?.load("800 60px 'HO'", `${line}${how}${free}${label}${m.code}抓紧了 Hang On`).catch(() => undefined);
  const [plate, gl, gr] = await Promise.all([picture(PLATES[m.world as PlateId] ?? PLATES.table ?? ''), svgPicture(glove('l', true), 160), svgPicture(glove('r', true), 160)]);
  drawBack(g, plate, false);
  drawLogo(g, gl, gr);
  words(g, line, CARD.w / 2, 270, { size: 62, color: PAPER, max: 940, align: 'center', edge: 14 });

  // ---- 房间里的人：身子在卡片后面，两只手扒着上沿
  const card = { x: 150, y: 456, w: 780, h: 770 };
  const n = Math.min(6, m.people.length);
  const step = Math.min(236, (card.w - 60) / Math.max(1, n));
  const px = Math.min(300, step * 1.42);
  const unit = (px * 0.2) / 24;
  const at = (i: number): number => CARD.w / 2 + (i - (n - 1) / 2) * step;
  // 画布里身子的中心在 (0.5, 0.6)，手在它下面 HAND_AT.peek[1]
  const bodyY = card.y - HAND_AT.peek[1] * unit;
  m.people.slice(0, n).forEach((p, i) => {
    const a = document.createElement('canvas');
    a.width = a.height = 480;
    drawLook(a, p.look, p.color, 'peek');
    g.drawImage(a, at(i) - px / 2, bodyY - px * 0.6, px, px);
  });

  // ---- 卡片：码、房间码
  g.save();
  g.shadowColor = 'rgba(12,6,22,.5)';
  g.shadowBlur = 40;
  g.shadowOffsetY = 18;
  box(g, card.x, card.y, card.w, card.h, 48);
  g.fillStyle = PAPER;
  g.fill();
  g.restore();
  box(g, card.x, card.y, card.w, card.h, 48);
  g.lineWidth = 11;
  g.strokeStyle = INK;
  g.stroke();
  for (let i = 0; i < n; i++)
    for (const [k, side] of [-1, 1].entries()) {
      const hx = at(i) + side * HAND_AT.peek[0] * unit;
      for (const [r, fill] of [[12.5, INK], [10, GLOVES[k] as string]] as const) {
        g.beginPath();
        g.arc(hx, card.y + 2, r * unit, 0, 7);
        g.fillStyle = fill;
        g.fill();
      }
      g.beginPath();
      g.arc(hx - 3 * unit, card.y + 2 - 3 * unit, 3 * unit, 0, 7);
      g.fillStyle = 'rgba(255,255,255,.5)';
      g.fill();
    }
  const qr = qrcode(0, 'M');
  qr.addData(m.url);
  qr.make();
  const count = qr.getModuleCount();
  const cell = Math.floor(QR.size / (count + 8));
  const w = cell * count;
  // 整数的位置：差半个像素格子之间会漏出白线，扫不出来
  const x0 = Math.round(CARD.w / 2 - w / 2);
  const y0 = Math.round(QR.y + (QR.size - w) / 2);
  box(g, x0 - cell * 4, y0 - cell * 4, w + cell * 8, w + cell * 8, 26);
  g.fillStyle = '#fff';
  g.fill();
  g.fillStyle = '#1a1226';
  for (let r = 0; r < count; r++) for (let k = 0; k < count; k++) if (qr.isDark(r, k)) g.fillRect(x0 + k * cell, y0 + r * cell, cell, cell);
  // 四个大字的房间码：扫不了的人手打
  const tile = 88;
  const tiles = [...m.code];
  const tw = tiles.length * (tile + 12) - 12;
  g.font = "800 40px 'HO', system-ui, sans-serif";
  const lw = words(g, label, -999, -999, { size: 40, color: PAPER, max: 260 });
  const left = CARD.w / 2 - (lw + 26 + tw) / 2;
  words(g, label, left, 1162, { size: 40, color: '#6d5a86', max: 260 });
  tiles.forEach((ch, i) => {
    const tx = left + lw + 26 + i * (tile + 12);
    box(g, tx, 1100, tile, 92, 24);
    g.fillStyle = SUN;
    g.fill();
    g.lineWidth = 7;
    g.strokeStyle = INK;
    g.stroke();
    words(g, ch, tx + tile / 2, 1166, { size: 60, color: INK, max: tile, align: 'center' });
  });
  words(g, how, CARD.w / 2, 1318, { size: 54, color: PAPER, max: 960, align: 'center', edge: 13 });
  words(g, free, CARD.w / 2, 1386, { size: 40, color: SUN, max: 960, align: 'center', edge: 11 });
  return c;
}

export function openInviteCard(m: InviteCard, sent: () => void, onClose: () => void): Sheet {
  return openPicture({
    title: () => tr('邀请图', 'Invitation'),
    alt: tr(`邀请图：房间码 ${m.code}`, `Invitation: room code ${m.code}`),
    draw: () => drawInvite(m),
    sent,
    hint: () => tr('发到群里，朋友长按就能进来', 'Friends scan it and they are in'),
    onClose,
  });
}
