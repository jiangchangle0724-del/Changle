// 限时特价 as buyers see it (src/engine/sale.ts): a word on a good's tile and row with the time left,
// and on its page and in its details a band counting down to the second; one to come says when it
// starts and its price. Home has a row of what's on sale now, the next to end counting down beside it. The server sends a good's price as it is at that moment; the group buy's
// page reads it again as a sale starts or ends (Offer.tsx).
import { useEffect, useState } from "preact/hooks";
import type { Sale } from "../../engine/sale";
import { leftText, t, whenText } from "../i18n";
import { IconClock, money } from "./common";

// the server's clock less the phone's, from the last page it sent (`now`)
let skew = 0;
/** The server said what time it is: the sale's time left is counted on its clock. */
export const heardNow = (serverNow: number): void => void (skew = serverNow - Date.now());
const nowish = (): number => Date.now() + skew;
/** Now, on the server's clock. */
export const saleNow = nowish;

/** A sale on at this moment, one to come, or neither (none, or over). */
export const saleState = (sale: Sale | null, now: number): "on" | "soon" | null => (!sale || now >= sale.until ? null : now >= sale.from ? "on" : "soon");

/** A sale's last stretch: the time left is worth saying (T76: 「还剩 26 天」 on every picture hurried nobody). */
const LAST_MS = 48 * 3_600_000;

/** On a row while it's on: "限时 · 还剩 3 小时", further off "特价"; told the price before, what it takes off, and in its last stretch the time left; `tile`: that, on the good's picture. */
export function SaleTag({ sale, price = 0, compareAt = null, now = nowish(), tile = false }: { sale: Sale | null; price?: number; compareAt?: number | null; now?: number; tile?: boolean }) {
  if (!sale || saleState(sale, now) !== "on") return null;
  const left = leftText(sale.until - now);
  const last = sale.until - now <= LAST_MS;
  const off = compareAt && compareAt > price ? Math.round((1 - price / compareAt) * 100) : 0;
  if (!tile && !off) return <span class="item-tag item-tag-sale">{last ? t("saleTag", { left }) : t("whySale")}</span>;
  const words = off ? t("dealPercent", { n: String((100 - off) / 10), p: String(off) }) : t("whySale");
  return <span class={tile ? "good-tag good-tag-sale" : "item-tag item-tag-sale good-note"}>{last ? `${words} · ${t("saleShort", { left })}` : words}</span>;
}

const two = (n: number) => String(n).padStart(2, "0");
/** The time left to the second: "02:13:05", days before it when there are any. */
function clock(ms: number): string {
  const all = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(all / 86_400);
  const hms = `${two(Math.floor((all % 86_400) / 3600))}:${two(Math.floor((all % 3600) / 60))}:${two(all % 60)}`;
  return days ? t("saleClockDays", { d: days, clock: hms }) : hms;
}

/** The last day of a sale: its seconds count. */
const CLOCK_MS = 24 * 3_600_000;

/** Beside home's 限时特价: in the last day of the one that ends next, its time left, ticking; `onEnd` once it's over (home takes it away, and counts the next). */
export function SaleClock({ until, onEnd }: { until: number; onEnd: () => void }) {
  const [now, setNow] = useState(nowish);
  useEffect(() => {
    setNow(nowish());
    const timer = setInterval(() => {
      const at = nowish();
      setNow(at);
      if (at >= until) onEnd();
    }, 1000);
    return () => clearInterval(timer);
  }, [until]);
  // (T77: ticking only in its last day; 「26 天 08:26:59」 hurried nobody)
  if (until - now > CLOCK_MS) return null;
  return (
    <span class="sale-clock" role="timer">
      <IconClock size={14} />
      {t("saleNext", { clock: clock(until - now) })}
    </span>
  );
}

/** On a good's page and in its details: the sale and its time left, ticking; or when one to come starts, and its price. */
export function SaleBand({ sale }: { sale: Sale | null }) {
  const [now, setNow] = useState(nowish);
  const state = saleState(sale, now);
  useEffect(() => {
    if (!state) return;
    const timer = setInterval(() => setNow(nowish()), 1000);
    return () => clearInterval(timer);
  }, [state]);
  if (!sale || !state) return null;
  if (state === "soon") return <p class="sale-band sale-soon">{t("saleSoon", { when: whenText(sale.from), m: money(sale.price) })}</p>;
  return (
    <div class="sale-band" role="timer">
      <strong class="sale-name">{t("saleOn")}</strong>
      <span class="sale-left">
        <IconClock />
        {t("saleEnds", { clock: clock(sale.until - now) })}
      </span>
    </div>
  );
}
