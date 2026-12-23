/**
 * 开发页：键盘 / 鼠标 / 触屏开 Rapier 物理，Pixi 画画面（和主机页同一套）。`npm run play`。
 * `?level=table-03` 选关（levels/ 里的 id），不给就是彩蛋关；`?players=4` 放 4 个人（最多 6 个，量帧时间用，只有 P1 P2 能操作）。
 * `?mode=race`（比谁先，`&teams=1` 分两队）、`?mode=last`（坐不住，场地 `?level=arena-01` / `arena-02`）试玩法。
 * 带回放录制：`?record=1` 一进来就录，或者点「录制」；停止时下载 replays 用的 JSON（每物理步一帧）。
 * `?phone=1` 照手机上的画法画（镜头近一些，没有近景光斑和斜光）。
 * 道具（A9）：`?item=freeze` / `noodle` / `leaf` 给每个人带上，P1 按 F 用，P2 按 P 用。
 * 手酸（A11）：写了 `stamina: true` 的中等、困难的关自己开着；`?stamina=1` 不管写没写都按关的难度开（按手酸重录回放用），`?stamina=0` 关掉。
 * 节日（11-26）：`?fest=xmas`（cny、midautumn、halloween）挂这个节日的装饰；不写就不挂（节日关 `?level=fest-xmas` 自己带）。
 */
import { cleanFest } from '../fest';
import { cleanItem } from '../items';
import { LEVELS, levelById, ruleTierOfLevel } from '../levels';
import { CFG } from '../physics/config';
import type { Replay } from '../physics/replay';
import { createSim, type GameMode, type PadInput, type Rules, type Sim } from '../physics/world';
import { PLATES } from '../render/plates';
import { Stage } from '../render/stage';
import { sfx } from '../audio/sfx';
import { mechanicsScene } from './mechanics';

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} missing`);
  return el as T;
};

const canvas = $<HTMLCanvasElement>('stage');
const query = new URLSearchParams(location.search);
const level = mechanicsScene(query.get('mechanic'), query.get('world') ?? undefined)
  ?? levelById(query.get('level')) ?? (LEVELS[LEVELS.length - 1] as (typeof LEVELS)[number]);
const festAsked = cleanFest(query.get('fest'));
const stage = await Stage.create(canvas, { plates: PLATES, compact: query.get('phone') === '1', fest: festAsked === 'none' ? null : festAsked });
let nPlayers = Math.max(1, Math.min(6, Number(query.get('players')) || 1));
const mode = (['climb', 'team', 'race', 'last', 'gold'] as GameMode[]).find((m) => m === query.get('mode')) ?? 'climb';
// 手酸（A11）：写了 stamina: true 的中等、困难的关和游戏里一样开着；?stamina=1 不管写没写都按关的难度开
// （按手酸重录回放用），?stamina=0 关掉
const tierNow = ruleTierOfLevel(level);
const staminaQ = query.get('stamina');
const staminaOn = staminaQ === '1' || (staminaQ !== '0' && level.stamina === true);
const stamina: Rules['stamina'] = staminaOn && tierNow > 0 ? (tierNow === 2 ? 'hard' : 'medium') : undefined;
// ?helper=1：卡太久来外卖无人机（A9c）；?helpAfter=5 之类改等多久（试的时候不用干等两分钟）
const rules = (): Rules => ({
  ...(mode === 'race' && query.get('teams') === '1'
    ? { mode, teams: Array.from({ length: nPlayers }, (_, i) => i % 2) }
    : query.get('helper') === '1'
      ? { mode, helper: true }
      : { mode }),
  ...(stamina ? { stamina } : {}),
});
for (const key of ['helpAfter', 'helpLate'] as const) {
  const v = Number(query.get(key));
  if (v > 0) CFG[key] = v;
}
/** `?live=1`：正式玩的手感（3.0，手自己找附近能抓的地方）。默认不开：这里录的回放要和验收跑的一样。 */
const live = query.get('live') === '1' && query.get('record') !== '1';
let sim: Sim = await createSim(level, nPlayers, rules());
sim.live = live;
if (live) sim.loosen();
const devItem = query.get('item') ? cleanItem(query.get('item')) : null;
const giveItems = (): void => sim.players.forEach((_, i) => sim.setItem(i, devItem));
giveItems();
// 画按人数摆出来的那一版（关卡里有 players 范围的东西时，人数不同摆法不同）
stage.setLevel(sim.level);
stage.syncPlayers(sim);
sfx.attach(document);

// ---------- 输入 ----------
const keys = new Set<string>();
const mouse = { x: 0, y: 0, active: false, L: false, R: false };
const touch = { ax: 0, ay: 0, L: false, R: false, stickId: null as number | null, sx: 0, sy: 0 };
const isTouch = matchMedia('(hover: none), (pointer: coarse)').matches;
if (isTouch) {
  $('helpDesk').hidden = true;
  $('helpTouch').hidden = false;
}

addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.active = true;
  }
});
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse') {
    if (e.button === 0) mouse.L = true;
    if (e.button === 2) mouse.R = true;
  }
});
addEventListener('pointerup', (e) => {
  if (e.pointerType === 'mouse') {
    if (e.button === 0) mouse.L = false;
    if (e.button === 2) mouse.R = false;
  }
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

const hold = (el: HTMLElement, key: 'L' | 'R'): void => {
  const on = (e: PointerEvent): void => {
    e.preventDefault();
    touch[key] = true;
    el.classList.add('down');
    el.setPointerCapture?.(e.pointerId);
  };
  const off = (e: PointerEvent): void => {
    e.preventDefault();
    touch[key] = false;
    el.classList.remove('down');
  };
  el.addEventListener('pointerdown', on);
  el.addEventListener('pointerup', off);
  el.addEventListener('pointercancel', off);
  el.addEventListener('lostpointercapture', off);
};
hold($('padL'), 'L');
hold($('padR'), 'R');
const stick = $('stick');
const knob = $('knob');
const stickR = 44;
const moveStick = (e: PointerEvent): void => {
  let dx = e.clientX - touch.sx;
  let dy = e.clientY - touch.sy;
  const d = Math.hypot(dx, dy) || 1;
  if (d > stickR) {
    dx = (dx / d) * stickR;
    dy = (dy / d) * stickR;
  }
  touch.ax = dx / stickR;
  touch.ay = dy / stickR;
  knob.style.transform = `translate(${dx}px, ${dy}px)`;
};
stick.addEventListener('pointerdown', (e) => {
  touch.stickId = e.pointerId;
  const r = stick.getBoundingClientRect();
  touch.sx = r.left + r.width / 2;
  touch.sy = r.top + r.height / 2;
  stick.setPointerCapture(e.pointerId);
  moveStick(e);
});
stick.addEventListener('pointermove', (e) => {
  if (e.pointerId === touch.stickId) moveStick(e);
});
const endStick = (e: PointerEvent): void => {
  if (e.pointerId === touch.stickId) {
    touch.stickId = null;
    touch.ax = 0;
    touch.ay = 0;
    knob.style.transform = '';
  }
};
stick.addEventListener('pointerup', endStick);
stick.addEventListener('pointercancel', endStick);

function readInputs(): PadInput[] {
  const inputs: PadInput[] = [];
  const p1 = sim.players[0];
  if (!p1) return inputs;
  let ax = 0;
  let ay = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) ax -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) ax += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) ay -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) ay += 1;
  if (!ax && !ay && touch.stickId !== null) {
    ax = touch.ax;
    ay = touch.ay;
  }
  if (!ax && !ay && mouse.active && !isTouch) {
    const s = stage.toScreen(p1.body);
    const dx = mouse.x - s.x;
    const dy = mouse.y - s.y;
    const d = Math.hypot(dx, dy);
    if (d > 24) {
      ax = dx / Math.max(d, 90);
      ay = dy / Math.max(d, 90);
    }
  }
  inputs.push({
    ax,
    ay,
    gl: keys.has('KeyQ') || keys.has('ShiftLeft') || mouse.L || touch.L,
    gr: keys.has('KeyE') || keys.has('ShiftRight') || mouse.R || touch.R,
    ...(keys.has('KeyF') ? { act: 'item' as const } : {}),
  });
  if (sim.players[1]) {
    let bx = 0;
    let by = 0;
    if (keys.has('KeyJ')) bx -= 1;
    if (keys.has('KeyL')) bx += 1;
    if (keys.has('KeyI')) by -= 1;
    if (keys.has('KeyK')) by += 1;
    inputs.push({ ax: bx, ay: by, gl: keys.has('KeyU'), gr: keys.has('KeyO'), ...(keys.has('KeyP') ? { act: 'item' as const } : {}) });
  }
  return inputs;
}

// ---------- 录制 ----------
let recording: Replay | null = null;
const recBtn = $<HTMLButtonElement>('rec');
function startRecording(): void {
  recording = { level: level.id, dt: CFG.step, players: sim.players.length, frames: [] };
  recBtn.textContent = '■ 停止录制';
  recBtn.classList.add('live');
}
function stopRecording(): void {
  if (!recording) return;
  const blob = new Blob([JSON.stringify(recording)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `replay-${level.id}-${Date.now()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  recording = null;
  recBtn.textContent = '● 录制';
  recBtn.classList.remove('live');
}
recBtn.addEventListener('click', () => (recording ? stopRecording() : startRecording()));
// 发到 claude.ai 的试玩页下载不了文件，录制按钮藏起来
if ('claude' in window || /claude\.ai$/.test(location.hostname)) recBtn.hidden = true;
if (new URLSearchParams(location.search).get('record') === '1') startRecording();

// ---------- 主循环 ----------
let last = performance.now();
let acc = 0;
const DT = CFG.step;
let frameTimes: number[] = [];

function frame(now: number): void {
  const t0 = performance.now();
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  acc += dt * stage.timeScale;
  const inputs = readInputs();
  inputs.forEach((input, i) => sim.setInput(i, input));
  while (acc >= DT) {
    sim.step(DT);
    stage.handleEvents(sim, sim.events);
    sfx.handleEvents(sim, sim.events);
    for (const ev of sim.events) if (ev.type === 'win') showWin();
    if (recording && !sim.won) recording.frames.push(inputs.map((x) => ({ ...x })));
    acc -= DT;
  }
  stage.updateCamera(sim, dt);
  stage.draw(sim, dt);
  $('clock').textContent = sim.time.toFixed(1);
  $('deaths').textContent = String(sim.players.reduce((s, p) => s + p.deaths, 0));
  frameTimes.push(performance.now() - t0);
  if (frameTimes.length >= 60) {
    const sorted = [...frameTimes].sort((a, b) => a - b);
    $('ms').textContent = (sorted[Math.floor(sorted.length * 0.95)] ?? 0).toFixed(1);
    frameTimes = [];
  }
  requestAnimationFrame(frame);
}

// ---------- UI ----------
const winEl = $('win');
function showWin(): void {
  winEl.hidden = false;
  $('winTime').textContent = `${sim.time.toFixed(1)} s`;
  const d = sim.players.reduce((s, p) => s + p.deaths, 0);
  // 开发页只给自己看：比谁先、坐不住写赢的是谁
  $('winLine').textContent =
    sim.rules.mode === 'climb' || sim.rules.mode === 'team'
      ? `${sim.players.length} 个人到顶，一共掉下去 ${d} 次。`
      : `${mode === 'race' ? '比谁先' : '坐不住'}：赢的是 ${sim.winners.map((i) => `P${i + 1}`).join('、') || '没人'}。`;
  if (recording) stopRecording();
}
async function restart(): Promise<void> {
  sim.destroy();
  sim = await createSim(level, nPlayers, rules());
  sim.live = live;
  if (live) sim.loosen();
  giveItems();
  stage.setLevel(sim.level);
  winEl.hidden = true;
  stage.reset();
  stage.syncPlayers(sim);
}
$('again').addEventListener('click', () => void restart());
$('reset').addEventListener('click', () => void restart());
$('p2btn').addEventListener('click', (e) => {
  nPlayers = nPlayers === 1 ? 2 : 1;
  // 人数变了关卡可能要重摆：重新开这一关
  void restart();
  (e.currentTarget as HTMLButtonElement).textContent = nPlayers === 1 ? '+ 第二个人' : '− 第二个人';
});
setTimeout(() => {
  $('help').style.opacity = '0';
}, 14000);
canvas.addEventListener(
  'pointerdown',
  () => {
    $('help').style.opacity = '0';
  },
  { once: true },
);

// 调试口：控制台里 hangOn.sim 看状态，hangOn.CFG 改参数（下一步生效）
(window as unknown as { hangOn: unknown }).hangOn = {
  get sim() {
    return sim;
  },
  stage,
  CFG,
  LEVELS,
};

requestAnimationFrame(frame);
