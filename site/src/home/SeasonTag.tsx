import { lazy, Suspense } from "react";
import { festive } from "../lib/skin";
import { daysTo, homeSeason, nyeNow } from "../router";
import { useStore } from "../store";
import { Art } from "../ui/Art";

// (Christmas is there for ten days a year: its words and bells are a file of their own)
const Carols = lazy(() => import("../season/Xmas").catch(() => ({ default: () => null })));

/** A season's invitation in the top bar, while it is on: Christmas, New Year's Eve, the Lunar New Year. */
export function SeasonTag() {
  const { lang } = useStore();
  const zh = lang === "zh";
  const now = nyeNow();
  const season = homeSeason(now);
  // (the site wears its Christmas skin to the 29th, but the greeting is for Christmas itself: after Boxing Day it's on to New Year's Eve)
  if (festive() && daysTo("nye", now) > 5)
    return (
      <Suspense fallback={null}>
        <Carols />
      </Suspense>
    );
  if (!season) return null;
  const cny = season === "cny";
  const left = daysTo(season, now);
  // (跨年夜 is the 31st and the New Year the day after it, as 世界时间 counts them; the evening before the day it's tonight, not a day away)
  const days = zh && !cny ? left - 1 : left;
  return (
    <a href={"/" + season} className="season-tag">
      <Art name={season} eager />
      <span>
        {/* (which one, its red and its lantern say; there is no room for the word on a phone) */}
        {cny && !zh && <span className="ui-visually-hidden">Lunar </span>}
        {zh ? (cny ? "春节" : "跨年夜") : "New Year"}
        <small>{left < 1 ? (zh ? (cny ? "新春快乐" : "新年快乐") : "Happy New Year") : left < 2 ? (zh ? "就在今晚" : "Tonight") : zh ? `还有 ${days} 天` : `${days} days to go`}</small>
      </span>
    </a>
  );
}
