/**
 * The weather outside the windows: our own server's (worker/sky.ts, from MET Norway), kept on the
 * phone, and good for any moment the forecast reaches. Without it (no network, yesterday, in two
 * weeks) a window has its few clouds and says nothing about how warm it is.
 */
import { useEffect, useRef, useState } from "react";
import { API } from "../../config";
import type { Lang } from "../../i18n";
import { isSky, type Fall, type Sky } from "../../shared/sky";
import { CITY_BY_ID } from "../tz";

const KEY = "changle.clock.sky";
/** older than this, it's asked for again */
const AGAIN = 30 * 60_000;
/** and older than this, it isn't shown */
const OLD = 24 * 3_600_000;

type Known = Record<string, { at: number; sky: Sky }>;
export type SkyOf = Record<string, Sky>;

function read(): Known {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (raw && typeof raw === "object") return Object.fromEntries(Object.entries(raw as Known).filter(([id, k]) => Object.prototype.hasOwnProperty.call(CITY_BY_ID, id) && typeof k?.at === "number" && Date.now() - k.at < OLD && isSky(k.sky)));
  } catch {
    /* fine */
  }
  return {};
}

/** The forecast of each of these cities that has one. */
export function useWeather(ids: string[]): SkyOf {
  const [known, setKnown] = useState(read);
  const now = useRef(known);
  now.current = known;
  const want = ids.filter((id) => !CITY_BY_ID[id].whole).join();
  useEffect(() => {
    if (!want) return;
    const ctl = new AbortController();
    let going = false;
    const ask = async () => {
      const need = want.split(",").filter((id) => !(Date.now() - (now.current[id]?.at ?? 0) < AGAIN));
      if (!need.length || going || document.visibilityState === "hidden") return;
      going = true;
      const timer = window.setTimeout(() => ctl.abort(), 12_000);
      try {
        const res = await fetch(`${API}/sky?c=${need.join(",")}`, { signal: ctl.signal });
        const got = (await res.json()) as { cities?: Record<string, unknown> };
        const at = Date.now();
        const next = { ...now.current };
        for (const [id, sky] of Object.entries(got.cities ?? {})) if (need.includes(id) && isSky(sky)) next[id] = { at, sky };
        if (ctl.signal.aborted) return;
        setKnown(next);
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* the windows keep what they had */
      } finally {
        window.clearTimeout(timer);
        going = false;
      }
    };
    void ask();
    const id = window.setInterval(() => void ask(), 5 * 60_000);
    const again = () => void ask();
    document.addEventListener("visibilitychange", again);
    window.addEventListener("online", again);
    return () => {
      ctl.abort();
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", again);
      window.removeEventListener("online", again);
    };
  }, [want]);
  const [skies, setSkies] = useState<SkyOf>({});
  useEffect(() => setSkies(Object.fromEntries(Object.entries(known).map(([id, k]) => [id, k.sky]))), [known]);
  return skies;
}

const WORDS: Record<Fall, { zh: string; en: string }> = {
  "": { zh: "", en: "" },
  fog: { zh: "有雾", en: "fog" },
  drizzle: { zh: "小雨", en: "light rain" },
  rain: { zh: "下雨", en: "rain" },
  pour: { zh: "大雨", en: "heavy rain" },
  sleet: { zh: "雨夹雪", en: "sleet" },
  flurry: { zh: "小雪", en: "light snow" },
  snow: { zh: "下雪", en: "snow" },
  blizzard: { zh: "大雪", en: "heavy snow" },
  storm: { zh: "雷雨", en: "thunderstorm" },
};
/** 小雨, or how much cloud there is when nothing falls: for the words people send, and a screen reader */
export function weatherText({ fall, cover }: { fall: Fall; cover: number }, lang: Lang) {
  return WORDS[fall][lang] || (cover < 0.25 ? { zh: "晴", en: "clear" } : cover < 0.75 ? { zh: "多云", en: "some cloud" } : { zh: "阴", en: "cloudy" })[lang];
}
