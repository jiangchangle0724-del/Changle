/**
 * 抓紧了 · Hang On — Rapier2D 物理（A1）。
 *
 * 结构（按 docs/hang-on.md「物理与动效」的表）：
 * - 身体：圆形刚体，质量 1，锁旋转，CCD。
 * - 胳膊：每条 3 节胶囊，转动关节相连；肩关节带速度电机，目标角 = 摇杆方向；
 *   没抓着的手还有一根弹簧把手心拉向「肩 + 摇杆 × reach」（原型的伸手模型，摇杆推一半伸一半）。
 * - 手：末节末端的小圆；抓取用一个半径 handR + grabPad 的查询圆在场景里找可抓物。
 * - 抓：按下当帧，在手心到可抓物表面的最近点建一个 revolute joint（手绕抓点转）；松开就删。
 *   拉人就是关节连到对方的身体或胳膊刚体。
 * - 系绳：身体到抓点的 rope joint，长度 = 胳膊长 + 肩宽 + 2，两人成链时面条不会被拉成橡皮筋。
 * - 挂着时：摇杆 = 身体想去的方向，对身体施力（和原型一样），再加横向助力。
 * - 绳子：一串胶囊小刚体 + 转动关节，锚点到绳尾再加一根 rope joint 防拉长。
 * - 关卡：静态矩形（按材质给摩擦）、跷跷板（铰接板）、箱子（动态方块）、
 *   饼干平台（A3：到点就关掉碰撞体，抓着它的手一起松开）、弹簧蜡烛（A3：身体落在顶上就给一个向上的冲量）。
 * - 背叛（A3）：松开抓着的队友之后，队友没抓到东西也没落地就摔死了，算松手的人一笔。
 * - 召唤（A3）：手柄的 act = summon，摔死还没复活的队友直接从你身上掉出来。
 * - 原版那套难的机关（A6）：碰到就死的东西（尖刺、烫的、带电的，只做几何判断，不建碰撞体）；
 *   会动的平台和会转的杆子是运动学刚体，每步按 motion.ts 算的位置摆（画面用同一套算法，两边对得上），
 *   站在上面被带着走，抓着跟着动；带 deadly 的碰到就死。
 * - 人数（A6）：关卡按开局的人数摆（level.ts 的 forPlayers：缝更宽、抓点更少）。
 * - 道具（A9，闯关和大团队）：act = item 用自己带的那一样。速冻：身体换成运动学刚体钉在原地，
 *   碰撞体多一个 FROZEN 组（别人的身体碰得到，能站上去），几秒后化开；拉面：抓着不动的地形的那只手旁边
 *   放一根会碰地形的绳子（和关卡的绳子一样的做法），几秒后断；荷叶：往下掉的速度封顶，摇杆推着横着飘。
 *
 * 单位：像素、秒；y 向下。主机是唯一跑物理的地方（铁律 1）。
 */
import RAPIER from '@dimforge/rapier2d-compat';
import { bouncerFrame, dartClock, MECHANICS } from './mechanics';
import { bellCrossings, MECHANICS_B, shakeState, sweptPropRect } from './mechanics-b';
import { clawHead, clawReach, clawSpeed, clawWinch, craftMass, craftMaxSpeed, flipGravity, flipReady, handleDir, handleLocal, inRect, MECHANICS_C, pepperCharge, pepperPower, rotate, sneezeDecay, sneezeDir, type FlipState } from './mechanics-c';
import type { BouncerDef } from './level';
import {
  CFG,
  DEFAULT_FRICTION,
  GRAB_R,
  MATERIAL_FRICTION,
  PLAYER_COLORS,
  TETHER_LEN,
} from './config';
import type { AchvId } from '../achievements';
import { FX, type CheerId, type FxId, type SimFx } from '../crowd';
import type { EmoteId } from '../emotes';
import type { ItemId } from '../items';
import { forPlayers, gateAt, leverRect, opensOf, type BoulderDef, type CraftDef, type FadingDef, type GateDef, type HazardDef, type Level, type LeverDef, type LiftDef, type MoverDef, type PendulumDef, type PlateDef, type Pt, type Rect, type SpinnerDef, type SpringDef, type VentDef, type WindDef } from './level';
import { circleHitsBar, circleHitsRect, liftChairs, liftParts, moverAt, pendulumAt, scrollFrame, spinnerAngle, spinnerArm, ventColumn, ventState, windDir, windState } from './motion';

type RB = RAPIER.RigidBody;
type Col = RAPIER.Collider;
type Joint = RAPIER.ImpulseJoint;

/** 碰撞分组：16 位 membership << 16 | 16 位 filter。 */
/** FROZEN：速冻的人的身体（A9）。别人的身体碰得到它，谁也不冻的时候这一组里没有东西，和以前一样。 */
export const GROUP = { TERRAIN: 0x0001, PLAYER: 0x0002, ROPE: 0x0004, PROP: 0x0008, FROZEN: 0x0010, ALL: 0xffff } as const;
const groups = (member: number, filter: number): number => ((member << 16) | filter) >>> 0;
/**
 * 身体：平时是 PLAYER，碰地形、物件和冻住的人（站得上去）。冻住时（A9）多一个 FROZEN，也碰 PLAYER：
 * 和别人的身体两边都对得上就碰；胳膊的过滤只有地形和物件，自己的、别人的胳膊都不碰它。
 */
const BODY_GROUPS = groups(GROUP.PLAYER, GROUP.TERRAIN | GROUP.PROP | GROUP.FROZEN);
const FROZEN_BODY_GROUPS = groups(GROUP.PLAYER | GROUP.FROZEN, GROUP.TERRAIN | GROUP.PROP | GROUP.FROZEN | GROUP.PLAYER);
/** 胳膊（三节和手）：碰地形和物件。 */
const ARM_GROUPS = groups(GROUP.PLAYER, GROUP.TERRAIN | GROUP.PROP);

/** 手柄 → 主机的每帧输入（契约「输入契约」）。 */
export interface PadInput {
  seq?: number;
  t?: number;
  /** 摇杆 x，-1..1 */
  ax: number;
  /** 摇杆 y，-1..1，上为负 */
  ay: number;
  /** 左手抓 */
  gl: boolean;
  /** 右手抓 */
  gr: boolean;
  /** 偶发动作：召唤、表情、用道具（A9）、自己回检查点（back，暂停那张纸里的键）。 */
  act?: 'summon' | 'emote' | 'item' | 'back';
}

export type GripKind = 'terrain' | 'rope' | 'player' | 'prop';

export interface Grip {
  kind: GripKind;
  /** 抓点的当前世界坐标（每步更新）。 */
  x: number;
  y: number;
  /** 抓的是哪块地形 / 哪个玩家 / 哪根绳 / 哪个物件。 */
  rect?: Rect;
  player?: number;
  /** v2 手拉手：锚在队友哪只手（0 左、1 右）；kind 仍为 player，快照和画面沿用玩家抓握。 */
  hand?: number;
  rope?: number;
  prop?: number;
  /** 抓的是谁放的拉面（A9）：放面条的人的下标。 */
  noodle?: number;
  /** 抓了多久（秒）。 */
  t: number;
  /** 抓的是冰溜子（雪山，A10，`Rect.slip`）：最多抓几秒就滑。 */
  max?: number;
  /** C31: a craft thruster handle (craft index, handle index); kind stays terrain. */
  craft?: number;
  handle?: number;
}

interface GripInternal extends Grip {
  joint: Joint;
  tether: Joint;
  target: RB;
  /** 抓点在目标刚体局部坐标里的位置。 */
  local: Pt;
}

type ColInfo =
  | { kind: 'terrain'; rect: Rect }
  | { kind: 'rope'; rope: number; link: number }
  /** 道具拉面的一节（A9）：id 是这根面条的编号。 */
  | { kind: 'noodle'; noodle: number; link: number }
  | { kind: 'player'; player: number; part: 'body' | 'arm' | 'hand'; arm: number }
  | { kind: 'prop'; prop: number }
  | { kind: 'spring'; spring: number; rect: Rect }
  /** 会动的平台、会转的杆子、门：抓着算抓地形；deadly 的、写了 grab: false 的门不能抓。 */
  | { kind: 'moving'; deadly: boolean; noGrab?: boolean; craft?: number; handle?: number };

export interface Arm {
  side: -1 | 1;
  /** 三节，从肩到手。 */
  segs: RB[];
  cols: Col[];
  shoulder: RAPIER.RevoluteImpulseJoint;
  elbows: Joint[];
  /** 当前抓着什么；没抓着是 null。 */
  grip: Grip | null;
  /** 手心的世界坐标（每步更新）。 */
  hand: Pt;
  /** 画面用的折线：肩、两个肘、手心。 */
  pts: Pt[];
  /** 坐不住：刚滑脱，还有几秒抓不了。 */
  slipCd: number;
  /** 没抓东西的手，手心嵌在台子、动台这些硬东西里头多少秒了（unstickHands）。 */
  stuckT: number;
  /** 卡住被摆回来过几次（freeNear）：变了画面就让它缩过去，不一闪。 */
  put?: number;
  /** 长辈小孩模式（11-26）：这只手抓着的是掉的时候自己抓住的（没按键）。按一下键、站稳了就松开。 */
  auto: boolean;
}

export type Face = 'idle' | 'grab' | 'fly' | 'scream' | 'win';

export interface Player {
  id: number;
  color: string;
  rb: RB;
  bodyCol: Col;
  /** 身体中心和速度（每步更新）。 */
  body: { x: number; y: number; vx: number; vy: number };
  arms: [Arm, Arm];
  aim: Pt;
  grab: [boolean, boolean];
  dead: boolean;
  deadT: number;
  deaths: number;
  face: Face;
  /** 身体是否压在一个朝上的面上。 */
  ground: boolean;
  /** 刚被谁松开（背叛判定用）：没抓到东西也没落地就摔死，算那个人一笔。 */
  heldBy: { by: number; t: number } | null;
  /** 抓过几次。 */
  grabs: number;
  /** 松手害队友摔死几次。 */
  betrayals: number;
  /** 弹簧的冷却（秒），免得一次落地弹好几下。 */
  springCd: number;
  /** 手柄的偶发动作，等下一步处理。 */
  pendingAct: 'summon' | 'emote' | 'back' | null;
  actAt: number;
  /** 比谁先：到终点了（停在终点里，不再动、不会死）。 */
  done: boolean;
  /** 坐不住：出局了（不再复活）。 */
  out: boolean;
  /** 到终点或者出局是第几秒，没有是 null。 */
  endT: number | null;
  /** 带的道具（A9），没带是 null。 */
  item: ItemId | null;
  /** 道具还要几秒才能再用（从用的那一下算）。 */
  itemCd: number;
  /** 正在起作用的道具（速冻、荷叶）和还剩几秒；拉面挂在墙上，不算在人身上。 */
  itemOn: ItemId | null;
  itemLeft: number;
  /** 手柄按了道具键，下一步用。 */
  pendingItem: boolean;
  /** 上一次没用成（拉面没抓着墙）是第几秒：没用成的事件 1 秒只报一次。 */
  itemFailAt: number;
  /** 在太空站的失重区里（A10）：没有重力，没抓东西时摇杆喷气。 */
  floating: boolean;
  /** 力气（A11 手酸）：1 是满的，挂着往下掉，站着回来，到 0 两只手都松开。没开手酸时一直是 1。 */
  stamina: number;
  /** 长辈小孩模式（11-26）：开着没有；站稳了几秒（自己抓住的手站稳了就松开）。 */
  assist: boolean;
  steadyT: number;
  /** 他走开了（12-24，主机说的：手机断了、切出去了好几秒）：身体还在原地等他回来，过关、比谁先不等他。回放、验收里一直是 false。 */
  away: boolean;
}

/** 顺手（3.0）：一只空手这会儿按下去会抓到的地方，和手要往哪伸（和摇杆一样，长度不超过 1）。 */
export interface Lead {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

/** 饼干平台的当前样子（画面用）。 */
export interface Fading {
  x: number;
  y: number;
  w: number;
  h: number;
  material?: string;
  /** 现在在不在。 */
  on: boolean;
  /** 距离下一次切换还有几秒。 */
  left: number;
  onS: number;
  offS: number;
}

/** 弹簧蜡烛的当前样子（画面用）。 */
export interface Spring {
  x: number;
  y: number;
  w: number;
  h: number;
  power: number;
  /** 上一次被弹到现在几秒（没弹过是 Infinity）。 */
  hit: number;
}

export interface Betrayal {
  by: number;
  victim: number;
  t: number;
}

export interface Rope {
  anchor: Pt;
  links: RB[];
  /** 锚点、每节末端……最后一个是绳尾把手。 */
  pts: Pt[];
  handle: Pt;
  segLen: number;
}

/** 道具拉面（A9）：谁放的、还剩几秒；pts 和关卡的绳子一样（锚点、每节末端）。 */
export interface Noodle {
  id: number;
  owner: number;
  left: number;
  anchor: Pt;
  pts: Pt[];
  handle: Pt;
  segLen: number;
  links: RB[];
  anchorRb: RB;
}

export interface Prop {
  kind: 'seesaw' | 'crate' | 'ingot' | 'tray' | 'key' | 'lantern' | 'boulder' | 'flour' | 'craft';
  rb: RB;
  w: number;
  h: number;
  x: number;
  y: number;
  angle: number;
  /** 在失重区里飘着（太空站，A10）。 */
  floating?: boolean;
}

/** 怎么死的：掉下去，或者碰到尖的、烫的、带电的。 */
export type DeathCause = 'fall' | 'spike' | 'hot' | 'zap' | 'tide' | 'scroll';

/**
 * 玩法（A7，开局前在大厅里选）：
 * - climb 闯关：大家都到终点才算过，摔了回最近的检查点。
 * - team 大团队：规则和闯关一样，关卡是给 4 到 6 个人的大关。
 * - race 比谁先：各跑各的（或者分两队），先到终点的赢；每个人（每队）有自己的检查点，到了终点就停在那。
 * - last 坐不住：摔了不复活，平台一块块塌，一个地方抓久了手会滑，最后还挂着的赢。
 * - gold 抢金元宝（A9d）：场地中间一个金元宝，抓在手里（只有你一个人抓着）攒够 CFG.goldHold 秒赢一局；摔了回自己那边。
 * - rain 红包雨（11-26，彩蛋小游戏）：大厅里选不到。闯关、大团队一关的红包全拿到了，结算页出「彩蛋：红包雨」；
 *   抢元宝的场地上天上掉红包，40 秒，身体或手碰到就算接到，接得多的赢；摔了回自己那边。
 */
export type GameMode = 'climb' | 'team' | 'race' | 'last' | 'gold' | 'rain';
export interface Rules {
  mode: GameMode;
  /** 比谁先分两队时：每个人在第几队（0 或 1）。不写就是各跑各的。 */
  teams?: number[];
  /** 卡太久来帮手（A9c，外卖无人机）：主机开局时给闯关、大团队打开；回放、验收、测试默认没有（回放不变）。 */
  helper?: boolean;
  /**
   * 护送大元宝（11-26）：闯关、大团队里起点放一个大元宝，扛到终点算数（附加的，不送也能过关）。
   * 大厅里打开才有；回放、验收、测试没有（回放不变）。
   */
  escort?: boolean;
  /**
   * 手酸（A11）：中等、困难的关里挂着会累（见 CFG.stamina*）。主机按选的难度给；验收按关的难度给。
   * 不写就是抓多久都行（简单、别的玩法）。
   */
  stamina?: 'medium' | 'hard';
  /** 抢元宝要抱满几秒（派对夜一局定胜负，抱得久一点）；不写是 CFG.goldHold。 */
  hold?: number;
}

/** 外卖无人机（A9c）在干什么：飞来、等人抓、带人走、放人、飞走。 */
export type DronePhase = 'arrive' | 'wait' | 'carry' | 'drop' | 'leave';
export const CLIMB: Rules = { mode: 'climb' };

export type SimEvent =
  /** C31: sneeze wind-up (hold) and the sneeze itself (fire; strong when chained; dx, dy is the push direction). */
  | { type: 'sneeze'; player: number; phase: 'hold' | 'fire'; strong: boolean; x: number; y: number; dx: number; dy: number }
  /** C31: a craft thruster handle starts or stops firing. */
  | { type: 'thrust'; craft: number; handle: number; on: boolean; x: number; y: number }
  /** C31: a flip zone starts its warning (warn) or starts turning (turn); up is the gravity sign after the turn. */
  | { type: 'flip'; index: number; phase: 'warn' | 'turn'; up: boolean; x: number; y: number }
  /** C31: the claw closes (with who it caught, -1 none) or opens; take is a new operator. */
  | { type: 'claw'; phase: 'close' | 'open' | 'take'; player: number; x: number; y: number }
  | { type: 'bell'; index: number; x: number; y: number }
  | { type: 'flour'; index: number; phase: 'burst' | 'back'; x: number; y: number }
  | { type: 'grill'; index: number; x: number; y: number }
  | { type: 'grab'; player: number; kind: GripKind; x: number; y: number }
  | { type: 'release'; player: number; kind: GripKind; x: number; y: number }
  /** 落地（身体从空中压到地上），speed 是落地前的竖直速度。 */
  | { type: 'land'; player: number; speed: number }
  /** 死在哪；碰到机关死的带 cause（掉下去的不带，和以前一样）。 */
  | { type: 'death'; player: number; x: number; y: number; cause?: Exclude<DeathCause, 'fall'> }
  | { type: 'respawn'; player: number; summoned: boolean }
  /** 手酸（A11）：力气用完了，两只手都滑脱（每只手另有一个 slip）。 */
  | { type: 'tired'; player: number }
  /** 涨潮（A12）：开始涨（rise），有人回检查点水退下去（back）；y 是那时的水面。 */
  | { type: 'tide'; phase: 'rise' | 'back'; y: number }
  /** 摆锤撞飞了人（A12），x、y 是撞的地方。 */
  | { type: 'bonk'; player: number; x: number; y: number }
  /** 阵风（A12）：第几块，起风丝（warn）、开始刮（on），x、y 是那块的中心。 */
  | { type: 'wind'; index: number; phase: 'warn' | 'on'; x: number; y: number }
  /** 会塌的台子（A12）：有人碰了，开始倒数（creak）；塌了的又长回来（regrow）。 */
  | { type: 'creak'; x: number; y: number; w: number; h: number }
  | { type: 'regrow'; x: number; y: number; w: number; h: number }
  /** 检查点亮了；比谁先时带是谁过的（每个人、每队各有各的检查点）。 */
  | { type: 'checkpoint'; index: number; player?: number }
  | { type: 'bounce'; player: number; spring: number }
  /** 饼干平台没了 / 回来了。 */
  | { type: 'fade'; index: number; on: boolean }
  /** by 松开 victim 之后 victim 摔死了。 */
  | { type: 'betrayal'; by: number; victim: number }
  | { type: 'summon'; player: number; who: number[] }
  /** 比谁先：有人到终点了，第几个到的。 */
  | { type: 'finish'; player: number; place: number }
  /** 坐不住：这个人出局了（不复活）。 */
  | { type: 'out'; player: number }
  /** 定时的东西塌了（until），塌的那一块在哪。 */
  | { type: 'crumble'; x: number; y: number; w: number; h: number }
  /** 坐不住：一个地方抓太久，手滑了。 */
  | { type: 'slip'; player: number; arm: number }
  /** 谁走开了、回来了；坐不住打到一半才进来、这一局先看着的（12-24）。都不是物理的事，主机直接交给画面和手机局的快照。 */
  | { type: 'away'; player: number; on: boolean }
  | { type: 'sit'; player: number }
  /** 自己按了「卡住了？回检查点」：在哪儿卡的（主机记一份，npm run reports 看得到）。 */
  | { type: 'stuck'; player: number; x: number; y: number }
  /** 这一局结束：闯关是大家都到了；比谁先、坐不住带赢的人（平局可能几个，坐不住一个人玩摔了是空的）。 */
  /** late：不是打完的，是派对夜一局的时间到了（callTime）。 */
  | { type: 'win'; who?: number[]; late?: true }
  /** 拿到一个红包（A9b）：第几个、谁拿的、在哪。 */
  | { type: 'envelope'; index: number; player: number; x: number; y: number }
  /** 抢金元宝（A9d）：有人抓住了元宝（t 是他这一局攒了几秒，整秒报一次）；元宝掉下去回到中间（player 是 -1）。 */
  | { type: 'gold'; player: number; t: number; x: number; y: number }
  /** 外卖无人机（A9c）：飞来了（arrive）、有人抓着开始带（carry）、飞走了（leave）；x、y 是提手在哪。 */
  | { type: 'drone'; phase: 'arrive' | 'carry' | 'leave'; x: number; y: number }
  /** 踩板门（11-13）：踏板按下去 / 弹起来了；门开始开 / 开始关（x、y 是踏板、门的中间）。 */
  | { type: 'plate'; index: number; on: boolean; x: number; y: number }
  | { type: 'gate'; index: number; open: boolean; x: number; y: number }
  /** 蒸笼喷汽（后厨，A10）：第几摞快喷了（warn，盖子跳）、喷了（on）；x、y 是蒸笼顶的中间。 */
  | { type: 'vent'; index: number; phase: 'warn' | 'on'; x: number; y: number }
  /** 端托盘（后厨，A10）：点心翻了（spill）、托盘回到存档的地方（back）、端进终点了（home）；x、y 是托盘在哪。 */
  | { type: 'tray'; phase: 'spill' | 'back' | 'home'; x: number; y: number }
  /** 护送大元宝（11-26）：扛着的时候掉了，回到它到过的检查点（back）；送进终点（home）。 */
  | { type: 'escort'; phase: 'back' | 'home'; x: number; y: number }
  /** 红包雨（11-26）：谁接到一个（x、y 是在哪接到的）。 */
  | { type: 'raincatch'; player: number; x: number; y: number }
  /**
   * 老宅找钥匙（A10）：第几把钥匙头一回被人抓住（found）、开了门（unlock，x、y 是门的中间）、掉了回到存档的地方（back）；
   * 有人碰着它那扇锁着的门、钥匙还没开（locked，隔 CFG.lockedHint 秒报一次，x、y 是门的中间）。
   */
  | { type: 'key'; index: number; phase: 'found' | 'unlock' | 'back' | 'locked'; x: number; y: number }
  /** 老宅（A10）：第几盏灭着的灯被点着了。 */
  | { type: 'lamp'; index: number; x: number; y: number }
  /** 太空站（A10）：第几根拉杆被拉下去 / 松开了（x、y 是把手的中间）；有人飘进 / 飘出失重区。 */
  | { type: 'lever'; index: number; on: boolean; x: number; y: number }
  | { type: 'float'; player: number; on: boolean; x: number; y: number }
  /** 用道具（A9）：ok 是用成了没有（拉面要先抓着墙或台子）；x、y 是在哪用的。 */
  | { type: 'item'; player: number; item: ItemId; ok: boolean; x: number; y: number }
  /** 道具的劲过了：速冻化开、荷叶收起、拉面断了（x、y 是在哪）。 */
  | { type: 'itemEnd'; player: number; item: ItemId; x: number; y: number }
  /** 表情（11-25）：不是物理的事，主机收到手柄的表情直接交给画面、声音和手机局的快照；x、y 是说话时人在哪（声音左右用）。 */
  | { type: 'emote'; player: number; emote: EmoteId; x: number; y: number }
  /** 放屁键（11-25）：也不是物理的事，和表情一样由主机直接交出去；kind 是哪种声音（主机挑，大家听到同一种），x、y 是人在哪。 */
  | { type: 'fart'; player: number; kind: number; x: number; y: number }
  /** 成就（11-25）：也不是物理的事，主机算出谁新拿到了哪个，交给画面、声音和手机局的快照。 */
  | { type: 'achv'; player: number; id: AchvId; x: number; y: number }
  /**
   * 观众（11-26）：也不是物理的事，主机直接交给画面、声音和手机局的快照：谁（观众的名字）起了什么哄；
   * 开了一轮投票（左边帮一把、右边捣个乱）；这一局第一个掉的是谁、几个观众押了、押中的观众叫什么。
   */
  /** 推大石头（11-26）：第几块石头掉出关卡，回到原地了（x、y 是回到哪）。 */
  | { type: 'boulder'; index: number; phase: 'back'; x: number; y: number }
  | { type: 'cheer'; who: string; cheer: CheerId }
  | { type: 'crowdvote'; a: FxId; b: FxId }
  | { type: 'crowdbet'; fell: number; bets: number; hits: string[] }
  /** 观众投出来的那一样开始（主机报）、过了（物理报，慢动作是主机报）；刮风往哪边（1 右、-1 左）。 */
  | { type: 'crowdfx'; fx: FxId; on: boolean; dir: number };

export interface TeleportOpts {
  /** 每只手摆到哪（世界坐标）；null 用默认收拢姿势。 */
  hands?: [Pt | null, Pt | null];
}

let rapierReady: Promise<void> | null = null;
/** 初始化 Rapier（解码内嵌 wasm），只做一次。 */
export function initPhysics(): Promise<void> {
  if (!rapierReady) rapierReady = RAPIER.init();
  return rapierReady;
}

const wrapAngle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const dist = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);

function toLocal(rb: RB, p: Pt): Pt {
  const t = rb.translation();
  const r = rb.rotation();
  const c = Math.cos(r);
  const s = Math.sin(r);
  const dx = p.x - t.x;
  const dy = p.y - t.y;
  return { x: c * dx + s * dy, y: -s * dx + c * dy };
}

function toWorld(rb: RB, p: Pt): Pt {
  const t = rb.translation();
  const r = rb.rotation();
  const c = Math.cos(r);
  const s = Math.sin(r);
  return { x: t.x + c * p.x - s * p.y, y: t.y + s * p.x + c * p.y };
}

function frictionOf(material: string | undefined): number {
  return (material ? MATERIAL_FRICTION[material] : undefined) ?? DEFAULT_FRICTION;
}

/**
 * 一个关卡里的全部物理：地形、绳子、物件、玩家。
 * 用 `createSim()` 建；`setInput()` 喂输入，`step(dt)` 推进，读 `players` / `ropes` / `props` 画画面。
 */
export class Sim {
  readonly level: Level;
  readonly world: RAPIER.World;
  readonly players: Player[] = [];
  readonly ropes: Rope[] = [];
  readonly props: Prop[] = [];
  readonly fadings: Fading[] = [];
  readonly springs: Spring[] = [];
  /** 背叛榜：谁松开谁、什么时候。 */
  readonly betrayals: Betrayal[] = [];
  /** 本帧发生的事（抓、松、死、复活、检查点、过关……），每次 step 清空。 */
  readonly events: SimEvent[] = [];
  time = 0;
  /** 涨潮（A12）的水面 y；这关没有涨潮是 null。 */
  tideY: number | null = null;
  private tideRising = false;
  private tidePause = 0;
  won = false;
  winT = 0;
  /** 是时间到了停下的（派对夜，callTime），不是打完的。 */
  late = false;
  /** 全队激活到第几个检查点（-1 = 还在起点）。 */
  checkpoint = -1;
  /** 关卡是按几个人摆的（开局的人数；中途进来的人不重摆）。 */
  readonly layoutFor: number;
  /** 玩法（A7）。 */
  readonly rules: Rules;
  /** 比谁先：到终点的先后（玩家下标）。 */
  readonly finishOrder: number[] = [];
  /** 坐不住：出局的先后。 */
  readonly outOrder: number[] = [];
  /** 结束时赢的人：闯关是全队，比谁先是第一个到的（分队时先到齐的那一队），坐不住是最后挂着的。 */
  winners: number[] = [];
  /** 道具放下来的拉面（A9）。 */
  readonly noodles: Noodle[] = [];
  /** 红包（A9b）：关里藏的几个，拿到没有（闯关和大团队才有）。 */
  readonly envelopes: { x: number; y: number; got: boolean }[] = [];
  /** 抢金元宝（A9d）：元宝是第几个物件、每个人这一局抓着它攒了几秒、元宝掉下去了多久、现在谁一个人抓着（没有是 -1）。 */
  gold: { prop: number; holdT: number[]; need: number; lostT: number; holder: number } | null = null;
  /** 外卖无人机（A9c）：x、y 是外卖袋提手的中间；没来是 null。 */
  drone: { phase: DronePhase; x: number; y: number; t: number; hover: Pt; path: Pt[]; rb: RB; col: Col } | null = null;
  /** 这一段卡了几秒、摔了几次（过一个检查点清零），无人机走了也清零。 */
  private stuckT = 0;
  private segDeaths = 0;
  private stuckCp = -1;
  /** 蒸笼喷汽（后厨，A10）：每摞现在喷着没有、快喷了没有（钟在 motion.ts 的 ventState，画面也用它）。 */
  readonly vents: { def: VentDef; on: boolean; warn: boolean }[] = [];
  /**
   * 端托盘（后厨，A10）：托盘是第几个物件、存档到第几个检查点（-1 是开局那里）、点心翻了没有（翻了几秒）、
   * 歪了几秒、刚回来还有几秒不算翻、在不在终点里。闯关、大团队里关卡有 `tray` 才有。
   */
  tray: { prop: number; cp: number; spilled: boolean; spillT: number; tiltT: number; grace: number; home: boolean } | null = null;
  /** 踩板门（11-13）：踏板按着没有；门开到几成（0 关、1 开）、现在在哪。 */
  readonly plates: { def: PlateDef; x: number; y: number; w: number; h: number; on: boolean }[] = [];
  /** 门：开到几成；钥匙开的门（老宅，A10）`unlocked` 了就一直开着，`hintAt` 是上一次报「门锁着」的时候。 */
  readonly gates: { def: GateDef; rb: RB; x: number; y: number; w: number; h: number; open: number; holdT: number; opening: boolean; unlocked: boolean; hintAt: number }[] = [];
  /**
   * 老宅找钥匙（A10）：每把钥匙是第几个物件、开第几扇门、找到没有（有人抓过）、用掉没有（插在锁里了）、
   * 存档到第几个检查点（-1 是开局的地方）、掉出去几秒了、开局在哪。灯笼一样，只是不开门。
   */
  readonly keys: { prop: number; gate: number; found: boolean; used: boolean; cp: number; lostT: number; home: Pt }[] = [];
  readonly lanterns: { prop: number; cp: number; lostT: number; home: Pt }[] = [];
  /** C30 host-owned state; hidden indices refer to the filtered level.rects. */
  readonly hiddenRevealed: boolean[] = [];
  readonly flour: { prop: number; burst: boolean; home: Pt; thrown: boolean; wasHeld: boolean; backAt: number; lostT: number }[] = [];
  /** C31 host-owned state; each list is empty unless the level uses the field. */
  readonly sneezes: { meter: number; hold: number; cd: number; power: number }[] = [];
  readonly crafts: { def: CraftDef; prop: number; rb: RB; mass: number; thrust: boolean[] }[] = [];
  readonly flipState: FlipState[] = [];
  private readonly flipRects: Rect[] = [];
  /** Per zone: the current turn was already announced. */
  private readonly flipTurned: boolean[] = [];
  /** Gravity sign at each player (1 down, -1 up); empty outside flip levels. */
  private readonly gravSign: number[] = [];
  claw: { x: number; len: number; closed: boolean; held: number; operator: number; aim: Pt; grab: boolean } | null = null;
  private clawForced = -1;
  private propBefore: Pt[] = [];
  readonly propReturns: number[] = [];
  /**
   * 红包雨（11-26）：天上正在掉的红包（编号、位置、往下掉多快、左右晃的相位）、每个人接到几个、还剩几秒、下一个什么时候掉。
   * 随机数自己带种子（同一局一样，测试好测）。
   */
  rain: { drops: { id: number; x: number; y: number; vy: number; ph: number }[]; caught: number[]; left: number; nextT: number; seq: number; seed: number } | null = null;
  /** 护送大元宝（11-26）：哪个物件、到过哪个检查点、掉了多久、起点、有人碰过没有、送到了没有。 */
  escort: { prop: number; cp: number; lostT: number; home: Pt; touched: boolean; done: boolean } | null = null;
  /** Level cargo uses the carry/checkpoint rules even in headless replays. */
  cargo: { prop: number; cp: number; lostT: number; home: Pt; done: boolean } | null = null;
  readonly darts: { emitter: number; x: number; y: number; vx: number; vy: number }[] = [];
  private readonly dartShots: number[] = [];
  private readonly bouncers: { def: BouncerDef; hitAt: number[] }[] = [];
  private readonly pairTethers: { a: Player; b: Player; joint: Joint }[] = [];
  /** 推大石头（11-26）：每块是第几个物件、原地在哪、掉出关卡几秒了。 */
  readonly boulders: { prop: number; home: Pt; lostT: number }[] = [];
  /** 观众投票（11-26）：正在起作用的那一样（变轻、变重、刮风）、还剩几秒、风往哪边（1 右、-1 左）。 */
  crowd: { fx: Exclude<SimFx, 'strong'>; t: number; dir: number } | null = null;
  /** 墙上的灯（老宅，A10）：在哪、照多远、亮着没有。 */
  readonly lamps: { x: number; y: number; r: number; on: boolean }[] = [];
  /** 太空站的拉杆（A10）：把手在哪（抓的是这块地形）、有没有人抓着。 */
  readonly levers: { def: LeverDef; rect: Rect; x: number; y: number; w: number; h: number; on: boolean }[] = [];
  /**
   * 真人在玩（3.0，12-22）：主机、编辑器试玩打开；录好的回放、验收和测试不开，照旧一字不差。开了多两样：
   * - 顺手：空手自己在摇杆指的方向附近找最近的、够得着的能抓的地方，按住抓键手就往那儿伸。量过：第一关里摇杆一直往右推、
   *   两只手轮流按，20 秒只抓到 1 下（手伸在半空，离桌面还有 32 px），新手都是这么按的。只带手往哪伸，够得着多远、
   *   抓得住什么、身体往哪拽都没变。
   * - 拎着轻东西不能自己推自己：力只加在身上，手里的灯笼、钥匙、托盘扛不住反作用力，往前推会一直加速
   *   （点灯穿耳房拎着灯笼跑到一秒 2000 px，2 秒到终点，高手是 110 秒）。手里只有这些轻东西时最快 CFG.carryMax。
   */
  live = false;
  /** 每个人两只手按下去会抓到哪（画面在那儿点一个小圈），够不着、抓着东西的时候是 null。没开 live 是空的。 */
  readonly leads: [Lead | null, Lead | null][] = [];
  private leadStep = 0;
  private noodleSeq = 0;

  private readonly info = new Map<number, ColInfo>();
  private readonly movers: { def: MoverDef; rb: RB }[] = [];
  /** 雪山缆车（A10）：每根缆绳上的椅子（运动学刚体，座板和横杆两块碰撞体），在不在缆绳上（收在站里的关掉碰撞体）。 */
  private readonly lifts: { def: LiftDef; chairs: { rb: RB; cols: Col[]; on: boolean }[] }[] = [];
  private readonly spinners: { def: SpinnerDef; rb: RB }[] = [];
  private readonly terrain: RB;
  private readonly grabShape: RAPIER.Ball;
  /** 长辈小孩模式（11-26）抓的范围大一点。 */
  private readonly grabShapeEasy: RAPIER.Ball;
  /** 查胳膊摆的地方空不空用的：比手和每节小 2 px，贴着表面不算碰着。 */
  private readonly handTest: RAPIER.Ball;
  private readonly segTest: RAPIER.Capsule;
  private readonly bodyTest: RAPIER.Ball;
  private readonly grips = new Map<Joint, { player: number; arm: number; g: GripInternal }>();
  private readonly fadingCols: { def: FadingDef; col: Col }[] = [];
  /** 定时塌的东西（until）：到点关掉碰撞体、松开抓着它的手。 */
  private readonly crumbles: {
    until: number;
    gone: boolean;
    cols: Col[];
    rect?: Rect;
    rb?: RB;
    box: () => Rect;
    /** 会塌的台子（A12，Rect.crumble）：有人碰了多少秒塌、塌了多少秒长回来、什么时候塌的。 */
    touch?: number;
    regrow?: number;
    goneAt?: number;
  }[] = [];
  /** 摆锤（A12）：锤是运动学的圆；kickAt 是每个人上一次被撞是第几秒。 */
  private readonly pendulums: { def: PendulumDef; rb: RB; kickAt: number[] }[] = [];
  /** 阵风（A12）：这一步刮着没有、在不在起风丝（报事件用）。 */
  private readonly winds: { def: WindDef; on: boolean; warn: boolean }[] = [];
  /** 会塌的台子（A12）现在的样子，按关卡里写了 crumble 的台子的顺序（画面、手机局用）：until 没人碰过是 Infinity。 */
  get crumbleState(): { until: number; gone: boolean }[] {
    return this.crumbles.filter((c) => c.touch !== undefined).map((c) => ({ until: c.until, gone: c.gone }));
  }
  /** 比谁先：每个人（分队时每队）自己的检查点。 */
  private readonly cpOf: number[] = [];
  /** 坐不住：出局的人已经挪到画面外面停好了。 */
  private readonly parked = new Set<number>();
  /** 每个人离开实在的地方多久了、拽着悬空队友的拉力是不是已经不算了（pullCounts）。 */
  private readonly offSolid: number[] = [];
  private readonly airCut: boolean[] = [];
  private acc = 0;
  /** 手不许卡住（loosen）：真人玩的局面打开。每只手停在哪儿（世界里、离身子）、停了多少秒。 */
  private loose = false;
  private looseStep = 0;
  /** 每个人被会动的台子压着多少秒了（hopOn）。 */
  private readonly squashed: number[] = [];
  private readonly caughtT = new WeakMap<Arm, { still: number; all: number; cut: number; at: Pt; rel: Pt }>();
  /** 胳膊绕住（hooked，C24）以后：按着这只手的键多少秒、摇杆推到头手停在 at 附近多少秒。 */
  private readonly hookT = new WeakMap<Arm, { grab: number; firm: number; at: Pt }>();

  constructor(level: Level, nPlayers: number, rules: Rules = CLIMB) {
    this.level = forPlayers(level, nPlayers);
    this.layoutFor = nPlayers;
    this.rules = rules;
    if (level.tide) this.tideY = level.tide.from ?? level.deathY;
    level = this.level;
    const world = new RAPIER.World({ x: 0, y: CFG.gravity });
    world.timestep = CFG.step;
    world.lengthUnit = CFG.lengthUnit;
    world.numSolverIterations = CFG.solverIterations;
    this.world = world;
    this.grabShape = new RAPIER.Ball(GRAB_R);
    this.grabShapeEasy = new RAPIER.Ball(GRAB_R + CFG.assistReach);
    this.handTest = new RAPIER.Ball(CFG.handR - 2);
    this.bodyTest = new RAPIER.Ball(CFG.bodyR - 1.5);
    this.segTest = new RAPIER.Capsule(Math.max(1, CFG.segLen / 2 - CFG.segR), Math.max(1, CFG.segR - 2));

    // 地形：一个固定刚体，每块矩形一个碰撞体
    this.terrain = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    for (const r of level.rects) this.addRect(r, frictionOf(r.material), 0);
    for (const r of level.fading ?? []) this.addFading(r);
    for (const r of level.springs ?? []) this.addSpring(r);
    for (const b of level.bouncers ?? []) this.addBouncer(b);
    this.dartShots.push(...(level.darts ?? []).map(() => -1));
    for (const def of level.ropes ?? []) this.addRope(def.anchor, def.segments, def.segLen);
    for (const def of level.seesaws ?? []) this.addSeesaw(def.pivot, def.w, def.h ?? 14, frictionOf(def.material));
    for (const def of level.crates ?? []) this.addCrate(def, frictionOf(def.material));
    for (const def of level.boulders ?? []) this.addBoulder(def);
    for (const def of level.movers ?? []) this.addMover(def);
    for (const def of level.pendulums ?? []) this.addPendulum(def);
    for (const def of level.winds ?? []) this.winds.push({ def, on: false, warn: false });
    for (const def of level.spinners ?? []) this.addSpinner(def);
    for (const def of level.plates ?? []) this.addPlate(def);
    for (const def of level.levers ?? []) this.addLever(def);
    for (const def of level.gates ?? []) this.addGate(def);
    for (const def of level.vents ?? []) this.addVent(def);
    for (const def of level.lifts ?? []) this.addLift(def);
    if (this.itemsOn) for (const e of level.envelopes ?? []) this.envelopes.push({ x: e.x, y: e.y, got: false });
    // 端托盘（后厨，A10）：闯关、大团队里摆上一托盘点心
    const traySpot = level.tray?.[0];
    if (traySpot && this.itemsOn) this.addTray(traySpot);
    // 老宅找钥匙（A10）：钥匙、灯笼、墙上的灯（每种玩法都有：门要钥匙才开）
    for (const def of level.keys ?? []) {
      const prop = this.addCarry('key', def, CFG.keyW, CFG.keyH, CFG.keyMass);
      this.keys.push({ prop, gate: this.gates.findIndex((g) => g.def.id === def.opens), found: false, used: false, cp: -1, lostT: 0, home: { x: def.x, y: def.y } });
    }
    for (const def of level.lanterns ?? []) {
      const prop = this.addCarry('lantern', def, CFG.lanternW, CFG.lanternH, CFG.lanternMass);
      this.lanterns.push({ prop, cp: -1, lostT: 0, home: { x: def.x, y: def.y } });
    }
    if (level.rects.some((r) => r.hidden)) this.hiddenRevealed.push(...level.rects.map((r) => !r.hidden));
    for (const def of level.flour ?? []) {
      const prop = this.addCarry('flour', def, MECHANICS_B.flourW, MECHANICS_B.flourH, MECHANICS_B.flourMass);
      this.flour.push({ prop, burst: false, home: { ...def }, thrown: false, wasHeld: false, backAt: 0, lostT: 0 });
    }
    for (const def of level.lamps ?? []) this.lamps.push({ x: def.x, y: def.y, r: def.r ?? CFG.lampR, on: !def.off });
    (level.crafts ?? []).forEach((def, i) => this.addCraft(def, i));
    for (const _ of level.flipZones ?? []) this.flipState.push({ from: 1, start: Infinity });
    for (const r of level.flips ?? []) {
      const rect: Rect = { ...r, kind: r.kind ?? 'flip', material: r.material ?? 'metal' };
      this.addRect(rect, frictionOf(rect.material), 0);
      this.flipRects.push(rect);
    }
    if (level.claw) {
      const c = level.claw;
      this.claw = { x: (c.rail.x1 + c.rail.x2) / 2, len: MECHANICS_C.clawMinLen, closed: false, held: -1, operator: -1, aim: { x: 0, y: 0 }, grab: false };
    }

    this.setPlayers(nPlayers);
    if (level.ingot && rules.mode !== 'gold' && rules.mode !== 'rain') {
      const home = { x: level.ingot.x, y: level.ingot.y };
      const prop = this.addCarry('ingot', home, MECHANICS.ingotW, MECHANICS.ingotH, MECHANICS.ingotMass);
      this.cargo = { prop, cp: -1, lostT: 0, home, done: false };
    }
    // 抢金元宝（A9d）：中间放一个元宝
    if (rules.mode === 'gold' && level.ingot) {
      const prop = this.props.length;
      this.addCrate({ x: level.ingot.x - 23, y: level.ingot.y - 13, w: 46, h: 26, mass: 0.6 }, 0.9);
      (this.props[prop] as Prop).kind = 'ingot';
      this.gold = { prop, holdT: this.players.map(() => 0), need: rules.hold ?? CFG.goldHold, lostT: 0, holder: -1 };
    }
    // 红包雨（11-26）
    if (rules.mode === 'rain') this.rain = { drops: [], caught: this.players.map(() => 0), left: CFG.rainTime, nextT: 0.6, seq: 0, seed: 20261126 };
    // 护送大元宝（11-26）：悬在第一第二个人头顶上，开局落下来
    if (rules.escort && (rules.mode === 'climb' || rules.mode === 'team') && !level.arena) {
      const home = { x: level.spawn.x + 22, y: level.spawn.y - 80 };
      const prop = this.addCarry('ingot', home, CFG.escortW, CFG.escortH, CFG.escortMass);
      this.escort = { prop, cp: -1, lostT: 0, home, touched: false, done: false };
    }
  }

  // ---------------------------------------------------------------- 关卡物件

  private tickBellsAndShakes(dt: number): void {
    (this.level.bells ?? []).forEach((b, index) => {
      const s = this.level.spinners?.[b.spinner];
      if (!s || (s.until !== undefined && this.time >= s.until)) return;
      const count = bellCrossings(s, b.angle, this.time - dt, this.time);
      for (let n = 0; n < count; n++) this.events.push({ type: 'bell', index, x: s.pivot.x, y: s.pivot.y });
    });
    for (const { def, rb } of this.movers) {
      if (!def.shake || (def.until !== undefined && this.time >= def.until)) continue;
      if (shakeState(def.shake, this.time).cycle === shakeState(def.shake, this.time - dt).cycle) continue;
      for (const [, e] of [...this.grips]) {
        if (e.g.target !== rb) continue;
        const p = this.players[e.player]!;
        this.release(p, e.arm);
        p.arms[e.arm]!.slipCd = MECHANICS.dartCooldown;
        this.events.push({ type: 'slip', player: p.id, arm: e.arm });
      }
    }
  }

  private tickHidden(): void {
    this.level.rects.forEach((r, i) => {
      if (!r.hidden || this.hiddenRevealed[i] || (r.until !== undefined && this.time >= r.until)) return;
      this.hiddenRevealed[i] = this.players.some((p) => !p.dead && !p.done &&
        (circleHitsRect(p.body, CFG.bodyR + 1, r) || p.arms.some((a) => circleHitsRect(a.hand, CFG.handR + 1, r) || a.grip?.rect === r)));
    });
  }

  /** Restore a carried prop without changing any legacy lost-item path. */
  private resetCarry(prop: Prop, at: Pt): void {
    this.dropProp(prop);
    const index = this.props.indexOf(prop);
    this.propReturns[index] = (this.propReturns[index] ?? 0) + 1;
    prop.rb.setEnabled(true);
    prop.rb.setTranslation(at, true);
    prop.rb.setLinvel({ x: 0, y: 0 }, true);
    prop.rb.setAngvel(0, true);
    prop.rb.setRotation(0, true);
    prop.x = at.x; prop.y = at.y; prop.angle = 0;
  }

  private tickGrills(): void {
    this.props.forEach((prop, pi) => {
      if (!['ingot', 'key', 'lantern', 'flour'].includes(prop.kind) || !prop.rb.isEnabled()) return;
      if (this.keys.some((k) => k.prop === pi && k.used)) return;
      const before = this.propBefore[pi] ?? prop;
      const index = this.level.grills!.findIndex((g) => sweptPropRect(before, prop, prop.w, prop.h, prop.angle, g));
      if (index < 0) return;
      const at = { x: prop.x, y: prop.y };
      let home: Pt | undefined;
      if (prop.kind === 'ingot') {
        const cp = this.level.checkpoints?.[this.checkpoint];
        home = cp ? { x: cp.x + 45, y: cp.y - 40 } : this.cargo?.prop === pi ? this.cargo.home : this.escort?.prop === pi ? this.escort.home : this.level.ingot;
        if (this.cargo?.prop === pi) { this.cargo.done = false; this.cargo.lostT = 0; }
        if (this.escort?.prop === pi) { this.escort.done = false; this.escort.lostT = 0; }
      } else if (prop.kind === 'key') {
        const k = this.keys.find((k) => k.prop === pi);
        if (k) { home = k.home; k.lostT = 0; }
      } else if (prop.kind === 'lantern') {
        const l = this.lanterns.find((l) => l.prop === pi);
        if (l) { home = l.home; l.lostT = 0; }
      } else {
        const f = this.flour.find((f) => f.prop === pi);
        if (f) { home = f.home; f.thrown = f.wasHeld = false; f.lostT = 0; }
      }
      if (home) {
        this.resetCarry(prop, home);
        const flour = this.flour.find((f) => f.prop === pi);
        if (flour) flour.thrown = flour.wasHeld = false;
        // The return teleport must not look like a flour throw through terrain.
        this.propBefore[pi] = { ...home };
        this.events.push({ type: 'grill', index, ...at });
      }
    });
  }

  private tickFlour(dt: number): void {
    this.flour.forEach((f, index) => {
      const prop = this.props[f.prop]!;
      if (f.burst) {
        if (this.time + 1e-9 >= f.backAt) {
          this.resetCarry(prop, f.home);
          f.burst = f.thrown = f.wasHeld = false;
          f.lostT = 0;
          this.events.push({ type: 'flour', index, phase: 'back', ...f.home });
        }
        return;
      }
      const held = this.heldProp(f.prop);
      if (held) f.thrown = false;
      else if (f.wasHeld) f.thrown = true;
      f.wasHeld = held;
      const lost = prop.y > this.deathLine() || this.behindScrollAt(prop);
      f.lostT = lost ? f.lostT + dt : 0;
      if (f.lostT >= CFG.keyBack) {
        this.resetCarry(prop, f.home);
        f.thrown = f.wasHeld = false; f.lostT = 0;
        this.events.push({ type: 'flour', index, phase: 'back', ...f.home });
        return;
      }
      if (!f.thrown || held) return;
      const from = this.propBefore[f.prop] ?? prop;
      const hit = this.world.castShape(from, prop.angle, { x: prop.x - from.x, y: prop.y - from.y },
        new RAPIER.Cuboid(prop.w / 2, prop.h / 2), 0, 1, true,
        undefined, undefined, undefined, undefined, (col) => {
          const info = this.info.get(col.handle);
          return col.isEnabled() && !!info && (info.kind === 'terrain' || info.kind === 'spring' || info.kind === 'moving');
        });
      let touching = !!hit;
      // At rest, Rapier can resolve the bag exactly onto the platform surface.
      if (!touching) this.world.contactPairsWith(prop.rb.collider(0), (col) => {
        const info = this.info.get(col.handle);
        if (col.isEnabled() && info && (info.kind === 'terrain' || info.kind === 'spring' || info.kind === 'moving')) touching = true;
      });
      if (!touching) return;
      f.burst = true; f.thrown = f.wasHeld = false; f.backAt = this.time + MECHANICS_B.flourBack;
      this.dropProp(prop);
      prop.rb.setEnabled(false);
      this.level.rects.forEach((r, i) => {
        if (r.hidden && circleHitsRect(prop, MECHANICS_B.flourRadius + 1e-7, r)) this.hiddenRevealed[i] = true;
      });
      this.events.push({ type: 'flour', index, phase: 'burst', x: prop.x, y: prop.y });
    });
  }

  private addBouncer(def: BouncerDef): void {
    const { angle } = bouncerFrame(def);
    const rb = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(def.x, def.y).setRotation(angle));
    const col = this.world.createCollider(RAPIER.ColliderDesc.cuboid(def.w / 2, MECHANICS.bouncerH / 2)
      .setFriction(0).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
      .setCollisionGroups(groups(GROUP.TERRAIN, GROUP.ALL)), rb);
    this.info.set(col.handle, { kind: 'moving', deadly: false, noGrab: true });
    this.bouncers.push({ def, hitAt: [] });
  }

  private tickBouncers(): void {
    for (const b of this.bouncers) {
      const { angle, normal, power } = bouncerFrame(b.def);
      for (const p of this.players) {
        if (p.dead || p.done || p.itemOn === 'freeze' || this.time - (b.hitAt[p.id] ?? -Infinity) < MECHANICS.bouncerCooldown) continue;
        if (!circleHitsBar(p.body, CFG.bodyR + 2, { ...b.def, angle, len: b.def.w, h: MECHANICS.bouncerH })) continue;
        const side = (p.body.x - b.def.x) * normal.x + (p.body.y - b.def.y) * normal.y;
        const velocity = p.rb.linvel();
        const speed = velocity.x * normal.x + velocity.y * normal.y;
        if (side < 0) continue;
        this.releaseAll(p);
        for (const arm of p.arms) arm.slipCd = MECHANICS.bouncerCooldown;
        this.shiftVelocity(p, normal.x * (power - speed), normal.y * (power - speed));
        b.hitAt[p.id] = this.time;
      }
    }
  }

  /** Change every body part equally: no artificial stretch at shoulders. */
  private shiftVelocity(p: Player, vx: number, vy: number): void {
    for (const rb of [p.rb, ...p.arms.flatMap((a) => a.segs)]) {
      const v = rb.linvel();
      rb.setLinvel({ x: v.x + vx, y: v.y + vy }, true);
    }
    const v = p.rb.linvel();
    p.body.vx = v.x;
    p.body.vy = v.y;
  }

  private tickDarts(dt: number): void {
    (this.level.darts ?? []).forEach((d, emitter) => {
      const shot = dartClock(d, this.time).shot;
      if (shot <= (this.dartShots[emitter] ?? -1)) return;
      this.dartShots[emitter] = shot;
      if (Math.hypot(d.vx, d.vy) > 0) this.darts.push({ emitter, x: d.x, y: d.y, vx: d.vx, vy: d.vy });
    });
    for (let i = this.darts.length - 1; i >= 0; i--) {
      const d = this.darts[i]!;
      // Swept sphere: fast darts cannot skip a thin wall or an arm between steps.
      const hit = this.world.castShape(d, 0, { x: d.vx, y: d.vy }, new RAPIER.Ball(MECHANICS.dartRadius), 0, dt, true,
        undefined, undefined, undefined, undefined, (col) => {
          const info = this.info.get(col.handle);
          if (!col.isEnabled() || !info) return false;
          if (info.kind === 'player') {
            const p = this.players[info.player];
            return !!p && !p.dead && !p.done && p.itemOn !== 'freeze';
          }
          return info.kind === 'terrain' || info.kind === 'moving' || info.kind === 'spring';
        });
      if (hit) {
        const info = this.info.get(hit.collider.handle);
        if (info?.kind === 'player') {
          const p = this.players[info.player]!;
          this.releaseAll(p);
          for (const arm of p.arms) arm.slipCd = MECHANICS.dartCooldown;
          const speed = Math.hypot(d.vx, d.vy);
          this.shiftVelocity(p, d.vx / speed * MECHANICS.dartKick, d.vy / speed * MECHANICS.dartKick);
        }
        this.darts.splice(i, 1);
        continue;
      }
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.x < -100 || d.x > this.level.w + 100 || d.y < -100 || d.y > Math.max(this.level.h, this.level.deathY) + 100) this.darts.splice(i, 1);
    }
  }

  /** Missing/dead seats never tow an active player from a parked respawn body. */
  private syncTethers(): void {
    for (let i = this.pairTethers.length - 1; i >= 0; i--) {
      const t = this.pairTethers[i]!;
      if (this.players[t.a.id] === t.a && this.players[t.b.id] === t.b && !t.a.dead && !t.b.dead && !t.a.done && !t.b.done) continue;
      if (this.world.getImpulseJoint(t.joint.handle)) this.world.removeImpulseJoint(t.joint, true);
      this.pairTethers.splice(i, 1);
    }
    for (const [ai, bi] of this.level.tethers ?? []) {
      const a = this.players[ai], b = this.players[bi];
      if (!a || !b || a === b || a.dead || b.dead || a.done || b.done) continue;
      if (this.pairTethers.some((t) => (t.a === a && t.b === b) || (t.a === b && t.b === a))) continue;
      const joint = this.world.createImpulseJoint(RAPIER.JointData.rope(MECHANICS.tetherLength, { x: 0, y: 0 }, { x: 0, y: 0 }), a.rb, b.rb, true);
      this.pairTethers.push({ a, b, joint });
    }
  }

  private addRect(r: Rect, friction: number, restitution: number): Col {
    const desc = RAPIER.ColliderDesc.cuboid(r.w / 2, r.h / 2)
      .setTranslation(r.x + r.w / 2, r.y + r.h / 2)
      .setFriction(friction)
      .setRestitution(restitution)
      .setCollisionGroups(groups(GROUP.TERRAIN, GROUP.ALL));
    const col = this.world.createCollider(desc, this.terrain);
    this.info.set(col.handle, { kind: 'terrain', rect: r });
    if (r.until !== undefined) this.crumbles.push({ until: r.until, gone: false, cols: [col], rect: r, box: () => r });
    else if (r.crumble !== undefined) this.crumbles.push({ until: Infinity, gone: false, cols: [col], rect: r, box: () => r, touch: r.crumble, regrow: r.regrow ?? CFG.crumbleRegrow });
    return col;
  }

  /** 饼干平台：普通地形，到点就关掉碰撞体。 */
  private addFading(def: FadingDef): void {
    const col = this.addRect(def, frictionOf(def.material), 0);
    this.fadingCols.push({ def, col });
    const onS = Math.max(0.2, def.on ?? CFG.fadeOn);
    const offS = Math.max(0.2, def.off ?? CFG.fadeOff);
    this.fadings.push({ x: def.x, y: def.y, w: def.w, h: def.h, material: def.material, on: true, left: onS, onS, offS });
    this.tickFading(this.fadings.length - 1);
  }

  /** 弹簧蜡烛：能站能抓，身体落在顶上就弹。 */
  private addSpring(def: SpringDef): void {
    const col = this.addRect(def, frictionOf(def.material), 0);
    const index = this.springs.length;
    this.info.set(col.handle, { kind: 'spring', spring: index, rect: def });
    this.springs.push({ x: def.x, y: def.y, w: def.w, h: def.h, power: def.power ?? 1, hit: Infinity });
  }

  /** 饼干平台的钟：算这一步它在不在，变了就开关碰撞体、松开抓着它的手。 */
  private tickFading(i: number): void {
    const f = this.fadings[i];
    const fc = this.fadingCols[i];
    if (!f || !fc) return;
    const cycle = f.onS + f.offS;
    const t = (((this.time + (fc.def.phase ?? 0)) % cycle) + cycle) % cycle;
    // 塌了（until）就不再回来；left 给个有限的大数（快照里 Infinity 会变成 null）
    const gone = fc.def.until !== undefined && this.time >= fc.def.until;
    const on = !gone && t < f.onS;
    f.left = gone ? 99 : on ? f.onS - t : cycle - t;
    if (on === f.on) return;
    f.on = on;
    fc.col.setEnabled(on);
    if (!on) {
      for (const [, entry] of [...this.grips]) {
        if (entry.g.kind === 'terrain' && entry.g.rect === fc.def) {
          const holder = this.players[entry.player];
          if (holder) this.release(holder, entry.arm);
        }
      }
    }
    this.events.push({ type: 'fade', index: i, on });
  }

  private addRope(anchor: Pt, n: number, segLen: number): void {
    const w = this.world;
    const index = this.ropes.length;
    const anchorRb = w.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(anchor.x, anchor.y));
    const links: RB[] = [];
    let prev = anchorRb;
    for (let k = 0; k < n; k++) {
      const rb = w.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(anchor.x, anchor.y + (k + 0.5) * segLen)
          .setLinearDamping(CFG.ropeDamp)
          .setAngularDamping(CFG.ropeDamp)
          .setCanSleep(false),
      );
      const col = w.createCollider(
        RAPIER.ColliderDesc.capsule(Math.max(1, segLen / 2 - CFG.ropeLinkR), CFG.ropeLinkR)
          .setMass(CFG.ropeLinkMass)
          .setCollisionGroups(groups(GROUP.ROPE, 0)),
        rb,
      );
      this.info.set(col.handle, { kind: 'rope', rope: index, link: k });
      if (k === n - 1) {
        const handle = w.createCollider(
          RAPIER.ColliderDesc.ball(CFG.ropeHandleR)
            .setTranslation(0, segLen / 2)
            .setMass(CFG.ropeLinkMass * 1.5)
            .setCollisionGroups(groups(GROUP.ROPE, 0)),
          rb,
        );
        this.info.set(handle.handle, { kind: 'rope', rope: index, link: k });
      }
      const jd = RAPIER.JointData.revolute(
        k === 0 ? { x: 0, y: 0 } : { x: 0, y: segLen / 2 },
        { x: 0, y: -segLen / 2 },
      );
      w.createImpulseJoint(jd, prev, rb, true);
      links.push(rb);
      prev = rb;
    }
    // 锚点到绳尾的系绳：绳子再重也拉不长
    const last = links[n - 1];
    if (last) w.createImpulseJoint(RAPIER.JointData.rope(n * segLen, { x: 0, y: 0 }, { x: 0, y: segLen / 2 }), anchorRb, last, true);
    const rope: Rope = { anchor: { ...anchor }, links, pts: [], handle: { x: anchor.x, y: anchor.y + n * segLen }, segLen };
    this.ropes.push(rope);
    this.refreshRope(rope);
  }

  private addSeesaw(pivot: Pt, w: number, h: number, friction: number): void {
    const world = this.world;
    const pivotRb = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(pivot.x, pivot.y));
    const rb = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(pivot.x, pivot.y).setAngularDamping(1.5).setCcdEnabled(true),
    );
    const col = world.createCollider(
      RAPIER.ColliderDesc.cuboid(w / 2, h / 2)
        .setMass(2)
        .setFriction(friction)
        .setCollisionGroups(groups(GROUP.PROP, GROUP.TERRAIN | GROUP.PLAYER | GROUP.PROP)),
      rb,
    );
    world.createImpulseJoint(RAPIER.JointData.revolute({ x: 0, y: 0 }, { x: 0, y: 0 }), pivotRb, rb, true);
    const index = this.props.length;
    this.info.set(col.handle, { kind: 'prop', prop: index });
    this.props.push({ kind: 'seesaw', rb, w, h, x: pivot.x, y: pivot.y, angle: 0 });
  }

  private addCrate(def: Rect & { mass?: number }, friction: number): void {
    const world = this.world;
    const rb = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(def.x + def.w / 2, def.y + def.h / 2)
        .setLinearDamping(0.2)
        .setAngularDamping(0.5)
        .setCcdEnabled(true),
    );
    const col = world.createCollider(
      RAPIER.ColliderDesc.cuboid(def.w / 2, def.h / 2)
        .setMass(def.mass ?? 0.5)
        .setFriction(Math.min(friction, 0.3))
        .setCollisionGroups(groups(GROUP.PROP, GROUP.TERRAIN | GROUP.PLAYER | GROUP.PROP)),
      rb,
    );
    const index = this.props.length;
    this.info.set(col.handle, { kind: 'prop', prop: index });
    this.props.push({ kind: 'crate', rb, w: def.w, h: def.h, x: def.x + def.w / 2, y: def.y + def.h / 2, angle: 0 });
  }

  /**
   * 推大石头（11-26）：一个圆的动态刚体，按半径加重（小的一个人拽得动，大的得三个人）；滚得动（角阻尼小），能抓（和箱子一样是 prop）。
   */
  private addBoulder(def: BoulderDef): void {
    const r = def.r ?? CFG.boulderR;
    const rb = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(def.x, def.y).setLinearDamping(0.1).setAngularDamping(CFG.boulderDamp).setCcdEnabled(true),
    );
    const col = this.world.createCollider(
      RAPIER.ColliderDesc.ball(r)
        .setMass(CFG.boulderMass * (r / CFG.boulderR))
        .setFriction(def.material ? frictionOf(def.material) : CFG.boulderFriction)
        .setCollisionGroups(groups(GROUP.PROP, GROUP.TERRAIN | GROUP.PLAYER | GROUP.PROP)),
      rb,
    );
    const index = this.props.length;
    this.info.set(col.handle, { kind: 'prop', prop: index });
    this.props.push({ kind: 'boulder', rb, w: r * 2, h: r * 2, x: def.x, y: def.y, angle: 0 });
    this.boulders.push({ prop: index, home: { x: def.x, y: def.y }, lostT: 0 });
  }

  /** 推大石头（11-26）每一步：掉出关卡的石头过一会儿回到原地（报 boulder back）；卷屏的关落在屏幕后面也算，回到屏幕里。 */
  private tickBoulders(dt: number): void {
    this.boulders.forEach((b, i) => {
      const prop = this.props[b.prop] as Prop;
      // 掉出关卡，或者（卷屏）落在屏幕后面
      if (prop.y <= this.level.deathY && !this.behindScrollAt(prop)) {
        b.lostT = 0;
        return;
      }
      b.lostT += dt;
      if (b.lostT < CFG.boulderBack) return;
      b.lostT = 0;
      const at = this.backSpot(b.home);
      this.dropProp(prop);
      prop.rb.setTranslation(at, true);
      prop.rb.setLinvel({ x: 0, y: 0 }, true);
      prop.rb.setAngvel(0, true);
      prop.rb.setRotation(0, true);
      prop.x = at.x;
      prop.y = at.y;
      prop.angle = 0;
      this.events.push({ type: 'boulder', index: i, phase: 'back', x: at.x, y: at.y });
    });
  }

  /** 卷屏（11-26）：这会儿「屏幕」在哪；没有卷屏是 null。 */
  get scrollView(): Rect | null {
    return scrollFrame(this.level, this.time);
  }

  /** 卷屏：这个点在不在屏幕里（离两头都至少 CFG.scrollMargin）。 */
  private inScroll(f: Rect, p: Pt): boolean {
    const m = CFG.scrollMargin;
    return this.level.scroll?.dir === 'up' ? p.y >= f.y + m && p.y <= f.y + f.h - m : p.x >= f.x + m && p.x <= f.x + f.w - m;
  }

  /** 卷屏：复活在屏幕里最靠前的检查点（出生点也算）；屏幕里一个都没有是 null（等一等）。 */
  private scrollAnchor(): Pt | null {
    const f = this.scrollView;
    if (!f) return null;
    const spots = [this.level.spawn, ...(this.level.checkpoints ?? [])];
    for (let j = spots.length - 1; j >= 0; j--) if (this.inScroll(f, spots[j] as Pt)) return spots[j] as Pt;
    return null;
  }

  /** 卷屏：这个人落在屏幕后面那条边外头了（往右卷是左边，往上卷是下边）。 */
  private behindScroll(p: Player): boolean {
    return this.behindScrollAt(p.body);
  }

  /** 卷屏：这个点落在屏幕后面那条边外头了。 */
  private behindScrollAt(q: Pt): boolean {
    const f = this.scrollView;
    if (!f) return false;
    return this.level.scroll?.dir === 'up' ? q.y > f.y + f.h + CFG.scrollGrace : q.x < f.x - CFG.scrollGrace;
  }

  /**
   * 卷屏：东西（托盘、钥匙、灯笼、大元宝、大石头）回存档的地方时，那里已经不在屏幕里了，就放到屏幕里最靠前的检查点上
   * （复活的人头顶上一点），不然落在屏幕后面再也拿不回来。没有卷屏、存档的地方还在屏幕里就照旧。
   */
  private backSpot(at: Pt): Pt {
    const f = this.scrollView;
    if (!f || this.inScroll(f, at)) return at;
    const a = this.scrollAnchor();
    return a ? { x: a.x + 45, y: a.y - 40 } : at;
  }

  /** 蒸笼喷汽（后厨，A10）：蒸笼本身是普通的台子（能站能抓），汽柱只是个范围，喷的时候在 tickVents 里往上托。 */
  private addVent(def: VentDef): void {
    const material = def.material ?? 'wood';
    this.addRect({ ...def, material }, frictionOf(material), 0);
    const s = ventState(def, 0);
    this.vents.push({ def, on: s.on, warn: s.warn });
  }

  /** 雪山缆车（A10）：每把椅子一个运动学刚体，座板能站、横杆（缆车厢是顶）能抓，每步摆到 liftChairs 算的地方。 */
  private addLift(def: LiftDef): void {
    const parts = liftParts(def);
    const chairs = liftChairs(def, 0).map((c) => {
      const rb = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(c.x, c.y));
      const cols = [parts.seat, parts.top].map((r) => {
        const col = this.world.createCollider(
          RAPIER.ColliderDesc.cuboid(r.w / 2, r.h / 2)
            .setTranslation(r.x + r.w / 2, r.y + r.h / 2)
            .setFriction(frictionOf('wood'))
            .setCollisionGroups(groups(GROUP.TERRAIN, GROUP.ALL)),
          rb,
        );
        this.info.set(col.handle, { kind: 'moving', deadly: false });
        col.setEnabled(c.on);
        return col;
      });
      return { rb, cols, on: c.on };
    });
    this.lifts.push({ def, chairs });
  }

  /** 端托盘（后厨，A10）：一块薄薄的托盘（at 是中心），能抓能拽；抓在中间端得平，抓在一头就往下歪。 */
  private addTray(at: Pt): void {
    const rb = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(at.x, at.y).setLinearDamping(0.2).setAngularDamping(2).setCcdEnabled(true),
    );
    const col = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(CFG.trayW / 2, CFG.trayH / 2)
        .setMass(CFG.trayMass)
        .setFriction(CFG.trayFriction)
        .setCollisionGroups(groups(GROUP.PROP, GROUP.TERRAIN | GROUP.PLAYER | GROUP.PROP)),
      rb,
    );
    const index = this.props.length;
    this.info.set(col.handle, { kind: 'prop', prop: index });
    this.props.push({ kind: 'tray', rb, w: CFG.trayW, h: CFG.trayH, x: at.x, y: at.y, angle: 0 });
    this.tray = { prop: index, cp: -1, spilled: false, spillT: 0, tiltT: 0, grace: CFG.trayGrace, home: false };
  }

  /** 钥匙、手提的灯笼（老宅，A10）：一个轻的小方块（at 是中心），能抓能拽能丢。返回它是第几个物件。 */
  private addCarry(kind: 'key' | 'lantern' | 'ingot' | 'flour', at: Pt, w: number, h: number, mass: number): number {
    const rb = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(at.x, at.y).setLinearDamping(0.3).setAngularDamping(1.5).setCcdEnabled(true),
    );
    const col = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(w / 2, h / 2)
        .setMass(mass)
        .setFriction(0.5)
        .setCollisionGroups(groups(GROUP.PROP, GROUP.TERRAIN | GROUP.PLAYER | GROUP.PROP)),
      rb,
    );
    const index = this.props.length;
    this.info.set(col.handle, { kind: 'prop', prop: index });
    this.props.push({ kind, rb, w, h, x: at.x, y: at.y, angle: 0 });
    return index;
  }

  /** 会动的平台：运动学刚体，每步摆到 moverAt 算的位置。 */
  private addMover(def: MoverDef): void {
    const at = moverAt(def, 0);
    const rb = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(at.x + def.w / 2, at.y + def.h / 2));
    const col = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(def.w / 2, def.h / 2)
        .setFriction(frictionOf(def.material))
        .setSensor(!!def.deadly)
        .setCollisionGroups(groups(GROUP.TERRAIN, GROUP.ALL)),
      rb,
    );
    this.info.set(col.handle, { kind: 'moving', deadly: !!def.deadly });
    this.movers.push({ def, rb });
    if (def.until !== undefined) {
      this.crumbles.push({ until: def.until, gone: false, cols: [col], rb, box: () => ({ ...moverAt(def, this.time), w: def.w, h: def.h }) });
    }
  }

  /** 摆锤（A12）：锤是运动学的圆，能抓（跟着荡）；烫的是传感器，碰到就死（`hazardHit`）。 */
  private addPendulum(def: PendulumDef): void {
    const at = pendulumAt(def, 0);
    const rb = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(at.x, at.y));
    const col = this.world.createCollider(
      RAPIER.ColliderDesc.ball(def.r ?? 34)
        .setFriction(frictionOf('metal'))
        .setSensor(!!def.deadly)
        .setCollisionGroups(groups(GROUP.TERRAIN, GROUP.ALL)),
      rb,
    );
    this.info.set(col.handle, def.grab === false ? { kind: 'moving', deadly: !!def.deadly, noGrab: true } : { kind: 'moving', deadly: !!def.deadly });
    this.pendulums.push({ def, rb, kickAt: [] });
  }

  /**
   * 摆锤撞人（A12）：锤边上碰到身子、这个人没抓着这个锤，就按锤这一刻的速度把人往外推（pendulumKick 倍，最多 pendulumKickMax），
   * 同一个人 pendulumKickCd 秒内只撞一次；报 bonk。烫的锤在 hazardHit 里算死。
   */
  private tickPendulums(): void {
    for (const pd of this.pendulums) {
      if (pd.def.deadly) continue;
      const r = pd.def.r ?? 34;
      const now = pendulumAt(pd.def, this.time);
      const prev = pendulumAt(pd.def, this.time - 1 / 120);
      const vx = (now.x - prev.x) * 120;
      const vy = (now.y - prev.y) * 120;
      const speed = Math.hypot(vx, vy);
      for (const p of this.players) {
        if (p.dead || p.done) continue;
        const dx = p.body.x - now.x;
        const dy = p.body.y - now.y;
        const d = Math.hypot(dx, dy);
        if (d > r + CFG.bodyR + 3 || d < 1e-3) continue;
        if (p.arms.some((a) => (a.grip as GripInternal | null)?.target === pd.rb)) continue;
        if (this.time - (pd.kickAt[p.id] ?? -Infinity) < CFG.pendulumKickCd) continue;
        // 往外推，顺着锤走的方向多推一点
        const push = Math.min(CFG.pendulumKickMax, speed * CFG.pendulumKick);
        if (push < 60) continue;
        pd.kickAt[p.id] = this.time;
        const along = speed > 1 ? { x: vx / speed, y: vy / speed } : { x: 0, y: 0 };
        const nx = (dx / d) * 0.6 + along.x * 0.4;
        const ny = (dy / d) * 0.6 + along.y * 0.4 - 0.25;
        const n = Math.hypot(nx, ny) || 1;
        const v = p.rb.linvel();
        p.rb.setLinvel({ x: v.x + (nx / n) * push, y: v.y + (ny / n) * push }, true);
        this.events.push({ type: 'bonk', player: p.id, x: now.x + (dx / d) * r, y: now.y + (dy / d) * r });
      }
    }
  }

  /**
   * 阵风（A12）：刮着的时候，矩形里的人（身子和胳膊）和物件的速度往风那边加，最多 windMax；
   * 起风丝、开始刮各报一次 wind。冻住（速冻）的人不动。
   */
  private tickWinds(dt: number): void {
    this.winds.forEach((w, i) => {
      const st = windState(w.def, this.time);
      const mid = { x: w.def.x + w.def.w / 2, y: w.def.y + w.def.h / 2 };
      if (st.warn && !w.warn) this.events.push({ type: 'wind', index: i, phase: 'warn', ...mid });
      if (st.on && !w.on) this.events.push({ type: 'wind', index: i, phase: 'on', ...mid });
      w.on = st.on;
      w.warn = st.warn;
      if (!st.on || st.k <= 0) return;
      const dir = windDir(w.def);
      const accel = CFG.windAccel * (w.def.force ?? 1) * st.k * dt;
      const max = CFG.windMax * (w.def.force ?? 1);
      const blow = (rb: RB, x: number, y: number, k: number): void => {
        if (x < w.def.x || x > w.def.x + w.def.w || y < w.def.y || y > w.def.y + w.def.h) return;
        const v = rb.linvel();
        const along = v.x * dir.x + v.y * dir.y;
        if (along >= max) return;
        const add = Math.min(accel * k, max - along);
        rb.setLinvel({ x: v.x + dir.x * add, y: v.y + dir.y * add }, true);
      };
      for (const p of this.players) {
        if (p.dead || p.done || p.itemOn === 'freeze') continue;
        blow(p.rb, p.body.x, p.body.y, 1);
        for (const arm of p.arms) for (const rb of arm.segs) {
          const at = rb.translation();
          blow(rb, at.x, at.y, 0.6);
        }
      }
      for (const prop of this.props) blow(prop.rb, prop.x, prop.y, 0.8);
    });
  }

  /** 踏板：一块实的矮台子（能站），有人压着就算按下（`tickGates` 里量）。 */
  private addPlate(def: PlateDef): void {
    this.addRect(def, frictionOf(def.material ?? 'metal'), 0);
    this.plates.push({ def, x: def.x, y: def.y, w: def.w, h: def.h, on: false });
  }

  /** 拉杆（太空站，A10）：墙上一根能抓的把手（实的小块地形），有人抓着就算拉下去（`tickGates` 里量）。 */
  private addLever(def: LeverDef): void {
    const rect = leverRect(def);
    this.addRect(rect, frictionOf('metal'), 0);
    this.levers.push({ def, rect, x: rect.x, y: rect.y, w: rect.w, h: rect.h, on: false });
  }

  /** 门：运动学刚体，能站能抓（和会动的平台一样，抓着跟着走），开到几成由踏板管。 */
  private addGate(def: GateDef): void {
    const rb = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(def.x + def.w / 2, def.y + def.h / 2));
    const col = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(def.w / 2, def.h / 2)
        .setFriction(frictionOf(def.material ?? 'wood'))
        .setCollisionGroups(groups(GROUP.TERRAIN, GROUP.ALL)),
      rb,
    );
    this.info.set(col.handle, { kind: 'moving', deadly: false, noGrab: def.grab === false });
    this.gates.push({ def, rb, x: def.x, y: def.y, w: def.w, h: def.h, open: 0, holdT: 0, opening: false, unlocked: false, hintAt: -Infinity });
  }

  /**
   * 踩板门每一步：哪块踏板有人压着（身体贴着踏板上沿；冻住的人、箱子也算），连着的门往开或者往关挪；
   * 关的时候门要去的地方有人的身子就停住等（不夹人），站在门顶上的也算挡着。
   */
  private tickGates(dt: number): void {
    if (!this.plates.length && !this.gates.length) return;
    // 拉杆（太空站）：有活着的人的手抓着把手就算拉下去
    this.levers.forEach((lv, k) => {
      const on = this.players.some((p) => !p.dead && p.arms.some((a) => a.grip?.kind === 'terrain' && a.grip.rect === lv.rect));
      if (on === lv.on) return;
      lv.on = on;
      this.events.push({ type: 'lever', index: k, on, x: lv.x + lv.w / 2, y: lv.y + lv.h / 2 });
    });
    const reach = CFG.plateReach;
    this.plates.forEach((pl, k) => {
      const top = { x: pl.x, y: pl.y - reach, w: pl.w, h: reach };
      let on = this.players.some((p) => !p.dead && !p.done && circleHitsRect(p.body, CFG.bodyR, top));
      if (!on)
        on = this.props.some(
          (pr) => (pr.kind === 'crate' || pr.kind === 'boulder') && pr.y + pr.h / 2 >= pl.y - reach && pr.y + pr.h / 2 <= pl.y + reach && pr.x + pr.w / 2 > pl.x && pr.x - pr.w / 2 < pl.x + pl.w,
        );
      if (on !== pl.on) {
        pl.on = on;
        this.events.push({ type: 'plate', index: k, on, x: pl.x + pl.w / 2, y: pl.y });
      }
    });
    this.gates.forEach((g, k) => {
      const mine: { on: boolean }[] = [...this.plates.filter((pl) => opensOf(pl.def).includes(g.def.id)), ...this.levers.filter((lv) => opensOf(lv.def).includes(g.def.id))];
      // 钥匙开了的门（老宅，A10）一直开着
      const want = g.unlocked || (mine.length > 0 && (g.def.all ? mine.every((pl) => pl.on) : mine.some((pl) => pl.on)));
      g.holdT = want ? (g.def.hold ?? CFG.gateHold) : Math.max(0, g.holdT - dt);
      const opening = want || g.holdT > 0;
      const len = Math.hypot(g.def.move.x, g.def.move.y) || 1;
      const d = ((g.def.speed ?? CFG.gateSpeed) * dt) / len;
      let next = opening ? Math.min(1, g.open + d) : Math.max(0, g.open - d);
      if (next < g.open) {
        const at = gateAt(g.def, next);
        const box = { x: at.x - 2, y: at.y - 2, w: g.w + 4, h: g.h + 4 };
        if (this.players.some((p) => !p.dead && circleHitsRect(p.body, CFG.bodyR, box))) next = g.open;
      }
      if (opening !== g.opening && (opening ? g.open < 1 : g.open > 0)) {
        const at = gateAt(g.def, g.open);
        this.events.push({ type: 'gate', index: k, open: opening, x: at.x + g.w / 2, y: at.y + g.h / 2 });
      }
      g.opening = opening;
      g.open = next;
      const at = gateAt(g.def, next);
      g.x = at.x;
      g.y = at.y;
    });
  }

  // ---------------------------------------------------------------- 卡太久来帮手（A9c）

  /** 下一个要去的地方：下一个检查点，没有了就是终点中间。 */
  private nextTarget(): Pt {
    const cp = this.level.checkpoints?.[this.checkpoint + 1];
    if (cp) return cp;
    const g = this.level.goal;
    return { x: g.x + g.w / 2, y: g.y + g.h / 2 };
  }

  /**
   * 外卖无人机每一步：闯关、大团队里打开了帮手（`rules.helper`）才有。这一段卡久了就飞来，悬在落在最后的人头上；
   * 有人抓住提手就先升到这一路最高的台子上面，横着飞到下一个检查点（或终点）上头，降下来悬一会儿，再飞走。
   * 提手是运动学刚体上的一小条（能抓，跟着走），无人机本身不碰任何东西。
   */
  private tickDrone(dt: number): void {
    const mode = this.rules.mode;
    if (!this.rules.helper || (mode !== 'climb' && mode !== 'team')) return;
    if (this.checkpoint !== this.stuckCp) {
      this.stuckCp = this.checkpoint;
      this.stuckT = 0;
      this.segDeaths = 0;
    }
    const d = this.drone;
    if (!d) {
      this.stuckT += dt;
      if (this.stuckT >= CFG.helpLate || (this.stuckT >= CFG.helpAfter && this.segDeaths >= CFG.helpDeaths)) this.callDrone();
      return;
    }
    d.t += dt;
    const step = CFG.droneSpeed * dt;
    const toward = (to: Pt): boolean => {
      const dx = to.x - d.x;
      const dy = to.y - d.y;
      const len = Math.hypot(dx, dy);
      if (len <= step) {
        d.x = to.x;
        d.y = to.y;
        return true;
      }
      d.x += (dx / len) * step;
      d.y += (dy / len) * step;
      return false;
    };
    const held = (): boolean => [...this.grips.values()].some((e) => e.g.target === d.rb);
    switch (d.phase) {
      case 'arrive':
        if (toward(d.hover)) {
          d.phase = 'wait';
          d.t = 0;
        }
        break;
      case 'wait':
        // 悬着上下轻轻晃；有人抓住就走，等太久没人抓也走
        d.y = d.hover.y + Math.sin(d.t * 2.4) * 5;
        if (held()) {
          d.phase = 'carry';
          d.t = 0;
          d.path = this.dronePath(d.x, d.y);
          this.events.push({ type: 'drone', phase: 'carry', x: d.x, y: d.y });
        } else if (d.t >= CFG.droneWait) this.droneLeave();
        break;
      case 'carry':
        if (d.path.length && toward(d.path[0] as Pt)) d.path.shift();
        if (!d.path.length) {
          d.phase = 'drop';
          d.t = 0;
        }
        break;
      case 'drop':
        if (d.t >= CFG.droneDrop || !held()) this.droneLeave();
        break;
      case 'leave':
        d.y -= step * 1.5;
        // 飞出关卡顶上：还抓着的手松开，无人机没了
        if (d.y < -260 || d.t > 4) {
          for (const [, e] of [...this.grips]) if (e.g.target === d.rb) this.release(this.players[e.player] as Player, e.arm);
          this.world.removeRigidBody(d.rb);
          this.info.delete(d.col.handle);
          this.drone = null;
          this.stuckT = 0;
          this.segDeaths = 0;
        }
        break;
    }
  }

  /**
   * 抢金元宝（A9d）每一步：只有一个人的手抓着元宝，他就攒时间（几个人同时抓着谁都不算）；攒够就赢这一局。
   * 元宝掉出场地（掉进锅里、摔死线下面）一秒后回到中间，抓着它的手松开。
   */
  private tickGold(dt: number): void {
    const g = this.gold;
    if (!g || this.won) return;
    const prop = this.props[g.prop] as Prop;
    const holders = this.players.filter((p) => !p.dead && p.arms.some((a) => a.grip?.kind === 'prop' && a.grip.prop === g.prop));
    if (holders.length !== 1) g.holder = -1;
    else {
      const p = holders[0] as Player;
      const before = g.holdT[p.id] ?? 0;
      const after = before + dt;
      g.holdT[p.id] = after;
      if (g.holder !== p.id || Math.floor(after) > Math.floor(before)) this.events.push({ type: 'gold', player: p.id, t: Math.floor(after), x: prop.x, y: prop.y });
      g.holder = p.id;
      if (after >= g.need) {
        this.won = true;
        this.winT = 0;
        this.winners = [p.id];
        this.events.push({ type: 'win', who: [p.id] });
        p.face = 'win';
        return;
      }
    }
    // 掉出去了：一秒后回到中间
    const lost = prop.y > this.deathLine() || (this.level.hazards ?? []).some((h) => circleHitsRect(prop, 12, h));
    g.lostT = lost ? g.lostT + dt : 0;
    if (g.lostT >= CFG.ingotBack && this.level.ingot) {
      for (const [, e] of [...this.grips]) if (e.g.target === prop.rb) this.release(this.players[e.player] as Player, e.arm);
      prop.rb.setTranslation(this.level.ingot, true);
      prop.rb.setLinvel({ x: 0, y: 0 }, true);
      prop.rb.setAngvel(0, true);
      prop.rb.setRotation(0, true);
      g.lostT = 0;
      this.events.push({ type: 'gold', player: -1, t: 0, x: this.level.ingot.x, y: this.level.ingot.y });
    }
  }

  /**
   * 红包雨（11-26）每一步：隔一会儿从顶上随便哪儿掉一个红包，慢慢往下飘、左右晃；活着的人身体或手碰到就接到
   * （报 raincatch）；掉出场地的不要了。时间到了接得最多的赢（几个人一样多都算赢，一个都没接到就没人赢）。
   */
  private tickRain(dt: number): void {
    const r = this.rain;
    if (!r || this.won) return;
    while (r.caught.length < this.players.length) r.caught.push(0);
    const rnd = (): number => {
      // mulberry32
      r.seed = (r.seed + 0x6d2b79f5) | 0;
      let t = r.seed;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    r.left -= dt;
    r.nextT -= dt;
    while (r.nextT <= 0) {
      const w = this.level.w;
      r.drops.push({ id: r.seq++, x: 90 + rnd() * (w - 180), y: -30, vy: CFG.rainFall * (0.8 + rnd() * 0.6), ph: rnd() * Math.PI * 2 });
      r.nextT += CFG.rainGap * (0.7 + rnd() * 0.6);
    }
    const reachB = CFG.bodyR + CFG.rainReach;
    const reachH = CFG.handR + CFG.rainReach;
    r.drops = r.drops.filter((d) => {
      d.y += d.vy * dt;
      d.x += Math.sin(this.time * 2.2 + d.ph) * 34 * dt;
      for (const p of this.players) {
        if (p.dead) continue;
        const near = dist(p.body, d) <= reachB || p.arms.some((a) => dist(a.hand, d) <= reachH);
        if (!near) continue;
        r.caught[p.id] = (r.caught[p.id] ?? 0) + 1;
        this.events.push({ type: 'raincatch', player: p.id, x: d.x, y: d.y });
        return false;
      }
      return d.y < this.level.h + 40;
    });
    if (r.left > 0) return;
    r.left = 0;
    const best = Math.max(0, ...r.caught.slice(0, this.players.length));
    const winners = best > 0 ? this.players.filter((p) => (r.caught[p.id] ?? 0) === best).map((p) => p.id) : [];
    this.won = true;
    this.winT = 0;
    this.winners = winners;
    for (const id of winners) (this.players[id] as Player).face = 'win';
    this.events.push({ type: 'win', who: winners });
  }

  /**
   * 观众投票（11-26）：主机让投出来的那一样起作用。力气满是一下子的事（每个人的手酸加满）；
   * 变轻、变重改重力，刮风全场往一边吹，几秒以后自己过去（报 crowdfx off）。新的一样顶掉还在起作用的。
   * 只有主机在有观众时调，回放（录像）里没有观众，所以回放不变。
   */
  startCrowd(fx: SimFx, dir = 1): void {
    if (fx === 'strong') {
      for (const p of this.players) p.stamina = 1;
      return;
    }
    this.crowd = { fx, t: FX[fx].secs, dir: dir < 0 ? -1 : 1 };
    this.crowdGravity();
  }

  private crowdGravity(): void {
    const fx = this.crowd?.fx;
    const k = fx === 'float' ? CFG.crowdFloatG : fx === 'heavy' ? CFG.crowdHeavyG : 1;
    this.world.gravity = { x: 0, y: CFG.gravity * k };
    // 睡着的（停着不动的）也要醒过来照新的重力走
    if (k !== 1) for (const p of this.players) if (!p.dead) p.rb.wakeUp();
  }

  /** 观众投票每一步：刮风就全场吹（和阵风一个推法，站在东西上的算站稳了不吹），时间到了这一样过去。 */
  private tickCrowd(dt: number): void {
    const c = this.crowd;
    if (!c) return;
    if (c.fx === 'wind') {
      const accel = CFG.crowdWindAccel * dt;
      const blow = (rb: RB, k: number): void => {
        const v = rb.linvel();
        const along = v.x * c.dir;
        if (along >= CFG.crowdWindMax) return;
        rb.setLinvel({ x: v.x + c.dir * Math.min(accel * k, CFG.crowdWindMax - along), y: v.y }, true);
      };
      for (const p of this.players) {
        if (p.dead || p.done || p.ground || p.itemOn === 'freeze') continue;
        blow(p.rb, 1);
        for (const arm of p.arms) for (const rb of arm.segs) blow(rb, 0.6);
      }
      for (const prop of this.props) if (prop.rb.isDynamic()) blow(prop.rb, 0.8);
    }
    c.t -= dt;
    if (c.t > 0) return;
    this.crowd = null;
    this.crowdGravity();
    this.events.push({ type: 'crowdfx', fx: c.fx, on: false, dir: c.dir });
  }

  /**
   * 蒸笼喷汽（后厨，A10）每一步：快喷了、喷了报一声；喷着的那几摞把汽柱里的身体、胳膊、箱子、托盘往上托
   * （往上的速度没到 ventLift 就加，汽柱最上面那几成越往上越弱）。冻住的人不动（钉住了）。
   */
  private tickVents(dt: number): void {
    this.vents.forEach((v, i) => {
      const s = ventState(v.def, this.time);
      const here = v.def.until === undefined || this.time < v.def.until;
      const on = s.on && here;
      const warn = s.warn && here;
      const top = { x: v.def.x + v.def.w / 2, y: v.def.y };
      if (warn && !v.warn) this.events.push({ type: 'vent', index: i, phase: 'warn', ...top });
      if (on && !v.on) this.events.push({ type: 'vent', index: i, phase: 'on', ...top });
      v.on = on;
      v.warn = warn;
      if (!on) return;
      const col = ventColumn(v.def);
      const power = v.def.power ?? 1;
      const max = -CFG.ventLift * power;
      const lift = (rb: RB, x: number, y: number, pad: number, k: number): void => {
        if (x < col.x - pad || x > col.x + col.w + pad || y < col.y || y > v.def.y + 2) return;
        const f = Math.min(1, (y - col.y) / (col.h * CFG.ventFade)) * k;
        const vel = rb.linvel();
        if (vel.y <= max || f <= 0) return;
        rb.setLinvel({ x: vel.x, y: Math.max(max, vel.y - CFG.ventAccel * power * f * dt) }, true);
      };
      for (const p of this.players) {
        if (p.dead || p.done || p.itemOn === 'freeze') continue;
        lift(p.rb, p.body.x, p.body.y, CFG.bodyR * 0.5, 1);
        for (const arm of p.arms) {
          for (const rb of arm.segs) {
            const at = rb.translation();
            lift(rb, at.x, at.y, 0, CFG.ventArm);
          }
        }
      }
      for (const prop of this.props) if (prop.kind !== 'seesaw') lift(prop.rb, prop.x, prop.y, 0, CFG.ventArm);
    });
  }

  /**
   * 端托盘（后厨，A10）每一步：歪太久、掉下去、碰到要命的东西，点心就翻了，过 CFG.trayBack 秒托盘回存档的地方；
   * 托盘到了（大家激活过的）检查点旁边就存档；在不在终点里（闯关、大团队要它在终点里才算过关）。
   */
  private tickTray(dt: number): void {
    const tr = this.tray;
    if (!tr || this.won) return;
    const prop = this.props[tr.prop] as Prop;
    if (tr.spilled) {
      tr.spillT += dt;
      if (tr.spillT >= CFG.trayBack) this.trayBack();
      return;
    }
    tr.grace = Math.max(0, tr.grace - dt);
    const a = Math.atan2(Math.sin(prop.angle), Math.cos(prop.angle));
    tr.tiltT = Math.abs(a) > CFG.traySpill ? tr.tiltT + dt : 0;
    // 卷屏（11-26）：落在屏幕后面也算翻了
    const fell = prop.y > this.deathLine() || this.behindScrollAt(prop);
    if (fell || this.trayBurnt(prop) || (tr.grace <= 0 && tr.tiltT >= CFG.traySpillTime)) {
      tr.spilled = true;
      tr.spillT = 0;
      tr.home = false;
      this.events.push({ type: 'tray', phase: 'spill', x: prop.x, y: prop.y });
      return;
    }
    const cps = this.level.checkpoints ?? [];
    for (let j = tr.cp + 1; j <= this.checkpoint && j < cps.length; j++) if (dist(prop, cps[j] as Pt) < CFG.trayCpR) tr.cp = j;
    const g = this.level.goal;
    const pad = 20;
    const home = prop.x > g.x - pad && prop.x < g.x + g.w + pad && prop.y > g.y - pad && prop.y < g.y + g.h + pad;
    if (home && !tr.home) this.events.push({ type: 'tray', phase: 'home', x: prop.x, y: prop.y });
    tr.home = home;
  }

  /** 托盘碰到要命的东西没有（关卡的、会动的、会转的）。 */
  private trayBurnt(c: Pt): boolean {
    const r = CFG.trayH;
    const here = (until: number | undefined): boolean => until === undefined || this.time < until;
    if ((this.level.hazards ?? []).some((h) => circleHitsRect(c, r, h))) return true;
    for (const { def } of this.movers) {
      if (!def.deadly || !here(def.until)) continue;
      const at = moverAt(def, this.time);
      if (circleHitsRect(c, r, { x: at.x, y: at.y, w: def.w, h: def.h })) return true;
    }
    for (const { def } of this.spinners) {
      if (!def.deadly || !here(def.until)) continue;
      const angle = spinnerAngle(def, this.time);
      for (let j = 0; j < Math.max(1, def.arms); j++) if (circleHitsBar(c, r, spinnerArm(def, j, angle))) return true;
    }
    return false;
  }

  /** 翻了的托盘回到存档的地方：摆平、不动，抓着它的手松开。 */
  private trayBack(): void {
    const tr = this.tray;
    if (!tr) return;
    const prop = this.props[tr.prop] as Prop;
    const spots = this.level.tray ?? [];
    const at = this.backSpot(spots[Math.min(spots.length - 1, tr.cp + 1)] ?? spots[0] ?? { x: prop.x, y: prop.y });
    for (const [, e] of [...this.grips]) if (e.g.target === prop.rb) this.release(this.players[e.player] as Player, e.arm);
    prop.rb.setTranslation(at, true);
    prop.rb.setLinvel({ x: 0, y: 0 }, true);
    prop.rb.setAngvel(0, true);
    prop.rb.setRotation(0, true);
    prop.x = at.x;
    prop.y = at.y;
    prop.angle = 0;
    tr.spilled = false;
    tr.spillT = 0;
    tr.tiltT = 0;
    tr.grace = CFG.trayGrace;
    this.events.push({ type: 'tray', phase: 'back', x: at.x, y: at.y });
  }

  /**
   * 老宅找钥匙（A10）每一步：钥匙头一回被人抓住报一声；钥匙碰到它的门（离门不到 CFG.keyReach），门就一直开着，
   * 钥匙插进锁里没了（抓着它的手松开，刚体关掉）；有人碰着锁着的门报「门锁着」。钥匙、灯笼掉出去了就回来（tickLost）。
   */
  private tickKeys(dt: number): void {
    this.keys.forEach((k, i) => {
      if (k.used) return;
      const prop = this.props[k.prop] as Prop;
      if (!k.found && this.heldProp(k.prop)) {
        k.found = true;
        this.events.push({ type: 'key', index: i, phase: 'found', x: prop.x, y: prop.y });
      }
      const g = this.gates[k.gate];
      if (g && !g.unlocked) {
        if (circleHitsRect(prop, CFG.keyReach, g)) {
          g.unlocked = true;
          k.used = true;
          this.dropProp(prop);
          prop.rb.setEnabled(false);
          this.events.push({ type: 'key', index: i, phase: 'unlock', x: g.x + g.w / 2, y: g.y + g.h / 2 });
          return;
        }
        // 锁着的门：有人走到跟前（身体离门不到 30 px，或者手碰着门），隔几秒提醒一次
        const near = (p: Player): boolean => circleHitsRect(p.body, CFG.bodyR + 30, g) || p.arms.some((a) => circleHitsRect(a.hand, CFG.handR + 10, g));
        if (this.time - g.hintAt >= CFG.lockedHint && this.players.some((p) => !p.dead && !p.done && near(p))) {
          g.hintAt = this.time;
          this.events.push({ type: 'key', index: i, phase: 'locked', x: g.x + g.w / 2, y: g.y + g.h / 2 });
        }
      }
      if (this.tickLost(k, prop, dt)) this.events.push({ type: 'key', index: i, phase: 'back', x: prop.x, y: prop.y });
    });
    for (const l of this.lanterns) this.tickLost(l, this.props[l.prop] as Prop, dt);
  }

  /** C22 cargo is part of the level and uses the exact goal box. */
  private tickCargo(dt: number): void {
    const c = this.cargo;
    if (!c || c.done) return;
    const prop = this.props[c.prop]!;
    const g = this.level.goal;
    // Required cargo must actually enter the goal rectangle (no escort padding).
    c.done = prop.x > g.x && prop.x < g.x + g.w && prop.y > g.y && prop.y < g.y + g.h;
    if (!c.done) this.tickLost(c, prop, dt);
  }

  /**
   * 护送大元宝（11-26）：中心进终点（外扩 CFG.escortHomeR）算送到；
   * 掉出去了回到它到过的检查点，没人碰过的悄悄回起点。
   */
  private tickEscort(dt: number): void {
    const e = this.escort;
    if (!e || e.done || this.won) return;
    const prop = this.props[e.prop] as Prop;
    if (!e.touched && this.heldProp(e.prop)) e.touched = true;
    const g = this.level.goal;
    const r = CFG.escortHomeR;
    if (prop.x > g.x - r && prop.x < g.x + g.w + r && prop.y > g.y - r && prop.y < g.y + g.h + r) {
      e.done = true;
      this.events.push({ type: 'escort', phase: 'home', x: prop.x, y: prop.y });
      return;
    }
    if (this.tickLost(e, prop, dt) && e.touched) this.events.push({ type: 'escort', phase: 'back', x: prop.x, y: prop.y });
  }

  /**
   * 钥匙、灯笼（老宅，A10）：掉下去、碰到要命的东西 CFG.keyBack 秒就回来（回到它到过的最后一个大家激活过的检查点，
   * 没到过就回开局的地方），抓着它的手松开。也在这里存档：离激活过的检查点不到 CFG.keyCpR 就算它到过。回来了返回 true。
   */
  private tickLost(c: { cp: number; lostT: number; home: Pt }, prop: Prop, dt: number): boolean {
    const cps = this.level.checkpoints ?? [];
    for (let j = c.cp + 1; j <= this.checkpoint && j < cps.length; j++) if (dist(prop, cps[j] as Pt) < CFG.keyCpR) c.cp = j;
    // 卷屏（11-26）：落在屏幕后面也算丢了
    const lost = prop.y > this.deathLine() || (this.level.hazards ?? []).some((h) => circleHitsRect(prop, 8, h)) || this.behindScrollAt(prop);
    c.lostT = lost ? c.lostT + dt : 0;
    if (c.lostT < CFG.keyBack) return false;
    const cp = cps[c.cp];
    // 存档的检查点：放在复活的人头顶上一点、第一第二个人中间，掉下来落在脚边（卷屏：那里不在屏幕里了就放到屏幕里）
    const at = this.backSpot(cp ? { x: cp.x + 45, y: cp.y - 40 } : c.home);
    this.dropProp(prop);
    prop.rb.setTranslation(at, true);
    prop.rb.setLinvel({ x: 0, y: 0 }, true);
    prop.rb.setAngvel(0, true);
    prop.rb.setRotation(0, true);
    prop.x = at.x;
    prop.y = at.y;
    prop.angle = 0;
    c.lostT = 0;
    return true;
  }

  /** 有没有人的手抓着第 i 个物件。 */
  private heldProp(i: number): boolean {
    return this.players.some((p) => !p.dead && p.arms.some((a) => a.grip?.kind === 'prop' && a.grip.prop === i));
  }

  /** 抓着这个物件的手都松开。 */
  private dropProp(prop: Prop): void {
    for (const [, e] of [...this.grips]) if (e.g.target === prop.rb) this.release(this.players[e.player] as Player, e.arm);
  }

  /**
   * 失重区（太空站，A10）每一步：身体中心在失重区里的人，身体和胳膊都不受重力（出来了恢复）；物件（跷跷板除外）也一样。
   * 只在进出的那一步改重力倍数。
   */
  private tickZeroG(): void {
    const zones = this.level.zerog;
    if (!zones?.length) return;
    const inZone = (q: Pt): boolean => zones.some((z) => q.x >= z.x && q.x <= z.x + z.w && q.y >= z.y && q.y <= z.y + z.h);
    for (const p of this.players) {
      const on = !p.dead && !p.done && inZone(p.body);
      if (on === p.floating) continue;
      p.floating = on;
      p.rb.setGravityScale(on ? 0 : p.assist ? CFG.assistGravity : 1, true);
      for (const arm of p.arms) {
        for (const rb of arm.segs) {
          rb.setGravityScale(on ? 0 : CFG.armGravity, true);
          rb.setLinearDamping(on ? CFG.floatArmDamp : CFG.armDamp);
        }
      }
      this.events.push({ type: 'float', player: p.id, on, x: p.body.x, y: p.body.y });
    }
    for (const prop of this.props) {
      if (prop.kind === 'seesaw') continue;
      const on = inZone(prop);
      if (on === !!prop.floating) continue;
      prop.floating = on;
      prop.rb.setGravityScale(on ? 0 : 1, true);
    }
  }

  // ---------------------------------------------------------------- C31 机关

  /** C31 craft: one dynamic box prop; each handle is a massless sensor on the same body, grabbed like terrain. */
  private addCraft(def: CraftDef, index: number): void {
    const mass = craftMass(def);
    const rb = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(def.x + def.w / 2, def.y + def.h / 2)
        .setLinearDamping(MECHANICS_C.craftDamp)
        .setAngularDamping(MECHANICS_C.craftAngDamp)
        .setCcdEnabled(true),
    );
    const col = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(def.w / 2, def.h / 2)
        .setMass(mass)
        .setFriction(0.6)
        .setCollisionGroups(groups(GROUP.PROP, GROUP.TERRAIN | GROUP.PLAYER | GROUP.PROP)),
      rb,
    );
    const prop = this.props.length;
    this.info.set(col.handle, { kind: 'prop', prop });
    def.handles.forEach((h, j) => {
      const at = handleLocal(def, h);
      const hc = this.world.createCollider(
        RAPIER.ColliderDesc.cuboid(h.w / 2, h.h / 2)
          .setTranslation(at.x, at.y)
          .setDensity(0)
          .setSensor(true)
          .setCollisionGroups(groups(GROUP.PROP, GROUP.TERRAIN | GROUP.PLAYER | GROUP.PROP)),
        rb,
      );
      this.info.set(hc.handle, { kind: 'moving', deadly: false, craft: index, handle: j });
    });
    this.props.push({ kind: 'craft', rb, w: def.w, h: def.h, x: def.x + def.w / 2, y: def.y + def.h / 2, angle: 0 });
    this.crafts.push({ def, prop, rb, mass, thrust: def.handles.map(() => false) });
  }

  /** A craft handle is solid only while the craft itself rests on something (riding it cannot pull you through the air). */
  private craftRests(g: Grip): boolean {
    if (g.craft === undefined) return true;
    const c = this.crafts[g.craft];
    return !!c && this.propRests(c.prop);
  }

  /** The sneeze wind-up: hands cannot let go until it fires. */
  private sneezeLocked(p: Player): boolean {
    return (this.sneezes[p.id]?.hold ?? 0) > 0;
  }

  /**
   * C31 pepper fog: the meter fills over `charge` seconds inside, halves per second outside, is locked for the
   * wind-up, then fires. Only a chained sneeze pushes: every member's body and arms get the same dv (power / chain size).
   */
  private tickSneezes(dt: number): void {
    const peppers = this.level.peppers ?? [];
    while (this.sneezes.length < this.players.length) this.sneezes.push({ meter: 0, hold: 0, cd: 0, power: MECHANICS_C.sneezePower });
    this.players.forEach((p, i) => {
      const s = this.sneezes[i]!;
      if (p.dead || p.done) {
        s.meter = 0;
        s.hold = 0;
        return;
      }
      if (s.hold > 0) {
        s.hold -= dt;
        if (s.hold <= 1e-9) this.sneeze(p, s);
        return;
      }
      if (s.cd > 0) {
        s.cd = Math.max(0, s.cd - dt);
        s.meter = 0;
        return;
      }
      const fog = peppers.find((r) => inRect(p.body, r));
      if (!fog) {
        s.meter = sneezeDecay(s.meter, dt);
        return;
      }
      s.power = pepperPower(fog);
      s.meter = Math.min(1, s.meter + dt / pepperCharge(fog));
      if (s.meter < 1 - 1e-9) return;
      s.meter = 1;
      s.hold = MECHANICS_C.sneezeHold;
      this.events.push({ type: 'sneeze', player: p.id, phase: 'hold', strong: false, x: p.body.x, y: p.body.y, dx: 0, dy: 0 });
    });
  }

  private sneeze(p: Player, s: { meter: number; hold: number; cd: number; power: number }): void {
    s.meter = 0;
    s.hold = 0;
    s.cd = MECHANICS_C.sneezeCooldown;
    const dir = sneezeDir(p.aim);
    const members = [...this.chainMembers(p.id)].map((i) => this.players[i]!).filter((q) => !q.dead && !q.done);
    const strong = members.length > 1;
    if (strong) {
      const dv = s.power / members.length;
      for (const q of members) this.shiftVelocity(q, dir.x * dv, dir.y * dv);
    }
    this.events.push({ type: 'sneeze', player: p.id, phase: 'fire', strong, x: p.body.x, y: p.body.y, dx: dir.x, dy: dir.y });
  }

  /** C31 crafts: held handles thrust through the centre of mass; coasting in zero-g damps hard. */
  private tickCrafts(): void {
    this.crafts.forEach((c, i) => {
      const held = new Set<number>();
      for (const [, e] of this.grips) {
        const q = this.players[e.player];
        if (e.g.craft === i && e.g.handle !== undefined && q && !q.dead && !q.done) held.add(e.g.handle);
      }
      c.rb.resetForces(false);
      const angle = c.rb.rotation();
      let any = false;
      c.def.handles.forEach((h, j) => {
        const partner = h.pair === undefined ? -1 : c.def.handles.findIndex((o) => o.id === h.pair);
        const on = held.has(j) && (h.pair === undefined || (partner >= 0 && held.has(partner)));
        if (on !== c.thrust[j]) {
          const at = rotate(handleLocal(c.def, h), angle);
          const t = c.rb.translation();
          this.events.push({ type: 'thrust', craft: i, handle: j, on, x: t.x + at.x, y: t.y + at.y });
        }
        c.thrust[j] = on;
        if (!on) return;
        any = true;
        const d = rotate(handleDir(h), angle);
        c.rb.addForce({ x: d.x * h.power * c.mass, y: d.y * h.power * c.mass }, true);
      });
      const floating = !!this.props[c.prop]?.floating;
      c.rb.setLinearDamping(floating && !any ? MECHANICS_C.craftCoastDamp : MECHANICS_C.craftDamp);
    });
  }

  /** Crafts never go faster than maxSpeed while thrusting or floating (falling outside zero-g stays a normal fall). */
  private capCrafts(): void {
    for (const c of this.crafts) {
      if (!c.thrust.some(Boolean) && !this.props[c.prop]?.floating) continue;
      const v = c.rb.linvel();
      const speed = Math.hypot(v.x, v.y);
      const max = craftMaxSpeed(c.def);
      if (speed > max) c.rb.setLinvel({ x: v.x / speed * max, y: v.y / speed * max }, true);
    }
  }

  /** C31: a fresh grab on a flip switch starts the warning in every idle zone. */
  private flipSwitch(): void {
    (this.level.flipZones ?? []).forEach((z, index) => {
      const st = this.flipState[index]!;
      if (!flipReady(st, this.time)) return;
      st.from = Math.sign(flipGravity(st, this.time)) || 1;
      st.start = this.time + MECHANICS_C.flipWarn;
      this.flipTurned[index] = false;
      this.events.push({ type: 'flip', index, phase: 'warn', up: st.from > 0, x: z.x + z.w / 2, y: z.y + z.h / 2 });
    });
  }

  /** The gravity multiplier at a point: 1 outside flip zones; inside, the zone's turning value. */
  private gravityAt(q: Pt): number {
    const zones = this.level.flipZones ?? [];
    for (let i = 0; i < zones.length; i++) if (inRect(q, zones[i]!)) return flipGravity(this.flipState[i]!, this.time);
    return 1;
  }

  /** C31 flip zones: gravity scale = the usual scale × the local multiplier, for players and props (not seesaws). */
  private tickFlips(): void {
    (this.level.flipZones ?? []).forEach((z, index) => {
      const st = this.flipState[index]!;
      if (!this.flipTurned[index] && this.time + 1e-9 >= st.start) {
        this.flipTurned[index] = true;
        this.events.push({ type: 'flip', index, phase: 'turn', up: st.from > 0, x: z.x + z.w / 2, y: z.y + z.h / 2 });
      }
    });
    // A body resting while the scale passes through zero falls asleep; inside a zone keep it awake so it follows the turn.
    const set = (rb: RB, v: number, zone: boolean): void => {
      if (rb.gravityScale() !== v) rb.setGravityScale(v, true);
      if (zone && rb.isSleeping()) rb.wakeUp();
    };
    for (const p of this.players) {
      const g = p.dead || p.done ? 1 : this.gravityAt(p.body);
      this.gravSign[p.id] = g < 0 ? -1 : 1;
      if (p.dead || p.done) continue;
      set(p.rb, (p.floating ? 0 : p.assist ? CFG.assistGravity : 1) * g, g !== 1);
      for (const arm of p.arms) for (const rb of arm.segs) set(rb, (p.floating ? 0 : CFG.armGravity) * g, g !== 1);
    }
    for (const prop of this.props) {
      if (prop.kind === 'seesaw') continue;
      const g = this.gravityAt(prop);
      set(prop.rb, (prop.floating ? 0 : 1) * g, g !== 1);
    }
  }

  /** Gravity direction at a player: 1 down (every old level), -1 up inside a flipped zone. */
  private down(p: Player): number {
    return this.gravSign[p.id] ?? 1;
  }

  /**
   * C31 rescue claw: the first finisher drives the cart (stick x), the rigid cable (stick y) and the jaws (either grab key).
   * Closed jaws take the nearest body within reach (never a hand); the lift is a stiff spring with a force cap, much
   * weaker while the held player still holds terrain or is linked to someone. A held player carried into the goal finishes.
   */
  private tickClaw(dt: number): void {
    const c = this.claw!;
    const def = this.level.claw!;
    if (c.operator < 0 && (this.rules.mode === 'climb' || this.rules.mode === 'team')) {
      const first = this.players.find((p) => !p.dead && !p.done && this.inGoal(p));
      if (first) this.finish(first);
    }
    if (c.operator < 0 && this.finishOrder.length) {
      c.operator = this.finishOrder[0]!;
      const head = clawHead(def, c.x, c.len);
      this.events.push({ type: 'claw', phase: 'take', player: c.operator, x: head.x, y: head.y });
    }
    const op = this.players[c.operator];
    if (!op) return;
    c.aim = { x: op.aim.x, y: op.aim.y };
    c.grab = op.grab[0] || op.grab[1];
    const x0 = c.x;
    const len0 = c.len;
    c.x = clamp(c.x + op.aim.x * clawSpeed(def) * dt, Math.min(def.rail.x1, def.rail.x2), Math.max(def.rail.x1, def.rail.x2));
    c.len = clamp(c.len + op.aim.y * clawWinch(def) * dt, MECHANICS_C.clawMinLen, clawReach(def));
    const head = clawHead(def, c.x, c.len);
    if (c.grab && !c.closed) {
      c.closed = true;
      let best: Player | null = null;
      let bestD = MECHANICS_C.clawJaw + CFG.bodyR;
      for (const q of this.players) {
        if (q.dead || q.done || q.id === c.operator) continue;
        const d = dist(q.body, { x: head.x, y: head.y + CFG.bodyR });
        if (d <= bestD) {
          best = q;
          bestD = d;
        }
      }
      c.held = best ? best.id : -1;
      this.events.push({ type: 'claw', phase: 'close', player: c.held, x: head.x, y: head.y });
    } else if (!c.grab && c.closed) {
      c.closed = false;
      c.held = -1;
      this.events.push({ type: 'claw', phase: 'open', player: -1, x: head.x, y: head.y });
    }
    // Bodies that skip control() this step keep their old user forces: clear last step's pull by hand.
    const before = this.players[this.clawForced];
    if (before && (before.dead || before.done || before.itemOn === 'freeze')) before.rb.resetForces(true);
    this.clawForced = -1;
    const q = this.players[c.held];
    if (!q || q.dead || q.done) c.held = -1;
    if (!q || q.dead || q.done || q.itemOn === 'freeze') return;
    this.clawForced = q.id;
    const anchored = this.chainMembers(q.id).size > 1 || q.arms.some((a) => a.grip && a.grip.kind !== 'player');
    const m = CFG.bodyMass + 2 * (CFG.armSegs * CFG.segMass + CFG.handMass);
    const v = q.rb.linvel();
    const t = q.rb.translation();
    const g = CFG.gravity * this.gravityAt(q.body);
    // Damp against the head's own motion so a held body rides with the cart instead of trailing behind it.
    const hvx = dt > 0 ? (c.x - x0) / dt : 0;
    const hvy = dt > 0 ? (c.len - len0) / dt : 0;
    let fx = m * (MECHANICS_C.clawKp * (head.x - t.x) - MECHANICS_C.clawKd * (v.x - hvx));
    let fy = m * (MECHANICS_C.clawKp * (head.y + CFG.bodyR - t.y) - MECHANICS_C.clawKd * (v.y - hvy) - g);
    const cap = (anchored ? MECHANICS_C.clawWeak : MECHANICS_C.clawLift) * m * CFG.gravity;
    const f = Math.hypot(fx, fy);
    if (f > cap) {
      fx *= cap / f;
      fy *= cap / f;
    }
    q.rb.addForce({ x: fx, y: fy }, true);
    if ((this.rules.mode === 'climb' || this.rules.mode === 'team') && this.inGoal(q)) {
      c.held = -1;
      this.finish(q);
    }
  }

  /** 墙上灭着的灯（老宅，A10）：活着的人的身体、手，或者灯笼碰到就点着。 */
  private tickLamps(): void {
    this.lamps.forEach((l, i) => {
      if (l.on) return;
      const near = (q: Pt, r: number): boolean => Math.hypot(q.x - l.x, q.y - l.y) <= r + CFG.lampTouch;
      const lit =
        this.players.some((p) => !p.dead && (near(p.body, CFG.bodyR) || p.arms.some((a) => near(a.hand, CFG.handR)))) ||
        this.lanterns.some((ln) => near(this.props[ln.prop] as Prop, CFG.lanternH / 2));
      if (!lit) return;
      l.on = true;
      this.events.push({ type: 'lamp', index: i, x: l.x, y: l.y });
    });
  }

  /** 叫无人机：悬在离下一个目标最远的那个活着的人头上。 */
  private callDrone(): void {
    const target = this.nextTarget();
    const live = this.players.filter((p) => !p.dead && !p.done);
    if (!live.length) return;
    const p = live.reduce((a, b) => (dist(b.body, target) > dist(a.body, target) ? b : a));
    const hover = { x: p.body.x, y: p.body.y - CFG.droneHang };
    const from = { x: hover.x, y: hover.y - 420 };
    const rb = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(from.x, from.y));
    const col = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(28, 5).setFriction(1).setCollisionGroups(groups(GROUP.TERRAIN, GROUP.ALL & ~GROUP.TERRAIN & ~GROUP.PLAYER)),
      rb,
    );
    this.info.set(col.handle, { kind: 'moving', deadly: false });
    this.drone = { phase: 'arrive', x: from.x, y: from.y, t: 0, hover, path: [], rb, col };
    this.events.push({ type: 'drone', phase: 'arrive', x: hover.x, y: hover.y });
  }

  /** 带人的路线：先升到这一路上最高的台子再高 200 px（至少比目标高 140 px），横着飞过去，再降到目标上头。 */
  private dronePath(x: number, y: number): Pt[] {
    const t = this.nextTarget();
    const lo = Math.min(x, t.x) - 80;
    const hi = Math.max(x, t.x) + 80;
    let top = Math.min(y, t.y - CFG.droneHang);
    for (const r of this.level.rects) if (r.x < hi && r.x + r.w > lo) top = Math.min(top, r.y - 200);
    for (const m of this.level.movers ?? []) if (m.x < hi && m.x + m.w > lo) top = Math.min(top, m.y - 200);
    const cruise = Math.max(-180, top);
    return [
      { x, y: cruise },
      { x: t.x, y: cruise },
      { x: t.x, y: t.y - CFG.droneHang + 20 },
    ];
  }

  private droneLeave(): void {
    const d = this.drone;
    if (!d || d.phase === 'leave') return;
    d.phase = 'leave';
    d.t = 0;
    this.events.push({ type: 'drone', phase: 'leave', x: d.x, y: d.y });
  }

  /** 会转的杆子：运动学刚体在轴心，每根杆子一个长条碰撞体，每步转到 spinnerAngle 算的角度。 */
  private addSpinner(def: SpinnerDef): void {
    const rb = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(def.pivot.x, def.pivot.y).setRotation(spinnerAngle(def, 0)),
    );
    const cols: Col[] = [];
    for (let j = 0; j < Math.max(1, def.arms); j++) {
      const arm = spinnerArm(def, j, 0);
      const col = this.world.createCollider(
        RAPIER.ColliderDesc.cuboid(arm.len / 2, arm.h / 2)
          .setTranslation(arm.x - def.pivot.x, arm.y - def.pivot.y)
          .setRotation(arm.angle)
          .setFriction(frictionOf(def.material))
          .setSensor(!!def.deadly)
          .setCollisionGroups(groups(GROUP.TERRAIN, GROUP.ALL)),
        rb,
      );
      this.info.set(col.handle, { kind: 'moving', deadly: !!def.deadly });
      cols.push(col);
    }
    this.spinners.push({ def, rb });
    if (def.until !== undefined) {
      this.crumbles.push({ until: def.until, gone: false, cols, rb, box: () => ({ x: def.pivot.x - def.len, y: def.pivot.y - def.len, w: def.len * 2, h: def.len * 2 }) });
    }
  }

  /** 这一步会动的东西该在哪：下一次 world.step() 把它们挪过去（站在上面的、抓着的跟着走）。 */
  private moveKinematics(): void {
    for (const { def, rb } of this.movers) {
      const at = moverAt(def, this.time);
      rb.setNextKinematicTranslation({ x: at.x + def.w / 2, y: at.y + def.h / 2 });
    }
    for (const { def, rb } of this.spinners) rb.setNextKinematicRotation(spinnerAngle(def, this.time));
    for (const { def, rb } of this.pendulums) {
      const at = pendulumAt(def, this.time);
      rb.setNextKinematicTranslation({ x: at.x, y: at.y });
    }
    for (const g of this.gates) g.rb.setNextKinematicTranslation({ x: g.x + g.w / 2, y: g.y + g.h / 2 });
    // 雪山缆车：椅子走到头收进站里（关掉碰撞体，站着的掉下来、抓着的松开），从起点那头直接放出来（不扫过整根缆绳）
    for (const lift of this.lifts) {
      const at = liftChairs(lift.def, this.time);
      lift.chairs.forEach((ch, k) => {
        const c = at[k];
        if (!c) return;
        if (c.on !== ch.on) {
          ch.on = c.on;
          for (const col of ch.cols) col.setEnabled(c.on);
          if (c.on) ch.rb.setTranslation({ x: c.x, y: c.y }, true);
          else for (const [, e] of [...this.grips]) if (e.g.target === ch.rb) this.release(this.players[e.player] as Player, e.arm);
        }
        if (c.on) ch.rb.setNextKinematicTranslation({ x: c.x, y: c.y });
      });
    }
    if (this.drone) this.drone.rb.setNextKinematicTranslation({ x: this.drone.x, y: this.drone.y });
  }

  /**
   * 这个人碰到要命的东西没有（身体、两个手心、两个肘）：碰到了返回怎么死的、在哪。
   * 只做几何，不靠碰撞体：尖刺不挡路，碰一下就够。
   */
  private hazardHit(p: Player): { cause: Exclude<DeathCause, 'fall'>; at: Pt } | null {
    const lv = this.level;
    const here = (until: number | undefined): boolean => until === undefined || this.time < until;
    const deadlyMovers = this.movers.filter((m) => m.def.deadly && here(m.def.until));
    const deadlySpinners = this.spinners.filter((s) => s.def.deadly && here(s.def.until));
    const deadlyPendulums = this.pendulums.filter((q) => q.def.deadly);
    if (!lv.hazards?.length && !deadlyMovers.length && !deadlySpinners.length && !deadlyPendulums.length) return null;
    const parts: { c: Pt; r: number }[] = [{ c: p.body, r: CFG.bodyR * 0.85 }];
    for (const arm of p.arms) {
      parts.push({ c: arm.hand, r: CFG.handR });
      for (const e of arm.pts.slice(1, -1)) parts.push({ c: e, r: CFG.segR });
    }
    for (const { c, r } of parts) {
      for (const h of lv.hazards ?? []) if (circleHitsRect(c, r, h)) return { cause: (h as HazardDef).kind ?? 'spike', at: { ...c } };
      for (const { def } of deadlyMovers) {
        const at = moverAt(def, this.time);
        if (circleHitsRect(c, r, { x: at.x, y: at.y, w: def.w, h: def.h })) return { cause: def.hazard ?? 'spike', at: { ...c } };
      }
      for (const { def } of deadlySpinners) {
        const angle = spinnerAngle(def, this.time);
        for (let j = 0; j < Math.max(1, def.arms); j++) if (circleHitsBar(c, r, spinnerArm(def, j, angle))) return { cause: 'zap', at: { ...c } };
      }
      for (const { def } of deadlyPendulums) {
        const at = pendulumAt(def, this.time);
        if (Math.hypot(c.x - at.x, c.y - at.y) < r + (def.r ?? 34)) return { cause: 'hot', at: { ...c } };
      }
    }
    return null;
  }

  // ---------------------------------------------------------------- 玩家

  /** 把玩家数调到 n：多的加在出生点，少的连同别人抓着它的手一起去掉。 */
  /** 一共几个人：多的加在最后，少的从最后收掉。玩到一半走的是中间哪个人，用 dropPlayer。 */
  setPlayers(n: number): void {
    while (this.players.length < n) this.addPlayer();
    while (this.players.length > n) this.removePlayer();
    this.syncTethers();
  }

  /**
   * 玩到一半第 k 个人走了（12-24）：收掉他的身体，排在他后面的人往前挪一个号。别的人的身体、手里抓着的、摔了几次、接到几个，
   * 都还是自己的（只收最后一个的话，谁走了后面的人都跟着换到前一个人的身体里）。
   */
  dropPlayer(k: number): void {
    const last = this.players.length - 1;
    if (k < 0 || k > last) return;
    // 先把他挪到最后，再收掉
    this.renumber((i) => (i === k ? last : i > k ? i - 1 : i));
    this.removePlayer();
    this.syncTethers();
  }

  /** 每个人一份的单子（分了队，检查点是按队记的，不在里面）。加了新的写在这里，换号、收人都照它。 */
  private lists(): unknown[][] {
    return [
      this.leads,
      this.sneezes,
      this.gravSign,
      this.offSolid,
      this.airCut,
      this.squashed,
      ...this.pendulums.map((x) => x.kickAt),
      ...this.bouncers.map((x) => x.hitAt),
      ...(this.rules.teams ? [] : [this.cpOf]),
      ...(this.gold ? [this.gold.holdT] : []),
      ...(this.rain ? [this.rain.caught] : []),
    ];
  }

  /** 最后那个人（id 号）收掉以后：名次、比分、每个人一份的单子里都没有他了，下一个进来的人不会接着用他的。 */
  private forget(id: number): void {
    for (const list of this.lists()) if (list.length > id) list.length = id;
    for (const list of [this.finishOrder, this.outOrder, this.winners]) for (let i = list.length - 1; i >= 0; i--) if (list[i] === id) list.splice(i, 1);
    for (let i = this.betrayals.length - 1; i >= 0; i--) {
      const b = this.betrayals[i] as Betrayal;
      if (b.by === id || b.victim === id) this.betrayals.splice(i, 1);
    }
    for (const p of this.players) if (p.heldBy?.by === id) p.heldBy = null;
    if (this.gold?.holder === id) this.gold.holder = -1;
    if (this.claw?.operator === id) this.claw.operator = -1;
    if (this.claw?.held === id) this.claw.held = -1;
    if (this.clawForced === id) this.clawForced = -1;
    this.parked.delete(id);
  }

  /** 每个人换个号，to(旧的) 是新的：写着第几个人的地方都得跟着换。 */
  private renumber(to: (i: number) => number): void {
    const n = this.players.length;
    const at = (i: number): number => (i >= 0 && i < n ? to(i) : i);
    const move = (list: unknown[]): void => {
      const old = list.slice();
      for (let i = 0; i < n; i++) delete list[i];
      for (let i = 0; i < Math.min(n, old.length); i++) if (i in old) list[to(i)] = old[i];
    };
    for (const list of this.lists()) move(list);
    // 人在哪一队跟着人走
    if (this.rules.teams) move(this.rules.teams);
    move(this.players);
    this.players.forEach((p, i) => {
      p.id = i;
      if (p.heldBy) p.heldBy.by = at(p.heldBy.by);
    });
    for (const i of this.info.values()) if (i.kind === 'player') i.player = at(i.player);
    for (const e of this.grips.values()) {
      e.player = at(e.player);
      if (e.g.player !== undefined) e.g.player = at(e.g.player);
      if (e.g.noodle !== undefined) e.g.noodle = at(e.g.noodle);
    }
    for (const b of this.betrayals) {
      b.by = at(b.by);
      b.victim = at(b.victim);
    }
    for (const x of this.noodles) x.owner = at(x.owner);
    for (const list of [this.finishOrder, this.outOrder, this.winners]) list.forEach((v, i) => (list[i] = at(v)));
    if (this.gold) this.gold.holder = at(this.gold.holder);
    if (this.claw) {
      this.claw.operator = at(this.claw.operator);
      this.claw.held = at(this.claw.held);
    }
    this.clawForced = at(this.clawForced);
    const parked = [...this.parked].map(at);
    this.parked.clear();
    for (const i of parked) this.parked.add(i);
  }

  /** 谁走开了、谁回来了（主机说的）。 */
  setAway(i: number, away: boolean): void {
    const p = this.players[i];
    if (p) p.away = away;
  }

  /** 坐不住打到一半才进来的人（12-24）：这一局先看着，下一局上。不然半路落下来，手还没酸的倒成了最后一个。 */
  sitOut(i: number): void {
    const p = this.players[i];
    if (!p || p.dead || this.won || this.rules.mode !== 'last') return;
    this.releaseAll(p);
    p.out = true;
    p.dead = true;
    p.deadT = CFG.respawnDelay;
    // 名次在最后；endT 是 null：不是掉下去的
    this.outOrder.unshift(p.id);
    this.park(p);
  }

  private addPlayer(): void {
    const id = this.players.length;
    const world = this.world;
    const spawn = this.startPoint(id);
    const rb = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(spawn.x, spawn.y)
        .lockRotations()
        .setLinearDamping(CFG.bodyDamp)
        .setCcdEnabled(true)
        .setCanSleep(false),
    );
    const bodyCol = world.createCollider(
      RAPIER.ColliderDesc.ball(CFG.bodyR)
        .setMass(CFG.bodyMass)
        .setFriction(CFG.bodyFriction)
        .setRestitution(0)
        .setCollisionGroups(BODY_GROUPS),
      rb,
    );
    this.info.set(bodyCol.handle, { kind: 'player', player: id, part: 'body', arm: -1 });

    const p: Player = {
      id,
      color: PLAYER_COLORS[id % PLAYER_COLORS.length] ?? '#ffffff',
      rb,
      bodyCol,
      body: { x: spawn.x, y: spawn.y, vx: 0, vy: 0 },
      arms: [this.makeArm(id, rb, spawn, -1), this.makeArm(id, rb, spawn, 1)],
      aim: { x: 0, y: 0 },
      grab: [false, false],
      dead: false,
      deadT: 0,
      deaths: 0,
      face: 'idle',
      ground: false,
      heldBy: null,
      grabs: 0,
      betrayals: 0,
      springCd: 0,
      pendingAct: null,
      actAt: -10,
      done: false,
      out: false,
      endT: null,
      item: null,
      itemCd: 0,
      itemOn: null,
      itemLeft: 0,
      pendingItem: false,
      itemFailAt: -10,
      floating: false,
      stamina: 1,
      assist: false,
      steadyT: 0,
      away: false,
    };
    this.players.push(p);
    this.refreshPlayer(p);
    if (this.loose) this.tuckArms(p);
  }

  private makeArm(playerId: number, body: RB, bodyPos: Pt, side: -1 | 1): Arm {
    const world = this.world;
    const shoulder = { x: bodyPos.x + side * CFG.shoulderDX, y: bodyPos.y + CFG.shoulderDY };
    const pose = chainPose(shoulder, { x: shoulder.x + side * 55, y: shoulder.y - 20 });
    const segs: RB[] = [];
    const cols: Col[] = [];
    const armIndex = side < 0 ? 0 : 1;
    for (let k = 0; k < CFG.armSegs; k++) {
      const c = pose.centers[k] as Pt;
      const rb = world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(c.x, c.y)
          .setRotation(pose.angles[k] as number)
          .setGravityScale(CFG.armGravity)
          .setLinearDamping(CFG.armDamp)
          .setAngularDamping(CFG.armAngDamp)
          .setCcdEnabled(true)
          .setCanSleep(false),
      );
      const cap = world.createCollider(
        RAPIER.ColliderDesc.capsule(Math.max(1, CFG.segLen / 2 - CFG.segR), CFG.segR)
          .setRotation(Math.PI / 2)
          .setMass(CFG.segMass)
          .setFriction(CFG.armFriction)
          .setCollisionGroups(ARM_GROUPS),
        rb,
      );
      this.info.set(cap.handle, { kind: 'player', player: playerId, part: 'arm', arm: armIndex });
      segs.push(rb);
      cols.push(cap);
    }
    const last = segs[CFG.armSegs - 1] as RB;
    const hand = world.createCollider(
      RAPIER.ColliderDesc.ball(CFG.handR)
        .setTranslation(CFG.segLen / 2, 0)
        .setMass(CFG.handMass)
        .setFriction(CFG.armFriction)
        .setCollisionGroups(ARM_GROUPS),
      last,
    );
    this.info.set(hand.handle, { kind: 'player', player: playerId, part: 'hand', arm: armIndex });
    cols.push(hand);

    const shoulderJoint = world.createImpulseJoint(
      RAPIER.JointData.revolute({ x: side * CFG.shoulderDX, y: CFG.shoulderDY }, { x: -CFG.segLen / 2, y: 0 }),
      body,
      segs[0] as RB,
      true,
    ) as RAPIER.RevoluteImpulseJoint;
    shoulderJoint.configureMotorModel(RAPIER.MotorModel.AccelerationBased);
    const elbows: Joint[] = [];
    for (let k = 1; k < CFG.armSegs; k++) {
      elbows.push(
        world.createImpulseJoint(
          RAPIER.JointData.revolute({ x: CFG.segLen / 2, y: 0 }, { x: -CFG.segLen / 2, y: 0 }),
          segs[k - 1] as RB,
          segs[k] as RB,
          true,
        ),
      );
    }
    return { side, segs, cols, shoulder: shoulderJoint, elbows, grip: null, hand: { ...pose.end }, pts: [], slipCd: 0, stuckT: 0, auto: false };
  }

  private removePlayer(): void {
    const p = this.players.pop();
    if (!p) return;
    this.releaseAll(p);
    this.releaseGripsOn(p.id);
    for (const arm of p.arms) for (const rb of arm.segs) this.world.removeRigidBody(rb);
    this.world.removeRigidBody(p.rb);
    for (const [h, i] of [...this.info]) if (i.kind === 'player' && i.player === p.id) this.info.delete(h);
    this.forget(p.id);
  }

  /** 第 i 个玩家的复活点：最近激活的检查点，没有就是起点；几个人并排错开。 */
  private spawnPoint(i: number): Pt {
    // 抢金元宝：每个人站自己那个位置（摔了也回那）
    const sp = this.rules.mode === 'gold' || this.rules.mode === 'rain' ? this.level.spawns : undefined;
    if (sp?.length) return sp[i % sp.length] as Pt;
    // 比谁先：回自己（自己那一队）到过的检查点
    const at = this.rules.mode === 'race' ? (this.cpOf[this.teamOf(i)] ?? -1) : this.checkpoint;
    const cp = at >= 0 ? this.level.checkpoints?.[at] : undefined;
    if (cp) return { x: cp.x + i * 30, y: cp.y };
    return { x: this.level.spawn.x + i * 44, y: this.level.spawn.y };
  }

  /**
   * 摔死以后的复活点。照常是 spawnPoint；那里离活着的队友不到一个身体宽（玩家之间不碰撞，叠上了就分不开），
   * 就沿着同一高度往两边找，找一个脚下有不会消失的平台、身体放得下、离谁都够远的地方。
   * 照常的位置空着就不动，所以回放里没人挡道的复活和以前一模一样。
   */
  private respawnPoint(i: number): Pt {
    const s = this.respawnBase(i);
    const minGap = CFG.bodyR * 2;
    const others = this.players.filter((q) => q.id !== i && !q.dead && !q.done).map((q) => q.body);
    const gap = (x: number): number => others.reduce((m, b) => Math.min(m, Math.hypot(b.x - x, b.y - s.y)), Infinity);
    // 照常的位置挨着要命的东西（几个人错开站，最后一个可能站到尖刺上）也往旁边找
    const nearHazard = (this.level.hazards ?? []).some((h) => circleHitsRect(s, CFG.bodyR + 4, h));
    // 第 5、6 个人错开站到了台子外面（关卡只保证 4 个人的落脚）也往旁边找
    const footing = i < 4 || this.standable(s.x, s.y);
    if (gap(s.x) >= minGap && !nearHazard && footing) return s;
    let best: Pt | null = footing && !nearHazard ? s : null;
    let bestGap = best ? gap(s.x) : -1;
    for (let k = 1; k <= 25; k++) {
      for (const x of [s.x + k * 8, s.x - k * 8]) {
        if (!this.standable(x, s.y)) continue;
        const g = gap(x);
        if (g >= minGap) return { x, y: s.y };
        if (g > bestGap) {
          best = { x, y: s.y };
          bestGap = g;
        }
      }
    }
    // 两边都站不住：回 1 号的位置（每一关都保证那里有落脚），和别人叠着也比掉下去好
    return best ?? this.respawnBase(0);
  }

  /** 复活照常回哪：检查点（spawnPoint）；卷屏（11-26）回屏幕里最靠前的检查点（出生点也算），到没到过都一样。 */
  private respawnBase(i: number): Pt {
    const anchor = this.level.scroll ? this.scrollAnchor() : null;
    return anchor ? { x: anchor.x + i * 30, y: anchor.y } : this.spawnPoint(i);
  }

  /** 开局放人的位置：前 4 个人照关卡摆的（回放靠它）；第 5、6 个人那里站不住就往旁边找。 */
  private startPoint(i: number): Pt {
    const s = this.spawnPoint(i);
    if (i < 4 || this.standable(s.x, s.y, false)) return s;
    for (let k = 1; k <= 40; k++) {
      for (const x of [s.x - k * 8, s.x + k * 8]) if (this.standable(x, s.y, false)) return { x, y: s.y };
    }
    return this.spawnPoint(0);
  }

  /** (x, y) 放得下一个身体，而且脚下 80 px 内有不会消失的平台（饼干会没、蜡烛会弹，都不算），离要命的东西也够远。 */
  private standable(x: number, y: number, lasting = true): boolean {
    const r = CFG.bodyR;
    const lv = this.level;
    // 复活时会塌的（until）不算站得住；开局放人时还在就算（lasting = false）
    const footing = lv.rects.some((b) => (!lasting || (b.until === undefined && b.crumble === undefined)) && x - r >= b.x && x + r <= b.x + b.w && b.y - y >= r && b.y - y <= 80);
    if (!footing) return false;
    if ((lv.hazards ?? []).some((h) => circleHitsRect({ x, y }, r + 40, h))) return false;
    const solid = [...lv.rects, ...(lv.fading ?? []), ...(lv.springs ?? [])];
    return !solid.some((b) => x + r > b.x && x - r < b.x + b.w && y + r > b.y && y - r < b.y + b.h);
  }

  // ---------------------------------------------------------------- 输入

  /** 摇杆归一（超过 1 缩回单位圆，死区 0.12），抓键按住就是抓。 */
  setInput(i: number, input: PadInput): void {
    const p = this.players[i];
    if (!p) return;
    let ax = input.ax;
    let ay = input.ay;
    const l = Math.hypot(ax, ay);
    if (l > 1) {
      ax /= l;
      ay /= l;
    }
    p.aim.x = l < 0.12 ? 0 : ax;
    p.aim.y = l < 0.12 ? 0 : ay;
    p.grab[0] = !!input.gl;
    p.grab[1] = !!input.gr;
    // 偶发动作：手柄会连发几帧保证送到，1 秒内同一个动作只算一次
    if ((input.act === 'summon' || input.act === 'emote' || input.act === 'back') && this.time - p.actAt >= CFG.actCooldown) {
      p.actAt = this.time;
      p.pendingAct = input.act;
    }
    // 道具：冷却里连发的那几帧不算；没用成的（拉面没抓着墙）下一步再试，事件 1 秒只报一次
    if (input.act === 'item' && p.item && p.itemCd <= 0) p.pendingItem = true;
  }

  /** 这个人带哪样道具（A9），null 是不带。换了道具，正在起作用的那样照旧到时候才完。 */
  setItem(i: number, item: ItemId | null): void {
    const p = this.players[i];
    if (p) p.item = item;
  }

  /**
   * 长辈小孩模式（11-26）：第 i 个人开 / 关。开着：掉的时候手碰到能抓的自己抓住、站稳了自己松开，抓的范围大一点，
   * 不会手酸，身子轻一点。关上时自己抓住的手跟着按键走（没按着就松开）。
   */
  setAssist(i: number, on: boolean): void {
    const p = this.players[i];
    if (!p || p.assist === on) return;
    p.assist = on;
    p.steadyT = 0;
    if (!on) for (const arm of p.arms) arm.auto = false;
    if (!p.floating) p.rb.setGravityScale(on ? CFG.assistGravity : 1, true);
  }

  /** 长辈小孩模式：这会儿在往下掉（没站在东西上、不在失重区里、往下快过 assistCatchVy），手碰到就抓。 */
  private catching(p: Player): boolean {
    return !p.ground && !p.floating && p.body.vy * this.down(p) > CFG.assistCatchVy;
  }

  /** 这一局用不用得了道具：闯关和大团队用得了。 */
  get itemsOn(): boolean {
    return this.rules.mode === 'climb' || this.rules.mode === 'team';
  }

  /** 第 i 个人的道具冷却好了多少：0 刚用完，1 能用了（手柄上那条充能条）。 */
  itemReady(i: number): number {
    const p = this.players[i];
    if (!p?.item || p.itemCd <= 0) return 1;
    const cd = p.item === 'freeze' ? CFG.freezeCd : p.item === 'noodle' ? CFG.noodleCd : CFG.leafCd;
    return Math.max(0, Math.min(1, 1 - p.itemCd / cd));
  }

  /** 大厅里站着不走开：挥手的反冲会把人一点点推到台子边上，这里慢慢拉回原位。只有大厅用，玩的时候不叫。 */
  stayNear(i: number, x: number, dt: number, y?: number): void {
    const p = this.players[i];
    if (!p || p.dead) return;
    const v = p.rb.linvel();
    const pull = (off: number, now: number): number => now + (Math.max(-180, Math.min(180, off * 5)) - now) * Math.min(1, dt * 9);
    const off = x - p.body.x;
    // 起点就在失重区里的关（太空站，12-24）：没有重力把他留在台子上，上下也拉着，不然一会儿就飘出画面了
    const up = p.floating && y !== undefined ? pull(y - p.body.y, v.y) : v.y;
    if (Math.abs(off) < 3 && up === v.y) return;
    p.rb.setLinvel({ x: Math.abs(off) < 3 ? v.x : pull(off, v.x), y: up }, true);
  }

  /**
   * 把玩家搬到 (x, y)，速度清零，松开它抓的和抓它的手。
   * 手默认收在身侧；`hands` 可以指定每只手心摆到哪（比如正好放在绳尾上）。
   */
  teleport(i: number, x: number, y: number, opts: TeleportOpts = {}): void {
    const p = this.players[i];
    if (!p) return;
    this.releaseAll(p);
    this.releaseGripsOn(p.id);
    if (p.itemOn) this.endItem(p, false);
    p.rb.setTranslation({ x, y }, true);
    p.rb.setLinvel({ x: 0, y: 0 }, true);
    p.arms.forEach((arm, k) => {
      const shoulder = { x: x + arm.side * CFG.shoulderDX, y: y + CFG.shoulderDY };
      const want = opts.hands?.[k] ?? { x: shoulder.x + arm.side * 55, y: shoulder.y - 20 };
      const pose = chainPose(shoulder, want);
      arm.segs.forEach((rb, s) => {
        const c = pose.centers[s] as Pt;
        rb.setTranslation({ x: c.x, y: c.y }, true);
        rb.setRotation(pose.angles[s] as number, true);
        rb.setLinvel({ x: 0, y: 0 }, true);
        rb.setAngvel(0, true);
      });
    });
    this.world.propagateModifiedBodyPositionsToColliders();
    p.dead = false;
    p.deadT = 0;
    p.heldBy = null;
    p.springCd = CFG.springCooldown;
    // 回到检查点（或被摆到哪儿）力气是满的
    p.stamina = 1;
    this.refreshPlayer(p);
    // 要等 refreshPlayer 之后：胳膊照 p.body 摆，早一步就摆回刚才摔死的地方，关节一拉人飞出去几千 px
    if (this.loose && !opts.hands) this.tuckArms(p);
  }

  // ---------------------------------------------------------------- 推进

  /** 推进 dt 秒：内部按固定 120 Hz 走整数步，多出来的零头攒到下一次。 */
  step(dt: number): void {
    // 先清事件：赢了以后照样每步清，不然 win 会被主机一步步重复读到（横幅不消失、过关音乐叠几百遍）
    this.events.length = 0;
    if (this.won) {
      this.winT += dt;
      return;
    }
    this.acc += dt;
    while (this.acc >= CFG.step - 1e-6) {
      this.substep();
      this.acc -= CFG.step;
      if (this.won) {
        this.acc = 0;
        break;
      }
    }
  }

  private substep(): void {
    const dt = CFG.step;
    this.time += dt;
    if (this.level.grills?.length || this.flour.length) this.propBefore = this.props.map((p) => ({ x: p.x, y: p.y }));
    for (let i = 0; i < this.fadings.length; i++) this.tickFading(i);
    this.tickCrumbles();
    for (const s of this.springs) s.hit += dt;
    this.tickItems(dt);
    this.tickGates(dt);
    this.tickDrone(dt);
    this.tickZeroG();
    if (this.level.flipZones?.length) this.tickFlips();
    this.syncTethers();
    if (this.live) this.tickLeads();
    const pulls = this.pullCounts(dt);
    for (const p of this.players) {
      if (p.dead || p.done || p.itemOn === 'freeze') continue;
      this.control(p, pulls[p.id] ?? true);
      if (p.itemOn === 'leaf') this.glide(p, dt);
    }
    this.tickVents(dt);
    this.tickWinds(dt);
    this.tickPendulums();
    if (this.level.peppers?.length) this.tickSneezes(dt);
    const slips = this.rules.mode === 'last';
    for (const p of this.players) {
      // 冻住的人手也冻住了：抓着的照旧抓着，没抓的抓不了
      if (p.dead || p.done || p.itemOn === 'freeze') continue;
      // 长辈小孩模式（11-26）：站稳了几秒
      p.steadyT = p.assist && p.ground ? p.steadyT + dt : 0;
      p.arms.forEach((arm, k) => {
        if (arm.slipCd > 0) arm.slipCd = Math.max(0, arm.slipCd - dt);
        // 按着键就是自己在抓：自己抓住的那只手交回给按键（松开键就松手）
        if (p.grab[k]) arm.auto = false;
        if (p.grab[k] && !arm.grip && arm.slipCd <= 0) this.tryGrab(p, k);
        else if (!p.grab[k] && arm.grip && !arm.auto && !this.sneezeLocked(p)) this.release(p, k, true);
        else if (p.assist && !p.grab[k] && !arm.grip && arm.slipCd <= 0 && this.catching(p)) {
          // 长辈小孩模式：掉的时候手碰到能抓的自己抓住
          this.tryGrab(p, k);
          if (arm.grip) arm.auto = true;
        } else if (arm.auto && arm.grip && p.steadyT >= CFG.assistLetGo) this.release(p, k);
        if (arm.grip) {
          arm.grip.t += dt;
          // 坐不住：一个地方抓太久手就滑了，一会儿抓不了（按着键也不会马上又抓回去）；雪山的冰溜子抓久了也滑
          if (arm.grip.t >= Math.min(slips ? CFG.lastGripMax : Infinity, arm.grip.max ?? Infinity)) {
            this.release(p, k);
            arm.slipCd = CFG.slipCooldown;
            this.events.push({ type: 'slip', player: p.id, arm: k });
          }
        }
      });
    }
    if (this.rules.stamina) this.tickStamina(dt);
    if (this.level.bells?.length || this.level.movers?.some((m) => m.shake)) this.tickBellsAndShakes(dt);
    if (this.crafts.length) this.tickCrafts();
    if (this.claw) this.tickClaw(dt);
    this.moveKinematics();
    const before = this.loose ? this.players.map((p) => p.rb.linvel()) : null;
    this.world.step();
    if (before) this.tame(before);
    if (this.crafts.length) this.capCrafts();
    for (const p of this.players) {
      const wasGround = p.ground;
      const vyBefore = p.body.vy;
      this.refreshPlayer(p);
      const fall = vyBefore * this.down(p);
      if (!p.dead && p.ground && !wasGround && fall > CFG.landSpeed) this.events.push({ type: 'land', player: p.id, speed: fall });
      if (p.ground) p.heldBy = null;
      p.springCd = Math.max(0, p.springCd - dt);
    }
    this.unstickHands(dt);
    this.tickBouncers();
    if (this.level.darts?.length) this.tickDarts(dt);
    for (const rope of this.ropes) this.refreshRope(rope);
    for (const n of this.noodles) this.refreshRope(n);
    for (const prop of this.props) {
      const t = prop.rb.translation();
      prop.x = t.x;
      prop.y = t.y;
      prop.angle = prop.rb.rotation();
    }
    this.tickTide(dt);
    this.lifeAndDeath(dt);
    this.tickGold(dt);
    this.tickRain(dt);
    this.tickCrowd(dt);
    this.tickBoulders(dt);
    this.acts();
    this.pickEnvelopes();
    this.checkpoints();
    if (this.hiddenRevealed.length) this.tickHidden();
    if (this.level.grills?.length) this.tickGrills();
    if (this.flour.length) this.tickFlour(dt);
    this.tickTray(dt);
    this.tickKeys(dt);
    this.tickEscort(dt);
    this.tickCargo(dt);
    this.tickLamps();
    this.checkEnd();
    for (const p of this.players) this.updateFace(p);
  }

  /**
   * 手卡住（11-23，Steve 在大屏上看到手嵌在台子里出不来）：动台、转杆、门、摆锤这些会动的硬东西能把手压进去，
   * 抓着会动的东西的手也会被拖着穿过墙；手心进到硬东西里头，胳膊被里外的碰撞夹着，可能出不来。
   * 没抓东西的手，手心嵌进硬东西 handStuckDepth px 以上、连着 handStuckT 秒：这条胳膊直接摆回肩膀旁边一个空地方
   * （和瞬移时摆胳膊一样）。手贴着表面时手心在外面，被动台挤一下手心进去几 px 也常有、一会儿就出来，这些都不算
   * （录好的回放里嵌进 5 px 以上最长 0.73 秒，所以门槛是 1 秒，回放不受影响）。几个方向都摆不下（身子挤在墙角）就过一会儿再试。
   * 胳膊绕住（C24，Steve 11-28：手绕到台子边下面、台子另一面，摇杆怎么推都拉不回来）：手心没嵌进去，可胳膊挂在台子边上，
   * 手被弹簧直直往要去的地方拉、顶在台子上过不去（hooked）。玩家在使劲的时候才管，摆回肩膀旁边、先试摇杆指的方向：
   * 按着这只手的键却什么也没抓住 handHookGrabT 秒，或者摇杆推到头（handHookFirm）、手停在原地（handHookSlide px 以内）handHookT 秒。
   * 光挂着、摇杆轻轻推着等队友的不管（录好的回放里这样挂着的有好几秒，玩家没在意，回放靠它）。
   */
  private unstickHands(dt: number): void {
    if (this.loose) {
      this.hopOn(dt);
      return this.loosenHands(dt);
    }
    for (const p of this.players) {
      if (p.dead) continue;
      p.arms.forEach((arm, k) => {
        if (!arm.grip && this.embedDepth(arm.hand) >= CFG.handStuckDepth) arm.stuckT += dt;
        else arm.stuckT = 0;
        const want = arm.grip ? null : this.hooked(p, arm);
        const hook = this.hookT.get(arm) ?? { grab: 0, firm: 0, at: { ...arm.hand } };
        const moved = dist(hook.at, arm.hand) > CFG.handHookSlide;
        if (!want || moved) {
          hook.at.x = arm.hand.x;
          hook.at.y = arm.hand.y;
        }
        hook.grab = want && p.grab[k] ? hook.grab + dt : 0;
        hook.firm = want && !moved && Math.hypot(p.aim.x, p.aim.y) >= CFG.handHookFirm ? hook.firm + dt : 0;
        this.hookT.set(arm, hook);
        if (arm.stuckT >= CFG.handStuckT) {
          arm.stuckT = 0;
          this.freeArm(p, k);
        } else if (want && (hook.grab >= CFG.handHookGrabT || hook.firm >= CFG.handHookT)) {
          hook.grab = hook.firm = 0;
          this.freeArm(p, k, want);
        }
      });
    }
  }

  /**
   * 空手绕在硬东西上拉不回来（C24）：摇杆推着，手离要去的地方还远（reach × handHookFar 以上），要去的地方是空的
   * （往墙里推是顶着，不算），肩膀到手心的直线穿过硬东西（胳膊绕过了台子边，手在台子另一面）。返回要去的地方。
   */
  private hooked(p: Player, arm: Arm): Pt | null {
    if (p.aim.x === 0 && p.aim.y === 0) return null;
    const shoulder = { x: p.body.x + arm.side * CFG.shoulderDX, y: p.body.y + CFG.shoulderDY };
    const lead = this.leadFor(p, arm);
    const want = { x: shoulder.x + (lead ? lead.dx : p.aim.x) * CFG.reach, y: shoulder.y + (lead ? lead.dy : p.aim.y) * CFG.reach };
    if (dist(arm.hand, want) < CFG.reach * CFG.handHookFar || this.insideSolid(want)) return null;
    const delta = { x: arm.hand.x - shoulder.x, y: arm.hand.y - shoulder.y };
    const len = Math.hypot(delta.x, delta.y);
    if (len < 1) return null;
    const hit = this.world.castRay(new RAPIER.Ray(shoulder, delta), 1, true, undefined, ARM_GROUPS, undefined, undefined, (col) => this.solid(col));
    // 手心贴着表面时离表面一个手的半径：直线在手心前一个手的半径以内碰到的是手底下那块，不算绕住
    return hit && hit.timeOfImpact * len > 0.5 && hit.timeOfImpact * len < len - CFG.handR ? want : null;
  }

  /**
   * 手不许卡住（12-22，Steve 第五次说「手还是会卡住」）。真人玩的局面打开（主机、编辑器试玩）；录好的回放、验收不开，照旧一字不差。
   *
   * 查出来的两个根子：
   * - 出生、回检查点时胳膊一律往外摆 55 px。墙离得近（涨潮集装箱速攀的出生点离左墙 30 px），手一上来就在墙里头，物理把它往最近的
   *   外面挤，挤到了墙底下、台子外头的夹缝里，后面每一条命都这样。现在摆不下就换个方向摆（tuckArms）。
   * - 救手的那段（hooked）认不出「刚好卡在角上」，手自己会找地方抓以后（3.0）要去的地方常在墙面上，又被它当成「顶着墙」不管，
   *   而且要推两秒。现在换一个问法：手离它该去的地方，比直着伸过去能到的地方还远得多，又不动了，那就是卡住，不管是怎么卡的。
   */
  loosen(): void {
    if (this.loose) return;
    this.loose = true;
    // 引擎走过一步，才问得到哪儿有东西：刚建好的局面先走一步（1/120 秒），人放回原地
    if (this.time === 0) {
      this.world.step();
      for (const p of this.players) {
        p.rb.setTranslation({ x: p.body.x, y: p.body.y }, true);
        p.rb.setLinvel({ x: 0, y: 0 }, true);
      }
    }
    for (const p of this.players) if (!p.dead) this.tuckArms(p);
  }

  /** 刚摆好的胳膊有哪一节在硬东西里头，就换个方向摆。 */
  private tuckArms(p: Player): void {
    p.arms.forEach((arm, k) => {
      if (arm.grip) return;
      const shoulder = { x: p.body.x + arm.side * CFG.shoulderDX, y: p.body.y + CFG.shoulderDY };
      if (!this.poseClear(chainPose(shoulder, { x: shoulder.x + arm.side * 55, y: shoulder.y - 20 }))) this.freeArm(p, k);
    });
  }

  /**
   * 升降台压下来，人在底下没处躲：以前要陷在台子里头大半秒，才被挤到上面。真人玩的局面直接站到台子上面去，像是跳上去的。
   * 手里抓着东西、被队友抓着的多等一会儿（squashHoldT，也许正往外爬），还压着就都松开再上去；上面没地方站的不管。
   */
  private hopOn(dt: number): void {
    if (!this.movers.length) return;
    for (const p of this.players) {
      const on = !p.dead && !p.done && p.itemOn !== 'freeze' ? this.movers.find(({ def }) => !def.deadly && this.sunk(p, def)) : undefined;
      const t = (this.squashed[p.id] = on ? (this.squashed[p.id] ?? 0) + dt : 0);
      const busy = p.arms.some((a) => a.grip || this.armHeld(a));
      if (!on || t < (busy ? CFG.squashHoldT : CFG.squashT)) continue;
      this.squashed[p.id] = 0;
      const at = moverAt(on.def, this.time);
      const y = this.down(p) > 0 ? at.y - CFG.bodyR - 1 : at.y + on.def.h + CFG.bodyR + 1;
      let room = true;
      this.world.intersectionsWithShape({ x: p.body.x, y }, 0, this.bodyTest, (col) => !this.solid(col) || (room = false), undefined, ARM_GROUPS);
      if (!room) continue;
      if (busy) {
        this.releaseAll(p);
        this.releaseGripsOn(p.id);
      }
      p.rb.setTranslation({ x: p.body.x, y }, true);
      p.rb.setLinvel({ x: 0, y: 0 }, true);
      this.world.propagateModifiedBodyPositionsToColliders();
      this.refreshPlayer(p);
      p.arms.forEach((arm) => this.freeNear(p, arm, { x: p.body.x + arm.side * CFG.shoulderDX, y: p.body.y + CFG.shoulderDY }));
      this.events.push({ type: 'land', player: p.id, speed: CFG.landSpeed * 1.5 });
    }
  }

  /** 会动的台子压进这个人身子里 squashDeep 以上。 */
  private sunk(p: Player, def: MoverDef): boolean {
    const at = moverAt(def, this.time);
    const dx = Math.max(at.x - p.body.x, 0, p.body.x - at.x - def.w);
    const dy = Math.max(at.y - p.body.y, 0, p.body.y - at.y - def.h);
    return Math.hypot(dx, dy) < CFG.bodyR - CFG.squashDeep;
  }

  /**
   * 引擎偶尔算炸（两只手被往两边拉得老长再松开、折着的胳膊按在地上抓）：一步里多出几千 px/s，人飞过半张地图。
   * 速度放回走这一步之前的，欠的距离它自己会一步步补上。
   */
  private tame(before: readonly Pt[]): void {
    this.players.forEach((p, i) => {
      const was = before[i];
      const v = p.rb.linvel();
      if (!was || Math.hypot(v.x, v.y) - Math.hypot(was.x, was.y) < CFG.looseJump) return;
      for (const rb of [p.rb, ...p.arms.flatMap((a) => a.segs)]) rb.setLinvel({ x: was.x, y: was.y }, true);
    });
  }

  private loosenHands(dt: number): void {
    // 穿没穿进去一秒看 30 次就够（每条胳膊三条射线）
    const look = this.looseStep++ % 4 === 0;
    for (const p of this.players) {
      if (p.dead || p.done || p.itemOn === 'freeze') continue;
      // 拉得比胳膊还长：拉得最长的那只手滑脱
      let far = CFG.looseStretch;
      let off = -1;
      p.arms.forEach((arm, k) => {
        const g = arm.grip;
        const d = g ? Math.hypot(g.x - p.body.x - arm.side * CFG.shoulderDX, g.y - p.body.y - CFG.shoulderDY) : 0;
        if (d > far) {
          far = d;
          off = k;
        }
      });
      if (off >= 0) {
        this.release(p, off);
        (p.arms[off] as Arm).slipCd = CFG.looseSlipT;
        this.events.push({ type: 'slip', player: p.id, arm: off });
      }
      p.arms.forEach((arm, k) => {
        const rel = { x: arm.hand.x - p.body.x, y: arm.hand.y - p.body.y };
        const was = this.caughtT.get(arm) ?? { still: 0, all: 0, cut: 0, at: { ...arm.hand }, rel };
        this.caughtT.set(arm, was);
        // 被队友抓着的胳膊不管：关节拉着它，硬摆回来两个人都会被弹飞
        const free = !arm.grip && !this.armHeld(arm);
        if (!free) was.cut = 0;
        else if (look) was.cut = this.pierced(arm) ? was.cut + dt * 4 : 0;
        if (was.cut >= CFG.looseCutT) {
          was.cut = was.still = was.all = 0;
          const { shoulder, want } = this.wanted(p, arm);
          this.freeArm(p, k, this.straightTo(shoulder, want));
          return;
        }
        const to = free ? this.astray(p, arm) : null;
        was.all = to ? was.all + dt : 0;
        was.still = to ? was.still + dt : 0;
        // 在世界里没挪窝，或者跟着身子一起走（身子挂在卡住的手上晃）都算没动
        if (!to || (dist(was.at, arm.hand) > CFG.looseSlide && dist(was.rel, rel) > CFG.looseSlide)) {
          was.still = 0;
          was.at = { ...arm.hand };
          was.rel = rel;
        }
        if (!to || (was.still < CFG.looseT && was.all < CFG.looseMoveT)) return;
        if (was.still < CFG.looseMoveT && !this.shutOff(p, arm, to)) return;
        was.still = was.all = 0;
        this.freeArm(p, k, to);
      });
    }
  }

  /** 这只空手该去哪：自己找的地方、摇杆指的地方，都没有就是垂着的地方。 */
  private wanted(p: Player, arm: Arm): { shoulder: Pt; want: Pt } {
    const lead = this.leadFor(p, arm);
    const aimed = p.aim.x !== 0 || p.aim.y !== 0;
    const shoulder = { x: p.body.x + arm.side * CFG.shoulderDX, y: p.body.y + CFG.shoulderDY };
    const dx = lead ? lead.dx : aimed ? p.aim.x : arm.side * CFG.restX;
    const dy = lead ? lead.dy : aimed ? p.aim.y : CFG.restY * this.down(p);
    return { shoulder, want: { x: shoulder.x + dx * CFG.reach, y: shoulder.y + dy * CFG.reach } };
  }

  /** 这只空手是不是被什么挡着去不了该去的地方（摇杆推不推都算）；是的话返回直着伸过去能到的地方。 */
  private astray(p: Player, arm: Arm): Pt | null {
    const { shoulder, want } = this.wanted(p, arm);
    const deep = this.embedDepth(arm.hand) >= CFG.handStuckDepth;
    const far = dist(arm.hand, want);
    if (!deep && far < CFG.looseFar) return null;
    const clear = this.straightTo(shoulder, want);
    return deep || (far > dist(clear, want) + CFG.looseFar && this.armTouches(arm)) ? clear : null;
  }

  /**
   * 胳膊穿在硬东西里头。抓着的时候前臂和地形不碰（关节的 setContactsEnabled(false)，整张地形是一个刚体），所以抓着薄台子的底翻上来，
   * 前臂就从台子里穿过去；一松手穿在里头，两头都被挤住，怎么推都出不来（12-22 Steve 第二张截图，后厨那关）。
   * 胳膊有 5.5 px 粗，中线平时碰不到任何东西，碰到了就是穿进去了。
   */
  private pierced(arm: Arm): boolean {
    for (let i = 1; i < arm.pts.length; i++) {
      const a = arm.pts[i - 1] as Pt;
      const b = arm.pts[i] as Pt;
      const ray = new RAPIER.Ray(a, { x: b.x - a.x, y: b.y - a.y });
      if (this.world.castRay(ray, 1, true, undefined, ARM_GROUPS, undefined, undefined, (col) => this.solid(col))) return true;
    }
    return false;
  }

  /** 手和 to 之间隔着硬东西（直着过不去），或者手跟肩膀之间隔着：自己绕不回来了。 */
  private shutOff(p: Player, arm: Arm, to: Pt): boolean {
    const shoulder = { x: p.body.x + arm.side * CFG.shoulderDX, y: p.body.y + CFG.shoulderDY };
    return dist(this.straightTo(arm.hand, to), to) > CFG.handR || dist(this.straightTo(shoulder, arm.hand), arm.hand) > CFG.handR;
  }

  /** 手从 from 直着往 want 伸，能到哪（碰到硬东西就停在它前面）。 */
  private straightTo(from: Pt, want: Pt): Pt {
    const v = { x: want.x - from.x, y: want.y - from.y };
    const hit = this.world.castShape(from, 0, v, this.handTest, 0, 1, true, undefined, ARM_GROUPS, undefined, undefined, (col) => this.solid(col));
    const k = hit ? Math.max(0, hit.time_of_impact) : 1;
    return { x: from.x + v.x * k, y: from.y + v.y * k };
  }

  /** 队友正抓着这条胳膊。 */
  private armHeld(arm: Arm): boolean {
    for (const [, e] of this.grips) if (arm.segs.includes(e.g.target)) return true;
    return false;
  }

  /** 这条胳膊有没有哪一节碰着硬东西。 */
  private armTouches(arm: Arm): boolean {
    for (const col of arm.cols) {
      let touching = false;
      this.world.contactPairsWith(col, (other) => {
        if (touching || !this.solid(other)) return;
        this.world.contactPair(col, other, (manifold) => {
          for (let i = 0; i < manifold.numContacts(); i++) if (manifold.contactDist(i) < 1.5) touching = true;
        });
      });
      if (touching) return true;
    }
    return false;
  }

  /** 卡住的胳膊摆回肩膀旁边：先试 prefer（摇杆指的地方），再试平时的样子、朝上、朝外、朝里、朝下，挑第一个整条胳膊碰不着硬东西的。 */
  private freeArm(p: Player, k: number, prefer?: Pt): void {
    const arm = p.arms[k] as Arm;
    const shoulder = { x: p.body.x + arm.side * CFG.shoulderDX, y: p.body.y + CFG.shoulderDY };
    if (this.loose) return this.freeNear(p, arm, shoulder, prefer);
    const tries: Pt[] = [
      ...(prefer ? [{ x: prefer.x - shoulder.x, y: prefer.y - shoulder.y }] : []),
      { x: arm.side * 55, y: -20 },
      { x: arm.side * 15, y: -60 },
      { x: arm.side * 60, y: 10 },
      { x: -arm.side * 35, y: -50 },
      { x: arm.side * 25, y: 55 },
    ];
    for (const d of tries) {
      const pose = chainPose(shoulder, { x: shoulder.x + d.x, y: shoulder.y + d.y });
      if (!this.poseClear(pose)) continue;
      this.setArm(arm, pose, { x: 0, y: 0 });
      return;
    }
  }

  /**
   * 真人玩的局面（loosen）里摆胳膊：手放在离 to（没给就是平时垂着的地方）最近的空地方，四种弯法都试，胳膊肘朝哪边不碰东西就朝哪边。
   * 手贴着地、贴着墙的时候只有一种弯法摆得下，少试几种就会摆到天上去，再落回来又卡住，看着一闪一闪的。
   */
  private freeNear(p: Player, arm: Arm, shoulder: Pt, to?: Pt): void {
    const goal = to ?? { x: shoulder.x + arm.side * 55, y: shoulder.y - 20 };
    const spots: Pt[] = [];
    for (const r of [84, 62, 40]) for (let a = 0; a < 12; a++) spots.push({ x: shoulder.x + Math.cos((a * Math.PI) / 6) * r, y: shoulder.y + Math.sin((a * Math.PI) / 6) * r });
    spots.sort((a, b) => dist(a, goal) - dist(b, goal));
    for (const spot of [goal, ...spots])
      for (const bend of [1, -1, 2, -2] as const) {
        const pose = chainPose(shoulder, spot, bend);
        if (!this.poseClear(pose)) continue;
        // 跟着身子一起动，不然正往下掉的人被自己的胳膊拽一下
        this.setArm(arm, pose, { x: p.body.vx, y: p.body.vy });
        // 画面照这几个点画：别画成上一步的样子；put 加一，画面就知道这是摆的，慢慢缩过去（render/arm-ease.ts）
        arm.pts = [shoulder, ...arm.segs.map((rb) => toWorld(rb, { x: CFG.segLen / 2, y: 0 }))];
        arm.put = (arm.put ?? 0) + 1;
        return;
      }
  }

  private setArm(arm: Arm, pose: { centers: Pt[]; angles: number[]; end: Pt }, v: Pt): void {
    arm.segs.forEach((rb, s) => {
      const c = pose.centers[s] as Pt;
      rb.setTranslation({ x: c.x, y: c.y }, true);
      rb.setRotation(pose.angles[s] as number, true);
      rb.setLinvel(v, true);
      rb.setAngvel(0, true);
    });
    this.world.propagateModifiedBodyPositionsToColliders();
    arm.hand = { ...pose.end };
  }

  /** 胳膊碰的那些硬东西（地形、会动的东西、物件；关掉的、别人的身体胳膊、绳子不算）。 */
  private solid(col: Col): boolean {
    if (!col.isEnabled() || col.isSensor()) return false;
    const info = this.info.get(col.handle);
    return !!info && info.kind !== 'player' && info.kind !== 'rope' && info.kind !== 'noodle';
  }

  /** 这一点在硬东西里头多深（离最近的表面几 px）；不在里头是 0。 */
  private embedDepth(pt: Pt): number {
    let depth = 0;
    this.world.intersectionsWithPoint(
      pt,
      (col) => {
        if (!this.solid(col)) return true;
        const proj = col.projectPoint(pt, false);
        if (proj) depth = Math.max(depth, dist(proj.point, pt));
        return true;
      },
      undefined,
      ARM_GROUPS,
    );
    return depth;
  }

  /** 这一点在不在硬东西里头。 */
  private insideSolid(pt: Pt): boolean {
    let inside = false;
    this.world.intersectionsWithPoint(
      pt,
      (col) => {
        if (!this.solid(col)) return true;
        inside = true;
        return false;
      },
      undefined,
      ARM_GROUPS,
    );
    return inside;
  }

  /** 照这个样子摆胳膊，三节和手（各缩小 2 px）都碰不着硬东西。 */
  private poseClear(pose: { centers: Pt[]; angles: number[]; end: Pt }): boolean {
    const hits = (at: Pt, rot: number, shape: RAPIER.Shape): boolean => {
      let hit = false;
      this.world.intersectionsWithShape(
        at,
        rot,
        shape,
        (o) => {
          if (!this.solid(o)) return true;
          hit = true;
          return false;
        },
        undefined,
        ARM_GROUPS,
      );
      return hit;
    };
    // 每节的胶囊在节的刚体上转了 90°（沿着节的方向）
    if (pose.centers.some((c, s) => hits(c, (pose.angles[s] as number) + Math.PI / 2, this.segTest))) return false;
    return !hits(pose.end, 0, this.handTest);
  }

  /**
   * 定时塌的东西到点了：关掉碰撞体，松开抓着它的手（站在上面的自然掉下去）。
   * 会塌的台子（A12）：有人站上去或抓住才开始倒数；塌了过 regrow 秒长回来（那时有人压在那里就再等等）。
   */
  private tickCrumbles(): void {
    for (const c of this.crumbles) {
      if (c.touch !== undefined && c.rect) {
        const r = c.rect;
        if (c.gone) {
          if (this.time < (c.goneAt ?? 0) + (c.regrow ?? CFG.crumbleRegrow)) continue;
          if (this.players.some((p) => !p.dead && circleHitsRect(p.body, CFG.bodyR + 2, r))) continue;
          c.gone = false;
          c.until = Infinity;
          for (const col of c.cols) col.setEnabled(true);
          this.events.push({ type: 'regrow', x: r.x, y: r.y, w: r.w, h: r.h });
          continue;
        }
        if (c.until === Infinity && this.touching(r)) {
          c.until = this.time + c.touch;
          this.events.push({ type: 'creak', x: r.x, y: r.y, w: r.w, h: r.h });
        }
      }
      if (c.gone || this.time < c.until) continue;
      c.gone = true;
      c.goneAt = this.time;
      for (const col of c.cols) col.setEnabled(false);
      for (const [, entry] of [...this.grips]) {
        const on = c.rb ? entry.g.target === c.rb : entry.g.kind === 'terrain' && entry.g.rect === c.rect;
        const holder = this.players[entry.player];
        if (on && holder) this.release(holder, entry.arm);
      }
      const b = c.box();
      this.events.push({ type: 'crumble', x: b.x, y: b.y, w: b.w, h: b.h });
    }
  }

  /** 有没有人站在这块台子上，或者手抓着它（会塌的台子从这时开始倒数）。 */
  private touching(r: Rect): boolean {
    for (const p of this.players) {
      if (p.dead) continue;
      if (p.arms.some((a) => a.grip?.kind === 'terrain' && a.grip.rect === r)) return true;
      const feet = p.body.y + CFG.bodyR;
      if (p.ground && feet >= r.y - 10 && feet <= r.y + 12 && p.body.x >= r.x - CFG.bodyR * 0.5 && p.body.x <= r.x + r.w + CFG.bodyR * 0.5) return true;
    }
    return false;
  }

  /** 比谁先分队时这个人在哪一队（各跑各的时每人自己一队）。 */
  private teamOf(i: number): number {
    return this.rules.teams ? (this.rules.teams[i] ?? i % 2) : i;
  }

  /** 这一局里能不能自己回检查点：场地类玩法没有检查点，坐不住摔了就出局。 */
  get canBack(): boolean {
    return !this.level.arena && this.rules.mode !== 'last' && this.rules.mode !== 'gold' && this.rules.mode !== 'rain';
  }

  /**
   * 自己回检查点（3.0）：卡住了，或者掉到下面几层又没摔死（汤圆填渠掉进升降井，得从头爬上来）。和摔了一样：算一次，
   * 一秒后在检查点复活；是自己要回的，不算松手的队友害的。
   */
  back(i: number): boolean {
    const p = this.players[i];
    if (!p || p.dead || p.done || this.won || !this.canBack) return false;
    // 下一步里再回（暂停着的时候按的，事件要等步子走起来才有人听）
    p.pendingAct = 'back';
    return true;
  }

  private goBack(p: Player): void {
    if (p.dead || p.done || !this.canBack) return;
    p.heldBy = null;
    this.events.push({ type: 'stuck', player: p.id, x: p.body.x, y: p.body.y });
    this.kill(p, 'fall', { x: p.body.x, y: p.body.y });
  }

  /** 手柄的偶发动作：召唤 = 摔死还没复活的队友立刻从你身上掉出来。 */
  private acts(): void {
    for (const p of this.players) {
      const act = p.pendingAct;
      p.pendingAct = null;
      if (act === 'back') this.goBack(p);
      if (!act || p.dead || p.done || act !== 'summon') continue;
      // 坐不住摔了就出局；比谁先各跑各的没有队友可以拉
      if (this.rules.mode === 'last' || this.rules.mode === 'gold' || this.rules.mode === 'rain' || (this.rules.mode === 'race' && !this.rules.teams)) continue;
      const who: number[] = [];
      for (const q of this.players) {
        if (!q.dead || q.done) continue;
        if (this.rules.mode === 'race' && this.teamOf(q.id) !== this.teamOf(p.id)) continue;
        this.pushTide(p.body.y - CFG.bodyR * 2);
        this.teleport(q.id, p.body.x, p.body.y - CFG.bodyR * 2);
        q.face = 'idle';
        who.push(q.id);
        this.events.push({ type: 'respawn', player: q.id, summoned: true });
      }
      if (who.length) this.events.push({ type: 'summon', player: p.id, who });
    }
  }

  /**
   * 谁的拉力算数。拉身体的力只加在身体上，没有反作用力：抓着地形时地形扛着，没事。可抓着的是一个悬空的队友、两个人都没
   * 连到实在的地方时，这股力就是凭空推着两个人走：两个人互相抓着推摇杆往上，或者一个先往上一窜、另一个抓住他再往上拽、
   * 再换过来，一秒一千多 px 一直往天上飞。所以没连上的人往上快过 CFG.airPullRise，或者离开实在的地方超过
   * CFG.airPullTime 秒，拉力就不算了，直到又连到实在的地方：最多一起蹦一下，飞不上天。
   * 实在的地方：自己站在地上，抓着地形、绳子、跷跷板或箱子，比谁先到了终点钉在那里；抓着这样的人也算连上了。
   * 两个门槛放在录好的回放之外（12 关里没连上还在拽队友的时候，最久离地 0.92 秒、最快往上 538 px/s，都在 van-10），
   * 所以回放和以前一模一样。
   */
  private pullCounts(dt: number): boolean[] {
    const ok = this.players.map((p) => {
      if (p.dead) return false;
      // 冻住的人钉在原地，和站在地上一样实在（抓着他的人也算连上了）
      if (p.done || p.ground || p.itemOn === 'freeze') return true;
      // 抓着会动的物件（箱子、托盘、元宝）：物件得靠在实在的东西上才算（端着托盘悬在空中往上推，不能把自己推上天）
      return p.arms.some((a) => a.grip !== null && a.grip.kind !== 'player' && (a.grip.kind !== 'prop' || this.propRests(a.grip.prop ?? -1)) && this.craftRests(a.grip));
    });
    // 抓着已经连上的人也算连上；最多 6 个人，转几圈就定了
    for (let changed = true; changed; ) {
      changed = false;
      this.players.forEach((p, i) => {
        if (ok[i] || p.dead) return;
        if (p.arms.some((a) => a.grip?.kind === 'player' && a.grip.player !== undefined && ok[a.grip.player])) {
          ok[i] = true;
          changed = true;
        }
      });
      // v2 的手腕关节可以由上面的人抓下面的人：支点沿实际关节双向传递。
      // 旧关仍按原来的抓握方向传播，保证回放逐步一致。
      if (this.level.v2) {
        for (const [, e] of this.grips) {
          const other = e.g.player;
          if (other === undefined || this.players[e.player]?.dead || this.players[other]?.dead) continue;
          if (ok[e.player] && !ok[other]) { ok[other] = true; changed = true; }
          if (ok[other] && !ok[e.player]) { ok[e.player] = true; changed = true; }
        }
      }
    }
    return this.players.map((p, i) => {
      if (ok[i] || p.dead) {
        this.offSolid[i] = 0;
        this.airCut[i] = false;
        return true;
      }
      this.offSolid[i] = (this.offSolid[i] ?? 0) + dt;
      if (p.body.vy < -CFG.airPullRise || (this.offSolid[i] ?? 0) > CFG.airPullTime) this.airCut[i] = true;
      return !this.airCut[i];
    });
  }

  /**
   * 这个物件靠在实在的东西上没有：跷跷板钉在轴上，算；箱子、托盘、元宝要贴着地形或别的物件（不算人）。
   * 拉力只推身体，物件自己悬在空中时拽着它往上推就是凭空往上飞（和两个人在空中互相抓着一样，#435）。
   */
  private propRests(i: number): boolean {
    const prop = this.props[i];
    if (!prop) return false;
    if (prop.kind === 'seesaw') return true;
    const col = prop.rb.collider(0);
    let rests = false;
    this.world.contactPairsWith(col, (other) => {
      if (rests) return;
      const info = this.info.get(other.handle);
      if (!info || info.kind === 'player') return;
      this.world.contactPair(col, other, (manifold) => {
        for (let k = 0; k < manifold.numContacts(); k++) if (manifold.contactDist(k) < 1.5) rests = true;
      });
    });
    return rests;
  }

  /** 一步里的操作：挂着时对身体施力，没抓着的手伸向摇杆方向。 */
  private control(p: Player, pulls: boolean): void {
    const body = p.rb;
    body.resetForces(false);
    const aimed = p.aim.x !== 0 || p.aim.y !== 0;
    const gripping = p.arms.filter((a) => a.grip);
    // 失重区里没抓东西：阻尼大一点（慢慢停下来），摇杆往那边轻轻喷气，喷到 floatMax 就不再加
    const hangingDamp = this.level.v2 && gripping.some((a) => a.grip?.kind === 'player') && this.chainSupported(this.chainMembers(p.id)) ? CFG.chainHangDamp : CFG.hangDamp;
    body.setLinearDamping(p.floating && !gripping.length ? CFG.floatDamp : gripping.length && !p.ground ? hangingDamp : CFG.bodyDamp);
    if (p.floating && !gripping.length && aimed) {
      const v = body.linvel();
      const mag = Math.hypot(p.aim.x, p.aim.y) || 1;
      if ((v.x * p.aim.x + v.y * p.aim.y) / mag < CFG.floatMax) body.addForce({ x: CFG.bodyMass * CFG.floatThrust * p.aim.x, y: CFG.bodyMass * CFG.floatThrust * p.aim.y }, true);
    }
    p.bodyCol.setFriction(gripping.length && aimed ? CFG.bodyFrictionPulling : CFG.bodyFriction);
    if (gripping.length && aimed && pulls) {
      // 挂着时摇杆指「身体想去哪」，不是「手指哪」：往上推翻上去，左右推是荡。
      let tx = 0;
      let ty = 0;
      for (const arm of gripping) {
        tx += arm.hand.x + p.aim.x * CFG.pullReach - arm.side * CFG.shoulderDX;
        ty += arm.hand.y + p.aim.y * CFG.pullReach - CFG.shoulderDY;
      }
      tx /= gripping.length;
      ty /= gripping.length;
      const t = body.translation();
      const kx = p.ground ? CFG.pullKxGround : CFG.pullKx;
      const boost = p.ground ? CFG.swingBoostGround : CFG.swingBoost;
      const keep = this.live ? this.carryKeep(p, gripping) : 1;
      body.addForce(
        {
          x: CFG.bodyMass * (kx * (tx - t.x) + boost * p.aim.x) * keep,
          y: CFG.bodyMass * (CFG.pullK * (ty - t.y)) * keep,
        },
        true,
      );
    }
    const t = body.translation();
    const armMass = CFG.armSegs * CFG.segMass + CFG.handMass;
    for (const arm of p.arms) {
      const seg0 = arm.segs[0] as RB;
      const last = arm.segs[CFG.armSegs - 1] as RB;
      for (const rb of arm.segs) {
        rb.resetForces(false);
        rb.resetTorques(false);
      }
      if (arm.grip) {
        // 抓着的手：肩电机关掉，让拉力顺着关节传到身体
        arm.shoulder.configureMotorVelocity(0, 0);
        continue;
      }
      const sx = t.x + arm.side * CFG.shoulderDX;
      const sy = t.y + CFG.shoulderDY;
      const lead = this.leadFor(p, arm);
      const dx = lead ? lead.dx : aimed ? p.aim.x : arm.side * CFG.restX;
      const dy = lead ? lead.dy : aimed ? p.aim.y : CFG.restY * this.down(p);
      // 手的弹簧：手心朝「肩 + 摇杆 × reach」
      const hx = sx + dx * CFG.reach;
      const hy = sy + dy * CFG.reach;
      const k = CFG.reachK * armMass;
      const fx = k * (hx - arm.hand.x);
      const fy = k * (hy - arm.hand.y);
      last.addForceAtPoint({ x: fx, y: fy }, arm.hand, true);
      // 失重区（太空站）：伸手的力反过来加在身体上（不然光挥胳膊人就飘走了）；有重力的地方照旧
      if (p.floating) body.addForce({ x: -fx, y: -fy }, true);
      // 肩电机：上臂指向摇杆方向
      const target = Math.atan2(dy, dx);
      const err = wrapAngle(target - seg0.rotation());
      arm.shoulder.configureMotorVelocity(clamp(CFG.shoulderGain * err, -CFG.shoulderMaxVel, CFG.shoulderMaxVel), CFG.shoulderDamping);
    }
  }

  // ---------------------------------------------------------------- 真人在玩（3.0）

  /** 手里只有轻东西（钥匙、灯笼、托盘、元宝、面粉）时拉力还剩几成：往摇杆那边已经有 carryMax 那么快就不再加。 */
  private carryKeep(p: Player, gripping: readonly Arm[]): number {
    const light = (a: Arm): boolean => {
      const kind = a.grip?.kind === 'prop' ? this.props[a.grip.prop ?? -1]?.kind : undefined;
      return kind === 'key' || kind === 'lantern' || kind === 'tray' || kind === 'ingot' || kind === 'flour';
    };
    if (!gripping.every(light)) return 1;
    const v = p.rb.linvel();
    const along = (v.x * p.aim.x + v.y * p.aim.y) / (Math.hypot(p.aim.x, p.aim.y) || 1);
    return clamp((CFG.carryMax - along) / CFG.carryFade, 0, 1);
  }

  /** 这只空手这会儿该往哪伸：按住抓键、附近有够得着的才有，不然照摇杆。 */
  private leadFor(p: Player, arm: Arm): Lead | null {
    if (!this.live) return null;
    const k = arm.side < 0 ? 0 : 1;
    return p.grab[k] ? (this.leads[p.id]?.[k] ?? null) : null;
  }

  /** 每 4 步（一秒 30 次）给每只空手重新找一遍；刚按下去的那只手马上找。 */
  private tickLeads(): void {
    const due = this.leadStep++ % 4 === 0;
    for (const p of this.players) {
      const mine = (this.leads[p.id] ??= [null, null]);
      for (const k of [0, 1] as const) {
        const arm = p.arms[k];
        if (p.dead || p.done || arm.grip || arm.slipCd > 0 || p.itemOn === 'freeze') mine[k] = null;
        else if (due) mine[k] = this.seek(p, k);
      }
    }
  }

  /**
   * 在摇杆方向两边一点点张开角度，从肩膀往外看，第一个看得见、够得着、能抓的就是它。
   * 张开多少：站着 78 度（往右推，手要能够到脚前面的地），悬空 54 度，另一只手抓着的时候 48 度（挂着时伸手要准，偏太多会抓到别处去）。
   * 一样偏的时候，站着先看下面，悬空先看上面。队友只在 24 度以内才算（要抓地的时候别抓到旁边的人）。
   * 站着往上推的时候脚底下这块地不算（12-22 的截图：摇杆推右上，右手的记号落在台子右头的地面上，一按就往下抓）。
   */
  private seek(p: Player, k: 0 | 1): Lead | null {
    const arm = p.arms[k];
    const shoulder = { x: p.body.x + arm.side * CFG.shoulderDX, y: p.body.y + CFG.shoulderDY };
    const down = this.down(p);
    const aimed = p.aim.x !== 0 || p.aim.y !== 0;
    const base = aimed ? Math.atan2(p.aim.y, p.aim.x) : Math.atan2(CFG.restY * down, arm.side * CFG.restX);
    const holding = p.arms.some((a) => a.grip);
    const limit = holding && !p.ground ? CFG.leadHang : p.ground ? CFG.leadGround : CFG.leadAir;
    // 往哪边偏先看：站着往下，悬空往上（屏幕坐标 y 朝下；摇杆朝左时角度增加是往上）
    const wantDown = p.ground ? down : -down;
    const first = Math.cos(base) >= 0 ? wantDown : -wantDown;
    const lead = (angle: number, d: number): Lead => {
      const m = Math.max(CFG.leadMin, Math.min(1, d / CFG.reach));
      const cx = Math.cos(angle);
      const cy = Math.sin(angle);
      return { x: shoulder.x + cx * d, y: shoulder.y + cy * d, dx: cx * m, dy: cy * m };
    };
    // 绳子细，一条条看容易从缝里漏过去：直接量每个点
    let rope: { off: number; angle: number; d: number } | null = null;
    for (const r of [...this.ropes, ...this.noodles]) {
      for (const q of r.pts) {
        const d = dist(q, shoulder);
        if (d > CFG.leadFar || d < 1) continue;
        const angle = Math.atan2(q.y - shoulder.y, q.x - shoulder.x);
        const off = Math.abs(wrapAngle(angle - base));
        if (off <= limit && (!rope || off < rope.off)) rope = { off, angle, d };
      }
    }
    const climbing = p.ground && Math.sin(base) * down < -CFG.leadUp;
    for (let off = 0; off <= limit + 1e-6; off += CFG.leadStep) {
      if (rope && rope.off <= off) return lead(rope.angle, rope.d);
      for (const s of off === 0 ? [1] : [first, -first]) {
        const angle = base + s * off;
        const dir = { x: Math.cos(angle), y: Math.sin(angle) };
        const hit = this.world.castRay(new RAPIER.Ray(shoulder, dir), CFG.leadFar, true, undefined, undefined, undefined, undefined, (col) => this.touchable(col, p.id));
        if (hit && climbing && (shoulder.y + dir.y * hit.timeOfImpact - p.body.y) * down > CFG.bodyR - 4) continue;
        // 摇杆没指着的地方，路上有要命的东西就不带过去（碰到手也算）
        if (hit && this.grabbable(hit.collider, off) && (off === 0 || !this.risky(shoulder, dir, hit.timeOfImpact))) return lead(angle, hit.timeOfImpact);
      }
    }
    return rope ? lead(rope.angle, rope.d) : null;
  }

  /** 从肩膀看出去挡得住视线的：开着的、实心的东西，和别人的身体、胳膊（自己的不算）。 */
  private touchable(col: Col, me: number): boolean {
    if (!col.isEnabled() || col.isSensor()) return false;
    const info = this.info.get(col.handle);
    return !!info && !(info.kind === 'player' && (info.player === me || !!this.players[info.player]?.dead));
  }

  /** 手从 from 往 dir 伸 d 那么长，会不会蹭到尖刺、烫的、带电的（不会动的那些；会动的一直在变，留给玩家自己看）。 */
  private risky(from: Pt, dir: Pt, d: number): boolean {
    const hz = this.level.hazards;
    if (!hz?.length) return false;
    for (let s = 0; s <= d; s += 12) {
      const at = { x: from.x + dir.x * s, y: from.y + dir.y * s };
      if (hz.some((h) => circleHitsRect(at, CFG.handR + 6, h))) return true;
    }
    return false;
  }

  /** 看见的这个能不能抓；off 是偏了摇杆多少弧度。 */
  private grabbable(col: Col, off: number): boolean {
    const info = this.info.get(col.handle);
    if (!info) return false;
    if (info.kind === 'terrain') return info.rect.grab !== false;
    if (info.kind === 'moving') return !info.deadly && !info.noGrab;
    if (info.kind === 'player') return off <= CFG.leadMate;
    return true;
  }

  // ---------------------------------------------------------------- 抓与放

  private tryGrab(p: Player, k: number): void {
    const arm = p.arms[k] as Arm;
    const h = arm.hand;
    let best: { col: Col; point: Pt; d: number; info: ColInfo } | null = null;
    // 长辈小孩模式（11-26）抓的范围大一点
    const reach = p.assist ? GRAB_R + CFG.assistReach : GRAB_R;
    this.world.intersectionsWithShape(h, 0, p.assist ? this.grabShapeEasy : this.grabShape, (col) => {
      const info = this.info.get(col.handle);
      // 关掉的碰撞体（消失中的饼干）这一步查询还查得到，自己跳过
      if (!info || !col.isEnabled()) return true;
      // A flour bag occupies one hand, just like required cargo.
      if (info.kind === 'prop' && this.props[info.prop]?.kind === 'flour' && p.arms.some((a) => a.grip?.kind === 'prop' && a.grip.prop === info.prop)) return true;
      // A level ingot occupies one hand, never both hands of the same player.
      if (info.kind === 'prop' && info.prop === this.cargo?.prop && p.arms.some((a) => a.grip?.kind === 'prop' && a.grip.prop === info.prop)) return true;
      if (info.kind === 'player') {
        const other = this.players[info.player];
        if (info.player === p.id || !other || other.dead) return true;
      }
      if (info.kind === 'terrain' && info.rect.grab === false) return true;
      if (info.kind === 'moving' && (info.deadly || info.noGrab)) return true;
      const proj = col.projectPoint(h, true);
      if (!proj) return true;
      const d = proj.isInside ? 0 : dist(proj.point, h);
      const score = d - (this.level.v2 && info.kind === 'player' && info.part === 'hand' ? 0.01 : 0) - (info.kind === 'moving' && info.craft !== undefined ? 0.02 : 0);
      if (d <= reach && (!best || score < best.d)) best = { col, point: { x: proj.point.x, y: proj.point.y }, d: score, info };
      return true;
    });
    if (!best) return;
    const { col, point, info } = best as { col: Col; point: Pt; d: number; info: ColInfo };
    const target = col.parent();
    if (!target) return;
    // 手掌与最后一节胳膊共用刚体，但手拉手的锚点必须落在手心，不能退回上臂或身体。
    const hand = this.level.v2 && info.kind === 'player' && info.part === 'hand' ? info.arm : undefined;
    if (hand !== undefined && info.kind === 'player') {
      const palm = this.players[info.player]!.arms[hand]!.hand;
      point.x = palm.x;
      point.y = palm.y;
    }
    const local = toLocal(target, point);
    const last = arm.segs[CFG.armSegs - 1] as RB;
    const joint = this.world.createImpulseJoint(
      RAPIER.JointData.revolute({ x: CFG.segLen / 2, y: 0 }, local),
      last,
      target,
      true,
    );
    joint.setContactsEnabled(false);
    const tether = this.world.createImpulseJoint(RAPIER.JointData.rope(TETHER_LEN, { x: 0, y: 0 }, local), p.rb, target, true);
    const kind: GripKind = info.kind === 'spring' || info.kind === 'moving' ? 'terrain' : info.kind === 'noodle' ? 'rope' : info.kind;
    const grip: GripInternal = {
      kind,
      x: point.x,
      y: point.y,
      t: 0,
      joint,
      tether,
      target,
      local,
    };
    if (info.kind === 'terrain' || info.kind === 'spring') grip.rect = info.rect;
    if (info.kind === 'terrain' && info.rect.slip !== undefined) grip.max = info.rect.slip;
    if (info.kind === 'player') grip.player = info.player;
    if (hand !== undefined) grip.hand = hand;
    if (info.kind === 'rope') grip.rope = info.rope;
    if (info.kind === 'noodle') grip.noodle = this.noodles.find((n) => n.id === info.noodle)?.owner;
    if (info.kind === 'prop') grip.prop = info.prop;
    if (info.kind === 'moving' && info.craft !== undefined) {
      grip.craft = info.craft;
      grip.handle = info.handle;
    }
    arm.grip = grip;
    this.grips.set(joint, { player: p.id, arm: k, g: grip });
    p.grabs++;
    p.heldBy = null;
    this.events.push({ type: 'grab', player: p.id, kind, x: point.x, y: point.y });
    if (info.kind === 'terrain' && this.flipRects.includes(info.rect)) this.flipSwitch();
  }

  /**
   * 手酸（A11，中等和困难）：挂着会累，一只手比两只手累得快，身上每挂一个人再累一截；
   * 站在东西上（或在失重区里飘着）回得快，悬空又没抓东西回得慢；力气用完两只手都滑脱，一会儿抓不了。
   * 冻住（速冻）的人手也冻住了，不算累。
   */
  private tickStamina(dt: number): void {
    const hard = this.rules.stamina === 'hard';
    const two = hard ? CFG.staminaTwoHard : CFG.staminaTwoMedium;
    const one = hard ? CFG.staminaOneHard : CFG.staminaOneMedium;
    const rest = 1 / (hard ? CFG.staminaRestHard : CFG.staminaRestMedium);
    // 谁身上挂着几个人（直接抓着他的，一个人两只手都抓着也只算一个）
    const load = new Map<number, Set<number>>();
    const addLoad = (on: number, who: number): void => {
      let set = load.get(on);
      if (!set) load.set(on, (set = new Set()));
      set.add(who);
    };
    const supported = (id: number): boolean => {
      const q = this.players[id]!;
      return q.floating || q.done || q.itemOn === 'freeze' || this.chainSupported(new Set([id]));
    };
    for (const [, e] of this.grips) {
      const on = e.g.player;
      if (on === undefined || on === e.player) continue;
      if (!this.level.v2) addLoad(on, e.player);
      else {
        // v2 的承重沿实际关节双向计算：上方抓住下方的空手也在挂人。
        // 自己已经站稳或抓住环境的队友不算挂在别人身上的负载。
        if (!supported(e.player)) addLoad(on, e.player);
        if (!supported(on)) addLoad(e.player, on);
      }
    }
    for (const p of this.players) {
      if (p.dead || p.done || p.itemOn === 'freeze') continue;
      // 长辈小孩模式（11-26）不会手酸
      if (p.assist) {
        p.stamina = 1;
        continue;
      }
      const hands = p.arms.reduce((n, a) => n + (a.grip ? 1 : 0), 0);
      if (p.ground || p.floating || hands === 0) {
        p.stamina = Math.min(1, p.stamina + (p.ground || p.floating ? rest : CFG.staminaAir) * dt);
        continue;
      }
      // v2 抓队友本身不耗力；混合抓握只计算抓环境的手，不让一只手抓墙一只手抓人冒充双锚点。
      const workingHands = this.level.v2 ? p.arms.filter((a) => a.grip && a.grip.kind !== 'player').length : hands;
      if (workingHands === 0) continue;
      const twoStatic = this.level.v2 && p.arms.every((a) => {
        const g = a.grip as GripInternal | null;
        return g?.kind === 'terrain' && g.target.isFixed();
      });
      const heavy = 1 + (twoStatic ? CFG.staminaStaticLoad : CFG.staminaLoad) * (load.get(p.id)?.size ?? 0);
      p.stamina = Math.max(0, p.stamina - (dt / (workingHands >= 2 ? two : one)) * heavy);
      if (p.stamina > 0) continue;
      p.arms.forEach((arm, k) => {
        if (!arm.grip) return;
        this.release(p, k);
        arm.slipCd = CFG.staminaCooldown;
        this.events.push({ type: 'slip', player: p.id, arm: k });
      });
      this.events.push({ type: 'tired', player: p.id });
    }
  }

  /** 无向连通分量：别人抓自己的手也算，环和双手重复抓同一人都只数一次。 */
  private chainMembers(id: number, excluding?: GripInternal): Set<number> {
    const members = new Set([id]);
    for (let changed = true; changed;) {
      changed = false;
      for (const [, e] of this.grips) {
        if (e.g === excluding) continue;
        const other = e.g.player;
        if (other === undefined || this.players[e.player]?.dead || this.players[other]?.dead) continue;
        if (!members.has(e.player) && !members.has(other)) continue;
        for (const i of [e.player, other]) if (!members.has(i)) { members.add(i); changed = true; }
      }
    }
    return members;
  }

  /** 人链连到了环境支点（不能靠悬空互抓刷出冲量）。 */
  private chainSupported(members: Set<number>, excluding?: GripInternal): boolean {
    return [...members].some((i) => {
      const q = this.players[i]!;
      return q.ground || q.arms.some((a) => a.grip && a.grip !== excluding && a.grip.kind !== 'player' && (a.grip.kind !== 'prop' || this.propRests(a.grip.prop ?? -1)) && this.craftRests(a.grip));
    });
  }

  private whip(p: Player, g: GripInternal): void {
    if (!this.level.v2 || p.dead || p.arms.filter((a) => a.grip).length !== 1) return;
    // 互相抓同一只手或环上的一条边松开后可能仍被支点吊着，不能反复抓放刷甩力。
    if (!p.ground && this.chainSupported(this.chainMembers(p.id, g), g)) return;
    const members = this.chainMembers(p.id);
    const links = !p.ground && this.chainSupported(members) ? members.size - 1 : 0;
    const b = p.rb.translation();
    const r = { x: b.x - g.x, y: b.y - g.y };
    const len = Math.hypot(r.x, r.y);
    if (len < 1) return;
    const tangent = { x: -r.y / len, y: r.x / len };
    const v = p.rb.linvel();
    const along = v.x * tangent.x + v.y * tangent.y;
    const boost = Math.abs(along) < 50 ? 0 : Math.sign(along) * CFG.chainWhipBoost * links;
    const next = { x: v.x + tangent.x * boost, y: v.y + tangent.y * boost };
    const limit = links === 0 ? CFG.soloReleaseSpeed : Math.min(CFG.maxChainBoost, CFG.chainReleaseSpeed + CFG.chainWhipBoost * links);
    const scale = Math.min(1, limit / Math.hypot(next.x, next.y));
    // 给胳膊同样的速度增量，避免下一步的关节求解立即吃掉身体的甩力。
    const dv = { x: next.x * scale - v.x, y: next.y * scale - v.y };
    for (const rb of [p.rb, ...p.arms.flatMap((a) => a.segs)]) {
      const rv = rb.linvel();
      rb.setLinvel({ x: rv.x + dv.x, y: rv.y + dv.y }, true);
    }
  }

  private release(p: Player, k: number, voluntary = false): void {
    const arm = p.arms[k] as Arm;
    const g = arm.grip as GripInternal | null;
    if (!g) return;
    if (voluntary) this.whip(p, g);
    this.world.removeImpulseJoint(g.joint, true);
    this.world.removeImpulseJoint(g.tether, true);
    this.grips.delete(g.joint);
    arm.grip = null;
    if (g.kind === 'prop') {
      const f = this.flour.find((f) => f.prop === g.prop);
      if (f) f.thrown = true;
    }
    arm.auto = false;
    // 松开的是队友，而队友此刻悬空又没抓着别的：记下来，几秒内摔死就是背叛
    if (g.kind === 'player' && g.player !== undefined && !p.dead) {
      const victim = this.players[g.player];
      if (victim && !victim.dead && !victim.ground && !victim.arms.some((a) => a.grip)) victim.heldBy = { by: p.id, t: this.time };
    }
    this.events.push({ type: 'release', player: p.id, kind: g.kind, x: g.x, y: g.y });
  }

  private releaseAll(p: Player): void {
    p.arms.forEach((arm, k) => {
      if (arm.grip) this.release(p, k);
    });
  }

  /** 松开所有抓着第 id 号玩家的手。 */
  private releaseGripsOn(id: number): void {
    for (const [, entry] of [...this.grips]) {
      if (entry.g.kind === 'player' && entry.g.player === id) {
        const holder = this.players[entry.player];
        if (holder) this.release(holder, entry.arm);
      }
    }
  }

  // ---------------------------------------------------------------- 状态刷新

  private refreshPlayer(p: Player): void {
    const t = p.rb.translation();
    const v = p.rb.linvel();
    p.body.x = t.x;
    p.body.y = t.y;
    p.body.vx = v.x;
    p.body.vy = v.y;
    for (const arm of p.arms) {
      const pts: Pt[] = [{ x: t.x + arm.side * CFG.shoulderDX, y: t.y + CFG.shoulderDY }];
      for (const rb of arm.segs) pts.push(toWorld(rb, { x: CFG.segLen / 2, y: 0 }));
      arm.pts = pts;
      const hand = pts[pts.length - 1] as Pt;
      arm.hand.x = hand.x;
      arm.hand.y = hand.y;
      const g = arm.grip as GripInternal | null;
      if (g) {
        const w = toWorld(g.target, g.local);
        g.x = w.x;
        g.y = w.y;
      }
    }
    // 地面：身体和某个碰撞体的接触法线朝上
    p.ground = false;
    let springHit = -1;
    this.world.contactPairsWith(p.bodyCol, (other) => {
      if (p.ground && springHit >= 0) return;
      this.world.contactPair(p.bodyCol, other, (manifold, flipped) => {
        if (manifold.numContacts() === 0) return;
        let close = false;
        for (let i = 0; i < manifold.numContacts(); i++) if (manifold.contactDist(i) < 1.5) close = true;
        if (!close) return;
        const n = manifold.normal();
        const ny = flipped ? -n.y : n.y;
        // 法线从身体指向对方：对方在身体下面时 y 为正（y 向下）；反重力区（C31）里按那里的重力方向算
        if (ny * this.down(p) > 0.5) {
          p.ground = true;
          const info = this.info.get(other.handle);
          if (info?.kind === 'spring') springHit = info.spring;
        }
      });
    });
    // 弹簧蜡烛：身体压在顶上就弹起来（冷却里不重复弹）
    if (springHit >= 0 && !p.dead && p.springCd <= 0) {
      const s = this.springs[springHit];
      if (s) {
        // 整个人一起弹：身体和两条胳膊都给同样的向上速度，不然胳膊的阻尼会把身体拽住
        const launch = CFG.springLaunch * s.power;
        p.rb.setLinvel({ x: p.body.vx, y: 0 }, true);
        p.rb.applyImpulse({ x: 0, y: -p.rb.mass() * launch }, true);
        for (const arm of p.arms) for (const rb of arm.segs) rb.applyImpulse({ x: 0, y: -rb.mass() * launch }, true);
        p.springCd = CFG.springCooldown;
        s.hit = 0;
        this.events.push({ type: 'bounce', player: p.id, spring: springHit });
      }
    }
  }

  private refreshRope(rope: Rope | Noodle): void {
    const pts: Pt[] = [{ ...rope.anchor }];
    for (const rb of rope.links) pts.push(toWorld(rb, { x: 0, y: rope.segLen / 2 }));
    rope.pts = pts;
    const end = pts[pts.length - 1] as Pt;
    rope.handle.x = end.x;
    rope.handle.y = end.y;
  }

  /** 红包（A9b）：活着的人身体或手心碰到就算拿到（只读位置，不影响物理）。 */
  private pickEnvelopes(): void {
    this.envelopes.forEach((e, k) => {
      if (e.got) return;
      for (const p of this.players) {
        if (p.dead) continue;
        const near = (q: Pt, r: number): boolean => Math.hypot(q.x - e.x, q.y - e.y) <= r + CFG.envelopeR;
        if (near(p.body, CFG.bodyR) || p.arms.some((a) => near(a.hand, CFG.handR))) {
          e.got = true;
          this.events.push({ type: 'envelope', index: k, player: p.id, x: e.x, y: e.y });
          return;
        }
      }
    });
  }

  // ---------------------------------------------------------------- 道具（A9）

  /** 每步：冷却往下走，起作用的道具到点就完，按了道具键的用掉，拉面到点就断。 */
  private tickItems(dt: number): void {
    for (const p of this.players) {
      if (p.itemCd > 0) p.itemCd = Math.max(0, p.itemCd - dt);
      if (p.itemOn) {
        p.itemLeft -= dt;
        if (p.itemLeft <= 0) this.endItem(p, true);
      }
      if (p.pendingItem) {
        p.pendingItem = false;
        this.useItem(p);
      }
    }
    for (const n of [...this.noodles]) {
      n.left -= dt;
      if (n.left <= 0) this.cutNoodle(n);
    }
  }

  private useItem(p: Player): void {
    const item = p.item;
    if (!item || p.dead || p.done || p.itemCd > 0 || p.itemOn || !this.itemsOn) return;
    const at = { x: p.body.x, y: p.body.y };
    if (item === 'noodle') {
      const spot = this.noodleSpot(p);
      if (!spot) {
        if (this.time - p.itemFailAt >= CFG.actCooldown) {
          p.itemFailAt = this.time;
          this.events.push({ type: 'item', player: p.id, item, ok: false, x: at.x, y: at.y });
        }
        return;
      }
      this.addNoodle(p, spot);
      p.itemCd = CFG.noodleCd;
      this.events.push({ type: 'item', player: p.id, item, ok: true, x: spot.x, y: spot.y });
      return;
    }
    if (item === 'freeze') {
      p.itemOn = 'freeze';
      p.itemLeft = CFG.freezeTime;
      p.itemCd = CFG.freezeCd;
      p.heldBy = null;
      p.rb.setLinvel({ x: 0, y: 0 }, true);
      p.rb.resetForces(true);
      p.rb.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true);
      p.bodyCol.setCollisionGroups(FROZEN_BODY_GROUPS);
      // 胳膊也定住：加在胳膊上的力会一直留着（Rapier 的力不自己清），肩电机停下
      for (const arm of p.arms) {
        for (const rb of arm.segs) {
          rb.resetForces(true);
          rb.resetTorques(true);
        }
        arm.shoulder.configureMotorVelocity(0, CFG.shoulderDamping);
      }
    } else {
      p.itemOn = 'leaf';
      p.itemLeft = CFG.leafTime;
      p.itemCd = CFG.leafCd;
    }
    this.events.push({ type: 'item', player: p.id, item, ok: true, x: at.x, y: at.y });
  }

  /** 起作用的道具完了：速冻化开（身体变回动态刚体，站在上面的人自然掉下去），荷叶收起。loud：要不要事件（死了、传送时不要）。 */
  private endItem(p: Player, loud: boolean): void {
    const item = p.itemOn;
    if (!item) return;
    p.itemOn = null;
    p.itemLeft = 0;
    if (item === 'freeze') {
      p.bodyCol.setCollisionGroups(BODY_GROUPS);
      p.rb.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
      p.rb.setLinvel({ x: 0, y: 0 }, true);
    }
    if (loud) this.events.push({ type: 'itemEnd', player: p.id, item, x: p.body.x, y: p.body.y });
  }

  /**
   * 荷叶：往下掉的速度封顶，摇杆推着往左右飘（抓着东西、站在地上时不管）。
   * 胳膊也封顶，不然垂着的胳膊往下拽身体，一步一步又快起来。
   */
  private glide(p: Player, dt: number): void {
    if (p.ground || p.arms.some((a) => a.grip)) return;
    const v = p.rb.linvel();
    const want = p.aim.x * CFG.leafDrift;
    const vx = v.x + clamp(want - v.x, -CFG.leafAccel * dt, CFG.leafAccel * dt);
    const vy = Math.min(v.y, CFG.leafFall);
    if (vx !== v.x || vy !== v.y) p.rb.setLinvel({ x: vx, y: vy }, true);
    for (const arm of p.arms) {
      for (const rb of arm.segs) {
        const a = rb.linvel();
        if (a.y > CFG.leafFall) rb.setLinvel({ x: a.x, y: CFG.leafFall }, true);
      }
    }
  }

  /**
   * 拉面从哪儿垂下来：抓着不动的地形（关卡的台子、墙，不是会动的、跷跷板、绳子、队友）的那只手旁边。
   * 抓在台面上就挪到离抓点近的那条边外面，抓在侧面、底面就往外挪一点：面条顺着墙或者从空中垂下去。
   */
  private noodleSpot(p: Player): Pt | null {
    for (const arm of p.arms) {
      const g = arm.grip as GripInternal | null;
      if (!g || g.kind !== 'terrain' || g.target !== this.terrain || !g.rect) continue;
      const r = g.rect;
      const out = CFG.noodleGap;
      const dTop = Math.abs(g.y - r.y);
      const dBottom = Math.abs(g.y - (r.y + r.h));
      const dLeft = Math.abs(g.x - r.x);
      const dRight = Math.abs(g.x - (r.x + r.w));
      const near = Math.min(dTop, dBottom, dLeft, dRight);
      if (near === dLeft) return { x: r.x - out, y: Math.max(r.y + out, g.y) };
      if (near === dRight) return { x: r.x + r.w + out, y: Math.max(r.y + out, g.y) };
      if (near === dBottom) return { x: g.x, y: r.y + r.h + out };
      // 台面上：挪到近的那条边外面
      return g.x - r.x < r.x + r.w - g.x ? { x: r.x - out, y: r.y + out } : { x: r.x + r.w + out, y: r.y + out };
    }
    return null;
  }

  /** 放一根拉面：和关卡的绳子一样（一串胶囊小刚体 + 转动关节 + 防拉长的系绳），只是会碰地形（顺着墙垂）。 */
  private addNoodle(p: Player, anchor: Pt): void {
    const w = this.world;
    const id = this.noodleSeq++;
    const n = CFG.noodleSegs;
    const segLen = CFG.noodleSegLen;
    const anchorRb = w.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(anchor.x, anchor.y));
    const links: RB[] = [];
    let prev = anchorRb;
    for (let k = 0; k < n; k++) {
      const rb = w.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(anchor.x, anchor.y + (k + 0.5) * segLen)
          .setLinearDamping(CFG.ropeDamp)
          .setAngularDamping(CFG.ropeDamp)
          .setCanSleep(false),
      );
      const col = w.createCollider(
        RAPIER.ColliderDesc.capsule(Math.max(1, segLen / 2 - CFG.ropeLinkR), CFG.ropeLinkR)
          .setMass(CFG.ropeLinkMass)
          .setFriction(0.4)
          .setCollisionGroups(groups(GROUP.ROPE, GROUP.TERRAIN)),
        rb,
      );
      this.info.set(col.handle, { kind: 'noodle', noodle: id, link: k });
      if (k === n - 1) {
        const handle = w.createCollider(
          RAPIER.ColliderDesc.ball(CFG.ropeHandleR)
            .setTranslation(0, segLen / 2)
            .setMass(CFG.ropeLinkMass * 1.5)
            .setCollisionGroups(groups(GROUP.ROPE, GROUP.TERRAIN)),
          rb,
        );
        this.info.set(handle.handle, { kind: 'noodle', noodle: id, link: k });
      }
      const jd = RAPIER.JointData.revolute(k === 0 ? { x: 0, y: 0 } : { x: 0, y: segLen / 2 }, { x: 0, y: -segLen / 2 });
      w.createImpulseJoint(jd, prev, rb, true);
      links.push(rb);
      prev = rb;
    }
    const last = links[n - 1];
    if (last) w.createImpulseJoint(RAPIER.JointData.rope(n * segLen, { x: 0, y: 0 }, { x: 0, y: segLen / 2 }), anchorRb, last, true);
    const noodle: Noodle = { id, owner: p.id, left: CFG.noodleTime, anchor: { ...anchor }, pts: [], handle: { x: anchor.x, y: anchor.y + n * segLen }, segLen, links, anchorRb };
    this.noodles.push(noodle);
    this.refreshRope(noodle);
  }

  /** 拉面断了：抓着它的手松开（人自然掉下去），刚体都拿掉。 */
  private cutNoodle(n: Noodle): void {
    const bodies = new Set(n.links.map((rb) => rb.handle));
    for (const [, entry] of [...this.grips]) {
      if (!bodies.has(entry.g.target.handle)) continue;
      const holder = this.players[entry.player];
      if (holder) this.release(holder, entry.arm);
    }
    for (const [h, info] of [...this.info]) if (info.kind === 'noodle' && info.noodle === n.id) this.info.delete(h);
    for (const rb of n.links) this.world.removeRigidBody(rb);
    this.world.removeRigidBody(n.anchorRb);
    this.noodles.splice(this.noodles.indexOf(n), 1);
    const end = n.handle;
    this.events.push({ type: 'itemEnd', player: n.owner, item: 'noodle', x: end.x, y: end.y });
  }

  /** 掉下去就死的那条线：涨潮的水面和 deathY 里高的那个。 */
  private deathLine(): number {
    return this.tideY === null ? this.level.deathY : Math.min(this.level.deathY, this.tideY);
  }

  /** 涨潮（A12）：开局 delay 秒后开始涨，涨到 top（不写是终点底下 40 像素）停；刚退过就先停一会儿。 */
  private tickTide(dt: number): void {
    const td = this.level.tide;
    if (!td || this.tideY === null || this.time < (td.delay ?? 0)) return;
    if (!this.tideRising) {
      this.tideRising = true;
      this.events.push({ type: 'tide', phase: 'rise', y: this.tideY });
    }
    if (this.tidePause > 0) {
      this.tidePause = Math.max(0, this.tidePause - dt);
      return;
    }
    const top = td.top ?? this.level.goal.y + this.level.goal.h + 40;
    this.tideY = Math.max(top, this.tideY - td.speed * dt);
  }

  /** 有人回到 y 这个高度（复活、被召唤）：水面离那里不到 tideGap 就退到那下面 tideGap，停一会儿再涨，免得一回来就淹死。 */
  private pushTide(y: number): void {
    if (this.tideY === null) return;
    const want = Math.min(this.level.deathY, y + CFG.tideGap);
    if (this.tideY >= want) return;
    this.tideY = want;
    this.tidePause = CFG.tidePause;
    this.events.push({ type: 'tide', phase: 'back', y: want });
  }

  private lifeAndDeath(dt: number): void {
    for (const p of this.players) {
      // 到了终点的人停在那，不会再死
      if (p.done) continue;
      if (!p.dead && p.body.y > this.level.deathY) this.kill(p, 'fall', p.body);
      else if (!p.dead && this.tideY !== null && p.body.y > this.tideY) this.kill(p, 'tide', { x: p.body.x, y: this.tideY });
      // 卷屏（11-26）：落在屏幕后面被甩掉
      else if (!p.dead && this.behindScroll(p)) this.kill(p, 'scroll', p.body);
      if (!p.dead) {
        const hit = this.hazardHit(p);
        if (hit) this.kill(p, hit.cause, hit.at);
      }
      if (p.dead) {
        p.deadT += dt;
        // 坐不住：出局了不复活；一秒后把人挪到画面下面停好（不然一直往下掉）
        if (p.out) {
          if (p.deadT >= CFG.respawnDelay && !this.parked.has(p.id)) this.park(p);
          continue;
        }
        if (p.deadT >= CFG.respawnDelay) {
          // 卷屏：屏幕里还没有能复活的检查点，等一等
          if (this.level.scroll && !this.scrollAnchor()) continue;
          const s = this.respawnPoint(p.id);
          this.pushTide(s.y);
          this.teleport(p.id, s.x, s.y);
          p.face = 'idle';
          this.events.push({ type: 'respawn', player: p.id, summoned: false });
        }
      }
    }
  }

  /** 坐不住出局的人：挪到死线下面，身体钉住（胳膊挂着），不再算。 */
  private park(p: Player): void {
    const deadT = p.deadT;
    this.teleport(p.id, p.body.x, this.level.deathY + 400);
    p.dead = true;
    p.deadT = deadT;
    p.rb.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true);
    this.parked.add(p.id);
  }

  /** 死了：记一次，被队友刚松开的算他背叛，松开所有手（自己的和抓着自己的）。 */
  private kill(p: Player, cause: DeathCause, at: Pt): void {
    if (p.itemOn) this.endItem(p, false);
    p.dead = true;
    p.deadT = 0;
    p.deaths++;
    p.face = 'scream';
    if (this.rules.mode === 'last' && !p.out) {
      p.out = true;
      p.endT = this.time;
      this.outOrder.push(p.id);
      this.events.push({ type: 'out', player: p.id });
    }
    this.events.push(cause === 'fall' ? { type: 'death', player: p.id, x: at.x, y: at.y } : { type: 'death', player: p.id, x: at.x, y: at.y, cause });
    this.segDeaths++;
    const held = p.heldBy;
    p.heldBy = null;
    if (held && this.time - held.t <= CFG.betrayalWindow) {
      const by = this.players[held.by];
      if (by) by.betrayals++;
      this.betrayals.push({ by: held.by, victim: p.id, t: this.time });
      this.events.push({ type: 'betrayal', by: held.by, victim: p.id });
    }
    this.releaseAll(p);
    this.releaseGripsOn(p.id);
  }

  private checkpoints(): void {
    const cps = this.level.checkpoints ?? [];
    if (this.rules.mode === 'race') {
      // 比谁先：每个人（分队时每队）自己的检查点；灯按跑得最远的亮
      for (const p of this.players) {
        if (p.dead || p.done) continue;
        const key = this.teamOf(p.id);
        for (let j = (this.cpOf[key] ?? -1) + 1; j < cps.length; j++) {
          if (dist(p.body, cps[j] as Pt) >= CFG.checkpointR) continue;
          this.cpOf[key] = j;
          this.checkpoint = Math.max(this.checkpoint, j);
          this.events.push({ type: 'checkpoint', index: j, player: p.id });
        }
      }
      return;
    }
    for (let j = this.checkpoint + 1; j < cps.length; j++) {
      const cp = cps[j] as Pt;
      if (this.players.some((p) => !p.dead && dist(p.body, cp) < CFG.checkpointR)) {
        this.checkpoint = j;
        this.events.push({ type: 'checkpoint', index: j });
      }
    }
  }

  /** 这一局完了没有：闯关、大团队是大家都到终点；比谁先、坐不住见下面。 */
  private checkEnd(): void {
    if (this.won || this.players.length === 0) return;
    if (this.rules.mode === 'race') return this.checkRace();
    if (this.rules.mode === 'last') return this.checkLast();
    if (this.rules.mode === 'gold' || this.rules.mode === 'rain') return;
    // 走开了的不等：大家都到了，不能陪着他挂在半路上的身体干站两分钟（12-24）
    const here = this.players.filter((p) => !p.away);
    // 端托盘的关：托盘也要端进终点（点心没翻）
    const allIn = here.length > 0 && here.every((p) => !p.dead && this.inGoal(p)) && (!this.tray || this.tray.home)
      && (!this.level.ingot?.required || this.cargo?.done === true);
    if (allIn) {
      this.won = true;
      this.winT = 0;
      this.winners = this.players.map((p) => p.id);
      this.events.push({ type: 'win' });
      for (const p of this.players) p.face = 'win';
    }
  }

  private inGoal(p: Player): boolean {
    const g = this.level.goal;
    return p.body.x > g.x && p.body.x < g.x + g.w && p.body.y > g.y && p.body.y < g.y + g.h;
  }

  /**
   * 比谁先：进了终点的人停在终点里。各跑各的：只剩一个人没到、或者第一个到了以后过了 raceGrace 秒就完，
   * 第一个到的赢；分队：哪一队的人都到了就完，那一队赢。
   */
  private checkRace(): void {
    if (this.level.ingot?.required && !this.cargo?.done) return;
    for (const p of this.players) if (!p.dead && !p.done && this.inGoal(p)) this.finish(p);
    if (this.rules.teams) {
      for (const team of [0, 1]) {
        const members = this.players.filter((p) => this.teamOf(p.id) === team);
        const here = members.filter((p) => !p.away || p.done);
        if (here.length && here.every((p) => p.done)) return this.end(members.map((p) => p.id));
      }
      return;
    }
    const first = this.finishOrder[0];
    if (first === undefined) return;
    // 走开了、还没到的不算人
    const n = this.players.filter((p) => !p.away || p.done).length;
    const done = this.finishOrder.length;
    const since = this.time - (this.players[first]?.endT ?? this.time);
    if (done >= n || (n >= 2 && done >= n - 1) || since >= CFG.raceGrace) this.end([first]);
  }

  /** 到终点了：记名次，搬进终点里排好，身体钉住（胳膊挂着），不再动、不会死。 */
  private finish(p: Player): void {
    p.done = true;
    p.endT = this.time;
    this.finishOrder.push(p.id);
    const place = this.finishOrder.length;
    const g = this.level.goal;
    const k = place - 1;
    const x = g.x + Math.min(g.w - CFG.bodyR, CFG.bodyR + (k % 3) * 40);
    const y = g.y + g.h - CFG.bodyR - 6 - Math.floor(k / 3) * 46;
    this.teleport(p.id, x, y);
    p.rb.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true);
    p.face = 'win';
    this.events.push({ type: 'finish', player: p.id, place });
  }

  /** 坐不住：只剩一个人挂着就是他赢；最后几个同时掉下去算平局（都赢）；一个人玩的摔了就完。 */
  private checkLast(): void {
    const n = this.players.length;
    const alive = this.players.filter((p) => !p.dead);
    if (n >= 2 && alive.length === 1) return this.end([(alive[0] as Player).id]);
    if (alive.length === 0) {
      const lastT = Math.max(...this.players.map((p) => p.endT ?? -1));
      this.end(n >= 2 ? this.players.filter((p) => p.endT === lastT).map((p) => p.id) : []);
    }
  }

  /**
   * 时间到（派对夜一局有时限，src/party.ts）：这一局就停在这儿，who 是这时候最好的几个；一起闯关没到顶，没有人赢。
   * 主机到点了叫它；回放、验收没有时限。
   */
  callTime(who: number[]): void {
    if (this.won) return;
    this.late = true;
    this.end(who);
  }

  /** 比谁先：这个人（分队时这一队）自己过到第几个检查点，一个没过是 -1。 */
  passedBy(i: number): number {
    return this.cpOf[this.teamOf(i)] ?? -1;
  }

  private end(who: number[]): void {
    this.won = true;
    this.winT = 0;
    this.winners = who;
    this.events.push({ type: 'win', who, ...(this.late ? { late: true as const } : {}) });
    for (const i of who) {
      const p = this.players[i];
      if (p) p.face = 'win';
    }
  }

  private updateFace(p: Player): void {
    // 赢了的、到了终点的笑；比谁先、坐不住没赢的照常
    if ((this.won && (this.rules.mode === 'climb' || this.rules.mode === 'team' || this.winners.includes(p.id))) || p.done) {
      p.face = 'win';
      return;
    }
    if (p.dead) {
      p.face = 'scream';
      return;
    }
    const { vx, vy } = p.body;
    if (p.arms.some((a) => a.grip)) p.face = 'grab';
    else if (vy > 1000) p.face = 'scream';
    else if (Math.abs(vy) > 380 || Math.abs(vx) > 700) p.face = 'fly';
    else p.face = 'idle';
  }

  private freed = false;
  /** 释放 wasm 里的世界；放过了再叫没事。 */
  destroy(): void {
    if (this.freed) return;
    this.freed = true;
    this.world.free();
  }
}

/**
 * 把一条 3 节胳膊从肩摆到手心目标：够得着就折成 Z 形正好够到，够不着就伸直指过去。
 * bend 是弯法：1、-1 折成 Z 形和它的镜像（肘在线的两边），2、-2 折成 C 形（两个肘都在同一边，另一边贴着墙、贴着地也摆得下）。
 * 返回每节的中心、角度和实际手心位置。
 */
export function chainPose(shoulder: Pt, hand: Pt, bend: 1 | -1 | 2 | -2 = 1): { centers: Pt[]; angles: number[]; end: Pt } {
  const L = CFG.segLen;
  const n = CFG.armSegs;
  let r = dist(hand, shoulder);
  const theta = r < 1e-6 ? -Math.PI / 2 : Math.atan2(hand.y - shoulder.y, hand.x - shoulder.x);
  r = clamp(r, 1, n * L);
  // 3 节：e(θ+φ) + e(θ−φ) + e(θ) = (1 + 2cosφ)·e(θ)
  const phi = Math.acos(clamp((r / L - 1) / 2, -1, 1)) * Math.sign(bend);
  // C 形：e(θ+φ) + e(θ) + e(θ−φ)，一样长
  const angles = n !== 3 ? Array.from({ length: n }, () => theta) : Math.abs(bend) === 2 ? [theta + phi, theta, theta - phi] : [theta + phi, theta - phi, theta];
  const centers: Pt[] = [];
  let x = shoulder.x;
  let y = shoulder.y;
  for (let k = 0; k < n; k++) {
    const a = angles[k] as number;
    centers.push({ x: x + (L / 2) * Math.cos(a), y: y + (L / 2) * Math.sin(a) });
    x += L * Math.cos(a);
    y += L * Math.sin(a);
  }
  return { centers, angles, end: { x, y } };
}

/** 建一局：初始化 Rapier，然后按关卡搭世界、放 nPlayers 个人在起点。 */
export async function createSim(level: Level, nPlayers = 1, rules: Rules = CLIMB): Promise<Sim> {
  await initPhysics();
  return new Sim(level, nPlayers, rules);
}
