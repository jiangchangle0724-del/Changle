/**
 * 观众（11-26）在画面上的东西，主机页（大屏）和手机局的手机共用：起哄从右下角往上飘、
 * 投出来的那一样起作用时盖一层（刮风的风丝、变轻的小羽毛、变重压暗、慢动作发蓝）。
 * 样式自己带（第一次用时塞一个 <style>），两页的颜色变量一样；都放在 #frame 里，手机锁着竖屏时跟着画面转。少动画时不飘不动，只是出现、消失。
 */
import { cheerOf, FX, type CheerId, type FxId } from './crowd';
import { tr } from './i18n';
import { setRich } from './ui/pics';

const CSS = `
.cheers { position: absolute; right: max(16px, var(--sr, 0px)); bottom: calc(16px + var(--sb, 0px));
  width: min(420px, 60cqw); height: 56cqh; pointer-events: none; z-index: 26; }
.cheer { position: absolute; right: 0; bottom: 0; display: inline-flex; align-items: center; gap: 9px; box-sizing: border-box; max-width: 100%;
  padding: 4px 16px 6px 5px; border: 3px solid var(--line); border-radius: 999px; background: var(--paper); color: var(--line); box-shadow: 0 3px 0 var(--line);
  font: 800 var(--cheer-size, 15px)/1.25 var(--fd); white-space: nowrap; animation: cheer-up 2.6s cubic-bezier(.2, .7, .3, 1) forwards; }
.cheer .em { flex: none; margin: -0.55em 0 -0.4em -0.1em; font-size: 1.35em; line-height: 1; }
.cheer .em .pic { display: block; width: 1.9em; height: 1.9em; margin: 0; }
.cheer .who { overflow: hidden; text-overflow: ellipsis; }
.cheer.bet { background: var(--sun); }
.big-screen .cheers { --cheer-size: 21px; }
.big-screen .cheer { padding: 6px 22px 9px 8px; border-width: 3.5px; }
@keyframes cheer-up { 0% { opacity: 0; transform: translate(var(--cheer-x, 0px), 30px) scale(.5) rotate(5deg); } 11% { opacity: 1; transform: translate(var(--cheer-x, 0px), -6px) scale(1.08) rotate(-2deg); } 17% { transform: translate(var(--cheer-x, 0px), -8px) scale(1); }
  80% { opacity: 1; } 100% { opacity: 0; transform: translate(var(--cheer-x, 0px), calc(-56cqh + 50px)); } }
.crowd-fx { position: absolute; inset: 0; overflow: hidden; pointer-events: none; z-index: 3; opacity: 0; transition: opacity .4s; }
.crowd-fx.on { opacity: 1; }
/* 羽毛往上飘、风横着刮：几张小图各走各的 */
.crowd-fx .bit { position: absolute; left: var(--x); top: var(--y); font-size: var(--s); animation: var(--go) var(--t) linear var(--d) infinite; }
.crowd-fx .bit .pic { display: block; margin: 0; }
.crowd-fx.float .bit { --go: bit-up; opacity: .9; }
.crowd-fx.wind .bit { --go: bit-right; opacity: .55; }
.crowd-fx.wind.left .bit { --go: bit-left; }
.crowd-fx.wind.left .bit .pic { transform: scaleX(-1); }
@keyframes bit-up { 0% { transform: translate(0, 0) rotate(-20deg); } 30% { transform: translate(38px, -42cqh) rotate(16deg); } 65% { transform: translate(-26px, -90cqh) rotate(-24deg); } 100% { transform: translate(14px, -138cqh) rotate(12deg); } }
@keyframes bit-right { from { transform: translateX(-40cqw); } to { transform: translateX(120cqw); } }
@keyframes bit-left { from { transform: translateX(40cqw); } to { transform: translateX(-120cqw); } }
.crowd-fx.heavy { background: linear-gradient(to bottom, rgba(24,14,38,.62), transparent 30%, transparent 58%, rgba(24,14,38,.76)); }
.crowd-fx.slow { background: rgba(110, 160, 255, .14); box-shadow: inset 0 0 220px rgba(40, 80, 200, .5); }
@media (prefers-reduced-motion: reduce) {
  .cheer { animation: cheer-still 2.6s linear forwards; }
  @keyframes cheer-still { 0%, 85% { opacity: 1; } 100% { opacity: 0; } }
  .crowd-fx .bit { animation: none; top: calc(var(--y) - 70cqh); }
}
`;

let styled = false;
function style(): void {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = CSS;
  document.head?.append(s);
}

/** 画面那一块：手机锁着竖屏时整块是转过来的，飘的东西要在它里面才跟着转。 */
const onScreen = (): HTMLElement => document.getElementById('frame') ?? document.body;

/** 起哄的那一层（没有就在画面里做一个）。 */
function layer(): HTMLElement {
  style();
  let el = document.getElementById('cheers');
  if (!el) {
    el = document.createElement('div');
    el.id = 'cheers';
    el.className = 'cheers';
    el.setAttribute('aria-hidden', 'true');
    onScreen().append(el);
  }
  return el;
}

/** 飘一句：表情、谁。bet 是押中、没押中那一句（黄底）。同时最多飘 12 个，多了先去掉最早的。 */
export function floatLine(emoji: string, text: string, bet = false): void {
  const box = layer();
  while (box.children.length >= 12) box.firstElementChild?.remove();
  const el = document.createElement('div');
  el.className = bet ? 'cheer bet' : 'cheer';
  // 左右错开一点，几个人一起起哄不叠在一条线上
  el.style.setProperty('--cheer-x', `${-Math.round(Math.random() * 60)}px`);
  const em = document.createElement('span');
  em.className = 'em';
  setRich(em, emoji);
  const who = document.createElement('span');
  who.className = 'who';
  who.textContent = text;
  el.append(em, who);
  box.append(el);
  setTimeout(() => el.remove(), 2700);
}

/** 观众起了个哄：「😂 小王：哈哈哈」。 */
export function floatCheer(who: string, cheer: CheerId): void {
  const c = cheerOf(cheer);
  floatLine(c.emoji, `${who}：${tr(c.zh, c.en)}`);
}

/** 盖在画面上的那一层（没有就做一个），投出来的那一样起作用时换上它的样子，过了就拿掉。 */
export function setFxLayer(fx: FxId | null, dir = 1): void {
  let el = document.getElementById('crowdFx');
  if (!fx || fx === 'strong') {
    if (el) el.className = 'crowd-fx';
    return;
  }
  style();
  if (!el) {
    el = document.createElement('div');
    el.id = 'crowdFx';
    el.setAttribute('aria-hidden', 'true');
    onScreen().append(el);
  }
  const left = fx === 'wind' && dir < 0;
  el.className = `crowd-fx on ${fx}${left ? ' left' : ''}`;
  el.replaceChildren(...bits(fx, left));
}

/** 变轻飘几片羽毛，刮风过几道风：高低、大小、快慢都错开，看不出是一个个重复的。 */
function bits(fx: FxId, left: boolean): HTMLElement[] {
  const n = fx === 'float' ? 11 : fx === 'wind' ? 9 : 0;
  return Array.from({ length: n }, (_, k) => {
    const b = document.createElement('i');
    b.className = 'bit';
    const r = (m: number): number => ((k * 37 + m * 53) % 29) / 29;
    const slow = fx === 'float' ? 3.4 + r(1) * 2.4 : 0.9 + r(1) * 0.7;
    b.setAttribute(
      'style',
      fx === 'float'
        ? `--x:${((k + 0.5) / n) * 100 + (r(2) - 0.5) * 6}%;--y:104%;--s:${(20 + r(3) * 22).toFixed(0)}px;--t:${slow.toFixed(2)}s;--d:${(-r(4) * slow).toFixed(2)}s`
        : `--x:${left ? 60 : 0}%;--y:${8 + ((k * 5) % n) * (80 / n)}%;--s:${(34 + r(3) * 40).toFixed(0)}px;--t:${slow.toFixed(2)}s;--d:${(-r(4) * slow).toFixed(2)}s`,
    );
    setRich(b, FX[fx].emoji);
    return b;
  });
}

/** 起哄从多高开始往上飘（大屏右下角有观众条时飘在它上面）。 */
export function cheersAbove(px: number): void {
  const el = document.getElementById('cheers');
  if (el) el.style.bottom = `calc(${Math.round(px)}px + var(--sb, 0px))`;
}

/** 这一局第一个掉的、押中的观众：「👀 阿一 先掉！押中：小王、小李」。 */
export function betText(fell: string, hits: readonly string[]): string {
  return hits.length ? tr(`${fell} 先掉！押中的：${hits.join('、')}`, `${fell} fell first! Called it: ${hits.join(', ')}`) : tr(`${fell} 先掉，观众没押中`, `${fell} fell first. Nobody called it`);
}

/** 投票的两样：「🪶 变轻」。 */
export function fxName(fx: FxId): string {
  return `${FX[fx].emoji} ${tr(FX[fx].zh, FX[fx].en)}`;
}
