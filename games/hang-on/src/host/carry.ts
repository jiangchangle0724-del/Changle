/**
 * 主人出去再回来（12-31）：这台设备开着哪个房间、玩到哪儿了，记一份在这台设备上。
 *
 * 主机页就是这一局：手机切去微信一会儿，网页多半就被系统收掉，回来是重新打开的一页；不小心刷新、按了返回又进来也一样。
 * 以前重新打开就是另开一个房间，朋友留在原来那个里干等，过半分钟就散了。现在照这一份接着用原来的房间、原来那一关、
 * 派对夜的比分，朋友什么都不用做。
 *
 * 网页还在（切出去一会儿就回来了）用不着这一份：那一局原样停在那儿，接着爬。真的重新打开的，这一关重新倒数一次。
 *
 * 这里只管记和认，不碰画面；什么时候记、怎么摆回去在 src/host/main.ts。
 */
import { CODE_RE, HOST_GRACE_MS, IDLE_MS } from '../net/protocol';
import type { PartyKept } from '../party';
import type { GameMode } from '../physics/world';
import type { Side, Tier } from '../sides';

/** 大厅里选着什么。 */
export interface Pick {
  mode: GameMode;
  teams: boolean;
  side: Side;
  /** 没人点过单人多人，跟着人数走。 */
  auto: boolean;
  tier: Tier;
  daily: boolean;
  custom: boolean;
  holiday: boolean;
  escort: boolean;
  level: string;
  /** 照几个人选的关。 */
  n: number;
}
/** 派对夜、红包雨以前在玩什么，完了换回去。 */
export interface Before {
  mode: GameMode;
  side: Side;
  tier: Tier;
  levelIndex: number;
  dailyOn: boolean;
  customOn: boolean;
  holidayOn: boolean;
}
export interface Carry {
  v: 1;
  code: string;
  /** 手机局（主人的手机就是主机）还是电视局：换过来就不是同一个房间了。 */
  phone: boolean;
  /** 联机桌开的房：码在地址里，别的页面不认它。 */
  table?: true;
  /** 这一页的地址后面那一串。 */
  search: string;
  /** 什么时候记的；那时候房间里有没有别人（没有别人的房间等得久）。 */
  at: number;
  others: boolean;
  /** 哪一天：每日一关只在当天接着玩。 */
  day: string;
  pick: Pick;
  party?: PartyKept & { on: boolean; from: Before | null };
  rain?: { mode: GameMode; levelIndex: number };
  /** 抢元宝打到第几局，谁赢了几局、前面几局用了多久、各摔了几次。 */
  gold?: { round: number; time: number; wins: Record<string, number>; deaths: Record<string, number> };
}

const KEY = 'hang-on:carry';

function read(store: Storage | undefined, now: number): Carry | null {
  try {
    const text = store?.getItem(KEY);
    if (!text) return null;
    try {
      const c = JSON.parse(text) as Carry | null;
      if (c?.v === 1 && CODE_RE.test(c.code) && typeof c.pick?.level === 'string' && now - c.at < (c.others ? HOST_GRACE_MS : IDLE_MS)) return c;
    } catch {
      // 记坏了
    }
    // 坏的、过期的不留着：里面有朋友的名字
    store?.removeItem(KEY);
  } catch {
    // 读不了就当没有
  }
  return null;
}
const stores = (): { tab?: Storage; device?: Storage } => {
  try {
    return { tab: sessionStorage, device: localStorage };
  } catch {
    return {};
  }
};

/** 记着的那一份。mine：就是这个标签页记的（刷新、被系统收掉又打开），一定是自己的；不然是这台设备上别的标签页的。 */
export function carried(now: number): { c: Carry; mine: boolean } | null {
  const { tab, device } = stores();
  const own = read(tab, now);
  if (own) return { c: own, mine: true };
  const other = read(device, now);
  return other ? { c: other, mine: false } : null;
}
export function putCarry(c: Carry): void {
  const text = JSON.stringify(c);
  const { tab, device } = stores();
  for (const s of [tab, device]) {
    try {
      s?.setItem(KEY, text);
    } catch {
      // 记不住就记不住
    }
  }
}
/** 房间没了、自己关的：不再认它。code：只有记着的是这个房间才擦（另一个标签页的不动）。 */
export function dropCarry(code: string): void {
  const { tab, device } = stores();
  for (const s of [tab, device]) {
    try {
      if ((JSON.parse(s?.getItem(KEY) ?? 'null') as Carry | null)?.code === code) s?.removeItem(KEY);
    } catch {
      // 同上
    }
  }
}

/** 地址里没有指名要玩什么（只有从哪儿来的、检查用的那几个）。 */
const PLAIN = new Set(['from', 'phone', 'render', 'fest', 'relay', 'z']);
const plain = (search: string): boolean => [...new URLSearchParams(search).keys()].every((k) => PLAIN.has(k));

/**
 * 这一页打开的时候，要不要先问问那个房间还在不在。手机局还是电视局变了的、指名要玩别的（每日一关的链接、朋友的影子、
 * 自己做的关）不问，照常开新的。
 */
export const mayTake = (had: { c: Carry; mine: boolean }, page: { phone: boolean; search: string }): boolean =>
  !had.c.table && had.c.phone === page.phone && ((had.mine && had.c.search === page.search) || plain(page.search));

/** 房间那边怎么说（`GET /hang-on/api/rooms/CODE`）：还在，而且是自己这一页的、或者正空着等主人，就回去。 */
export const stillOurs = (s: { exists?: unknown; phase?: unknown; waiting?: unknown } | null, mine: boolean): boolean =>
  s?.exists === true && s.phase !== 'over' && (mine || s.waiting === true);
