/**
 * 来追我（12-24，Steve：「继续」，12-24 凌晨提的）：一个人到顶以后，把自己最快那一次的影子发给朋友。朋友点开链接就是同一关，
 * 影子陪着跑，到顶告诉他快几秒、慢几秒，追过的人排一张榜，他也能把自己的影子回敬过来。
 *
 * 这里是主机页和房间服务器都用的：发什么、存什么、收拾干净、排榜。不碰 DOM、不读关卡。
 * 存在哪：房间服务器（src/server/chase.ts），一条链接一个盒子，30 天没人追就清掉。
 * 只有自己按了「让朋友来追」才上传；名字是自己起的（和每日一关的榜一样只收拾、不审），不记地址、手机编号。
 */
import { cleanName, WHO_RE } from './daily';
import { cleanLook, type Look } from './look';
import { CODE_ALPHABET } from './net/protocol';

/** 链接里的编号：八个字，和房间码一样不用容易看错的字母。 */
export const CHASE_LEN = 8;
export const CHASE_RE = new RegExp(`^[${CODE_ALPHABET}]{${CHASE_LEN}}$`);
/** 地址里的样子：/hang-on/c/ABCD2345。 */
export const CHASE_PATH = /^\/hang-on\/c\/([A-Za-z0-9]{8})\/?$/;
/** 几天没人追就清掉。 */
export const CHASE_DAYS = 30;
/** 一次最长几秒（影子一秒一百多个字，太长的不收）。 */
export const CHASE_MAX_S = 600;
/** 一份最多多少个字（十分钟的影子不到九万）。 */
export const CHASE_MAX_BODY = 100_000;
/** 影子一秒几张、一张几个字节（src/host/shadow.ts 的那一套）。 */
export const FRAME_HZ = 12;
export const FRAME_BYTES = 9;

/** 跑的那个人和他跑成什么样。 */
export interface Runner {
  name: string;
  look: Look;
  /** 用了几秒。 */
  t: number;
  /** 开着长辈小孩模式（名字后面一棵小苗，和每日一关的榜一样）。 */
  assist?: true;
}
/** 发出去的那一份（POST /hang-on/api/chase）。 */
export interface ChaseIn extends Runner {
  level: string;
  /** 哪一版关卡（shadow.ts 的 stamp）。 */
  v: string;
  /** 每个检查点第几秒到的。 */
  cp: number[];
  /** 影子，一张九个字节（base64）。 */
  d: string;
  /** 这台设备的随机号（`hang-on:board-id`），不给别人看。 */
  who: string;
  /** 发的人用的哪种话：发到聊天里的标题照这个写。 */
  lang: 'zh' | 'en';
  /** 回敬的：他刚追上了谁。 */
  beat?: string;
}
/** 追完交上去的那一份（POST /hang-on/api/chase/编号）。 */
export interface ChaseRun extends Runner {
  who: string;
}
/** 榜上的一条。 */
export interface ChaseRow extends Runner {
  at: number;
  /** 问的这台设备的。 */
  me?: true;
}
/** 追过的人：前几名，一共几个人追过、几个人追上了。 */
export interface ChaseBoard {
  rows: ChaseRow[];
  of: number;
  won: number;
}
/** 点开链接拿到的（GET /hang-on/api/chase/编号，也写在页面里）。 */
export interface Chase extends Omit<ChaseIn, 'who'>, ChaseBoard {
  id: string;
  at: number;
}
/** 交了以后回的：榜，和这台设备排第几（没排上是 null）、它最快的一次。 */
export interface ChaseAnswer extends ChaseBoard {
  rank: number | null;
  best: number;
}

/** 大厅的卡片、结算页照着画的那一块（Menu.chase）。 */
export interface ChaseView extends Runner, ChaseBoard {
  /** 这是这台设备自己发出去的。 */
  own?: true;
  /** 发出来以后这一关改过：影子对不上了，只比时间。 */
  old?: true;
  /** 刚追完的这一次（结算时才有）：几秒，成绩交上去了没有；交上去以后是榜上第几、自己最快几秒。 */
  run?: { t: number; state: 'sending' | 'done' | 'failed'; rank: number | null; best: number };
}
/** 追完是什么结果。 */
export type ChaseOutcome = 'won' | 'lost' | 'tie';

const obj = (x: unknown): Record<string, unknown> | null => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : null);
const round = (n: number): number => Math.round(n * 100) / 100;

function runner(b: Record<string, unknown>): (Runner & { who: string }) | null {
  const { t, who } = b;
  if (typeof who !== 'string' || !WHO_RE.test(who)) return null;
  if (typeof t !== 'number' || !Number.isFinite(t) || t < 3 || t > CHASE_MAX_S) return null;
  return { name: cleanName(b.name) || '糯米团', look: cleanLook(b.look), t: round(t), ...(b.assist === true ? { assist: true as const } : {}), who };
}

/** 收拾追完交上来的；不对的整个不要。 */
export function cleanChaseRun(body: unknown): ChaseRun | null {
  const b = obj(body);
  return b ? runner(b) : null;
}

/** 收拾发上来的影子；不对的整个不要（张数和用时对不上的也不要）。 */
export function cleanChase(body: unknown): ChaseIn | null {
  const b = obj(body);
  const r = b && runner(b);
  if (!b || !r) return null;
  const { level, v, d, cp } = b;
  if (typeof level !== 'string' || !/^[a-z]+-[a-z0-9]{2,12}$/.test(level)) return null;
  if (typeof v !== 'string' || !/^[a-z0-9]{1,8}$/.test(v)) return null;
  if (typeof d !== 'string' || d.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(d)) return null;
  const bytes = (d.length / 4) * 3 - (d.endsWith('==') ? 2 : d.endsWith('=') ? 1 : 0);
  if (bytes % FRAME_BYTES !== 0 || Math.abs(bytes / FRAME_BYTES - r.t * FRAME_HZ) > FRAME_HZ * 2) return null;
  if (!Array.isArray(cp) || cp.length > 24 || !cp.every((n, i) => typeof n === 'number' && Number.isFinite(n) && n >= (i ? (cp[i - 1] as number) : 0) && n <= r.t + 0.01)) return null;
  const beat = cleanName(b.beat);
  return { ...r, level, v, d, cp: (cp as number[]).map(round), lang: b.lang === 'en' ? 'en' : 'zh', ...(beat ? { beat } : {}) };
}

/** 排榜：快的在前，一样快的先来的在前。 */
export const faster = (a: Pick<ChaseRow, 't' | 'at'>, b: Pick<ChaseRow, 't' | 'at'>): number => a.t - b.t || a.at - b.at;

/** 差几秒：负的是比他快。差不到半个 0.1 秒算一样快。 */
export function gapOf(mine: number, his: number): number {
  const d = round(mine - his);
  return Math.abs(d) < 0.05 ? 0 : d;
}

export const outcomeOf = (mine: number, his: number): ChaseOutcome => {
  const d = gapOf(mine, his);
  return d < 0 ? 'won' : d > 0 ? 'lost' : 'tie';
};

/** 结算页那张榜的一行：第几、谁、几秒；ghost 是被追的那个影子，me 是这台设备。 */
export interface ChaseLine extends Runner {
  rank: number | null;
  ghost?: true;
  me?: true;
}
/**
 * 结算页、「谁追过」画的榜：追过的人加上被追的影子，照快慢排在一起。
 * 成绩还没交上去（或者没交成）就先自己排；自己排在前几名以外的，补在最后一行。
 */
export function chaseLines(v: ChaseView, me: Omit<Runner, 't'> | null): ChaseLine[] {
  const ghost: ChaseLine = { name: v.name, look: v.look, t: v.t, ...(v.assist ? { assist: true as const } : {}), rank: null, ghost: true };
  const rows: ChaseLine[] = v.rows.map((r, i) => ({ name: r.name, look: r.look, t: r.t, ...(r.assist ? { assist: true as const } : {}), rank: i + 1, ...(r.me ? { me: true as const } : {}) }));
  if (me && v.run && !v.own) {
    const old = rows.find((r) => r.me);
    const t = v.run.state === 'done' ? v.run.best : Math.min(v.run.t, old?.t ?? Infinity);
    const mine: ChaseLine = { name: me.name, look: me.look, ...(me.assist ? { assist: true as const } : {}), t, rank: v.run.state === 'done' ? v.run.rank : null, me: true };
    if (old) rows[rows.indexOf(old)] = mine;
    else rows.push(mine);
  }
  rows.push(ghost);
  // 一样快的：追的人排在影子前面（追上了）
  return rows.sort((a, b) => a.t - b.t || (a.ghost ? 1 : 0) - (b.ghost ? 1 : 0));
}

/** 编一个新的编号。 */
export function chaseId(random: (n: number) => number): string {
  return Array.from({ length: CHASE_LEN }, () => CODE_ALPHABET[random(CODE_ALPHABET.length)]).join('');
}

/** 「42.3 秒 / 42.3 s」「1:23.4」。 */
export function chaseTime(t: number, lang: 'zh' | 'en'): string {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  // 59.96 四舍五入成 60.0：算进一分钟
  if (Math.round(s * 10) >= 600) return `${m + 1}:00.0`;
  return m ? `${m}:${s.toFixed(1).padStart(4, '0')}` : `${s.toFixed(1)} ${lang === 'zh' ? '秒' : 's'}`;
}

/** 「42.3 秒到顶」「1:23.4 到顶」。 */
const topped = (t: number): string => {
  const s = chaseTime(t, 'zh');
  return `${s}${s.endsWith('秒') ? '' : ' '}到顶`;
};
/** 链接发到聊天里的标题、说明：照发的人用的话写。 */
export function chaseWords(c: Pick<Chase, 'name' | 't' | 'lang' | 'beat'>): { title: string; about: string } {
  const t = chaseTime(c.t, c.lang);
  if (c.lang === 'en')
    return {
      title: c.beat ? `${c.name} caught ${c.beat}: ${t} to the top. Your turn!` : `${c.name} made it to the top in ${t}. Catch me!`,
      about: 'Same level, with their shadow climbing beside you. Opens in your browser, nothing to install.',
    };
  return {
    title: c.beat ? `${c.name} 追上了 ${c.beat}：${topped(c.t)}，轮到你了！` : `${c.name} ${topped(c.t)}，来追我！`,
    about: '同一关，影子陪着你爬，看看谁快。手机打开就玩，不用下载。',
  };
}
/** 打开那几秒写的一句，中英文都要（看的人不一定和发的人用一种话）。 */
export const chaseBoot = (c: Pick<Chase, 'name' | 't'>): { zh: string; en: string } => ({ zh: `${c.name} ${topped(c.t)}，等你来追…`, en: `${c.name}, ${chaseTime(c.t, 'en')}. Catch them if you can…` });
