import { Undo2 } from "lucide-react";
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
