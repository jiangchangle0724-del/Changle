/**
 * 国王游戏 · the crown's outline and the slips' faces, painted with a canvas: the 3D slips wear them
 * (stage/props.ts), the drawn court (Flat.tsx) and the edict's seal use them as they are.
 */

const TAU = Math.PI * 2;
/** The page's own faces, for words painted on things. */
export const SLIP_FACE = "'Unbounded Variable', Unbounded, 'PingFang SC', 'Hiragino Sans GB', 'Noto Sans SC', 'Noto Sans CJK SC', 'Microsoft YaHei', sans-serif";

/** The crown as a flat outline, for what's stamped, printed or bent out of neon. x −1…1, y −0.62…0.66 */
export const CROWN_LINE: [number, number][] = [
  [-0.78, -0.5],
  [-0.98, 0.36],
  [-0.48, -0.02],
  [0, 0.62],
  [0.48, -0.02],
  [0.98, 0.36],
  [0.78, -0.5],
];
/** Paint that outline with rounded corners. */
export function crownPath(g: CanvasRenderingContext2D | Path2D, cx: number, cy: number, s: number, r = 0.09) {
  const p = CROWN_LINE.map(([x, y]) => [cx + x * s, cy - y * s] as const);
  const n = p.length;
  const mid = (a: readonly [number, number], b: readonly [number, number]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const;
  const start = mid(p[n - 1], p[0]);
  g.moveTo(...start);
  for (let i = 0; i < n; i++) {
    const q = p[(i + 1) % n];
    const m = mid(p[i], q);
    g.arcTo(p[i][0], p[i][1], m[0], m[1], r * s);
    g.lineTo(...m);
  }
  g.closePath();
}

/* ———————————————————————————— the slips ———————————————————————————— */

export const SLIP = { w: 0.42, h: 1.78, d: 0.066, r: 0.17 };
export const PX = 300;
export const PY = Math.round((PX * SLIP.h) / SLIP.w);

function wood(g: CanvasRenderingContext2D) {
  const tone = g.createLinearGradient(0, 0, PX, PY);
  tone.addColorStop(0, "#fff6e2");
  tone.addColorStop(0.5, "#ffe7bd");
  tone.addColorStop(1, "#f6cf92");
  g.fillStyle = tone;
  g.fillRect(0, 0, PX, PY);
  // the grain, barely there
  for (let i = 0; i < 26; i++) {
    const x = ((i * 53) % PX) + 4;
    g.strokeStyle = `rgba(176, 112, 40, ${0.05 + (i % 4) * 0.022})`;
    g.lineWidth = 1 + (i % 3);
    g.beginPath();
    g.moveTo(x, 0);
    g.bezierCurveTo(x + 8, PY * 0.3, x - 10, PY * 0.7, x + 5, PY);
    g.stroke();
  }
}

/** What every slip shows the room: a red tip, a gold crown, all of them alike. */
function back(g: CanvasRenderingContext2D) {
  const red = g.createLinearGradient(0, 0, 0, PY * 0.5);
  red.addColorStop(0, "#f0264a");
  red.addColorStop(1, "#b30f36");
  g.fillStyle = red;
  g.fillRect(0, 0, PX, PY * 0.47);
  g.fillStyle = "#ffc24a";
  g.fillRect(0, PY * 0.47, PX, 12);
  g.fillStyle = "rgba(196, 23, 64, 0.85)";
  g.fillRect(0, PY * 0.47 + 26, PX, 5);
  g.strokeStyle = "rgba(255, 210, 120, 0.9)";
  g.lineWidth = 7;
  roundRect(g, 26, 26, PX - 52, PY * 0.47 - 52, 78);
  g.stroke();
  g.fillStyle = "#ffcf66";
  g.beginPath();
  crownPath(g, PX / 2, PY * 0.165, 78);
  g.fill();
  // a string of gold beads down to the band
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.arc(PX / 2, PY * 0.27 + i * 46, 9 - i, 0, TAU);
    g.fill();
  }
}

/** What only its owner sees: a number, or the crown. */
function front(g: CanvasRenderingContext2D, n: number | "king") {
  const king = n === "king";
  const top = king ? ["#ffd676", "#ffab1f"] : ["#fffdf6", "#fff1d2"];
  const fill = g.createLinearGradient(0, 0, 0, PY * 0.6);
  fill.addColorStop(0, top[0]);
  fill.addColorStop(1, top[1]);
  g.fillStyle = fill;
  g.fillRect(0, 0, PX, PY * 0.62);
  g.fillStyle = king ? "#c41740" : "#e8304a";
  g.fillRect(0, PY * 0.62, PX, 12);
  g.strokeStyle = king ? "rgba(140, 20, 40, 0.55)" : "rgba(232, 48, 74, 0.6)";
  g.lineWidth = 6;
  roundRect(g, 24, 24, PX - 48, PY * 0.62 - 48, 80);
  g.stroke();
  if (king) {
    g.fillStyle = "#c41740";
    g.beginPath();
    crownPath(g, PX / 2, PY * 0.2, 104);
    g.fill();
    g.fillStyle = "#ffd676";
    for (const x of [-46, 0, 46]) {
      g.beginPath();
      g.arc(PX / 2 + x, PY * 0.2 + 30, 9, 0, TAU);
      g.fill();
    }
    g.fillStyle = "#c41740";
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    g.font = `900 124px ${SLIP_FACE}`;
    g.fillText("王", PX / 2, PY * 0.43);
    g.font = `900 46px ${SLIP_FACE}`;
    g.fillText("KING", PX / 2, PY * 0.51);
  } else {
    const s = String(n);
    const size = s.length > 1 ? 176 : 250;
    g.font = `900 ${size}px ${SLIP_FACE}`;
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    const m = g.measureText(s);
    const wide = m.width > PX - 76 ? (PX - 76) / m.width : 1;
    g.save();
    g.translate(PX / 2, PY * 0.3 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    g.scale(wide, 1);
    g.fillStyle = "#d3143f";
    g.fillText(s, 0, 0);
    g.restore();
    // a line under it, so 6 and 9 are never mistaken
    if (n === 6 || n === 9) {
      g.fillStyle = "#d3143f";
      g.fillRect(PX / 2 - 60, PY * 0.3 + m.actualBoundingBoxAscent / 2 + 34, 120, 14);
    }
  }
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export type SlipSide = "back" | "blank" | "king" | number;
/** A slip's side, PX by PY. */
export function paintSlip(g: CanvasRenderingContext2D, side: SlipSide) {
  wood(g);
  if (side === "back") back(g);
  else if (side !== "blank") front(g, side);
}
