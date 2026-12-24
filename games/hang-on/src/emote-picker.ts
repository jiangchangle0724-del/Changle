/**
 * 表情（11-25）：右上角的笑脸打开一排，点一句就发、就收起来；点别处也收起来。手柄页和手机局的房主手机共用。
 * 3.0：放屁（💨）也收进来，顶上少一个键。同一部手机两句至少隔 EMOTE_GAP_MS（放屁 FART_GAP_MS），
 * 太快的那一下键抖一抖不发（主机那边还会再挡一次）。每个键带 data-zh / data-en，换语言时 applyStatic 一起换。
 */
import { EMOTES, EMOTE_GAP_MS, FART_GAP_MS, type EmoteId } from './emotes';
import { tr } from './i18n';
import { FACES, pic, picOf, tint } from './ui/pics';

export interface EmotePicker {
  readonly isOpen: boolean;
  open(): void;
  close(): void;
  toggle(): void;
}

export function emotePicker(trigger: HTMLButtonElement, opts: { host: HTMLElement; say: (e: EmoteId) => void; toot: () => void; color?: () => string; now?: () => number }): EmotePicker {
  const now = opts.now ?? ((): number => performance.now());
  // 那一排第一次打开时才做出来：没人点的页面（电视局的大屏）一个键也不多
  let box: HTMLDivElement | null = null;
  // 键上的脸是自己那个颜色；换了座位颜色，下次打开重做
  let dyed = '';
  const last = { say: -Infinity, toot: -Infinity };
  const key = (face: SVGSVGElement | null, zh: string, en: string, kind: 'say' | 'toot', gap: number, act: () => void): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = kind === 'toot' ? 'emote toot' : 'emote';
    b.setAttribute('role', 'menuitem');
    const t = document.createElement('span');
    t.dataset.zh = zh;
    t.dataset.en = en;
    t.textContent = tr(zh, en);
    if (face) b.append(face);
    b.append(t);
    b.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (now() - last[kind] < gap) {
        b.classList.remove('nope');
        void b.offsetWidth;
        b.classList.add('nope');
        return;
      }
      last[kind] = now();
      act();
      picker.close();
    });
    return b;
  };
  const build = (): HTMLDivElement => {
    const el = document.createElement('div');
    el.className = 'emotes';
    el.hidden = true;
    el.setAttribute('role', 'menu');
    for (const e of EMOTES) {
      const b = key(picOf(tint(FACES[e.id], dyed)), e.zh, e.en, 'say', EMOTE_GAP_MS, () => opts.say(e.id));
      b.dataset.emote = e.id;
      el.append(b);
    }
    el.append(key(pic('💨'), '噗～', 'Toot', 'toot', FART_GAP_MS, opts.toot));
    opts.host.append(el);
    return el;
  };
  trigger.setAttribute('aria-haspopup', 'menu');
  trigger.setAttribute('aria-expanded', 'false');
  const outside = (ev: Event): void => {
    const t = ev.target as Node | null;
    if (t && (box?.contains(t) || trigger.contains(t))) return;
    picker.close();
  };
  const picker: EmotePicker = {
    get isOpen() {
      return !!box && !box.hidden;
    },
    open() {
      const color = opts.color?.() ?? '';
      if (box && !box.hidden) return;
      if (!box || color !== dyed) {
        box?.remove();
        dyed = color;
        box = build();
      }
      box.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      // 手指看 touchstart（理由在 pad/controls.ts），鼠标看 pointerdown
      for (const type of ['pointerdown', 'touchstart']) document.addEventListener(type, outside, { capture: true, passive: true });
    },
    close() {
      if (!box || box.hidden) return;
      box.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      for (const type of ['pointerdown', 'touchstart']) document.removeEventListener(type, outside, { capture: true });
    },
    toggle() {
      if (picker.isOpen) picker.close();
      else picker.open();
    },
  };
  trigger.addEventListener('click', (ev) => {
    ev.stopPropagation();
    picker.toggle();
  });
  return picker;
}
