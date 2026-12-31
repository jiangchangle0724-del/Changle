import { GAME_BY_ID, GAMES, type GameId } from "../../games/registry";
import type { Lang } from "../../i18n";
import { TOOLS as PAGES } from "../../tools/ids";
import { JIAN } from "../../tools/jianDoor";

/**
 * What the site has already, by the names people call it: someone writing "大富翁" or "分账" should
 * hear that it's here before they wish for it. A game goes by its own two names without being listed
 * here; these are what else it's called. Everything else says where it is.
 */
type Thing = { art: string; name: Record<Lang, string>; href: string; game: boolean };
const ALSO: Partial<Record<GameId, string>> = {
  truth: "真心话|大冒险",
  rogue: "十三张",
  trip: "大富翁",
  superlatives: "谁最可能|most likely to",
  king: "kings game|king game",
  drama: "戏精|即兴表演|演短剧|improv",
  postit: "额头|便利贴|猜我是谁|我是谁|who am i|sticky note|post-it|post it",
  limbo: "林波|limbo",
  prompts: "从来没有过|谁干的|who did it",
  euchre: "尤克牌|尤克里牌|euchre",
  freeze: "木头人",
  wheel: "大转盘|幸运转盘|spin the wheel",
  undercover: "卧底",
  crack: "憋笑|忍笑|不许笑|别笑|谁先笑|straight face|don't laugh|try not to laugh",
  passphrase: "行动代号|猜词对战|暗号|codenames|code names|word association",
  shot: "拍照游戏|拍照达人|追镜头|团队拍照|摆姿势|摆 pose|photo game|pose game|group photo game",
  saynext: "成语接龙|词语接龙|接龙游戏|首字母造句|word chain|last letter|word association game",
  strike: "打弹珠|弹珠|桌上冰球|桌上足球|气垫球|多人对战|团队对战|8v8|8 v 8|marble|air hockey|table hockey|foosball|team battle",
  topoff: "顶水杯|顶杯子|头顶水杯|水杯接力|接力赛|balance a cup|cup on head|water relay",
  spill: "端汤|传碗|体感|johann sebastian joust|joust|hot potato",
  tune: "猜歌|听歌猜|guess the song",
  draw: "画画猜|我画你猜|draw & guess",
  dj: "打碟|dj",
  hide: "藏在人群|躲猫猫|捉迷藏|hide and seek",
  dance: "跟着跳|体感跳舞|dancing game",
};
const tool = (art: string, zh: string, en: string, href: string): Thing => ({ art, name: { zh, en }, href, game: false });
const TOOLS: [string, Thing][] = [
  ["分账|平摊|算账|谁付了多少|split the bill|split bills|bill split|splitwise", tool("split", "两清", "All Square", "/split")],
  ["约时间|哪天有空|找个时间|投票选时间|when are we free|find a time|scheduling", tool("when", "约时间", "When Works", "/when")],
  ["吃什么|去哪吃|吃哪家|选餐厅|找餐厅|where to eat|what to eat|pick a restaurant", tool("eat", "随便", "Whatever's Fine", "/eat")],
  ["周末去哪|附近活动|本地活动|有什么活动|things to do|local events|what's on", tool("go", "玩什么", "What's On", "/go")],
  ["团购|跟团|跟单|接龙|group buy", tool("tuan", "温村好物", "Van Finds", "/tuan")],
  ["汇率|换算货币|exchange rate|currency", tool("currency", PAGES.currency.zh, PAGES.currency.en, "/tools/currency")],
  ["世界时间|时差|time zone|world clock", tool("clock", PAGES.clock.zh, PAGES.clock.en, "/tools/clock")],
  ["单价|划算|单位换算|换单位|unit price|price per|better buy|unit converter", tool("price", PAGES.price.zh, PAGES.price.en, "/tools/price")],
  ["记账|存钱|看账单|budgeting|track spending", tool("finance", "心里有数", "MoneyLens", "/tools/finance")],
  ["八字|算命|紫微|命盘|星盘|占星|塔罗|周易|易经|六爻|算卦|占卜|性格测试|测性格|依恋类型|大五人格|十六型|mbti|worth the climb|bazi|birth chart|natal chart|astrology|tarot|i ching|fortune telling|fortune teller|attachment style|big five|personality test|personality quiz", tool("jian", "见山", "Worth the Climb", `${JIAN}/`)],
];

/** everything here that isn't a game, for the owner to say what a wish became (Owner.tsx): an address on this site, as the server has it (madeAt in worker/wishes.ts) */
export const TOOLS_HERE = TOOLS.filter(([, t]) => t.href.startsWith("/")).map(([, t]) => ({ to: t.href, name: t.name }));

const plain = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[’`]/g, "'");
/** is this name in it? (English ones as whole words: "dj" isn't in "adjust") */
const names = (list: string, s: string) =>
  list.split("|").some((n) => (/^[\x20-\x7e]+$/.test(n) ? new RegExp(`(^|[^a-z])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^a-z])`).test(s) : s.includes(n)));

/** The one thing the site already has that these words ask for, or null. */
export function already(text: string): Thing | null {
  const s = plain(text);
  if (s.trim().length < 2) return null;
  for (const g of GAMES)
    if (g.ready && !g.hidden && names([plain(g.name.zh), plain(g.name.en), ALSO[g.id]].filter(Boolean).join("|"), s)) return { art: g.id, name: g.name, href: `/g/${g.slug}`, game: true };
  for (const [list, thing] of TOOLS) if (names(list, s)) return thing;
  return null;
}

/** The game an address of ours belongs to: a wish that came true shows its toy. */
export function gameAt(href: string | undefined): GameId | null {
  const slug = /^\/g\/([a-z0-9-]+)/.exec(href ?? "")?.[1];
  return slug ? ((Object.keys(GAME_BY_ID) as GameId[]).find((id) => GAME_BY_ID[id].slug === slug) ?? null) : null;
}
