/**
 * 玩的时候顶上那一条（3.0）：暂停键、用时和红包、走到哪儿了（一根绳子，结是检查点，头是每个人）、表情键。
 * 以前顶上有九到十二个小牌子，手机上挤成一团；现在只留玩的时候真看的，别的都收进暂停那张纸里。
 * 房主手机、电视、加入的手机共用：每次给一个 HudState，变了的才动 DOM。
 */
import './hud.css';
import { sfx } from '../audio/sfx';
import type { Level, Pt } from '../physics/level';
import type { GameMode } from '../physics/world';
import type { SimView } from '../render/view';
import { renderGoldScore } from '../results';
import { onLang, tr } from '../i18n';
import { h } from './dom';
import { envelope } from './glyphs';
import { icon } from './icons';

export interface HudState {
  show: boolean;
  /** 用时（秒）；抢元宝、红包雨不写。 */
  time?: number;
  /** 派对夜一局有时限：time 是还剩几秒，往下走；最后十秒变红、一秒响一声。 */
  left?: boolean;
  /** 红包拿到了哪几个；这一局没有红包就不写。 */
  env?: readonly boolean[];
  /** 摔了几次（0 不显示）；坐不住写还挂着几个。 */
  falls?: number;
  alive?: number;
  /** 走到哪儿了；没有（场地类玩法）就不画绳子。 */
  trail?: { knots: readonly number[]; heads: readonly { at: number; color: string; me: boolean; dead: boolean }[]; ghost?: number };
  /** 中间写比分（抢元宝、红包雨）：把字画进去。 */
  score?: ((el: HTMLElement) => void) | undefined;
  /** 电视上：房间码、观众几个。 */
  code?: string;
  crowd?: number;
  /** 电视局的手柄：我是谁、什么颜色；哪一队、第几个到、出局了（bad 是红的）。 */
  who?: { name: string; color: string };
  tag?: { text: string; bad: boolean };
  /** 掉到下面几层、又没摔死（fallen）：底下冒一个键，点一下回检查点；start：还没过检查点，回起点。 */
  back?: { start: boolean } | undefined;
}

export interface Hud {
  readonly el: HTMLElement;
  readonly pause: HTMLButtonElement;
  readonly emote: HTMLButtonElement;
  readonly back: HTMLButtonElement;
  set(s: HudState): void;
}

export function mountHud(parent: HTMLElement, opts: { tv?: boolean; emote?: boolean } = {}): Hud {
  const pause = h('button', { class: 'disc', id: 'pauseBtn' }, icon('pause'));
  const emote = h('button', { class: 'disc', id: 'emoteBtn', hidden: !opts.emote }, icon('smiley'));
  const clock = h('b', { id: 'clock', text: '0.0' });
  const time = h('span', { class: 'pill' }, icon('timer'), clock);
  const env = h('span', { class: 'env', id: 'envChip', hidden: true });
  time.append(env);
  const falls = h('span', { class: 'pill falls', hidden: true }, icon('skull'), h('b', { id: 'deaths', text: '0' }));
  const alive = h('span', { class: 'pill', hidden: true }, icon('hand'), h('b', { id: 'alive', text: '0' }));
  const done = h('i', { class: 'done' });
  const ghost = h('i', { class: 'ghost', hidden: true });
  const trail = h('div', { class: 'trail', aria: { hidden: 'true' }, hidden: true }, done, icon('flag', 'flag'), ghost);
  const score = h('span', { class: 'pill score', id: 'goldScore', hidden: true });
  const code = h('span', { class: 'pill code', hidden: true });
  const who = h('span', { class: 'pill who', hidden: true }, h('i', { class: 'dot' }), h('b'));
  const tag = h('span', { class: 'pill tag', hidden: true });
  const crowd = h('span', { class: 'pill', id: 'crowdChip', hidden: true }, icon('eye'), h('b', { id: 'crowdN', text: '0' }));
  const where = h('b');
  const why = h('small');
  const back = h('button', { class: 'key small fell', id: 'fellBtn', hidden: true }, icon('flag'), h('span', {}, where, why));
  let toStart = false;
  const el = h('div', { class: opts.tv ? 'hud3 tv' : 'hud3', hidden: true }, h('div', { class: 'l' }, pause, who, time, falls, alive), h('div', { class: 'c' }, trail, score, tag), h('div', { class: 'r' }, crowd, code, emote), back);
  parent.append(el);
  const words = (): void => {
    pause.setAttribute('aria-label', tr('暂停', 'Pause'));
    emote.setAttribute('aria-label', tr('表情', 'Emotes'));
    crowd.title = tr('观众', 'Audience');
    falls.title = tr('一共摔了几次', 'Falls');
    alive.title = tr('还挂着的', 'Still hanging');
    env.title = tr('红包', 'Red envelopes');
    where.textContent = toStart ? tr('回起点', 'Back to the start') : tr('回检查点', 'Back to checkpoint');
    why.textContent = tr('掉下来了？算摔一次', 'Fell down? Counts as a fall');
  };
  words();
  onLang(words);

  let envWas = '';
  let tickWas = -1;
  let trailWas = '';
  let codeWas = '';
  const text = (e: HTMLElement, v: string): void => {
    if (e.textContent !== v) e.textContent = v;
  };
  const vis = (e: HTMLElement, on: boolean): void => {
    if (e.hidden === on) e.hidden = !on;
  };
  return {
    el,
    pause,
    emote,
    back,
    set(s) {
      vis(el, s.show);
      vis(back, !!s.back);
      if (s.back && s.back.start !== toStart) {
        toStart = s.back.start;
        words();
      }
      if (!s.show) return;
      vis(time, s.time !== undefined || !!s.env);
      vis(clock, s.time !== undefined);
      vis(time.firstElementChild as HTMLElement, s.time !== undefined);
      if (s.time !== undefined) {
        const whole = Math.ceil(s.time);
        text(clock, s.left ? `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}` : s.time >= 600 ? `${Math.floor(s.time / 60)}:${String(Math.floor(s.time % 60)).padStart(2, '0')}` : s.time.toFixed(1));
        const low = !!s.left && s.time <= 10;
        if (time.classList.contains('low') !== low) time.classList.toggle('low', low);
        if (low && whole !== tickWas && whole > 0) sfx.countdown(1);
        tickWas = low ? whole : -1;
      }
      const envNow = s.env ? s.env.map(Number).join('') : '';
      if (envNow !== envWas) {
        const fresh = envNow.length === envWas.length;
        env.replaceChildren(
          ...(s.env ?? []).map((got, k) => {
            const e = envelope(got);
            if (got && fresh && envWas[k] === '0') e.classList.add('pop');
            return e;
          }),
        );
        envWas = envNow;
      }
      vis(env, !!s.env?.length);
      vis(falls, !!s.falls);
      if (s.falls) text(falls.lastElementChild as HTMLElement, String(s.falls));
      vis(alive, s.alive !== undefined);
      if (s.alive !== undefined) text(alive.lastElementChild as HTMLElement, String(s.alive));
      vis(trail, !!s.trail);
      if (s.trail) drawTrail(s.trail);
      vis(score, !!s.score);
      s.score?.(score);
      vis(code, !!s.code);
      if (s.code && s.code !== codeWas) {
        codeWas = s.code;
        code.replaceChildren(icon('phone'), h('b', { text: s.code }));
      }
      vis(who, !!s.who);
      if (s.who) {
        who.style.setProperty('--c', s.who.color);
        text(who.lastElementChild as HTMLElement, s.who.name);
      }
      vis(tag, !!s.tag);
      if (s.tag) {
        text(tag, s.tag.text);
        tag.classList.toggle('bad', s.tag.bad);
      }
      vis(crowd, !!s.crowd);
      if (s.crowd) text(crowd.lastElementChild as HTMLElement, String(s.crowd));
    },
  };

  function drawTrail(t: NonNullable<HudState['trail']>): void {
    const shape = `${t.knots.map((k) => k.toFixed(3)).join()}|${t.heads.map((x) => x.color + (x.me ? '*' : '')).join()}`;
    if (shape !== trailWas) {
      trailWas = shape;
      for (const old of [...trail.querySelectorAll('.cp, .head')]) old.remove();
      for (const k of t.knots) trail.append(h('i', { class: 'cp', style: `left:${(k * 100).toFixed(1)}%` }));
      for (const p of t.heads) trail.append(h('i', { class: p.me ? 'head me' : 'head', style: `--c:${p.color}` }));
    }
    const far = Math.max(0, ...t.heads.map((p) => p.at));
    done.style.width = `${(far * 100).toFixed(1)}%`;
    trail.querySelectorAll('.cp').forEach((c, i) => c.classList.toggle('on', (t.knots[i] ?? 1) <= far + 1e-3));
    // 影子走到哪儿了：绳子上一个空心圈
    vis(ghost, t.ghost !== undefined);
    if (t.ghost !== undefined) ghost.style.left = `${(t.ghost * 100).toFixed(1)}%`;
    trail.querySelectorAll<HTMLElement>('.head').forEach((e, i) => {
      const p = t.heads[i];
      if (!p) return;
      e.style.left = `${(p.at * 100).toFixed(1)}%`;
      e.classList.toggle('dead', p.dead);
    });
  }
}

/** 倒数的数字换一个，砸一下。 */
export function hitCount(el: HTMLElement, n: number): void {
  el.textContent = String(n);
  el.classList.remove('hit');
  void el.offsetWidth;
  el.classList.add('hit');
}

// ---------------------------------------------------------------- 走到哪儿了

/** 这一关的一条路：出生点 → 每个检查点 → 终点。 */
function route(level: Level): Pt[] {
  return [level.spawn, ...(level.checkpoints ?? []).map((c) => ({ x: c.x, y: c.y })), { x: level.goal.x + level.goal.w / 2, y: level.goal.y + level.goal.h / 2 }];
}
/** 每个检查点在绳子上的哪儿（按路的长短分）。 */
export function knotsOf(level: Level): number[] {
  const pts = route(level);
  const seg = pts.slice(1).map((p, i) => Math.hypot(p.x - (pts[i] as Pt).x, p.y - (pts[i] as Pt).y) || 1);
  const total = seg.reduce((a, b) => a + b, 0);
  let sum = 0;
  return seg.slice(0, -1).map((s) => (sum += s) / total);
}
/** 后面几段要离得这么近才算走到了（没踩到检查点、抄了近路的人）；离自己这一段比 LOST 还远就是掉下去了。 */
const NEAR = 320;
const LOST = 700;
/**
 * 一个人走到绳子的几成：在自己这一段上量；过了的检查点以前不算（摔回去也不往回退到前一段）。
 * 掉到下面几层、又没摔死的人，离最后一段的头反而最近，以前绳子上写着「到顶了」（12-22 的截图，汤圆填渠的升降井）：
 * 后面几段要真在旁边才算；连自己这一段都老远的，算在最后那个检查点。
 */
export function alongOf(level: Level, at: Pt, checkpoint: number): number {
  const pts = route(level);
  const marks = [0, ...knotsOf(level), 1];
  const first = Math.min(Math.max(0, checkpoint + 1), pts.length - 2);
  let best = Infinity;
  let out = marks[first] as number;
  for (let i = first; i < pts.length - 1; i++) {
    const a = pts[i] as Pt;
    const b = pts[i + 1] as Pt;
    const len2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1;
    const t = Math.max(0, Math.min(1, ((at.x - a.x) * (b.x - a.x) + (at.y - a.y) * (b.y - a.y)) / len2));
    const d = Math.hypot(at.x - (a.x + (b.x - a.x) * t), at.y - (a.y + (b.y - a.y) * t));
    if (i > first && d > NEAR) continue;
    if (i === first && d > LOST && (t === 0 || t === 1)) continue;
    if (d < best - 1) {
      best = d;
      out = (marks[i] as number) + ((marks[i + 1] as number) - (marks[i] as number)) * t;
    }
  }
  return out;
}

/**
 * 掉到下面几层、又没摔死：要从头爬上来，不如回检查点，问他一句（12-22）。看比前后两盏灯都低多少，又几秒没往前走（Stage.stalled）。
 * 有的关路本来就往下绕（回放里最多低六百多），所以低得不多的要等久一点：照着回放走的人看不见这句话，等队友的也看不见。
 */
export function fallen(level: Level, at: Pt, checkpoint: number, stalled: number): boolean {
  const pts = route(level);
  const a = pts[checkpoint + 1];
  const b = pts[checkpoint + 2];
  if (!a || !b || level.arena || level.scroll || !(stalled > 0)) return false;
  const deep = at.y - Math.max(a.y, b.y);
  return deep > 700 || (deep > 420 && stalled > 20);
}

let knotsFor: Level | null = null;
let knots: number[] = [];

/**
 * 从局面里拼出顶上那一条：主机从物理，看画面的手机从快照。me 是这台设备上玩的那个人（没有是 -1）。
 * limit：派对夜这一局最多几秒（没有时限不写）；抢元宝那局比分写各抱了几秒，不写赢了几局。
 */
export function hudOf(sim: SimView, o: { playing: boolean; mode: GameMode; me: number; gold?: { round: number; wins: readonly number[] } | undefined; limit?: number | undefined; name: (i: number) => string }): HudState {
  const { mode } = o;
  const scored = mode === 'gold' || mode === 'rain';
  const color = (i: number): string => sim.players[i]?.color ?? '#fff';
  if (knotsFor !== sim.level) {
    knotsFor = sim.level;
    knots = knotsOf(sim.level);
  }
  const s: HudState = { show: true };
  if (!scored) s.time = sim.time;
  if (o.limit) {
    s.time = Math.max(0, o.limit - sim.time);
    s.left = true;
  }
  if (sim.envelopes?.length) s.env = sim.envelopes.map((e) => e.got);
  if (mode === 'last') {
    s.alive = sim.players.filter((p) => !p.dead).length;
    // 自己出局了、半路才来的：中间写一句，不然不知道为什么动不了
    const mine = sim.players[o.me];
    if (mine?.dead) s.tag = mine.deaths ? { text: tr('你出局了', "You're out"), bad: true } : { text: tr('你下一局上', "You're in next round"), bad: false };
  }
  if (!scored && mode !== 'last') s.falls = sim.players.reduce((n, p) => n + p.deaths, 0);
  if (!scored && mode !== 'last' && !sim.level.arena)
    s.trail = {
      knots,
      heads: sim.players.map((p, i) => ({ at: p.done || sim.won ? 1 : alongOf(sim.level, p.body, mode === 'race' ? -1 : sim.checkpoint), color: p.color, me: i === o.me, dead: p.dead })),
    };
  // 抢金元宝（A9d）：第几局、比分；红包雨（11-26）：还剩几秒、每个人接到几个
  const gold = o.gold;
  const hold = sim.gold;
  if (o.playing && mode === 'gold' && o.limit && hold)
    s.score = (el) => renderGoldScore(el, 0, sim.players.map((_, i) => Math.floor(hold.holdT[i] ?? 0)), o.name, color, tr(`抱满 ${hold.need} 秒`, `Hold ${hold.need} s`), o.me);
  else if (o.playing && mode === 'gold' && gold) s.score = (el) => renderGoldScore(el, gold.round, gold.wins, o.name, color, undefined, o.me);
  const rain = sim.rain;
  if (o.playing && mode === 'rain' && rain)
    s.score = (el) => renderGoldScore(el, 0, rain.caught.slice(0, sim.players.length), o.name, color, tr(`还剩 ${Math.ceil(rain.left)} 秒`, `${Math.ceil(rain.left)} s left`), o.me);
  return s;
}
