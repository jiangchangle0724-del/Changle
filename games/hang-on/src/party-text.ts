/** 派对夜给人看的话，中英两套：每种玩法叫什么、怎么赢、怎么记分，颁奖的名头。主机和手机都用。 */
import { ENVELOPE_POINTS, FINALE, PARTY_HOLD, TOP_POINTS, type Award, type AwardId, type PartyKind, type PartyRound } from './party';

type Words = { zh: string; en: string };

const NAMES: Record<PartyKind, Words> = {
  rain: { zh: '接红包', en: 'Envelope rain' },
  last: { zh: '坐不住', en: 'Last one hanging' },
  climb: { zh: '一起闯关', en: 'Climb together' },
  gold: { zh: '抢元宝', en: 'Grab the gold' },
  race: { zh: '比谁先', en: 'Race' },
};
export const kindName = (k: PartyKind): Words => NAMES[k];

/** 怎么赢，一句话：倒数的时候、记分板的「下一局」那张卡上写。 */
const HOW: Record<PartyKind, Words> = {
  rain: { zh: '红包从天上掉，碰到就算接到，接得多的赢', en: 'Red envelopes fall from the sky. Touch to catch. Most catches wins' },
  last: { zh: '台子会塌，手抓久了会滑，最后还挂着的赢', en: 'Platforms crumble and hands slip. The last one hanging wins' },
  climb: { zh: '大家一起到顶。路上三个红包，谁捡到归谁', en: 'Reach the top together. Envelopes go to whoever grabs them' },
  gold: { zh: `抢中间的金元宝，先自己一个人抱满 ${PARTY_HOLD} 秒的赢`, en: `Grab the gold. First to hold it alone for ${PARTY_HOLD} seconds wins` },
  race: { zh: '各跑各的，先到顶的赢，拽别人也算', en: 'First to the top wins, and grabbing others is fair game' },
};
export const kindHow = (k: PartyKind): Words => HOW[k];

/** 怎么记分：几个小牌子。压轴局只写翻倍（前四局都写过了）。 */
export function kindRules(k: PartyKind, finale: boolean): Words[] {
  if (finale) return [{ zh: `压轴局，分数 ×${FINALE}`, en: `Finale: points ×${FINALE}` }];
  return k === 'climb'
    ? [
        { zh: `全员到顶，每人 +${TOP_POINTS} 分`, en: `All make it: +${TOP_POINTS}` },
        { zh: `一个红包 +${ENVELOPE_POINTS} 分`, en: `Envelope: +${ENVELOPE_POINTS}` },
      ]
    : [{ zh: '上场 +1 分，每赢一个人再 +1 分', en: '+1 for playing, +1 per player you beat' }];
}

/** 「第 2 局 · 坐不住」。 */
export function roundTitle(rounds: readonly PartyRound[], at: number): Words {
  const r = rounds[at];
  const k = r ? NAMES[r.kind] : { zh: '', en: '' };
  const last = at === rounds.length - 1;
  return { zh: `${last ? '压轴局' : `第 ${at + 1} 局`} · ${k.zh}`, en: `${last ? 'Finale' : `Round ${at + 1}`} · ${k.en}` };
}

/** 名头，和后面那句数。 */
const AWARDS: Record<AwardId, { name: Words; note: (n: number) => Words }> = {
  falls: { name: { zh: '今晚的汤圆', en: 'Tonight’s dumpling' }, note: (n) => ({ zh: `摔了 ${n} 次`, en: `${n} falls` }) },
  grabs: { name: { zh: '抓王', en: 'Best grip' }, note: (n) => ({ zh: `抓了 ${n} 下`, en: `${n} grabs` }) },
  drops: { name: { zh: '放手王', en: 'Butterfingers' }, note: (n) => ({ zh: `放掉别人 ${n} 次`, en: `dropped friends ${n} times` }) },
  envelopes: { name: { zh: '红包大户', en: 'Big earner' }, note: (n) => ({ zh: `${n} 个红包`, en: `${n} envelopes` }) },
  saves: { name: { zh: '救命恩人', en: 'Lifesaver' }, note: (n) => ({ zh: `拉回队友 ${n} 次`, en: `${n} rescues` }) },
  hold: { name: { zh: '抱得最紧', en: 'Tightest hug' }, note: (n) => ({ zh: `抱元宝 ${n} 秒`, en: `held the gold ${n} s` }) },
  steady: { name: { zh: '最稳的手', en: 'Steadiest hands' }, note: (n) => (n ? { zh: `只摔了 ${n} 次`, en: `only ${n} ${n === 1 ? 'fall' : 'falls'}` } : { zh: '一次没摔', en: 'not one fall' }) },
  near: { name: { zh: '就差一点', en: 'So close' }, note: (n) => (n ? { zh: `离冠军 ${n} 分`, en: `${n} ${n === 1 ? 'point' : 'points'} off the crown` } : { zh: '同分，输在压轴局', en: 'level, lost it in the finale' }) },
  soup: { name: { zh: '离汤最近', en: 'Closest to the soup' }, note: () => ({ zh: '一晚上都热乎乎的', en: 'warm all night' }) },
  won: { name: { zh: '也赢过', en: 'Round winner' }, note: (n) => ({ zh: `拿下 ${n} 局`, en: `took ${n} ${n === 1 ? 'round' : 'rounds'}` }) },
  crew: { name: { zh: '全勤', en: 'Full house' }, note: () => ({ zh: '五局都在', en: 'played all five' }) },
  late: { name: { zh: '半路杀到', en: 'Late arrival' }, note: () => ({ zh: '来了就好', en: 'glad you made it' }) },
  left: { name: { zh: '先走一步', en: 'Left early' }, note: () => ({ zh: '下回打完再走', en: 'stay for the crown next time' }) },
};
export const awardName = (a: Award): Words => AWARDS[a.id].name;
export const awardNote = (a: Award): Words => AWARDS[a.id].note(a.n);
