/**
 * 造界面的小工具（3.0）：h() 造元素，画布上的头像，震一下。界面都是普通 DOM，不用框架；
 * 每块界面自己有 render()，数变了重画那一块。
 */
import './ui.css';
import './overlay.css';
import { drawLook, type Pose } from '../pad/look-preview';
import type { Look } from '../look';

export type Kid = Node | string | null | undefined | false;

export interface Props {
  class?: string;
  id?: string;
  text?: string;
  /** aria-label；图标键一定要有。 */
  label?: string;
  title?: string;
  role?: string;
  type?: 'button' | 'submit';
  hidden?: boolean;
  disabled?: boolean;
  href?: string;
  style?: string;
  data?: Record<string, string>;
  aria?: Record<string, string>;
  click?: (e: MouseEvent) => void;
}

/** 造一个元素。按钮默认 type="button"（不然在表单里一按就交了）。 */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: (Kid | Kid[])[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props.class) el.className = props.class;
  if (props.id) el.id = props.id;
  if (props.text !== undefined) el.textContent = props.text;
  if (props.label !== undefined) el.setAttribute('aria-label', props.label);
  if (props.title !== undefined) el.title = props.title;
  if (props.role) el.setAttribute('role', props.role);
  if (props.style) el.setAttribute('style', props.style);
  if (props.hidden) el.hidden = true;
  if (el instanceof HTMLButtonElement) {
    el.type = props.type ?? 'button';
    if (props.disabled) el.disabled = true;
  }
  if (el instanceof HTMLAnchorElement && props.href) el.href = props.href;
  for (const [k, v] of Object.entries(props.data ?? {})) el.dataset[k] = v;
  for (const [k, v] of Object.entries(props.aria ?? {})) el.setAttribute(`aria-${k}`, v);
  if (props.click) el.addEventListener('click', props.click as EventListener);
  for (const k of kids.flat()) if (k) el.append(k);
  return el;
}

/** 一个人的头像：戴着帽子、伸着手的糯米团。px 是 CSS 像素，按屏幕的细度画。 */
export function avatar(look: Look, color: string, px: number, cls = 'ava', pose: Pose = 'stand'): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const k = Math.min(3, Math.max(2, globalThis.devicePixelRatio || 1));
  c.width = c.height = Math.round(px * k);
  c.className = cls;
  c.style.width = c.style.height = `${px}px`;
  c.setAttribute('aria-hidden', 'true');
  drawLook(c, look, color, pose);
  return c;
}

/**
 * 震一下。安卓用 navigator.vibrate；iPhone 的 Safari 没有它，但 iOS 18 起系统的开关（<input type=checkbox switch>）拨一下会轻轻「嗒」一声，
 * 藏一个开关、拨它就行。长短它不管，一下就是一下；老的 iPhone 没有这种开关，就不震。
 */
export function buzz(pattern: number | number[]): void {
  try {
    if (navigator.vibrate) navigator.vibrate(pattern);
    else if (typeof HTMLInputElement !== 'undefined' && 'switch' in HTMLInputElement.prototype) knock();
  } catch {
    // 不支持就不震
  }
}
let knob: HTMLLabelElement | null = null;
function knock(): void {
  if (!knob) {
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    knob = document.createElement('label');
    knob.setAttribute('aria-hidden', 'true');
    knob.style.display = 'none';
    knob.append(input);
    document.head.append(knob);
  }
  knob.click();
}

export const reducedMotion = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 记在这台设备上的小开关（左手模式这些）。没有存储就每次都是默认。 */
export function remember(key: string, value?: string): string | null {
  try {
    if (value !== undefined) localStorage.setItem(key, value);
    return localStorage.getItem(key);
  } catch {
    return value ?? null;
  }
}
