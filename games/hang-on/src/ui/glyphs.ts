/**
 * 游戏里的东西画成小图（3.0）：左右手套（张开、握拳）、红包、星星、金元宝、三样道具、逃生的绳圈。
 * 粗墨线、两档明暗，和画面上的糯米团一个味道；全是 SVG，跟着字的大小走（1em 见方），什么底色上都看得清。
 */
const INK = '#2a1f3a';

function svg(body: string, cls: string, box = '0 0 64 64'): SVGSVGElement {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', box);
  s.setAttribute('class', `gly ${cls}`);
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = body;
  return s;
}

/** 手套的三个颜色：亮、本色、暗。左蓝右橙，和画面里的手一样，不能换。 */
const GLOVE = {
  l: { hi: '#a9dbff', c: '#4fb0f5', lo: '#2b83cf' },
  r: { hi: '#ffdca0', c: '#ffa53c', lo: '#d9761a' },
} as const;

/** 一只手套的线条（64 的格子）。画的是左手，右手翻过来。fist：握着的样子。 */
export function gloveBody(side: 'l' | 'r', fist: boolean): string {
  const { hi, c, lo } = GLOVE[side];
  const flip = side === 'r' ? ' transform="translate(64 0) scale(-1 1)"' : '';
  const cuff = `<path d="M20 49h24v7a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4z" fill="#fff6e6" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round"/>`;
  const open =
    `<path d="M18 34V17.5a4.8 4.8 0 0 1 9.6 0V12a4.9 4.9 0 0 1 9.8 0v5.5a4.8 4.8 0 0 1 9.6 0V27l1.6-1.8a5 5 0 0 1 7.7 6.4L47 45c-2 3.4-4.4 5-8 5H26c-5 0-8-3.5-8-8.5z" fill="${c}" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round"/>` +
    `<path d="M19.9 40v2c0 4 2.2 6.2 6.2 6.2h12.8c2.9 0 4.9-1.3 6.5-4l1.7-2.7C42 45.5 27 46.5 19.9 40z" fill="${lo}"/>` +
    `<path d="M27.6 17.5V29M37.4 17.5V29" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="M22.4 18.5v7M32.5 12.5v6" stroke="${hi}" stroke-width="3.2" stroke-linecap="round"/>`;
  const closed =
    `<path d="M16 28a9 9 0 0 1 9-9h15a9 9 0 0 1 9 9v9c0 8-5 13-12 13H28c-7 0-12-5-12-13z" fill="${c}" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round"/>` +
    `<path d="M18 37.5c0 7 4 10.6 10 10.6h9c6 0 10-3.6 10-10.6-5 5-24 5-29 0z" fill="${lo}"/>` +
    `<path d="M24.3 20.5v9M32.3 20v9.5M40.3 20.5v9" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="M47 27.5c4.5 0 7 2.8 7 6.3s-2.6 6-6.5 6H36a5 5 0 0 1 0-10h4" fill="${c}" stroke="${INK}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M38 32.6h9" stroke="${hi}" stroke-width="2.8" stroke-linecap="round"/><path d="M20.2 25.5a5 5 0 0 1 1.2-2.4" stroke="${hi}" stroke-width="2.8" stroke-linecap="round" fill="none"/>`;
  return `<g${flip}>${cuff}${fist ? closed : open}</g>`;
}
export const glove = (side: 'l' | 'r', fist: boolean): SVGSVGElement => svg(gloveBody(side, fist), `g-glove ${fist ? 'fist' : 'open'}`);

/** 红包：没拿到的只有一圈虚线。 */
export function envelope(got = true): SVGSVGElement {
  return svg(
    got
      ? `<path d="M16 9h32a4 4 0 0 1 4 4v38a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V13a4 4 0 0 1 4-4z" fill="#e23b3b" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M14 14.5 32 27l18-12.5V13a2 2 0 0 0-2-2H16a2 2 0 0 0-2 2z" fill="#b8262d"/><path d="M13 15l19 13 19-13" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><circle cx="32" cy="30" r="8" fill="#ffd23f" stroke="${INK}" stroke-width="3"/><path d="M32 26.5v7M28.5 30h7" stroke="#b5660f" stroke-width="2.6" stroke-linecap="round"/><path d="M17.5 47V24" stroke="#ff7d6e" stroke-width="3" stroke-linecap="round"/>`
      : `<path d="M16 9h32a4 4 0 0 1 4 4v38a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V13a4 4 0 0 1 4-4z" fill="rgba(42,31,58,.28)" stroke="currentColor" stroke-width="4" stroke-dasharray="7 6" stroke-linejoin="round" opacity=".75"/>`,
    `g-env${got ? ' got' : ''}`,
  );
}

const STAR = 'M32 6.5l7.7 15.8 17.3 2.4-12.6 12.1 3.1 17.2L32 45.7 16.5 54l3.1-17.2L7 24.7l17.3-2.4z';
/** 星星：on 是拿到的。 */
export function star(on: boolean): SVGSVGElement {
  return svg(
    on
      ? `<path d="${STAR}" fill="#ffd23f"/><path d="M32 45.7 16.5 54l3.1-17.2 3.4-3.3c4 6.5 14 8 21.6 5.7l3 14.8z" fill="#f0a51f"/><path d="${STAR}" fill="none" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M27.5 25.5l4.5-9.3" stroke="#fff3b8" stroke-width="4" stroke-linecap="round"/>`
      : `<path d="${STAR}" fill="rgba(42,31,58,.22)" stroke="${INK}" stroke-opacity=".55" stroke-width="5" stroke-linejoin="round"/>`,
    `g-star${on ? ' on' : ''}`,
  );
}

/** 金元宝。 */
export function ingot(): SVGSVGElement {
  return svg(
    `<path d="M6 25c4 3 10 3 14-1 3-3 7-5 12-5s9 2 12 5c4 4 10 4 14 1-1 14-9 23-26 23S7 39 6 25z" fill="#ffd23f" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M9 32c4 9 11 14 23 14s19-5 23-14c-8 7-38 7-46 0z" fill="#e59a1c"/><ellipse cx="32" cy="25" rx="11" ry="6.5" fill="#ffe88a" stroke="${INK}" stroke-width="3.4"/>`,
    'g-ingot',
  );
}

/** 三样道具（A9）：速冻是一块冰，拉面是一碗面垂下一根，荷叶是一片撑开的叶子。 */
export function itemArt(id: 'freeze' | 'noodle' | 'leaf'): SVGSVGElement {
  if (id === 'noodle')
    return svg(
      `<path d="M22 24c0 12 8 10 8 20s-6 8-6 15" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path d="M22 24c0 12 8 10 8 20s-6 8-6 15" fill="none" stroke="#ffe3a3" stroke-width="4.5" stroke-linecap="round"/><path d="M6 21h52c0 13-8 21-20 21H26C14 42 6 34 6 21z" fill="#e23b3b" stroke="${INK}" stroke-width="4" stroke-linejoin="round" clip-path="inset(0)"/><path d="M10 29c10 5 34 5 44 0-3 8-9 11-16 11H26c-7 0-13-3-16-11z" fill="#b8262d"/><path d="M12 21c2-7 9-9 13-6 4-5 13-5 16 0 6-3 11 1 12 6z" fill="#ffe3a3" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round"/><path d="M22 34c0 5 4 8 5 13" fill="none" stroke="#ffe3a3" stroke-width="4.5" stroke-linecap="round"/>`,
      'g-item',
    );
  if (id === 'leaf')
    return svg(
      `<path d="M32 33v22c0 3-3 5-6 4" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="M32 33v22c0 3-3 5-6 4" fill="none" stroke="#8fd06c" stroke-width="3.6" stroke-linecap="round"/><path d="M4 33C5 17 17 7 32 7s27 10 28 26c-4-4-10-4-14 0-4-4-10-4-14 0-4-4-10-4-14 0-4-4-10-4-14 0z" fill="#6cc24a" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M32 9v22M30 9c-6 5-10 12-12 21M34 9c6 5 10 12 12 21" fill="none" stroke="#3f8f33" stroke-width="2.8" stroke-linecap="round"/><path d="M12 23c2-5 6-8 10-10" fill="none" stroke="#c0eba0" stroke-width="3.2" stroke-linecap="round"/>`,
      'g-item',
    );
  return svg(
    `<path d="M32 5 55 17v29L32 59 9 46V17z" fill="#8edcff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M11 18.5 32 30l21-11.5L32 7.5z" fill="#d8f5ff"/><path d="M32 30v27l21-12V18.5z" fill="#56b4ec"/><path d="M11 18 32 30l21-12M32 30v27" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M16 27v13M21 41l6 3.5" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/>`,
    'g-item',
  );
}

/** 召唤：一只手伸下来拉人。 */
export function rescue(): SVGSVGElement {
  return svg(
    `<circle cx="32" cy="32" r="24" fill="#ff6b5e" stroke="${INK}" stroke-width="4"/><path d="M32 8v11M32 45v11M8 32h11M45 32h11" stroke="#fff6e6" stroke-width="10"/><circle cx="32" cy="32" r="24" fill="none" stroke="${INK}" stroke-width="4"/><circle cx="32" cy="32" r="11" fill="#fff6e6" stroke="${INK}" stroke-width="4"/><circle cx="32" cy="32" r="11" fill="rgba(42,31,58,.25)"/>`,
    'g-rescue',
  );
}
