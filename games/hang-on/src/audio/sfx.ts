/**
 * 音效（A3）：全部 WebAudio 现场合成，没有音频文件。抓、松、落地、摔死（每个人的尖叫音高不同）、
 * 掉进汤里、复活、检查点、弹簧、饼干碎、背叛（全场「哦——」）、召唤、过关、倒数。
 * 浏览器要用户点过一次才让出声：什么时候能响、怎么开、断了怎么接回来，归主站那一套（site/src/lib/audio/core.ts，12-26 起），
 * 这里只把自己的总音量接到它的 AudioContext 上。静音记在 localStorage。
 */
import { audioRunning, bus, initAudio, onAudioReset, onAudioState, refreshAudio, setEnabled, soundAs, soundBlocked, tryAudio, unlockAudio } from '../../../../site/src/lib/audio/core';
import type { Voice } from '../look';
import type { SimEvent } from '../physics/world';
import type { SimView } from '../render/view';
import { releaseWhenDone } from './release';

type Wave = OscillatorType;

interface ToneOpts {
  freq: number;
  /** 滑到哪个频率（Hz），不给就不滑。 */
  to?: number;
  wave?: Wave;
  dur: number;
  attack?: number;
  vol?: number;
  /** 颤音：深度（Hz）和速度（Hz）。 */
  vibrato?: [number, number];
  pan?: number;
  /** 低通截止（Hz），不给就不滤。 */
  lowpass?: number;
  delay?: number;
}

interface NoiseOpts {
  dur: number;
  vol?: number;
  filter?: { type: BiquadFilterType; freq: number; q?: number; to?: number };
  attack?: number;
  pan?: number;
  delay?: number;
}

const MUTE_KEY = 'hang-on:mute';
/** 每个玩家尖叫的基频：六个人六个嗓子。 */
const SCREAM_HZ = [520, 400, 640, 340, 580, 460];

class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private muted_ = false;
  /** 世界坐标 → 左右声道（-1..1），主机按镜头给。 */
  panOf: ((x: number, y: number) => number) | null = null;
  private lastAt = new Map<string, number>();
  /** 每个玩家选的嗓子（主机按座位设）。 */
  private voices: Voice[] = [];

  constructor() {
    try {
      this.muted_ = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      // 没有存储
    }
  }

  get muted(): boolean {
    return this.muted_;
  }

  set muted(v: boolean) {
    this.muted_ = v;
    try {
      localStorage.setItem(MUTE_KEY, v ? '1' : '0');
    } catch {
      // 记不住就记不住
    }
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(v ? 0 : 0.8, this.ctx.currentTime, 0.02);
    // 静音的时候不算「浏览器不让响」，不提示人去点（blocked）
    setEnabled(!v);
    // 打开声音的这一下多半就是手指点的：顺手把声音开起来
    if (!v && this.on) unlockAudio();
    this.tell();
  }

  get ready(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }
  /**
   * 这一页现在出得了声。没叫过 start 的（电视局的手柄页）只有自己点的试听响，别的键一声不响：
   * 桌上有大屏，声音就只从大屏出来（Steve 12-26，docs/DESIGN.md「一桌只有一个喇叭」）。
   */
  private get open(): boolean {
    return this.on && this.ready && !this.muted_;
  }

  /** 背景音乐（`music.ts`）接在这里：同一个 AudioContext，接在音效的总音量后面，静音一起管。 */
  audio(): { ctx: AudioContext; bus: GainNode } | null {
    return this.ctx && this.master ? { ctx: this.ctx, bus: this.master } : null;
  }

  setVoice(player: number, voice: Voice): void {
    this.voices[player] = voice;
  }

  /** 手柄页换嗓子时试听一下（这一下点击本身就开了声音）。 */
  async previewVoice(voice: Voice, player = 0): Promise<void> {
    await this.unlock();
    if (!this.ready || this.muted_) return;
    this.screamAs(voice, player, 0);
  }

  /** 这一页放声音（start 叫过了）。电视局的手柄页不放：不去碰人家手机上正在放的歌。 */
  private on = false;
  private readonly heard = new Set<() => void>();
  private tell(): void {
    for (const f of this.heard) f();
  }

  /**
   * 这一页要放声音，页面一打开就叫。能不能自己响看浏览器：从桌子那页点过来的 Chrome、允许这个网站自动播放的 Safari 马上就响；
   * 别的要等人点一下屏幕、按一下键（哪儿都行），这时候 blocked 是真的，大屏上就写着「点一下屏幕，打开声音」。
   *
   * main：放整场声音的那台（大屏、房主的手机）。iPhone 侧面的静音键关不掉它（12-26 Steve：大屏没有声音。他的 iPhone 一直静音，
   * 当大屏投到电视上，点了也不响）。加入的手机跟着静音键走，也不打断它自己在放的歌。
   */
  start(main: boolean): void {
    if (this.on) return;
    this.on = true;
    if (!main) soundAs('ambient');
    setEnabled(!this.muted_);
    initAudio();
    // 旧的那个再也不响了，主站那套换了个新的：重新接
    onAudioReset(() => {
      this.ctx = null;
      this.master = null;
    });
    onAudioState(() => {
      this.take();
      this.tell();
    });
    if (main) tryAudio();
  }

  /** 想响，浏览器不让：等人点一下。 */
  get blocked(): boolean {
    return this.on && !this.muted_ && soundBlocked();
  }
  /** blocked、静音变了就叫 f。 */
  onState(f: () => void): void {
    this.heard.add(f);
  }

  /** 新的一局开始：iPhone 收过通知以后会一直说在响、其实没声，趁倒数前停一下再起就好了（别的设备什么都不做）。 */
  refresh(): void {
    if (this.on && this.ready) void refreshAudio();
  }

  /** 主站那套的 AudioContext 能响了：把自己的总音量接上去。 */
  private take(): void {
    if (this.ctx && this.ctx.state !== 'closed') return;
    if (!audioRunning()) return;
    const ctx = bus()?.c;
    if (!ctx) return;
    this.ctx = ctx;
    const master = ctx.createGain();
    master.gain.value = this.muted_ ? 0 : 0.8;
    this.master = master;
    // 总线上压一下，几个人同时尖叫也不破
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);
    if (this.noiseBuf?.sampleRate !== ctx.sampleRate) {
      const len = ctx.sampleRate;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }
  }

  /** 在手指点的那一下里叫：开声音，等它真的能响（等不到就算了，最多半秒）。 */
  async unlock(): Promise<void> {
    if (!this.on) soundAs('ambient');
    unlockAudio();
    for (let i = 0; i < 12; i++) {
      this.take();
      if (this.ready) return;
      await new Promise((r) => setTimeout(r, 40));
    }
  }

  // ---------------------------------------------------------------- 事件 → 声音

  handleEvents(sim: SimView, events: readonly SimEvent[]): void {
    if (!this.open) return;
    for (const ev of events) {
      switch (ev.type) {
        case 'bell': {
          const pan = this.pan(ev.x, ev.y);
          // Inharmonic partials give the small copper bell a long, clear tail.
          for (const [ratio, vol] of [[1, 0.28], [2.76, 0.11], [5.4, 0.045]]) this.tone({ freq: 523 * ratio!, wave: 'sine', dur: 1.5, attack: 0.004, vol, pan });
          break;
        }
        case 'sneeze': {
          const pan = this.pan(ev.x, ev.y);
          // "Ah…" is a rising hum; "choo!" a burst of breath.
          if (ev.phase === 'hold') this.tone({ freq: 260, to: 520, wave: 'triangle', dur: 0.55, attack: 0.05, vol: 0.12, pan });
          else this.noise({ dur: ev.strong ? 0.35 : 0.22, vol: ev.strong ? 0.32 : 0.2, filter: { type: 'bandpass', freq: 2400, to: 700 }, pan });
          break;
        }
        case 'thrust':
          if (ev.on) this.noise({ dur: 0.3, vol: 0.14, filter: { type: 'lowpass', freq: 900, to: 400 }, pan: this.pan(ev.x, ev.y) });
          break;
        case 'flip': {
          const pan = this.pan(ev.x, ev.y);
          if (ev.phase === 'warn') this.tone({ freq: 440, to: 660, wave: 'square', dur: 0.2, vol: 0.08, pan, lowpass: 1600 });
          else this.tone({ freq: ev.up ? 180 : 360, to: ev.up ? 360 : 180, wave: 'sine', dur: 0.4, vol: 0.16, pan });
          break;
        }
        case 'claw': {
          const pan = this.pan(ev.x, ev.y);
          if (ev.phase === 'close') this.tone({ freq: 220, to: 140, wave: 'square', dur: 0.12, vol: 0.12, pan, lowpass: 1400 });
          else if (ev.phase === 'open') this.tone({ freq: 160, to: 240, wave: 'square', dur: 0.1, vol: 0.09, pan, lowpass: 1400 });
          else this.tone({ freq: 523, to: 784, wave: 'triangle', dur: 0.25, vol: 0.12, pan });
          break;
        }
        case 'flour':
          if (ev.phase === 'burst') this.noise({ dur: 0.45, vol: 0.2, filter: { type: 'lowpass', freq: 1700, to: 450 }, pan: this.pan(ev.x, ev.y) });
          break;
        case 'grill': {
          const pan = this.pan(ev.x, ev.y);
          this.noise({ dur: 0.18, vol: 0.2, filter: { type: 'highpass', freq: 3200 }, pan });
          this.tone({ freq: 150, to: 80, wave: 'sawtooth', dur: 0.12, vol: 0.12, pan, lowpass: 1800 });
          break;
        }
        case 'grab': {
          const pan = this.pan(ev.x, ev.y);
          if (!this.throttle(`grab${ev.player}`, 0.06)) break;
          if (ev.kind === 'rope') this.tone({ freq: 300, to: 210, wave: 'triangle', dur: 0.16, vol: 0.35, pan });
          else if (ev.kind === 'player') this.tone({ freq: 640, to: 900, wave: 'sine', dur: 0.1, vol: 0.3, pan });
          else if (ev.kind === 'prop') this.tone({ freq: 150, wave: 'square', dur: 0.06, vol: 0.18, pan, lowpass: 600 });
          else {
            this.tone({ freq: 190, to: 150, wave: 'sine', dur: 0.08, vol: 0.4, pan });
            this.noise({ dur: 0.04, vol: 0.18, filter: { type: 'highpass', freq: 2500 }, pan });
          }
          break;
        }
        case 'release':
          if (this.throttle(`rel${ev.player}`, 0.08)) this.tone({ freq: 520, to: 240, wave: 'sine', dur: 0.07, vol: 0.2, pan: this.pan(ev.x, ev.y) });
          break;
        case 'land': {
          const p = sim.players[ev.player];
          const pan = p ? this.pan(p.body.x, p.body.y) : 0;
          const v = Math.min(1, ev.speed / 1200);
          this.tone({ freq: 95, to: 60, wave: 'sine', dur: 0.12, vol: 0.25 + 0.45 * v, pan });
          this.noise({ dur: 0.06, vol: 0.12 + 0.2 * v, filter: { type: 'lowpass', freq: 900 }, pan });
          break;
        }
        case 'death': {
          const pan = this.pan(ev.x, ev.y);
          this.scream(ev.player, pan);
          if (ev.cause === 'zap') {
            // 电：一声嗞，带点抖
            this.tone({ freq: 110, to: 90, wave: 'sawtooth', dur: 0.32, vol: 0.22, pan, vibrato: [35, 38], lowpass: 2400 });
            this.noise({ dur: 0.25, vol: 0.18, filter: { type: 'bandpass', freq: 3200, q: 2 }, pan });
          } else if (ev.cause === 'hot') {
            // 烫：滋啦一下，往下滑
            this.noise({ dur: 0.45, vol: 0.22, filter: { type: 'highpass', freq: 2500, to: 5000 }, pan });
            this.tone({ freq: 300, to: 140, wave: 'sine', dur: 0.2, vol: 0.15, pan });
          } else if (ev.cause === 'spike') {
            // 扎：短促一声啵
            this.tone({ freq: 900, to: 300, wave: 'triangle', dur: 0.09, vol: 0.3, pan });
            this.noise({ dur: 0.05, vol: 0.15, filter: { type: 'lowpass', freq: 1800 }, pan });
          } else if (sim.level.world === 'snow') this.poof(pan);
          else if (sim.level.world === 'space') this.drift(pan);
          else this.splash(pan, (sim.level.world ?? 'table') === 'table');
          break;
        }
        case 'respawn': {
          const p = sim.players[ev.player];
          const pan = p ? this.pan(p.body.x, p.body.y) : 0;
          if (ev.summoned) {
            this.tone({ freq: 700, to: 1100, wave: 'sine', dur: 0.08, vol: 0.25, pan });
            this.tone({ freq: 900, to: 1400, wave: 'sine', dur: 0.1, vol: 0.25, pan, delay: 0.09 });
          } else {
            this.tone({ freq: 260, to: 620, wave: 'sine', dur: 0.26, vol: 0.3, pan, vibrato: [12, 9] });
            this.tone({ freq: 120, to: 70, wave: 'sine', dur: 0.1, vol: 0.3, pan, delay: 0.42 });
          }
          break;
        }
        case 'checkpoint':
          this.tone({ freq: 659, wave: 'sine', dur: 0.22, vol: 0.3 });
          this.tone({ freq: 880, wave: 'sine', dur: 0.4, vol: 0.3, delay: 0.12 });
          this.tone({ freq: 1319, wave: 'triangle', dur: 0.5, vol: 0.12, delay: 0.12 });
          break;
        case 'envelope': {
          // 红包（A9b）：叮叮两声，像铜钱
          const pan = this.pan(ev.x, ev.y);
          this.tone({ freq: 1320, wave: 'triangle', dur: 0.12, vol: 0.28, pan });
          this.tone({ freq: 1760, wave: 'triangle', dur: 0.22, vol: 0.24, pan, delay: 0.08 });
          this.tone({ freq: 2640, wave: 'sine', dur: 0.25, vol: 0.08, pan, delay: 0.08 });
          break;
        }
        case 'raincatch': {
          // 红包雨（11-26）：接到一个叮一声，短一点（一会儿接好多个，不能太吵），每个人音高差一点
          if (!this.throttle(`rain${ev.player}`, 0.06)) break;
          const pan = this.pan(ev.x, ev.y);
          const f = 1320 * (1 + (ev.player % 6) * 0.05);
          this.tone({ freq: f, wave: 'triangle', dur: 0.08, vol: 0.18, pan });
          this.tone({ freq: f * 1.33, wave: 'triangle', dur: 0.14, vol: 0.14, pan, delay: 0.05 });
          break;
        }
        case 'gold': {
          // 抢金元宝（A9d）：抓住叮当一声；每攒一秒响一下，越来越高；元宝回到中间呼一声
          const pan = this.pan(ev.x, ev.y);
          if (ev.player < 0) {
            this.noise({ dur: 0.4, vol: 0.14, filter: { type: 'bandpass', freq: 900, q: 1, to: 2600 }, attack: 0.05, pan });
            break;
          }
          if (ev.t === 0) {
            this.tone({ freq: 1568, wave: 'triangle', dur: 0.14, vol: 0.22, pan });
            this.tone({ freq: 2093, wave: 'triangle', dur: 0.2, vol: 0.18, pan, delay: 0.06 });
          } else this.tone({ freq: 660 + ev.t * 110, wave: 'sine', dur: 0.1, vol: 0.2, pan });
          break;
        }
        case 'drone': {
          // 外卖无人机（A9c）：来了叮咚一声加嗡嗡；带人走往上嗡一声；飞走嗡声往下
          const pan = this.pan(ev.x, ev.y);
          if (ev.phase === 'arrive') {
            this.tone({ freq: 988, wave: 'sine', dur: 0.25, vol: 0.22, pan });
            this.tone({ freq: 784, wave: 'sine', dur: 0.4, vol: 0.22, pan, delay: 0.22 });
          }
          const [f0, f1] = ev.phase === 'leave' ? [190, 120] : ev.phase === 'carry' ? [150, 210] : [120, 170];
          this.tone({ freq: f0, to: f1, wave: 'sawtooth', dur: 1.4, vol: 0.06, pan, lowpass: 900, vibrato: [8, 31] });
          this.noise({ dur: 1.2, vol: 0.05, filter: { type: 'bandpass', freq: 1800, q: 0.8 }, attack: 0.2, pan });
          break;
        }
        case 'vent': {
          // 蒸笼喷汽（后厨，A10）：快喷了盖子咔哒咔哒跳三下，喷了呲的一声长汽；离大家远的那几摞不响（一关好几摞，不吵）
          const near = sim.players.some((p) => !p.dead && Math.hypot(p.body.x - ev.x, p.body.y - ev.y) < 700);
          if (!near || !this.throttle(`vent${ev.index}`, 0.3)) break;
          const pan = this.pan(ev.x, ev.y);
          if (ev.phase === 'warn') {
            for (let k = 0; k < 3; k++) this.noise({ dur: 0.03, vol: 0.12, filter: { type: 'bandpass', freq: 1800 + k * 300, q: 3 }, pan, delay: k * 0.13 });
          } else {
            this.noise({ dur: 1.1, vol: 0.16, filter: { type: 'bandpass', freq: 3600, to: 1500, q: 0.9 }, attack: 0.04, pan });
            this.noise({ dur: 0.5, vol: 0.08, filter: { type: 'lowpass', freq: 600 }, attack: 0.02, pan });
          }
          break;
        }
        case 'escort': {
          // 护送大元宝（11-26）：送到了是一串金币叮当往上走；掉了回去是低低两声
          const pan = this.pan(ev.x, ev.y);
          if (ev.phase === 'home') {
            for (const [k, f] of [1047, 1319, 1568, 2093].entries()) this.tone({ freq: f, wave: 'triangle', dur: 0.18, vol: 0.16, pan, delay: k * 0.07 });
            this.tone({ freq: 2637, wave: 'sine', dur: 0.4, vol: 0.08, pan, delay: 0.3 });
          } else {
            this.tone({ freq: 392, to: 330, wave: 'triangle', dur: 0.16, vol: 0.14, pan });
            this.tone({ freq: 294, to: 247, wave: 'triangle', dur: 0.22, vol: 0.14, pan, delay: 0.14 });
          }
          break;
        }
        case 'tray': {
          // 端托盘（后厨，A10）：翻了是盘子哐当一声加点心掉一地；回来了轻轻叮咚；端进终点亮三声
          const pan = this.pan(ev.x, ev.y);
          if (ev.phase === 'spill') {
            this.tone({ freq: 1250, to: 820, wave: 'triangle', dur: 0.35, vol: 0.22, pan, vibrato: [9, 40] });
            this.noise({ dur: 0.18, vol: 0.22, filter: { type: 'highpass', freq: 2500 }, pan });
            for (let k = 0; k < 3; k++) this.tone({ freq: 240 - k * 30, to: 120, wave: 'sine', dur: 0.08, vol: 0.2, pan, delay: 0.12 + k * 0.09 });
          } else if (ev.phase === 'back') {
            this.tone({ freq: 523, wave: 'sine', dur: 0.14, vol: 0.14, pan });
            this.tone({ freq: 659, wave: 'sine', dur: 0.2, vol: 0.14, pan, delay: 0.1 });
          } else {
            for (const [k, f] of [784, 988, 1175].entries()) this.tone({ freq: f, wave: 'triangle', dur: 0.22, vol: 0.18, pan, delay: k * 0.08 });
          }
          break;
        }
        case 'key': {
          // 老宅找钥匙（A10）：找到了叮铃铃一串；开锁咔哒一声加两下亮的；掉了回来呼一声；门锁着哐啷哐啷晃两下
          const pan = this.pan(ev.x, ev.y);
          if (ev.phase === 'found') {
            for (const [k, f] of [1568, 2093, 2637].entries()) this.tone({ freq: f, wave: 'triangle', dur: 0.16, vol: 0.18, pan, delay: k * 0.06 });
          } else if (ev.phase === 'unlock') {
            this.noise({ dur: 0.05, vol: 0.25, filter: { type: 'bandpass', freq: 2600, q: 3 }, pan });
            this.tone({ freq: 180, to: 120, wave: 'square', dur: 0.08, vol: 0.18, pan, lowpass: 1200, delay: 0.05 });
            this.tone({ freq: 1047, wave: 'sine', dur: 0.25, vol: 0.2, pan, delay: 0.14 });
            this.tone({ freq: 1568, wave: 'triangle', dur: 0.4, vol: 0.16, pan, delay: 0.22 });
          } else if (ev.phase === 'back') {
            this.noise({ dur: 0.35, vol: 0.12, filter: { type: 'bandpass', freq: 900, q: 1, to: 2400 }, attack: 0.05, pan });
          } else if (this.throttle(`locked${ev.index}`, 1)) {
            for (let k = 0; k < 2; k++) {
              this.noise({ dur: 0.06, vol: 0.2, filter: { type: 'bandpass', freq: 1500 + k * 400, q: 4 }, pan, delay: k * 0.14 });
              this.tone({ freq: 140, to: 100, wave: 'square', dur: 0.06, vol: 0.12, pan, lowpass: 800, delay: k * 0.14 });
            }
          }
          break;
        }
        case 'lever': {
          // 太空站的拉杆：拉下去咔嗒一声加一声短的「嘀」，松开轻一点
          const pan = this.pan(ev.x, ev.y);
          if (ev.on) {
            this.noise({ dur: 0.05, vol: 0.2, filter: { type: 'bandpass', freq: 1800, q: 3 }, pan });
            this.tone({ freq: 880, wave: 'square', dur: 0.07, vol: 0.08, pan, lowpass: 2400, delay: 0.05 });
          } else this.tone({ freq: 440, to: 330, wave: 'triangle', dur: 0.06, vol: 0.1, pan });
          break;
        }
        case 'float': {
          // 飘进失重区：呼的一声往上，飘出来往下
          if (!this.throttle(`float${ev.player}`, 0.5)) break;
          const pan = this.pan(ev.x, ev.y);
          this.tone({ freq: ev.on ? 300 : 520, to: ev.on ? 620 : 260, wave: 'sine', dur: 0.35, vol: 0.1, pan, vibrato: [6, 7] });
          break;
        }
        case 'lamp': {
          // 墙上的灯点着了：噗的一小声，加一点暖的嗡
          const pan = this.pan(ev.x, ev.y);
          this.noise({ dur: 0.25, vol: 0.14, filter: { type: 'bandpass', freq: 700, to: 1800, q: 1.2 }, attack: 0.02, pan });
          this.tone({ freq: 392, to: 523, wave: 'sine', dur: 0.3, vol: 0.12, pan });
          break;
        }
        case 'plate': {
          // 踩板门（11-13）：踩下去咔哒一声，抬起来轻一点、高一点
          const pan = this.pan(ev.x, ev.y);
          if (ev.on) {
            this.tone({ freq: 220, to: 140, wave: 'square', dur: 0.06, vol: 0.18, pan, lowpass: 1400 });
            this.noise({ dur: 0.04, vol: 0.18, filter: { type: 'bandpass', freq: 2400, q: 2 }, pan });
          } else this.tone({ freq: 330, to: 420, wave: 'triangle', dur: 0.05, vol: 0.1, pan });
          break;
        }
        case 'gate': {
          // 门开始挪：一声低的隆隆，开往上滑、关往下滑
          const pan = this.pan(ev.x, ev.y);
          this.noise({ dur: 0.7, vol: 0.16, filter: { type: 'lowpass', freq: ev.open ? 300 : 500, to: ev.open ? 700 : 200 }, attack: 0.05, pan });
          this.tone({ freq: ev.open ? 70 : 90, to: ev.open ? 95 : 60, wave: 'sawtooth', dur: 0.6, vol: 0.08, pan, lowpass: 400 });
          break;
        }
        case 'emote': {
          // 表情（11-25）：啵的一声往上挑，每个座位音高不一样
          const pan = this.pan(ev.x, ev.y);
          const f = 520 + (ev.player % 6) * 70;
          this.tone({ freq: f, to: f * 1.5, wave: 'sine', dur: 0.08, vol: 0.16, pan });
          this.tone({ freq: f * 1.5, wave: 'triangle', dur: 0.1, vol: 0.1, pan, delay: 0.07 });
          break;
        }
        case 'boulder': {
          // 推大石头（11-26）掉出去回到原地：闷闷地咚一下
          const pan = this.pan(ev.x, ev.y);
          this.tone({ freq: 90, to: 60, wave: 'sine', dur: 0.35, vol: 0.2, pan });
          this.noise({ dur: 0.25, vol: 0.1, filter: { type: 'lowpass', freq: 400 }, pan });
          break;
        }
        case 'cheer': {
          // 观众起哄（11-26）：轻轻啵一声，起得密了就省掉几声
          if (!this.throttle('cheer', 0.12)) break;
          const f = 760 + Math.random() * 260;
          this.tone({ freq: f, to: f * 1.25, wave: 'sine', dur: 0.06, vol: 0.06 });
          break;
        }
        case 'crowdvote': {
          // 观众投票开了：叮咚
          this.tone({ freq: 660, wave: 'triangle', dur: 0.16, vol: 0.12 });
          this.tone({ freq: 880, wave: 'triangle', dur: 0.24, vol: 0.12, delay: 0.14 });
          break;
        }
        case 'crowdbet': {
          // 这一局第一个掉的：押中了三个音往上，没押中两个音往下
          if (ev.hits.length) [660, 830, 990].forEach((f, k) => this.tone({ freq: f, wave: 'sine', dur: 0.12, vol: 0.1, delay: k * 0.08 }));
          else [520, 390].forEach((f, k) => this.tone({ freq: f, wave: 'triangle', dur: 0.18, vol: 0.08, delay: k * 0.12 }));
          break;
        }
        case 'crowdfx': {
          // 观众投出来的那一样开始：刮风呼的一声，变轻往上飘，变重往下沉，慢动作像磁带慢下来，力气满往上走四个音
          if (!ev.on) break;
          const side = ev.dir < 0 ? -0.6 : 0.6;
          if (ev.fx === 'wind') this.noise({ dur: 1.4, vol: 0.22, attack: 0.25, filter: { type: 'bandpass', freq: 400, to: 1400, q: 0.8 }, pan: side });
          else if (ev.fx === 'float') this.tone({ freq: 300, to: 900, wave: 'sine', dur: 0.9, vol: 0.12, vibrato: [12, 6] });
          else if (ev.fx === 'heavy') {
            this.tone({ freq: 160, to: 55, wave: 'sawtooth', dur: 0.6, vol: 0.14, lowpass: 500 });
            this.noise({ dur: 0.3, vol: 0.1, filter: { type: 'lowpass', freq: 300 }, delay: 0.45 });
          } else if (ev.fx === 'slow') this.tone({ freq: 520, to: 130, wave: 'triangle', dur: 1.0, vol: 0.12 });
          else [392, 523, 659, 784].forEach((f, k) => this.tone({ freq: f, wave: k === 3 ? 'triangle' : 'sine', dur: k === 3 ? 0.3 : 0.1, vol: 0.12, delay: k * 0.07 }));
          break;
        }
        case 'achv': {
          // 成就（11-25）：叮叮叮往上走三个音，最后一个亮一点
          const pan = this.pan(ev.x, ev.y);
          const notes = [784, 988, 1319];
          notes.forEach((f, k) => this.tone({ freq: f, wave: k === 2 ? 'triangle' : 'sine', dur: k === 2 ? 0.35 : 0.12, vol: 0.14, pan, delay: k * 0.09 }));
          break;
        }
        case 'fart': {
          // 放屁键（11-25）：低的锯齿波加大颤音，滤掉尖的；三种：短的「噗」、长的「噗噜噜」、尖的「噗～」，每个座位音高差一点
          const pan = this.pan(ev.x, ev.y);
          const k = 1 + (ev.player % 6) * 0.06;
          if (ev.kind === 1) {
            this.tone({ freq: 110 * k, to: 70 * k, wave: 'square', dur: 0.55, vol: 0.16, vibrato: [30, 24], lowpass: 600, attack: 0.02, pan });
            this.tone({ freq: 90 * k, to: 60 * k, wave: 'sawtooth', dur: 0.16, vol: 0.12, vibrato: [25, 30], lowpass: 600, delay: 0.5, pan });
            this.noise({ dur: 0.5, vol: 0.04, filter: { type: 'lowpass', freq: 500 }, attack: 0.02, pan });
          } else if (ev.kind === 2) {
            this.tone({ freq: 150 * k, to: 110 * k, wave: 'sawtooth', dur: 0.1, vol: 0.12, vibrato: [30, 35], lowpass: 900, pan });
            this.tone({ freq: 320 * k, to: 200 * k, wave: 'square', dur: 0.32, vol: 0.11, vibrato: [60, 45], lowpass: 1500, delay: 0.06, pan });
          } else {
            this.tone({ freq: 140 * k, to: 90 * k, wave: 'sawtooth', dur: 0.2, vol: 0.2, vibrato: [35, 38], lowpass: 900, attack: 0.01, pan });
            this.noise({ dur: 0.15, vol: 0.05, filter: { type: 'lowpass', freq: 700 }, pan });
          }
          break;
        }
        case 'item': {
          // 道具（A9）：速冻叮一声加冰碴，荷叶呼的一下，拉面吸溜一声；没用成闷闷一声
          const pan = this.pan(ev.x, ev.y);
          if (!ev.ok) {
            this.tone({ freq: 180, to: 120, wave: 'square', dur: 0.08, vol: 0.18, pan, lowpass: 500 });
          } else if (ev.item === 'freeze') {
            this.tone({ freq: 1400, to: 2200, wave: 'sine', dur: 0.12, vol: 0.28, pan });
            this.tone({ freq: 1900, wave: 'triangle', dur: 0.3, vol: 0.14, pan, delay: 0.06 });
            this.noise({ dur: 0.12, vol: 0.14, filter: { type: 'highpass', freq: 6000 }, pan });
          } else if (ev.item === 'leaf') {
            this.noise({ dur: 0.35, vol: 0.2, filter: { type: 'bandpass', freq: 900, to: 300, q: 1.5 }, pan });
            this.tone({ freq: 500, to: 700, wave: 'sine', dur: 0.15, vol: 0.15, pan });
          } else {
            this.tone({ freq: 220, to: 520, wave: 'triangle', dur: 0.26, vol: 0.3, pan, vibrato: [18, 24] });
            this.noise({ dur: 0.2, vol: 0.1, filter: { type: 'lowpass', freq: 1200 }, pan, delay: 0.05 });
          }
          break;
        }
        case 'itemEnd': {
          const pan = this.pan(ev.x, ev.y);
          if (ev.item === 'freeze') {
            // 冰化开：咔一声
            this.noise({ dur: 0.12, vol: 0.22, filter: { type: 'highpass', freq: 3000 }, pan });
            this.tone({ freq: 900, to: 400, wave: 'triangle', dur: 0.1, vol: 0.18, pan });
          } else if (ev.item === 'noodle') {
            // 面条断了：嘣
            this.tone({ freq: 600, to: 200, wave: 'triangle', dur: 0.09, vol: 0.25, pan });
            this.noise({ dur: 0.05, vol: 0.12, filter: { type: 'lowpass', freq: 2000 }, pan });
          } else {
            this.noise({ dur: 0.25, vol: 0.12, filter: { type: 'bandpass', freq: 500, to: 250, q: 1.5 }, pan });
          }
          break;
        }
        case 'bounce': {
          const s = sim.springs[ev.spring];
          const pan = s ? this.pan(s.x, s.y) : 0;
          this.tone({ freq: 180, to: 760, wave: 'triangle', dur: 0.22, vol: 0.35, pan, vibrato: [30, 18] });
          break;
        }
        case 'fade': {
          const f = sim.fadings[ev.index];
          const pan = f ? this.pan(f.x, f.y) : 0;
          if (ev.on) this.tone({ freq: 420, to: 520, wave: 'sine', dur: 0.08, vol: 0.15, pan });
          else for (let k = 0; k < 4; k++) this.noise({ dur: 0.07, vol: 0.22, filter: { type: 'lowpass', freq: 1400 - k * 250 }, pan, delay: k * 0.05 });
          break;
        }
        case 'betrayal':
          this.ooh();
          break;
        case 'finish': {
          // 比谁先：有人到了，亮一声（第一个到的高一点）
          const up = ev.place === 1 ? 1.25 : 1;
          this.tone({ freq: 784 * up, wave: 'sine', dur: 0.18, vol: 0.3 });
          this.tone({ freq: 1046 * up, wave: 'triangle', dur: 0.4, vol: 0.22, delay: 0.1 });
          break;
        }
        case 'crumble': {
          // 塌了：一串碎响加一声闷的
          const pan = this.pan(ev.x + ev.w / 2, ev.y);
          for (let k = 0; k < 5; k++) this.noise({ dur: 0.08, vol: 0.2, filter: { type: 'lowpass', freq: 1600 - k * 220 }, pan, delay: k * 0.045 });
          this.tone({ freq: 90, to: 55, wave: 'sine', dur: 0.25, vol: 0.3, pan });
          break;
        }
        case 'slip':
          // 坐不住：手滑了，吱一下
          this.tone({ freq: 1100, to: 420, wave: 'sine', dur: 0.12, vol: 0.22 });
          break;
        case 'tide':
          if (ev.phase === 'rise') {
            // 涨潮（A12）开始涨：一声低沉的号，底下咕嘟咕嘟
            this.tone({ freq: 110, to: 92, wave: 'triangle', dur: 0.7, vol: 0.28 });
            this.noise({ dur: 0.9, vol: 0.12, filter: { type: 'lowpass', freq: 380 }, attack: 0.1 });
          } else {
            // 水退下去：一阵往下走的哗
            this.noise({ dur: 0.6, vol: 0.14, filter: { type: 'bandpass', freq: 1800, to: 500, q: 0.8 }, attack: 0.04 });
          }
          break;
        case 'creak': {
          // 会塌的台子（A12）有人碰了：吱嘎一声，再两下咔
          const pan = this.pan(ev.x + ev.w / 2, ev.y);
          this.tone({ freq: 190, to: 120, wave: 'sawtooth', dur: 0.32, vol: 0.12, lowpass: 900, pan });
          for (let k = 0; k < 2; k++) this.noise({ dur: 0.04, vol: 0.14, filter: { type: 'highpass', freq: 2200 }, pan, delay: 0.22 + k * 0.09 });
          break;
        }
        case 'bonk': {
          // 摆锤撞飞人（A12）：「哐」一声，带点回响
          const pan = this.pan(ev.x, ev.y);
          this.tone({ freq: 520, to: 260, wave: 'square', dur: 0.18, vol: 0.16, lowpass: 2200, pan });
          this.tone({ freq: 780, to: 700, wave: 'sine', dur: 0.5, vol: 0.08, pan, delay: 0.02 });
          this.noise({ dur: 0.06, vol: 0.18, filter: { type: 'highpass', freq: 1800 }, pan });
          break;
        }
        case 'wind': {
          // 阵风（A12）：起风丝是轻轻一声，开始刮是一大阵「呼」
          const pan = this.pan(ev.x, ev.y);
          if (ev.phase === 'warn') this.noise({ dur: 0.6, vol: 0.05, filter: { type: 'bandpass', freq: 600, to: 1100, q: 1.2 }, attack: 0.3, pan });
          else this.noise({ dur: 1.3, vol: 0.16, filter: { type: 'bandpass', freq: 500, to: 1500, q: 0.9 }, attack: 0.15, pan });
          break;
        }
        case 'regrow':
          // 塌了的台子长回来：轻轻一声「啵」
          this.tone({ freq: 420, to: 720, wave: 'sine', dur: 0.14, vol: 0.14, pan: this.pan(ev.x + ev.w / 2, ev.y) });
          break;
        case 'tired':
          // 手酸到底了（A11）：呼一大口气（气声往下走），再一声闷的「唔」
          this.noise({ dur: 0.35, vol: 0.16, filter: { type: 'lowpass', freq: 1400, to: 300 }, attack: 0.02 });
          this.tone({ freq: 260, to: 150, wave: 'triangle', dur: 0.3, vol: 0.15, delay: 0.05 });
          break;
        case 'win':
          if (ev.late && !ev.who?.length) this.timesUp();
          else this.fanfare();
          break;
        default:
          break;
      }
    }
  }

  // ---------------------------------------------------------------- 具体的声音

  /** 倒数：3、2、1 一声，开始一声高的。 */
  countdown(n: number): void {
    if (!this.open) return;
    if (n > 0) this.tone({ freq: 880, wave: 'sine', dur: 0.08, vol: 0.25 });
    else {
      this.tone({ freq: 1320, wave: 'sine', dur: 0.3, vol: 0.3 });
      this.tone({ freq: 1760, wave: 'triangle', dur: 0.3, vol: 0.1 });
    }
  }

  /** 亮起一颗星、教学过了一步：叮的一声，一颗比一颗高。 */
  star(i: number): void {
    if (!this.open) return;
    const f = [784, 988, 1319, 1568][Math.max(0, Math.min(3, i))] as number;
    this.tone({ freq: f, wave: 'triangle', dur: 0.32, vol: 0.2 });
    this.tone({ freq: f * 2, wave: 'sine', dur: 0.42, vol: 0.09 });
  }
  /** 时间到、没有人赢：往下的两声。 */
  private timesUp(): void {
    this.tone({ freq: 392, to: 370, wave: 'triangle', dur: 0.22, vol: 0.2 });
    this.tone({ freq: 294, to: 247, wave: 'triangle', dur: 0.5, vol: 0.22, delay: 0.24 });
  }
  /** 派对夜的记分板：往上爬一格一声，一声比一声高（五声音阶）。 */
  climb(k: number): void {
    if (!this.open) return;
    const f = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760, 2093, 2349][Math.max(0, Math.min(11, k))] as number;
    this.tone({ freq: f, wave: 'triangle', dur: 0.2, vol: 0.17 });
    this.tone({ freq: f * 2, wave: 'sine', dur: 0.14, vol: 0.05 });
  }
  /** 皇冠落到头上：咚的一声，跟着一串往上的，最后一个大和弦。 */
  crowned(): void {
    if (!this.open) return;
    this.tone({ freq: 196, to: 98, wave: 'triangle', dur: 0.28, vol: 0.3 });
    this.noise({ dur: 0.9, vol: 0.12, filter: { type: 'highpass', freq: 5200 } });
    [523, 659, 784, 1047].forEach((freq, i) => this.tone({ freq, wave: 'triangle', dur: 0.22, vol: 0.17, delay: 0.1 + i * 0.09 }));
    for (const freq of [523, 784, 1047, 1319, 1568]) this.tone({ freq, wave: 'triangle', dur: 1.5, attack: 0.02, vol: 0.12, delay: 0.5 });
  }
  /** 界面的小声。 */
  tick(): void {
    if (!this.open) return;
    this.tone({ freq: 1200, to: 900, wave: 'sine', dur: 0.04, vol: 0.12 });
  }

  /** 尖叫：按这个人选的嗓子叫；默认按座位分四个音高。 */
  private scream(player: number, pan: number): void {
    this.screamAs(this.voices[player] ?? 'auto', player, pan);
  }

  private screamAs(voice: Voice, player: number, pan: number): void {
    const seat = SCREAM_HZ[player % SCREAM_HZ.length] as number;
    switch (voice) {
      case 'high':
        // 尖嗓：又高又抖
        this.tone({ freq: 980, to: 520, wave: 'sawtooth', dur: 0.55, attack: 0.02, vol: 0.18, vibrato: [70, 14], pan, lowpass: 3600 });
        this.tone({ freq: 1960, to: 1040, wave: 'square', dur: 0.45, attack: 0.02, vol: 0.04, vibrato: [120, 14], pan, lowpass: 4200 });
        return;
      case 'low':
        // 粗嗓：低、长、往下沉
        this.tone({ freq: 230, to: 105, wave: 'sawtooth', dur: 0.8, attack: 0.04, vol: 0.3, vibrato: [10, 7], pan, lowpass: 1400 });
        this.tone({ freq: 460, to: 210, wave: 'square', dur: 0.6, attack: 0.04, vol: 0.05, vibrato: [18, 7], pan, lowpass: 1600 });
        return;
      case 'duck':
        // 鸭子：方波、鼻音、快颤，三声嘎
        for (let k = 0; k < 3; k++) this.tone({ freq: 620 - k * 60, to: 380 - k * 40, wave: 'square', dur: 0.16, attack: 0.01, vol: 0.14, vibrato: [90, 28], pan, lowpass: 1500, delay: k * 0.17 });
        return;
      case 'robot': {
        // 机器人：一格一格往下掉的音，方波
        const steps = [720, 640, 560, 480, 400, 330, 270];
        steps.forEach((f, k) => this.tone({ freq: f, wave: 'square', dur: 0.085, attack: 0.004, vol: 0.12, pan, lowpass: 2600, delay: k * 0.08 }));
        return;
      }
      case 'meow':
        // 喵（红包扭蛋机里扭的，11-25）：先往上挑，再拖着往下
        this.tone({ freq: 620, to: 1050, wave: 'triangle', dur: 0.14, attack: 0.02, vol: 0.18, pan });
        this.tone({ freq: 1050, to: 480, wave: 'sawtooth', dur: 0.55, attack: 0.02, vol: 0.13, vibrato: [25, 9], pan, lowpass: 1800, delay: 0.12 });
        this.tone({ freq: 2100, to: 960, wave: 'sine', dur: 0.5, attack: 0.02, vol: 0.04, pan, delay: 0.12 });
        return;
      case 'opera':
        // 歌剧：先唱上去，再长长地滑下来，宽颤音
        this.tone({ freq: 660, to: 880, wave: 'triangle', dur: 0.32, attack: 0.05, vol: 0.22, vibrato: [22, 6], pan });
        this.tone({ freq: 880, to: 330, wave: 'triangle', dur: 0.9, attack: 0.05, vol: 0.22, vibrato: [30, 6], pan, delay: 0.3 });
        this.tone({ freq: 1760, to: 660, wave: 'sine', dur: 0.9, attack: 0.05, vol: 0.05, vibrato: [60, 6], pan, delay: 0.3 });
        return;
      default:
        // 默认：锯齿波带颤音一路往下滑，四个座位四个音高
        this.tone({ freq: seat * 1.15, to: seat * 0.5, wave: 'sawtooth', dur: 0.62, attack: 0.03, vol: 0.22, vibrato: [seat * 0.06, 11], pan, lowpass: 2400 });
        this.tone({ freq: seat * 2.3, to: seat * 1.0, wave: 'square', dur: 0.5, attack: 0.03, vol: 0.05, vibrato: [seat * 0.1, 11], pan, lowpass: 3000 });
    }
  }

  /** 太空站（A10）：飘出舱外，一声长长的呼，越来越远。 */
  private drift(pan: number): void {
    const d = 0.55;
    this.noise({ dur: 0.9, vol: 0.18, filter: { type: 'bandpass', freq: 1400, to: 300, q: 1.2 }, attack: 0.05, pan, delay: d });
    this.tone({ freq: 520, to: 140, wave: 'sine', dur: 0.8, vol: 0.12, pan, delay: d });
  }

  /** 雪山（A10）：掉进雪坑，闷闷的噗一声，带一点雪粒的沙沙。 */
  private poof(pan: number): void {
    const d = 0.55;
    this.noise({ dur: 0.45, vol: 0.45, filter: { type: 'lowpass', freq: 700, to: 180 }, attack: 0.01, pan, delay: d });
    this.noise({ dur: 0.3, vol: 0.1, filter: { type: 'bandpass', freq: 4200, q: 1 }, attack: 0.02, pan, delay: d + 0.05 });
  }

  private splash(pan: number, hot: boolean): void {
    const d = 0.55;
    this.noise({ dur: 0.35, vol: 0.5, filter: { type: 'lowpass', freq: hot ? 1100 : 1600, to: 300 }, attack: 0.01, pan, delay: d });
    for (let k = 0; k < 5; k++) this.tone({ freq: 900 + Math.random() * 900, to: 400, wave: 'sine', dur: 0.06, vol: 0.12, pan, delay: d + 0.08 + k * 0.05 });
    if (hot) this.noise({ dur: 0.9, vol: 0.12, filter: { type: 'bandpass', freq: 3200, q: 1.2 }, attack: 0.05, pan, delay: d + 0.2 });
  }

  /** 背叛：全场「哦——」，三个音一起往下滑。 */
  private ooh(): void {
    for (const f of [330, 415, 494]) this.tone({ freq: f, to: f * 0.78, wave: 'triangle', dur: 0.7, attack: 0.08, vol: 0.14, vibrato: [4, 6], lowpass: 1200 });
  }

  private fanfare(): void {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => {
      this.tone({ freq: f, wave: 'square', dur: 0.14, vol: 0.12, delay: i * 0.13, lowpass: 3000 });
      this.tone({ freq: f, wave: 'triangle', dur: 0.14, vol: 0.2, delay: i * 0.13 });
    });
    for (const f of [523, 659, 784, 1047, 1319]) {
      this.tone({ freq: f, wave: 'triangle', dur: 0.9, attack: 0.02, vol: 0.14, delay: 0.55 });
      this.tone({ freq: f * 1.003, wave: 'sine', dur: 0.9, attack: 0.02, vol: 0.1, delay: 0.55 });
    }
    this.noise({ dur: 0.5, vol: 0.12, filter: { type: 'highpass', freq: 4000 }, attack: 0.01, delay: 0.55 });
  }

  // ---------------------------------------------------------------- 合成

  private tone(o: ToneOpts): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    const t0 = ctx.currentTime + (o.delay ?? 0);
    const osc = ctx.createOscillator();
    osc.type = o.wave ?? 'sine';
    osc.frequency.setValueAtTime(o.freq, t0);
    if (o.to !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t0 + o.dur);
    const gain = ctx.createGain();
    const attack = o.attack ?? 0.005;
    const vol = o.vol ?? 0.3;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    let node: AudioNode = osc;
    let lfo: OscillatorNode | null = null;
    let depth: GainNode | null = null;
    if (o.vibrato) {
      lfo = ctx.createOscillator();
      lfo.frequency.value = o.vibrato[1];
      depth = ctx.createGain();
      depth.gain.value = o.vibrato[0];
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(t0);
      lfo.stop(t0 + o.dur + 0.05);
    }
    let f: BiquadFilterNode | null = null;
    if (o.lowpass) {
      f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.lowpass;
      node.connect(f);
      node = f;
    }
    node.connect(gain);
    const tail = this.out(gain, o.pan);
    tail.connect(master);
    osc.start(t0);
    osc.stop(t0 + o.dur + 0.05);
    releaseWhenDone(osc, [osc, lfo, depth, f, gain, tail]);
  }

  private noise(o: NoiseOpts): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || !this.noiseBuf) return;
    const t0 = ctx.currentTime + (o.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const gain = ctx.createGain();
    const attack = o.attack ?? 0.003;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(o.vol ?? 0.3, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    let node: AudioNode = src;
    let f: BiquadFilterNode | null = null;
    if (o.filter) {
      f = ctx.createBiquadFilter();
      f.type = o.filter.type;
      f.frequency.setValueAtTime(o.filter.freq, t0);
      if (o.filter.to) f.frequency.exponentialRampToValueAtTime(o.filter.to, t0 + o.dur);
      if (o.filter.q) f.Q.value = o.filter.q;
      node.connect(f);
      node = f;
    }
    node.connect(gain);
    const tail = this.out(gain, o.pan);
    tail.connect(master);
    src.start(t0);
    src.stop(t0 + o.dur + 0.05);
    releaseWhenDone(src, [src, f, gain, tail]);
  }

  private out(node: AudioNode, pan: number | undefined): AudioNode {
    const ctx = this.ctx as AudioContext;
    if (pan === undefined || !('createStereoPanner' in ctx)) return node;
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    node.connect(p);
    return p;
  }

  private pan(x: number, y: number): number {
    return this.panOf ? this.panOf(x, y) : 0;
  }

  /** 同一种声音太密就跳过（四个人一起抓地时不炸耳朵）。 */
  private throttle(key: string, gap: number): boolean {
    const now = this.ctx?.currentTime ?? 0;
    const last = this.lastAt.get(key) ?? -1;
    if (now - last < gap) return false;
    this.lastAt.set(key, now);
    return true;
  }
}

export const sfx = new Sfx();

/**
 * 手机局里每部手机只放跟自己那个人有关的声音，加上大家共有的（检查点、饼干、过关）：
 * 几部手机放在一张桌上，同一下抓不该从四部手机里各响一遍。
 */
export function heardBy(ev: SimEvent, me: number): boolean {
  switch (ev.type) {
    case 'betrayal':
      return ev.by === me || ev.victim === me;
    case 'summon':
      return ev.player === me || ev.who.includes(me);
    // 比谁先有人到了：大家都听得见
    case 'finish':
      return true;
    // 道具（A9）：用成的、劲过了的大家都听得见（谁冻住了、面条垂下来了、断了）；没用成的只给自己
    case 'item':
      return ev.ok || ev.player === me;
    case 'itemEnd':
      return true;
    // 表情、放屁、成就（11-25）是给大家听的；观众的（11-26）也是
    case 'emote':
    case 'fart':
    case 'achv':
    case 'cheer':
    case 'crowdvote':
    case 'crowdbet':
    case 'crowdfx':
      return true;
    // 红包是大家的（红包雨也是）
    case 'envelope':
    case 'raincatch':
      return true;
    default:
      return !('player' in ev) || ev.player === me;
  }
}
