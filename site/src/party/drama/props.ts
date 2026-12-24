/*
 * 戏精大赏's drawn props (Dec 2): the rose and the tomato thrown from the house, the splat a tomato
 * leaves, a petal; and what the awards hand out (Dec 22): the clapper, the quill, the magnifying glass,
 * the eye that sees through it. SVG markup with classes; their colours are the tokens, in drama.css
 * (.dm-art-*) and gala.css. No React here, so the poster (poster.ts) can draw them too.
 */

const svg = (cls: string, box: number, body: string) => `<svg class="dm-art ${cls}" viewBox="0 0 ${box} ${box}" aria-hidden="true" focusable="false">${body}</svg>`;
export const ROSE = svg(
  "dm-art-rose",
  64,
  '<path class="st" d="M32 36C31.5 45 30.5 53 28 62"/>' +
    '<path class="lf" d="M31 47C25 41 16 41.5 12 47.5C19 51.5 26.5 51.5 31 47Z"/><path class="lf2" d="M31 47C25 46 18 46.5 12 47.5C19 51.5 26.5 51.5 31 47Z"/>' +
    '<path class="lf" d="M29.6 54.5C35 49.5 43.5 49.5 48.5 54.5C43 59 35 58.5 29.6 54.5Z"/>' +
    '<path class="p0" d="M14 21C12 11 20 5 26 9C28 4 36 4 38 9C44 5 52 11 50 21Z"/>' +
    '<path class="p3" d="M21.5 17C20.5 8.5 43.5 8.5 42.5 17C42.5 22.6 21.5 22.6 21.5 17Z"/>' +
    '<path class="ln" d="M27 15.5C27 12 37 11.5 37.5 15M30 16C30.5 14.2 34.5 14 35 15.6"/>' +
    '<path class="p1" d="M13 19C12 32 21 39 32 39C43 39 52 32 51 19C46 22.5 39 23 32 21C25 23 18 22.5 13 19Z"/>' +
    '<path class="p2" d="M13 19C10.5 29 15.5 37 26 39C19.5 34 17.5 27 20.5 21C17.5 21.2 15 20.5 13 19Z"/>' +
    '<path class="p0" d="M51 19C53.5 29 48.5 37 38 39C44.5 34 46.5 27 43.5 21C46.5 21.2 49 20.5 51 19Z"/>' +
    '<path class="sh" d="M16.5 24C17 29.5 19.5 33.5 23.5 35.5C20.5 32 19 28.5 18.8 24Z"/><ellipse class="sh" cx="27.5" cy="12.6" rx="2.4" ry="1"/>',
);
export const TOMATO = svg(
  "dm-art-tomato",
  64,
  '<ellipse class="b" cx="32" cy="37" rx="26" ry="22"/>' +
    '<path class="d" d="M58 37C58 50 46 59 32 59C20 59 10 52 7 42C14 50 24 53 34 52C46 51 56 45 58 37Z"/>' +
    '<path class="c" d="M21 18C16 28 16 44 23 56"/><path class="c" d="M43 18C48 28 48 44 41 56"/>' +
    '<ellipse class="sh" cx="20" cy="27" rx="7.5" ry="4.2" transform="rotate(-28 20 27)"/><ellipse class="sh2" cx="13" cy="37" rx="2" ry="4"/>' +
    '<path class="k" d="M32 14L22 9L27 16L15 17L27 20L22 26L32 21L42 26L37 20L49 17L37 16L42 9Z"/><path class="kd" d="M32 17C32 11 33 8 37 5"/>',
);
/* the awards' prizes, each with the pale edge a puppet has, to stand out on a dark stage */
export const CLAPPER = svg(
  "dm-art-prize",
  64,
  '<g transform="rotate(-17 10 25)"><rect class="edge" x="7" y="14" width="51" height="11" rx="3"/><rect class="w" x="7" y="14" width="51" height="11" rx="3"/>' +
    '<path class="n" d="M14 14H22L17 25H9ZM30 14H38L33 25H25ZM46 14H54L49 25H41Z"/></g>' +
    '<rect class="edge" x="7" y="26" width="51" height="33" rx="5"/><rect class="slate" x="7" y="26" width="51" height="33" rx="5"/>' +
    '<path class="w" d="M12 26H53C56 26 58 28 58 31V36H7V31C7 28 9 26 12 26Z"/><path class="n" d="M9 36L14 26H22L17 36ZM25 36L30 26H38L33 36ZM41 36L46 26H54L49 36Z"/>' +
    '<path class="line" d="M13 44H32M13 51H26"/>' +
    '<path class="g" d="M46 40.5L48.1 45.1L53.1 45.7L49.4 49.1L50.4 54L46 51.5L41.6 54L42.6 49.1L38.9 45.7L43.9 45.1Z"/><circle class="g" cx="11" cy="25.5" r="3.2"/>',
);
export const QUILL = svg(
  "dm-art-prize",
  64,
  '<path class="edge" d="M15 50C12 32 24 11 57 5C59 25 47 45 24 49Z"/>' +
    '<path class="w" d="M15 50C12 32 24 11 57 5C59 25 47 45 24 49Z"/><path class="tint" d="M15 50C26 34 39 19 57 5C59 25 47 45 24 49Z"/>' +
    '<path class="cut" d="M28 48.4L34 37.5M41 42.5L44 30M17.5 34L25 36.5"/>' +
    '<path class="stem edge2" d="M7 60C17 43 32 24 52 9.5"/><path class="stem" d="M7 60C17 43 32 24 52 9.5"/><path class="nib" d="M7 60L10.6 54.2"/>',
);
export const LENS = svg(
  "dm-art-prize",
  64,
  '<path class="grip edge2" d="M40 40L55 55"/><path class="grip" d="M41 41L55 55"/><path class="band" d="M39 39L43.5 43.5"/>' +
    '<circle class="edge" cx="26" cy="26" r="20"/><circle class="glass" cx="26" cy="26" r="17"/><circle class="ring" cx="26" cy="26" r="18"/>' +
    '<path class="glint" d="M15.5 25C16 19.5 20 15.5 25.5 15"/><circle class="w" cx="31" cy="14.8" r="1.7"/>',
);
export const EAGLE_EYE = svg(
  "dm-art-prize",
  64,
  '<path class="flame" d="M10 35C5 25 11 18 13 10C19 14 21 19 20 24C20 14 26 9 28 2C36 8 38 15 37 22C40 18 41 13 40 9C50 15 57 25 54 35Z"/>' +
    '<path class="flame2" d="M17 35C14 29 17 25 18 20C22 23 23 27 23 30C24 22 28 17 30 12C35 18 35 25 35 30C37 27 39 24 39 20C45 24 48 30 46 35Z"/>' +
    '<path class="edge" d="M4 42C13 29 23 25 32 25C41 25 51 29 60 42C51 54 41 59 32 59C23 59 13 54 4 42Z"/>' +
    '<path class="w" d="M4 42C13 29 23 25 32 25C41 25 51 29 60 42C51 54 41 59 32 59C23 59 13 54 4 42Z"/>' +
    '<circle class="g" cx="32" cy="42" r="14"/><circle class="gd" cx="32" cy="42" r="10.4"/><circle class="n" cx="32" cy="42" r="6.6"/><circle class="w" cx="28.4" cy="37.6" r="3"/>',
);
export const STOPWATCH = svg(
  "dm-art-prize",
  64,
  '<rect class="edge" x="26" y="3" width="12" height="9" rx="3"/><rect class="g" x="26" y="3" width="12" height="9" rx="3"/><path class="grip edge2" d="M50 15L54 11"/><path class="grip" d="M50 15L54 11"/>' +
    '<circle class="edge" cx="32" cy="36" r="24"/><circle class="gd" cx="32" cy="36" r="24"/><circle class="g" cx="32" cy="35" r="22.6"/><circle class="w" cx="32" cy="36" r="17.6"/>' +
    '<path class="cut" d="M32 20.5V24M32 48V51.5M16.5 36H20M44 36H47.5"/><path class="n" d="M32 36L41.5 26.5L34.4 38.4Z"/><circle class="n" cx="32" cy="36" r="3"/>',
);
/** a lumpy body with thick arms ending in drops, and a few drops flung further (drawn by splatBody) */
export const SPLAT = svg("dm-art-splat", 100, splatBody());
export const PETAL = svg("dm-art-petal", 20, '<path class="p" d="M10 19C3 15 2 7 5.5 3C7.5 0.8 12.5 0.8 14.5 3C18 7 17 15 10 19Z"/><path class="sh" d="M7 5C5 8.5 5.5 12.5 8 15C7 11.5 6.8 8 7 5Z"/>');

function splatBody(): string {
  const at = (deg: number, r: number) => [50 + r * Math.cos((deg * Math.PI) / 180), 50 + r * Math.sin((deg * Math.PI) / 180)];
  const f = (n: number) => n.toFixed(1);
  // the body: a circle with a few waves on its edge
  const body: string[] = [];
  for (let i = 0; i < 72; i++) {
    const t = (2 * Math.PI * i) / 72;
    const r = 24 + 3.2 * Math.sin(3 * t + 0.4) + 2.2 * Math.sin(5 * t + 1.9) + 1.4 * Math.sin(7 * t + 0.7) + Math.sin(11 * t + 2.2);
    body.push(`${f(50 + r * Math.cos(t))} ${f(50 + r * Math.sin(t) * 0.92)}`);
  }
  let out = `<path class="s" d="M${body.join("L")}Z"/>`;
  // arms tapering from the body to a round drop
  for (const [deg, len, drop] of [
    [-70, 40, 6.2],
    [-8, 38, 5.4],
    [52, 39, 6.6],
    [118, 37, 5.2],
    [178, 40, 6],
    [232, 36, 4.8],
  ]) {
    const end = len - drop * 0.5;
    const t = (deg * Math.PI) / 180;
    const nx = -Math.sin(t);
    const ny = Math.cos(t);
    const [bx, by] = at(deg, 18);
    const [ex, ey] = at(deg, end);
    const [mx, my] = at(deg, (end + 18) / 2);
    const w0 = 7.5;
    const w1 = drop * 0.675;
    out +=
      `<path class="s" d="M${f(bx + nx * w0)} ${f(by + ny * w0)}Q${f(mx + nx * w1 * 1.24)} ${f(my + ny * w1 * 1.24)} ${f(ex + nx * w1)} ${f(ey + ny * w1)}` +
      `L${f(ex - nx * w1)} ${f(ey - ny * w1)}Q${f(mx - nx * w1 * 1.24)} ${f(my - ny * w1 * 1.24)} ${f(bx - nx * w0)} ${f(by - ny * w0)}Z"/>`;
    const [dx, dy] = at(deg, len);
    out += `<circle class="s" cx="${f(dx)}" cy="${f(dy)}" r="${drop}"/>`;
  }
  for (const [deg, r, drop] of [
    [-38, 45, 2.8],
    [84, 46, 3.2],
    [150, 47, 2.4],
    [206, 46, 2.2],
    [-105, 45, 2.4],
    [20, 47, 2],
  ]) {
    const [dx, dy] = at(deg, r);
    out += `<circle class="s" cx="${f(dx)}" cy="${f(dy)}" r="${drop}"/>`;
  }
  out += '<circle class="d" cx="51" cy="51" r="12.5"/>';
  for (const [x, y, rot] of [
    [44, 46, 30],
    [56, 44, -20],
    [53, 57, 70],
    [43, 56, -50],
    [60, 52, 10],
    [48, 40, 80],
  ])
    out += `<ellipse class="e" cx="${x}" cy="${y}" rx="1.5" ry="2.4" transform="rotate(${rot} ${x} ${y})"/>`;
  return out + '<ellipse class="sh" cx="39" cy="36" rx="7" ry="2.6" transform="rotate(-32 39 36)"/><circle class="sh" cx="64" cy="33" r="1.6"/>';
}

/**
 * A prop as a picture on its own, for a canvas (poster.ts): each shape's colour, as this page
 * draws it, written onto the shape, since a picture can't see the page's styles.
 */
export function standalone(markup: string): string {
  const host = document.createElement("span");
  host.style.cssText = "position:absolute;left:-9999px;top:0;width:64px;height:64px;pointer-events:none";
  host.innerHTML = markup;
  document.body.appendChild(host);
  const svg = host.querySelector("svg");
  if (!svg) {
    host.remove();
    return "";
  }
  svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  // a picture of its own needs a size, or some browsers won't draw it
  svg.setAttribute("width", "256");
  svg.setAttribute("height", "256");
  for (const el of Array.from(svg.querySelectorAll<SVGElement>("[class]"))) {
    const cs = getComputedStyle(el);
    el.setAttribute("style", `fill:${cs.fill};stroke:${cs.stroke};stroke-width:${cs.strokeWidth};stroke-linecap:${cs.strokeLinecap};stroke-linejoin:${cs.strokeLinejoin};opacity:${cs.opacity}`);
    el.removeAttribute("class");
  }
  svg.removeAttribute("class");
  const out = svg.outerHTML;
  host.remove();
  return out;
}
