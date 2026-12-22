/** The banknotes as they stand on the page, as a picture to send. */
import type { Lang } from "../../i18n";
import type { Code } from "../money";
import { LOCAL_TZ } from "../clock/list";
import { clockLine, dateText, wallAt } from "../clock/words";
import { EDGE, poster, say, strips, WIDE } from "../posterKit";
import { round } from "../round";
import { paintNote } from "./note";

export function cashPoster({ lang, lines, at, link }: { lang: Lang; lines: { code: Code; name: string; amount: string; on: boolean }[]; at: number; link: string }) {
  const zh = lang === "zh";
  const first = lines.find((l) => l.on) ?? lines[0];
  // (by our own table: an older phone's is an hour out in Vancouver all winter)
  const wall = wallAt(LOCAL_TZ, at || Date.now());
  const when = `${dateText(wall, lang)} ${clockLine(wall, lang)}`;
  return poster({
    lang,
    title: zh ? `${first.amount} ${first.name}` : `${first.code} ${first.amount}`,
    under: zh ? `${when} 的汇率，市场中间价` : `Mid-market rates, ${when}`,
    face: "wow",
    link,
    scan: { zh: "扫一下，换你自己的数", en: "Scan to convert your own" },
    body(ctx, ink) {
      const { high, at: down } = strips(lines.length, 20, 250);
      const wide = WIDE - 2 * EDGE;
      lines.forEach((l, i) => {
        ctx.save();
        ctx.translate(EDGE, down(i));
        ctx.beginPath();
        round(ctx, 0, 0, wide, high, Math.min(54, high * 0.3));
        ctx.clip();
        const k = Math.min(3, high / 76);
        paintNote(ctx, wide, high, l.code, ink.display, k);
        ctx.shadowColor = "rgba(9, 12, 50, 0.45)";
        ctx.shadowBlur = 10;
        say(ctx, l.name, 76 * k, high / 2 - 2 * k, { size: 19 * k, weight: 800, font: ink.text, color: ink.paper, width: wide * 0.32 });
        say(ctx, l.code, 76 * k, high / 2 + 17 * k, { size: 14 * k, weight: 600, font: ink.text, color: ink.paper, width: wide * 0.3 });
        say(ctx, l.amount, wide - 18 * k, high / 2 + 9 * k, { size: 25 * k, weight: 600, font: ink.display, color: ink.paper, width: wide * 0.5, align: "right" });
        ctx.restore();
      });
    },
  });
}
