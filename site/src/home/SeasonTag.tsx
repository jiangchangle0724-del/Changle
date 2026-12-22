import { daysToEve, homeSeason, nyeNow } from "../router";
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
  // (跨年夜 is the 31st and the New Year the day after it, as 世界时间 counts them; on the 31st it's tonight, not a day away)
  const next = now.getMonth() === 0 ? null : daysToEve(now);
  return (
    <a href={"/" + season} className="season-tag">
      <Art name={season} eager />
      <span>
        {cny ? (zh ? "春节游戏包" : "Lunar New Year") : zh ? "跨年夜" : "New Year"}
        <small>{cny ? (zh ? "年夜饭一起玩" : "Games for the family") : next === null ? (zh ? "新年快乐" : "Happy New Year") : !next ? (zh ? "就在今晚" : "Tonight") : zh ? `还有 ${next} 天` : `${next + 1} days to go`}</small>
      </span>
    </a>
  );
}
