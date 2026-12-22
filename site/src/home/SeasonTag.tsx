import { homeSeason, nyeNow } from "../router";
import { useStore } from "../store";
import { Art } from "../ui/Art";

/** A season's invitation in the top bar, while it is on: New Year's Eve, the Lunar New Year. */
export function SeasonTag() {
  const { lang } = useStore();
  const zh = lang === "zh";
  const now = nyeNow();
  const season = homeSeason(now);
  if (!season) return null;
  const cny = season === "cny";
  const next = now.getMonth() === 0 ? null : Math.ceil((new Date(now.getFullYear() + 1, 0, 1).getTime() - now.getTime()) / 86_400_000);
  return (
    <a href={"/" + season} className="season-tag">
      <Art name={season} eager />
      <span>
        {cny ? (zh ? "春节游戏包" : "Lunar New Year") : zh ? "跨年夜" : "New Year"}
        <small>{cny ? (zh ? "年夜饭一起玩" : "Games for the family") : next === null ? (zh ? "新年快乐" : "Happy New Year") : zh ? `还有 ${next} 天` : `${next} day${next === 1 ? "" : "s"} to go`}</small>
      </span>
    </a>
  );
}
