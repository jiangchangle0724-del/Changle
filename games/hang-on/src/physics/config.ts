/**
 * 抓紧了 · Hang On — 手感参数（Rapier 版）。
 * 单位：像素、秒、质量单位（身体 = 1）。y 向下。
 * 每个值和原型 `proto/physics.js` 的 CFG 对照，差异和理由见 `docs/physics-notes.md`。
 */
export const CFG = {
  /** 重力，px/s²。和原型相同。 */
  gravity: 1700,
  /** 物理步长：固定 120 Hz，渲染端按需插值。 */
  step: 1 / 120,
  /** Rapier 的 lengthUnit：告诉引擎「典型物体大约多少像素」，它据此缩放允许穿透、预测距离等内部阈值。 */
  lengthUnit: 50,
  /** 约束求解迭代次数（Rapier 默认 4）。链和绳子的质量比大，多给几次更稳。 */
  solverIterations: 8,

  // ---- 身体 ----
  bodyR: 24,
  bodyMass: 1,
  /** 身体的线性阻尼（每秒指数衰减系数）。和原型 bodyDamp 相同。 */
  bodyDamp: 0.35,
  /** 身体对地形的摩擦系数（库仑）。原型是「每子步保留 85% 切向速度」，不是同一种模型，见 notes。 */
  bodyFriction: 0.5,
  /** 抓着东西并推摇杆（在拽自己）时身体的摩擦：低，不然库仑摩擦会把人黏在地上拽不动。 */
  bodyFrictionPulling: 0.15,

  // ---- 胳膊 ----
  /** 3 节胶囊，每节 30 px，总长 90 px（原型 6 × 15）。契约允许身高的 1.6 到 2.2 倍，即 77 到 106。 */
  armSegs: 3,
  segLen: 30,
  /** 胶囊半径。原型的臂点半径是 6。 */
  segR: 5.5,
  /** 每节质量。方案表里写的 0.05。 */
  segMass: 0.05,
  /** 手套（末节末端的小圆）质量；手的半径和原型一样。 */
  handR: 10,
  handMass: 0.03,
  /** 胳膊受重力的比例（面条下垂少一点）。和原型相同。 */
  armGravity: 0.55,
  /** 胳膊刚体的线性和角阻尼。原型 armDamp = 7。 */
  armDamp: 7,
  armAngDamp: 4,
  armFriction: 0.3,
  shoulderDX: 14,
  shoulderDY: -8,

  // ---- 抓 ----
  /** 抓取判定：手心到可抓物表面 ≤ handR + grabPad 就抓上，按下当帧建关节。 */
  grabPad: 7,
  /** 系绳：身体到抓点的 rope joint 长度 = 胳膊长 + 肩宽 + 2。 */
  tetherSlack: 2,

  // ---- 伸手 ----
  /** 没抓着时手心的目标点 = 肩 + 摇杆 × reach；摇杆推一半就伸一半。 */
  reach: 88,
  /** 手的弹簧刚度（每单位胳膊质量的加速度 / px，和原型 reachK 同义）。 */
  reachK: 140,
  /** 摇杆松开时的手的休息方向（相对肩，乘 reach）：垂下来略向外。 */
  restX: 0.35,
  restY: 0.75,
  /** 肩关节电机：目标角 = 摇杆方向；速度电机的比例增益和上限。 */
  shoulderGain: 10,
  shoulderMaxVel: 18,
  shoulderDamping: 20,

  // ---- 真人在玩（3.0，world.ts 的 live）----
  /** 手里只有轻东西时，拉力最多把人推到多快（px/s）；离这个速度还差 carryFade 以内开始慢慢收力。 */
  carryMax: 300,
  carryFade: 160,

  // ---- 顺手（3.0，world.ts 的 seek）----
  /** 往外看多远（reach 再加手的半径）、一次张开多少弧度（6 度）。 */
  leadFar: 98,
  leadStep: Math.PI / 30,
  /** 最多偏摇杆多少：站着 78 度、悬空 54 度、另一只手挂着 48 度；队友 24 度以内。 */
  leadGround: (Math.PI * 78) / 180,
  leadAir: (Math.PI * 54) / 180,
  leadHang: (Math.PI * 48) / 180,
  leadMate: (Math.PI * 24) / 180,
  /** 站着、摇杆往上推过这么多（正弦，20 度）：是要往上够，脚底下这块地不算。 */
  leadUp: 0.34,
  /** 贴得很近的地方也至少伸这么长（reach 的几成），不然手缩在肩膀边上够不着表面。 */
  leadMin: 0.3,

  // ---- 挂着时的操作（摇杆 = 身体想去的方向，不可改）----
  /**
   * 挂着时身体的目标点 = 抓点 + 摇杆 × pullReach − 肩偏移。
   * 原型是 reach × 0.9 = 79，比胳膊短，身体永远到不了「胳膊伸直」的位置，拽不动地上的箱子；
   * 这里放到胳膊长 + 肩宽再多 20，往上推能撑到胳膊伸直，往后推能把抓着的东西拖走。
   */
  pullReach: 124,
  /** 身体朝目标点的弹簧刚度（加速度 / px），竖直方向。和原型相同：往上推就能翻上去。 */
  pullK: 48,
  /**
   * 同一根弹簧的水平刚度，分两档：身体压在地上时（爬行、拖箱子）用原型的 48，
   * 悬空时（荡绳子、吊在边缘）用小得多的值。原型只有一档，因为它的软体求解自带内耗；
   * 刚体版悬空也用 48 会把人甩成直升机，见 notes。
   */
  pullKxGround: 48,
  pullKx: 12,
  /** 挂着时额外的横向推力（加速度，px/s²），同样分地上 / 悬空两档。原型 1100。 */
  swingBoostGround: 1100,
  swingBoost: 400,
  /** 抓着东西且脚不沾地时身体的线性阻尼（代替原型软体求解带来的内耗）；松手就回到 bodyDamp。 */
  hangDamp: 1.0,
  /** 仅 v2：悬空人链阻尼；主动松开最后一只手时，每名队友增加的切向速度及最终速度上限。 */
  chainHangDamp: 0.45,
  chainWhipBoost: 180,
  chainReleaseSpeed: 450,
  /** v2 单人松手单独限速，避免贴着平台向上蓄力后越过 400 px。 */
  soloReleaseSpeed: 340,
  maxChainBoost: 1250,
  /**
   * 拽着悬空的队友、谁也没连到实在的地方时（world.ts 的 pullCounts）：往上快过这么多 px/s，或者离开实在的地方
   * 超过 airPullTime 秒，这个人的拉力就不算了，直到又站到、抓到实在的东西。不然两个人互相抓着推摇杆往上就一直往天上飞。
   * 录好的回放里这样拽人最快往上 538 px/s、最久离地 0.92 秒（van-10），照旧。
   */
  airPullRise: 600,
  airPullTime: 1.0,

  // ---- 绳子 ----
  /** 每节绳子的质量（原型每粒约 0.67，8 粒合 5.3 个身体重；这里 8 节合 2 个身体重，荡起来更活）。 */
  ropeLinkMass: 0.25,
  ropeHandleR: 9,
  ropeLinkR: 3,
  ropeDamp: 1.5,

  // ---- 生死 ----
  deathY: 1040,
  /** 掉出 deathY 后多久回最近检查点。契约：1 秒。原型是 0.7。 */
  respawnDelay: 1.0,
  /** 走到检查点多近算激活（身体中心到检查点）。 */
  checkpointR: 60,
  /** 被队友松开之后几秒内摔死算背叛（中间抓到东西或落地就不算）。 */
  betrayalWindow: 2.5,
  /** 落地事件的门槛：落地前竖直速度超过它才算「砸」下来（动效和音效用）。 */
  landSpeed: 420,

  // ---- 关卡物件（A3）----
  /** 饼干平台默认在几秒、消失几秒。 */
  fadeOn: 3,
  fadeOff: 2,
  /**
   * 弹簧蜡烛：power = 1 时整个人（身体和胳膊）弹起的初速度（px/s）。胳膊的阻尼会一路拽着身体，
   * 所以不是弹道的 v²/2g：1300 实测弹起约 250 px，5 个身高。
   */
  springLaunch: 1300,
  springCooldown: 0.35,
  /** 手柄的偶发动作（召唤）多久只算一次。 */
  actCooldown: 1.0,

  // ---- 模式（A7）----
  /** 比谁先（各跑各的）：第一个到了以后最多再等几秒，到点没到的按进度排。 */
  raceGrace: 40,
  /** 坐不住：一只手抓同一个地方最多几秒就滑脱，几秒起开始抖（提醒）。 */
  lastGripMax: 6,
  lastGripWarn: 4.5,
  /** 滑脱以后这只手多久抓不了东西（按着键也不会马上又抓回去）。 */
  slipCooldown: 0.8,
  /** 定时塌的东西（until）提前几秒开始抖。 */
  crumbleWarn: 2,

  // ---- 道具（A9）----
  /** 速冻：冻住几秒；冷却从用的那一下算（冻 4 秒，再等 8 秒）。 */
  freezeTime: 4,
  freezeCd: 12,
  /** 拉面：几节、每节多长（10 × 20 = 200 px，两个多身高）、留几秒、冷却；锚点离墙多远。 */
  noodleSegs: 10,
  noodleSegLen: 20,
  noodleTime: 10,
  noodleCd: 15,
  noodleGap: 6,
  /** 荷叶：撑几秒、冷却、往下掉最快多少 px/s（平时自由落体一秒就过 1000）、摇杆推着横着飘多快、多快到那个速度。 */
  leafTime: 5,
  leafCd: 12,
  leafFall: 150,
  leafDrift: 260,
  leafAccel: 900,

  // ---- 红包（A9b）----
  /** 红包有多大（半径）：身体或手心碰到它这么近就算拿到。 */
  envelopeR: 14,
  /**
   * 卡太久来帮手（A9c，外卖无人机）：这一段卡了 helpAfter 秒、摔了 helpDeaths 次以上，或者卡了 helpLate 秒，
   * 就飞来一架无人机，挂着外卖袋悬在落在最后的人头上 droneHang 像素；droneWait 秒没人抓就走，有人抓就带到下一个检查点（或终点），
   * 在那悬 droneDrop 秒再走。每秒飞 droneSpeed 像素。
   */
  helpAfter: 60,
  helpDeaths: 3,
  helpLate: 120,
  droneHang: 120,
  droneWait: 20,
  droneDrop: 3,
  droneSpeed: 170,
  /** 抢金元宝（A9d）：抓在手里攒够几秒赢一局，先赢几局的赢这一场；元宝掉下去多久回到中间。 */
  goldHold: 5,
  goldRounds: 5,
  ingotBack: 1,
  /**
   * 红包雨（11-26，彩蛋小游戏）：下多久（秒）；隔多久掉一个（秒，加一点随机）；往下掉多快（像素/秒，加一点随机）；
   * 身体、手离红包多近算接到（像素，各自的半径再加这么多）。
   */
  rainTime: 40,
  rainGap: 0.3,
  rainFall: 95,
  rainReach: 14,
  /**
   * 观众投票（11-26）：变轻、变重时重力是平时的几倍；观众刮的风和关里的阵风一个推法（速度往风那边加），
   * 全场都刮：每秒加多少（px/s²）、最多吹到多快（px/s）。只吹脚下没东西的（挂着、荡着、掉着、被扔出去的）和松着的物件：
   * 试过（11-26）推站着的人，推不推得动全看地面（布上往左几乎不动、往右三百多像素，冰和铁上摇杆顶着也被推走四百），
   * 不公平；站着的算站稳了。两只手挂着的荡五六十像素、不脱手。几秒见 src/crowd.ts 的 FX。
   */
  crowdFloatG: 0.45,
  crowdHeavyG: 1.6,
  crowdWindAccel: 1400,
  crowdWindMax: 200,
  /**
   * 长辈小孩模式（11-26，一个人一个人在手柄上开）：往下掉得比这快（px/s）、没站在东西上时，手碰到能抓的就自己抓住，
   * 不用按键；站稳这么多秒，自己抓住的手自己松开（按一下那只手的键也松开）。抓的范围大多少（像素）；身子轻一点（重力倍数）。
   * 不会手酸。
   */
  /**
   * 推大石头（11-26）：不写半径时多大；半径 56 的石头多重（大的按半径加重：半径翻倍重一倍）；摩擦；滚起来的阻尼；
   * 掉出关卡几秒回到原地。试过（11-26，抓着往外拽 3 秒挪多远）：半径 40 一个人 430、两个人 980；
   * 半径 56 一个人 170、两个人 810、三个人 1110；半径 80 一个人 120、两个人 180、三个人 520（得三个人）。按面积加重的话半径 80 三个人也拽不动。
   */
  boulderR: 56,
  boulderMass: 3.2,
  boulderFriction: 0.9,
  boulderDamp: 0.35,
  boulderBack: 1.2,
  /**
   * 卷屏（11-26）：「屏幕」不写大小时多大（关卡像素）、开局几秒后开始挪；落在屏幕后面那条边外头多远才算被甩掉；
   * 复活的检查点离屏幕两头至少多远。
   */
  scrollW: 1600,
  scrollH: 900,
  scrollDelay: 4,
  scrollGrace: 40,
  scrollMargin: 200,
  assistCatchVy: 140,
  assistLetGo: 0.35,
  assistReach: 12,
  assistGravity: 0.8,
  /** 踩板门（11-13）：门每秒挪多少像素，没人踩了还开着几秒，踏板上面多高以内算压着。 */
  gateSpeed: 260,
  gateHold: 0.4,
  plateReach: 8,

  // ---- 后厨（A10）----
  /**
   * 蒸笼喷汽：默认喷几秒、停几秒，喷之前几秒盖子跳着提醒；汽柱多高（从蒸笼顶往上）。汽里往上托：
   * 加速度（比重力大得多，人一进去就往上走）、最快往上多快（power 1）；汽柱最上面那 ventFade 成越往上越弱，人在顶上晃一晃再出来。
   * 胳膊和物件（箱子、托盘）托的力气是身体的几成。
   */
  ventOn: 1.4,
  ventOff: 2.2,
  ventWarn: 0.6,
  ventReach: 300,
  ventAccel: 5200,
  ventLift: 620,
  ventFade: 0.35,
  ventArm: 0.6,
  /**
   * 端托盘：托盘多宽多厚多重（轻、底下滑：一只手抓着中间拖着走、挂着都是平的，重了或者涩了一拖就翻）；
   * 歪过多少弧度、歪多久点心就翻；翻了几秒后回到存档的地方；
   * 托盘离检查点多近算它也过了这个检查点（以后翻了回这里）；回来以后几秒里不算翻（落下来晃一晃）。
   */
  trayW: 92,
  trayH: 10,
  trayMass: 0.15,
  trayFriction: 0.2,
  traySpill: 0.7,
  traySpillTime: 0.3,
  trayBack: 1.2,
  trayCpR: 160,
  trayGrace: 1,

  // ---- 雪山（A10）----
  /** 缆椅的座板吊在缆绳下面多少像素；冰溜子快滑之前多久手开始抖。 */
  liftDrop: 70,
  slipWarn: 1.5,

  // ---- 老宅（A10）----
  /**
   * 钥匙：多宽多厚多重（轻，一只手拿着走、挂着都不碍事）；离它的门多近就开；掉出去（掉下去、碰到要命的东西）几秒回来；
   * 离检查点多近算它也到了这个检查点（以后掉了回这里）。有人碰锁着的门，隔多久提醒一次「门锁着」。
   */
  keyW: 38,
  keyH: 14,
  keyMass: 0.1,
  keyReach: 26,
  keyBack: 1,
  /** 护送大元宝（11-26）：比抢元宝的大一圈、重一点，一个人扛得动，两个人轻松。 */
  escortW: 60,
  escortH: 32,
  escortMass: 0.7,
  /** 元宝中心进了终点框外扩这么多像素就算送到了。 */
  escortHomeR: 30,
  keyCpR: 160,
  lockedHint: 5,
  /** 手提的灯笼：多宽多高多重。 */
  lanternW: 30,
  lanternH: 40,
  lanternMass: 0.12,
  /** 墙上的灯：身体、手、灯笼离它多近就点着；默认照多远。 */
  lampTouch: 36,
  lampR: 260,

  // ---- 太空站（A10）----
  /**
   * 失重区：没抓着东西时摇杆喷气，往摇杆那边每秒加多少速度、喷到多快就不再加（推墙、拽着队友甩出去可以更快）；
   * 飘着、没抓东西时的阻尼（慢慢停下来，不会一直飘走）。
   */
  floatThrust: 260,
  floatMax: 170,
  floatDamp: 0.35,
  /** 飘着时胳膊的线性阻尼（伸手的力反过来加在身体上，胳膊阻尼大了人就像在糖浆里，所以失重时调小）。 */
  floatArmDamp: 1.5,

  // ---- 手酸（A11，只在中等和困难，Steve 11-18「抓得太稳」）----
  /**
   * 挂着（身体没站在东西上、至少一只手抓着）多少秒力气用完：两只手、一只手；中等、困难各一套。
   * 身上每多挂一个人（直接抓着自己的），累得快 staminaLoad 倍。
   */
  staminaTwoMedium: 18,
  staminaOneMedium: 10,
  staminaTwoHard: 11,
  staminaOneHard: 6,
  staminaLoad: 0.6,
  /** 仅 v2：双手抓固定地形时，每名直接挂着的队友的负载。 */
  staminaStaticLoad: 0.15,
  /** 站在东西上（或在失重区里飘着）多少秒回满；悬空又没抓东西时每秒回多少（满是 1）。 */
  staminaRestMedium: 3,
  staminaRestHard: 4,
  staminaAir: 0.08,
  /** 力气剩多少开始手抖、圈变红；用完两只手都松开，这么多秒抓不了。 */
  staminaWarn: 0.3,
  staminaCooldown: 1,

  /**
   * 手卡住（11-23）：没抓东西的手，手心嵌进硬东西这么多 px 以上、连着这么多秒，就把胳膊摆回肩膀旁边（world.ts unstickHands）。
   * 录好的回放里手心嵌进 5 px 以上最长 0.73 秒（被动台挤一下，自己会出来），门槛比它长，回放不变。
   */
  handStuckDepth: 5,
  handStuckT: 1,
  /**
   * 胳膊绕住（C24）：空手绕过台子边、手在台子另一面拉不回来（world.ts hooked：手离摇杆要去的地方还有 reach × handHookFar 以上）。
   * 按着这只手的键却没抓住东西 handHookGrabT 秒，或者摇杆推到 handHookFirm 以上、手停在 handHookSlide px 以内 handHookT 秒，就摆回来。
   * 录好的回放里最长 0.28 秒、1.75 秒，门槛比它们长，回放不变。
   */
  handHookFar: 0.6,
  handHookGrabT: 1,
  handHookFirm: 0.95,
  handHookSlide: 40,
  handHookT: 2,
  /**
   * 手不许卡住（12-22，world.ts 的 loosen）：真人玩的局面用这一套，上面三样是给录好的回放留的。
   * 空手碰着硬东西、离它该去的地方比「直着伸能伸到的地方」还远 looseFar px 以上，就是卡住，胳膊摆到摇杆指的那边去：
   * 当中隔着东西过不去的，停在 looseSlide px 以内 looseT 秒，或者（挂在会动的东西上、被身子拖着）不管动没动 looseMoveT 秒；
   * 当中没隔东西、只是在地上蹭着的，停住 looseMoveT 秒。
   */
  looseFar: 34,
  looseSlide: 14,
  looseT: 0.2,
  looseMoveT: 0.45,
  /** 胳膊穿在硬东西里头（抓着台子底翻上来再松手）：这么多秒还没被挤出来就摆出来，摇杆推不推都算。 */
  looseCutT: 0.1,
  /**
   * 胳膊伸直 90 px、手心到表面 10 px，抓着最远 100。一只手抓着缆车、一只手抓着地，会被拉到两三百 px，一松手引擎把欠的距离一步补上，
   * 人飞出去一万 px/s。所以拉过 looseStretch px 的那只手自己滑脱，looseSlipT 秒里抓不了。
   */
  looseStretch: 128,
  looseSlipT: 0.35,
  /** 升降台压到人身上这么深（px）、这么多秒，人就直接站到台子上面去（hopOn）；手里抓着东西、被队友抓着的多等一会儿，还压着就松手上去。 */
  squashDeep: 9,
  squashT: 0.1,
  squashHoldT: 0.25,
  /** 走一步引擎，谁的速度一下子多了这么多（px/s）就是算炸了（弹簧、甩人、被撞都到不了）：速度放回走之前的。 */
  looseJump: 1500,

  // ---- 新机关（A12，Steve 11-18「机关太温和」）----
  /** 会塌的台子塌了多少秒长回来（关里没写 regrow 时）。 */
  crumbleRegrow: 6,
  /** 涨潮：有人回检查点时，水面至少在那下面多少像素；退了以后停几秒再涨。 */
  tideGap: 260,
  tidePause: 2.5,
  /** 摆锤撞人：按锤的速度给人一个推开的速度（倍数），最多多少 px/s；同一个人多少秒内只撞一次。 */
  pendulumKick: 1.3,
  pendulumKickMax: 900,
  pendulumKickCd: 0.4,
  /** 阵风：每秒把速度往风那边加多少（px/s²），最多吹到多快；刮多久、停多久、刮之前多久起风丝。 */
  windAccel: 1300,
  windMax: 520,
  windOn: 1.5,
  windOff: 2.5,
  windWarn: 0.7,
};

export type Cfg = typeof CFG;

/** 胳膊总长（关节到手心）。 */
export const ARM_LEN = CFG.armSegs * CFG.segLen;
/** 系绳长度。 */
export const TETHER_LEN = ARM_LEN + CFG.shoulderDX + CFG.tetherSlack;
/** 抓取半径（手心到可抓物表面）。 */
export const GRAB_R = CFG.handR + CFG.grabPad;

/** 地形材质 → 摩擦系数（库仑）。关卡 JSON 的 material 字段。 */
export const MATERIAL_FRICTION: Record<string, number> = {
  cloth: 0.9,
  wood: 0.6,
  ceramic: 0.4,
  metal: 0.3,
  noodle: 0.6,
  ice: 0.05,
  // 后厨的竹蒸笼、雪山的压实的雪（A10）
  bamboo: 0.6,
  snow: 0.7,
  // 老宅的青砖、太空站的白舱壁（A10）
  brick: 0.7,
  hull: 0.5,
};
export const DEFAULT_FRICTION = 0.6;

/** 馅儿色，跟座位走：草莓粉、抹茶绿、芒果黄、苏打蓝、芋泥紫、椰奶白（最多 6 个人）。 */
export const PLAYER_COLORS = ['#F28CA6', '#9BCF83', '#F8C56D', '#8EC5E8', '#B9A2E8', '#F1E7D8'];
