import { GAME_BY_ID, type GameId } from "../games/registry";
import type { T } from "../i18n";
import { CNY } from "../shared/dj/midnight";

const DAY = 86_400_000;
/** The Lunar New Year to come or, through the Lantern Festival (its fifteenth day), the one that has begun. */
export function cnyClock(now: Date) {
  const [y, m, d, zh, en] = CNY.find(([y, m, d]) => now < new Date(y, m - 1, d + 15)) ?? CNY[CNY.length - 1];
  /** whole seconds until it (after midnight: since then, below zero) */
  const left = Math.ceil((new Date(y, m - 1, d).getTime() - now.getTime()) / 1000);
  return { year: y, animal: { zh, en } as T, left, happy: left <= 0, lantern: now.getTime() - new Date(y, m - 1, d + 14).getTime() >= 0 && now.getTime() - new Date(y, m - 1, d + 14).getTime() < DAY };
}

// Resolve the menu only on the seasonal routes, never when checking the home date.
export function dinnerGames(games = GAME_BY_ID) {
  const ids: GameId[] = ["draw", "undercover", "postit", "straightface", "tune", "freeze"];
  return ids.map((id) => games[id]).filter((game) => game.family && game.ready && !game.hidden);
}

export const cnyLink = "https://changle.ca/cny?from=";

export const cny = {
  title: { zh: "春节", en: "Lunar New Year" },
  until: { zh: "距离{animal}年还有", en: "Until the Year of the {animal}" },
  /** the same big gold letters in both languages, as on the gate; what they say is under them */
  greeting: { zh: "新春快乐", en: "新春快乐" },
  happy: { zh: "{animal}年大吉", en: "Happy Lunar New Year" },
  lanternBig: { zh: "元宵快乐", en: "元宵快乐" },
  lantern: { zh: "正月十五，团团圆圆", en: "Happy Lantern Festival" },
  light: { zh: "点一下，放一挂鞭炮", en: "Tap to light the firecrackers" },
  allowed: { zh: "城里不让放，这里随便放", en: "Not allowed in town. Go ahead here." },
  catch: { zh: "接住红包", en: "Catch a red envelope" },
  open: { zh: "点一下，拆个红包", en: "Tap to open a red envelope" },
  keep: { zh: "收好", en: "Got it" },
  games: { zh: "年夜饭玩这几个", en: "Games for the family dinner" },
  dance: { zh: "恭喜发财、好运来、拜新年，一家人跟着跳", en: "Five New Year songs the whole family can dance to" },
  family: {
    zh: "从这里开的游戏会打开全家模式（设置里可以关）",
    en: "Games opened here turn on Family mode (you can turn it off in Settings)",
  },
  tv: { zh: "在电视上倒数", en: "Count down on the TV" },
  tvHint: { zh: "电视或电脑浏览器打开 changle.ca/cny/tv", en: "Open changle.ca/cny/tv in your TV or computer browser" },
  card: { zh: "做成拜年卡", en: "Make it a card" },
  poster: { zh: "做张拜年卡", en: "Make a card" },
  from: { zh: "{names} 给你拜年", en: "from {names}" },
  scan: { zh: "用手机扫码，打开年夜饭的游戏", en: "Scan with your phone for tonight’s games" },
  scanTv: { zh: "手机扫码就玩", en: "Scan to play" },
} satisfies Record<string, T>;

/** What is in the envelopes: four words to wish by, and something to do at the table. */
export const LUCK: { wish: string; en: string; task: T }[] = [
  { wish: "三羊开泰", en: "Three goats, one great year", task: { zh: "学一声羊叫，全桌都要听见", en: "Bleat like a goat, loud enough for the whole table" } },
  { wish: "恭喜发财", en: "May you prosper", task: { zh: "站起来大声说：红包拿来", en: "Stand up and say it: “Red envelope, please!”" } },
  { wish: "年年有余", en: "Plenty, every year", task: { zh: "给对面的人夹一筷子菜", en: "Put something tasty on the plate across from you" } },
  { wish: "万事如意", en: "May it all go your way", task: { zh: "今晚的碗不用你洗", en: "No dishes for you tonight" } },
  { wish: "心想事成", en: "Wishes come true", task: { zh: "说一个今年的愿望", en: "Say one wish for the year out loud" } },
  { wish: "笑口常开", en: "Keep on laughing", task: { zh: "讲个笑话，没人笑就再讲一个", en: "Tell a joke. Nobody laughs? Tell another" } },
  { wish: "身体健康", en: "Good health", task: { zh: "带全桌一起伸个懒腰", en: "Lead the whole table in a big stretch" } },
  { wish: "大吉大利", en: "All the luck", task: { zh: "带全桌碰个杯", en: "Get everyone to clink glasses" } },
  { wish: "团团圆圆", en: "Together at last", task: { zh: "拉上所有人拍张合照", en: "Get everyone into one photo" } },
  { wish: "步步高升", en: "Onward and upward", task: { zh: "下一个游戏你来挑", en: "You pick the next game" } },
  { wish: "花开富贵", en: "In full bloom", task: { zh: "夸夸今天做饭的人", en: "Say something nice to whoever cooked" } },
  { wish: "好事成双", en: "Good things come in pairs", task: { zh: "再放一挂，再抽一个", en: "Light one more, open one more" } },
];
