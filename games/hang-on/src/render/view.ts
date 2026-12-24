/**
 * 画面和声音读到的那部分局面。主机上就是物理的 Sim 本身（结构上对得上）；
 * 手机局里别的手机没有物理，拿主机发来的快照拼一个（`src/net/snap.ts` 的 RemoteSim）。
 * 这里只放类型，不引物理：手机的画面包里不能带 Rapier。
 */
import type { ItemId } from '../items';
import type { Level, Pt } from '../physics/level';
import type { Face, Rules } from '../physics/world';

export interface ArmView {
  side: -1 | 1;
  /** 手心（= pts 最后一个）。 */
  hand: Pt;
  /** 肩、两个肘、手心。 */
  pts: Pt[];
  /** 卡住被摆回来过几次（物理的 freeNear；快照里没有，快照本来就是一格一格补过去的）。 */
  put?: number;
  /** 抓着什么就有，t 是抓了多久（秒）。 */
  /** 抓着的话：抓了几秒；max 是冰溜子（雪山）最多抓几秒就滑。 */
  grip: { t: number; max?: number } | null;
}

export interface PlayerView {
  id: number;
  color: string;
  body: { x: number; y: number; vx: number; vy: number };
  arms: [ArmView, ArmView];
  aim: Pt;
  dead: boolean;
  deadT: number;
  deaths: number;
  face: Face;
  /** 比谁先：到终点了（停在终点里）。 */
  done?: boolean;
  /** 走开了（主机才知道）：电视的镜头不等他。 */
  away?: boolean;
  /** 正在起作用的道具（A9：速冻、荷叶）和还剩几秒。 */
  itemOn?: ItemId | null;
  itemLeft?: number;
  /** 力气（A11 手酸）：1 是满的；没开手酸时一直是 1（或者不写）。 */
  stamina?: number;
}

export interface RopeView {
  anchor: Pt;
  pts: Pt[];
  handle: Pt;
}

/** 道具拉面（A9）：谁放的、还剩几秒，点和绳子一样（第一个是锚）。 */
export interface NoodleView {
  owner: number;
  left: number;
  pts: Pt[];
}

export interface PropView {
  kind: 'seesaw' | 'crate' | 'ingot' | 'tray' | 'key' | 'lantern' | 'boulder' | 'flour' | 'craft';
  w: number;
  h: number;
  x: number;
  y: number;
  angle: number;
}

export interface FadingView {
  x: number;
  y: number;
  w: number;
  h: number;
  on: boolean;
  /** 距离下一次切换还有几秒。 */
  left: number;
}

export interface SpringView {
  x: number;
  y: number;
  w: number;
  h: number;
  /** 上一次被弹到现在几秒（没弹过是 Infinity）。 */
  hit: number;
}

/** 踩板门（11-13）：踏板按着没有，门开到几成（0 关、1 开）、现在在哪。 */
export interface PlateView {
  x: number;
  y: number;
  w: number;
  h: number;
  on: boolean;
}
export interface GateView {
  x: number;
  y: number;
  w: number;
  h: number;
  open: number;
}

export interface SimView {
  /** 按人数摆出来的关卡（forPlayers 之后的那一版）。 */
  level: Level;
  /** 关卡是按几个人摆的（主机的 Sim 有；手机局里别的手机从快照拿）。 */
  readonly layoutFor?: number;
  /** 玩法（主机的 Sim 有；手机局里别的手机从样子名单拿）。坐不住时手抓久了要抖。 */
  readonly rules?: Rules;
  time: number;
  won: boolean;
  /** 涨潮（A12）的水面 y；没有涨潮是 null（或者不写）。 */
  tideY?: number | null;
  /** 会塌的台子（A12）：按关卡里写了 crumble 的台子的顺序，until 是哪一秒塌（没人碰过是 Infinity），gone 是塌了还没长回来。 */
  readonly crumbleState?: readonly { until: number; gone: boolean }[];
  /** C30: revealed rects and flour availability come from the host. */
  hiddenRevealed?: readonly boolean[];
  flour?: readonly { prop: number; burst: boolean }[];
  propReturns?: readonly number[];
  /** C31 (host-owned, optional): sneeze meters, craft thrusters, flip-zone clocks, the claw. */
  sneezes?: readonly { meter: number; hold: number; cd: number }[];
  crafts?: readonly { prop: number; thrust: readonly boolean[] }[];
  flipState?: readonly { from: number; start: number }[];
  claw?: { x: number; len: number; closed: boolean; held: number; operator: number } | null;
  /** 最新生效的检查点，没有是 -1。 */
  checkpoint: number;
  players: PlayerView[];
  /** 每个人空着的手按下去会抓到哪（3.0，主机的物理开了 live 才有；别的手机只知道自己的）。 */
  leads?: readonly (readonly (Pt | null)[] | undefined)[];
  ropes: RopeView[];
  props: PropView[];
  /** Live host projectiles (C22); launcher timing itself comes from level/time. */
  darts?: readonly { x: number; y: number; vx: number; vy: number }[];
  fadings: FadingView[];
  springs: SpringView[];
  /** 道具放下来的拉面（A9）。 */
  noodles?: NoodleView[];
  /** 红包（A9b）：在哪、拿到没有。 */
  envelopes?: { x: number; y: number; got: boolean }[];
  /** 踩板门（11-13）。 */
  plates?: PlateView[];
  gates?: GateView[];
  /** 抢金元宝（A9d）：每个人这一局抓着元宝攒了几秒、要攒几秒、现在谁一个人抓着（-1 没有）。 */
  gold?: { holdT: number[]; need: number; holder: number } | null;
  /** 红包雨（11-26）：天上正在掉的红包、每个人接到几个、还剩几秒。 */
  rain?: { drops: readonly { x: number; y: number }[]; caught: readonly number[]; left: number } | null;
  /** 端托盘（后厨，A10）：托盘是第几个物件、点心翻了没有（翻了画空托盘）。蒸笼喷汽按关卡和 time 画，不用带。 */
  tray?: { prop: number; spilled: boolean } | null;
  /** 老宅找钥匙（A10）：每把钥匙是第几个物件、找到没有、用掉没有（插在锁里了就不画）。灯笼就是 kind 为 lantern 的物件。 */
  keys?: { prop: number; found: boolean; used: boolean }[];
  /** 墙上的灯（老宅，A10）：在哪、照多远、亮着没有。 */
  lamps?: { x: number; y: number; r: number; on: boolean }[];
  /** 拉杆（太空站，A10）：把手在哪、有没有人抓着。失重区按关卡画，不用带。 */
  levers?: PlateView[];
  /** 卡太久来帮手（A9c）：外卖无人机提手的中间、在干什么；没来是 null。 */
  drone?: { x: number; y: number; phase: string } | null;
}
