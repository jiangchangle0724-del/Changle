/**
 * 晒一下（3.0）：结算页一按，出一张竖图（3:4，小红书、朋友圈正好）：到顶那一刻的画面、几颗星、用时、每个人，角上一个扫了就能玩的码。
 * 全在自己手机上画，不上传；名字是大家自己起的，发不发、发给谁都由人按。
 * 微信里网页不能直接发图：图是一张真的 <img>，长按就能存、能转发。
 */
import './share-card.css';
import qrcode from 'qrcode-generator';
import { sfx } from '../audio/sfx';
import { pickLang, tr } from '../i18n';
import { DEFAULT_LOOK, type Look } from '../look';
import type { Menu } from '../net/protocol';
import { standings, type PartyView } from '../party';
import { awardName, awardNote } from '../party-text';
import { drawLook } from '../pad/look-preview';
import { PLATES, type PlateId } from '../render/plates';
import { resultsTitle } from '../results';
import { track, type Where } from '../track';
import { h } from './dom';
import { glove, star } from './glyphs';
import { whatText } from './home';
import { icon } from './icons';
import { crown, steamer } from './party-art';
import { plain } from './pics';
import { time, type ResultsModel } from './results';
import { openSheet, type Sheet } from './sheet';
import { shotUrl } from './shots';

export interface CardModel {
  /** 到顶那一刻的画面（宽 : 高 = 1.6）；电视局的手柄没有，用关卡小图。 */
  photo: HTMLCanvasElement | null;
  id: string;
  world: string;
  /** 「3. 筷子桥」、「一起闯关 · 简单」、「到顶了！」、「1:23.4」。 */
  level: string;
  what: string;
  title: string;
  time: string;
  /** 几颗星（没有星的玩法是空的）。 */
  stars: boolean[];
  /** won：到顶的、赢了的，举着手。 */
  people: { name: string; color: string; look: Look; note?: string; won?: boolean }[];
}

export const CARD = { w: 1080, h: 1440 } as const;
export const INK = '#2a1f3a';
export const PAPER = '#fff6e6';
export const SUN = '#ffd23f';
const FONT = "'HO', 'PingFang SC', 'Hiragino Sans GB', 'Noto Sans SC', 'Microsoft YaHei', system-ui, sans-serif";
/** 码里的地址：谁扫都是直接开一局，不带房间码（房间过一会儿就没了）。 */
const PLAY = 'https://changle.ca/hang-on/?from=qr';

export const picture = (src: string): Promise<HTMLImageElement | null> =>
  new Promise((done) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
  });
export const svgPicture = (svg: SVGSVGElement, px: number, py = px): Promise<HTMLImageElement | null> => {
  const c = svg.cloneNode(true) as SVGSVGElement;
  c.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  c.setAttribute('width', String(px));
  c.setAttribute('height', String(py));
  return picture(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(c))}`);
};

export function box(g: CanvasRenderingContext2D, x: number, y: number, w: number, hh: number, r: number): void {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + hh, r);
  g.arcTo(x + w, y + hh, x, y + hh, r);
  g.arcTo(x, y + hh, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
/** 铺满一块（多出来的裁掉）。 */
function cover(g: CanvasRenderingContext2D, img: CanvasImageSource, iw: number, ih: number, x: number, y: number, w: number, hh: number): void {
  const k = Math.max(w / iw, hh / ih);
  const sw = w / k;
  const sh = hh / k;
  g.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, hh);
}
/** 写一行字：太长就缩小，缩到六成还放不下就省略。返回写了多宽。 */
export function words(g: CanvasRenderingContext2D, s: string, x: number, y: number, o: { size: number; color: string; max: number; align?: CanvasTextAlign; edge?: number }): number {
  let size = o.size;
  let text = s;
  const fit = (): number => {
    g.font = `800 ${size}px ${FONT}`;
    return g.measureText(text).width;
  };
  while (fit() > o.max && size > o.size * 0.6) size -= 2;
  while (fit() > o.max && text.length > 2) text = `${text.slice(0, text.endsWith('…') ? -2 : -1)}…`;
  g.textAlign = o.align ?? 'left';
  g.textBaseline = 'alphabetic';
  if (o.edge) {
    g.lineJoin = 'round';
    g.lineWidth = o.edge;
    g.strokeStyle = INK;
    g.strokeText(text, x, y);
  }
  g.fillStyle = o.color;
  g.fillText(text, x, y);
  return g.measureText(text).width;
}

/** 底：这个世界的远景，压暗；paper：上面撒纸屑。 */
export function drawBack(g: CanvasRenderingContext2D, plate: HTMLImageElement | null, paper: boolean): void {
  g.fillStyle = '#2c2148';
  g.fillRect(0, 0, CARD.w, CARD.h);
  if (plate) cover(g, plate, plate.naturalWidth, plate.naturalHeight, 0, 0, CARD.w, CARD.h);
  const dim = g.createLinearGradient(0, 0, 0, CARD.h);
  dim.addColorStop(0, 'rgba(34,20,52,.35)');
  dim.addColorStop(0.55, 'rgba(34,20,52,.6)');
  dim.addColorStop(1, 'rgba(28,16,44,.9)');
  g.fillStyle = dim;
  g.fillRect(0, 0, CARD.w, CARD.h);
  const bits = ['#ff7d6e', '#ffd23f', '#8fdc92', '#6cc4f6', '#c5a6ff', '#fff6e6'];
  for (let k = 0; k < (paper ? 90 : 0); k++) {
    const v = (n: number): number => Math.abs((Math.sin(k * 12.9898 + n * 78.233) * 43758.5453) % 1);
    const [cx, cy] = [v(1) * CARD.w, v(2) * 1180];
    // 招牌和名字那几行不撒，字才看得清
    if (cy < 190 ? Math.abs(cx - CARD.w / 2) < 350 : cy > 860 && Math.abs(cx - CARD.w / 2) < 470) continue;
    g.save();
    g.translate(cx, cy);
    g.rotate(v(3) * 6.3);
    g.fillStyle = bits[k % bits.length] as string;
    g.globalAlpha = 0.9;
    g.fillRect(-9, -5, 18 + v(4) * 8, 9 + v(5) * 5);
    g.restore();
  }
}

/** 招牌：歪着的几个大字，两只手套扒在上面。 */
export function drawLogo(g: CanvasRenderingContext2D, gl: HTMLImageElement | null, gr: HTMLImageElement | null): void {
  const zh = tr('zh', 'en') === 'zh';
  const name = zh ? [...'抓紧了'] : [...'Hang On'];
  const size = zh ? 132 : 122;
  g.font = `800 ${size}px ${FONT}`;
  const widths = name.map((ch) => g.measureText(ch).width + (zh ? 6 : 1));
  const total = widths.reduce((a, b) => a + b, 0);
  const spots: { ch: string; x: number; a: number; y: number }[] = [];
  let x = (CARD.w - total) / 2;
  name.forEach((ch, i) => {
    const w = widths[i] as number;
    spots.push({ ch, x: x + w / 2, a: (i % 2 ? 1 : -1) * 0.045, y: 156 + (i % 2 ? 5 : -3) });
    x += w;
  });
  for (const pass of ['edge', 'fill'] as const) {
    for (const s of spots) {
      g.save();
      g.translate(s.x, s.y);
      g.rotate(s.a);
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      g.lineJoin = 'round';
      if (pass === 'edge') {
        g.lineWidth = 34;
        g.strokeStyle = INK;
        g.strokeText(s.ch, 0, 6);
      } else {
        g.fillStyle = SUN;
        g.fillText(s.ch, 0, 0);
      }
      g.restore();
    }
  }
  const x0 = (CARD.w - total) / 2;
  if (gl) g.drawImage(gl, x0 - 34, 12, 84, 84);
  if (gr) g.drawImage(gr, x0 + total - 42, 8, 84, 84);
}

/** 底下一条：扫一下就能玩。 */
function drawFoot(g: CanvasRenderingContext2D, what: string): void {
  box(g, 46, 1204, 988, 200, 38);
  g.fillStyle = PAPER;
  g.fill();
  g.lineWidth = 9;
  g.strokeStyle = INK;
  g.stroke();
  words(g, tr('扫一下就能玩，不用下载', 'Scan to play. No download'), 86, 1296, { size: 54, color: INK, max: 700 });
  words(g, `changle.ca/hang-on · ${what}`, 88, 1354, { size: 33, color: '#6d5a86', max: 700 });
  const qr = qrcode(0, 'M');
  qr.addData(PLAY);
  qr.make();
  const count = qr.getModuleCount();
  const cell = Math.floor(172 / count);
  const qw = cell * count;
  const qx = 1034 - 20 - qw;
  const qy = Math.round(1204 + (200 - qw) / 2);
  g.fillStyle = '#fff';
  g.fillRect(qx - 6, qy - 6, qw + 12, qw + 12);
  g.fillStyle = '#1a1226';
  for (let r = 0; r < count; r++) for (let k = 0; k < count; k++) if (qr.isDark(r, k)) g.fillRect(qx + k * cell, qy + r * cell, cell, cell);
}

/** 画那张图。 */
export async function drawCard(m: CardModel): Promise<HTMLCanvasElement> {
  const c = document.createElement('canvas');
  c.width = CARD.w;
  c.height = CARD.h;
  const g = c.getContext('2d');
  if (!g) throw new Error('no 2d context');
  const all = [m.level, m.what, m.title, ...m.people.flatMap((p) => [p.name, p.note ?? '']), '抓紧了 Hang On 扫一下就能玩，不用下载'].join('');
  await document.fonts?.load(`800 60px 'HO'`, all).catch(() => undefined);
  const [plate, shot, gl, gr, on, off] = await Promise.all([
    picture(PLATES[m.world as PlateId] ?? PLATES.table ?? ''),
    m.photo ? null : picture(shotUrl(m.id, m.world) ?? ''),
    svgPicture(glove('l', true), 160),
    svgPicture(glove('r', true), 160),
    svgPicture(star(true), 240),
    svgPicture(star(false), 240),
  ]);

  drawBack(g, plate, true);
  drawLogo(g, gl, gr);

  // ---- 一张相纸：画面、关名、用时，角上一条「到顶了！」
  g.save();
  g.translate(CARD.w / 2, 526);
  g.rotate(-0.024);
  g.translate(-CARD.w / 2, -526);
  g.shadowColor = 'rgba(12,6,22,.55)';
  g.shadowBlur = 46;
  g.shadowOffsetY = 20;
  box(g, 68, 208, 944, 640, 36);
  g.fillStyle = PAPER;
  g.fill();
  g.shadowColor = 'transparent';
  g.lineWidth = 9;
  g.strokeStyle = INK;
  g.stroke();
  g.save();
  box(g, 96, 236, 888, 522, 24);
  g.clip();
  const img = m.photo ?? shot;
  if (img) cover(g, img, m.photo ? m.photo.width : (shot as HTMLImageElement).naturalWidth, m.photo ? m.photo.height : (shot as HTMLImageElement).naturalHeight, 96, 236, 888, 522);
  g.restore();
  box(g, 96, 236, 888, 522, 24);
  g.lineWidth = 7;
  g.stroke();
  const tw = words(g, m.time, 972, 825, { size: 58, color: INK, max: 300, align: 'right' });
  words(g, m.level, 108, 823, { size: 50, color: INK, max: 888 - tw - 60 });
  g.restore();
  g.save();
  g.translate(70, 240);
  g.rotate(-0.09);
  g.font = `800 64px ${FONT}`;
  const pill = Math.min(620, g.measureText(m.title).width + 74);
  box(g, 0, -52, pill, 104, 40);
  g.fillStyle = INK;
  g.fill();
  box(g, 7, -45, pill - 14, 82, 32);
  g.fillStyle = SUN;
  g.fill();
  words(g, m.title, pill / 2, 19, { size: 62, color: INK, max: pill - 52, align: 'center' });
  g.restore();

  // ---- 星
  let y = 872;
  if (m.stars.length) {
    const s = 122;
    const gap = 134;
    const sx = CARD.w / 2 - (gap * (m.stars.length - 1)) / 2 - s / 2;
    m.stars.forEach((ok, i) => {
      const im = ok ? on : off;
      const mid = m.stars.length === 3 && i === 1;
      if (im) g.drawImage(im, sx + i * gap - (mid ? 12 : 0), y - (mid ? 22 : 0), s + (mid ? 24 : 0), s + (mid ? 24 : 0));
    });
    y += 118;
  } else y += 50;

  // ---- 每个人
  const n = m.people.length;
  // 没有星的玩法地方宽，人画大一点
  const face = (n <= 4 ? 134 : 124) + (m.stars.length ? 0 : 40);
  const step = Math.min(250, 960 / Math.max(1, n));
  m.people.forEach((p, i) => {
    const px = CARD.w / 2 + (i - (n - 1) / 2) * step;
    const a = document.createElement('canvas');
    a.width = a.height = 320;
    drawLook(a, p.look, p.color, p.won ? 'cheer' : 'stand');
    g.drawImage(a, px - face / 2, y, face, face);
    words(g, p.name, px, y + face * 0.9 + 34, { size: 34, color: PAPER, max: step - 16, align: 'center', edge: 9 });
    if (p.note) words(g, p.note, px, y + face * 0.9 + 71, { size: 26, color: SUN, max: step - 12, align: 'center', edge: 8 });
  });

  drawFoot(g, m.what);
  return c;
}

/** 结算页上的数 → 图上写什么。 */
export function cardOf(m: ResultsModel, o: { photo: HTMLCanvasElement | null; menu: Menu; world?: string }): CardModel {
  const { r } = m;
  const mode = r.mode ?? 'climb';
  const climb = mode === 'climb' || mode === 'team';
  const name = (i: number): string => m.people[i]?.name ?? `P${i + 1}`;
  const l = o.menu.level;
  const falls = (n: number): string => (n ? tr(`摔了 ${n} 次`, `${n} ${n === 1 ? 'fall' : 'falls'}`) : tr('一次没摔', 'no falls'));
  const note = (i: number): string => {
    if (climb) {
      const most = Math.max(...r.grabs);
      if (m.people.length > 1 && most > 0 && r.grabs[i] === most && r.grabs.filter((g) => g === most).length === 1) return tr(`抓王 ${most} 下`, `${most} grabs, best grip`);
      return falls(r.deaths[i] ?? 0);
    }
    if (r.order) return tr(`第 ${r.order.findIndex(([k]) => k === i) + 1} 名`, `#${r.order.findIndex(([k]) => k === i) + 1}`);
    const score = (r.rounds ?? r.caught ?? [])[i] ?? 0;
    return mode === 'gold' ? tr(`赢 ${score} 局`, `${score} rounds`) : tr(`接到 ${score} 个`, `${score} caught`);
  };
  // 比谁先这些按名次站，合作的自己站中间
  const order = m.people.map((_, i) => i);
  if (r.order) order.sort((a, b) => (r.order ?? []).findIndex(([k]) => k === a) - (r.order ?? []).findIndex(([k]) => k === b));
  return {
    photo: o.photo,
    id: l.id ?? '',
    world: o.world ?? /^(table|van|kitchen|snow|house|space)/.exec(l.id ?? '')?.[1] ?? (l.id === 'fest-xmas' ? 'xmas' : 'table'),
    level: plain(pickLang(l.title ?? l.name)),
    what: whatText(o.menu),
    title: resultsTitle(r, name),
    time: r.time < 60 ? tr(`${time(r.time)} 秒`, `${time(r.time)} s`) : time(r.time),
    stars: (r.goals ?? []).map((g) => g.ok),
    people: order.map((i) => ({ name: name(i), color: m.people[i]?.color ?? '#fff', look: m.people[i]?.look ?? DEFAULT_LOOK, note: note(i), won: climb || !!r.winners?.includes(i) })),
  };
}

// ---------------------------------------------------------------- 派对夜（12-23）：一张领奖台

export interface NightCard {
  world: string;
  /** 「六六 是今晚的冠军！」。 */
  title: string;
  /** 按名次排；note 是名头，冠军没有。 */
  people: { name: string; color: string; look: Look; place: number; total: number; award?: string; note?: string }[];
}

export function nightOf(v: PartyView, world: string): NightCard {
  const list = standings(v);
  const champs = list.filter((s) => s.place === 1).map((s) => s.row.name);
  const names = champs.join(tr('、', ' & '));
  return {
    world,
    title: champs.length > 1 ? tr(`${names} 并列冠军！`, `${names} share the crown!`) : tr(`${names} 是今晚的冠军！`, `${names} wins the night!`),
    people: list.map((s) => ({ name: s.row.name, color: s.row.color, look: s.row.look, place: s.place, total: s.total, ...(s.row.award ? { award: pickLang(awardName(s.row.award)), note: pickLang(awardNote(s.row.award)) } : {}) })),
  };
}

export async function drawNight(m: NightCard): Promise<HTMLCanvasElement> {
  const c = document.createElement('canvas');
  c.width = CARD.w;
  c.height = CARD.h;
  const g = c.getContext('2d');
  if (!g) throw new Error('no 2d context');
  const all = [m.title, ...m.people.flatMap((p) => [p.name, p.award ?? '', p.note ?? '']), '抓紧了 Hang On 派对夜五局打完分扫一下就能玩，不用下载0123456789'].join('');
  await document.fonts?.load(`800 60px 'HO'`, all).catch(() => undefined);
  const [plate, gl, gr, box1, top] = await Promise.all([
    picture(PLATES[m.world as PlateId] ?? PLATES.table ?? ''),
    svgPicture(glove('l', true), 160),
    svgPicture(glove('r', true), 160),
    svgPicture(steamer(), 480, 171),
    svgPicture(crown(), 480, 375),
  ]);
  drawBack(g, plate, true);
  // 冠军背后的光
  const [cx, floor] = [CARD.w / 2, 978];
  const two = m.people.length === 2;
  g.save();
  g.translate(two ? cx - 190 : cx, 580);
  for (let i = 0; i < 16; i++) {
    g.rotate(Math.PI / 8);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(-90, -900);
    g.lineTo(90, -900);
    g.closePath();
    g.fillStyle = i % 2 ? 'rgba(255,224,138,.07)' : 'rgba(255,224,138,.13)';
    g.fill();
  }
  g.restore();
  drawLogo(g, gl, gr);
  words(g, tr('派对夜 · 五局打完', 'Party Night · five rounds'), cx, 236, { size: 40, color: '#e9dcf7', max: 900, align: 'center', edge: 10 });
  words(g, m.title, cx, 322, { size: 78, color: SUN, max: 980, align: 'center', edge: 22 });

  const face = (p: NightCard['people'][number], x: number, y: number, px: number, up: boolean): void => {
    const a = document.createElement('canvas');
    a.width = a.height = Math.round(px * 1.5);
    drawLook(a, p.place === 1 || p.look.hat === 'crown' ? { ...p.look, hat: 'none' } : p.look, p.color, up ? 'cheer' : 'stand');
    g.drawImage(a, x - px / 2, y, px, px);
    if (p.place === 1 && top) g.drawImage(top, x - px * 0.215, y + px * 0.19, px * 0.43, px * 0.336);
  };
  // ---- 前三名站在摞起来的蒸笼上：中间冠军，左边第二，右边第三
  const [first, second, third, ...rest] = m.people;
  const tops: [NightCard['people'][number] | undefined, number, number, number, number][] = [
    [second, two ? cx + 230 : cx - 330, 3 - Math.min(3, second?.place ?? 3) + 1, 250, 290],
    [third, cx + 330, 3 - Math.min(3, third?.place ?? 3) + 1, 250, 290],
    [first, two ? cx - 190 : cx, 3, 330, 400],
  ];
  for (const [p, x, n, w, px] of tops) {
    if (!p) continue;
    const hh = w * 0.356;
    let y = floor;
    for (let k = 0; k < n; k++) {
      y -= hh * (k ? 0.9 : 1);
      if (box1) g.drawImage(box1, x - w / 2, y, w, hh);
    }
    face(p, x, y - px * 0.82, px, true);
    // 名次牌
    g.beginPath();
    g.arc(x, floor - hh * 0.42, 30, 0, Math.PI * 2);
    g.fillStyle = p.place === 1 ? SUN : PAPER;
    g.fill();
    g.lineWidth = 7;
    g.strokeStyle = INK;
    g.stroke();
    words(g, String(p.place), x, floor - hh * 0.42 + 14, { size: 40, color: INK, max: 60, align: 'center' });
    words(g, p.name, x, floor + 46, { size: 42, color: PAPER, max: w + 30, align: 'center', edge: 11 });
    words(g, p.award ? `${p.total} ${tr('分', 'pts')} · ${p.award}` : `${p.total} ${tr('分', 'pts')}`, x, floor + 86, { size: 28, color: SUN, max: w + 60, align: 'center', edge: 9 });
  }
  // ---- 别的人在底下一排
  rest.forEach((p, i) => {
    const x = cx + (i - (rest.length - 1) / 2) * 320;
    face(p, x - 96, 1052, 132, false);
    words(g, p.name, x - 28, 1124, { size: 32, color: PAPER, max: 190, edge: 9 });
    words(g, `${p.total} ${tr('分', 'pts')}${p.award ? ` · ${p.award}` : ''}`, x - 28, 1160, { size: 24, color: SUN, max: 190, edge: 8 });
  });
  drawFoot(g, tr('派对夜', 'Party Night'));
  return c;
}

/** 派对夜打完了：领奖台的图。 */
export function openNight(m: NightCard, where: Where, onClose: () => void): Sheet {
  return openPicture({
    title: () => tr('晒一下', 'Show it off'),
    alt: tr('今晚的领奖台', "Tonight's podium"),
    draw: () => drawNight(m),
    sent: () => track('share', where, 'hangon'),
    onClose,
  });
}

/** 打开那张纸：左边是图，右边发出去、存下来。 */
export function openCard(m: CardModel, where: Where, onClose: () => void): Sheet {
  return openPicture({
    title: () => tr('晒一下', 'Show it off'),
    alt: tr('这一局的图', 'Picture of this round'),
    draw: () => drawCard(m),
    sent: () => track('share', where, 'hangon'),
    onClose,
  });
}

/**
 * 一张画好的图：看、发出去、存下来（晒一下、邀请图、来追我共用）。sent：真发了、真存了，记一次。
 * lead：图画好了才亮出来、排在最上面的键（来追我的「把链接发给朋友」），有它「发出去」就让到第二个；
 * sorry：没画成说什么（来追我是要先联网的，给一个「再试一次」）；width：键上的字长，纸要宽一点。
 */
export function openPicture(o: { title: () => string; alt: string; draw: () => Promise<HTMLCanvasElement>; sent: () => void; hint?: () => string; lead?: () => HTMLElement; sorry?: () => string; width?: string; onClose: () => void }): Sheet {
  let file: File | null = null;
  let url = '';
  const wechat = /MicroMessenger/i.test(navigator.userAgent);
  const lead = h('div', { class: 'card-lead', hidden: true });
  const retry = h('button', { class: 'key sun', id: 'cardRetry', hidden: true, click: () => (sfx.tick(), draw()) });
  const img = h('img', { class: 'card-img' });
  img.alt = o.alt;
  const note = h('p', { class: 'card-note', role: 'status', text: tr('正在画…', 'Drawing…') });
  const send = h('button', { class: o.lead ? 'key' : 'key sun', id: 'cardSend', hidden: true, click: () => void share() });
  const save = h('a', { class: 'key', id: 'cardSave', hidden: true });
  save.addEventListener('click', () => {
    sfx.tick();
    o.sent();
  });
  const share = async (): Promise<void> => {
    sfx.tick();
    if (!file) return;
    try {
      await navigator.share({ files: [file], title: tr('抓紧了', 'Hang On') });
      o.sent();
    } catch {
      // 自己取消的、系统不让发的：图还在这儿，能存、能长按
    }
  };
  const label = (): void => {
    if (o.lead) lead.replaceChildren(o.lead());
    retry.replaceChildren(icon('redo'), tr('再试一次', 'Try again'));
    send.replaceChildren(icon(o.lead ? 'camera' : 'share'), o.lead ? tr('发图', 'Send the picture') : tr('发出去', 'Share'));
    save.replaceChildren(icon('download'), tr('存下来', 'Save'));
    if (file) note.textContent = o.hint?.() ?? tr('长按图片也能存、能转发', 'Or press and hold the picture');
  };
  const draw = (): void => {
    retry.hidden = true;
    note.textContent = tr('正在画…', 'Drawing…');
    void o
      .draw()
      .then(async (c) => {
        const blob = await new Promise<Blob | null>((done) => c.toBlob(done, 'image/jpeg', 0.92));
        if (!blob) throw new Error('no blob');
        file = new File([blob], 'hang-on.jpg', { type: 'image/jpeg' });
        // 微信里长按存图只认写在地址里的图，所以给 data: 的，不给 blob: 的
        img.src = c.toDataURL('image/jpeg', 0.9);
        // 等图真解出来再亮出键：大图在手机上要解一会儿，框里不先空着
        await img.decode().catch(() => undefined);
        url = URL.createObjectURL(blob);
        save.href = url;
        save.download = 'hang-on.jpg';
        lead.hidden = !o.lead;
        send.hidden = wechat || !navigator.canShare?.({ files: [file] });
        save.hidden = wechat;
        label();
      })
      .catch(() => {
        note.textContent = o.sorry?.() ?? tr('这张图没画出来，截个图也行', 'That did not work. A screenshot will do');
        retry.hidden = !o.sorry;
      });
  };
  draw();
  return openSheet({
    title: o.title,
    class: 'share-card',
    width: o.width ?? '640px',
    onClose: () => {
      if (url) URL.revokeObjectURL(url);
      o.onClose();
    },
    body: () => {
      label();
      return h('div', { class: 'card-body' }, h('div', { class: 'card-pic' }, img), h('div', { class: 'card-side' }, retry, lead, send, save, note));
    },
  });
}
