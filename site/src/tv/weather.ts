import { useEffect, useState } from "react";
import { watchAt } from "../tools/clock/sky";
import { hourAt, morningAt, skyOver, sunOver } from "./daylight";

/**
 * The weather outside the big screen's window: Vancouver's, as it is now. It comes from 约时间's own address on this
 * site (tools/when, /when/api/weather: Environment and Climate Change Canada's forecast hour by hour, kept for half an
 * hour), which asks nothing of whoever is watching. Without it there are a few clouds.
 */
export type Outside = {
  /** how much of the sky is cloud; how hard it rains, snows; how thick the fog is: 0 to 1 */
  cloud: number;
  rain: number;
  snow: number;
  fog: number;
};
export const FAIR: Outside = { cloud: 0.3, rain: 0, snow: 0, fog: 0 };
export type Weather = { out: Outside; temp: number | null; say: { zh: string; en: string } };

type Kind = [codes: number[], zh: string, en: string, cloud: number, more?: Partial<Outside>];
/** Its icon codes, by what they show (tools/when's list, checked there against every Canadian city). */
const KINDS: Kind[] = [
  [[0, 30], "晴", "clear", 0],
  [[1, 31], "晴", "mostly clear", 0.16],
  [[2, 5, 22, 32, 35], "晴间多云", "partly cloudy", 0.42],
  [[3, 4, 33, 34], "多云", "mostly cloudy", 0.62],
  [[43], "有风", "windy", 0.42],
  [[10], "阴", "cloudy", 1],
  [[23], "有霾", "hazy", 0.3, { fog: 0.4 }],
  [[44], "有烟", "smoky", 0.3, { fog: 0.5 }],
  [[24], "有雾", "foggy", 0.8, { fog: 1 }],
  [[28], "毛毛雨", "drizzle", 0.95, { rain: 0.3 }],
  [[6, 36], "阵雨", "showers", 0.75, { rain: 0.55 }],
  [[12], "小雨", "light rain", 1, { rain: 0.55 }],
  [[11, 13], "下雨", "rain", 1, { rain: 1 }],
  [[9, 19, 39], "雷雨", "thunderstorms", 1, { rain: 1 }],
  [[7, 15, 37], "雨夹雪", "rain and snow", 1, { rain: 0.35, snow: 0.45 }],
  [[14, 27], "冻雨", "freezing rain", 1, { rain: 0.6 }],
  [[8, 16, 38], "小雪", "light snow", 0.95, { snow: 0.5 }],
  [[17], "下雪", "snow", 1, { snow: 0.8 }],
  [[18, 25, 26, 40], "大雪", "heavy snow", 1, { snow: 1 }],
];
const CLOUDY = KINDS.find((k) => k[2] === "cloudy")!;

/** `chance` of rain or snow in percent: a small one is only a grey sky. */
export function weatherOf(icon: number, chance: number | null, temp: number | null): Weather | null {
  let kind = KINDS.find((k) => k[0].includes(icon));
  if (!kind) return null;
  const falls = !!(kind[4]?.rain || kind[4]?.snow);
  if (falls && chance !== null && chance < 40) kind = CLOUDY;
  return { out: { ...FAIR, cloud: kind[3], ...kind[4] }, temp, say: { zh: kind[1], en: kind[2] } };
}

const HOUR = 3_600_000;
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
/** The hour we are in, out of the forecast (which begins with the next one). */
export function readWeather(json: unknown, now: number): Weather | null {
  const hours = (json as { hours?: unknown } | null)?.hours;
  if (!Array.isArray(hours)) return null;
  const far = (at: number) => Math.abs(at + HOUR / 2 - now);
  let best: { at: number; icon: number; chance: number | null; temp: number | null } | null = null;
  for (const h of hours as Record<string, unknown>[]) {
    const at = num(h?.at);
    const icon = num(h?.icon);
    if (at !== null && icon !== null && (!best || far(at) < far(best.at))) best = { at, icon, chance: num(h.chance), temp: num(h.temp) };
  }
  return best && far(best.at) < 3 * HOUR ? weatherOf(best.icon, best.chance, best.temp) : null;
}

/** Nights with a sky of their own, by the screen's own calendar: fireworks; and at Christmas it snows, whatever the forecast. */
export function treat(now: Date): "fireworks" | "snow" | null {
  const day = (now.getMonth() + 1) * 100 + now.getDate();
  const hour = now.getHours();
  // (after midnight it is still the evening before)
  const eve = (d: number, next: number) => (day === d && hour >= 17) || (day === next && hour < 5);
  // New Year's Eve; Lunar New Year 2027 (its eve is 5 February) and the Lantern Festival; Canada Day
  if (eve(1231, 101) || (day === 101 && hour >= 17)) return "fireworks";
  if (now.getFullYear() === 2027 && (eve(205, 206) || eve(206, 207) || eve(220, 221))) return "fireworks";
  if (eve(701, 702)) return "fireworks";
  return day === 1224 || day === 1225 ? "snow" : null;
}

/** /tv?sky=dusk-rain: any hour and weather, whenever it is, to look at it. (Out of the address the page was opened at: by now it is the table's.) */
const OPENED = typeof location === "undefined" ? "" : ((performance.getEntriesByType?.("navigation")[0]?.name ?? "") || location.href);
const ASKED = (/[?&]sky=([a-z-]+)/i.exec(OPENED)?.[1] ?? "").toLowerCase().split("-");
const HAND: Record<string, number> = { clear: 0, fair: 2, cloudy: 10, drizzle: 28, rain: 13, snow: 17, fog: 24, storm: 19 };
const asked = (names: Record<string, number>) => ASKED.map((w) => names[w]).find((v) => v !== undefined);
const SUN = asked({ night: -30, dusk: -3, dawn: -3, sunset: 1, day: 30 });
const ICON = asked(HAND);

let known: Weather | null = ICON === undefined ? null : weatherOf(ICON, null, null);
let asking = 0;
const told = new Set<() => void>();
/** Ask again when the last answer is old; the address itself asks Environment Canada every half hour at most. */
export function askWeather() {
  if (ICON !== undefined || Date.now() - asking < 20 * 60_000) return;
  // (at a desk there is mostly no 约时间 to ask; /tv?weather does all the same)
  if (import.meta.env?.DEV && !/[?&]weather/.test(OPENED)) return;
  asking = Date.now();
  fetch("/when/api/weather", { credentials: "omit" })
    .then((r) => (r.ok ? r.json() : null))
    .then((json) => {
      known = readWeather(json, Date.now()) ?? known;
      for (const f of told) f();
    })
    // (no answer: the sky it had, or a few clouds)
    .catch(() => {});
}

export type Now = {
  /** 0 night, 1 dusk, 2 day (daylight.ts) */
  hour: number;
  /** the sky, as a background */
  sky: string;
  out: Outside;
  fireworks: boolean;
  weather: Weather | null;
};
export function outsideNow(ms = Date.now()): Now {
  const sun = SUN ?? sunOver(ms);
  const morning = SUN === undefined ? morningAt(ms) : ASKED.includes("dawn");
  const hour = hourAt(sun);
  const special = ASKED.includes("fireworks") ? "fireworks" : ICON === undefined ? treat(new Date(ms)) : null;
  const w = known?.out ?? FAIR;
  const out = special === "snow" && !w.snow ? { ...w, cloud: Math.max(w.cloud, 0.55), rain: 0, snow: 0.6 } : w;
  return { hour, sky: skyOver(sun, morning, out.cloud), out, fireworks: special === "fireworks" && hour < 0.7, weather: known };
}

const VANCOUVER = [49.28, -123.12] as const;
/** That it is the real thing, in a line for under the table (null while the forecast hasn't come), and the source its licence asks for. */
export function windowLine({ weather }: Now, zh: boolean, ms = Date.now()): { text: string; source: string } | null {
  if (!weather || SUN !== undefined || ICON !== undefined) return null;
  const { say, temp } = weather;
  const day = watchAt(VANCOUVER, ms);
  const left = day.up ? Math.round((day.to - ms) / 60_000) : 99;
  const parts = zh
    ? [say.zh, temp !== null && `${temp}°`, left > 0 && left <= 40 && `${left} 分钟后日落`]
    : [say.en, temp !== null && `${temp}°`, left > 0 && left <= 40 && `sunset in ${left} min`];
  return {
    text: (zh ? "窗外就是现在的温哥华：" : "Vancouver right now: ") + parts.filter(Boolean).join(zh ? "，" : ", "),
    source: zh ? "数据来源：加拿大环境与气候变化部" : "Data source: Environment and Climate Change Canada",
  };
}

/** What is outside, kept up to the minute. */
export function useOutside(): Now {
  const [now, setNow] = useState(outsideNow);
  useEffect(() => {
    const look = () => {
      askWeather();
      setNow(outsideNow());
    };
    look();
    told.add(look);
    const id = window.setInterval(look, 60_000);
    return () => {
      told.delete(look);
      window.clearInterval(id);
    };
  }, []);
  return now;
}
