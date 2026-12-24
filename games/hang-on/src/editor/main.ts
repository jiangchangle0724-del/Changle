/**
 * 关卡编辑器（11-26 做，12-22 换成 3.0）：/hang-on/editor/。画关、试玩、分享。
 * 画面就是游戏自己的 Stage（`still.ts` 给它一个停着的局面），所以搭出来什么样、玩起来就什么样；
 * 上面盖一块透明的 2D 画布，只画网格、选中的框、手指底下要放的那一样。试玩不换页，镜头滑过去接着玩（`play.ts`）。
 * 关在 `model.ts`（每一步改完收拾一遍，总是能玩）；几张纸在 `sheets.ts`；草稿和「我的关」存在这台设备上。
 */
import './editor.css';
import { sfx } from '../audio/sfx';
import { cleanCustom, CUSTOM_MATERIALS, decodeLevel, LIMITS, type CustomWorld } from '../custom';
import { langButton, onLang, pickLang, tr } from '../i18n';
import { cleanLook, DEFAULT_LOOK, type Look } from '../look';
import { PLAYER_COLORS } from '../physics/config';
import type { Level, Pt, Rect } from '../physics/level';
import { MATERIALS, WORLD_MATERIAL, worldOf } from '../render/art';
import { PAINTS, type Paint } from '../render/paints';
import { PLATES } from '../render/plates';
import { Stage } from '../render/stage';
import { h, reducedMotion } from '../ui/dom';
import { icon } from '../ui/icons';
import { mountRotation } from '../ui/rotate';
import { secondFinger } from '../ui/second-finger';
import { sheetHost, sheetOpen } from '../ui/sheet';
import { shot } from '../ui/shots';
import { boxOf, DRAG_TOOLS, duplicate, GRID, History, hit, move, place, remove, resizable, resize, restyle, room, ropeEnd, snap, spawnHasFloor, tidy, type Material, type Ref } from './model';
import { startPlay, warmUp, type Play } from './play';
import { openLevel, openMine, openNew, openShare, openWon, sizeName, store, type Desk } from './sheets';
import { Still } from './still';
import { TEMPLATES } from './templates';
import { toolArt } from './tool-art';
import { GROUPS, LIST_TEXT, MAT_TEXT, PICKS, WORLD_TEXT, type Pick } from './words';

// 在哪儿连按两下都不放大；iPhone 只在有人听点击的地方附近看 touch-action
document.documentElement.addEventListener('click', () => {});
secondFinger();

// 老一点的 Safari 画布没有圆角框：画方的
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x: number, y: number, w: number, t: number) { this.rect(x, y, w, t); };

const $ = <T extends HTMLElement>(id: string): T => {
  const e = document.getElementById(id);
  if (!e) throw new Error(`#${id} missing`);
  return e as T;
};
const frameEl = $('frame');
sheetHost(frameEl);
const touchy = matchMedia('(hover: none), (pointer: coarse)').matches;
document.documentElement.lang = tr('zh-CN', 'en');
document.title = tr('抓紧了 · 自己做一关', 'Hang On · Make a level');

// ---------------------------------------------------------------- 状态

const DRAFT = 'hang-on:editor:draft';
const nameless = (): string => tr('我的关', 'My level');
const fresh = (): Level => {
  const l = (TEMPLATES[0] as (typeof TEMPLATES)[number]).make();
  return { ...l, name: { zh: nameless(), en: nameless() } };
};
/** 开页面：链接里带码就开那一关，没有就接着上次的草稿，再没有就新的。 */
async function firstLevel(): Promise<Level> {
  const code = location.hash.slice(1);
  const linked = code ? await decodeLevel(code) : null;
  if (linked) return tidy({ ...linked, id: 'custom-draft' });
  return cleanCustom(store.get<unknown>(DRAFT), 'custom-draft') ?? fresh();
}

const homeMaterial = (world: string | undefined): Material => (WORLD_MATERIAL[worldOf(world)] as Material | undefined) ?? 'wood';
const hist = { now: new History(await firstLevel()) };
let pick: Pick = PICKS[0] as Pick;
let material: Material = homeMaterial(hist.now.level.world);
let sel: Ref | null = null;
/** 正在拖的时候的样子（松手才进撤销）。 */
let preview: Level | null = null;
const level = (): Level => preview ?? hist.now.level;

/** 画面跟不跟得上：关变了，下一帧重做台子。 */
let stale = false;
let dirty = true;
let play: Play | null = null;

function commit(next: Level, ref: Ref | null = sel): void {
  hist.now.push(next);
  after(ref);
}
function after(ref: Ref | null = sel): void {
  // 地址里还带着刚打开、刚分享的那一版：改过了就去掉，刷新时接着草稿，不回到老的
  if (location.hash.length > 1) history.replaceState(history.state, '', location.pathname + location.search);
  preview = null;
  sel = ref && boxOf(hist.now.level, ref) ? ref : null;
  store.set(DRAFT, hist.now.level);
  stale = true;
  renderUi();
}

// ---------------------------------------------------------------- 画面

const stageCanvas = $<HTMLCanvasElement>('stage');
const stage = await Stage.create(stageCanvas, { plates: PLATES, compact: touchy });
const still = new Still(hist.now.level);
/** 自己的样子站在出生点上。 */
const look = ((): Look => {
  try {
    const v = localStorage.getItem('hang-on:look');
    return v ? cleanLook(JSON.parse(v)) : DEFAULT_LOOK;
  } catch {
    return DEFAULT_LOOK;
  }
})();
// 编辑的时候名字写在牌子上（缩小了也看得清），画面里不写
const dress = (name: string): void => stage.setPlayerStyle(0, { name, color: PLAYER_COLORS[0] as string, look });
dress('');
stage.setLevel(hist.now.level);

const canvas = $<HTMLCanvasElement>('ed');
const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
let W = 1;
let H = 1;
let dpr = 1;
interface View {
  cx: number;
  cy: number;
  z: number;
}
const view: View = { cx: 1280, cy: 360, z: 0.4 };
/** 正往哪儿滑（看全、试玩回来）；手一动就停。 */
let glide: View | null = null;

function sizeCanvas(): void {
  W = Math.max(1, canvas.clientWidth || frameEl.clientWidth);
  H = Math.max(1, canvas.clientHeight || frameEl.clientHeight);
  dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  dirty = true;
}
/** 没被工具占着的那一块（画面上的像素）。 */
function clear(): { l: number; t: number; r: number; b: number } {
  const f = frameEl.getBoundingClientRect();
  const t = tools.getBoundingClientRect();
  const p = top.getBoundingClientRect();
  const upright = f.height > f.width;
  return { l: upright ? 10 : t.right - f.left + 12, t: p.bottom - f.top + 14, r: f.width - 14, b: upright ? t.top - f.top - 84 : f.height - 70 };
}
/** 整关正好放进没被占着的那一块。 */
function whole(): View {
  const l = hist.now.level;
  const s = clear();
  const w = Math.max(120, s.r - s.l);
  const t = Math.max(120, s.b - s.t);
  const z = Math.min(w / (l.w + 60), t / (l.h + 120));
  return { z, cx: l.w / 2 + (W / 2 - (s.l + w / 2)) / z, cy: (l.h + 60) / 2 + (H / 2 - (s.t + t / 2)) / z };
}
/** 刚打开的时候：竖着的手机上整关只有一小条，看不清也点不准，先看出生点那一头，放大到高度正好。 */
function opening(): View {
  const v = whole();
  if (H <= W) return v;
  const l = hist.now.level;
  const s = clear();
  const z = Math.min((s.b - s.t) / (l.h + 120), 0.5);
  if (z <= v.z) return v;
  const half = (s.r - s.l) / 2 / z;
  return { ...v, z, cx: Math.max(half - 30, Math.min(l.w - half + 30, l.spawn.x + half * 0.7)), cy: (l.h + 60) / 2 + (H / 2 - (s.t + s.b) / 2) / z };
}
function fit(now = false, to: () => View = whole): void {
  const v = to();
  if (now || reducedMotion()) {
    Object.assign(view, v);
    glide = null;
  } else glide = v;
  dirty = true;
}
const toWorld = (sx: number, sy: number): Pt => ({ x: (sx - W / 2) / view.z + view.cx, y: (sy - H / 2) / view.z + view.cy });
const toScreen = (p: Pt): Pt => ({ x: (p.x - view.cx) * view.z + W / 2, y: (p.y - view.cy) * view.z + H / 2 });
/** 别把整关拖没了：镜头中间最远到关外面一点。 */
function leash(): void {
  const l = hist.now.level;
  view.cx = Math.max(-80, Math.min(l.w + 80, view.cx));
  view.cy = Math.max(-120, Math.min(l.h + 160, view.cy));
}

let last = performance.now();
let odd = false;
function loop(now: number): void {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000);
  if (play) {
    last = now;
    play.frame(dt);
    return;
  }
  // 没在动手的时候半速画就够了：远景的光在飘，电脑不用转得呼呼响
  odd = !odd;
  if (odd && !dirty && !stale && !glide && !action) return;
  last = now;
  if (glide) {
    const k = Math.min(1, dt * 9);
    view.cx += (glide.cx - view.cx) * k;
    view.cy += (glide.cy - view.cy) * k;
    view.z *= (glide.z / view.z) ** k;
    if (Math.abs(glide.cx - view.cx) < 1 && Math.abs(glide.cy - view.cy) < 1 && Math.abs(glide.z / view.z - 1) < 0.004) {
      Object.assign(view, glide);
      glide = null;
    }
    dirty = true;
  }
  if (stale) {
    stale = false;
    dirty = true;
    still.set(level());
    stage.setLevel(level(), true);
  }
  still.time += dt;
  stage.cam.x = view.cx;
  stage.cam.y = view.cy;
  stage.cam.z = view.z;
  stage.draw(still, dt);
  if (dirty || sel) draw(now);
  dirty = false;
}

// ---------------------------------------------------------------- 盖在上面的：网格、框、要放的那一样

const SUN = '#ffd23f';
const INK = '#2a1f3a';
const PAPER = '#fff6e6';

/** 一块小牌子：墨底奶油字。 */
function tag(text: string, x: number, y: number, bg = 'rgba(30,20,46,.78)', fg = PAPER): void {
  const px = 1 / view.z;
  ctx.font = `800 ${13 * px}px HO, "PingFang SC", "Noto Sans SC", system-ui, sans-serif`;
  const w = ctx.measureText(text).width + 16 * px;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 11 * px, w, 22 * px, 11 * px);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5 * px);
}

function draw(now: number): void {
  const l = level();
  const z = view.z;
  const px = 1 / z;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (W / 2 - view.cx * z), dpr * (H / 2 - view.cy * z));
  const a = toWorld(0, 0);
  const b = toWorld(W, H);
  // 关外面压暗，一眼看得出边在哪
  ctx.fillStyle = 'rgba(24,14,38,.5)';
  ctx.beginPath();
  ctx.rect(a.x, a.y, b.x - a.x, b.y - a.y);
  ctx.rect(0, 0, l.w, l.h);
  ctx.fill('evenodd');
  // 网格：放大了一格 20，平时 40，每 200 重一点
  const lines = (step: number, alpha: number): void => {
    ctx.beginPath();
    for (let x = Math.max(0, Math.ceil(a.x / step) * step); x <= Math.min(l.w, b.x); x += step) {
      ctx.moveTo(x, Math.max(0, a.y));
      ctx.lineTo(x, Math.min(l.h, b.y));
    }
    for (let y = Math.max(0, Math.ceil(a.y / step) * step); y <= Math.min(l.h, b.y); y += step) {
      ctx.moveTo(Math.max(0, a.x), y);
      ctx.lineTo(Math.min(l.w, b.x), y);
    }
    ctx.strokeStyle = `rgba(255,246,230,${alpha})`;
    ctx.lineWidth = px;
    ctx.stroke();
  };
  const busy = !!action && action.kind !== 'pan' && action.kind !== 'pinch';
  if (z * GRID >= 11) lines(GRID, busy ? 0.1 : 0.05);
  if (z * 40 >= 9) lines(40, busy ? 0.12 : 0.07);
  lines(200, busy ? 0.2 : 0.13);
  // 电视上一屏一屏的边
  ctx.setLineDash([12 * px, 9 * px]);
  ctx.beginPath();
  for (let x = 1280; x < l.w; x += 1280) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, l.h);
  }
  for (let y = 720; y < l.h; y += 720) {
    ctx.moveTo(0, y);
    ctx.lineTo(l.w, y);
  }
  ctx.strokeStyle = 'rgba(255,246,230,.34)';
  ctx.lineWidth = 1.5 * px;
  ctx.stroke();
  // 掉到这儿算摔
  ctx.beginPath();
  ctx.moveTo(0, l.deathY);
  ctx.lineTo(l.w, l.deathY);
  ctx.strokeStyle = '#ff6f61';
  ctx.lineWidth = 3 * px;
  ctx.stroke();
  ctx.setLineDash([]);
  tag(tr('掉到这儿算摔', 'Below this is a fall'), Math.max(70 * px, Math.min(l.w - 70 * px, view.cx)), l.deathY, '#ff6f61', INK);
  ctx.strokeStyle = 'rgba(255,246,230,.55)';
  ctx.lineWidth = 2.5 * px;
  ctx.strokeRect(0, 0, l.w, l.h);
  // 终点多大一块（旗子是画面里的）
  const g = l.goal;
  ctx.setLineDash([8 * px, 7 * px]);
  ctx.strokeStyle = SUN;
  ctx.lineWidth = 2.5 * px;
  ctx.beginPath();
  ctx.roundRect(g.x, g.y, g.w, g.h, 12 * px);
  ctx.stroke();
  ctx.setLineDash([]);
  if (sel?.list !== 'goal') tag(tr('终点', 'Goal'), g.x + g.w / 2, g.y - 16 * px);
  if (sel?.list !== 'spawn') tag(tr('出生点', 'Start'), l.spawn.x, l.spawn.y - 30 - 16 * px);

  if (action?.kind === 'draw') ghost(dragBox(action.start, action.now, action.pick), true);
  else if (over && !action && !touchy) {
    if (hover) {
      const r = boxOf(l, hover);
      if (r) frame(r, pick.id === 'erase' ? '#ff6f61' : PAPER, 2.5, 0, now);
    } else if (pick.tool !== 'select' && pick.tool !== 'erase') ghost(spot(over, pick), false);
  }
  if (sel) {
    const r = boxOf(l, sel);
    if (r) {
      frame(r, SUN, 3, 5, now);
      const s = (touchy ? 9 : 7) * px;
      for (const q of handles(l, sel)) {
        ctx.beginPath();
        ctx.arc(q.x, q.y, s, 0, Math.PI * 2);
        ctx.fillStyle = PAPER;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3 * px;
        ctx.stroke();
      }
    }
  }
  placeSel();
}

/** 虚线框：慢慢走的蚂蚁线，墨边垫底，什么颜色上都看得清。 */
function frame(r: Rect, color: string, width: number, out: number, now: number): void {
  const px = 1 / view.z;
  const o = out * px;
  ctx.beginPath();
  ctx.roundRect(r.x - o, r.y - o, r.w + 2 * o, r.h + 2 * o, 7 * px);
  ctx.strokeStyle = INK;
  ctx.lineWidth = (width + 2.6) * px;
  ctx.stroke();
  ctx.setLineDash([11 * px, 7 * px]);
  ctx.lineDashOffset = reducedMotion() ? 0 : (-now / 46) * px;
  ctx.strokeStyle = color;
  ctx.lineWidth = width * px;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
}
/** 要放的那一样：影子和多大。 */
function ghost(r: Rect, solid: boolean): void {
  const px = 1 / view.z;
  const m = pick.tool === 'rect' || pick.tool === 'peg' || pick.tool === 'cookie' || pick.tool === 'crate' ? MATERIALS[material]?.base : pick.hazard ? { spike: '#d3dbe6', hot: '#ff6a3d', zap: '#ffd23f' }[pick.hazard] : SUN;
  ctx.globalAlpha = solid ? 0.62 : 0.34;
  ctx.beginPath();
  if (pick.tool === 'boulder' || pick.tool === 'spawn') ctx.arc(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, 0, Math.PI * 2);
  else ctx.roundRect(r.x, r.y, r.w, r.h, 8 * px);
  ctx.fillStyle = m ?? SUN;
  ctx.fill();
  ctx.globalAlpha = solid ? 1 : 0.8;
  ctx.strokeStyle = solid ? SUN : PAPER;
  ctx.lineWidth = (solid ? 3 : 2) * px;
  ctx.stroke();
  ctx.globalAlpha = 1;
  if (solid) tag(`${r.w} × ${r.h}`, r.x + r.w / 2, r.y - 17 * px, SUN, INK);
}
/** 能拉的圆点：四个角；绳子底下一个、大石头右边一个。 */
function handles(l: Level, ref: Ref): Pt[] {
  if (ref.list === 'ropes') return [ropeEnd(l, ref.i)];
  if (ref.list === 'boulders') {
    const b = l.boulders?.[ref.i];
    return b ? [{ x: b.x + (b.r ?? 56), y: b.y }] : [];
  }
  const r = resizable(ref) ? boxOf(l, ref) : null;
  if (!r) return [];
  // 小的东西圆点往外让一点，不然四个点把它整个盖住了
  const o = Math.max(0, (touchy ? 15 : 8) - Math.min(r.w, r.h) * view.z * 0.25) / view.z;
  return [{ x: r.x - o, y: r.y - o }, { x: r.x + r.w + o, y: r.y - o }, { x: r.x + r.w + o, y: r.y + r.h + o }, { x: r.x - o, y: r.y + r.h + o }];
}

// ---------------------------------------------------------------- 点

type Action =
  | { kind: 'pan'; sx: number; sy: number; cx: number; cy: number }
  | { kind: 'move'; ref: Ref; start: Pt; base: Level; moved: boolean }
  | { kind: 'resize'; ref: Ref; corner: number; base: Level }
  | { kind: 'draw'; pick: Pick; start: Pt; now: Pt }
  | { kind: 'tap'; pick: Pick; now: Pt }
  | { kind: 'pinch'; d0: number; z0: number; w0: Pt };
let action: Action | null = null;
const pointers = new Map<number, Pt>();
let spaceDown = false;
/** 鼠标在哪儿（世界里）、底下是哪一样。 */
let over: Pt | null = null;
let hover: Ref | null = null;

const local = (e: PointerEvent | WheelEvent): Pt => {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
};
const SPOT: Partial<Record<Pick['tool'], [number, number]>> = { rect: [240, 40], spring: [90, 120], cookie: [140, 24], spike: [120, 24], goal: [120, 160], peg: [40, 16], crate: [80, 80], boulder: [112, 112], spawn: [48, 48], checkpoint: [32, 80], rope: [16, 176] };
/** 在这儿点一下会放多大一块、放在哪儿（对齐网格）。 */
function spot(p: Pt, k: Pick): Rect {
  const [w, t] = SPOT[k.tool] ?? [40, 40];
  const x = snap(p.x);
  const y = snap(p.y);
  if (k.tool === 'rope') return { x: x - 8, y, w, h: t };
  if (k.tool === 'checkpoint') return { x: x - 16, y: y - 56, w, h: t };
  if (DRAG_TOOLS.includes(k.tool) && k.tool !== 'goal') return { x: snap(p.x - w / 2), y: snap(p.y - t / 2), w, h: t };
  return { x: x - w / 2, y: y - t / 2, w, h: t };
}
/** 拖出来的框；点一下（几乎没拖）给一块默认大小的。 */
function dragBox(a: Pt, b: Pt, k: Pick): Rect {
  if (Math.hypot(b.x - a.x, b.y - a.y) * view.z < 10) return spot(a, k);
  // 最小多大和 model.ts 的 place 一样：看着多大，放下就多大
  const min = k.tool === 'spike' ? GRID : k.tool === 'goal' ? 80 : 40;
  const x0 = snap(Math.min(a.x, b.x));
  const y0 = snap(Math.min(a.y, b.y));
  return { x: x0, y: y0, w: Math.max(min, snap(Math.max(a.x, b.x)) - x0), h: Math.max(min, snap(Math.max(a.y, b.y)) - y0) };
}
function handleAt(p: Pt): number {
  if (!sel) return -1;
  const reach = touchy ? 24 : 13;
  return handles(hist.now.level, sel).findIndex((q) => {
    const s = toScreen(q);
    return Math.hypot(s.x - p.x, s.y - p.y) <= reach;
  });
}
const slack = (): number => (touchy ? 14 : 6) / view.z;

canvas.addEventListener('pointerdown', (e) => {
  if (sheetOpen()) return;
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    // 脚本点的没有这根手指
  }
  (document.activeElement as HTMLElement | null)?.blur?.();
  glide = null;
  const p = local(e);
  pointers.set(e.pointerId, p);
  dirty = true;
  if (pointers.size === 2) {
    // 两根手指：缩放、挪画面，正在做的不算
    if (preview) stale = true;
    preview = null;
    const [a, b] = [...pointers.values()] as [Pt, Pt];
    action = { kind: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: view.z, w0: toWorld((a.x + b.x) / 2, (a.y + b.y) / 2) };
    return;
  }
  if (pointers.size > 2) return;
  const pan = (): void => void (action = { kind: 'pan', sx: p.x, sy: p.y, cx: view.cx, cy: view.cy });
  if (spaceDown || e.button === 1 || e.button === 2) return pan();
  const w = toWorld(p.x, p.y);
  // 选中的那样，圆点总是拉得动（不管手里是什么工具）
  const corner = handleAt(p);
  if (corner >= 0 && sel) {
    action = { kind: 'resize', ref: sel, corner, base: hist.now.level };
    return;
  }
  if (pick.tool === 'select') {
    const q = hit(hist.now.level, w, slack());
    choose(q);
    if (q) action = { kind: 'move', ref: q, start: w, base: hist.now.level, moved: false };
    else pan();
    return;
  }
  if (pick.tool === 'erase') {
    const q = hit(hist.now.level, w, slack());
    if (q && (q.list === 'spawn' || q.list === 'goal')) say(tr('出生点和终点擦不掉，只能挪', 'The start and the goal can only be moved'));
    else if (q) {
      const r = boxOf(hist.now.level, q);
      if (r) stage.pop(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h);
      sfx.tick();
      commit(remove(hist.now.level, q), null);
    }
    return;
  }
  // 按在刚放好、还选着的那样上：是要挪它
  const mine = sel && hit(hist.now.level, w, 0);
  if (sel && mine && mine.list === sel.list && ('i' in mine ? mine.i : 0) === ('i' in sel ? sel.i : 0)) {
    action = { kind: 'move', ref: sel, start: w, base: hist.now.level, moved: false };
    return;
  }
  sel = null;
  action = DRAG_TOOLS.includes(pick.tool) ? { kind: 'draw', pick, start: w, now: w } : { kind: 'tap', pick, now: w };
});

canvas.addEventListener('pointermove', (e) => {
  const p = local(e);
  if (e.pointerType === 'mouse' && !action) aimAt(p);
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, p);
  if (!action) return;
  dirty = true;
  if (action.kind === 'pinch') {
    if (pointers.size < 2) return;
    const [a, b] = [...pointers.values()] as [Pt, Pt];
    const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    view.z = Math.min(3, Math.max(0.08, (action.z0 * d) / action.d0));
    // 两根手指中间那一点一直对着原来那个地方
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    view.cx = action.w0.x - (mid.x - W / 2) / view.z;
    view.cy = action.w0.y - (mid.y - H / 2) / view.z;
    leash();
  } else if (action.kind === 'pan') {
    view.cx = action.cx - (p.x - action.sx) / view.z;
    view.cy = action.cy - (p.y - action.sy) / view.z;
    leash();
  } else if (action.kind === 'move') {
    const w = toWorld(p.x, p.y);
    const dx = w.x - action.start.x;
    const dy = w.y - action.start.y;
    if (Math.hypot(dx, dy) * view.z >= 4) action.moved = true;
    if (action.moved) show(move(action.base, action.ref, dx, dy));
  } else if (action.kind === 'resize') show(resize(action.base, action.ref, action.corner, toWorld(p.x, p.y)));
  else action.now = toWorld(p.x, p.y);
});
/** 拖着的时候真的样子跟着手走；和上一格一样就不重做。 */
let shown = '';
function show(next: Level): void {
  const key = JSON.stringify(next);
  if (key === shown) return;
  shown = key;
  preview = next;
  stale = true;
}

function endPointer(e: PointerEvent, cancel: boolean): void {
  if (!pointers.delete(e.pointerId)) return;
  const a = action;
  if (!a) return;
  dirty = true;
  shown = '';
  if (a.kind === 'pinch') {
    if (pointers.size < 2) action = null;
    return;
  }
  action = null;
  if (cancel) {
    if (preview) stale = true;
    preview = null;
    return;
  }
  if (a.kind === 'move' || a.kind === 'resize') {
    const next = preview;
    if (next) commit(next, a.ref);
    else renderUi();
  } else if (a.kind === 'draw' || a.kind === 'tap') {
    const r = a.kind === 'draw' ? dragBox(a.start, a.now, a.pick) : null;
    const from = r ? { x: r.x, y: r.y } : a.now;
    const to = r ? { x: r.x + r.w, y: r.y + r.h } : a.now;
    const res = place(hist.now.level, a.pick.tool, from, to, { material, hazard: a.pick.hazard ?? 'spike' });
    if (!res.ref) return full(a.pick);
    commit(res.level, res.ref);
    const b = boxOf(hist.now.level, res.ref);
    if (b) stage.pop(b.x + b.w / 2, b.y + b.h / 2, b.w, b.h);
    sfx.tick();
    used.add(a.pick.id);
    tip();
  }
}
canvas.addEventListener('pointerup', (e) => endPointer(e, false));
canvas.addEventListener('pointercancel', (e) => endPointer(e, true));
canvas.addEventListener('pointerleave', () => {
  over = null;
  hover = null;
  dirty = true;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
let slide = false;
let wheelAt = 0;
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    glide = null;
    const p = local(e);
    // 触控板两根手指滑是挪，捏和鼠标滚轮是缩放。滚轮一格跳一百上下，触控板一点一点来；一口气滑下来的算同一种
    const now = performance.now();
    if (e.ctrlKey || e.metaKey) slide = false;
    else if (now - wheelAt > 240) slide = e.deltaMode === 0 && (e.deltaX !== 0 || Math.abs(e.deltaY) < 50);
    wheelAt = now;
    if (slide) {
      view.cx += e.deltaX / view.z;
      view.cy += e.deltaY / view.z;
    } else {
      const before = toWorld(p.x, p.y);
      view.z = Math.min(3, Math.max(0.08, view.z * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))));
      view.cx = before.x - (p.x - W / 2) / view.z;
      view.cy = before.y - (p.y - H / 2) / view.z;
    }
    leash();
    dirty = true;
  },
  { passive: false },
);
/** 鼠标挪到哪儿：底下是什么、手形换不换。 */
function aimAt(p: Pt): void {
  over = toWorld(p.x, p.y);
  const near = pick.tool === 'select' || pick.tool === 'erase' ? hit(hist.now.level, over, slack()) : null;
  hover = near;
  const grip = handleAt(p) >= 0;
  canvas.style.cursor = grip ? 'nwse-resize' : spaceDown ? 'grab' : pick.tool === 'select' ? (near ? 'move' : 'grab') : pick.tool === 'erase' ? 'pointer' : 'crosshair';
  dirty = true;
}
/** 这样放满了。 */
function full(k: Pick): void {
  say(tr(`${k.zh}放满了，擦掉几个再放`, `No room for another ${k.en.toLowerCase()}. Erase one first`));
}

// ---------------------------------------------------------------- 键盘

addEventListener('keydown', (e) => {
  if (play || sheetOpen()) return;
  const mod = e.metaKey || e.ctrlKey;
  const key = e.key.toLowerCase();
  if (e.code === 'Space') spaceDown = true;
  else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) drop();
  else if (mod && key === 'z') step(e.shiftKey ? 'redo' : 'undo');
  else if (mod && key === 'y') step('redo');
  else if (mod && key === 'd') again();
  else if (e.key === 'Escape') {
    choose(null);
    setPick(PICKS[0] as Pick);
  } else if (e.key.startsWith('Arrow') && sel) {
    const d = { ArrowLeft: [-GRID, 0], ArrowRight: [GRID, 0], ArrowUp: [0, -GRID], ArrowDown: [0, GRID] }[e.key] ?? [0, 0];
    commit(move(hist.now.level, sel, d[0] as number, d[1] as number));
  } else return;
  e.preventDefault();
});
addEventListener('keyup', (e) => {
  if (e.code === 'Space') spaceDown = false;
});

function choose(ref: Ref | null): void {
  sel = ref;
  dirty = true;
  renderUi();
}
function step(way: 'undo' | 'redo'): void {
  if (!hist.now[way]()) return;
  sfx.tick();
  after();
}
function drop(): void {
  if (!sel || sel.list === 'spawn' || sel.list === 'goal') return;
  const r = boxOf(hist.now.level, sel);
  if (r) stage.pop(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h);
  sfx.tick();
  commit(remove(hist.now.level, sel), null);
}
function again(): void {
  if (!sel) return;
  const res = duplicate(hist.now.level, sel);
  if (!res.ref) return say(tr('放满了，擦掉几个再放', 'No room for more. Erase one first'));
  sfx.tick();
  commit(res.level, res.ref);
}

// ---------------------------------------------------------------- 工具、材料、顶上那一排

const ui = h('div', { class: 'ed-ui' });
const top = h('header', { class: 'ed-top' });
const tools = h('div', { class: 'ed-tools', id: 'tools', role: 'radiogroup' });
const picks = h('div', { class: 'ed-picks', id: 'picks', hidden: true });
const steps = h('div', { class: 'ed-steps' });
const tipEl = h('p', { class: 'ed-tip off', id: 'hint', role: 'status' });
const selBar = h('div', { class: 'ed-sel', id: 'selBar', hidden: true });
ui.append(selBar, tipEl, picks, tools, steps, top);
frameEl.append(ui);

const chip = h('button', { class: 'ed-level', id: 'levelBtn', click: () => void openLevel(desk) });
const undoBtn = h('button', { class: 'disc', id: 'undoBtn', click: () => step('undo') }, icon('undo'));
const redoBtn = h('button', { class: 'disc', id: 'redoBtn', click: () => step('redo') }, icon('again'));
const fitBtn = h('button', { class: 'disc', id: 'fitBtn', click: () => fit() }, icon('expand'));
steps.append(undoBtn, redoBtn, fitBtn);

function renderTop(): void {
  const word = (el: HTMLElement, zh: string, en: string): void => {
    const t = tr(zh, en);
    el.setAttribute('aria-label', t);
    el.title = t;
  };
  word(undoBtn, '撤销', 'Undo');
  word(redoBtn, '重做', 'Redo');
  word(fitBtn, '看整关', 'See it all');
  const lang = h('button', { class: 'disc', id: 'langBtn' });
  langButton(lang);
  const disc = (id: string, name: Parameters<typeof icon>[0], at: string, zh: string, en: string, click: () => void): HTMLElement => h('div', { class: `ic ${at}` }, h('button', { class: 'disc', id, label: tr(zh, en), title: tr(zh, en), click }, icon(name)), h('span', { text: tr(zh, en), aria: { hidden: 'true' } }));
  top.replaceChildren(
    h('a', { class: 'disc', id: 'homeBtn', href: '/hang-on/', label: tr('回游戏', 'Back to the game'), title: tr('回游戏', 'Back to the game') }, icon('home')),
    chip,
    h('span', { class: 'grow' }),
    disc('newBtn', 'plus', 'b', '新的', 'New', () => void openNew(desk)),
    disc('mineBtn', 'folder', 'c', '我的关', 'Mine', () => void openMine(desk)),
    disc('shareBtn', 'share', 'a', '分享', 'Share', () => void openShare(desk)),
    lang,
    h('button', { class: 'key sun', id: 'testBtn', click: () => void test() }, icon('play'), tr('试玩', 'Try it')),
  );
  $('testBtn').addEventListener('pointerenter', warmUp, { once: true });
  canvas.setAttribute('aria-label', tr('搭关卡的地方', 'The level you are building'));
  tools.setAttribute('aria-label', tr('工具', 'Tools'));
  tools.replaceChildren(
    h('div', { class: 'roll' }, ...GROUPS.flatMap((g) => [
      ...(g.zh ? [h('h3', { text: tr(g.zh, g.en) })] : []),
      h(
        'div',
        { class: 'grp' },
        ...g.picks.map((k) => h('button', { class: 'tool', role: 'radio', data: { tool: k.id }, title: tr(k.hintZh, k.hintEn), click: () => (sfx.tick(), setPick(k)) }, toolArt(k.id), h('span', { text: tr(k.zh, k.en) }))),
      ),
    ])),
  );
}
function setPick(k: Pick): void {
  if (k !== pick || k.tool !== 'select') sel = null;
  pick = k;
  hover = null;
  canvas.style.cursor = '';
  renderUi();
  tip();
}

/** 换了哪样工具、选中了什么：亮哪个、底下出哪一排材料、撤销按不按得动。 */
let chipWas = '';
function renderUi(): void {
  dirty = true;
  const l = hist.now.level;
  for (const b of tools.querySelectorAll<HTMLElement>('.tool')) {
    const k = PICKS.find((x) => x.id === b.dataset.tool) as Pick;
    b.setAttribute('aria-checked', String(k === pick));
    b.classList.toggle('full', !room(l, k.tool));
  }
  undoBtn.disabled = !hist.now.canUndo;
  redoBtn.disabled = !hist.now.canRedo;
  const world = (l.world ?? 'table') as CustomWorld;
  const line = `${pickLang(WORLD_TEXT[world])} · ${sizeName(l)}`;
  const key = [l.name?.zh, line].join();
  if (key !== chipWas) {
    chipWas = key;
    chip.setAttribute('aria-description', tr('这一关的名字和样子，点一下改', 'This level: tap to rename or change it'));
    chip.replaceChildren(shot('', world, false), h('span', { class: 'tx' }, h('b', { id: 'levelName', text: l.name?.zh ?? '' }), h('small', { text: line })), icon('pencil'));
  }
  renderPicks();
  renderSel();
  // 出生点底下空的：一开局就掉下去，这句一直挂着
  const bad = !spawnHasFloor(l);
  tipEl.classList.toggle('warn', bad);
  if (bad) {
    tipEl.textContent = tr('出生点底下没有台子，一开局就会掉下去', 'There is nothing under the start: everyone falls right away');
    tipEl.classList.remove('off');
  } else if (warned) tip();
  warned = bad;
}
let warned = false;

/** 用过的工具不再提示怎么用。 */
const used = new Set<string>();
let tipTimer: ReturnType<typeof setTimeout> | null = null;
function tip(): void {
  if (!spawnHasFloor(hist.now.level)) return;
  if (tipTimer) clearTimeout(tipTimer);
  if (used.has(pick.id)) return void tipEl.classList.add('off');
  tipEl.textContent = tr(pick.hintZh, pick.hintEn);
  tipEl.classList.remove('off');
  tipTimer = setTimeout(() => tipEl.classList.add('off'), 7000);
}

function pickedMaterial(): Material | null {
  if (!sel || (sel.list !== 'rects' && sel.list !== 'fading' && sel.list !== 'crates')) return null;
  return ((hist.now.level[sel.list]?.[sel.i] as { material?: Material } | undefined)?.material ?? null) as Material | null;
}
/** 底下那一排材料：台子、把手、箱子。选中了一样就改那一样。饼干就是饼干，不挑。 */
function renderPicks(): void {
  const mine = sel ? sel.list === 'rects' || sel.list === 'crates' : pick.tool === 'rect' || pick.tool === 'peg' || pick.tool === 'crate';
  picks.hidden = !mine;
  if (!mine) return;
  const current = pickedMaterial() ?? material;
  const row = h(
    'div',
    { class: 'roll', role: 'radiogroup', label: tr('材料', 'Material') },
    ...CUSTOM_MATERIALS.map((m) => {
      const st = MATERIALS[m];
      const url = m === 'noodle' ? undefined : PAINTS[m as Paint];
      return h(
        'button',
        {
          class: 'mat',
          role: 'radio',
          aria: { checked: String(m === current) },
          data: { mat: m },
          click: () => {
            sfx.tick();
            material = m;
            if (sel) commit(restyle(hist.now.level, sel, { material: m }));
            else renderPicks();
          },
        },
        h('i', { style: `background-color:${st?.base ?? '#999'};${url ? `--m:url("${url}")` : '--m:none'}` }),
        h('span', { text: pickLang(MAT_TEXT[m]) }),
      );
    }),
  );
  const x = picks.querySelector('.roll')?.scrollLeft ?? 0;
  picks.replaceChildren(h('div', {}, row));
  row.scrollLeft = x;
}

/** 选中的那样旁边的小条：叫什么、再来一个、删掉。 */
let selWas = '';
function renderSel(): void {
  selBar.hidden = !sel;
  if (!sel) {
    selWas = '';
    return;
  }
  const fixed = sel.list === 'spawn' || sel.list === 'goal';
  const kind = sel.list === 'hazards' ? PICKS.find((k) => k.hazard === hist.now.level.hazards?.[(sel as { i: number }).i]?.kind) : undefined;
  const name = kind ? tr(kind.zh, kind.en) : sel.list === 'rects' && hist.now.level.rects[sel.i]?.kind === 'peg' ? tr('把手', 'Handle') : pickLang(LIST_TEXT[sel.list]);
  const key = `${name}${fixed}${tr('zh', 'en')}`;
  if (key === selWas) return;
  selWas = key;
  selBar.replaceChildren(
    h('span', { text: name }),
    ...(fixed
      ? []
      : [h('button', { id: 'copyBtn', label: tr('再来一个', 'Another one'), title: tr('再来一个', 'Another one'), click: again }, toolArt('copy')), h('button', { id: 'delBtn', label: tr('删掉', 'Delete'), title: tr('删掉', 'Delete'), click: drop }, toolArt('bin'))]),
  );
  selBar.style.paddingRight = fixed ? '13px' : '';
}
/** 小条跟着那样东西走：放在上面，上面没地方就放底下，不出画面。 */
function placeSel(): void {
  const r = sel && !(action?.kind === 'move' && action.moved) && action?.kind !== 'resize' ? boxOf(level(), sel) : null;
  selBar.style.visibility = r ? '' : 'hidden';
  if (!r) return;
  const a = toScreen({ x: r.x, y: r.y });
  const b = toScreen({ x: r.x + r.w, y: r.y + r.h });
  const w = selBar.offsetWidth;
  const t = selBar.offsetHeight;
  const c = clear();
  const x = Math.max(c.l, Math.min(c.r - w, (a.x + b.x) / 2 - w / 2));
  const lift = sel?.list === 'spawn' ? 40 : 18;
  const y = a.y - t - lift > c.t ? a.y - t - lift : Math.min(c.b - t, b.y + 18);
  selBar.style.transform = `translate(${Math.round(x)}px, ${Math.round(Math.max(c.t, y))}px)`;
}

/** 底下冒一句，过一会儿自己没了。 */
let noteEl: HTMLElement | null = null;
function say(text: string): void {
  noteEl?.remove();
  const el = h('div', { class: 'note ed-note', role: 'status', text });
  noteEl = el;
  frameEl.append(el);
  setTimeout(() => el.remove(), 2600);
}

// ---------------------------------------------------------------- 几张纸要的

const desk: Desk = {
  level: () => hist.now.level,
  change: (next) => commit(next, sel),
  swap(next, said) {
    hist.now.push(tidy({ ...next, id: 'custom-draft' }));
    material = homeMaterial(hist.now.level.world);
    after(null);
    setPick(PICKS[0] as Pick);
    fit(false, opening);
    say(said);
  },
  // 换地方：照老地方默认材料搭的台子跟着换成新地方的
  setWorld(w) {
    const l = hist.now.level;
    const was = homeMaterial(l.world);
    const now = homeMaterial(w);
    const swap = <T extends { material?: string }>(xs: T[] | undefined): T[] | undefined => xs?.map((x) => (x.material === was ? { ...x, material: now } : x));
    if (material === was) material = now;
    commit(tidy({ ...l, world: w, rects: swap(l.rects) ?? [], ...(l.crates ? { crates: swap(l.crates) } : {}) } as Level));
  },
  setSize(w, t) {
    commit(tidy({ ...hist.now.level, w, h: t }));
    fit(false, opening);
  },
  play: () => void test(),
  picture() {
    const l = hist.now.level;
    still.set(l);
    stage.setLevel(l, true);
    return stage.shoot(still, { x: 0, y: 0, w: l.w, h: l.h });
  },
  say,
};

// ---------------------------------------------------------------- 试玩

const rotation = mountRotation(frameEl, () => {});
let starting = false;
async function test(): Promise<void> {
  if (play || starting) return;
  starting = true;
  const btn = $<HTMLButtonElement>('testBtn');
  btn.disabled = true;
  try {
    const back = { ...view };
    const p = await startPlay(stage, frameEl, hist.now.level, touchy, {
      back: () => finish(back),
      won: (r) => {
        const next = openWon(r, { again: () => p.restart(), back: () => finish(back), share: () => (finish(back), void openShare(desk)) });
        void next;
      },
    });
    dress(tr('我', 'Me'));
    // 手机锁着竖屏：和正式玩一样，整块画面转过来
    if (touchy) rotation.play();
    choose(null);
    play = p;
    last = performance.now();
  } catch (err) {
    console.error(err);
    say(tr('没打开，再点一次试试', 'That did not open. Try again'));
  } finally {
    starting = false;
    btn.disabled = false;
  }
}
/** 回去改：镜头从人身上滑回刚才看的地方。 */
function finish(to: View): void {
  if (!play) return;
  const cam = { cx: stage.cam.x, cy: stage.cam.y, z: stage.cam.z };
  play.stop();
  play = null;
  if (rotation.on) rotation.toggle();
  Object.assign(view, reducedMotion() ? to : cam);
  glide = reducedMotion() ? null : to;
  dress('');
  stale = true;
  sizeCanvas();
  still.set(hist.now.level);
  stage.setLevel(hist.now.level, true);
  stage.reset();
  renderUi();
  last = performance.now();
}

// ---------------------------------------------------------------- 开始

onLang(() => {
  document.title = tr('抓紧了 · 自己做一关', 'Hang On · Make a level');
  chipWas = '';
  selWas = '';
  renderTop();
  renderUi();
  tip();
});
renderTop();
renderUi();
sizeCanvas();
fit(true, opening);
new ResizeObserver(() => {
  if (play) return;
  const had = { W, H };
  sizeCanvas();
  // 转了屏、窗口大变样：重新看整关；只是挪了几个像素就留着
  if (Math.abs(had.W - W) + Math.abs(had.H - H) > 60) fit(true, opening);
}).observe(canvas);
sfx.attach(document);
tip();
requestAnimationFrame(loop);
void Promise.race([stage.dressed, new Promise((r) => setTimeout(r, 900))]).then(() => {
  const boot = document.getElementById('boot');
  boot?.classList.add('gone');
  setTimeout(() => boot?.remove(), 400);
});

// 检查脚本用：现在的关、选的工具
(window as unknown as { editor: unknown }).editor = {
  get level() {
    return hist.now.level;
  },
  get tool() {
    return pick.id;
  },
  get sel() {
    return sel;
  },
  get sim() {
    return play?.sim ?? null;
  },
  stage,
  LIMITS,
  view,
  toScreen,
};
