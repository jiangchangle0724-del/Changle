/**
 * 关卡表：levels/*.json 里所有关，按 id 末尾的号排；
 * 最后附上彩蛋关「桌上杂技」。A1 的手感原型关不进大厅，开发页 `?level=proto-01` 还能开。
 * 每种玩法有自己的一串（`levelsFor`）：简单保留，旧中等和旧困难合为中等，v2 关进困难，
 * 大团队用 levels/team/ 里的大关（C9），坐不住用场地（src/physics/arenas.ts）。
 * 节日关（11-26）：levels/fest/ 里的关，节日那几天排在闯关、比谁先简单那一串最前面（`levelsFor` 的 fest）。
 */
import { isCustom } from './custom';
import { dailyIndex } from './daily';
import { FEST_IDS, FESTS, type FestId } from './fest';
import { pickLang } from './i18n';
import type { PartyPools } from './party';
import { arenaLevels, goldArenas } from './physics/arenas';
import { ARM_LEN, CFG } from './physics/config';
import { boulderLevel, gadgetsLevel, gatesLevel, houseLevel, kitchenLevel, machinesLevel, sampleLevel, scrollLevel, showcaseLevel, snowLevel, spaceLevel, type Level } from './physics/level';
import type { GameMode } from './physics/world';
import type { Side, Tier } from './sides';

const files = import.meta.glob('../levels/*.json', { eager: true, import: 'default' }) as Record<string, Level>;
const teamFiles = import.meta.glob('../levels/team/*.json', { eager: true, import: 'default' }) as Record<string, Level>;
const multiFiles = import.meta.glob('../levels/multi/*.json', { eager: true, import: 'default' }) as Record<string, Level>;
const festFiles = import.meta.glob('../levels/fest/*.json', { eager: true, import: 'default' }) as Record<string, Level>;

/** id 末尾的号（table-01 → 1，van-19 → 19），没有号的排最后。 */
const order = (l: Level): number => Number(/(\d+)$/.exec(l.id)?.[1] ?? Infinity);
const sorted = (list: Record<string, Level>): Level[] => Object.values(list).sort((a, b) => order(a) - order(b) || a.id.localeCompare(b.id));

export const LEVELS: Level[] = [...sorted(files), showcaseLevel()];
/** 隔得超过双臂可及距离、必须同时拉住的拉杆不能进单人池。 */
export function soloLevel(level: Level): boolean {
  if (level.solo === false) return false;
  if (level.v2 && level.players && !(level.players[0] <= 1 && level.players[1] >= 1)) return false;
  const inSolo = (part: { players?: [number, number] }): boolean => !part.players || (part.players[0] <= 1 && part.players[1] >= 1);
  const span = 2 * (ARM_LEN + CFG.shoulderDX + CFG.handR + CFG.grabPad);
  return !level.gates?.some((gate) => {
    if (!gate.all || !inSolo(gate)) return false;
    const levers = level.levers?.filter((lever) => inSolo(lever) && lever.opens.split(/\s+/).includes(gate.id)) ?? [];
    return levers.some((a, i) => levers.slice(i + 1).some((b) => Math.hypot(a.x - b.x, a.y - b.y) > span));
  });
}
/** v2 的人数是整关的范围，和 Rect.players（按人数摆机关）分开。 */
export function levelForPlayers(level: Level, players: number): boolean {
  return !level.v2 || !level.players || (players >= level.players[0] && players <= level.players[1]);
}
export const SOLO_LEVELS: Level[] = LEVELS.filter(soloLevel);
/** 大团队（4 到 6 个人）的大关：C9 做好放进 levels/team/ 就有，没有的时候大厅里不出这个玩法。 */
export const TEAM_LEVELS: Level[] = sorted(teamFiles);
/** 坐不住的场地。 */
export const ARENAS: Level[] = arenaLevels();
/** 抢金元宝（A9d）的场地。 */
export const GOLD_ARENAS: Level[] = goldArenas();
/**
 * 多人非配合不可的关（11-13，Codex 的 C14 做，放进 levels/multi/）：多人的一起闯关按难度从这里选，
 * 这一档还没有的时候用和单人一样的那一串。
 */
export const MULTI_LEVELS: Level[] = sorted(multiFiles);
/** 节日关（11-26，Codex 的 C19 做，放进 levels/fest/）：一个节日一关，写着 `fest`。 */
export const FEST_LEVELS: Level[] = Object.values(festFiles).filter((l) => !!l.fest && FEST_IDS.includes(l.fest));
/**
 * 每日一关保留 C35 以前的简单、中等池（原规则档 <= 1），不随大厅难度重排扩池。
 * 不要彩蛋关「桌上杂技」、多人才能过的关和节日关，按关卡表的顺序。
 * 加了新关这一串会变，那天以后的每日一关跟着重排（同一天大家还是同一关）。
 */
export const DAILY_LEVELS: Level[] = SOLO_LEVELS.filter((l) => l.id !== 'bonus-01' && ruleTierOfLevel(l) <= 1);
/** 这一天（温哥华的日期，`vancouverDay`）的每日一关。 */
export function dailyLevel(day: string): Level {
  return DAILY_LEVELS[dailyIndex(day, DAILY_LEVELS.length)] as Level;
}
/** 这个节日的关（还没做好是 undefined）。 */
export function festLevel(fest: FestId | null | undefined, list: readonly Level[] = FEST_LEVELS): Level | undefined {
  return fest ? list.find((l) => l.fest === fest) : undefined;
}

/**
 * 大厅难度（C35）：v2 的 tier: 2 是困难；旧关 1 到 6 号和彩蛋关简单，7 号起中等。
 * 旧关显式 tier: 0/1 保留，旧 tier: 2 归中等。只重排菜单，不改变每关的规则。
 * 单人只选一人可过的关；一起闯关有独立多人关池。
 */
export function tierOfLevel(l: Level): Tier {
  if (!l.v2 && l.tier === 2) return 1;
  if (l.tier !== undefined) return l.tier;
  return order(l) <= 6 ? 0 : 1;
}

/** 每关原有的规则档：手酸、音乐和回放验收用，不随大厅难度重排。 */
export function ruleTierOfLevel(l: Level): Tier {
  if (l.tier !== undefined) return l.tier;
  const n = order(l);
  return n <= 6 ? 0 : n <= 12 ? 1 : 2;
}

/**
 * 每种玩法从哪一串里选关；闯关、比谁先按难度分（不给难度是全部）。多人的一起闯关这一档有多人的关就用多人的。
 * tier 为 holiday 时，闯关只选圣诞、春节、万圣节、中秋四关（单人多人相同）。
 * fest：现在是哪个节日（`festNow`），有这个节日的关就排在闯关、比谁先简单那一串最前面（单人多人都是）。
 */
export function levelsFor(mode: GameMode, tier?: Tier | 'holiday', side: Side = 'solo', fest: FestId | null = null, fests: readonly Level[] = FEST_LEVELS, players: number = side === 'solo' ? 1 : 2): Level[] {
  const playable = (list: Level[]): Level[] => list.filter((l) => levelForPlayers(l, mode === 'race' || side === 'solo' ? 1 : players));
  if (mode === 'team') return playable(TEAM_LEVELS);
  if (mode === 'last') return ARENAS;
  if (mode === 'gold' || mode === 'rain') return GOLD_ARENAS;
  // 比谁先每个人各跑各的，也必须是一个人能过的关。
  const singles = LEVELS.filter(soloLevel);
  // 节日限定全年可选，固定顺序；别的玩法仍用原来的关卡。
  if (tier === 'holiday') {
    if (mode === 'climb') return playable((['xmas', 'cny', 'halloween', 'midautumn'] as const).flatMap((id) => {
      const level = festLevel(id, fests);
      return level && (side !== 'solo' || soloLevel(level)) ? [level] : [];
    }));
    tier = 0;
  }
  const festive = tier === 0 && (mode === 'climb' || mode === 'race') ? festLevel(fest, fests) : undefined;
  const multi = MULTI_LEVELS.filter((l) => tier === undefined || tierOfLevel(l) === tier);
  // 先决定关池，再筛人数；人数不符不能退回单人关。
  const source = mode === 'climb' && side === 'multi' && multi.length ? multi : singles;
  const list = source.filter((l) => tier === undefined || tierOfLevel(l) === tier);
  return playable(festive && ((side !== 'solo' && mode !== 'race') || soloLevel(festive)) ? [festive, ...list] : list);
}

/**
 * 派对夜（12-23）用的关：短、没有长关、第一次来的人也爬得动。一局有时限，难的关大家全卡在第一道缝上就没意思了。
 * 一起闯关每关三个红包（谁捡到归谁）；比谁先每一关一个人都过得去。
 */
export const PARTY_CLIMB = ['table-01', 'table-02', 'table-03', 'table-04', 'table-05', 'kitchen-25', 'kitchen-27', 'house-38', 'house-39', 'van-07', 'van-08', 'van-09', 'van-12'];
export const PARTY_RACE = ['table-02', 'table-03', 'table-04', 'table-05', 'kitchen-25', 'kitchen-27', 'house-38', 'house-39', 'van-07', 'van-08', 'van-09', 'van-11', 'van-12'];
/** 节日那几天，压轴先用节日关（中秋那关要两分多钟，太长，不用）。 */
export const PARTY_FEST: readonly FestId[] = ['xmas', 'cny', 'halloween'];

export function partyPools(fest: FestId | null, recent: readonly string[] = []): PartyPools {
  const pick = (ids: readonly string[]): Level[] => ids.flatMap((id) => LEVELS.find((l) => l.id === id) ?? []);
  const special = fest && PARTY_FEST.includes(fest) ? festLevel(fest) : undefined;
  return {
    levels: { rain: GOLD_ARENAS, gold: GOLD_ARENAS, last: ARENAS, climb: pick(PARTY_CLIMB), race: [...(special ? [special] : []), ...pick(PARTY_RACE)] },
    recent,
    ...(special ? { finale: special.id } : {}),
  };
}

/** 自制关（11-26，关卡编辑器）：手机局里收到房主发来的码、解开以后放在这里，快照按 id 找得到。 */
const customs = new Map<string, Level>();
export function addCustom(level: Level): void {
  if (customs.size > 20) customs.clear();
  customs.set(level.id, level);
}
export function levelById(id: string | null | undefined): Level | undefined {
  if (id && customs.has(id)) return customs.get(id);
  if (id === 'proto-01') return sampleLevel();
  if (id === 'proto-02') return machinesLevel('table');
  if (id === 'proto-03') return machinesLevel('van');
  if (id === 'proto-04') return gatesLevel();
  if (id === 'proto-05') return kitchenLevel();
  if (id === 'proto-06') return snowLevel();
  if (id === 'proto-07') return houseLevel();
  if (id === 'proto-08') return spaceLevel();
  if (id === 'proto-09') return gadgetsLevel();
  if (id === 'proto-10') return boulderLevel();
  if (id === 'proto-11') return scrollLevel();
  return LEVELS.find((l) => l.id === id) ?? MULTI_LEVELS.find((l) => l.id === id) ?? TEAM_LEVELS.find((l) => l.id === id) ?? ARENAS.find((l) => l.id === id) ?? GOLD_ARENAS.find((l) => l.id === id) ?? FEST_LEVELS.find((l) => l.id === id);
}

/** 关卡教的那件事，给人看的话。 */
const TEACHES: Record<string, { zh: string; en: string }> = {
  crawl: { zh: '抓地爬', en: 'Crawl' },
  gap: { zh: '过缝', en: 'The gap' },
  swing: { zh: '荡', en: 'Swing' },
  climb: { zh: '攀', en: 'Climb' },
  rope: { zh: '荡绳子', en: 'Rope' },
  chain: { zh: '连成一串', en: 'Chain up' },
  door: { zh: '夹门', en: 'Doors' },
  balance: { zh: '平衡', en: 'Balance' },
  throw: { zh: '丢队友', en: 'Throw a friend' },
  ice: { zh: '滑', en: 'Slippery' },
  combine: { zh: '全套', en: 'Everything' },
  all: { zh: '全套', en: 'Everything' },
  // 多人的关（C14）：踩着队友上去、一个人按着踏板一个人过门
  boost: { zh: '踩着队友上去', en: 'Boost a friend' },
  hold: { zh: '一个按着，一个过去', en: 'Hold it for a friend' },
  // 大团队的大关（C9）
  longchain: { zh: '三个人以上连成一串', en: 'A chain of three or more' },
  counterweight: { zh: '几个人一起压', en: 'Weigh it down together' },
  relay: { zh: '一个个递上去', en: 'Pass each other up' },
  // 后厨（A10，C10 做关）
  steam: { zh: '蒸笼喷汽，站上去等它把你托起来', en: 'Ride the steam from the steamers' },
  tray: { zh: '把点心端到终点，抓托盘中间才端得平', en: 'Carry the dim sum to the top. Hold the tray in the middle to keep it level' },
  // 雪山（A10，C11 做关）
  lift: { zh: '坐缆椅、缆车，到站前下车', en: 'Ride the chairlift and get off before the station' },
  slip: { zh: '冰溜子抓不久，快快倒手', en: 'Ice slips out of your hands. Swap hands fast' },
  // 老宅（A10，C12 做关）
  key: { zh: '找到钥匙，拿到锁着的门上', en: 'Find the key and bring it to the locked door' },
  dark: { zh: '黑屋子里点灯、提着灯笼走', en: 'Light the lamps and carry a lantern through the dark' },
  // 太空站（A10，C13 做关）
  float: { zh: '失重舱里抓着扶手飘过去，摇杆能轻轻喷气', en: 'Float through zero gravity. Push off the handrails, and the stick gives a little thrust' },
  lever: { zh: '几个人一起拉住拉杆，舱门才开', en: 'Hold the levers together to open the hatch' },
  // 新机关（A12），长关（A13）用
  tide: { zh: '底下在涨水，别停下', en: 'The water is rising. Keep climbing' },
  crumble: { zh: '台子一踩就塌，踩一下赶紧走', en: 'Platforms crumble under you. Step and go' },
  pendulum: { zh: '躲开荡过来的锤，或者抓着它荡过去', en: 'Dodge the swinging weights, or ride one across' },
  wind: { zh: '起风了先抓紧，风停了再走', en: 'Hold tight when the wind blows, move when it stops' },
  // 推大石头、卷屏（11-26，C18 做关）
  boulder: { zh: '大石头几个人一起推：填沟当桥、压住踏板', en: 'Push the boulder together: fill a gap or hold down a plate' },
  scroll: { zh: '屏幕自己往前走，掉队的会被甩掉', en: 'The screen keeps moving. Fall behind and you are out' },
};

/** 老机关关的挑战内容，与大厅的难度档分开。 */
const HARD: Record<string, { zh: string; en: string }> = {
  spike: { zh: '尖刺', en: 'Spikes' },
  hot: { zh: '烫手', en: 'Hot stuff' },
  zap: { zh: '带电', en: 'Live wires' },
  mover: { zh: '会动的台子', en: 'Moving platforms' },
  spinner: { zh: '转杆', en: 'Spinning bars' },
  gauntlet: { zh: '连环机关', en: 'Gauntlet' },
};

/** 「这关教：…」「机关：…」，中英两套（手柄当遥控时发给手机，手机按自己的语言显示）。 */
export function teachText(l: Level): { zh: string; en: string } {
  if (l.arena) return { zh: '平台一块块塌，一个地方抓久了手会滑', en: 'Platforms crumble one by one, and hands slip if you hang on too long' };
  if (!l.teaches) return { zh: '', en: '' };
  // 长关（A13）前面带一句
  const pre = l.long ? { zh: '长关 · ', en: 'Long level · ' } : { zh: '', en: '' };
  const h = HARD[l.teaches];
  if (h) return { zh: `${pre.zh}机关：${h.zh}`, en: `${pre.en}Obstacles: ${h.en}` };
  const t = TEACHES[l.teaches];
  return { zh: `${pre.zh}这关教：${t?.zh ?? l.teaches}`, en: `${pre.en}This level teaches: ${t?.en ?? l.teaches}` };
}

/** 手酸（A11）的一句话：分难度的玩法里，中等、困难的关在「这关教」后面带上。 */
export const TIRED_NOTE = { zh: '挂久了手会酸，站一会儿就好', en: 'Hands tire if you hang too long. Stand to rest' };
export function withTiredNote(t: { zh: string; en: string }, on: boolean): { zh: string; en: string } {
  if (!on) return t;
  return { zh: t.zh ? `${t.zh} · ${TIRED_NOTE.zh}` : TIRED_NOTE.zh, en: t.en ? `${t.en} · ${TIRED_NOTE.en}` : TIRED_NOTE.en };
}

/** 关卡给人看的名字（当前语言）。 */
/**
 * 大厅、倒数里写的关名：「3. 筷子桥」。节日关不编号，写节日的标记（「🎄 …」）；
 * list：这关所在的那一串，最前面是节日关的话后面的号往前挪一个（节日那几天简单的关还是 1 到 6）。
 */
export function levelTitle(l: Level, i: number, list?: readonly Level[]): string {
  return pickLang(levelLabel(l, i, list));
}
/** 关名两种话都要（手柄的菜单跟着手机的语言写，`Menu.level.title`）。 */
export function levelLabel(l: Level, i: number, list?: readonly Level[]): { zh: string; en: string } {
  const name = l.name ?? { zh: l.id, en: l.id };
  if (l.fest) return { zh: `${FESTS[l.fest].emoji} ${name.zh}`, en: `${FESTS[l.fest].emoji} ${name.en}` };
  if (isCustom(l)) return { zh: `🛠 ${name.zh}`, en: `🛠 ${name.en}` };
  const n = i + 1 - (list?.[0]?.fest ? 1 : 0);
  return { zh: `${n}. ${name.zh}`, en: `${n}. ${name.en}` };
}
