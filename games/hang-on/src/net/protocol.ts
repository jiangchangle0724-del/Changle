/**
 * 抓紧了 · Hang On — 房间和链路的协议（A2）。
 *
 * 两层：
 * 1. 房间 WebSocket（手柄 / 主机 / 观众 ↔ Durable Object）：进出房、座位、阶段、以及「转发」——
 *    房间不看转发的内容，只按座位号送到对面。
 * 2. 链路消息（LinkMsg）：主机和手柄之间真正说的话。走 WebRTC 数据通道（直连），
 *    直连没有时原样装进房间的 relay 消息里绕一圈。两条路上的消息一个样。
 *
 * 契约见 games/hang-on/CONTRACTS.md「输入契约」「房间契约」。
 */
import type { ChaseView } from '../chase';
import type { CrowdIn, CrowdState } from '../crowd';
import type { EmoteId } from '../emotes';
import type { FestId } from '../fest';
import type { AchvId } from '../achievements';
import type { Goal } from '../goals';
import type { ItemId } from '../items';
import type { GachaId, Look } from '../look';
import type { PartyView } from '../party';
import type { GameMode, PadInput, SimEvent } from '../physics/world';
import type { Side, Tier } from '../sides';
import type { TodayView } from '../today';

export type { PadInput };

export type Phase = 'lobby' | 'countdown' | 'playing' | 'results' | 'ended';
export type Role = 'host' | 'pad' | 'watch';

/** 座位：最多 6 个手柄（手机局里房主占一个，再进 5 个）。 */
export interface Seat {
  id: string;
  name: string;
  /** 馅儿色 0..5（草莓粉、抹茶绿、芒果黄、苏打蓝、芋泥紫、椰奶白）。 */
  color: number;
  connected: boolean;
}

/** 房间给每个人看的样子。 */
export interface RoomView {
  code: string;
  phase: Phase;
  hostConnected: boolean;
  seats: Seat[];
  watchers: number;
  /** 观众（11-26，`/hang-on/watch/`）：在线的观众的 id 和名字（没有就不写）。 */
  audience?: { id: string; name: string }[];
  /** 房间开了多久（毫秒，房间时钟）。 */
  age: number;
  /**
   * 手机局：主机是一部手机，房主自己也玩（占 0 号颜色，手柄最多 3 个），
   * 每部手机都看主机发来的画面。没有这个字段就是电视局。
   */
  hostPlays?: boolean;
}

export type HostAction =
  | { type: 'START' } // lobby → countdown
  | { type: 'PLAY' } // countdown → playing
  | { type: 'FINISH' } // playing → results
  | { type: 'LOBBY' } // results / countdown → lobby
  | { type: 'END' } // → ended
  | { type: 'KICK'; seat: string };

/** 转发的目标：某个座位、主机；观众（11-26）：某个观众、所有观众（只有主机能发给观众）。 */
export type RelayTo = { seat: string } | 'host' | { watch: string } | 'audience';

/** 页面问房间「这条还通吗」、房间自动回的（12-24，src/net/socket.ts）：不叫醒房间，也不算一条消息。 */
export const LINE_ASK = '?';
export const LINE_OK = '!';

export type ClientMsg =
  | { t: 'ping'; id: number }
  | { t: 'act'; action: HostAction }
  /** 主机 → 某座位 / 某个观众 / 所有观众，或手柄、观众 → 主机。内容是 LinkMsg，房间不看（观众只能说 crowd）。 */
  | { t: 'relay'; to: RelayTo; data: LinkMsg };

export type FatalKey = 'noRoom' | 'full' | 'ended' | 'badRequest' | 'kicked' | 'hostTaken';
/**
 * 主机的钥匙（A15）：主机页随手生成、按房间码存在 sessionStorage 里（刷新还是同一把），连房间时带上。
 * 主机在线时只有同一把钥匙能再连上来（刷新），别的设备再开主机页是 hostTaken；主机掉线了谁都能接。
 * 联机桌上大屏和只看的手机都可能打开主机页，这样不会有两台同时跑物理。
 */
export const HOST_KEY_RE = /^[A-Za-z0-9]{8,32}$/;

export type ServerMsg =
  | { t: 'welcome'; role: Role; seat: string | null; code: string }
  | { t: 'room'; room: RoomView }
  | { t: 'pong'; id: number; at: number }
  | { t: 'relay'; from: RelayTo; data: LinkMsg }
  | { t: 'error'; code: string; message: string }
  | { t: 'fatal'; key: FatalKey };

/** 主机 → 手柄，每 250 ms 一条小包（契约）。 */
export interface PadStatus {
  color: number;
  hands: [boolean, boolean];
  /** 3.0：空着的手前面有没有能抓的；手还剩几成力气（0 到 1，没累就不写）。 */
  can?: [boolean, boolean];
  power?: [number, number];
  deaths: number;
  rttMs: number | null;
  phase: Phase;
  /** 走直连还是绕路。 */
  direct: boolean;
  /** 队友里摔死还没复活的有几个（手柄上亮「召唤」键用；比谁先各跑各的、坐不住没有队友可拉，是 0）。 */
  teamDead?: number;
  /** 这一局的玩法（A7），手柄上显示用。 */
  mode?: GameMode;
  /** 比谁先分两队：你在第几队（0 甜队，1 咸队）。 */
  team?: number;
  /** 比谁先：你第几个到的终点。 */
  place?: number;
  /** 坐不住：你出局了。 */
  out?: boolean;
  /** 道具（A9）：你带的那一样（这个玩法没有道具就不写）、冷却好了多少（0..1，1 是能用了）、正在起作用。 */
  item?: ItemId;
  itemReady?: number;
  itemOn?: boolean;
  /** 道具没用成的次数（拉面没抓着墙）：变了手柄就提示一下。 */
  itemFails?: number;
}

/**
 * 手机局（主机也是一部手机，大家各自在手机上看画面）：主机每 50 ms（绕路 100 ms）给每部手机发一张快照。
 * 数字都压成短数组省流量，编码和拼回去在 `src/net/snap.ts`。只在直连通道上可以丢；丢了下一张补上。
 */
export interface Snap {
  /** C30: revealed rectangle indices and [prop, burst] flour pairs (host-owned). */
  hr?: number[];
  fl?: number[];
  /** C30 return revisions: changed props teleport rather than interpolate through the grill. */
  pr?: number[];
  /** C31: per player [meter, hold, cooldown]; per craft [prop, thrust bits]; per flip zone [from, start (-1 idle)]; claw [x, len, closed, held, operator]. */
  sz?: number[];
  cf?: number[];
  fz?: number[];
  cw?: number[];
  /** 3.0：收的这部手机那个人，空着的手按下去会抓到哪，三个数一组 [哪只手, x, y]；都够不着就不写。 */
  ld?: number[];
  /** 序号，只增不减；旧的丢掉。 */
  n: number;
  /** 涨潮（A12）的水面 y，这关有涨潮才有。 */
  td?: number;
  /** 会塌的台子（A12），按写了 crumble 的台子的顺序：0 没人碰过、正数是哪一秒塌、-1 塌了还没长回来。 */
  cb?: number[];
  /** 关卡 id。 */
  lv: string;
  /** 关卡是按几个人摆的（和现在的人数不一样时才有，比如有人半路进来）；手机照这个人数摆关卡。 */
  np?: number;
  /** 模拟时间（秒）。 */
  t: number;
  /** 1 = 到顶了。 */
  w: 0 | 1;
  /** 最新生效的检查点，-1 没有。 */
  cp: number;
  /**
   * 每个人一行：x, y, vx, vy, 摇杆 x, 摇杆 y, 死了(0 活着 / 1 死了 / 2 比谁先到了终点), 死了几秒, 表情(FACES 下标), 摔死次数,
   * 左臂四个点(8 个数), 左手抓了几秒(-1 没抓), 右臂四个点, 右手抓了几秒,
   * 正在起作用的道具(0 没有 / 1 速冻 / 2 荷叶，A9), 还剩几秒。
   */
  p: number[][];
  /** 每根绳一行：各点 x, y 摊平；第一个是锚，最后一个是把手。 */
  r: number[][];
  /** 每个物件一行：x, y, 角度, 宽, 高, 种类(0 跷跷板, 1 箱子, 2 金元宝, 3 托盘, 4 钥匙, 5 灯笼)。 */
  o: number[][];
  /** 每块饼干两个数：在不在(0/1)、还有几秒切换。 */
  f: number[];
  /** 每根蜡烛被弹了几秒（-1 没弹过）。 */
  s: number[];
  /** 道具拉面（A9），每根一行：谁放的、还剩几秒、各点 x, y 摊平（第一个是锚）。没有就不写。 */
  nd?: number[][];
  /** 红包（A9b）：拿到了哪几个（第 k 个拿到了，第 k 位是 1）。这一局没有红包就不写。 */
  en?: number;
  /** 踩板门（11-13）：按着的踏板（按位）、每扇门开到几成。 */
  pl?: number;
  gt?: number[];
  /** 抢金元宝（A9d）：[要攒几秒, 现在谁一个人抓着, 每个人攒了几秒…]。 */
  gd?: number[];
  /** 红包雨（11-26）：[还剩几秒, 每个人接到几个…]；天上正在掉的红包 [x, y, x, y…]。 */
  rn?: number[];
  rd?: number[];
  /** 端托盘（后厨，A10）：[托盘是第几个物件, 点心翻了没有（1 翻了）]。 */
  ty?: [number, number];
  /** 抓着冰溜子的手（雪山，A10）：每三个数一组 [第几个人, 哪只手, 最多抓几秒]，手机上手要抖。 */
  ic?: number[];
  /** 钥匙（老宅，A10）：每两个数一组 [是第几个物件, 1 找到了 + 2 用掉了（插在锁里）]。 */
  ky?: number[];
  /** 墙上的灯（老宅，A10）：亮着的（第 k 盏亮着，第 k 位是 1）。 */
  lm?: number;
  /** 拉杆（太空站，A10）：有人抓着的（第 k 根拉着，第 k 位是 1）。 */
  lr?: number;
  /** 外卖无人机（A9c）：提手在哪、在干什么（0 飞来 1 等 2 带人 3 放人 4 飞走）。 */
  dr?: [number, number, number];
  /**
   * 最近发生的事（声音、特效用），ek 是第一件的编号，后面的依次加一。
   * 同一件事跟着好几轮快照走（丢一两张也收得到），手机按编号只放一次。
   */
  e?: SimEvent[];
  ek?: number;
}

/** 结算页要的数（主机算，手机局里装进 Cast 发给每部手机，画法在 `src/results.ts`）。 */
export interface Results {
  /** 用时（秒）。 */
  time: number;
  /** 每个人摔了几次、抓了几下，下标和玩家一样。 */
  deaths: number[];
  grabs: number[];
  /** 背叛榜：[谁, 松开了谁, 几次]，多的在前。 */
  betrayals: [number, number, number][];
  /** 玩法（A7），没有就是闯关。 */
  mode?: GameMode;
  /** 赢的人（比谁先、坐不住）。 */
  winners?: number[];
  /** 比谁先分两队：每个人在第几队。 */
  teams?: number[];
  /**
   * 排名：比谁先是到终点的先后和用时（没到的秒数是 null，排在后面）；
   * 坐不住是撑了多久，赢的在前、先出局的在后。[玩家, 秒]
   */
  order?: [number, number | null][];
  /** 小目标（A9b，闯关和大团队）：每个达到没有、是不是这一局第一次拿到这颗星。 */
  goals?: Goal[];
  /** 抢金元宝（A9d）：这一场每个人赢了几局。 */
  rounds?: number[];
  /** 红包（A9b）：这一局拿到几个、这关一共几个、这一局新拿到几个（以前没拿过的）、这台主机一共攒了几个。 */
  envelopes?: { got: number; of: number; fresh: number; total: number };
  /** 护送大元宝（11-26，大厅里打开了才有）：送到终点没有。 */
  escort?: boolean;
  /** 红包雨（11-26）：每个人接到几个（下标和玩家一样）；接到的一共放进扭蛋机几个。 */
  caught?: number[];
  /** 派对夜（12-23）：这一局是时间到了停下的。 */
  late?: boolean;
}

/**
 * 手柄当遥控（11-13 Steve：「手机或者电脑投屏那边不做任何控制，只是提供大屏幕展示」）：
 * 开局、选玩法、选关、下一关、再来一次、回大厅都能在手柄上按，谁按都行，主机照做（和在主机页上点一样）。
 */
export type PadCmd =
  | { do: 'start' }
  | { do: 'again' }
  | { do: 'next' }
  | { do: 'lobby' }
  | { do: 'level'; d: -1 | 1 }
  /** 3.0：在关卡地图上直接点了哪一关（现在这一串里的）。 */
  | { do: 'pick'; id: string }
  /** 3.0：去玩今天的每日一关（on: false 是不玩了，回到原来那一串）、节日关、带来的自制关。 */
  | { do: 'daily'; on?: boolean }
  | { do: 'fest' }
  | { do: 'custom' }
  | { do: 'mode'; mode: GameMode }
  | { do: 'teams'; on: boolean }
  | { do: 'side'; side: Side }
  | { do: 'tier'; tier: Tier }
  | { do: 'holiday' }
  /** 红包扭蛋机（11-25）：扭一个（大厅里，谁按都行，电视上扭）。 */
  | { do: 'gacha' }
  /** 护送大元宝（11-26）：大厅里打开 / 关上。 */
  | { do: 'escort'; on: boolean }
  /** 红包雨（11-26，彩蛋小游戏）：结算页上「彩蛋：红包雨」。 */
  | { do: 'rain' }
  /** 精彩回放（11-26）：结算页上「▶ 精彩回放」，在电视上慢放。 */
  | { do: 'replay' }
  /** 慢一点（11-26，长辈小孩模式）：大厅里全场慢到 0.8 倍 / 照常。 */
  | { do: 'slow'; on: boolean }
  /** 派对夜（12-23）：大厅里选上（打到一半回来的接着打）/ 不玩了（这一晚的分不要了）。 */
  | { do: 'party'; on: boolean }
  /** 联机桌（12-26）：桌子的主人在自己手机上按了「大家一起回桌上」，主机就结束这局，大屏和所有手机跟着回去。 */
  | { do: 'table' }
  /** 大屏的声音（12-26）：手柄上开、关，电视边上不用留人。 */
  | { do: 'sound'; on: boolean };

/** 主机发给每个手柄的菜单：现在哪一步、玩法、关卡、人够不够、结算。变了就发、每 2 秒补一次（走房间）。 */
export interface Menu {
  phase: Phase;
  /** 单人还是多人（11-13）。 */
  side: Side;
  mode: GameMode;
  /** 大厅里能选的玩法（大团队有大关才有）。 */
  modes: GameMode[];
  /** 比谁先分两队。 */
  teams: boolean;
  /** 难度（简单、中等、困难）；这个玩法分不分难度（闯关、比谁先分）。 */
  tier: Tier;
  tiered: boolean;
  /** 全年节日限定，只在闯关里可选；旧主机没有此字段。 */
  holiday?: boolean;
  /** 第几关、一共几关、关名、这关教什么（中英都给，手柄按自己的语言显示）；闯关、大团队带这关拿到过的星（「★★☆」）。 */
  /** title（11-26）：大厅里写的关名（「3. 筷子桥」，节日关「🎄 …」不编号）；老主机没有就用 n 和 name 拼。 */
  level: { id?: string; n: number; of: number; name: { zh: string; en: string }; teach: { zh: string; en: string }; stars?: string; title?: { zh: string; en: string } };
  players: number;
  /** 这个玩法至少几个人。 */
  min: number;
  canStart: boolean;
  hasNext: boolean;
  /** 结算页（结算的时候才有）：数，和每个人的名字、颜色，这一关的标准用时。 */
  results?: Results;
  /** 结算页上的每个人，按这一局的顺序；look、seat 是 3.0 加的（手柄上画头像、认出自己）。 */
  names?: { name: string; color: string; look?: Look; seat?: string }[];
  par?: number;
  /** 红包扭蛋机（11-25）：能花的红包、扭一次几个、扭到了哪些（换装时能选）、还剩几样。 */
  gacha?: { coins: number; price: number; got: GachaId[]; left: number };
  /** 护送大元宝（11-26）：开着没有（闯关、大团队才有这一项）。 */
  escort?: boolean;
  /** 红包雨（11-26）：这一关的红包全拿到了，结算页能进彩蛋。 */
  rain?: boolean;
  /** 精彩回放（11-26，电视局的结算页）：这一局录下的那一段是什么事。 */
  replay?: { zh: string; en: string };
  /** 慢一点（11-26，长辈小孩模式）：全场慢到 0.8 倍开着没有。 */
  slow?: boolean;
  /** 3.0 的大厅（老主机没有）：现在这一串里的每一关（关卡地图）、大厅里有谁（每部手机上都画得出来）。只在大厅里发。 */
  list?: MenuLevel[];
  people?: MenuPerson[];
  /** 每日一关：今天是哪一关、正在它上面没有；节日那几天的节日关；带来的自制关。没有就不写。 */
  /** day 是温哥华的日期（手机自己去拿排行榜）；结算时也带着（刚玩的就是今天这一关）。 */
  daily?: {
    on: boolean;
    day: string;
    id: string;
    world: string;
    name: { zh: string; en: string };
    /** 追今天的第一名（12-24，src/today.ts）：一个人在每日一关上的时候才有；结算时带着刚跑完的这一次。 */
    today?: TodayView;
    /** 地图上那一格写的：今天单人榜的第一名（还空着是 null，还没问到不写）。 */
    lead?: { name: string; t: number; me?: true } | null;
  };
  fest?: { on: boolean; id: FestId; name: { zh: string; en: string } };
  custom?: { on: boolean; name: { zh: string; en: string } };
  /**
   * 派对夜（12-23，src/party.ts）：大厅里一直带着（on 是选没选着；老主机没有这一项，手机上就不出那个键），
   * 选着、正在打的时候每一步都带：今晚的五局、打到第几局、每个人的分。
   */
  party?: PartyView;
  /** 大屏的声音（12-26，电视局才有）：开着、有人关了、tap 是开着但浏览器要人去点一下大屏才让响。 */
  sound?: 'on' | 'off' | 'tap';
  /** 来追我（12-24，src/chase.ts）：一个人在闯朋友发来的那一关时才有：谁的影子、几秒、谁追过；结算时带着刚追完的这一次。 */
  chase?: ChaseView;
}

/** 关卡地图上的一关：名字、哪个世界、拿到过的星（「★★☆」，没有星的玩法不写）、是不是长关、哪个节日。 */
export interface MenuLevel {
  id: string;
  name: { zh: string; en: string };
  world: string;
  stars?: string;
  long?: boolean;
  fest?: FestId;
}

/** 大厅里的一个人：座位 id（房主、键盘玩家没有）、名字、颜色、样子、带的道具、哪一队、掉线没有。 */
export interface MenuPerson {
  seat?: string;
  name: string;
  color: string;
  look: Look;
  item?: ItemId;
  team?: number;
  off?: boolean;
  easy?: boolean;
}

/** 手机局：主机的样子名单（谁叫什么、什么颜色、什么样子），变了就发，每 2 秒也补一次。 */
export interface Cast {
  /** 收的这部手机是第几个人。 */
  me: number;
  /** off：走开了（手机断了、切出去了好几秒），头顶的名字后面写着（12-24）。 */
  players: { name: string; color: string; look: Look; off?: true }[];
  /** 到了结算页才有。 */
  results?: Results;
  /** 这一局的玩法（A7）和比谁先的分队，横幅、结算页、画面（坐不住时手抓久了要抖）用。 */
  mode?: GameMode;
  teams?: number[];
  /** 抢金元宝（A9d）这一场：打到第几局、每个人赢了几局（手机局的手机上写比分）。 */
  gold?: { round: number; wins: number[] };
  /** 自制关（11-26，关卡编辑器）：在玩自制关的时候带上它的码，手机自己解开（快照里只有 id）。 */
  custom?: string;
  /** 派对夜（12-23）：这一局最多几秒，顶上写还剩多久。 */
  limit?: number;
}

/**
 * 主机和手柄之间的话。`k` 是种类：
 * - hello：手柄每次（重新）连上房间就说一声，主机收到就发 offer。
 * - sdp / ice：WebRTC 信令（只走房间）。
 * - ping / pong：主机量往返，手柄原样回。
 * - input：手柄的每帧输入；status：主机的小包。
 * - look：手柄选的样子（帽子、眼镜、眼睛），连上时发一次，改了再发；只走房间（要可靠）。
 * - item：手柄选的道具（A9），和 look 一样。
 * - emote：手柄上点的表情（11-25），只走房间。
 * - fart：手柄上按了放屁键（11-25），只走房间。
 * - achvHave / achv：成就（11-25）：手柄连上时说自己有哪些；主机告诉手柄新拿到一个。只走房间。
 * - snap / cast：手机局里主机发给每部手机的画面快照和样子名单（见上面 Snap、Cast）。
 */
export type LinkMsg =
  | { k: 'snap'; s: Snap }
  | { k: 'cast'; c: Cast }
  | { k: 'hello' }
  | { k: 'look'; look: Look }
  /** 手柄选的道具（A9），和样子一样只走房间（要可靠），连上时发一次、改了再发。 */
  | { k: 'item'; item: ItemId }
  /** 长辈小孩模式（11-26）：这个人开 / 关，和道具一样只走房间，连上时说一次、改了再说。 */
  | { k: 'assist'; on: boolean }
  /** 表情（11-25）：手柄上点了一句，只走房间（要可靠）；主机挡住太密的。 */
  | { k: 'emote'; e: EmoteId }
  /** 放屁键（11-25）：只走房间；主机挑声音、挡住太密的。 */
  | { k: 'fart' }
  /** 成就（11-25）：手柄连上房间时说自己有哪些（每次重新连上再说一遍）。 */
  | { k: 'achvHave'; ids: AchvId[] }
  /** 成就（11-25）：主机告诉手柄新拿到一个，手机记下来。 */
  | { k: 'achv'; id: AchvId }
  /** 手柄当遥控：按了开始、下一关……（走房间，要可靠）。 */
  | { k: 'cmd'; c: PadCmd }
  /** 主机给手柄的菜单（走房间）。 */
  | { k: 'menu'; m: Menu }
  /** 观众（11-26）→ 主机：押谁先掉、起哄、投票（走房间，房间只让观众说这个、还限速）。 */
  | { k: 'crowd'; c: CrowdIn }
  /** 主机 → 所有观众（11-26）：一份账（见 src/crowd.ts 的 CrowdState），变了就发。 */
  | { k: 'crowdState'; s: CrowdState }
  | { k: 'sdp'; sdp: { type: 'offer' | 'answer'; sdp: string } }
  | { k: 'ice'; ice: { candidate: string; sdpMid: string | null; sdpMLineIndex: number | null } | null }
  | { k: 'ping'; id: number; at: number }
  | { k: 'pong'; id: number; at: number }
  | { k: 'input'; i: PadInput }
  | { k: 'status'; s: PadStatus };

/** 房间码：4 个在电视上不会认错的字符（和一起跳一样的字母表）。 */
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_RE = /^[A-HJ-NP-Z2-9]{4}$/;
export const SEAT_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
export const MAX_SEATS = 6;
/** 观众（11-26）最多几个；一个观众每秒最多跟主机说几句（攒着能一下说 CROWD_BURST 句）。 */
export const MAX_AUDIENCE = 30;
export const CROWD_RATE = 4;
export const CROWD_BURST = 8;
/**
 * 主机断开多久房间作废，有人在等的时候（12-31 起十分钟，以前 30 秒：主人的手机就是主机，他切去微信回一句话，大家就散了）。
 * 一个别人都没有的房间等得更久（src/server/room.ts 的 grace）。
 */
export const HOST_GRACE_MS = 600_000;
/** 主机这么久没说一句话（平常一秒四声 ping）：手柄上写「出去了一下」。它的连接断没断，房间不一定马上知道。 */
export const HOST_QUIET_MS = 5_000;
/** 手柄断开多久座位让出来（锁屏、换 Wi-Fi 都要能回来）。 */
export const PAD_GRACE_MS = 120_000;
/** 没人用的房间多久清掉。 */
export const IDLE_MS = 6 * 3_600_000;
/** 直连等多久没通就走中转。 */
export const DIRECT_TIMEOUT_MS = 3_000;
/** 主机量往返的间隔，和发小包的间隔。 */
export const PING_MS = 250;
export const STATUS_MS = 250;
/** 延迟表的颜色阈值（毫秒）。 */
export const RTT_WARN_MS = 60;
export const RTT_BAD_MS = 120;
/** 绕路时手柄发输入的频率（直连时每帧都发）。 */
export const RELAY_INPUT_HZ = 30;
/** 手机局：直连时每 50 ms 给每部手机一张快照，绕路时 100 ms（房间转发扛得住的量）。 */
export const SNAP_MS = 50;
export const SNAP_RELAY_MS = 100;
/**
 * 一件事跟着几轮快照走（直连每轮都发，约 0.3 秒；绕路隔一轮发一张），快照里最多带几件。
 * 按轮数不按时间：房主那部手机卡一下（过关撒纸屑那一下），事情也还在，等发出去了才算数。
 */
export const SNAP_EVENT_SENDS = 6;
export const SNAP_EVENTS_MAX = 40;
/** 样子名单没变也隔多久补发一次。 */
export const CAST_MS = 2000;
