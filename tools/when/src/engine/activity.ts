// What a gathering is for, read off its title, so the page can put the right dish on the table:
// "周六吃火锅" is hot pot, "Board game night" is games. Rules, not a model, and only for the
// picture: a title nobody planned for gets a covered dish. The home page's turntable carries the
// same activities, each with the title it writes.
import type { Lang } from "./types";

export type Activity = "hotpot" | "games" | "karaoke" | "hike" | "movie" | "ball" | "own" | "birthday" | "drinks" | "bbq" | "meal" | "coffee" | "call";

/** The dishes as they stand round the home page's turntable, clockwise from the one in front. "own" is the covered one: write your own. The last stands beside the first, in sight at once: "call" is for people who aren't here (call.ts). */
export const ACTIVITIES: readonly Activity[] = ["hotpot", "games", "karaoke", "hike", "movie", "ball", "own", "birthday", "drinks", "bbq", "meal", "coffee", "call"];

const TITLES: Record<Exclude<Activity, "own">, Record<Lang, string>> = {
  hotpot: { zh: "吃火锅", en: "Hot pot" },
  games: { zh: "玩桌游", en: "Board games" },
  karaoke: { zh: "去唱K", en: "Karaoke" },
  hike: { zh: "去徒步", en: "A hike" },
  movie: { zh: "看电影", en: "A movie" },
  ball: { zh: "去打球", en: "Play ball" },
  birthday: { zh: "过生日", en: "A birthday" },
  drinks: { zh: "喝一杯", en: "Drinks" },
  bbq: { zh: "吃烧烤", en: "BBQ" },
  meal: { zh: "吃顿饭", en: "Dinner" },
  coffee: { zh: "喝咖啡", en: "Coffee" },
  call: { zh: "视频聊天", en: "Video call" },
};
/** The title an activity writes; none for "own". */
export const activityTitle = (activity: Activity, lang: Lang): string => (activity === "own" ? "" : TITLES[activity][lang]);

/**
 * The words each activity goes by, the more telling ones first: a birthday dinner is a birthday,
 * 唱K 喝酒 is karaoke. English words match whole words only ("bar" isn't in "Barbara").
 */
const WORDS: readonly (readonly [Exclude<Activity, "own">, RegExp])[] = [
  ["birthday", /生日|庆生|寿宴|满月|周岁|\b(?:birthday|bday|b-day)\b/i],
  ["karaoke", /唱\s?k|唱歌|k\s?歌|ktv|卡拉|欢唱|\b(?:karaoke|sing(?:ing)?)\b/i],
  ["games", /桌游|狼人杀|剧本杀|密室|麻将|麻雀|打牌|扑克|德州|斗地主|掼蛋|升级|游戏|电玩|开黑|\b(?:(?:board|card|video|party)?\s?games?|game\s?night|mahjong|poker|euchre|catan|escape\s?room|dnd|d&d)\b/i],
  ["hotpot", /火锅|打边炉|麻辣烫|冒菜|串串|涮/i],
  ["hotpot", /\b(?:hot\s?pot|shabu|sukiyaki)\b/i],
  ["bbq", /烧烤|烤肉|烤串|撸串|韩烤|烤全羊|\b(?:bbq|barbe[cq]ue|grill(?:ing)?|kbbq)\b/i],
  ["movie", /电影|影院|看片|追剧|看剧|看展|演唱会|音乐会|话剧|脱口秀|\b(?:movies?|films?|cinema|imax|theat(?:er|re)|concert|show|netflix)\b/i],
  ["hike", /徒步|爬山|登山|露营|滑雪|踏青|郊游|野餐|海边|沙滩|赏枫|赏花|看樱花|温泉|旅游|旅行|自驾|出去玩|公园|散步|钓鱼|划船|皮划艇|骑车|骑行|\b(?:hik(?:e|es|ing)|camp(?:ing)?|trail|ski(?:ing)?|snowboard(?:ing)?|snowshoe(?:ing)?|picnic|beach|park|walk|road\s?trip|trip|kayak(?:ing)?|bike|biking|grouse|whistler|squamish|tofino)\b/i],
  ["ball", /篮球|足球|羽毛球|网球|乒乓|排球|匹克球|棒球|高尔夫|保龄|台球|桌球|冰球|打球|踢球|运动|健身|跑步|攀岩|滑冰|溜冰|游泳|瑜伽|\b(?:basketball|soccer|football|badminton|tennis|ping\s?pong|volleyball|pickleball|baseball|golf|bowling|hockey|ball|gym|workout|run(?:ning)?|climb(?:ing)?|skat(?:e|ing)|swim(?:ming)?|yoga)\b/i],
  ["drinks", /喝酒|小酌|酒吧|喝一杯|喝两杯|精酿|啤酒|红酒|鸡尾酒|微醺|蹦迪|\b(?:drinks?|bar|pub|beers?|wine|cocktails?|brewery|happy\s?hour|club(?:bing)?)\b/i],
  ["coffee", /咖啡|奶茶|下午茶|喝茶|茶话|甜品|蛋糕|\b(?:coffee|cafe|café|tea|boba|bubble\s?tea|dessert)\b/i],
  ["meal", /吃|饭|餐|早茶|点心|饺子|寿司|拉面|米线|烤鸭|海鲜|小龙虾|自助|食|宵夜|\b(?:eat|eats|dinner|lunch|brunch|breakfast|supper|dim\s?sum|sushi|ramen|pho|pizza|noodles?|dumplings?|potluck|food|meal|feast|steak)\b/i],
  // (last: a birthday or a game over video is that first)
  ["call", /视频|通话|语音|打电话|电话会|网聊|连线|连麦|\b(?:(?:video|phone|group|family|catch[\s-]?up)\s?(?:call|chat)|call\s(?:mom|mum|dad|home|grandma|grandpa)|face\s?time|zoom|skype|google\s?meet)\b/i],
];

/** A video that is made or watched is no call: whoever goes out filming isn't asked where everybody is (no lookbehind: an older iPhone can't read one). */
const FILMED = /(?:拍|录|剪|看|刷|做|发|短)(?:个|点|条|些|几条)?视频|视频(?:拍摄|剪辑|制作|素材|号|会员)/;

/** What a title is about; "own" when it says nothing this knows. */
export function activityOf(title: string): Activity {
  for (const [activity, words] of WORDS) if (words.test(title)) return activity === "call" && FILMED.test(title) ? "own" : activity;
  return "own";
}
/** The dish on a gathering's table: its title's; a call between places whose title says nothing (跟爸妈聊天) has the phone, not a covered plate. */
export function dishOf({ title, places }: { title: string; places?: readonly string[] }): Activity {
  const activity = activityOf(title);
  return activity === "own" && places?.length ? "call" : activity;
}
