import { House } from "lucide-react";
import type { Lang } from "../i18n";
import "./HallButton.css";

/**
 * 大厅: the way back to the page with all the games, the tools and the bar at the bottom. The same house and
 * the same word at the top left of every game and every tool, the ones on their own Workers too (Steve,
 * 2026-12-22: 「所有的游戏和工具好像都缺一个回到大厅的选项」: an arrow didn't say where it went). An arrow is
 * for one step back inside something. In a game under way it asks first (GameTally).
 */
export function HallButton({ lang, onClick }: { lang: Lang; onClick: () => void }) {
  const zh = lang === "zh";
  return (
    <button type="button" className="ui-hall" onClick={onClick} aria-label={zh ? "回大厅" : "Back to the home page"}>
      <House aria-hidden="true" />
      <span>{zh ? "大厅" : "Home"}</span>
    </button>
  );
}
