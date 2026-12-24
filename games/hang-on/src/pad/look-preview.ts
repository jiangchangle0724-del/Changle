/**
 * 糯米团的小预览：2D canvas 画一个，看选的帽子、眼镜、眼睛、脸、袖子。手柄页的换装和主机大厅的座位卡都用它。
 * 和主机游戏里的 Pixi 画法是两套（手柄页不能带 Pixi），形状尽量一样。
 */
import { ARM_COLORS, GLOVES, type Look } from '../look';
import { drawGachaFace, drawGachaGlasses, drawGachaHat, type Pen } from '../look-art';

/** 扭蛋机那 12 样（src/look-art.ts）的笔接到 2D canvas 上。 */
function canvasPen(ctx: CanvasRenderingContext2D): Pen {
  const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;
  const pen: Pen = {
    poly(points, close = true) {
      ctx.beginPath();
      ctx.moveTo(points[0] ?? 0, points[1] ?? 0);
      for (let i = 2; i + 1 < points.length; i += 2) ctx.lineTo(points[i] as number, points[i + 1] as number);
      if (close) ctx.closePath();
      return pen;
    },
    circle(x, y, r) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      return pen;
    },
    ellipse(x, y, rx, ry) {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      return pen;
    },
    rect(x, y, w, h, radius = 0) {
      ctx.beginPath();
      if (radius > 0) ctx.roundRect(x, y, w, h, radius);
      else ctx.rect(x, y, w, h);
      return pen;
    },
    arc(x, y, r, a0, a1, close = false) {
      ctx.beginPath();
      ctx.arc(x, y, r, a0, a1);
      if (close) ctx.closePath();
      return pen;
    },
    curve(x0, y0, cx, cy, x1, y1) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx, cy, x1, y1);
      return pen;
    },
    fill(color, alpha = 1) {
      ctx.save();
      ctx.globalAlpha *= alpha;
      ctx.fillStyle = hex(color);
      ctx.fill();
      ctx.restore();
      return pen;
    },
    stroke(width, color, alpha = 1) {
      ctx.save();
      ctx.globalAlpha *= alpha;
      ctx.strokeStyle = hex(color);
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
      return pen;
    },
  };
  return pen;
}

const INK = '#2a1f3a';
const OUTLINE = '#3a2a2a';

/**
 * 手放哪儿：stand 两手垂在两边；peek 两手往下扒着一道边（加入那页，人扒在卡片上沿）；cheer 两手举过头顶、张着嘴乐（到顶了）；
 * climbL、climbR 两手一上一下抓着头顶的一根面条（派对夜的记分板），左手在上、右手在上，换着画就是在往上爬。
 * 中心是身子的中心，身子半径 24。
 */
export type Pose = 'stand' | 'peek' | 'cheer' | 'climbL' | 'climbR';
export const HAND_AT: Record<Pose, readonly [number, number]> = { stand: [44, -4], peek: [39, 17], cheer: [36, -47], climbL: [2, -45], climbR: [2, -45] };
/** 胳膊弯的那一下在哪。 */
const ELBOW: Record<Pose, readonly [number, number]> = { stand: [38, -30], peek: [38, -18], cheer: [47, -12], climbL: [36, -26], climbR: [36, -26] };
/** 一上一下抓着的时候，上面那只手比下面那只高多少（一半）。 */
const REACH = 8;

export function drawLook(canvas: HTMLCanvasElement, look: Look, color: string, pose: Pose = 'stand'): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  // 两只手套连描边伸出去 2.4 个半径，画布两边正好放得下
  const R = W * 0.2;
  ctx.translate(W / 2, H * 0.6);
  ctx.scale(R / 24, R / 24);
  const circle = (x: number, y: number, r: number, fill: string): void => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fill();
  };
  // 手套和短胳膊
  const [hx, hy0] = HAND_AT[pose];
  const [ex0, ey0] = ELBOW[pose];
  const up = pose === 'climbL' ? -1 : pose === 'climbR' ? 1 : 0;
  ctx.lineCap = 'round';
  for (const [side, glove] of [
    [-1, GLOVES[0]],
    [1, GLOVES[1]],
  ] as const) {
    const hy = up ? hy0 - side * up * REACH : hy0;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.moveTo(side * 14, -8);
    ctx.quadraticCurveTo(side * ex0, ey0, side * hx, hy);
    ctx.stroke();
    ctx.strokeStyle = ARM_COLORS[look.arms] ?? ARM_COLORS.noodle;
    ctx.lineWidth = 10;
    ctx.stroke();
    circle(side * hx, hy, 12.5, OUTLINE);
    circle(side * hx, hy, 10, glove);
  }
  circle(0, 0, 26.5, OUTLINE);
  circle(0, 0, 24, color);
  ctx.fillStyle = 'rgba(255,255,255,.4)';
  ctx.beginPath();
  ctx.ellipse(-7, -10, 9, 5, 0, 0, 7);
  ctx.fill();
  circle(-14, 4, 4.2, 'rgba(240,90,110,.35)');
  circle(14, 4, 4.2, 'rgba(240,90,110,.35)');
  // 眼睛
  const eyeY = -4;
  const big = look.eyes === 'big';
  for (const side of [-1, 1]) {
    const ex = side * 8;
    if (look.eyes === 'happy' || (look.eyes === 'wink' && side === 1)) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(ex - 5, eyeY + 1);
      ctx.quadraticCurveTo(ex, eyeY - 5, ex + 5, eyeY + 1);
      ctx.stroke();
      continue;
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, big ? 7 : 5.5, big ? 7.5 : 6, 0, 0, 7);
    ctx.fill();
    circle(ex, eyeY, big ? 3.6 : 3, INK);
    circle(ex - 1, eyeY - 1, 1.1, '#fff');
    if (look.eyes === 'sleepy') {
      ctx.fillStyle = color;
      ctx.fillRect(ex - 7.5, eyeY - 8, 15, 6.5);
    }
  }
  // 嘴
  if (pose === 'cheer') {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(-7, 7.5);
    ctx.quadraticCurveTo(0, 9.5, 7, 7.5);
    ctx.quadraticCurveTo(5.5, 16, 0, 16);
    ctx.quadraticCurveTo(-5.5, 16, -7, 7.5);
    ctx.fill();
    ctx.fillStyle = '#ff7d8e';
    ctx.beginPath();
    ctx.ellipse(0, 13.6, 3.6, 1.9, 0, 0, 7);
    ctx.fill();
  } else {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-5, 9);
    ctx.quadraticCurveTo(0, 12.5, 5, 9);
    ctx.stroke();
  }
  // 脸上的小东西
  drawExtras(ctx, look, circle);
  // 眼镜
  ctx.lineWidth = 2.2;
  if (look.glasses === 'round') {
    ctx.strokeStyle = INK;
    for (const ex of [-8, 8]) {
      ctx.beginPath();
      ctx.arc(ex, eyeY, 8, 0, 7);
      ctx.stroke();
    }
  } else if (look.glasses === 'shades') {
    // 镜片盖得住整个眼睛（图画大了，底下露一条眼白），中间一道梁
    ctx.fillStyle = INK;
    for (const x of [-16.5, 1.5]) {
      ctx.beginPath();
      ctx.roundRect(x, eyeY - 7, 15, 14.4, 4.5);
      ctx.fill();
    }
    ctx.fillRect(-3, eyeY - 4.5, 6, 3);
    ctx.fillStyle = 'rgba(255,255,255,.28)';
    for (const x of [-13.5, 4.5]) {
      ctx.beginPath();
      ctx.roundRect(x, eyeY - 4.8, 5, 2.4, 1.2);
      ctx.fill();
    }
  } else if (look.glasses === 'monocle') {
    ctx.strokeStyle = '#f8c56d';
    ctx.beginPath();
    ctx.arc(8, eyeY, 8.5, 0, 7);
    ctx.stroke();
  } else if (look.glasses === 'star') {
    ctx.strokeStyle = '#f28ca6';
    ctx.lineWidth = 2;
    for (const ex of [-8, 8]) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 ? 4.5 : 9.5;
        ctx.lineTo(ex + Math.cos(a) * r, eyeY + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.stroke();
    }
  } else {
    // 红包扭蛋机（11-25）里扭出来的
    drawGachaGlasses(canvasPen(ctx), look.glasses, eyeY);
  }
  // 帽子
  const top = -24;
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = OUTLINE;
  const dome = (fill: string, y: number): void => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(0, y, 22, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  switch (look.hat) {
    case 'knob':
      dome('#2b2f5c', top + 12);
      ctx.strokeStyle = '#f8c56d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-21, top + 12);
      ctx.lineTo(21, top + 12);
      ctx.stroke();
      circle(0, top - 10, 4, '#e8413c');
      break;
    case 'chef':
      for (const [x, y, r] of [
        [-10, top - 12, 9],
        [10, top - 12, 9],
        [0, top - 18, 11],
      ] as const) {
        circle(x, y, r + 2.5, OUTLINE);
      }
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.roundRect(-15.5, top - 4.5, 31, 14, 4);
      ctx.fill();
      for (const [x, y, r] of [
        [-10, top - 12, 9],
        [10, top - 12, 9],
        [0, top - 18, 11],
      ] as const) circle(x, y, r, '#fff');
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.roundRect(-13, top - 2, 26, 10, 3);
      ctx.fill();
      break;
    case 'bow':
      ctx.fillStyle = '#e8413c';
      for (const dir of [0, 1]) {
        ctx.beginPath();
        ctx.moveTo(12, top + 6);
        ctx.lineTo(dir ? 24 : 0, top + 1);
        ctx.lineTo(12, top - 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      circle(12, top, 3.5, '#ffd166');
      break;
    case 'crown':
      ctx.fillStyle = '#f8c56d';
      ctx.beginPath();
      ctx.moveTo(-14, top + 6);
      ctx.lineTo(-14, top - 10);
      ctx.lineTo(-7, top - 2);
      ctx.lineTo(0, top - 14);
      ctx.lineTo(7, top - 2);
      ctx.lineTo(14, top - 10);
      ctx.lineTo(14, top + 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      circle(-7, top + 1, 2, '#e8413c');
      circle(7, top + 1, 2, '#63b3ed');
      circle(0, top - 4, 2, '#9bcf83');
      break;
    case 'ears':
      for (const s of [-1, 1]) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(s * 8, top + 6);
        ctx.lineTo(s * 20, top - 12);
        ctx.lineTo(s * 22, top + 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f6a5b5';
        ctx.beginPath();
        ctx.moveTo(s * 11, top + 5);
        ctx.lineTo(s * 18, top - 6);
        ctx.lineTo(s * 19, top + 7);
        ctx.closePath();
        ctx.fill();
      }
      break;
    case 'bun':
      ctx.fillStyle = '#3a2a2a';
      ctx.beginPath();
      ctx.arc(0, top + 10, 22, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      circle(0, top - 8, 11, OUTLINE);
      circle(0, top - 8, 9, '#3a2a2a');
      break;
    case 'beanie':
      dome('#5a6ad8', top + 10);
      ctx.fillStyle = '#4553b8';
      ctx.beginPath();
      ctx.roundRect(-22, top + 6, 44, 7, 3);
      ctx.fill();
      ctx.stroke();
      circle(0, top - 13, 7.5, OUTLINE);
      circle(0, top - 13, 5.5, '#fff6e9');
      break;
    case 'halo':
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(0, top - 12, 15, 5, 0, 0, 7);
      ctx.stroke();
      break;
    default:
      // 红包扭蛋机（11-25）里扭出来的
      drawGachaHat(canvasPen(ctx), look.hat, top);
      break;
  }
  ctx.restore();
}

function drawExtras(ctx: CanvasRenderingContext2D, look: Look, circle: (x: number, y: number, r: number, fill: string) => void): void {
  switch (look.face) {
    case 'mustache':
      ctx.fillStyle = '#3a2a2a';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, 4);
        ctx.quadraticCurveTo(s * 5, 0.5, s * 10, 4.5);
        ctx.quadraticCurveTo(s * 12.5, 7.5, s * 9, 8);
        ctx.quadraticCurveTo(s * 6, 6, 0, 7);
        ctx.closePath();
        ctx.fill();
      }
      break;
    case 'freckles':
      for (const s of [-1, 1]) {
        for (const [x, y] of [
          [12, 6],
          [15.5, 8.5],
          [10.5, 9.5],
          [16, 4.5],
        ] as const) circle(s * x, y, 1.2, 'rgba(154,90,58,.75)');
      }
      break;
    case 'bandage':
      ctx.save();
      ctx.translate(12, 7);
      ctx.rotate(0.45);
      ctx.fillStyle = '#f3d0a0';
      ctx.strokeStyle = '#b08a60';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.rect(-8, -3, 16, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fbe6c8';
      ctx.fillRect(-3, -2.4, 6, 4.8);
      circle(-5.5, 0, 0.7, '#b08a60');
      circle(5.5, 0, 0.7, '#b08a60');
      ctx.restore();
      break;
    case 'beard':
      ctx.fillStyle = '#5a3a2a';
      ctx.beginPath();
      ctx.arc(0, 0, 23.5, 0.25, Math.PI - 0.25);
      ctx.arc(0, 3, 16, Math.PI - 0.45, 0.45, true);
      ctx.closePath();
      ctx.fill();
      break;
    default:
      // 红包扭蛋机（11-25）里扭出来的
      drawGachaFace(canvasPen(ctx), look.face);
      break;
  }
}
