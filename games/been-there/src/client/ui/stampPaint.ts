// What a landing's stamp prints (ui/Ride.tsx LandStamp: a city's passport stamp, or a plain one with a
// space's name), painted onto a canvas for the 3D board to leave as ink (world3d/stamp.ts). Shape by
// shape, from the drawing as it is in the page: a picture made of the drawing itself couldn't be written
// in the page's own fonts. A stamp is only paths, a rounded box or two, and words, straight or round a ring.

/** Lines this much heavier than drawn, and letters by a hair: on the board it's seen small, and aslant. */
const HEAVY = 1.35;

/** As a hand leaves it: specks the ink missed, the same ones every time for the same landing. */
function worn(ctx: CanvasRenderingContext2D, seed: number) {
  let a = (seed * 2654435761) >>> 0;
  const rand = () => {
    a = (Math.imul(a ^ (a >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
    return a / 4294967296;
  };
  ctx.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 150; i++) {
    ctx.globalAlpha = 0.35 + rand() * 0.6;
    ctx.beginPath();
    ctx.arc(rand() * 120 - 60, rand() * 120 - 60, 0.3 + rand() * rand() * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function words(ctx: CanvasRenderingContext2D, el: SVGTextElement, css: CSSStyleDeclaration) {
  const round = el.querySelector("textPath");
  const from = round ?? el;
  const chars = [...(from.textContent ?? "").trim()];
  if (!chars.length || css.fill === "none") return;
  ctx.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
  ctx.fillStyle = ctx.strokeStyle = css.fill;
  ctx.lineWidth = 0.3;
  ctx.lineJoin = "round";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const gap = parseFloat(css.letterSpacing) || 0;
  const wide = chars.map((c) => ctx.measureText(c).width + gap);
  const natural = wide.reduce((a, b) => a + b, 0) - gap;
  // (`textLength`: squeezed to fit, letters and all)
  const long = Number(from.getAttribute("textLength")) || natural;
  const k = long / natural;
  const path = round ? el.ownerSVGElement?.querySelector<SVGPathElement>(round.getAttribute("href") ?? "") : null;
  if (path) {
    let at = path.getTotalLength() / 2 - long / 2;
    chars.forEach((c, i) => {
      const mid = at + ((wide[i] - gap) * k) / 2;
      const p = path.getPointAtLength(mid);
      const q = path.getPointAtLength(mid + 0.4);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(q.y - p.y, q.x - p.x));
      ctx.scale(k, 1);
      ctx.fillText(c, -(wide[i] - gap) / 2, 0);
      ctx.strokeText(c, -(wide[i] - gap) / 2, 0);
      ctx.restore();
      at += wide[i] * k;
    });
    return;
  }
  ctx.save();
  ctx.translate((Number(el.getAttribute("x")) || 0) - (css.textAnchor === "middle" ? long / 2 : 0), Number(el.getAttribute("y")) || 0);
  ctx.scale(k, 1);
  let x = 0;
  chars.forEach((c, i) => {
    ctx.fillText(c, x, 0);
    ctx.strokeText(c, x, 0);
    x += wide[i];
  });
  ctx.restore();
}

function shape(el: Element): Path2D | null {
  if (el.localName === "path") return new Path2D(el.getAttribute("d") ?? "");
  if (el.localName !== "rect") return null;
  const [x, y, w, h, r] = ["x", "y", "width", "height", "rx"].map((n) => Number(el.getAttribute(n)) || 0);
  return new Path2D(`M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`);
}

function paint(ctx: CanvasRenderingContext2D, el: Element) {
  if (el.localName === "defs") return;
  const css = getComputedStyle(el);
  ctx.save();
  const m = (el as SVGGraphicsElement).transform?.baseVal.consolidate()?.matrix;
  if (m) ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
  if (el.localName === "text") words(ctx, el as SVGTextElement, css);
  else {
    const p = shape(el);
    if (p && css.fill !== "none") {
      ctx.fillStyle = css.fill;
      ctx.fill(p);
    }
    if (p && css.stroke !== "none") {
      ctx.strokeStyle = css.stroke;
      ctx.lineWidth = (parseFloat(css.strokeWidth) || 1) * HEAVY;
      ctx.lineJoin = css.strokeLinejoin as CanvasLineJoin;
      ctx.lineCap = css.strokeLinecap as CanvasLineCap;
      ctx.stroke(p);
    }
    for (const child of Array.from(el.children)) paint(ctx, child);
  }
  ctx.restore();
}

/** The stamp drawn in `svg` (120 across, its middle at 0, 0), painted `px` across, with the ink's colour;
 * null where a canvas can't be had. */
export function paintStamp(svg: SVGSVGElement, seed: number, px = 256): { art: HTMLCanvasElement; color: string } | null {
  try {
    const art = document.createElement("canvas");
    art.width = art.height = px;
    const ctx = art.getContext("2d");
    if (!ctx) return null;
    ctx.scale(px / 120, px / 120);
    ctx.translate(60, 60);
    for (const child of Array.from(svg.children)) paint(ctx, child);
    worn(ctx, seed);
    const inked = svg.querySelector("g[stroke]");
    return { art, color: inked ? getComputedStyle(inked).stroke : "#f1e6cf" };
  } catch {
    // (then the drawing itself comes down over the board, as it does without the 3D one)
    return null;
  }
}
