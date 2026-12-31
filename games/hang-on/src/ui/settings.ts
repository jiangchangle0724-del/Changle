/**
 * 这台设备自己的开关（3.0）：声音、左手模式、语言、全屏。暂停那张纸和大厅的设置里都是这几行。
 * 声音归 sfx（音乐接在它上面一起静音）；左手模式记在 `hang-on:lefty`，样子在 touch.css 的 .lefty。
 */
import { sfx } from '../audio/sfx';
import { getLang, setLang, tr } from '../i18n';
import { h, remember } from './dom';
import { icon, type IconName } from './icons';

const LEFTY = 'hang-on:lefty';
export const lefty = (): boolean => remember(LEFTY) === '1';
export function setLefty(on: boolean): void {
  remember(LEFTY, on ? '1' : '0');
  document.body.classList.toggle('lefty', on);
}
document.body?.classList.toggle('lefty', lefty());

/** 一行开关：图标、一句话（下面小字说明）、右边的拨片。 */
export function toggleRow(ic: IconName, label: string, on: boolean, flip: (on: boolean) => void, hint = ''): HTMLButtonElement {
  const b = h('button', { class: 'row-tog', aria: { pressed: String(on) } }, icon(ic), h('span', {}, label, hint ? h('small', { text: hint }) : null), h('span', { class: 'sw' }));
  b.addEventListener('click', () => {
    const next = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', String(next));
    sfx.tick();
    flip(next);
  });
  return b;
}
/** 一行点了就做一件事的：右边写现在是什么。 */
export function actionRow(ic: IconName, label: string, value: string, act: () => void, hint = ''): HTMLButtonElement {
  return h(
    'button',
    {
      class: 'row-tog',
      click: () => {
        sfx.tick();
        act();
      },
    },
    icon(ic),
    h('span', {}, label, hint ? h('small', { text: hint }) : null),
    h('span', { class: 'val', text: value }),
  );
}

type FsDoc = Document & { webkitFullscreenEnabled?: boolean; webkitFullscreenElement?: Element | null };
const fsDoc = document as FsDoc;
/** 这台设备上网页能不能自己全屏（iPhone 的 Safari 不能）；从桌面图标打开的本来就是全屏。 */
export const canFullscreen = (): boolean => !!(document.fullscreenEnabled || fsDoc.webkitFullscreenEnabled);
export const isFullscreen = (): boolean =>
  !!(document.fullscreenElement || fsDoc.webkitFullscreenElement) ||
  matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;
export async function enterFullscreen(): Promise<void> {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    const so = screen.orientation as ScreenOrientation & { lock?(o: string): Promise<void> };
    await so.lock?.('landscape');
  } catch {
    // 不给就算了：画面自己会转（src/ui/rotate.ts）
  }
}

/** 声音在别的设备上放（电视局的手柄：声音都在大屏上）：开着没有、说明一句、开关它。 */
export interface FarSound {
  on: boolean;
  hint: string;
  set(on: boolean): void;
}

export const soundRow = (far: FarSound): HTMLButtonElement => toggleRow('tv', tr('大屏的声音', 'Sound on the big screen'), far.on, (on) => far.set(on), far.hint);

/** 这几行。touch：这台设备有摇杆（没有就不出左手模式）；changed：有东西变了，外面跟着重画。sound：声音不归这台放（null 是管不着，不出这一行）。 */
export function settingRows(opts: { touch: boolean; changed?: () => void; sound?: FarSound | null }): HTMLElement[] {
  const far = opts.sound;
  const rows =
    far === null
      ? []
      : [
          far
            ? soundRow(far)
            : toggleRow('sound', tr('声音和音乐', 'Sound and music'), !sfx.muted, (on) => {
                sfx.muted = !on;
                opts.changed?.();
              }),
        ];
  if (opts.touch)
    rows.push(
      toggleRow('swap', tr('左手模式', 'Left-handed'), lefty(), setLefty, tr('摇杆放右边，手套放左边', 'Stick on the right, gloves on the left')),
    );
  const lang = (actionRow('globe', getLang() === 'zh' ? '语言 Language' : 'Language 语言', getLang() === 'zh' ? '中文' : 'English', () => setLang(getLang() === 'zh' ? 'en' : 'zh')));
  lang.classList.add('lang-row');
  rows.push(lang);
  if (canFullscreen() && !isFullscreen() && matchMedia('(pointer: coarse)').matches)
    rows.push(actionRow('expand', tr('全屏', 'Full screen'), tr('打开', 'Open'), () => void enterFullscreen().then(() => opts.changed?.())));
  return rows;
}
