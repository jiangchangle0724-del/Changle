/** The windows as they stand on the page, as a picture to send. */
import type { Lang } from "../../i18n";
import { EDGE, poster, say, strips, WIDE } from "../posterKit";
import { round } from "../round";
import type { Sky } from "../../shared/sky";
import { CITY_BY_ID, offsetMin } from "../tz";
import { paintWindow, viewOf } from "./paint";

export type Line = { id: string; name: string; /** 8° */ temp: string; day: string; time: string; half: string; note: string };

export function clockPoster(o: { lang: Lang; ms: number; title: string; under: string; lines: Line[]; skies: Record<string, Sky>; link: string }) {
  return poster({
    lang: o.lang,
    title: o.title,
    under: o.under,
    face: "wave",
    link: o.link,
    scan: { zh: "扫一下，看你那边是几点", en: "Scan to see what time it is for you" },
    // (MET Norway's forecasts are CC BY 4.0: whoever is sent this sees whose they are)
    credit: o.lines.some((l) => l.temp) ? { zh: "天气：挪威气象局 MET Norway", en: "Weather: MET Norway" } : undefined,
    body(ctx, ink) {
      const { high, at } = strips(o.lines.length, 18, 290);
      const wide = WIDE - 2 * EDGE;
      o.lines.forEach((l, i) => {
        const city = CITY_BY_ID[l.id];
        ctx.save();
        ctx.translate(EDGE, at(i));
        ctx.beginPath();
        round(ctx, 0, 0, wide, high, Math.min(46, high * 0.3));
        ctx.clip();
        paintWindow(ctx, wide, high, viewOf(city, o.ms, offsetMin(city.tz, o.ms), o.skies[l.id]), { falling: true });
        ctx.shadowColor = "rgba(9, 12, 50, 0.45)";
        ctx.shadowBlur = 10;
        const k = Math.min(1.35, high / 170);
        const [left, right] = [40, wide - 40];
        const said = say(ctx, l.name, left, 66 * k, { size: 46 * k, weight: 800, font: ink.text, color: ink.paper, width: wide * (l.temp ? 0.32 : 0.42) });
        if (l.temp) say(ctx, l.temp, left + said + 14 * k, 66 * k, { size: 38 * k, weight: 700, font: ink.text, color: ink.paper, width: 120 * k });
        say(ctx, l.day, left, 110 * k, { size: 32 * k, weight: 600, font: ink.text, color: ink.paper, width: wide * 0.42 });
        const half = l.half ? say(ctx, l.half, right, 70 * k, { size: 32 * k, weight: 700, font: ink.text, color: ink.paper, width: 90, align: "right" }) + 10 : 0;
        say(ctx, l.time, right - half, 70 * k, { size: 62 * k, weight: 600, font: ink.display, color: ink.paper, width: wide * 0.4, align: "right" });
        say(ctx, l.note, right, 113 * k, { size: 32 * k, weight: 600, font: ink.text, color: ink.paper, width: wide * 0.42, align: "right" });
        ctx.restore();
      });
    },
  });
}
