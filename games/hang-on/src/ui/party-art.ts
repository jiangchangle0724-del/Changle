/**
 * 派对夜的画：皇冠、一双筷子、蒸笼、红汤的波浪、面条的尾巴。都是 SVG，粗墨线、两三档明暗，和画面里的糯米团一个味道。
 * 记分板是一双筷子从红汤里挑起几根面条，大家挂在面条上往上爬（src/ui/party.ts）；领奖台是摞起来的蒸笼。
 */
const INK = '#2a1f3a';

export function art(body: string, cls: string, box: string, stretch = false): SVGSVGElement {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', box);
  s.setAttribute('class', cls);
  s.setAttribute('aria-hidden', 'true');
  if (stretch) s.setAttribute('preserveAspectRatio', 'none');
  s.innerHTML = body;
  return s;
}

/** 皇冠：三个尖、三颗豆子。 */
export const crownBody =
  `<path d="M7 45 4 15l14 11L32 6l14 20 14-11-3 30z" fill="#ffd23f" stroke="${INK}" stroke-width="4.6" stroke-linejoin="round"/>` +
  `<path d="M8.4 43 7 30c8 6 42 6 50 0l-1.4 13z" fill="#f0a51f"/>` +
  `<path d="M7 45 4 15l14 11L32 6l14 20 14-11-3 30z" fill="none" stroke="${INK}" stroke-width="4.6" stroke-linejoin="round"/>` +
  `<path d="M27.5 19 32 12.4" stroke="#fff3b8" stroke-width="3.6" stroke-linecap="round"/>` +
  `<circle cx="19" cy="37" r="3.6" fill="#e8413c"/><circle cx="32" cy="38.5" r="4.2" fill="#6cc4f6"/><circle cx="45" cy="37" r="3.6" fill="#8fdc92"/>` +
  `<circle cx="4.6" cy="14.5" r="4" fill="#ffe88a" stroke="${INK}" stroke-width="3"/><circle cx="32" cy="6" r="4" fill="#ffe88a" stroke="${INK}" stroke-width="3"/><circle cx="59.4" cy="14.5" r="4" fill="#ffe88a" stroke="${INK}" stroke-width="3"/>`;
export const crown = (): SVGSVGElement => art(crownBody, 'crown', '0 0 64 50');

/** 一根红漆筷子：右边粗、描着金圈，左边细。 */
export const chopstick = (): SVGSVGElement =>
  art(
    `<path d="M10 14 380 5.5a10.5 10.5 0 0 1 0 21L10 20a3 3 0 0 1 0-6z" fill="#d8392f" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` +
      `<path d="M10 17.6 380 17.4a10.5 10.5 0 0 0 9-3.4c1.6 7-3 12-9 12L10 19.5z" fill="#9c2220"/>` +
      `<path d="M14 15.7 300 9.4" stroke="#ff8d7a" stroke-width="2.4" stroke-linecap="round"/>` +
      `<path d="M318 6.6l10-.2v19.4l-10-.2zM340 6.2l5-.1v20l-5-.1z" fill="#ffd23f"/>` +
      `<path d="M10 14 380 5.5a10.5 10.5 0 0 1 0 21L10 20a3 3 0 0 1 0-6z" fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`,
    'stick',
    '0 0 396 32',
    true,
  );

/** 挂在人底下、垂进汤里的那一截面条。 */
export const tail = (): SVGSVGElement => {
  const d = 'M20 0c0 14-9 18-9 32s16 20 16 36-14 20-14 38 13 20 13 40-8 20-8 34';
  return art(`<path d="${d}" fill="none" stroke="${INK}" stroke-width="12.6" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#f7dd97" stroke-width="6.6" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#fff3cf" stroke-width="2.2" stroke-linecap="round" transform="translate(-1.2 0)"/>`, 'tail', '0 0 40 184');
};

/** 红汤的一层波浪；一格 120 宽，能接着排，往左挪一格正好接上。 */
export const wave = (cls: string, fill: string, edge: string): SVGSVGElement => {
  const line = Array.from({ length: 13 }, (_, i) => `q30 ${i % 2 ? 11 : -11} 60 0`).join('');
  return art(`<path d="M0 14${line}V90H0z" fill="${fill}"/><path d="M0 14${line}" fill="none" stroke="${edge}" stroke-width="4"/>`, `wave ${cls}`, '0 0 780 80', true);
};

/** 大厅的卡片、地图里派对夜那一格的图：夜色里一顶皇冠，撒着纸屑。 */
export function nightArt(): HTMLElement {
  const box = document.createElement('span');
  box.className = 'shot night';
  const bits = ['#ff7d6e', '#8fdc92', '#6cc4f6', '#c5a6ff', '#fff6e6', '#ffd23f'];
  const spots: [number, number, number][] = [[14, 20, 20], [40, 9, -30], [66, 16, 40], [96, 8, 10], [126, 18, -20], [146, 34, 30], [150, 64, -40], [128, 78, 15], [10, 50, -15], [22, 76, 35]];
  box.append(
    art(
      `<defs><radialGradient id="nightGlow" cx="50%" cy="58%" r="62%"><stop offset="0" stop-color="#8d66d6"/><stop offset="1" stop-color="#2c1f52"/></radialGradient></defs><rect width="160" height="90" fill="url(#nightGlow)"/>` +
        Array.from({ length: 12 }, (_, i) => `<path d="M80 54L${(80 + Math.cos((i * Math.PI) / 6 - 0.1) * 140).toFixed(0)} ${(54 + Math.sin((i * Math.PI) / 6 - 0.1) * 140).toFixed(0)}L${(80 + Math.cos((i * Math.PI) / 6 + 0.1) * 140).toFixed(0)} ${(54 + Math.sin((i * Math.PI) / 6 + 0.1) * 140).toFixed(0)}z" fill="#ffe08a" opacity=".17"/>`).join('') +
        spots.map(([x, y, a], i) => `<rect x="${x - 4}" y="${y - 2.4}" width="8" height="4.8" rx="1" fill="${bits[i % bits.length]}" transform="rotate(${a} ${x} ${y})"/>`).join('') +
        `<g transform="translate(40 22) scale(1.25)">${crownBody}</g>`,
      'night-art',
      '0 0 160 90',
    ),
  );
  return box;
}

/** 一屉蒸笼。lid：盖着盖（最底下那屉当底座用，不带）。 */
export const steamerBody =
  `<path d="M8 12h144v32a9 9 0 0 1-9 9H17a9 9 0 0 1-9-9z" fill="#e3a95f" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>` +
  `<path d="M10.5 35h139v9a7 7 0 0 1-7 7h-125a7 7 0 0 1-7-7z" fill="#b87a37"/>` +
  Array.from({ length: 11 }, (_, i) => `<path d="M${20 + i * 12} 23v23" stroke="#8f5a26" stroke-width="2.6" stroke-linecap="round" opacity=".75"/>`).join('') +
  `<path d="M9 34.5h142" stroke="${INK}" stroke-width="3.4"/>` +
  `<rect x="3" y="4" width="154" height="16" rx="8" fill="#f7cf8c" stroke="${INK}" stroke-width="5"/>` +
  `<path d="M12 9.5h96" stroke="#fff0cb" stroke-width="3" stroke-linecap="round"/>`;
export const steamer = (): SVGSVGElement => art(steamerBody, 'steamer', '0 0 160 57');

/** 热气：一缕弯弯的。 */
export const steam = (): SVGSVGElement => art('<path d="M20 88c-14-14 12-22 0-38s12-20 2-40" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/>', 'steam', '0 0 40 96');

/** 冠军背后的光。 */
export const rays = (): SVGSVGElement =>
  art(
    Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2;
      const w = 0.12;
      const p = (t: number): string => `${(100 + Math.cos(t) * 260).toFixed(1)} ${(100 + Math.sin(t) * 260).toFixed(1)}`;
      return `<path d="M100 100L${p(a - w)}L${p(a + w)}z" fill="#ffe08a" opacity="${i % 2 ? 0.16 : 0.28}"/>`;
    }).join(''),
    'rays',
    '0 0 200 200',
  );
