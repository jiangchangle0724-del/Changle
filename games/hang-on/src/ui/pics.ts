/**
 * 字里的小图（12-22）：成就、横幅、观众起哄、关名里原来的 emoji，换成自己画的，每部手机上长得一样，和画面一个味道
 * （docs/DESIGN.md：不用 emoji 当图标）。文字里照旧写 emoji：分享出去的纯文字、测试、屏幕朗读都还认得；
 * 上屏时用 `setRich()` 把认得的换成画，画布上的字（分享图）用 `plain()` 去掉。
 * 64 的格子，粗墨线，糯米团、蓝手橙手和画面里一样。
 */
import type { EmoteId } from '../emotes';
import { gloveBody } from './glyphs';

const INK = '#2a1f3a';
export const ln = (w = 3.6): string => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const L = { hi: '#a9dbff', c: '#4fb0f5', lo: '#2b83cf' };
const R = { hi: '#ffdca0', c: '#ffa53c', lo: '#d9761a' };

/** 一个糯米团：圆身子、底下一弯暗、左上一点亮。 */
export function ball(x: number, y: number, r: number, c = '#f58fae', lo = '#d5608a', hi = '#ffd0de', w = 3.6): string {
  return (
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>` +
    `<path d="M${x - r} ${y}a${r} ${r} 0 0 0 ${2 * r} 0a${r} ${r * 0.68} 0 0 1 ${-2 * r} 0z" fill="${lo}" opacity=".75"/>` +
    `<ellipse cx="${x - r * 0.46}" cy="${y - r * 0.58}" rx="${r * 0.24}" ry="${r * 0.13}" transform="rotate(-38 ${x - r * 0.46} ${y - r * 0.58})" fill="${hi}"/>` +
    `<circle cx="${x}" cy="${y}" r="${r}" fill="none" ${ln(w)}/>`
  );
}
/** 一只眼睛：px、py 是眼珠往哪边看。 */
export const eye = (x: number, y: number, k = 1, px = 0, py = 0): string =>
  `<ellipse cx="${x}" cy="${y}" rx="${5.4 * k}" ry="${6.6 * k}" fill="#fff" ${ln(2.4)}/><circle cx="${x + px}" cy="${y + py}" r="${2.9 * k}" fill="${INK}"/><circle cx="${x + px - k}" cy="${y + py - 1.2 * k}" r="${k}" fill="#fff"/>`;
/** 一只手套（手指朝上），蓝左橙右。 */
function mitt(x: number, y: number, side: 'l' | 'r', turn = 0, k = 1): string {
  const g = side === 'l' ? L : R;
  const s = side === 'l' ? 1 : -1;
  return (
    `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k})">` +
    `<path d="M${-9 * s} -3a9 9 0 0 1 ${18 * s} 0" fill="none"/>` +
    `<path d="M-9-2a9 9 0 0 1 18 0v4a9 9 0 0 1-18 0z" fill="${g.c}"/><path d="M-9 1.500v.5a9 9 0 0 0 18 0v-.5c-4 4.500-14 4.500-18 0z" fill="${g.lo}"/>` +
    `<path d="M-9-2a9 9 0 0 1 18 0v4a9 9 0 0 1-18 0z" fill="none" ${ln(3.2)}/><path d="M-3-10.600v6.400M3-10.600v6.400" ${ln(2.4)}/>` +
    `</g>`
  );
}
/** 键上那种手套（看得清手指），放到 (x, y) 正中。 */
const hand = (x: number, y: number, side: 'l' | 'r', fist: boolean, turn = 0, k = 0.7): string => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k}) translate(-32 -34)">${gloveBody(side, fist)}</g>`;
/** 面条胳膊：先一道粗墨线，再一道淡的。 */
const arm = (d: string, w = 6): string => `<path d="${d}" fill="none" ${ln(w + 6)}/><path d="${d}" fill="none" stroke="#fbe6c2" stroke-width="${w}" stroke-linecap="round"/>`;
const STAR = 'M0-11l3.400 6.900 7.600 1.100-5.500 5.400 1.300 7.600L0 6.400l-6.800 3.600 1.300-7.600L-11-3l7.600-1.100z';
const star = (x: number, y: number, k = 1, c = '#ffd23f'): string =>
  `<g transform="translate(${x} ${y}) scale(${k})"><path d="${STAR}" fill="${c}" ${ln(3.6 / k)}/><path d="M-2.200-2.500l2-4.200" fill="none" stroke="#fff3b8" stroke-width="2.200" stroke-linecap="round"/></g>`;
/** 小红包。 */
const packet = (x: number, y: number, turn = 0, k = 1): string =>
  `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k})"><rect x="-10" y="-14" width="20" height="28" rx="3.500" fill="#e23b3b" ${ln(3.4 / k)}/><path d="M-8.500-10 0-3.500 8.500-10" fill="none" stroke="#9c1f27" stroke-width="2.600" stroke-linejoin="round"/><circle cx="0" cy="-1.500" r="4.600" fill="#ffd23f" ${ln(2.2)}/></g>`;
const cloud = (c: string, lo: string): string =>
  `<path d="M17 38a11 11 0 0 1 1-22 15 15 0 0 1 28-2 12.500 12.500 0 0 1 2 24z" fill="${c}"/><path d="M8 29a11 11 0 0 0 9 9h31a12.500 12.500 0 0 0 9.500-8c-5 5-11.500 3-16.500 0-5 4-13 4-17 0-5 3-11 3-16-1z" fill="${lo}"/><path d="M17 38a11 11 0 0 1 1-22 15 15 0 0 1 28-2 12.500 12.500 0 0 1 2 24z" fill="none" ${ln()}/>`;
const FLAME = 'M34 4c1 9 16 16 16 34 0 13-8 22-18 22S14 51 14 39c0-9 5-13 7-20 4 3 5 6 5 9 5-6 8-14 8-24z';
const INGOT = `<path d="M6 25c4 3 10 3 14-1 3-3 7-5 12-5s9 2 12 5c4 4 10 4 14 1-1 14-9 23-26 23S7 39 6 25z" fill="#ffd23f" ${ln(4)}/><path d="M9 32c4 9 11 14 23 14s19-5 23-14c-8 7-38 7-46 0z" fill="#e59a1c"/><ellipse cx="32" cy="25" rx="11" ry="6.500" fill="#ffe88a" ${ln(3.4)}/>`;
const lock = (open: boolean): string =>
  `<path d="${open ? 'M20 30V19a11 11 0 0 1 21-5' : 'M20 30V20a12 12 0 0 1 24 0v10'}" fill="none" ${ln(11)}/><path d="${open ? 'M20 30V19a11 11 0 0 1 21-5' : 'M20 30V20a12 12 0 0 1 24 0v10'}" fill="none" stroke="#d6dbe6" stroke-width="4.500" stroke-linecap="round"/>` +
  `<rect x="11" y="28" width="42" height="30" rx="7" fill="#ffd23f" ${ln(4)}/><path d="M13 47h38v4a5 5 0 0 1-5 5H18a5 5 0 0 1-5-5z" fill="#e8a01f"/><circle cx="32" cy="40" r="4.500" fill="${INK}"/><path d="M32 41v8" ${ln(4)}/>`;

/** 认得的每一个 emoji 怎么画（64 × 64 里的 SVG）。 */
export const PICS: Record<string, string> = {
  // ---- 观众起哄：都是糯米团自己的表情
  '👏': `${hand(21, 38, 'l', false, 22, 0.8)}${hand(43, 38, 'r', false, -22, 0.8)}<path d="M32 3v8M17 5l4 7M47 5l-4 7" ${ln(3.6)}/>`,
  '😂': `${ball(32, 33, 26)}<path d="M14 29c3-7 10-7 13 0M37 29c3-7 10-7 13 0" fill="none" ${ln(4)}/><path d="M18 37h28c0 10-6 16-14 16s-14-6-14-16z" fill="#7c1f3a" ${ln(3.4)}/><path d="M23 48c5-5 13-5 18 0-5 6-13 6-18 0z" fill="#ff7d92"/><path d="M10 34c-5 6-6 9-3 11s7-2 3-11zM54 34c5 6 6 9 3 11s-7-2-3-11z" fill="#6cc8ff" ${ln(2.6)}/>`,
  '😱': `${ball(32, 32, 25, '#f7a9c0', '#d5608a')}${eye(23, 25, 1.15, 0, 0.5)}${eye(41, 25, 1.15, 0, 0.5)}<ellipse cx="32" cy="45" rx="6" ry="8" fill="#7c1f3a" ${ln(3.2)}/>${mitt(10, 43, 'l', 14, 1.1)}${mitt(54, 43, 'r', -14, 1.1)}`,
  '🔥': `<path d="${FLAME}" fill="#ff6a3d"/><path d="M14 40c1 11 8 20 18 20s18-9 18-22c0-3-.500-5-1-7-1 12-8 19-18 19-9 0-15-5-17-10z" fill="#d93a22"/><path d="M33 29c2 6 9 9 9 17 0 7-4 11-10 11s-10-4-10-10c0-5 3-7 4-11 2 1 3 3 3 5 2-3 4-7 4-12z" fill="#ffd23f"/><path d="${FLAME}" fill="none" ${ln(4)}/>`,
  '🙈': `${ball(32, 32, 26)}${eye(42, 25, 1.15, -1.4, 1.4)}<path d="M25 49c4 3 8 3 12 0" fill="none" ${ln(3.4)}/>${mitt(20, 28, 'l', 10, 1.4)}${mitt(50, 44, 'r', -30, 1.35)}`,
  '🍉': `<g transform="rotate(-16 32 32)"><path d="M4 20h56a28 28 0 0 1-56 0z" fill="#3f9d4d" ${ln(4)}/><path d="M9.500 21h45a22.500 22.500 0 0 1-45 0z" fill="#e9f6c4"/><path d="M13 21h38a19 19 0 0 1-38 0z" fill="#ff5a5f"/><path d="M22 27l1.500 3M32 26v3.600M42 27l-1.500 3M27 34l1 2.600M37 34l-1 2.600" ${ln(3.4)}/><path d="M4 20h56" ${ln(4)}/></g>`,
  '👀': `<ellipse cx="18" cy="32" rx="12.500" ry="17" fill="#fff" ${ln(4)}/><ellipse cx="46" cy="32" rx="12.500" ry="17" fill="#fff" ${ln(4)}/><ellipse cx="22" cy="34" rx="6.500" ry="8.500" fill="${INK}"/><ellipse cx="50" cy="34" rx="6.500" ry="8.500" fill="${INK}"/><circle cx="20" cy="30.500" r="2.500" fill="#fff"/><circle cx="48" cy="30.500" r="2.500" fill="#fff"/>`,
  // ---- 观众投出来的
  '🪶': `<path d="M9 57c6-11 13-19 23-28" fill="none" ${ln(5)}/><path d="M17 47C8 33 22 9 57 5c0 8-2 13-5 18l-8 2 4 4c-2 4-5 6-9 9l-9 0 4 4c-5 3-10 4.500-17 5z" fill="#f2fbff" ${ln(4)}/><path d="M17 47c1-11 16-29 40-42 0 8-2 13-5 18l-8 2 4 4c-2 4-5 6-9 9l-9 0 4 4c-5 3-10 4.500-17 5z" fill="#9fd4f5"/><path d="M17 47C8 33 22 9 57 5c0 8-2 13-5 18l-8 2 4 4c-2 4-5 6-9 9l-9 0 4 4c-5 3-10 4.500-17 5z" fill="none" ${ln(4)}/><path d="M13 52C22 36 34 21 49 11" fill="none" ${ln(2.8)}/>`,
  '🐢': `<path d="M50 34c-1-8 10-9 10-1 0 6-6 8-11 7z" fill="#a5e07a" ${ln(3.4)}/><circle cx="56" cy="32" r="1.700" fill="${INK}"/><path d="M14 44v8h8v-6M38 46v6h8v-8M8 44l-5 3" fill="#a5e07a" ${ln(3.4)}/><path d="M7 44C7 25 16 14 29 14s22 11 22 30z" fill="#4fa95a" ${ln(4)}/><path d="M9 38c10 5 30 5 40 0l.600 4.500H8.500z" fill="#357c42"/><path d="M29 15v8l-9 5-9-3M29 23l9 5 9-3M20 28v12M38 28v12" fill="none" ${ln(2.6)}/>`,
  '💪': `${arm('M8 50c13 5 29 5 37-5 4-6 3-12 0-17', 13)}<path d="M14 40c5-9 17-10 22-1" fill="none" ${ln(3.4)}/>${hand(40, 18, 'r', true, -20, 0.68)}<path d="M57 9l3-3M60 20h3M24 9l-4-3" ${ln(3.2)}/>`,
  '🌬️': `<path d="M6 24h30c12 0 12-17 1-17-6 0-8 5-6 9M6 36h42c13 0 13 18 1 18-6 0-9-5-6-9M6 48h22" fill="none" ${ln(11)}/><path d="M6 24h30c12 0 12-17 1-17-6 0-8 5-6 9M6 36h42c13 0 13 18 1 18-6 0-9-5-6-9M6 48h22" fill="none" stroke="#a9e2ff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
  '🪨': `<path d="M9 45 6 32l9-15 15-8 17 5 11 15-3 17-13 9H20z" fill="#a99f93" ${ln(4)}/><path d="M8 40l2 5 11 9h21l12-8 2-13c-6 8-16 11-26 10S13 42 8 40z" fill="#7b7169"/><path d="M17 20l13-8 7 2" fill="none" stroke="#d6cdc2" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M40 20l-6 9 7 6M19 33l6 4" fill="none" ${ln(3)}/>`,
  // ---- 成就
  '😈': `<path d="M14 18C8 14 7 8 9 3c6 2 12 6 14 11zM50 18c6-4 7-10 5-15-6 2-12 6-14 11z" fill="#e23b3b" ${ln(3.6)}/>${ball(32, 35, 24.5)}${eye(23, 32, 1, 1.5, 1)}${eye(41, 32, 1, 1.5, 1)}<path d="M15 24l12 4M49 24l-12 4" ${ln(4.4)}/><path d="M21 45c7 6 15 5 22-3" fill="none" ${ln(3.8)}/><path d="M36 47l4-2 .500 5z" fill="#fff" ${ln(2)}/>`,
  '🦸': `<path d="M22 26C12 34 6 44 3 59c9-1 14-3 18-6 3 4 7 6 13 7 1-6 4-10 8-14z" fill="#e23b3b" ${ln(4)}/><path d="M17 36c-5 6-8 12-10 19 6-1 9-3 12-6z" fill="#a8232c"/>${arm('M46 24c2-4 4-6 6-9', 5)}${hand(53, 11, 'r', true, 20, 0.44)}${ball(35, 34, 20)}${eye(31, 31, 0.95, 1.6, -0.6)}${eye(45, 30, 0.95, 1.2, -0.6)}<path d="M31 43c5 4 11 3 15-2" fill="none" ${ln(3.4)}/>`,
  '🤝': `${arm('M2 55c6-2 10-5 14-9', 9)}${arm('M62 55c-6-2-10-5-14-9', 9)}${hand(41, 34, 'r', true, -46, 0.68)}${hand(23, 34, 'l', true, 46, 0.68)}<path d="M32 5v9M17 8l4 7M47 8l-4 7" ${ln(3.6)}/>`,
  '🧧': `<path d="M16 9h32a4 4 0 0 1 4 4v38a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V13a4 4 0 0 1 4-4z" fill="#e23b3b" ${ln(4)}/><path d="M14 14.500 32 27l18-12.500V13a2 2 0 0 0-2-2H16a2 2 0 0 0-2 2z" fill="#b8262d"/><path d="M13 15l19 13 19-13" fill="none" ${ln(3)}/><circle cx="32" cy="30" r="8" fill="#ffd23f" ${ln(3)}/><path d="M32 26.500v7M28.500 30h7" stroke="#b5660f" stroke-width="2.600" stroke-linecap="round"/><path d="M17.500 47V24" stroke="#ff7d6e" stroke-width="3" stroke-linecap="round"/>`,
  '🧊': `<path d="M32 5 55 17v29L32 59 9 46V17z" fill="#8edcff" ${ln(4)}/><path d="M11 18.500 32 30l21-11.500L32 7.500z" fill="#d8f5ff"/><path d="M32 30v27l21-12V18.500z" fill="#56b4ec"/><path d="M11 18 32 30l21-12M32 30v27" fill="none" ${ln(3)}/><path d="M16 27v13M21 41l6 3.500" stroke="#fff" stroke-width="3.400" stroke-linecap="round"/>`,
  '💨': `<g transform="translate(6 12) scale(.93)">${cloud('#cfe57a', '#9cbb45')}<path d="M22 27c3-4 9-3 9 1s-5 4-6 1M38 24c3-3 8-1 7 3" fill="none" ${ln(2.8)}/></g><path d="M4 53h15M27 55h11M2 12h8" ${ln(3.6)}/>`,
  '💬': `<path d="M13 9h38a8 8 0 0 1 8 8v20a8 8 0 0 1-8 8H31L18 57l1-12h-6a8 8 0 0 1-8-8V17a8 8 0 0 1 8-8z" fill="#ffd23f" ${ln(4)}/><path d="M7 33v4a6 6 0 0 0 6 6h38a6 6 0 0 0 6-6v-4c-2 4-5 5-9 5H16c-4 0-7-1-9-5z" fill="#e8a01f"/><circle cx="20" cy="26" r="4" fill="${INK}"/><circle cx="32" cy="26" r="4" fill="${INK}"/><circle cx="44" cy="26" r="4" fill="${INK}"/>`,
  '💫': `${ball(32, 38, 22)}<path d="M18.500 34a5 5 0 1 1 5 5 3 3 0 1 1 0-6M36.500 34a5 5 0 1 1 5 5 3 3 0 1 1 0-6" fill="none" ${ln(2.8)}/><path d="M23 50c3-4 5 2 9-1s5 2 9-1" fill="none" ${ln(3.2)}/>${star(11, 14, 0.78)}${star(33, 8.5, 0.66)}${star(53, 15, 0.78)}`,
  '🍲': `<path d="M22 18c-4-5 4-7 0-13M34 18c-4-5 4-7 0-13M46 18c-4-5 4-7 0-13" fill="none" ${ln(3.4)}/><ellipse cx="32" cy="28" rx="27" ry="8" fill="#ffb03a" ${ln(4)}/><path d="M5 28c0 17 9 29 27 29s27-12 27-29c-4 11-50 11-54 0z" fill="#e23b3b" ${ln(4)}/><path d="M8 40c5 11 12 15 24 15s19-4 24-15c-10 7-38 7-48 0z" fill="#a8232c"/><path d="M21 27l5 1M33 25l5 1M42 29l4-1" stroke="#4fa95a" stroke-width="3.400" stroke-linecap="round"/><path d="M12 38c1 4 3 7 5 9" fill="none" stroke="#ff8d7f" stroke-width="3.200" stroke-linecap="round"/>`,
  '⛰️': `<path d="M3 57 25 17l9 14 7-10 20 36z" fill="#8b6bd0" ${ln(4)}/><path d="M25 17l9 14 7-10 20 36H36z" fill="#6447a8"/><path d="M25 17l-9.500 17 6-2 4 5 4-5 4.500 2zM41 21l-6 9 3 3 3-3 6 3z" fill="#fff"/><path d="M3 57 25 17l9 14 7-10 20 36z" fill="none" ${ln(4)}/><path d="M25 18V3" ${ln(4)}/><path d="M26 3l14 4.500L26 12z" fill="#e23b3b" ${ln(3)}/>`,
  '🛡️': `<path d="M32 5c7 5 15 7 23 7 1 24-6 39-23 47C15 51 8 36 9 12c8 0 16-2 23-7z" fill="#8fdc92" ${ln(4)}/><path d="M32 7.500c6.500 4.500 14 6.500 21 6.500 .500 22-6 35-21 42.500z" fill="#4fa95a"/><path d="M32 5c7 5 15 7 23 7 1 24-6 39-23 47C15 51 8 36 9 12c8 0 16-2 23-7z" fill="none" ${ln(4)}/><path d="M20 31l9 9 16-18" fill="none" ${ln(11)}/><path d="M20 31l9 9 16-18" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
  '🎁': `${packet(16, 33, -20, 1.15)}${packet(48, 33, 20, 1.15)}${packet(32, 30, 0, 1.5)}`,
  '⭐': `${star(14, 40, 1.05)}${star(50, 40, 1.05)}${star(32, 25, 1.75)}`,
  '🧗': `<path d="M62 3H45l-5 11 6 9-7 12 6 10-6 16h23z" fill="#a9744a" ${ln(4)}/><path d="M60 5v54H50l3-13-4-10 5-12-4-9 4-10z" fill="#80502f"/>${arm('M26 34c4-5 9-9 14-12', 5)}${arm('M14 44c-4 3-5 7-4 11', 5)}${mitt(42, 20, 'r', 58, 0.95)}${mitt(10, 56, 'l', 176, 0.85)}${ball(22, 41, 15.5)}${eye(19, 38, 0.8, 1.4, -1.4)}${eye(29, 37, 0.8, 1.2, -1.4)}<path d="M20 48c3 2 6 2 9-1" fill="none" ${ln(2.8)}/>`,
  '👥': `${ball(16, 26, 13, '#8fdc92', '#4fa95a', '#d9f7d6')}${eye(12, 24, 0.72, 0.8, 0)}${eye(20, 24, 0.72, 0.8, 0)}${ball(48, 26, 13, '#c3a9f5', '#8b6bd0', '#ece0ff')}${eye(44, 24, 0.72, -0.8, 0)}${eye(52, 24, 0.72, -0.8, 0)}${ball(32, 40, 18)}${eye(26, 37, 0.95)}${eye(38, 37, 0.95)}<path d="M26 48c4 4 8 4 12 0" fill="none" ${ln(3.2)}/>`,
  '🌧️': `<g transform="translate(0 -5)">${cloud('#e4ecf7', '#b3c1d8')}</g>${packet(15, 48, -14, 0.72)}${packet(32, 51, 6, 0.72)}${packet(49, 47, 16, 0.72)}`,
  '🪙': `<g transform="translate(0 -1)">${INGOT}</g>`,
  '👑': `<g transform="translate(0 12)">${INGOT}</g><path d="M17 23 13 5l10 7 9-10 9 10 10-7-4 18c-8 3-22 3-30 0z" fill="#ff6f61" ${ln(3.8)}/><circle cx="32" cy="15" r="3" fill="#ffd23f"/>`,
  '🏁': `<path d="M12 60V6" ${ln(5)}/><path d="M13 8c14-7 24 7 42 0v28c-18 7-28-7-42 0z" fill="#fff" ${ln(4)}/><path d="M13 8c5-2.500 9-2.500 14-1v9c-5-1.500-9-1.500-14 1zM41 10.500c5 .500 9 0 14-2.500v9c-5 2.500-9 3-14 2.500zM27 16c5 1 9 3 14 3.500v9c-5-.500-9-2.500-14-3.500zM13 26c5-2.500 9-2.500 14-1v9.500c-5-1.500-9-1-14 1.500zM41 28.500c5 .500 9 0 14-2.500v10c-5 2-9 2.500-14 2z" fill="${INK}"/>`,
  '🪑': `<path d="M4 9h56" ${ln(12)}/><path d="M4 9h56" stroke="#c08a52" stroke-width="5.500" stroke-linecap="round"/>${arm('M31 34c0-8 2-14 5-21', 5)}${arm('M20 44c-6 2-9 6-10 12', 5)}${mitt(37, 11, 'r', 4, 1)}${mitt(10, 57, 'l', 184, 0.85)}${ball(31, 43, 17)}${eye(26, 40, 0.88, 0.5, -1.6)}${eye(37, 40, 0.88, 0.5, -1.6)}<path d="M25 51c4-3 9-3 13 0" fill="none" ${ln(3)}/>`,
  // ---- 横幅
  '🛸': `<path d="M14 16h36" ${ln(5)}/><path d="M4 12h20M40 12h20" ${ln(9)}/><path d="M4 12h20M40 12h20" stroke="#a9e2ff" stroke-width="3.600" stroke-linecap="round"/><path d="M20 17h24a5 5 0 0 1 5 5v2a5 5 0 0 1-5 5H20a5 5 0 0 1-5-5v-2a5 5 0 0 1 5-5z" fill="#fff6e6" ${ln(3.8)}/><circle cx="32" cy="23" r="3" fill="#e23b3b"/><path d="M25 30v5h14v-5" fill="none" ${ln(3.2)}/><path d="M17 36h30l-3 23H20z" fill="#e8b56e" ${ln(4)}/><path d="M18.500 50 20 57h24l1.200-8z" fill="#c78b42"/><path d="M26 46c3 4 9 4 12 0" fill="none" ${ln(3.2)}/>`,
  '🥟': `<path d="M6 38h52v10a8 8 0 0 1-8 8H14a8 8 0 0 1-8-8z" fill="#d79a55" ${ln(4)}/><path d="M8 47h48v1a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6z" fill="#a96e33"/><path d="M4 38c4-15 16-18 21-7 3-12 14-13 17-1 6-9 15-5 18 8z" fill="#fff8ea" ${ln(4)}/><path d="M15 25v6M22 34l2-5M34 23v7M43 33l1-5M52 28l-1 6" ${ln(2.6)}/><path d="M6 43h52" ${ln(3)}/><path d="M24 14c-3-4 3-6 0-10M36 13c-3-4 3-6 0-10" fill="none" ${ln(3)}/>`,
  '🗝️': `<path d="M31 31 53 53M44 44l7-7M51 51l6-6" ${ln(11)}/><path d="M31 31 53 53M44 44l7-7M51 51l6-6" fill="none" stroke="#ffd23f" stroke-width="5" stroke-linecap="round"/><circle cx="21" cy="21" r="15" fill="#ffd23f" ${ln(4)}/><path d="M7 24a15 15 0 0 0 28 0c-6 8-22 8-28 0z" fill="#e8a01f"/><circle cx="21" cy="21" r="6" fill="#fff6e6" ${ln(3.4)}/>`,
  '🔒': lock(false),
  '🔓': lock(true),
  '🌊': `<path d="M3 57c0-26 11-45 32-46 13 0 21 9 21 18-4-6-12-7-16-2-6 8 2 20 21 19v11z" fill="#4fb0f5" ${ln(4)}/><path d="M5 55c2-19 9-33 24-36-10 9-9 26 8 36z" fill="#8ed3ff"/><path d="M40 27c4-5 12-4 16 2 0-9-8-18-21-18-5 .200-9 1.300-13 3.300 6-1 10 1 9 5 6-2 11 1 9 7.700z" fill="#fff"/><path d="M40 27c4-5 12-4 16 2 0-9-8-18-21-18" fill="none" ${ln(4)}/>`,
  '🪷': `<path d="M3 49c10-6 48-6 58 0-8 9-50 9-58 0z" fill="#6cc24a" ${ln(3.8)}/><path d="M7 27c9 0 17 6 25 22-14 2-24-6-25-22zM57 27c-9 0-17 6-25 22 14 2 24-6 25-22z" fill="#f58fb8" ${ln(3.6)}/><path d="M17 15c10 5 15 17 15 34-13-5-19-19-15-34zM47 15c-10 5-15 17-15 34 13-5 19-19 15-34z" fill="#ffb7d2" ${ln(3.6)}/><path d="M32 7c8 10 9 28 0 42-9-14-8-32 0-42z" fill="#ffe0ec" ${ln(3.6)}/>`,
  '🌀': `<path d="M58 32A26 26 0 1 1 32 6c12 0 20 9 20 19s-8 18-18 18-15-7-15-14 5-12 11-12 9 4 9 8-3 6-5 6" fill="none" ${ln(12)}/><path d="M58 32A26 26 0 1 1 32 6c12 0 20 9 20 19s-8 18-18 18-15-7-15-14 5-12 11-12 9 4 9 8-3 6-5 6" fill="none" stroke="#c3a9f5" stroke-width="5.500" stroke-linecap="round"/>`,
  '🏆': `<path d="M18 14H7c0 11 4 17 13 18M46 14h11c0 11-4 17-13 18" fill="none" ${ln(5)}/><path d="M16 6h32v18c0 11-6 18-16 18s-16-7-16-18z" fill="#ffd23f" ${ln(4)}/><path d="M34 8h12v16c0 10-5 15-12 16z" fill="#e8a01f"/><path d="M32 42v8" ${ln(9)}/><path d="M18 50h28v8H18z" fill="#c78b42" ${ln(4)}/><path d="M22.500 12v11" stroke="#fff3b8" stroke-width="4" stroke-linecap="round"/>`,
  '🎉': `<path d="M6 58 20 23l21 21z" fill="#c3a9f5" ${ln(4)}/><path d="M12 43.500 26 52M17 31l16 17" stroke="#8b6bd0" stroke-width="4"/><path d="M6 58 20 23l21 21z" fill="none" ${ln(4)}/><path d="M31 25c-3-7 4-10 2-19M40 33c5-8 12-3 19-10" fill="none" stroke="#e23b3b" stroke-width="4.400" stroke-linecap="round"/><circle cx="46" cy="12" r="4" fill="#ffd23f" ${ln(2.6)}/><circle cx="56" cy="39" r="3.600" fill="#4fb0f5" ${ln(2.6)}/><path d="M20 8l5 5M52 24l4-7" ${ln(3.4)}/>`,
  // ---- 关名前面的
  '📅': `<path d="M12 13h40a6 6 0 0 1 6 6v33a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6V19a6 6 0 0 1 6-6z" fill="#fff6e6" ${ln(4)}/><path d="M6 26v-7a6 6 0 0 1 6-6h40a6 6 0 0 1 6 6v7z" fill="#8b6bd0" ${ln(4)}/><path d="M20 6v11M44 6v11" ${ln(5)}/><g transform="translate(32 41.500)"><path d="${STAR}" fill="#ffd23f" ${ln(3)}/></g>`,
  '🛠': `<path d="M28 29 9 48a5.500 5.500 0 0 0 8 8l19-19z" fill="#c78b42" ${ln(4)}/><path d="M22 18 35 5c9 0 16 3 24 11l-9 9-5-4-10 10z" fill="#c9d2e0" ${ln(4)}/><path d="M29 24 47 13l10 4-7 7-5-4-10 10z" fill="#93a1b8"/>`,
  '🏮': `<path d="M32 3v8M32 50v5M27 55v6M32 55v6M37 55v6" ${ln(4)}/><ellipse cx="32" cy="31" rx="25" ry="19" fill="#e23b3b" ${ln(4)}/><path d="M9 38c5 8 13 10 23 10s18-2 23-10c-10 5-36 5-46 0z" fill="#a8232c"/><path d="M32 12c-14 8-14 30 0 38M32 12c14 8 14 30 0 38" fill="none" ${ln(2.8)}/><path d="M22 10h20v5H22zM22 47h20v5H22z" fill="#ffd23f" ${ln(3.2)}/><path d="M14 25c2-4 4-6 7-7" fill="none" stroke="#ff9c90" stroke-width="3.400" stroke-linecap="round"/>`,
  '🥮': `<path d="M6 27v15c0 8 11 15 26 15s26-7 26-15V27z" fill="#b8702c" ${ln(4)}/><path d="M14 40v10M24 43v12M40 43v12M50 40v10" ${ln(2.8)}/><path d="M32 8c6 0 7 3 12 4s8 2 10 6 4 6 4 10-3 6-6 9-7 3-10 5-6 3-10 3-6-1-10-3-7-2-10-5-6-5-6-9 2-6 4-10 5-5 10-6 6-4 12-4z" fill="#e8a44c" ${ln(4)}/><circle cx="32" cy="26" r="10" fill="#f7cd84" ${ln(3)}/><path d="M32 20v12M26 26h12" ${ln(2.8)}/>`,
  '🎄': `<path d="M27 49h10v11H27z" fill="#8a5a33" ${ln(3.6)}/><path d="M32 7 46 24h-6l11 14h-7l10 12H10l10-12h-7l11-14h-6z" fill="#4fa95a" ${ln(4)}/><path d="M32 9v39H13l9-11h-6l12-14h-6z" fill="#7fcf7f"/><path d="M32 7 46 24h-6l11 14h-7l10 12H10l10-12h-7l11-14h-6z" fill="none" ${ln(4)}/><circle cx="25" cy="41" r="3" fill="#e23b3b"/><circle cx="38" cy="33" r="3" fill="#ffd23f"/><circle cx="41" cy="44" r="3" fill="#4fb0f5"/><circle cx="29" cy="28" r="2.600" fill="#ffd23f"/>${star(32, 8, 0.62)}`,
  '🎃': `<path d="M32 16c-1-6 2-9 7-11" fill="none" ${ln(8)}/><path d="M32 16c-1-6 2-9 7-11" fill="none" stroke="#6cc24a" stroke-width="3" stroke-linecap="round"/><path d="M32 17c5-4 11-3 14 1 8-1 14 6 14 18S52 58 44 57c-3 3-21 3-24 0C12 58 4 48 4 36s6-19 14-18c3-4 9-5 14-1z" fill="#ff8f2e" ${ln(4)}/><path d="M6 41c2 10 8 15 14 14 3 3 21 3 24 0 6 1 12-4 14-14-8 8-44 8-52 0z" fill="#d9641a"/><path d="M16 36l7-10 6 10zM35 36l6-10 7 10z" fill="${INK}"/><path d="M15 42c10 5 24 5 34 0-3 10-9 12-17 12s-14-2-17-12z" fill="${INK}"/><path d="M26 45h5v4h-5zM36 49h5v4h-5z" fill="#ffd23f"/>`,
  '🌱': `<path d="M32 58V34" ${ln(9)}/><path d="M32 58V34" stroke="#6cc24a" stroke-width="3.600" stroke-linecap="round"/><path d="M32 36C32 20 20 11 5 12c0 15 10 26 27 24zM32 36c0-14 10-22 27-21 0 14-10 23-27 21z" fill="#8fdc6a" ${ln(4)}/><path d="M11 17c8 3 14 9 19 17M53 20c-7 2-13 7-19 14" fill="none" ${ln(2.6)}/>`,
};

/** 说的那几句（emotes.ts）配的脸，键上、头顶的气泡里都用。 */
export const FACES: Record<EmoteId, string> = {
  help: PICS['😱'] as string,
  haha: PICS['😂'] as string,
  wait: `${arm('M44 26c5-3 8-7 9-13', 5)}${hand(54, 12, 'r', false, 14, 0.46)}${ball(29, 36, 22)}<path d="M14 28l8-4M42 28l-8-4" ${ln(3.4)}/>${eye(20, 35, 0.9, 1.4, 0.6)}${eye(35, 35, 0.9, 1.4, 0.6)}<path d="M22 49c2-3 4-3 6 0s4 3 6 0" fill="none" ${ln(3)}/><path d="M9 13c-4 6-5 8-2.500 10.500s6-1.500 2.500-10.500z" fill="#6cc8ff" ${ln(2.6)}/>`,
  up: `<path d="M50 40V8M39 19 50 7l11 12" fill="none" ${ln(12)}/><path d="M50 40V8M39 19 50 7l11 12" fill="none" stroke="#ffd23f" stroke-width="5.500" stroke-linecap="round" stroke-linejoin="round"/>${ball(25, 38, 21.5)}${eye(20, 33, 0.95, 1.2, -2)}${eye(34, 32, 0.95, 1.2, -2)}<path d="M17 45h18c0 6-4 9-9 9s-9-3-9-9z" fill="#7c1f3a" ${ln(3)}/>`,
  grab: `${arm('M36 36c6 1 10 0 14-3', 6)}${hand(53, 28, 'r', false, 52, 0.56)}${ball(22, 38, 20)}${eye(20, 34, 0.95, 1.8, -0.4)}${eye(34, 33, 0.9, 1.6, -0.4)}<path d="M17 46h15c0 5-3 8-7.500 8S17 51 17 46z" fill="#7c1f3a" ${ln(2.8)}/><path d="M47 6l1 6M60 10l-4 5M36 12l4 4" ${ln(3.4)}/>`,
  sorry: `${ball(32, 31, 24)}<path d="M15 21l10-3M49 21l-10-3" ${ln(3.4)}/><path d="M16 29c3 4 8 4 11 0M37 29c3 4 8 4 11 0" fill="none" ${ln(3.4)}/>${hand(26, 51, 'l', false, 9, 0.42)}${hand(38, 51, 'r', false, -9, 0.42)}<path d="M54 9c-4 6-5 8-2.500 10.500S57.500 18 54 9z" fill="#6cc8ff" ${ln(2.6)}/>`,
  nice: `${ball(32, 34, 25)}${star(22, 28, 0.86)}${star(42, 28, 0.86)}<path d="M19 40h26c0 9-5.500 14-13 14s-13-5-13-14z" fill="#7c1f3a" ${ln(3.4)}/><path d="M24 50c4-4 12-4 16 0-4 5-12 5-16 0z" fill="#ff7d92"/>`,
  go: `<path d="M-1 42h9M2 54h11" ${ln(3.8)}/><path d="M13 31 1 19l1 11 9 3-10 5 13-2z" fill="#e23b3b" ${ln(3)}/>${ball(32, 36, 22)}<path d="M11 29c13-6 29-6 42 0l.500 5.500c-13-5-30-5-43 0z" fill="#e23b3b" ${ln(3)}/>${eye(27, 39, 0.9, 1.8, 0)}${eye(42, 39, 0.9, 1.8, 0)}<path d="M20 31l10 4M49 31l-9 4" ${ln(3.4)}/><path d="M29 49c4 3 8 3 11-1" fill="none" ${ln(3.2)}/>${hand(54, 51, 'r', true, 66, 0.5)}`,
};

/** 两个 #rrggbb 之间，t 是往 b 走几成。 */
function blend(a: string, b: string, t: number): string {
  const at = (c: string, k: number): number => parseInt(c.slice(1 + k * 2, 3 + k * 2), 16);
  return `#${[0, 1, 2].map((k) => Math.round(at(a, k) + (at(b, k) - at(a, k)) * t).toString(16).padStart(2, '0')).join('')}`;
}
/** 脸换成这个人的颜色：身子、底下那弯暗、左上那点亮一起换。 */
export function tint(body: string, color: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return body;
  return body.replace(/#f58fae|#f7a9c0/g, color).replace(/#d5608a/g, blend(color, '#6a2350', 0.34)).replace(/#ffd0de/g, blend(color, '#ffffff', 0.62));
}

const KEYS = Object.keys(PICS).sort((a, b) => b.length - a.length);
/** 认得的 emoji；后面跟着的变体符（U+FE0F）一起吃掉。 */
const FIND = new RegExp(`(${KEYS.join('|')})\\uFE0F?`, 'u');

/** 线条做成一张小图。 */
export function picOf(body: string, cls = ''): SVGSVGElement {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 64 64');
  s.setAttribute('class', cls ? `pic ${cls}` : 'pic');
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = body;
  return s;
}

/** 一个 emoji 的小图；不认得的返回 null。 */
export function pic(emoji: string, cls = ''): SVGSVGElement | null {
  const body = PICS[emoji] ?? PICS[emoji.replace(/\uFE0F/g, '')] ?? PICS[`${emoji}\uFE0F`];
  return body ? picOf(body, cls) : null;
}

/** 一句话拆成字和小图。图后面的空格去掉（图自己带着边距）。 */
export function rich(text: string): (Node | string)[] {
  const out: (Node | string)[] = [];
  let rest = text;
  for (let m = FIND.exec(rest); m; m = FIND.exec(rest)) {
    if (m.index) out.push(rest.slice(0, m.index));
    const p = pic(m[1] as string);
    if (p) out.push(p);
    rest = rest.slice(m.index + m[0].length).replace(/^ /, '');
  }
  if (rest) out.push(rest);
  return out;
}

/** 写进去：认得的 emoji 换成画。 */
export function setRich(el: Element, text: string): void {
  el.replaceChildren(...rich(text));
}

/** 去掉认得的 emoji，只剩字（画布上写字、`aria-label` 用）。 */
export function plain(text: string): string {
  let out = text;
  for (let m = FIND.exec(out); m; m = FIND.exec(out)) out = out.slice(0, m.index) + out.slice(m.index + m[0].length).replace(/^ /, '');
  return out.trim();
}
