import { GAME_BY_ID } from "../games/registry";
import type { T } from "../i18n";

export const tonight = [GAME_BY_ID.superlatives, GAME_BY_ID.truth, GAME_BY_ID.undercover, GAME_BY_ID.dj, GAME_BY_ID.king, GAME_BY_ID.prompts];
/** for a party with children: started from here they play by the family's rules */
export const withKids = [GAME_BY_ID.draw, GAME_BY_ID.postit, GAME_BY_ID.freeze, GAME_BY_ID.tune, GAME_BY_ID.straightface, GAME_BY_ID.limbo];

export const nye = {
  title: { zh: "跨年夜", en: "New Year's Eve" },
  days: { zh: "天", en: "Days" },
  oneDay: { zh: "天", en: "Day" },
  hours: { zh: "时", en: "Hours" },
  minutes: { zh: "分", en: "Minutes" },
  seconds: { zh: "秒", en: "Seconds" },
  until: { zh: "距离 {year} 还有", en: "Until {year}" },
  happy: { zh: "新年快乐，{year}", en: "Happy {year}" },
  happyNewYear: { zh: "新年快乐", en: "Happy New Year" },
  tap: { zh: "点天空，放烟花", en: "Tap the sky for fireworks" },
  games: { zh: "今晚玩什么", en: "What to play" },
  adults: { zh: "大人局", en: "Grown-ups" },
  kids: { zh: "带小朋友", en: "With kids" },
  kidsNote: { zh: "从这里开的游戏会打开全家模式（设置里可以关）", en: "Games started here turn on Family mode (off again in Settings)" },
  midnight: { zh: "零点有歌", en: "Midnight song" },
  awards: { zh: "年度颁奖", en: "Awards" },
  play: { zh: "玩", en: "Play" },
  tv: { zh: "在电视上倒数", en: "Count down on the TV" },
  tvHint: { zh: "电视或电脑浏览器打开 changle.ca/nye/tv", en: "Open changle.ca/nye/tv in your TV or computer browser" },
  poster: { zh: "跨年海报", en: "A poster to share" },
  together: { zh: "一起跨年", en: "Ring it in together" },
  scan: { zh: "用手机扫码，打开今晚的游戏", en: "Scan with your phone for tonight’s games" },
  fullscreen: { zh: "全屏", en: "Full screen" },
  failed: { zh: "没成功，再试一次", en: "That didn’t work. Please try again." },
} satisfies Record<string, T>;
