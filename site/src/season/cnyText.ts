import { GAME_BY_ID, type GameId } from "../games/registry";
import type { T } from "../i18n";

export function cnyClock(now: Date) {
  const left = Math.ceil((new Date(2027, 1, 6).getTime() - now.getTime()) / 1000);
  const phase = left > 0 ? "until" : now < new Date(2027, 1, 20) ? "happy" : "next";
  return { left, phase } as const;
}

// Resolve the menu only on the seasonal routes, never when checking the home date.
export function dinnerGames(games = GAME_BY_ID) {
  const ids: GameId[] = ["draw", "undercover", "prompts", "postit", "straightface", "tune", "freeze"];
  return ids.map((id) => games[id]).filter((game) => game.family && game.ready && !game.hidden);
}

export const cnyLink = "https://changle.ca/cny?from=";

export const cny = {
  title: { zh: "年夜饭游戏包", en: "Lunar New Year games" },
  until: { zh: "距离羊年春节还有", en: "Until the Year of the Goat" },
  happy: { zh: "新春快乐 · 羊年大吉", en: "Happy Lunar New Year" },
  next: { zh: "明年再一起过年", en: "See you next new year" },
  games: { zh: "年夜饭玩这几个", en: "Games for the family dinner" },
  family: {
    zh: "从这里开的游戏会打开全家模式（设置里可以关）",
    en: "Games opened here turn on Family mode (you can turn it off in Settings)",
  },
  tvHint: { zh: "电视或电脑浏览器打开 changle.ca/cny/tv", en: "Open changle.ca/cny/tv in your TV or computer browser." },
  poster: { zh: "春节海报", en: "New Year poster" },
  scan: { zh: "扫码一起玩", en: "Scan to play" },
} satisfies Record<string, T>;
