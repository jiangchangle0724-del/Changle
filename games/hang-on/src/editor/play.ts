/**
 * 试玩（3.0）：还是编辑时那块画面，镜头从改的地方滑到人身上接着玩，不换页。
 * 物理、手感、声音、手指底下那套键都和正式玩一样；物理第一次试玩时才下载。
 */
import { sfx } from '../audio/sfx';
import { tr } from '../i18n';
import { bindControls, type Controls } from '../pad/controls';
import type { Level } from '../physics/level';
import type { PadInput, Sim } from '../physics/world';
import type { Stage } from '../render/stage';
import { h } from '../ui/dom';
import { icon } from '../ui/icons';
import { handStates, mountThumb, type Thumb } from '../ui/thumb';

export interface Play {
  /** 每帧叫一次：走物理、画。 */
  frame(dt: number): void;
  restart(): void;
  stop(): void;
  readonly sim: Sim;
}
export interface PlayHooks {
  /** 按了「回去改」。 */
  back(): void;
  won(r: { time: number; falls: number }): void;
}

let controls: Controls | null = null;
let thumb: Thumb | null = null;
const engine = (): Promise<[typeof import('../physics/world'), typeof import('../physics/config')]> => Promise.all([import('../physics/world'), import('../physics/config')]);
/** 鼠标停在「试玩」上就先下物理，点下去就能玩。 */
export const warmUp = (): void => void engine().catch(() => {});

export async function startPlay(stage: Stage, frame: HTMLElement, level: Level, touchy: boolean, hooks: PlayHooks): Promise<Play> {
  const [w, c] = await engine();
  sfx.attach(document);
  const make = async (): Promise<Sim> => {
    const s = await w.createSim({ ...level, id: 'custom-test' }, 1, { mode: 'climb' });
    s.live = true;
    s.loosen();
    return s;
  };
  let sim = await make();
  stage.setLevel(sim.level, true);
  stage.reset();

  // 顶上：回去改、重来、用时、摔了几次
  const clock = h('b', { text: '0.0' });
  const fell = h('b', { text: '0' });
  const falls = h('span', { class: 'pill', hidden: true }, icon('skull'), fell);
  const bar = h(
    'div',
    { class: 'ed-play' },
    h('button', { class: 'key small', id: 'backBtn', click: () => hooks.back() }, icon('pencil'), tr('回去改', 'Back to editing')),
    h('button', { class: 'disc', id: 'restartBtn', label: tr('重来', 'Restart'), title: tr('重来', 'Restart'), click: () => play.restart() }, icon('redo')),
    h('span', { class: 'pill' }, icon('timer'), clock),
    falls,
  );
  frame.append(bar);
  const tip = touchy ? null : h('p', { class: 'ed-keys', text: tr('WASD 或鼠标指方向，Q、E 或鼠标左右键抓；Esc 回去改', 'WASD or the mouse to aim; Q and E, or the mouse buttons, to grab. Esc goes back') });
  if (tip) frame.append(tip);

  // 手指
  const pad = document.getElementById('touch') as HTMLElement;
  if (touchy) {
    thumb ??= mountThumb(pad);
    controls ??= bindControls(pad);
    controls.reset();
  }
  pad.hidden = !touchy;
  document.body.classList.toggle('phone', touchy);
  document.body.classList.add('playing');

  // 键盘和鼠标
  const keys = new Set<string>();
  const mouse = { x: 0, y: 0, on: false, l: false, r: false };
  const off = new AbortController();
  const at = { signal: off.signal };
  const canvas = document.getElementById('stage') as HTMLCanvasElement;
  addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape') return hooks.back();
      keys.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    },
    at,
  );
  addEventListener('keyup', (e) => keys.delete(e.code), at);
  addEventListener('blur', () => (keys.clear(), (mouse.l = mouse.r = false)), at);
  canvas.addEventListener('pointermove', (e) => e.pointerType === 'mouse' && ((mouse.x = e.clientX), (mouse.y = e.clientY), (mouse.on = true)), at);
  const button = (e: PointerEvent, down: boolean): void => {
    if (e.pointerType !== 'mouse') return;
    if (e.button === 0) mouse.l = down;
    if (e.button === 2) mouse.r = down;
  };
  canvas.addEventListener('pointerdown', (e) => button(e, true), at);
  addEventListener('pointerup', (e) => button(e, false), at);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault(), at);

  const read = (): PadInput => {
    const has = (...k: string[]): number => (k.some((x) => keys.has(x)) ? 1 : 0);
    let ax = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft');
    let ay = has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp');
    if (!ax && !ay && touchy && controls) {
      ax = controls.aim.x;
      ay = controls.aim.y;
    }
    const me = sim.players[0];
    if (!ax && !ay && mouse.on && !touchy && me) {
      const s = stage.toScreen(me.body);
      const dx = mouse.x - s.x;
      const dy = mouse.y - s.y;
      const d = Math.hypot(dx, dy);
      if (d > 24) {
        ax = dx / Math.max(d, 90);
        ay = dy / Math.max(d, 90);
      }
    }
    return { ax, ay, gl: !!has('KeyQ', 'ShiftLeft') || mouse.l || !!controls?.grab.l, gr: !!has('KeyE', 'ShiftRight') || mouse.r || !!controls?.grab.r };
  };

  let acc = 0;
  let quit = false;
  let told = false;
  const step = c.CFG.step;
  const play: Play = {
    get sim() {
      return sim;
    },
    frame(dt) {
      if (quit) return;
      acc += Math.min(0.05, dt) * stage.timeScale;
      sim.setInput(0, read());
      while (acc >= step) {
        sim.step(step);
        stage.handleEvents(sim, sim.events);
        sfx.handleEvents(sim, sim.events);
        if (!told && sim.events.some((e) => e.type === 'win')) {
          told = true;
          const run = sim;
          // 先看两眼纸屑和蹦跳，再说成绩
          setTimeout(() => !quit && run === sim && hooks.won({ time: run.time, falls: run.players.reduce((n, p) => n + p.deaths, 0) }), 1500);
        }
        acc -= step;
      }
      stage.updateCamera(sim, dt);
      stage.draw(sim, dt);
      const p = sim.players[0];
      if (p && touchy) thumb?.set({ hands: handStates(p, sim.leads?.[0], false), summon: false });
      if (!sim.won) clock.textContent = sim.time.toFixed(1);
      const n = sim.players.reduce((k, q) => k + q.deaths, 0);
      fell.textContent = String(n);
      falls.hidden = !n;
      if (tip && sim.time > 9) tip.hidden = true;
    },
    restart() {
      void make().then((next) => {
        if (quit) return next.destroy();
        sim.destroy();
        sim = next;
        told = false;
        acc = 0;
        stage.setLevel(sim.level, true);
        stage.reset();
      });
    },
    stop() {
      quit = true;
      off.abort();
      bar.remove();
      tip?.remove();
      controls?.reset();
      pad.hidden = true;
      document.body.classList.remove('playing', 'phone');
      sim.destroy();
    },
  };
  return play;
}
