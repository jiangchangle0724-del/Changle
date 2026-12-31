import { Undo2 } from "lucide-react";
import type { TuneHow } from "../../data/truthGuests";
import type { Lang } from "../../i18n";
import { GAME_BY_ID } from "../registry";
import type { Home } from "../../party/king/play/lending";

/** 猜歌名 borrowed for a dare: whose turn it is, in words (国王游戏 borrows it the same way: party/king/play/lending.ts). */
export const TRUTH_HOME: Home = {
  // (short: the button is half as wide as a small phone on its side)
  back: { zh: "回到牌上", en: "Back to card" },
  exit: { zh: "回到真心话大冒险", en: "Back to Truth or Dare" },
  drop: { zh: "剩下的歌不猜了，回到牌上", en: "Stop the songs and go back to the card" },
  icon: Undo2,
  stop: { zh: "不玩了，回到牌上", en: "Stop, back to the card" },
  lost: { zh: "点左上角的箭头，可以先回到牌上", en: "The arrow at the top left takes you back to the card" },
  gel: GAME_BY_ID.truth.gel,
};

/** Who won and who lost, for the line under the card (`names`: theirs, in order). One alone: the usual words. */
export function racedSays(how: TuneHow, { win, lose }: { win: readonly string[]; lose: readonly string[] }, lang: Lang): string | undefined {
  const zh = lang === "zh";
  if (how === "solo") return undefined;
  const list = (names: readonly string[]) => (names.length < 2 ? (names[0] ?? "") : zh ? names.join("、") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);
  if (!win.length) return zh ? "一首都没人猜出来！" : "Nobody got a single one!";
  if (!lose.length) return how === "all" ? (zh ? "人人都抢到了！" : "Everybody got one!") : zh ? "打平了！" : "It's a tie!";
  if (how === "all") return lose.length > 3 ? (zh ? `${lose.length} 个人一首都没抢到！` : `${lose.length} of you didn't get one!`) : zh ? `一首都没抢到：${list(lose)}` : `Didn't get one: ${list(lose)}`;
  return zh ? `${list(win)} 赢了，${list(lose)} 输了！` : `${list(win)} won, ${list(lose)} lost!`;
}
