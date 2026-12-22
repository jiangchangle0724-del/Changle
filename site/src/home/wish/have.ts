import { GAME_BY_ID, type GameId } from "../../games/registry";
import type { Lang } from "../../i18n";

/**
 * What the site has already, by the names people call it: someone writing "数字炸弹" or "分账" should
 * hear that it's here before they wish for it. Games by their id; everything else says where it is.
 */
type Thing = { art: string; name: Record<Lang, string>; href: string; game: boolean };
const GAMES: Partial<Record<GameId, string>> = {
  truth: "真心话|大冒险|truth or dare",
  rogue: "流氓十三张|十三张|rogue thirteen",
  trip: "到此一游|大富翁|been there",
  superlatives: "最佳称号|谁最可能|most likely to|superlatives",
  king: "国王游戏|king's game|kings game|king game",
  drama: "戏精|即兴表演|演短剧|drama queens|improv",
  postit: "额头|便利贴|猜我是谁|我是谁|who am i|post-it|post it",
  limbo: "林波|limbo",
  prompts: "我从来没有|从来没有过|never have i ever",
  euchre: "尤克牌|尤克里牌|euchre",
  dice: "七八九|seven eight nine",
  freeze: "木头人|freeze dance",
  wheel: "命运转盘|大转盘|幸运转盘|wheel of fate|spin the wheel",
  undercover: "卧底|undercover",
  straightface: "一本正经|憋笑|不许笑|谁先笑|in all seriousness|straight face|don't laugh|try not to laugh",
  tune: "猜歌|听歌猜|name that tune|guess the song",
  punchline: "神回复|punchline",
  draw: "你画我猜|画画猜|我画你猜|draw and guess|draw & guess",
  dj: "打碟|dj",
  hide: "藏在人群|躲猫猫|捉迷藏|hide and seek|hide in the crowd",
  dance: "一起跳|跟着跳|体感跳舞|dance along|dancing game",
  hangon: "抓紧了|hang on",
};
const tool = (art: string, zh: string, en: string, href: string): Thing => ({ art, name: { zh, en }, href, game: false });
const TOOLS: [string, Thing][] = [
  ["分账|平摊|算账|谁付了多少|split the bill|split bills|bill split|splitwise", tool("split", "两清", "All Square", "/split")],
  ["约时间|哪天有空|找个时间|投票选时间|when are we free|find a time|scheduling", tool("when", "约时间", "When", "/when")],
  ["吃什么|去哪吃|吃哪家|选餐厅|找餐厅|where to eat|what to eat|pick a restaurant", tool("eat", "随便", "Whatever", "/eat")],
  ["周末去哪|附近活动|本地活动|有什么活动|things to do|local events|what's on", tool("go", "玩什么", "What's On", "/go")],
  ["团购|跟团|跟单|接龙|group buy", tool("tuan", "温村好物", "Van Finds", "/tuan")],
  ["汇率|换算货币|exchange rate|currency", tool("currency", "汇率", "Currency", "/tools/currency")],
  ["世界时间|时差|time zone|world clock", tool("clock", "世界时间", "World clock", "/tools/clock")],
  ["单价|哪个划算|unit price|price per", tool("price", "单价换算", "Unit price", "/tools/price")],
  ["记账|存钱|看账单|budgeting|track spending", tool("finance", "心里有数", "MoneyLens", "/tools/finance")],
];

const plain = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[’`]/g, "'");
/** is this name in it? (English ones as whole words: "dj" isn't in "adjust") */
const names = (list: string, s: string) =>
  list.split("|").some((n) => (/^[\x20-\x7e]+$/.test(n) ? new RegExp(`(^|[^a-z])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^a-z])`).test(s) : s.includes(n)));

/** The one thing the site already has that these words ask for, or null. */
export function already(text: string): Thing | null {
  const s = plain(text);
  if (s.trim().length < 2) return null;
  for (const [id, list] of Object.entries(GAMES) as [GameId, string][]) {
    const g = GAME_BY_ID[id];
    if (g && !g.hidden && names(list, s)) return { art: id, name: g.name, href: `/g/${g.slug}`, game: true };
  }
  for (const [list, thing] of TOOLS) if (names(list, s)) return thing;
  return null;
}

/** The game an address of ours belongs to: a wish that came true shows its toy. */
export function gameAt(href: string | undefined): GameId | null {
  const slug = /^\/g\/([a-z0-9-]+)/.exec(href ?? "")?.[1];
  return slug ? ((Object.keys(GAME_BY_ID) as GameId[]).find((id) => GAME_BY_ID[id].slug === slug) ?? null) : null;
}
