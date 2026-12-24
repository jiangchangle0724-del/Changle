/**
 * 主机画面（A3）：Pixi 8。
 * 屏幕空间：背景（天空和三层视差剪影）→ 节日装饰（节日那几天）→ 背景粒子（蒸汽、雨）→ 世界 → 暗角和闪白。
 * 世界空间（跟镜头）：深渊的汤 → 关卡 → 物件 → 绳子 → 拖尾 → 糯米团 → 粒子 → 汤面（人掉进去就被盖住）。
 * 镜头：跟着活着的人的中心走，把所有人框进来就缩，到关卡边缘就停；摔死时抖一下、慢 0.3 秒。
 * 所有动效读 docs/hang-on.md 的「动效清单」，减弱动效模式下不抖不闪不拉伸。
 */
import { AlphaFilter, Application, Container, FillGradient, Graphics } from 'pixi.js';
import { CFG } from '../physics/config';
import type { Level, Pt } from '../physics/level';
import type { SimEvent } from '../physics/world';
import { moverAt, scrollFrame } from '../physics/motion';
import type { PlayerView, SimView } from './view';
import { DEFAULT_LOOK, type Look } from '../look';
import { EMOTE_SHOW_S, emoteWords, FART_REACH, FART_STINK_S } from '../emotes';
import { tr } from '../i18n';
import { CONFETTI, glow, hex, loadPaint, OUTLINE, PALETTES, picTexture, propFill, textures, worldOf, type Palette, type Textures, type WorldId } from './art';
import { Backdrop } from './backdrop';
import { holding, lineUp, type WinPose } from './cheer';
import { Darkness } from './dark';
import { Depth } from './depth';
import { Dumpling, STINK } from './dumpling';
import { Festive } from './festive';
import type { FestId } from '../fest';
import type { PlateId } from './plates';
import { Prints, type PrintView } from './prints';
import { drawStop, nextStop, Wayfind } from './wayfind';
import { moodOf } from './mood';
import { Foreground } from './fore';
import { FrameWatch } from './framewatch';
import { Particles } from './fx';
import { paintsOf, Terrain } from './terrain';
import { drawMechanics } from './mechanics';
import { drawFogAndRings, drawGrillsAndBells } from './mechanics-b';
import { drawBoulder } from './boulder';
import { chaseColors, drawChase, drawChaseHint } from './chase';
import { drawChaseBarrel } from './chase-barrel';
import { drawCrafts } from './crafts';
import { FACES, tint } from '../ui/pics';
import { drawClaw, drawFlipZones, drawPeppers, drawSneezeMeters } from './mechanics-c';
import { clawHead } from '../physics/mechanics-c';
import { ANCHOR, clearOf, EDGE, edgeSpot, fadePhoneControls, phoneAxis, phoneZoom, readPhoneLayout, type ViewRect } from '../pad/camera';

export interface Camera {
  x: number;
  y: number;
  z: number;
  /** 镜头抖（A14）：0 到 1，出事往上加、按真实时间往下掉；抖的幅度是它的平方（轻的几乎不动，重的才一震）。 */
  trauma: number;
}

/** 镜头抖到最大时横着、竖着各偏多少屏幕像素；trauma 每秒掉多少。 */
const SHAKE_X = 18;
const SHAKE_Y = 12;
const TRAUMA_DECAY = 1.5;
/** 电视的镜头到关卡两头最多往里让多少（画面宽的几成）。 */
const TV_EDGE = 0.2;
/** 镜头往前推多少（4%）、多快回来（每秒）。 */
const PUNCH_ZOOM = 0.04;
const PUNCH_DECAY = 4;
/** 出事给镜头加多少抖（A14，三档：轻的落地、开门，中的被撞、台子塌、涨水，重的摔死）。 */
const TRAUMA = { land: 0.3, key: 0.3, crumble: 0.4, tide: 0.4, bonk: 0.5, death: 0.75 } as const;
/** 洗衣房那关追人的是一只大木桶，不是一片雾。 */
const rolls = (l: Level): boolean => l.id === 'house-220' && l.scroll?.dir === 'right';

export interface PlayerStyle {
  name: string;
  color: string;
  look: Look;
}

interface Trail {
  pts: { x: number; y: number; a: number }[];
}

const STAR_COLORS = [0xfff6e9, 0xffd166, 0xffffff];
/**
 * 画布在页面里占多大（页面的 CSS 让它铺满屏幕）：量画布自己，不问 innerWidth。iPhone 从桌面图标打开、横过来的时候，
 * `resize` 先来，那一刻的 innerWidth 还是竖着的旧值，之后不再有 `resize`，画面就停在竖屏那么宽、右半边空着（12-21 Steve 的截图）。
 * 画布还没显示出来（量到 0）时先用窗口的大小，显示出来以后 ResizeObserver 会再叫一次。
 */
function boxOf(canvas: HTMLCanvasElement): [number, number] {
  // clientWidth 是转 90 度之前的大小（src/ui/rotate.ts），正好是要画的那么大
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  // 样式还没来的时候画布照自己的细度占地方，照着它改细度就越撑越大：比屏幕还大就当没量到
  const most = Math.max(innerWidth, innerHeight) + 2;
  return w >= 1 && h >= 1 && w <= most && h <= most ? [w, h] : [innerWidth, innerHeight];
}
/** 影子的颜色：月光一样的淡蓝，和谁的颜色都不像。 */
const GHOST = '#cfe3ff';

/** 台子塌了掉下来的碎块，按世界（A14）：桌布和木头、码头的木板、后厨的瓷盘和蒸笼、雪块、老宅的朽木和瓦、太空站的面板。 */
const CRUMBS: Record<WorldId, number[]> = {
  table: [0xe8d5b0, 0xb08050, 0xfff6e9],
  van: [0x9aa8c0, 0x5f6b85, 0xd8dde8],
  kitchen: [0xf4efe6, 0xc9b48a, 0xdfe6ea],
  snow: [0xffffff, 0xd6ecff, 0x9fc4e6],
  house: [0x7a5134, 0x4a3326, 0x3d4652],
  space: [0xc9d3e0, 0x8794a8, 0x6fd8ff],
};

export class Stage {
  readonly cam: Camera = { x: 300, y: 500, z: 1, trauma: 0 };
  /**
   * 大厅（3.0）：人站在画面的这一块里（画面上的框，src/ui/home.ts 量的），镜头推近到看得清脸，不跟着跑。
   * 不在大厅是 null。
   */
  home: { left: number; top: number; width: number; height: number } | null = null;
  /** 结算（3.0）：到顶的几个人就站在画面的这一块里接着蹦（src/ui/results.ts 量的）。不在结算、没地方放是 null。 */
  podium: Stage['home'] = null;
  /** 主机按它缩放物理时间：摔死后慢 0.3 秒。 */
  timeScale = 1;
  readonly reduced: boolean;

  private readonly app: Application;
  private readonly tex: Textures;
  private readonly root = new Container();
  private readonly screenFx: Particles;
  private readonly world = new Container();
  private readonly abyssBody = new Graphics();
  private readonly abyssTop = new Graphics();
  /** 卷屏（11-26）：屏幕后面那条边追过来的那一片（盖在人前面）。 */
  private readonly scrollG = new Graphics();
  private readonly propsG = new Graphics();
  private readonly mechanicsG = new Graphics();
  private readonly fogG = new Graphics();
  /** 红包（A9b）。 */
  private readonly envG = new Graphics();
  /** 外卖无人机（A9c）。 */
  private readonly droneG = new Graphics();
  /** 抢金元宝（A9d）：头上的进度圈。 */
  private readonly holdG = new Graphics();
  /** 落在台子上的影子（A8）。 */
  private readonly shadowsG = new Graphics();
  private readonly ropesG = new Graphics();
  private readonly trailsG = new Graphics();
  private readonly playersC = new Container();
  /** 手按下去会抓到哪（3.0）：左手蓝的半圈、右手橙的半圈。 */
  private readonly leadsG = new Graphics();
  private leadDots: { x: number; y: number; a: number }[] = [];
  /** 看完陪练做的那一遍，他抓过的地方留着手印（12-24，src/host/teacher.ts），每帧给；没有就是空的。 */
  prints: readonly PrintView[] = [];
  /** 自己在爬：第一个手印是下一个该抓的。陪练正做着的时候不是。 */
  printsLead = true;
  private readonly printsG = new Graphics();
  private readonly printed = new Prints();
  /** 手机局：画面外面的队友在边上点一个头。 */
  private readonly edgeG = new Graphics();
  private readonly wayfind = new Wayfind();
  /** 左右两边让开多少（刘海、摄像头那个黑条），CSS 像素。 */
  private notch = 0;
  /** 手机上两只手套、道具键压着哪儿：边上的小牌子不放在它们底下。 */
  private keys: ViewRect[] = [];
  /** 正在玩（不是大厅、倒数、回放）：好一会儿没往前走就指路（wayfind.ts）。 */
  guide = false;
  /** 几秒没往前走了：正在指路（下一盏灯也不在画面里）才算，不然是 0。 */
  get stalled(): number {
    return this.wayfind.alpha > 0.5 ? this.wayfind.idle : 0;
  }
  /** 这部手机是第几个人；电视（大家一起看）是 -1。 */
  private meNow = -1;
  /** 镜头往摇杆推的方向多看多少（世界像素，慢慢跟）。 */
  private look = { x: 0, y: 0 };
  private readonly fx: Particles;
  private readonly vignette = new Graphics();
  private readonly flash = new Graphics();

  private backdrop: Backdrop | null = null;
  /** 近景虚化（A8）：手机上没有。 */
  private fore: Foreground | null = null;
  /** 节日装饰（11-26）：节日关里挂它自己的节日，别的关挂 `fest`（这台设备今天是哪个节日）。 */
  private festive: Festive | null = null;
  /**
   * 画多细（A8）：2 全画；1 没有近景光斑和斜光（手机局、小触屏投屏当电视从这一级开始）；
   * 0 台子也不画侧面。一直掉帧（FrameWatch）就降一级，这一局不再升回去。
   */
  private detail: 0 | 1 | 2;
  private readonly watch = new FrameWatch();
  private depth: Depth | null = null;
  private terrain: Terrain | null = null;
  /** 黑屋子（老宅，A10）：关卡有 `dark` 才有。 */
  private dark: Darkness | null = null;
  private world_: WorldId = 'table';
  private pal: Palette = PALETTES.table;
  private dumplings: Dumpling[] = [];
  private styles: PlayerStyle[] = [];
  private trails: Trail[] = [];
  private slow = 0;
  private flashA = 0;
  /** 镜头抖的正弦走到哪了。 */
  private shakeT = 0;
  /** 镜头往前一推（A14，摔死、被撞）：1 → 0，推近 PUNCH_ZOOM。 */
  private punch = 0;
  private vignetteGrad: FillGradient | null = null;
  private abyssGrad: FillGradient | null = null;
  private t = 0;
  /** 开局镜头从终点扫回起点（A8）：还剩几秒、一共几秒。 */
  private introT = 0;
  private introDur = 0;
  private bubbleT = 0;
  private W = 1;
  private H = 1;
  /** 画布在页面里的大小变了，下一帧开头跟上（在回调里就改的话，这一帧会闪一下空白）。 */
  private stale = false;

  private constructor(
    app: Application,
    reduced: boolean,
    private readonly plates: Partial<Record<PlateId, string>>,
    /** 手机屏幕：镜头拉近一点，糯米团别小得看不清。 */
    private readonly compact: boolean,
    smallTouch: boolean,
    /** 今天是哪个节日（`festNow`）：不是节日关的关也挂这个节日的装饰。 */
    private readonly fest: FestId | null,
  ) {
    this.app = app;
    this.detail = compact || smallTouch ? 1 : 2;
    this.reduced = reduced;
    this.tex = textures();
    this.screenFx = new Particles(this.tex.particles);
    this.fx = new Particles(this.tex.particles);
    if (reduced) {
      this.fx.cap = 150;
      this.screenFx.cap = 60;
    }
    this.world.addChild(this.abyssBody, this.propsG, this.envG, this.droneG, this.shadowsG, this.ropesG, this.mechanicsG, this.printsG, this.trailsG, this.playersC, this.leadsG, this.holdG, this.fx.view, this.abyssTop, this.scrollG);
    this.root.addChild(this.screenFx.view, this.world, this.vignette, this.flash, this.fogG, this.edgeG);
    app.stage.addChild(this.root);
  }

  /**
   * 建画面：Pixi 要异步初始化。plates：每个世界的远景画地址（主机页和开发页给 `src/render/plates.ts` 的）；
   * compact：画在手机上（手机局），镜头近一些；fest：今天是哪个节日（`festNow`，不是就不给）。
   */
  static async create(canvas: HTMLCanvasElement, opts: { plates?: Partial<Record<PlateId, string>>; compact?: boolean; fest?: FestId | null } = {}): Promise<Stage> {
    const smallTouch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;
    const [width, height] = boxOf(canvas);
    const init = {
      canvas,
      width,
      height,
      // 手机上不开多重采样抗锯齿：iPhone 上整屏 2 倍大小要多占四十多 MB 显存，手机局玩久了容易被系统关掉（11-18）；
      // 2 倍分辨率下边缘看不太出来
      antialias: !smallTouch,
      resolution: Math.min(2, devicePixelRatio || 1),
      // 画布在页面里多大由 CSS 说了算（铺满）；Pixi 只管画多细，不往画布上写死宽高
      autoDensity: false,
      backgroundAlpha: 1,
      background: '#1d2a4a',
      powerPreference: 'high-performance' as const,
    };
    let app = new Application();
    try {
      await app.init({ ...init, preference: 'webgl' });
    } catch (e) {
      // 没有 WebGL（很老的机器、某些无头浏览器）：退到 canvas 画，慢一点但能看
      console.warn('[hang-on] WebGL 不可用，改用 canvas 渲染', e);
      app = new Application();
      await app.init({ ...init, preference: 'canvas' });
    }
    app.ticker.stop();
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stage = new Stage(app, reduced, opts.plates ?? {}, !!opts.compact, smallTouch, opts.fest ?? null);
    stage.resize();
    // 横过来、收起地址栏、分屏：画布的大小一变就会来，不用页面自己听 resize
    new ResizeObserver(() => {
      stage.stale = true;
    }).observe(canvas);
    return stage;
  }

  /** 这一关台子的贴图都到了没有（拍关卡图的时候要等它）。 */
  painted: Promise<unknown> = Promise.resolve();
  /** 远景画和台子的贴图都到了（或者确定到不了）：第一眼就是整张好看的画面。 */
  get dressed(): Promise<unknown> {
    return Promise.all([this.backdrop?.ready, this.painted]);
  }

  /** 画面多宽（CSS 像素）：声音偏左偏右照它算。 */
  get width(): number {
    return this.W;
  }

  /** 照画布现在的大小重排（大小没变就什么都不做）。 */
  resize(): void {
    this.stale = false;
    const [W, H] = boxOf(this.app.canvas);
    if (W === this.W && H === this.H) return;
    this.W = W;
    this.H = H;
    // 横拿的 iPhone 一头有摄像头那个黑条：边上的小牌子、队友的头往里让（--sl、--sr 是页面写好的安全边距）
    const css = getComputedStyle(this.app.canvas);
    this.notch = Math.max(0, ...['--sl', '--sr'].map((v) => parseFloat(css.getPropertyValue(v)) || 0));
    this.app.renderer.resize(W, H);
    this.backdrop?.resize(W, H);
    this.festive?.resize(W, H);
    this.fore?.resize(W, H);
    this.dark?.resize(W, H);
    const v = this.vignette.clear();
    // 暗角只压四边。Pixi 画放射渐变时先拿最后一个颜色铺满整张图，所以最后一个必须透明：
    // 原来最后是 0.42 的黑，整个画面（连中间）都蒙了一层，亮度只剩六成（A8 查出来的）。
    // 现在 0.982 是四个角（离中心 0.707），1 再回到透明；中间到四边的样子和原来想要的一样。
    const grad = (this.vignetteGrad ??= new FillGradient({
      type: 'radial',
      center: { x: 0.5, y: 0.5 },
      innerRadius: 0,
      outerCenter: { x: 0.5, y: 0.5 },
      outerRadius: 0.72,
      colorStops: [
        { offset: 0, color: 'rgba(0,0,0,0)' },
        { offset: 0.65, color: 'rgba(0,0,0,0)' },
        { offset: 0.982, color: 'rgba(0,0,0,0.32)' },
        { offset: 1, color: 'rgba(0,0,0,0)' },
      ],
    }));
    v.rect(0, 0, W, H).fill(grad);
    this.flash.clear().rect(0, 0, W, H).fill(0xffffff);
    this.flash.alpha = 0;
  }

  // ---------------------------------------------------------------- 关卡和人

  /**
   * 换关：重建背景、关卡画面、深渊。
   * edit：编辑器里挪了几块台子，还是这一关：世界没换就留着远景、近景和镜头，只重做台子那几层（拖着改的时候每帧都叫）。
   */
  setLevel(level: Level, edit = false): void {
    this.painted = loadPaint(paintsOf(level));
    const world = worldOf(level.world);
    const rain = world === 'van' && (level.teaches === 'ice' || level.rects.some((r) => r.material === 'ice'));
    const keep = edit && this.world_ === world && this.backdrop?.rain === rain;
    this.world_ = world;
    this.pal = PALETTES[world];
    this.depth?.view.destroy({ children: true });
    this.terrain?.view.destroy({ children: true });
    if (!keep) this.setScene(level, rain);
    // 2.5D：台子后面露出来的侧面画在正面下面（A8）
    this.depth = new Depth(level, this.world_);
    this.depth.view.visible = this.detail > 0;
    this.world.addChildAt(this.depth.view, 1);
    this.terrain = new Terrain(level, this.world_, this.pal, this.reduced);
    this.world.addChildAt(this.terrain.view, 2);
    // 黑屋子（老宅）：光照图盖在世界上面（canvas 画的时候退成世界里最上面一层暗）
    this.dark?.destroy();
    this.dark = null;
    if (level.dark?.length) {
      this.dark = new Darkness(this.app.renderer, level, this.reduced);
      if (this.dark.fallback) this.world.addChild(this.dark.fallback);
      else this.root.addChildAt(this.dark.view, this.root.getChildIndex(this.world) + 1);
      this.dark.resize(this.W, this.H);
    }
    const a = this.abyssBody.clear();
    this.abyssGrad?.destroy();
    this.abyssGrad = new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: this.pal.abyssTop }, { offset: 1, color: this.pal.abyssBottom }] });
    // 涨潮（A12）：汤跟着水面往上挪，底下要多铺一截，涨到顶也看不到汤底
    const rise = level.tide ? Math.max(0, level.deathY - (level.tide.top ?? level.goal.y)) : 0;
    a.rect(-3000, level.deathY - 8, level.w + 6000, 1400 + rise).fill(this.abyssGrad);
    this.abyssBody.y = 0;
    if (edit) return;
    this.printed.clear(this.printsG);
    // 场地（坐不住、抢金元宝）只有一屏：镜头一开始就看全场，抢元宝每局换场地时不从边上摇过来
    if (level.arena) {
      this.cam.x = level.w / 2;
      this.cam.y = level.h / 2;
      this.cam.z = Math.min(this.W / level.w, this.H / level.h);
    } else {
      this.cam.x = level.spawn.x;
      this.cam.y = level.spawn.y - 60;
    }
    this.screenFx.clear();
    this.fx.clear();
  }

  /** 台子后面和前面的：远景画、节日装饰、近景的光斑。 */
  private setScene(level: Level, rain: boolean): void {
    this.backdrop?.destroy();
    // 节日关有自己的远景画就用它（圣诞关的雪山小镇）；节日那几天，同一个世界的别的关也用
    const festPlate = level.fest ?? (this.fest === 'xmas' && this.world_ === 'snow' ? this.fest : null);
    this.backdrop = new Backdrop(this.world_, this.pal, this.screenFx, (festPlate && this.plates[festPlate]) || this.plates[this.world_]);
    this.backdrop.rain = rain;
    this.backdrop.resize(this.W, this.H);
    this.backdrop.light = this.detail === 2;
    this.root.addChildAt(this.backdrop.view, 0);
    // 节日装饰（11-26）：压在远景前面、背景粒子和关卡后面
    this.festive?.destroy();
    const fest = level.fest ?? this.fest;
    this.festive = fest ? new Festive(fest, this.world_, this.screenFx, this.reduced, this.detail < 2) : null;
    if (this.festive) {
      this.festive.resize(this.W, this.H);
      this.root.addChildAt(this.festive.view, 1);
    }
    this.fore?.destroy();
    this.fore = null;
    this.watch.reset();
    if (this.detail === 2) {
      this.fore = new Foreground(this.world_, this.reduced);
      this.fore.resize(this.W, this.H);
      this.root.addChildAt(this.fore.view, this.root.getChildIndex(this.world) + 1);
    }
  }

  /** 玩家数量跟着 sim 走；样子（名字、颜色、帽子）另外给。 */
  syncPlayers(sim: SimView): void {
    while (this.dumplings.length < sim.players.length) {
      const i = this.dumplings.length;
      const st = this.styles[i] ?? { name: `P${i + 1}`, color: sim.players[i]?.color ?? '#fff', look: DEFAULT_LOOK };
      const d = new Dumpling(st.name, st.color, st.look, this.reduced);
      this.playersC.addChild(d.view);
      this.dumplings.push(d);
      this.trails.push({ pts: [] });
    }
    while (this.dumplings.length > sim.players.length) {
      const d = this.dumplings.pop();
      d?.view.destroy({ children: true });
      this.trails.pop();
    }
  }

  /**
   * 影子（src/host/shadow.ts）：自己最快的那一次这会儿的样子，每帧给；没有是 null。
   * rival（来追我、今天的第一名、陪练，12-24）：陪着跑的是别人，看得清楚一点；stand：站着等人、挥手（大厅里、教新来的人的时候、
   * 陪练停下来等你）；fade：0 是正淡掉、换个地方（陪练回去再做一遍）。
   */
  ghost: { p: PlayerView; name: string; look: Look; rival?: boolean; stand?: boolean; fade?: number } | null = null;
  private ghostD: Dumpling | null = null;
  private ghostKey = '';
  /** 整个人一起淡：胳膊、身子、描边叠着的地方才不会一块深一块浅。 */
  private readonly ghostA = new AlphaFilter({ alpha: 0 });
  private drawGhost(sim: SimView, dt: number): void {
    const g = this.ghost;
    const me = sim.players[0];
    if (!g || !me || (this.home && !g.stand)) {
      this.ghostA.alpha = 0;
      if (this.ghostD) this.ghostD.view.visible = false;
      return;
    }
    const d = (this.ghostD ??= new Dumpling(g.name, GHOST, g.look, this.reduced));
    const key = `${g.name}|${JSON.stringify(g.look)}`;
    if (key !== this.ghostKey) {
      this.ghostKey = key;
      d.setName(g.name);
      d.setLook(g.look);
    }
    if (d.view.parent !== this.playersC) {
      this.playersC.addChildAt(d.view, 0);
      d.view.filters = [this.ghostA];
    }
    d.update(g.p, dt, null, this.t);
    // 贴着自己的时候几乎看不见，离开了才看得清；摔死的那一会儿、到顶以后收掉
    const far = Math.hypot(g.p.body.x - me.body.x, g.p.body.y - me.body.y);
    // 来追我（12-24）：这一局就是来追他的，看得清楚一点
    const [least, most, reach] = g.rival ? [0.16, 0.78, 150] : [0.05, 0.5, 190];
    const want = g.fade === 0 ? 0 : g.stand ? (this.home || far > 60 ? 0.86 : 0.4) : sim.won || g.p.dead ? 0 : Math.max(least, Math.min(most, (far - 34) / reach));
    this.ghostA.alpha += (want - this.ghostA.alpha) * Math.min(1, dt * (g.fade === 0 ? 14 : 7));
    d.view.visible = this.ghostA.alpha > 0.02;
  }

  /** 玩到一半第 k 个人走了（和 Sim.dropPlayer 一起叫）：收掉他那个，别的人还是自己那个，往前挪一个号。 */
  dropPlayer(k: number): void {
    const [d] = this.dumplings.splice(k, 1);
    d?.view.destroy({ children: true });
    this.trails.splice(k, 1);
    this.styles.splice(k, 1);
  }

  setPlayerStyle(i: number, st: PlayerStyle): void {
    this.styles[i] = st;
    const d = this.dumplings[i];
    if (!d) return;
    d.setName(st.name);
    d.setColor(st.color);
    d.setLook(st.look);
  }

  /**
   * 开局倒数时镜头从终点扫回起点（A8）：先看到终点在哪，拉远一点，再落到大家身上。
   * 坐不住的场地一屏就看全了，减弱动效时不扫。
   */
  intro(seconds = 2.6): void {
    this.photo = null;
    this.wonT = 0;
    if (this.reduced) return;
    this.introDur = seconds;
    this.introT = seconds;
  }

  reset(): void {
    for (const t of this.trails) t.pts.length = 0;
    this.fx.clear();
    this.slow = 0;
    this.timeScale = 1;
    this.cam.trauma = 0;
    this.punch = 0;
  }

  /** 镜头抖一下（减弱动效时不抖）；几下叠在一起往上加，不是重新算。 */
  private kick(amount: number, punch = 0): void {
    if (this.reduced) return;
    this.cam.trauma = Math.min(1, this.cam.trauma + amount);
    this.punch = Math.max(this.punch, punch);
  }

  // ---------------------------------------------------------------- 事件 → 动效

  handleEvents(sim: SimView, events: readonly SimEvent[]): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'flour':
          if (ev.phase === 'burst') this.fx.burst({ x: ev.x, y: ev.y, n: this.reduced ? 9 : 22, texture: 'puff', colors: [0xfffcf3, 0xffffff], speed: [50, 210], life: [0.6, 1.1], size: [20, 45], grow: 2.6, alpha: 0.75, drag: 2 });
          break;
        case 'sneeze': {
          if (ev.phase !== 'fire') break;
          // The cloud blows opposite the push; a lone sneeze is just the cloud.
          const n = this.reduced ? 8 : ev.strong ? 26 : 14;
          this.fx.burst({ x: ev.x - ev.dx * 30, y: ev.y - ev.dy * 30, n, texture: 'puff', colors: [0xffb3a3, 0xffffff, 0xd8452b], speed: [80, ev.strong ? 320 : 180], life: [0.4, 0.9], size: [14, 34], grow: 2, alpha: 0.7, drag: 2.5 });
          if (ev.strong) this.cam.trauma = Math.min(1, this.cam.trauma + 0.25);
          break;
        }
        case 'flip':
          if (ev.phase === 'turn') this.cam.trauma = Math.min(1, this.cam.trauma + 0.2);
          break;
        case 'claw':
          if (ev.phase === 'close' && ev.player >= 0) this.fx.burst({ x: ev.x, y: ev.y + 30, n: 6, texture: 'star', colors: [0xffd166, 0xffffff], speed: [60, 160], life: [0.2, 0.4], size: [6, 10], gravity: 300 });
          break;
        case 'grill':
          this.fx.burst({ x: ev.x, y: ev.y, n: this.reduced ? 6 : 14, texture: 'star', colors: [0xffd166, 0xffffff, 0xff8e48], speed: [90, 260], life: [0.15, 0.4], size: [4, 10], gravity: 500, spin: 8 });
          break;
        case 'grab': {
          const p = sim.players[ev.player];
          this.dumplings[ev.player]?.onGrab({ x: ev.x, y: ev.y }, p?.body ?? { x: ev.x, y: ev.y });
          this.fx.burst({ x: ev.x, y: ev.y, n: 5, texture: 'star', colors: STAR_COLORS, speed: [90, 220], life: [0.3, 0.5], size: [7, 12], gravity: 500, spin: 10, grow: 0.3 });
          this.fx.burst({ x: ev.x, y: ev.y, n: 1, texture: 'ring', colors: [0xffffff], speed: [0, 0], life: [0.22, 0.22], size: [18, 18], grow: 3.2, alpha: 0.8 });
          break;
        }
        case 'release':
          this.fx.burst({ x: ev.x, y: ev.y, n: 3, texture: 'circle', colors: [0xfff6e9], speed: [30, 80], life: [0.2, 0.35], size: [4, 7], grow: 0.4, alpha: 0.7 });
          break;
        case 'land': {
          const p = sim.players[ev.player];
          this.dumplings[ev.player]?.onLand(ev.speed);
          if (p) {
            const n = Math.min(10, Math.round(ev.speed / 120));
            this.fx.burst({ x: p.body.x, y: p.body.y + CFG.bodyR, n, texture: 'puff', colors: [0xffffff], speed: [40, 140], angle: -Math.PI / 2, spread: 1.3, life: [0.3, 0.5], size: [14, 26], grow: 2, alpha: 0.35, drag: 2 });
          }
          if (ev.speed > 800) this.kick(TRAUMA.land);
          break;
        }
        case 'death': {
          this.kick(TRAUMA.death, 1);
          this.slow = 0.55;
          this.flashA = this.reduced ? 0 : 0.28;
          // 碰到机关死的在出事的地方炸开；掉下去的在深渊面上溅起来
          // 涨潮（A12）淹的在水面上溅起来
          if (ev.cause === 'tide') this.splash(ev.x, ev.y);
          else if (ev.cause === 'scroll') this.scrollPoof(ev.x, ev.y);
          else if (ev.cause) this.hazardBurst(ev.cause, ev.x, ev.y);
          else this.splash(ev.x, sim.level.deathY);
          sim.players.forEach((q, i) => {
            if (i !== ev.player && !q.dead) this.dumplings[i]?.onMateDied();
          });
          break;
        }
        case 'respawn': {
          const d = this.dumplings[ev.player];
          const p = sim.players[ev.player];
          if (ev.summoned && p) {
            this.fx.burst({ x: p.body.x, y: p.body.y, n: 12, texture: 'circle', colors: [0xfff6e9, hex(p.color)], speed: [80, 260], life: [0.3, 0.6], size: [5, 10], grow: 0.2, drag: 3 });
          } else d?.onRespawn();
          break;
        }
        case 'checkpoint': {
          const cp = sim.level.checkpoints?.[ev.index];
          // 过了检查点大家乐一下（A14）
          sim.players.forEach((q, i) => {
            if (!q.dead) this.dumplings[i]?.onCheer();
          });
          if (cp) this.fx.burst({ x: cp.x, y: cp.y - 10, n: 14, texture: 'star', colors: [hex(this.pal.lampOn), 0xffffff], speed: [60, 200], life: [0.5, 0.9], size: [6, 12], gravity: 300, spin: 8, grow: 0.3 });
          break;
        }
        case 'raincatch':
        case 'envelope': {
          // 红包（A9b）：金币和星星往上崩，一圈金光（红包雨接到一个也一样）
          this.fx.burst({ x: ev.x, y: ev.y, n: 14, texture: 'circle', colors: [0xf6c453, 0xffe08a, 0xd8262f], speed: [120, 320], angle: -Math.PI / 2, spread: 1.4, life: [0.5, 0.9], size: [5, 10], gravity: 700, spin: 6, flip: this.reduced ? 0 : 10 });
          this.fx.burst({ x: ev.x, y: ev.y, n: 6, texture: 'star', colors: [0xffffff, 0xffe08a], speed: [60, 180], life: [0.4, 0.7], size: [8, 13], drag: 3, spin: 8, grow: 0.3 });
          this.fx.burst({ x: ev.x, y: ev.y, n: 1, texture: 'ring', colors: [0xffd27a], speed: [0, 0], life: [0.3, 0.3], size: [26, 26], grow: 2.8, alpha: 0.9 });
          break;
        }
        case 'tray': {
          // 端托盘（后厨，A10）：翻了点心往外飞；回来了一圈光；端进终点撒一把纸屑
          if (ev.phase === 'spill') {
            this.fx.burst({ x: ev.x, y: ev.y - 10, n: 7, texture: 'circle', colors: [0xf4efe6, 0xf2c75c, 0xfbf6ee], speed: [140, 320], angle: -Math.PI / 2, spread: 1.5, life: [0.6, 1], size: [10, 16], gravity: 1100, spin: 6 });
            this.fx.burst({ x: ev.x, y: ev.y, n: 5, texture: 'puff', colors: [0xffffff], speed: [20, 70], angle: -Math.PI / 2, spread: 1, life: [0.4, 0.7], size: [12, 20], grow: 1.8, alpha: 0.4, drag: 2 });
          } else if (ev.phase === 'back') {
            this.fx.burst({ x: ev.x, y: ev.y, n: 1, texture: 'ring', colors: [0xffd27a], speed: [0, 0], life: [0.35, 0.35], size: [30, 30], grow: 2.6, alpha: 0.8 });
          } else {
            this.fx.burst({ x: ev.x, y: ev.y - 10, n: 18, texture: 'square', colors: CONFETTI.map(hex), speed: [120, 300], angle: -Math.PI / 2, spread: 1.2, life: [0.6, 1.1], size: [5, 9], gravity: 600, spin: 10, flip: this.reduced ? 0 : 10 });
          }
          break;
        }
        case 'key': {
          // 钥匙（老宅，A10）：找到了一把金星；开了门一圈金光加一把星星；掉了回来一圈光；锁着的门晃一下（不出特效）
          if (ev.phase === 'found') {
            this.fx.burst({ x: ev.x, y: ev.y, n: 10, texture: 'star', colors: [0xffe08a, 0xffffff], speed: [80, 220], life: [0.4, 0.8], size: [7, 12], drag: 3, spin: 8, grow: 0.3 });
          } else if (ev.phase === 'unlock') {
            this.fx.burst({ x: ev.x, y: ev.y, n: 1, texture: 'ring', colors: [0xffd27a], speed: [0, 0], life: [0.4, 0.4], size: [30, 30], grow: 3.4, alpha: 0.9 });
            this.fx.burst({ x: ev.x, y: ev.y, n: this.reduced ? 8 : 22, texture: 'star', colors: [0xffe08a, 0xffffff, 0xd8a03c], speed: [120, 340], life: [0.5, 1], size: [7, 13], gravity: 300, spin: 9, grow: 0.3 });
            this.kick(TRAUMA.key);
          } else if (ev.phase === 'back') {
            this.fx.burst({ x: ev.x, y: ev.y, n: 1, texture: 'ring', colors: [0xffd27a], speed: [0, 0], life: [0.35, 0.35], size: [24, 24], grow: 2.6, alpha: 0.8 });
          }
          break;
        }
        case 'float': {
          // 太空站：飘进失重区一圈淡淡的青光
          if (ev.on) this.fx.burst({ x: ev.x, y: ev.y, n: 1, texture: 'ring', colors: [0x7fe3ff], speed: [0, 0], life: [0.4, 0.4], size: [30, 30], grow: 2.2, alpha: 0.5 });
          break;
        }
        case 'lever':
          // 拉杆拉下去：一小把星星
          if (ev.on) this.fx.burst({ x: ev.x, y: ev.y, n: 6, texture: 'star', colors: [0x5bd96b, 0xffffff], speed: [60, 160], life: [0.3, 0.5], size: [6, 10], drag: 3, spin: 8, grow: 0.3 });
          break;
        case 'lamp':
          // 墙上的灯点着了：一小把火星往上飘
          this.fx.burst({ x: ev.x, y: ev.y, n: 8, texture: 'circle', colors: [0xffd27a, 0xffb347, 0xfff1a8], speed: [40, 120], angle: -Math.PI / 2, spread: 1, life: [0.4, 0.8], size: [3, 6], drag: 2, grow: 0.3 });
          this.fx.burst({ x: ev.x, y: ev.y, n: 1, texture: 'ring', colors: [0xffd27a], speed: [0, 0], life: [0.3, 0.3], size: [16, 16], grow: 3, alpha: 0.7 });
          break;
        case 'item': {
          const p = sim.players[ev.player];
          const at = ev.item === 'noodle' ? { x: ev.x, y: ev.y } : (p?.body ?? { x: ev.x, y: ev.y });
          if (!ev.ok) {
            // 没用成（拉面没抓着墙）：冒一小团灰烟
            this.fx.burst({ x: at.x, y: at.y - CFG.bodyR, n: 4, texture: 'puff', colors: [0xb8b0c8], speed: [20, 60], angle: -Math.PI / 2, spread: 1, life: [0.3, 0.5], size: [10, 16], grow: 1.6, alpha: 0.5, drag: 2 });
            break;
          }
          if (ev.item === 'freeze') {
            this.fx.burst({ x: at.x, y: at.y, n: 14, texture: 'star', colors: [0xffffff, 0xbfe8ff, 0x8ec5e8], speed: [80, 240], life: [0.35, 0.7], size: [6, 12], drag: 3, spin: 8, grow: 0.3 });
            this.fx.burst({ x: at.x, y: at.y, n: 1, texture: 'ring', colors: [0xbfe8ff], speed: [0, 0], life: [0.3, 0.3], size: [30, 30], grow: 2.6, alpha: 0.9 });
          } else if (ev.item === 'leaf') {
            this.fx.burst({ x: at.x, y: at.y - CFG.bodyR - 20, n: 10, texture: 'circle', colors: [0x6dbb5a, 0xa8e08f, 0xffffff], speed: [60, 180], angle: -Math.PI / 2, spread: 1.6, life: [0.3, 0.6], size: [5, 9], drag: 3, grow: 0.3 });
          } else {
            // 拉面：锚点冒一团热气
            this.fx.burst({ x: at.x, y: at.y, n: 6, texture: 'puff', colors: [0xffffff], speed: [30, 90], angle: -Math.PI / 2, spread: 0.8, life: [0.5, 0.9], size: [12, 20], grow: 2, alpha: 0.45, drag: 2 });
          }
          break;
        }
        case 'emote': {
          // 表情（11-25）：那个人头顶冒一句（各自的手机用各自的语言）
          const w = emoteWords(ev.emote);
          this.dumplings[ev.player]?.emote(tr(w.zh, w.en), EMOTE_SHOW_S, picTexture(tint(FACES[ev.emote], this.styles[ev.player]?.color ?? '')));
          break;
        }
        case 'achv': {
          // 成就（11-25）：那个人头上撒一把金星（字在页面上冒，src/achv-ui.ts）
          this.fx.burst({ x: ev.x, y: ev.y - CFG.bodyR * 1.6, n: this.reduced ? 4 : 10, texture: 'star', colors: [0xffd27a, 0xffffff, 0xf6c453], speed: [60, 180], life: [0.5, 0.9], size: [6, 11], spin: 8, grow: 0.3, drag: 3 });
          break;
        }
        case 'fart': {
          // 放屁键（11-25）：屁股底下冒一团黄绿的烟，慢慢往上飘；自己身子一抖乐一下，旁边的人眯眼皱嘴
          this.fx.burst({ x: ev.x, y: ev.y + CFG.bodyR * 0.7, n: this.reduced ? 4 : 8, texture: 'puff', colors: [STINK, 0xc4cf7a, 0x8d9f4a], speed: [20, 80], angle: Math.PI / 2, spread: 1.8, life: [0.9, 1.4], size: [18, 30], grow: this.reduced ? 1.4 : 2.2, alpha: 0.75, drag: 2.5, gravity: -140 });
          this.dumplings[ev.player]?.onFart();
          sim.players.forEach((q, j) => {
            if (j === ev.player || q.dead) return;
            if (Math.hypot(q.body.x - ev.x, q.body.y - ev.y) <= FART_REACH) this.dumplings[j]?.onStink(FART_STINK_S);
          });
          break;
        }
        case 'itemEnd': {
          if (ev.item === 'freeze') {
            // 化开：冰碴往外崩
            this.fx.burst({ x: ev.x, y: ev.y, n: 12, texture: 'square', colors: [0xffffff, 0xbfe8ff, 0x8ec5e8], speed: [120, 300], life: [0.4, 0.8], size: [5, 10], gravity: 900, spin: 12, flip: this.reduced ? 0 : 9 });
          } else if (ev.item === 'noodle') {
            this.fx.burst({ x: ev.x, y: ev.y, n: 8, texture: 'circle', colors: [0xf3d79a, 0xfff6dc], speed: [60, 200], life: [0.3, 0.6], size: [4, 8], gravity: 700, grow: 0.4 });
          } else {
            this.fx.burst({ x: ev.x, y: ev.y - CFG.bodyR - 24, n: 6, texture: 'circle', colors: [0x6dbb5a, 0xa8e08f], speed: [40, 120], life: [0.3, 0.6], size: [5, 9], gravity: 300, grow: 0.3 });
          }
          break;
        }
        case 'bounce': {
          const s = sim.springs[ev.spring];
          this.dumplings[ev.player]?.onBounce();
          if (s) this.fx.burst({ x: s.x + s.w / 2, y: s.y, n: 8, texture: 'circle', colors: [0xffb347, 0xfff1a8], speed: [80, 220], angle: -Math.PI / 2, spread: 0.9, life: [0.25, 0.5], size: [4, 9], gravity: 600, grow: 0.3 });
          break;
        }
        case 'fade': {
          const f = sim.fadings[ev.index];
          if (f && !ev.on) {
            this.fx.burst({ x: f.x + f.w / 2, y: f.y + f.h / 2, n: Math.min(36, Math.round(f.w / 5)), texture: 'square', colors: [0xe2b06a, 0xa56f2e, 0xfff6e9], speed: [60, 220], life: [0.6, 1.1], size: [7, 14], gravity: 800, spin: 9, jitter: f.w / 12, flip: this.reduced ? 0 : 8 });
          }
          break;
        }
        case 'win': {
          // 时间到了、没有人赢：不撒纸屑
          if (ev.late && !ev.who?.length) break;
          // 场地没有旗子：纸屑撒在赢的人头上
          const w = ev.who?.[0];
          const winner = w !== undefined ? sim.players[w] : undefined;
          if (sim.level.arena) {
            if (winner) this.confetti(winner.body.x, winner.body.y - 60);
            break;
          }
          const flag = sim.level.flag ?? { x: sim.level.goal.x + sim.level.goal.w / 2, y: sim.level.goal.y + sim.level.goal.h };
          this.confetti(flag.x + 30, flag.y - 90);
          break;
        }
        case 'finish': {
          // 比谁先：到了终点的人头上冒一把星星
          const p = sim.players[ev.player];
          if (p) this.fx.burst({ x: p.body.x, y: p.body.y - 30, n: this.reduced ? 8 : 24, texture: 'star', colors: [0xffd166, 0xffffff, hex(p.color)], speed: [120, 360], angle: -Math.PI / 2, spread: 1.1, life: [0.6, 1.2], size: [7, 13], gravity: 400, spin: 10 });
          break;
        }
        case 'crumble': {
          // 定时的东西塌了：碎块往下掉，镜头轻轻一抖
          const n = Math.min(40, Math.max(10, Math.round(ev.w / 8)));
          const colors = CRUMBS[this.world_];
          this.fx.burst({ x: ev.x + ev.w / 2, y: ev.y + ev.h / 2, n, texture: 'square', colors, speed: [60, 240], life: [0.6, 1.2], size: [6, 14], gravity: 900, spin: 9, jitter: ev.w / 3, flip: this.reduced ? 0 : 8 });
          this.kick(TRAUMA.crumble);
          break;
        }
        case 'creak':
          // 会塌的台子（A12）有人碰了：台面冒一小股灰
          this.fx.burst({ x: ev.x + ev.w / 2, y: ev.y, n: 6, texture: 'puff', colors: [0xd8cbb4, 0xb8a78c], speed: [20, 70], life: [0.4, 0.8], size: [14, 24], gravity: -40, jitter: ev.w / 3, grow: 0.6, alpha: 0.7 });
          break;
        case 'regrow':
          // 塌了的台子长回来：闪一圈小星星
          this.fx.burst({ x: ev.x + ev.w / 2, y: ev.y + ev.h / 2, n: 8, texture: 'star', colors: STAR_COLORS, speed: [40, 140], life: [0.3, 0.6], size: [6, 10], gravity: 0, jitter: ev.w / 3, spin: 6 });
          break;
        case 'bonk': {
          // 摆锤撞飞人（A12）：一圈白光、几颗星、镜头一抖
          this.fx.burst({ x: ev.x, y: ev.y, n: 1, texture: 'ring', colors: [0xffffff], speed: [0, 0], life: [0.25, 0.25], size: [24, 24], grow: 3, alpha: 0.85 });
          this.fx.burst({ x: ev.x, y: ev.y, n: 7, texture: 'star', colors: STAR_COLORS, speed: [120, 300], life: [0.3, 0.55], size: [8, 13], gravity: 500, spin: 10 });
          this.kick(TRAUMA.bonk, 0.6);
          this.dumplings[ev.player]?.onBonk();
          break;
        }
        case 'tide':
          // 涨潮（A12）开始涨：镜头轻轻一抖
          if (ev.phase === 'rise') this.kick(TRAUMA.tide);
          break;
        default:
          break;
      }
    }
  }

  private splash(x: number, y: number): void {
    const table = this.world_ === 'table';
    const colors = table ? [0xe8584a, 0xff8a5b, 0xffd166] : this.world_ === 'space' ? [0x7fe3ff, 0xffffff, 0x8a7cff] : [0x9fd3e8, 0xffffff, 0x6aa6d6];
    this.fx.burst({ x, y: y - 4, n: 22, texture: 'drop', colors, speed: [200, 520], angle: -Math.PI / 2, spread: 0.9, life: [0.5, 0.9], size: [8, 16], gravity: 1400, spin: 6 });
    this.fx.burst({ x, y: y - 4, n: 10, texture: 'circle', colors, speed: [100, 300], angle: -Math.PI / 2, spread: 1.2, life: [0.3, 0.6], size: [5, 12], gravity: 1200 });
    this.fx.burst({ x, y: y - 10, n: 4, texture: 'puff', colors: [0xffffff], speed: [30, 80], angle: -Math.PI / 2, spread: 0.6, life: [0.8, 1.4], size: [40, 80], grow: 2.2, alpha: 0.35, drag: 1 });
  }

  /** 卷屏（11-26）：被屏幕甩掉的人在边上噗一团（追过来的那一片的颜色）。 */
  private scrollPoof(x: number, y: number): void {
    const [mid, light] = chaseColors(this.world_);
    this.fx.burst({ x, y, n: 5, texture: 'puff', colors: [mid, light], speed: [40, 140], life: [0.7, 1.2], size: [40, 90], grow: 2.2, alpha: 0.5, drag: 1 });
    this.fx.burst({ x, y, n: this.reduced ? 6 : 14, texture: 'circle', colors: [light, 0xffffff], speed: [160, 380], life: [0.3, 0.6], size: [5, 10], drag: 3 });
  }

  /** 卷屏（11-26）：屏幕后面那条边上追过来的一片（chase.ts）；洗衣房那关是一个滚筒。 */
  private drawScroll(sim: SimView): void {
    const g = this.scrollG.clear();
    const f = scrollFrame(sim.level, sim.time);
    const sc = sim.level.scroll;
    if (!f || !sc) return;
    if (rolls(sim.level)) {
      drawChaseBarrel(g, f.x, sim.level.h, sim.level.spawn.y, this.reduced);
      return;
    }
    const hw = this.W / 2 / this.cam.z;
    const hh = this.H / 2 / this.cam.z;
    drawChase(g, this.world_, sc.dir === 'up', sc.dir === 'up' ? f.y + f.h : f.x, { x0: this.cam.x - hw, x1: this.cam.x + hw, y0: this.cam.y - hh, y1: this.cam.y + hh }, this.reduced ? 0 : this.t);
  }

  /** 碰到机关的死法：电是一团火花，烫是一股白气加几滴红油，扎是一圈白点。 */
  private hazardBurst(cause: 'spike' | 'hot' | 'zap', x: number, y: number): void {
    const van = this.world_ === 'van';
    if (cause === 'zap') {
      this.fx.burst({ x, y, n: this.reduced ? 8 : 26, texture: 'star', colors: van ? [0xbff0ff, 0x7fd8ff, 0xffffff] : [0xffd27a, 0xff7a2f, 0xffffff], speed: [200, 620], life: [0.25, 0.6], size: [6, 12], drag: 3, spin: 12 });
      this.fx.burst({ x, y, n: 3, texture: 'puff', colors: [0x2a2a2a], speed: [20, 60], angle: -Math.PI / 2, spread: 0.8, life: [0.6, 1], size: [30, 60], grow: 2, alpha: 0.35, drag: 1 });
      return;
    }
    if (cause === 'hot') {
      this.fx.burst({ x, y, n: 6, texture: 'puff', colors: [0xffffff], speed: [40, 120], angle: -Math.PI / 2, spread: 0.7, life: [0.8, 1.4], size: [40, 80], grow: 2.4, alpha: 0.4, drag: 1 });
      this.fx.burst({ x, y, n: 12, texture: 'drop', colors: van ? [0xff6a2c, 0xffb347] : [0xd8432a, 0xff8a5b], speed: [150, 380], angle: -Math.PI / 2, spread: 1, life: [0.4, 0.8], size: [6, 12], gravity: 1300 });
      return;
    }
    this.fx.burst({ x, y, n: this.reduced ? 6 : 16, texture: 'circle', colors: [0xfff6e9, 0xf8c56d], speed: [180, 420], life: [0.3, 0.6], size: [5, 10], drag: 3 });
  }

  private confetti(x: number, y: number): void {
    const colors = CONFETTI.map(hex);
    this.fx.burst({ x, y, n: this.reduced ? 30 : 90, texture: 'square', colors, speed: [250, 700], angle: -Math.PI / 2, spread: 1.1, life: [1.4, 2.6], size: [6, 11], gravity: 500, spin: 14, drag: 1.2, flip: this.reduced ? 0 : 11 });
    this.fx.burst({ x, y, n: this.reduced ? 10 : 30, texture: 'star', colors: STAR_COLORS, speed: [200, 500], angle: -Math.PI / 2, spread: 1.2, life: [1, 2], size: [8, 14], gravity: 400, spin: 10 });
  }

  // ---------------------------------------------------------------- 镜头

  /** 手机局的房主自己是第几个（主机说）；没说就是最后一个。半路有人进来，新来的排在他后面。 */
  hostAt: number | null = null;

  updateCamera(sim: SimView, dt: number, phonePlayer?: number): void {
    if (this.stale) this.resize();
    const cam = this.cam;
    const level = sim.level;
    if (this.home) {
      this.homeCamera(sim, dt);
      return;
    }
    this.atHome = false;
    if (this.podium) {
      this.podiumCamera(sim, dt, phonePlayer);
      return;
    }
    // 手机房主是第几个听主机的（hostAt）；收到快照的手机由 PhoneView 明确传自己的座位。
    // compact 单独不启用避让（电视局和回放的镜头照旧）。
    const hostPhone = this.compact && document.body.classList.contains('phone');
    const me = phonePlayer ?? (hostPhone ? (this.hostAt ?? sim.players.length - 1) : -1);
    const root = this.compact && me >= 0 ? document.getElementById(hostPhone ? 'touch' : 'pad') : null;
    const phone = root ? readPhoneLayout(root) : null;
    this.keys = phone?.controls.map((c) => c.rect) ?? [];
    const local = phone ? sim.players[me] : undefined;
    this.meNow = this.compact ? me : -1;
    // 镜头跟着还在路上的人（比谁先到了终点的、走开了的不算：等着一个没人管的身体，画面越拉越远）
    const going = sim.players.filter((p) => !p.dead && !p.done);
    const here = going.filter((p) => !p.away);
    const alive = here.length ? here : going;
    const ps = local && !local.dead ? [local] : alive.length ? alive : sim.players;
    let tx = level.spawn.x;
    let ty = level.spawn.y - 60;
    let bw = 0;
    let bh = 0;
    if (ps.length) {
      let x0 = Infinity;
      let x1 = -Infinity;
      let y0 = Infinity;
      let y1 = -Infinity;
      for (const p of ps) {
        x0 = Math.min(x0, p.body.x);
        x1 = Math.max(x1, p.body.x);
        y0 = Math.min(y0, p.body.y);
        y1 = Math.max(y1, p.body.y);
      }
      // C31 rescue claw: the shared screen keeps the claw in view; the operator's own phone follows the claw head.
      const claw = sim.level.claw && sim.claw && sim.claw.operator >= 0 ? clawHead(sim.level.claw, sim.claw.x, sim.claw.len) : null;
      if (claw && (!phone || me === sim.claw?.operator)) {
        if (phone) { x0 = x1 = claw.x; y0 = y1 = claw.y; }
        x0 = Math.min(x0, claw.x);
        x1 = Math.max(x1, claw.x);
        y0 = Math.min(y0, claw.y);
        y1 = Math.max(y1, claw.y);
      }
      // 端托盘（后厨，A10）：托盘也在镜头里（落在后面了就拉远，一眼看见忘在哪了）
      const tray = sim.tray && !sim.tray.spilled ? sim.props[sim.tray.prop] : undefined;
      if (tray && !phone) {
        x0 = Math.min(x0, tray.x);
        x1 = Math.max(x1, tray.x);
        y0 = Math.min(y0, tray.y);
        y1 = Math.max(y1, tray.y);
      }
      // 卷屏（11-26）：镜头至少看得见整块屏幕（往右卷看得见后面那条边，跑到前头的人也看得见）
      // 手机上只跟自己，近近地看：追兵在画面外面的时候边上有提示（drawEdges）
      const f = phone ? null : scrollFrame(level, sim.time);
      if (f && level.scroll?.dir === 'up') {
        y0 = Math.min(y0, f.y + 60);
        y1 = Math.max(y1, f.y + f.h - 60);
      } else if (f) {
        x0 = Math.min(x0, f.x + 60);
        x1 = Math.max(x1, f.x + f.w - 60);
      }
      tx = (x0 + x1) / 2;
      ty = (y0 + y1) / 2 - 50;
      bw = x1 - x0;
      bh = y1 - y0;
    }
    const W = this.W;
    const H = this.H;
    // 缩放：基础按屏幕大小，人分散了再缩到都能看见；手机屏幕小，基础近一些（3.0 又近了一成半，人看得清）
    const base = this.compact ? Math.max(0.55, Math.min(1.15, Math.min(W / 760, H / 432))) : Math.max(0.6, Math.min(1.25, Math.min(W / 1000, H / 640)));
    const fit = Math.min(W / (bw + 420), H / (bh + 360));
    // 坐不住的场地只有一屏：整个场地都看得见（哪块要塌、谁在哪一眼看全）
    let zt = level.arena ? Math.min(W / level.w, H / level.h) : Math.max(0.45, Math.min(base, fit));
    if (phone) zt = phoneZoom(level, W, H, local && !level.arena && !bw && !bh ? base : zt);
    // 往摇杆推的方向、正在飞的方向多看一截（减弱动效时不动）
    if (local && !local.dead && !level.arena && !this.reduced) {
      const f = Math.min(1, dt * 2.2);
      const wx = local.aim.x * 62 + Math.max(-70, Math.min(70, local.body.vx * 0.12));
      const wy = local.aim.y * 34 + Math.max(-60, Math.min(70, local.body.vy * 0.1));
      this.look.x += (wx - this.look.x) * f;
      this.look.y += (wy - this.look.y) * f;
      tx += this.look.x;
      ty += this.look.y;
    }
    // 过关：镜头推近一点看大家一起跳（A8）
    if (sim.won && !level.arena && !this.reduced && !phone) zt *= 1.22;
    const clampX = (x: number, z: number): number => {
      if (phone) return phoneAxis(x, level.w, W, W * (level.arena ? 0.5 : document.body.classList.contains('lefty') ? 1 - ANCHOR.x : ANCHOR.x), z, W * (level.arena ? 0.5 : EDGE), W * (level.arena ? 0.5 : EDGE));
      // 电视：开局、到终点时人也别贴着边，两头各让出一截远景（场地类的整个看得见，放中间）
      const hw = W / 2 / z;
      const over = level.arena ? 60 : (W * TV_EDGE) / z;
      return level.w <= hw * 2 ? level.w / 2 : Math.max(hw - over, Math.min(level.w - hw + over, x));
    };
    const clampY = (y: number, z: number): number => {
      // ty 已经比身子高 50（世界像素），这里再按人该在屏幕多低的地方放
      if (phone) return phoneAxis(y + 50, level.h, H, H * ANCHOR.y, z, 54 + 40 * z, 80 * z);
      const hh = H / 2 / z;
      return level.h <= hh * 2 ? level.h / 2 : Math.max(hh - 40, Math.min(level.h - hh + 80, y));
    };
    const fade = (): void => {
      if (!phone) return;
      if (!local || local.dead) { fadePhoneControls(phone, null); return; }
      // 身体、名字和两条胳膊都留余量，涵盖抖镜头与瞬间推近的偏移。
      const points = [this.toScreen(local.body), ...local.arms.flatMap((a) => a.pts.map((p) => this.toScreen(p)))];
      const xs = points.map((p) => p.x);
      const ys = points.map((p) => p.y);
      const margin = Math.max(18, 36 * cam.z);
      const x = Math.min(...xs) - margin;
      const y = Math.min(...ys) - margin - 24;
      fadePhoneControls(phone, { x, y, w: Math.max(...xs) + margin - x, h: Math.max(...ys) + margin - y });
    };
    if (this.introT > 0 && !level.arena) {
      // 开局：从终点扫回起点，中途拉远一点（像摇臂）
      this.introT = Math.max(0, this.introT - dt);
      const u = 1 - this.introT / this.introDur;
      const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      const z0 = Math.max(0.45, zt * 0.8);
      const z = z0 + (zt - z0) * e - 0.14 * zt * Math.sin(Math.PI * u);
      const g = level.goal;
      const gx = clampX(g.x + g.w / 2, z);
      const gy = clampY(g.y + g.h / 2 - 40, z);
      cam.z = z;
      cam.x = gx + (clampX(tx, z) - gx) * e;
      cam.y = gy + (clampY(ty, z) - gy) * e;
      cam.trauma = 0;
      fade();
      return;
    }
    cam.z += (zt - cam.z) * Math.min(1, dt * 2.5);
    // 关卡比画面窄就居中，不然到边停
    const cx = clampX(tx, cam.z);
    const cy = clampY(ty, cam.z);
    cam.x += (cx - cam.x) * Math.min(1, dt * 5);
    cam.y += (cy - cam.y) * Math.min(1, dt * 5);
    cam.trauma = Math.max(0, cam.trauma - dt * TRAUMA_DECAY);
    fade();
  }

  /** 世界坐标 → 屏幕坐标（鼠标指向用）。 */
  /** 大厅：大家站的那一段正好放进 home 那一块，脚下留出台子。第一次直接摆好，之后慢慢跟。 */
  private atHome = false;
  private homeCamera(sim: SimView, dt: number): void {
    const { cam } = this;
    const box = this.home!;
    this.introT = 0;
    this.meNow = -1;
    const xs = [...sim.players.map((p) => p.body.x), ...(this.ghost?.stand ? [this.ghost.p.body.x] : [])];
    const x0 = xs.length ? Math.min(...xs) : sim.level.spawn.x;
    const x1 = xs.length ? Math.max(...xs) : sim.level.spawn.x;
    // 站在一起的时候以起点为准（有人半路重生、从上面掉下来，镜头不跟着跳）
    const y = sim.level.spawn.y;
    const z = Math.max(0.7, Math.min(2.6, Math.min(box.width / (x1 - x0 + 210), box.height / 225)));
    const tx = (x0 + x1) / 2 + (this.W / 2 - (box.left + box.width / 2)) / z;
    const ty = y - 22 + (this.H / 2 - (box.top + box.height * 0.56)) / z;
    const f = this.atHome ? Math.min(1, dt * 5) : 1;
    this.atHome = true;
    cam.z += (z - cam.z) * f;
    cam.x += (tx - cam.x) * f;
    cam.y += (ty - cam.y) * f;
    cam.trauma = Math.max(0, cam.trauma - dt * TRAUMA_DECAY);
  }

  /** 结算：赢的几个人（没人赢就是还活着的）站进 podium 那一块，脚下留一条台子。离得太远的不管，只看最热闹的那一堆。 */
  private podiumCamera(sim: SimView, dt: number, me = -1): void {
    const { cam } = this;
    const box = this.podium!;
    this.introT = 0;
    this.meNow = -1;
    const up = sim.players.filter((p) => !p.dead);
    const happy = up.filter((p) => p.face === 'win');
    const all = happy.length ? happy : up.length ? up : sim.players;
    if (!all.length) return;
    const near = (a: Pt): typeof all => all.filter((p) => Math.abs(p.body.x - a.x) < 330 && Math.abs(p.body.y - a.y) < 220);
    const mine = all.find((p) => p.id === me);
    const who = (mine ? [mine] : all).map((p) => near(p.body)).reduce((a, b) => (b.length > a.length ? b : a));
    const xs = who.map((p) => this.row?.get(sim.players.indexOf(p))?.x ?? p.body.x);
    const x0 = Math.min(...xs);
    const x1 = Math.max(...xs);
    const foot = Math.max(...who.map((p) => this.groundBelow(sim, p.body.x, p.body.y + CFG.bodyR - 6) ?? p.body.y + CFG.bodyR));
    // 举起来的手加上跳的，脚上面要 160 高
    const z = Math.max(0.5, Math.min(2.1, box.width / (x1 - x0 + 190), (box.height * 0.88) / 160));
    const tx = (x0 + x1) / 2 + (this.W / 2 - (box.left + box.width / 2)) / z;
    const ty = foot + (this.H / 2 - (box.top + box.height * 0.88)) / z;
    const f = this.reduced ? 1 : Math.min(1, dt * 4);
    cam.z += (z - cam.z) * f;
    cam.x += (tx - cam.x) * f;
    cam.y += (ty - cam.y) * f;
    cam.trauma = 0;
  }

  toScreen(p: Pt): Pt {
    const { cam } = this;
    return { x: (p.x - cam.x) * cam.z + this.W / 2, y: (p.y - cam.y) * cam.z + this.H / 2 };
  }

  // ---------------------------------------------------------------- 每帧

  draw(sim: SimView, dt: number): void {
    if (this.stale) this.resize();
    this.t += dt;
    if (this.detail > 0 && !(typeof navigator !== 'undefined' && navigator.webdriver) && this.watch.tick(performance.now())) this.lessDetail();
    // 慢动作：摔死后 0.3 秒 0.25 倍，再 0.25 秒回到 1
    if (this.slow > 0) {
      this.slow = Math.max(0, this.slow - dt);
      this.timeScale = this.slow > 0.25 ? 0.25 : 0.25 + 0.75 * (1 - this.slow / 0.25);
    } else this.timeScale = 1;
    this.flashA = Math.max(0, this.flashA - dt * 1.6);
    this.flash.alpha = this.flashA;

    const { cam } = this;
    // 镜头抖（A14）：几个不相关的正弦叠起来，平滑地晃，不是每帧乱跳；trauma 到 0 正好回原位
    this.shakeT += dt * 30;
    const k = cam.trauma * cam.trauma;
    const sx = k * SHAKE_X * (0.7 * Math.sin(this.shakeT * 1.7) + 0.3 * Math.sin(this.shakeT * 4.1 + 0.6));
    const sy = k * SHAKE_Y * (0.7 * Math.sin(this.shakeT * 2.3 + 1.3) + 0.3 * Math.sin(this.shakeT * 3.7 + 2.1));
    this.world.position.set(this.W / 2 + sx, this.H / 2 + sy);
    // 往前一推：先快后慢地推近，再回来
    this.punch = Math.max(0, this.punch - dt * PUNCH_DECAY);
    this.world.scale.set(cam.z * (1 + PUNCH_ZOOM * this.punch * this.punch));
    this.world.pivot.set(cam.x, cam.y);

    const level = sim.level;
    this.backdrop?.update(cam.x, cam.y, cam.z, level.w, level.h, dt);
    this.festive?.update(cam.x, cam.z, dt);
    this.fore?.update(cam.x, cam.y, cam.z, level.h, dt);
    if (this.detail > 0) this.depth?.update(sim, { x: cam.x, y: cam.y, halfW: this.W / 2 / cam.z, halfH: this.H / 2 / cam.z });
    this.terrain?.update(sim, dt);
    this.drawProps(sim);
    this.drawEnvelopes(sim);
    this.drawDrone(sim);
    this.drawHold(sim);
    this.drawShadows(sim);
    this.drawRopes(sim);
    drawMechanics(this.mechanicsG, sim, this.reduced);
    drawGrillsAndBells(this.mechanicsG, sim, this.reduced);
    // C31: only levels with these fields draw anything
    if (sim.level.flipZones?.length) drawFlipZones(this.mechanicsG, sim, this.reduced);
    if (sim.level.peppers?.length) drawPeppers(this.mechanicsG, sim, this.reduced);
    if (sim.level.crafts?.length) drawCrafts(this.mechanicsG, sim, this.reduced);
    if (sim.level.claw) drawClaw(this.mechanicsG, sim);
    this.printed.draw(this.printsG, this.prints, this.printsLead, dt, this.t, this.reduced);
    this.drawTrails(sim);
    this.syncPlayers(sim);
    this.drawLeads(sim, dt);
    this.drawEdges(sim, dt);
    // 结束时只有赢的（笑着的）一起跳；坐不住时手抓久了要抖
    const slips = sim.rules?.mode === 'last';
    if (!sim.won) this.row = null;
    // （手机上笑脸可能比「赢了」晚一张快照到：人数变了就重排）
    else if (this.row?.size !== sim.players.filter((p) => p.face === 'win' && !p.dead).length) this.row = this.winners(sim);
    const row = this.row;
    sim.players.forEach((p, i) => {
      this.dumplings[i]?.update(p, dt, row?.get(i) ?? null, this.t, slips, moodOf(sim.level, sim.time, sim.tideY, p.body, p.dead));
    });
    this.drawGhost(sim, dt);
    if (sim.sneezes?.length) drawSneezeMeters(this.holdG, sim, this.reduced);
    this.abyssBody.y = (sim.tideY ?? sim.level.deathY) - sim.level.deathY;
    this.drawAbyss(sim, dt);
    this.drawScroll(sim);
    this.fx.update(dt);
    this.screenFx.update(dt);
    this.dark?.update(sim, this.world, dt);
    drawFogAndRings(this.fogG, sim, this.W, this.H, p => this.world.toGlobal(p), this.world.scale.x, this.reduced);
    this.app.renderer.render(this.app.stage);
    // 晒图用：到顶以后纸屑撒开、大家跳起来的那一下，自己拍一张。刚画完马上拿，画布上才还有东西
    if (sim.won && !this.photo && !this.home) {
      this.wonT += dt;
      if (this.wonT > 0.75) this.snap(sim);
    }
  }

  /** 赢了的几个人站哪儿、脚下的台子多高、手里拿没拿东西。物理在赢的那一下就停了，算一次就够。 */
  private row: Map<number, WinPose> | null = null;
  private winners(sim: SimView): Map<number, WinPose> {
    const who = sim.players.flatMap((p, i) => (p.face === 'win' && !p.dead ? [{ i, p, floor: this.groundBelow(sim, p.body.x, p.body.y + CFG.bodyR - 6), full: p.arms.map((a) => !!a.grip && holding(a.hand, sim.props)) }] : []));
    // 站在同一块台子上、手里没拿东西的排成一排
    const deck = who.find((w) => w.floor !== null && !w.full.some(Boolean))?.floor ?? null;
    const line = deck === null ? [] : who.filter((w) => w.floor !== null && Math.abs(w.floor - deck) < 14 && !w.full.some(Boolean));
    const xs = line.map((w) => w.p.body.x);
    const at = xs.length && Math.max(...xs) - Math.min(...xs) < 420 ? lineUp(xs, (x) => [-18, 18].every((d) => Math.abs((this.groundBelow(sim, x + d, (deck as number) - 40) ?? Infinity) - (deck as number)) < 14)) : xs;
    return new Map(who.map((w) => [w.i, { full: w.full, floor: w.floor, x: at[line.indexOf(w)] ?? w.p.body.x }]));
  }

  /** 到顶那一刻的画面（晒图用，src/ui/share-card.ts），宽 : 高 = 1.6；下一局开局扔掉。 */
  photo: HTMLCanvasElement | null = null;
  private wonT = 0;
  private snap(sim: SimView): void {
    const src = this.app.canvas;
    const k = src.width / Math.max(1, this.W);
    const ps = sim.players.filter((p) => !p.dead);
    const xs = ps.map((p) => p.body.x);
    const ys = ps.map((p) => p.body.y);
    const at = ps.length ? this.toScreen({ x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }) : { x: this.W / 2, y: this.H / 2 };
    const row = ps.map((p) => this.row?.get(sim.players.indexOf(p))?.x ?? p.body.x);
    const spread = ps.length ? Math.max(...row) - Math.min(...row) : 0;
    // 大家占多宽就裁多宽，四周留一圈；不超出画面
    const w = Math.max(Math.min(this.W, 360), Math.min(this.W, this.H * 1.6, (spread + 560) * this.cam.z));
    const h = w / 1.6;
    const x = Math.max(0, Math.min(this.W - w, at.x - w / 2));
    const y = Math.max(0, Math.min(Math.max(0, this.H - h), at.y - h * 0.58));
    const c = document.createElement('canvas');
    c.width = 1056;
    c.height = 660;
    const g = c.getContext('2d');
    if (!g) return;
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, x * k, y * k, w * k, h * k, 0, 0, c.width, c.height);
    this.photo = c;
  }

  /** 编辑器里放下一样东西：四边冒一小圈灰，几颗星。 */
  pop(x: number, y: number, w: number, h: number): void {
    this.fx.burst({ x, y: y + h / 2, n: this.reduced ? 3 : 9, texture: 'puff', colors: [0xffffff], speed: [50, 60 + w * 0.7], angle: -Math.PI / 2, spread: 1.5, life: [0.25, 0.5], size: [18, 34], grow: 1.8, alpha: 0.55, drag: 3, jitter: Math.min(12, w / 24) });
    this.fx.burst({ x, y, n: this.reduced ? 2 : 6, texture: 'star', colors: STAR_COLORS, speed: [120, 260], life: [0.25, 0.5], size: [7, 12], spin: 9, drag: 2 });
  }

  /** 给一整关拍张照（编辑器分享用）：box 这一块放满，四周留一点远景；宽 : 高 = 16 : 9。画完镜头放回去。 */
  shoot(sim: SimView, box: { x: number; y: number; w: number; h: number }, wide = 1120): HTMLCanvasElement {
    const was = { ...this.cam };
    // 画布里正中最大的一块 16:9
    const vw = Math.min(this.W, (this.H * 16) / 9);
    const vh = (vw * 9) / 16;
    this.cam.z = Math.min(vw / box.w, vh / box.h) * 0.97;
    this.cam.x = box.x + box.w / 2;
    this.cam.y = box.y + box.h / 2;
    this.cam.trauma = 0;
    this.draw(sim, 0);
    const c = document.createElement('canvas');
    c.width = wide;
    c.height = Math.round((wide * 9) / 16);
    const g = c.getContext('2d');
    const k = this.app.canvas.width / Math.max(1, this.W);
    if (g) {
      g.imageSmoothingQuality = 'high';
      g.drawImage(this.app.canvas, ((this.W - vw) / 2) * k, ((this.H - vh) / 2) * k, vw * k, vh * k, 0, 0, c.width, c.height);
    }
    Object.assign(this.cam, was);
    return c;
  }

  /** 一直掉帧：降一级（先关近景光斑和斜光，再不画台子的侧面）。截图、测试用的无头浏览器不降，画面才稳。 */
  /**
   * 手按下去会抓到哪（3.0）：左手一个蓝的左半圈，右手一个橙的右半圈，两只手指着同一处就合成一个圈。
   * 手机上只画自己的；电视上谁推着摇杆画谁的，中间一点是他的颜色。
   */
  private drawLeads(sim: SimView, dt: number): void {
    const g = this.leadsG.clear();
    if (!sim.leads?.length || sim.won) return;
    const breathe = this.reduced ? 0 : Math.sin(this.t * 6) * 0.9;
    sim.players.forEach((p, i) => {
      if (this.meNow >= 0 && i !== this.meNow) return;
      const aimed = Math.hypot(p.aim.x, p.aim.y) > 0.15 && !p.dead && !p.done;
      for (const k of [0, 1] as const) {
        const d = (this.leadDots[i * 2 + k] ??= { x: 0, y: 0, a: 0 });
        const q = aimed && !p.arms[k].grip ? (sim.leads?.[i]?.[k] ?? null) : null;
        if (q) {
          const f = d.a < 0.05 ? 1 : Math.min(1, dt * 20);
          d.x += (q.x - d.x) * f;
          d.y += (q.y - d.y) * f;
        }
        d.a += ((q ? 1 : 0) - d.a) * Math.min(1, dt * 13);
        if (d.a < 0.03) continue;
        const r = 10.5 + breathe + (1 - d.a) * 9;
        const mid = k === 0 ? Math.PI : 0;
        const a0 = mid - 1.32;
        const a1 = mid + 1.32;
        const arc = (): Graphics => g.moveTo(d.x + Math.cos(a0) * r, d.y + Math.sin(a0) * r).arc(d.x, d.y, r, a0, a1);
        arc().stroke({ width: 7.5, color: OUTLINE, alpha: 0.62 * d.a, cap: 'round' });
        arc().stroke({ width: 4, color: k === 0 ? 0x5cc0ff : 0xffb04a, alpha: d.a, cap: 'round' });
        g.circle(d.x, d.y, 3.6).fill({ color: OUTLINE, alpha: 0.6 * d.a });
        g.circle(d.x, d.y, 2.2).fill({ color: this.meNow >= 0 ? 0xfff6e6 : p.color, alpha: d.a });
      }
    });
  }

  /** 手机局：队友跑到画面外面去了，在边上点一个他颜色的头，尖角指着他。 */
  private drawEdges(sim: SimView, dt: number): void {
    const g = this.edgeG.clear();
    this.drawWay(g, sim, dt);
    if (this.meNow < 0 || sim.level.arena) return;
    this.drawChaser(g, sim);
    if (sim.players.length < 2) return;
    sim.players.forEach((p, i) => {
      if (i === this.meNow || p.dead || p.done) return;
      const edge = edgeSpot(this.toScreen(p.body), this.W, this.H, { x: Math.max(34, this.notch + 22), top: 84, bottom: 30 });
      if (!edge) return;
      const at = clearOf(edge, this.keys, this.W, 26);
      const c = Math.cos(at.angle);
      const s = Math.sin(at.angle);
      const tip = (d: number, w: number): number[] => [at.x + c * d, at.y + s * d, at.x + c * 4 - s * w, at.y + s * 4 + c * w, at.x + c * 4 + s * w, at.y + s * 4 - c * w];
      g.poly(tip(25, 13)).fill(OUTLINE);
      g.circle(at.x, at.y, 15).fill(OUTLINE);
      g.poly(tip(20, 9)).fill(p.color);
      g.circle(at.x, at.y, 12).fill(p.color);
      for (const e of [-4, 4]) {
        g.circle(at.x + e, at.y - 1.5, 3).fill(0xffffff);
        g.circle(at.x + e + c * 1.1, at.y - 1.5 + s * 1.1, 1.6).fill(0x2a1f3a);
      }
    });
  }

  /** 下一盏灯（都亮了就是终点）在画面外面、又好一会儿没离它更近：边上一个小牌子指着它。电视上看走得最前的那个人。 */
  private drawWay(g: Graphics, sim: SimView, dt: number): void {
    const to = this.guide && !sim.won && sim.rules?.mode !== 'race' ? nextStop(sim.level, sim.checkpoint) : null;
    const who = (this.meNow >= 0 ? [sim.players[this.meNow]] : sim.players).filter((p) => p && !p.dead && !p.done) as PlayerView[];
    if (!to || !who.length) return this.wayfind.rest();
    const tv = this.meNow < 0;
    const d = Math.min(...who.map((p) => Math.hypot(p.body.x - to.x, p.body.y - to.y)));
    const at = edgeSpot(this.toScreen(to), this.W, this.H, tv ? { x: 70, top: 120, bottom: 70 } : { x: Math.max(40, this.notch + 28), top: 96, bottom: 44 });
    const a = this.wayfind.update(`${sim.level.id}:${sim.checkpoint}`, d, !!at, dt);
    if (at && a > 0.02) drawStop(g, clearOf(at, this.keys, this.W), to.goal, a, this.reduced ? 0 : this.t, hex(this.pal.lampOn), hex(this.pal.flag), tv ? 1.7 : 1);
  }

  /** 手机局：卷屏的追兵还在画面外面，边上告诉你它在哪、多近。 */
  private drawChaser(g: Graphics, sim: SimView): void {
    const f = scrollFrame(sim.level, sim.time);
    const me = sim.players[this.meNow];
    if (!f || !me || me.dead || me.done) return;
    const up = sim.level.scroll?.dir === 'up';
    const at = this.toScreen({ x: f.x, y: f.y + f.h });
    // 最前面那排团比边多出一截：看得见团了就不用提示
    const ahead = 40 * this.cam.z;
    if (up ? at.y - ahead < this.H - 10 : at.x + ahead > 10) return;
    drawChaseHint(g, this.world_, up, up ? f.y + f.h - me.body.y : me.body.x - f.x, this.W, this.H, this.toScreen(me.body), this.reduced ? 0 : this.t, rolls(sim.level));
  }

  private lessDetail(): void {
    this.detail = this.detail === 2 ? 1 : 0;
    if (this.detail < 2) {
      if (this.backdrop) this.backdrop.light = false;
      this.fore?.destroy();
      this.fore = null;
    }
    if (this.detail < 1 && this.depth) this.depth.view.visible = false;
    console.info(`[hang-on] 一直掉帧，画面降到第 ${this.detail} 级`);
  }

  /**
   * 道具拉面（A9）：一根粗的、米色的面条，边上一道深色、一道亮的（看着是圆的），垂到底一个面疙瘩当把手。
   * 快断的最后 2 秒一闪一闪（减弱动效时只变淡）。
   */
  private drawNoodles(g: Graphics, sim: SimView): void {
    for (const n of sim.noodles ?? []) {
      const pts = n.pts;
      if (pts.length < 2) continue;
      const warn = n.left < 2 ? (this.reduced ? 0.6 : 0.45 + 0.55 * Math.abs(Math.sin(this.t * 14))) : 1;
      const path = (ox: number, oy: number): void => {
        g.moveTo(pts[0]!.x + ox, pts[0]!.y + oy);
        for (let i = 1; i < pts.length - 1; i++) {
          const a = pts[i] as Pt;
          const b = pts[i + 1] as Pt;
          g.quadraticCurveTo(a.x + ox, a.y + oy, (a.x + b.x) / 2 + ox, (a.y + b.y) / 2 + oy);
        }
        const l = pts[pts.length - 1] as Pt;
        g.lineTo(l.x + ox, l.y + oy);
      };
      path(0, 0);
      g.stroke({ width: 11, color: OUTLINE, alpha: warn, cap: 'round', join: 'round' });
      path(0, 0);
      g.stroke({ width: 7, color: 0xf3d79a, alpha: warn, cap: 'round', join: 'round' });
      path(-1.2, -1.2);
      g.stroke({ width: 2.4, color: 0xfff6dc, alpha: 0.8 * warn, cap: 'round', join: 'round' });
      const end = pts[pts.length - 1] as Pt;
      g.circle(end.x, end.y, 9).fill({ color: OUTLINE, alpha: warn });
      g.circle(end.x, end.y, 7).fill({ color: 0xf3d79a, alpha: warn });
      g.circle(end.x - 2, end.y - 2, 2.4).fill({ color: 0xffffff, alpha: 0.7 * warn });
    }
  }

  private drawProps(sim: SimView): void {
    const g = this.propsG.clear();
    const table = this.world_ === 'table';
    sim.props.forEach((prop, index) => {
      const w = prop.w;
      const h = prop.h;
      // 本地坐标：先画到原点，再用 Graphics 的变换太贵；直接算四个角
      const c = Math.cos(prop.angle);
      const s = Math.sin(prop.angle);
      const corner = (lx: number, ly: number): [number, number] => [prop.x + lx * c - ly * s, prop.y + lx * s + ly * c];
      const pts = [corner(-w / 2, -h / 2), corner(w / 2, -h / 2), corner(w / 2, h / 2), corner(-w / 2, h / 2)].flat();
      if (prop.kind === 'seesaw') {
        g.poly(pts).fill(propFill(table ? this.tex.wood : this.tex.metal, prop));
        g.poly(pts).stroke({ width: 3, color: table ? 0x8a5a2b : 0x5a6676, join: 'round' });
        const [tx0, ty0] = corner(-w / 2 + 4, -h / 2 + 1);
        const [tx1, ty1] = corner(w / 2 - 4, -h / 2 + 1);
        g.moveTo(tx0, ty0).lineTo(tx1, ty1).stroke({ width: 3, color: 0xffffff, alpha: 0.35 });
        // 转轴：一只小碗 / 一个浮筒
        if (table) {
          g.moveTo(prop.x - 26, prop.y + 2).quadraticCurveTo(prop.x, prop.y + 40, prop.x + 26, prop.y + 2).closePath().fill(0xf3ecdd).stroke({ width: 2.5, color: 0x8a5a2b });
          g.moveTo(prop.x - 20, prop.y + 12).lineTo(prop.x + 20, prop.y + 12).stroke({ width: 2, color: 0x3b5ba5, alpha: 0.7 });
        } else {
          g.ellipse(prop.x, prop.y + 16, 30, 16).fill(0xe8413c).stroke({ width: 2.5, color: 0x5a6676 });
          g.ellipse(prop.x, prop.y + 11, 30, 6).fill({ color: 0xffffff, alpha: 0.35 });
        }
        g.circle(prop.x, prop.y, 6).fill(0x3a2a2a);
        g.circle(prop.x - 1.5, prop.y - 1.5, 2).fill({ color: 0xffffff, alpha: 0.4 });
      } else if (prop.kind === 'ingot') {
        this.drawIngot(g, prop.x, prop.y, prop.angle, w, h);
      } else if (prop.kind === 'tray') {
        this.drawTray(g, prop.x, prop.y, prop.angle, w, h, !!sim.tray?.spilled);
      } else if (prop.kind === 'key') {
        // 钥匙（老宅）：插进锁里了就不画；还没人找到的一闪一闪
        const k = (sim.keys ?? []).find((q) => q.prop === index);
        if (!k?.used) this.drawKey(g, prop.x, prop.y, prop.angle, w, !k?.found);
      } else if (prop.kind === 'lantern') {
        this.drawLantern(g, prop.x, prop.y, prop.angle, w, h);
      } else if (prop.kind === 'flour') {
        if (sim.flour?.some(f => f.prop === index && f.burst)) return;
        g.poly(pts).fill(0xfff8e8).stroke({ color: 0x9a8268, width: 2.5, join: 'round' });
        const top = [corner(-w / 2, -h / 2 + 3), corner(w / 2, -h / 2 + 3)].flat();
        g.moveTo(top[0]!, top[1]!).lineTo(top[2]!, top[3]!).stroke({ color: 0xbfa88b, width: 4 });
        g.circle(prop.x, prop.y + 2, 6).fill(0xdcc7a5);
        for (const dx of [-3, 0, 3]) g.moveTo(prop.x + dx, prop.y - 2).lineTo(prop.x + dx, prop.y + 6).stroke({ color: 0xfffbf2, width: 1.5 });
      } else if (prop.kind === 'craft') {
        // C31: crafts are drawn with their handles and thrust in drawCrafts
      } else if (prop.kind === 'boulder') {
        drawBoulder(g, this.world_, prop.x, prop.y, prop.angle, w / 2);
      } else {
        // 箱子：年夜饭桌上是蒸笼，温哥华是货箱
        g.poly(pts).fill(propFill(table ? this.tex.wood : this.tex.metal, prop));
        if (table) {
          for (const f of [0.3, 0.7]) {
            const [ax, ay] = corner(-w / 2, -h / 2 + h * f);
            const [bx, by] = corner(w / 2, -h / 2 + h * f);
            g.moveTo(ax, ay).lineTo(bx, by).stroke({ width: 3, color: 0x8a5a2b, alpha: 0.6 });
          }
          const lid = [corner(-w / 2 - 4, -h / 2 - 6), corner(w / 2 + 4, -h / 2 - 6), corner(w / 2 + 4, -h / 2 + 4), corner(-w / 2 - 4, -h / 2 + 4)].flat();
          g.poly(lid).fill(0xd9a66a).stroke({ width: 2.5, color: 0x8a5a2b, join: 'round' });
        } else {
          const [ax, ay] = corner(-w / 2, -h / 2);
          const [bx, by] = corner(w / 2, h / 2);
          const [cx, cy] = corner(w / 2, -h / 2);
          const [dx, dy] = corner(-w / 2, h / 2);
          g.moveTo(ax, ay).lineTo(bx, by).moveTo(cx, cy).lineTo(dx, dy).stroke({ width: 4, color: 0x5a6676, alpha: 0.7 });
        }
        g.poly(pts).stroke({ width: 3, color: table ? 0x8a5a2b : 0x5a6676, join: 'round' });
      }
    });
  }

  /**
   * 外卖无人机（A9c）：四个旋翼的小飞机，下面吊着一个外卖袋，袋子底下一根横杆就是提手（物理里能抓的那一条）。
   * 等人抓的时候提手一闪一闪；旋翼一直转（减弱动效时不晃）。
   */
  private drawDrone(sim: SimView): void {
    const g = this.droneG.clear();
    const d = sim.drone;
    if (!d) return;
    const x = d.x;
    const y = d.y;
    const spin = this.reduced ? 1 : 0.55 + 0.45 * Math.abs(Math.sin(this.t * 38));
    const tilt = this.reduced ? 0 : Math.sin(this.t * 1.8) * 2;
    // 吊绳
    g.moveTo(x - 16, y - 46).lineTo(x - 22, y - 74).moveTo(x + 16, y - 46).lineTo(x + 22, y - 74).stroke({ width: 2, color: 0x3a2a2a, alpha: 0.8 });
    // 机身和四根臂
    const by = y - 84 + tilt;
    g.roundRect(x - 30, by - 7, 60, 16, 7).fill(0x3b4250).stroke({ width: 2.5, color: 0x1f232b });
    for (const sx of [-1, 1]) {
      g.moveTo(x + sx * 22, by).lineTo(x + sx * 46, by - 6).stroke({ width: 4, color: 0x1f232b });
      g.ellipse(x + sx * 46, by - 10, 20 * spin, 4).fill({ color: 0xcfd8e3, alpha: 0.55 });
      g.circle(x + sx * 46, by - 8, 3).fill(0x1f232b);
    }
    // 两个小灯，一红一绿，闪
    const blink = Math.floor(this.t * 3) % 2 === 0;
    g.circle(x - 22, by + 2, 2.5).fill(blink ? 0xff4d4d : 0x7a2a2a);
    g.circle(x + 22, by + 2, 2.5).fill(blink ? 0x7aff8a : 0x2a5a32);
    // 外卖袋：红的，一道白边
    g.roundRect(x - 22, y - 48, 44, 38, 5).fill(0xd8262f).stroke({ width: 2.5, color: 0x7a0f18 });
    g.rect(x - 22, y - 34, 44, 7).fill({ color: 0xffffff, alpha: 0.85 });
    g.circle(x, y - 30, 5).fill(0xf6c453);
    // 提手：横杆，等人抓的时候一闪一闪地发光
    if (d.phase === 'wait' && !this.reduced) g.roundRect(x - 34, y - 9, 68, 18, 9).fill({ color: 0xffd27a, alpha: 0.25 + 0.2 * Math.sin(this.t * 6) });
    g.moveTo(x - 20, y - 10).lineTo(x - 26, y).moveTo(x + 20, y - 10).lineTo(x + 26, y).stroke({ width: 2.5, color: 0x3a2a2a });
    g.roundRect(x - 28, y - 4, 56, 9, 4).fill(0xf6c453).stroke({ width: 2, color: 0x8a5a14 });
  }

  /**
   * 金元宝（A9d）：两头翘起的船形，中间鼓一个包，金色，一道高光；四周一圈暖光。
   * 角度跟着物理转（元宝会被抢得翻过来）。
   */
  private drawIngot(g: Graphics, x: number, y: number, angle: number, w: number, h: number): void {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const at = (lx: number, ly: number): [number, number] => [x + lx * c - ly * s, y + lx * s + ly * c];
    g.circle(x, y, w * 0.9).fill({ color: 0xffd27a, alpha: 0.16 });
    // 船身：下面圆、两头翘
    const hw = w / 2;
    const boat = [at(-hw - 4, -h * 0.25), at(-hw + 6, h * 0.5), at(hw - 6, h * 0.5), at(hw + 4, -h * 0.25), at(hw - 8, -h * 0.05), at(-hw + 8, -h * 0.05)].flat();
    g.poly(boat).fill(0xe8a823).stroke({ width: 2.5, color: 0x8a5a14, join: 'round' });
    // 中间鼓起的包
    const [bx, by] = at(0, -h * 0.12);
    g.ellipse(bx, by, w * 0.26, h * 0.42).fill(0xf6c453).stroke({ width: 2, color: 0x8a5a14 });
    const [hx, hy] = at(-w * 0.07, -h * 0.28);
    g.ellipse(hx, hy, w * 0.08, h * 0.12).fill({ color: 0xffffff, alpha: 0.55 });
    // 船身上一道亮边
    const [ax, ay] = at(-hw + 2, -h * 0.12);
    const [cx, cy] = at(hw - 2, -h * 0.12);
    g.moveTo(ax, ay).lineTo(cx, cy).stroke({ width: 2, color: 0xfff1c2, alpha: 0.7 });
  }

  /**
   * 端托盘（后厨，A10）：红漆托盘，一道金边，上面站着三样点心（虾饺、烧卖、叉烧包），跟着托盘转。
   * 点心翻了就只剩空托盘（翻出去的点心是 handleEvents 里撒的粒子）。
   */
  private drawTray(g: Graphics, x: number, y: number, angle: number, w: number, h: number, spilled: boolean): void {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const at = (lx: number, ly: number): [number, number] => [x + lx * c - ly * s, y + lx * s + ly * c];
    const hw = w / 2;
    const hh = h / 2;
    g.poly([at(-hw, -hh), at(hw, -hh), at(hw - 5, hh), at(-hw + 5, hh)].flat()).fill(0xb3262b).stroke({ width: 2.5, color: 0x5a0f12, join: 'round' });
    const [rx0, ry0] = at(-hw + 3, -hh + 1.5);
    const [rx1, ry1] = at(hw - 3, -hh + 1.5);
    g.moveTo(rx0, ry0).lineTo(rx1, ry1).stroke({ width: 2, color: 0xf2c14e, alpha: 0.9 });
    if (spilled) return;
    const ink = { width: 1.5, color: 0x8a5a2b };
    // 虾饺：半透明的白皮，透出一点虾的粉
    const [ax, ay] = at(-hw * 0.6, -hh - 9);
    g.circle(ax, ay, 9).fill({ color: 0xf4efe6, alpha: 0.95 }).stroke(ink);
    g.circle(ax + 1, ay + 1, 4.5).fill({ color: 0xf3a08c, alpha: 0.55 });
    // 烧卖：黄的方墩，顶上一点蟹籽橙
    g.poly([at(-8, -hh - 1), at(8, -hh - 1), at(9, -hh - 17), at(-9, -hh - 17)].flat()).fill(0xf2c75c).stroke({ ...ink, join: 'round' });
    const [ox, oy] = at(0, -hh - 17);
    g.circle(ox, oy, 3.2).fill(0xe8622a);
    // 叉烧包：白白的圆包子，顶上一个红点
    const [bx, by] = at(hw * 0.6, -hh - 10);
    g.circle(bx, by, 10).fill(0xfbf6ee).stroke(ink);
    const [dx, dy] = at(hw * 0.6, -hh - 17);
    g.circle(dx, dy, 2.4).fill(0xd8262f);
  }

  /**
   * 钥匙（老宅，A10）：一把老铜钥匙，圆环柄、一根杆、末端两个齿，柄上拴一绺红穗子（穗子总往下垂）。
   * 还没人找到的钥匙每隔一会儿闪一下（一颗小星星），摸黑也看得见。
   */
  private drawKey(g: Graphics, x: number, y: number, angle: number, w: number, unfound: boolean): void {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const at = (lx: number, ly: number): [number, number] => [x + lx * c - ly * s, y + lx * s + ly * c];
    const hw = w / 2;
    const brass = 0xe0aa3e;
    const dark = 0x7a5214;
    // 红穗子：从柄的下沿往下垂
    const [tx, ty] = at(-hw + 7, 6);
    const sway = this.reduced ? 0 : Math.sin(this.t * 3 + x * 0.01) * 2;
    g.moveTo(tx, ty).lineTo(tx + sway, ty + 14).stroke({ width: 2, color: 0x8a1414 });
    for (const dx of [-3, 0, 3]) g.moveTo(tx + sway, ty + 12).lineTo(tx + sway + dx, ty + 22).stroke({ width: 2.2, color: 0xd8262f, cap: 'round' });
    // 杆和齿
    g.poly([at(-hw + 12, -2.5), at(hw, -2.5), at(hw, 2.5), at(-hw + 12, 2.5)].flat()).fill(brass).stroke({ width: 1.8, color: dark, join: 'round' });
    for (const lx of [hw - 4, hw - 11]) g.poly([at(lx, 2), at(lx + 4, 2), at(lx + 4, 8), at(lx, 8)].flat()).fill(brass).stroke({ width: 1.5, color: dark, join: 'round' });
    // 圆环柄
    const [bx, by] = at(-hw + 7, 0);
    g.circle(bx, by, 7.5).fill(brass).stroke({ width: 1.8, color: dark });
    g.circle(bx, by, 3).fill(0x3a2a1a);
    const [hx, hy] = at(-hw + 4, -3);
    g.circle(hx, hy, 1.8).fill({ color: 0xfff1b8, alpha: 0.8 });
    if (unfound && !this.reduced) {
      const u = (this.t * 0.6 + x * 0.003) % 1;
      if (u < 0.25) {
        const k = Math.sin((u / 0.25) * Math.PI);
        const [sx, sy] = at(hw - 6, -6);
        g.moveTo(sx - 7 * k, sy).lineTo(sx + 7 * k, sy).moveTo(sx, sy - 7 * k).lineTo(sx, sy + 7 * k).stroke({ width: 2, color: 0xffffff, alpha: k, cap: 'round' });
      }
    }
  }

  /** 手提的灯笼（老宅，A10）：红纸灯笼，上下两个金箍，几道竹骨，顶上一根提杆，底下一绺穗子；里面一团暖光。 */
  private drawLantern(g: Graphics, x: number, y: number, angle: number, w: number, h: number): void {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const at = (lx: number, ly: number): [number, number] => [x + lx * c - ly * s, y + lx * s + ly * c];
    const hw = w / 2;
    const hh = h / 2;
    glow(g, x, y, 70, '#ffb070', 0.35);
    // 提杆
    const [p0x, p0y] = at(0, -hh + 2);
    const [p1x, p1y] = at(0, -hh - 14);
    g.moveTo(p0x, p0y).lineTo(p1x, p1y).stroke({ width: 2.5, color: 0x6b4a2a, cap: 'round' });
    const [k0x, k0y] = at(-8, -hh - 14);
    const [k1x, k1y] = at(8, -hh - 14);
    g.moveTo(k0x, k0y).lineTo(k1x, k1y).stroke({ width: 3.5, color: 0x6b4a2a, cap: 'round' });
    // 灯笼身：一圈红纸（用多边形近似椭圆，跟着转）
    const body: number[] = [];
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      body.push(...at(Math.cos(a) * hw, Math.sin(a) * (hh - 4)));
    }
    g.poly(body).fill(0xd8302c).stroke({ width: 2, color: 0x6e1216 });
    const inner: number[] = [];
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      inner.push(...at(Math.cos(a) * hw * 0.55, Math.sin(a) * (hh - 10)));
    }
    g.poly(inner).fill({ color: 0xffc36b, alpha: 0.55 });
    for (const f of [-0.5, 0, 0.5]) {
      const [ax, ay] = at(hw * f, -hh + 6);
      const [mx, my] = at(hw * f * 1.35, 0);
      const [bx, by] = at(hw * f, hh - 6);
      g.moveTo(ax, ay).quadraticCurveTo(mx, my, bx, by).stroke({ width: 1.2, color: 0x7a1414, alpha: 0.7 });
    }
    // 上下金箍
    for (const ly of [-hh + 3, hh - 3]) {
      g.poly([at(-hw * 0.5, ly - 3), at(hw * 0.5, ly - 3), at(hw * 0.5, ly + 3), at(-hw * 0.5, ly + 3)].flat()).fill(0xd8a03c).stroke({ width: 1.5, color: 0x5a3a14 });
    }
    // 穗子往下垂
    const [tx, ty] = at(0, hh);
    g.moveTo(tx, ty).lineTo(tx, ty + 12).stroke({ width: 3, color: 0xd8a03c, cap: 'round' });
  }

  /** 抢金元宝（A9d）：每个人头上一圈进度（攒了几秒 / 要几秒），一个人抓着时那一圈亮。 */
  private drawHold(sim: SimView): void {
    const g = this.holdG.clear();
    const gold = sim.gold;
    if (!gold) return;
    sim.players.forEach((p, i) => {
      const t = gold.holdT[i] ?? 0;
      if (p.dead || t <= 0) return;
      const k = Math.min(1, t / gold.need);
      const x = p.body.x;
      const y = p.body.y - 52;
      const on = gold.holder === i;
      g.circle(x, y, 13).fill({ color: 0x241c33, alpha: 0.7 });
      // 弧从正上方起（先挪过去，不然会从上一个点连一条线过来）
      g.moveTo(x, y - 13)
        .arc(x, y, 13, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2)
        .stroke({ width: 5, color: on ? 0xffd27a : 0xc9a24a, alpha: on ? 1 : 0.7, cap: 'round' });
      g.circle(x, y, 4).fill(on ? 0xffd27a : 0xc9a24a);
    });
  }

  /**
   * 红包（A9b）：一个小红包，正面一个金色的圆封口，背后一圈暖光，轻轻上下飘、左右晃（减弱动效时不动）。拿到了就不画。
   */
  private drawEnvelopes(sim: SimView): void {
    const g = this.envG.clear();
    // 大厅里不画：飘在按钮旁边像个能点的东西
    if (this.home) return;
    const list = sim.envelopes ?? [];
    list.forEach((e, k) => {
      if (e.got) return;
      const bob = this.reduced ? 0 : Math.sin(this.t * 2.4 + k * 1.7) * 4;
      const tilt = this.reduced ? 0 : Math.sin(this.t * 1.6 + k) * 0.12;
      this.drawEnvelope(g, e.x, e.y + bob, tilt, 1, true);
    });
    // 红包雨（11-26）：天上正在掉的，小一点、不带光，左右晃着
    (sim.rain?.drops ?? []).forEach((d, k) => this.drawEnvelope(g, d.x, d.y, this.reduced ? 0 : Math.sin(this.t * 3 + k * 1.3) * 0.25, 0.8, false));
  }

  /** 一个红包：正面一个金色的圆封口；halo 背后一圈暖光。 */
  private drawEnvelope(g: Graphics, x: number, y: number, tilt: number, scale: number, halo: boolean): void {
    {
      const w = 24 * scale;
      const h = 32 * scale;
      const c = Math.cos(tilt);
      const s = Math.sin(tilt);
      const at = (lx: number, ly: number): [number, number] => [x + lx * c - ly * s, y + lx * s + ly * c];
      // 暖光
      if (halo) {
        g.circle(x, y, 30).fill({ color: 0xffd27a, alpha: 0.18 });
        g.circle(x, y, 20).fill({ color: 0xffd27a, alpha: 0.22 });
      }
      const body = [at(-w / 2, -h / 2), at(w / 2, -h / 2), at(w / 2, h / 2), at(-w / 2, h / 2)].flat();
      g.poly(body).fill(0xd8262f);
      g.poly(body).stroke({ width: 2.5, color: 0x7a0f18, join: 'round' });
      // 封口的翻盖：上面一个倒三角，深一点
      g.poly([at(-w / 2, -h / 2), at(w / 2, -h / 2), at(0, -h / 2 + 11 * scale)].flat()).fill(0xb51d26);
      const [sx, sy] = at(0, -h / 2 + 11 * scale);
      g.circle(sx, sy, 6 * scale).fill(0xf6c453);
      g.circle(sx, sy, 6 * scale).stroke({ width: 1.5, color: 0xb8862b });
      // 一道亮边
      const [hx0, hy0] = at(-w / 2 + 4 * scale, -h / 2 + 15 * scale);
      const [hx1, hy1] = at(-w / 2 + 4 * scale, h / 2 - 5 * scale);
      g.moveTo(hx0, hy0).lineTo(hx1, hy1).stroke({ width: 2, color: 0xff8a8a, alpha: 0.7, cap: 'round' });
    }
  }

  /**
   * 落在台子上的影子（A8）：每个人正下方最近的台面上一团椭圆，离得越高越淡越小，
   * 光从左上来，影子往右偏一点。人飞在半空、底下没东西就没有影子。
   */
  private drawShadows(sim: SimView): void {
    const g = this.shadowsG.clear();
    for (const [i, p] of sim.players.entries()) {
      if (p.dead) continue;
      // 赢了的在跳：影子跟着画出来的身子，不跟停住的物理
      const b = sim.won && p.face === 'win' ? (this.dumplings[i]?.at ?? p.body) : p.body;
      const foot = b.y + CFG.bodyR;
      const gy = this.groundBelow(sim, b.x, foot - 6);
      if (gy === null) continue;
      const h = Math.max(0, gy - foot);
      const k = Math.min(1, h / 320);
      const sx = b.x + h * 0.1;
      const rx = CFG.bodyR * (1.15 - 0.5 * k);
      const ry = CFG.bodyR * 0.3 * (1 - 0.35 * k);
      const a = 0.32 * (1 - k) * (1 - k);
      g.ellipse(sx, gy - 2, rx, ry).fill({ color: 0x140a1e, alpha: a });
      g.ellipse(sx, gy - 2, rx * 0.6, ry * 0.6).fill({ color: 0x140a1e, alpha: a * 0.7 });
    }
  }

  /** (x, y) 正下方 320 px 内最近的台面的 y；没有就是 null。 */
  private groundBelow(sim: SimView, x: number, y: number): number | null {
    let best = Infinity;
    const take = (top: number, x0: number, x1: number): void => {
      if (x >= x0 && x <= x1 && top >= y && top < best) best = top;
    };
    const level = sim.level;
    for (const [i, r] of level.rects.entries()) if ((!r.hidden || sim.hiddenRevealed?.[i]) && (r.until === undefined || sim.time < r.until)) take(r.y, r.x, r.x + r.w);
    for (const m of level.movers ?? []) {
      if (m.deadly || (m.until !== undefined && sim.time >= m.until)) continue;
      const at = moverAt(m, sim.time);
      take(at.y, at.x, at.x + m.w);
    }
    for (const f of sim.fadings) if (f.on) take(f.y, f.x, f.x + f.w);
    for (const s of sim.springs) take(s.y, s.x, s.x + s.w);
    for (const [i, prop] of sim.props.entries()) {
      if (prop.kind === 'flour' && sim.flour?.some(f => f.prop === i && f.burst)) continue;
      const c = Math.cos(prop.angle);
      if (Math.abs(c) < 0.3) continue;
      const lx = (x - prop.x) / c;
      if (Math.abs(lx) > prop.w / 2) continue;
      take(prop.y + lx * Math.sin(prop.angle) - (prop.h / 2) * c, x - 1, x + 1);
    }
    return best <= y + 320 ? best : null;
  }

  private drawRopes(sim: SimView): void {
    const g = this.ropesG.clear();
    const table = this.world_ === 'table';
    this.drawNoodles(g, sim);
    for (const rope of sim.ropes) {
      const pts = rope.pts;
      if (pts.length < 2) continue;
      const path = (): void => {
        g.moveTo(pts[0]!.x, pts[0]!.y);
        for (let i = 1; i < pts.length - 1; i++) {
          const a = pts[i] as Pt;
          const b = pts[i + 1] as Pt;
          g.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
        }
        const l = pts[pts.length - 1] as Pt;
        g.lineTo(l.x, l.y);
      };
      if (table) {
        // 面条
        path();
        g.stroke({ width: 10, color: 0xc9a860, cap: 'round', join: 'round' });
        path();
        g.stroke({ width: 6.5, color: 0xf3dc9a, cap: 'round', join: 'round' });
        path();
        g.stroke({ width: 2, color: 0xffffff, alpha: 0.35, cap: 'round', join: 'round' });
        // 锚：筷子头夹着；绳尾：一颗丸子
        g.roundRect(rope.anchor.x - 12, rope.anchor.y - 8, 24, 12, 5).fill(0xc98a4b).stroke({ width: 2, color: 0x8a5a2b });
        g.circle(rope.handle.x, rope.handle.y, 13).fill(0x9a6a46).stroke({ width: 2.5, color: OUTLINE });
        g.circle(rope.handle.x - 4, rope.handle.y - 4, 4).fill({ color: 0xffffff, alpha: 0.35 });
      } else {
        path();
        g.stroke({ width: 8, color: 0x6b4a2b, cap: 'round', join: 'round' });
        path();
        g.stroke({ width: 4, color: 0xa87a4b, cap: 'round', join: 'round' });
        g.circle(rope.anchor.x, rope.anchor.y, 8).fill(0x5a6676).stroke({ width: 2, color: OUTLINE });
        g.circle(rope.handle.x, rope.handle.y, 12).fill(0xe8413c).stroke({ width: 2.5, color: OUTLINE });
        g.circle(rope.handle.x, rope.handle.y, 5).fill(0xfff6e9);
      }
    }
  }

  private drawTrails(sim: SimView): void {
    const g = this.trailsG.clear();
    if (this.reduced) return;
    sim.players.forEach((p, i) => {
      const t = this.trails[i];
      if (!t) return;
      const b = p.body;
      const v = Math.hypot(b.vx, b.vy);
      if (p.dead) {
        t.pts.length = 0;
        return;
      }
      t.pts.push({ x: b.x, y: b.y, a: Math.min(1, Math.max(0, (v - 500) / 900)) });
      if (t.pts.length > 12) t.pts.shift();
      const col = hex(p.color);
      for (let k = 1; k < t.pts.length; k++) {
        const q = t.pts[k] as { x: number; y: number; a: number };
        const q0 = t.pts[k - 1] as { x: number; y: number; a: number };
        if (q.a < 0.05) continue;
        const f = k / t.pts.length;
        g.moveTo(q0.x, q0.y).lineTo(q.x, q.y).stroke({ width: 4 + 24 * f * q.a, color: col, alpha: 0.3 * f * q.a, cap: 'round' });
      }
    });
  }

  /** 汤面 / 水面：一条会动的波浪，盖在人前面；表面冒泡、冒蒸汽。 */
  private drawAbyss(sim: SimView, dt: number): void {
    const level = sim.level;
    const g = this.abyssTop.clear();
    const y = (sim.tideY ?? level.deathY) - 8;
    const table = this.world_ === 'table';
    const halfW = this.W / 2 / this.cam.z;
    const x0 = Math.floor((this.cam.x - halfW - 80) / 40) * 40;
    const x1 = this.cam.x + halfW + 80;
    if (this.cam.y + this.H / 2 / this.cam.z < y - 60) return;
    const t = this.reduced ? 0 : this.t;
    /** 往下 d 像素的那一道浪：越深越缓、越长。 */
    const wave = (x: number, d: number): number => y + d + Math.sin(x / (90 + d * 0.8) + t * (2.2 - d * 0.005) + d) * (5 + d * 0.025) + Math.sin(x / 37 - t * 3.1 + d) * (d ? 1.6 : 3);
    const sheet = (d: number, to: number): Graphics => {
      g.moveTo(x0, to);
      for (let x = x0; x <= x1 + 40; x += 40) g.lineTo(x, wave(x, d));
      return g.lineTo(x1 + 40, to).closePath();
    };
    const deep = Math.max(y + 60, this.cam.y + this.H / 2 / this.cam.z + 20);
    sheet(0, deep).fill({ color: hex(this.pal.abyssTop), alpha: 0.93 });
    // 往下一层比一层深，不是平平的一片
    for (const [d, a] of [[46, 0.2], [118, 0.24], [220, 0.3], [350, 0.34]] as const) if (y + d < deep) sheet(d, deep).fill({ color: hex(this.pal.abyssBottom), alpha: a });
    g.moveTo(x0, wave(x0, 11));
    for (let x = x0; x <= x1 + 40; x += 40) g.lineTo(x, wave(x, 0) + 9);
    g.stroke({ width: 7, color: hex(this.pal.abyssLine), alpha: 0.2 });
    g.moveTo(x0, wave(x0, 0));
    for (let x = x0; x <= x1 + 40; x += 40) g.lineTo(x, wave(x, 0));
    g.stroke({ width: 4.5, color: hex(this.pal.abyssLine), alpha: 0.75, join: 'round' });
    // 浮着的东西：辣椒圈和葱花 / 浪花
    for (let x = x0 + 20; x <= x1; x += 110) {
      const bob = Math.sin(x / 60 + this.t * 1.8) * 4;
      if (table) {
        g.ellipse(x, y + 14 + bob, 11, 6).fill(0xd8321f).stroke({ width: 1.5, color: 0x7a1a0f });
        g.ellipse(x, y + 14 + bob, 5, 2.5).fill(0xffb36b);
        g.circle(x + 50, y + 18 - bob, 5).fill(0x9bcf83).stroke({ width: 1.2, color: 0x4b7a3a });
      } else if (this.world_ === 'space') {
        // 太空站：护盾外面漂着几块碎片，慢慢翻
        const a = this.reduced ? 0 : this.t * 0.6 + x * 0.01;
        const c = Math.cos(a) * 7;
        const s2 = Math.sin(a) * 7;
        g.poly([x - c, y + 14 + bob - s2, x + s2, y + 14 + bob - c, x + c, y + 14 + bob + s2, x - s2, y + 14 + bob + c]).fill(0x8a94aa).stroke({ width: 1.2, color: 0x3a4052 });
      } else if (this.world_ === 'house') {
        // 老宅的荷花池：浮着荷叶，隔几片一个粉的花苞
        g.ellipse(x, y + 12 + bob * 0.5, 22, 7).fill(0x3f6b3a).stroke({ width: 1.5, color: 0x1f3a1c });
        g.moveTo(x, y + 12 + bob * 0.5).lineTo(x + 12, y + 7 + bob * 0.5).stroke({ width: 1.5, color: 0x1f3a1c });
        if (Math.round(x / 110) % 3 === 0) g.ellipse(x + 46, y + 4 - bob, 6, 9).fill(0xf2a0b8).stroke({ width: 1.2, color: 0x8a3a52 });
      } else {
        g.moveTo(x - 16, y + 12 + bob).quadraticCurveTo(x, y + 6 + bob, x + 16, y + 12 + bob).stroke({ width: 2.5, color: 0xffffff, alpha: 0.45, cap: 'round' });
      }
    }
    // 冒泡和蒸汽
    this.bubbleT += dt;
    const every = table ? 0.12 : 0.24;
    while (this.bubbleT >= every) {
      this.bubbleT -= every;
      const bx = this.cam.x - halfW + Math.random() * halfW * 2;
      if (table) {
        this.fx.burst({ x: bx, y: y + 10, n: 1, texture: 'dot', colors: [0xffd9a0], speed: [20, 50], angle: -Math.PI / 2, spread: 0.3, life: [0.4, 0.8], size: [6, 12], grow: 1.6, alpha: 0.7 });
        if (Math.random() < 0.4) this.fx.burst({ x: bx, y: y - 10, n: 1, texture: 'puff', colors: [0xffffff], speed: [20, 45], angle: -Math.PI / 2, spread: 0.4, life: [2, 3.2], size: [50, 100], grow: 2, alpha: 0.12, drag: 0.2 });
      } else {
        this.fx.burst({ x: bx, y: y + 6, n: 1, texture: 'dot', colors: [0xffffff], speed: [0, 10], life: [0.6, 1.2], size: [3, 6], grow: 0.2, alpha: 0.6 });
      }
    }
  }

  /** 画面里有多少粒子（帧时间脚本看）。 */
  get particleCount(): number {
    return this.fx.count + this.screenFx.count;
  }

  destroy(): void {
    this.app.destroy(false, { children: true });
  }
}

