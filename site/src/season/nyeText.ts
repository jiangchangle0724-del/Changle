import { GAME_BY_ID } from "../games/registry";
import type { T } from "../i18n";

export const tonight = [GAME_BY_ID.superlatives, GAME_BY_ID.truth, GAME_BY_ID.undercover, GAME_BY_ID.dj, GAME_BY_ID.king, GAME_BY_ID.prompts];
/** for a party with children: started from here they play by the family's rules */
export const withKids = [GAME_BY_ID.draw, GAME_BY_ID.postit, GAME_BY_ID.freeze, GAME_BY_ID.tune, GAME_BY_ID.straightface, GAME_BY_ID.limbo];

export const nye = {
  title: { zh: "跨年夜", en: "New Year's Eve" },
  days: { zh: "天", en: "Days" },
  oneDay: { zh: "天", en: "Day" },
  until: { zh: "距离 {year} 还有", en: "Until {year}" },
  happy: { zh: "新年快乐，{year}", en: "Happy {year}" },
  happyNewYear: { zh: "新年快乐", en: "Happy New Year" },
  tap: { zh: "点天空，放烟花", en: "Tap the sky for fireworks" },
  // what a finger does up there
  tools: { zh: "天上放什么", en: "What to send up" },
  rocket: { zh: "烟花", en: "Fireworks" },
  sparkler: { zh: "仙女棒", en: "Sparkler" },
  lantern: { zh: "天灯", en: "Lanterns" },
  rocketHow: { zh: "点一下放一个，按住放个大的", en: "Tap for one, hold for a big one" },
  sparklerHow: { zh: "用手指在天上写字，松手就炸开", en: "Write in the sky, then let go" },
  lanternHow: { zh: "点一下，放一盏天灯", en: "Tap to let a lantern go" },
  poke: { zh: "点一下，听他说话", en: "Tap them, they talk" },
  // the program at a table (online/eve)
  plan: { zh: "零点，一桌人一起过", en: "Midnight, together" },
  planHow: { zh: "每个人的手机和大屏同步，从最后一分钟到合影，自己接着放", en: "Every phone at the table and the big screen in step, from the last minute to the last photo" },
  planGo: { zh: "开一桌，一起跨年", en: "Open a table for tonight" },
  planNote: { zh: "写愿望、放你们的短片、先彩排一遍，都在桌上", en: "Wishes, your own film and a rehearsal are at the table" },
  // a stick from the jar
  sign: { zh: "抽一支 {year} 的签", en: "Draw a stick for {year}" },
  signHow: { zh: "摇一摇，看看新的一年", en: "Shake the jar and see what the year has for you" },
  signGo: { zh: "摇签", en: "Shake it" },
  signAgain: { zh: "再摇一支", en: "Another one" },
  signKeep: { zh: "存成图", en: "Save it" },
  signDo: { zh: "宜", en: "Do" },
  signDont: { zh: "忌", en: "Don't" },
  games: { zh: "今晚玩什么", en: "What to play" },
  adults: { zh: "大人局", en: "Grown-ups" },
  kids: { zh: "带小朋友", en: "With kids" },
  kidsNote: { zh: "从这里开的游戏会打开全家模式（设置里可以关）", en: "Games started here turn on Family mode (off again in Settings)" },
  midnight: { zh: "零点有歌", en: "Midnight song" },
  awards: { zh: "年度颁奖", en: "Awards" },
  tv: { zh: "在电视上倒数", en: "Count down on the TV" },
  tvHint: { zh: "电视或电脑浏览器打开 changle.ca/nye/tv", en: "Open changle.ca/nye/tv in your TV or computer browser" },
  poster: { zh: "跨年海报", en: "A poster to share" },
  together: { zh: "一起跨年", en: "Ring it in together" },
  scan: { zh: "用手机扫码，打开今晚的游戏", en: "Scan with your phone for tonight’s games" },
  fullscreen: { zh: "全屏", en: "Full screen" },
  exit: { zh: "退出", en: "Exit" },
  failed: { zh: "没成功，再试一次", en: "That didn’t work. Please try again." },
} satisfies Record<string, T>;

/** What somebody on the shore says when they are tapped. */
export const SHOUTS: readonly T[] = [
  { zh: "新年快乐！", en: "Happy New Year!" },
  { zh: "干杯！", en: "Cheers!" },
  { zh: "发财发财", en: "Get rich!" },
  { zh: "2027 冲呀", en: "Let's go, 2027" },
  { zh: "别按我头", en: "Mind the hat" },
  { zh: "今晚不睡", en: "No sleep tonight" },
  { zh: "我先干了", en: "Bottoms up" },
  { zh: "倒数叫我", en: "Wake me at ten" },
  { zh: "抱一个", en: "Group hug" },
];
/** What is written on the lanterns a tap lets go. */
export const BLESSINGS: readonly T[] = [
  { zh: "平安", en: "Peace" },
  { zh: "发财", en: "Money" },
  { zh: "健康", en: "Health" },
  { zh: "团圆", en: "Home" },
  { zh: "自由", en: "Free" },
  { zh: "好运", en: "Luck" },
  { zh: "开心", en: "Joy" },
  { zh: "早睡", en: "Sleep" },
  { zh: "爱", en: "Love" },
];

/** The program at a table after midnight (shared/eve.ts), as the page shows it; no picture: a paper lantern (nye.css). */
export const PLAN: readonly { art: string | null; name: T }[] = [
  { art: "clock", name: { zh: "倒数", en: "Countdown" } },
  { art: "rocket", name: { zh: "烟花", en: "Fireworks" } },
  { art: null, name: { zh: "放天灯", en: "Lanterns" } },
  { art: "camera", name: { zh: "你们的短片", en: "Your film" } },
  { art: "cheers", name: { zh: "干杯", en: "A toast" } },
  { art: "mic", name: { zh: "大合唱", en: "A song" } },
  { art: "family", name: { zh: "合影", en: "A photo" } },
];
