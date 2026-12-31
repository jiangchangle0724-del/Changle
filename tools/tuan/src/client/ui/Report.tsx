// 销售报表 (Steve's "继续", 2026-12-12; /tuan/my/s/<shop>/report), for those who run a shop, as a shop
// admin's sales report: what came in a day, a week or a month at a time (src/engine/report.ts, from
// Codex's card T3), the total counting up, set against the stretch before; a bar for each stretch to
// tap or slide a finger over; pickup against delivery; the goods that sold; and both as spreadsheets.
// A shop that takes bookings has what its tables came to there too (T86, src/engine/floor.ts); a hall
// that lists no goods, only that. Only the merchant's pages download it.
import { useEffect, useRef, useState } from "preact/hooks";
import type { FloorSales, ReportPage, ReportSource } from "../../api";
import { BASE } from "../../base";
import { floorCsv } from "../../engine/floor";
import { averageOf, changeOf, goodsCsv, periodsCsv, quartersOf, type ReportBy, type ReportPeriod, type ReportWords, type Taxes } from "../../engine/report";
import { vancouverClock } from "../../engine/time";
import { UNITS, type KeptSource, type Unit } from "../../engine/types";
import { getMyReport } from "../api";
import { amountOf, getLang, minuteText, t, unitName, type Key } from "../i18n";
import { saveCsv } from "../save";
import { money, ms, Skeleton, Toast, useLang, useTitle } from "./common";
import { floorWord, timesText, timesWord } from "./Desk";
import { EarnedCard, stayed, useCosts } from "./Earned";
import { IconDownload } from "./icons-my";
import { BackLink, ShopName, useMerchant, onReturn, TroublePanel } from "./My";

const BYS: readonly ReportBy[] = ["day", "week", "month"];
const BY_WORDS: Record<ReportBy, Key> = { day: "reportByDay", week: "reportByWeek", month: "reportByMonth" };
const SPAN_WORDS: Record<ReportBy, Key> = { day: "reportSpanDay", week: "reportSpanWeek", month: "reportSpanMonth" };

/** A stretch as its caption names it: "12月7日", "12月7日起的一周", "2026年12月". */
function periodName(period: ReportPeriod, by: ReportBy): string {
  const [y, m, d] = period.day.split("-").map(Number);
  const mon = t("reportMonths").split(",")[m - 1];
  return t(by === "day" ? "reportDay" : by === "week" ? "reportWeek" : "reportMonth", { y, m, d, mon });
}

const calm = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** A number that counts up to what it is (at once with reduced motion). */
function useCounted(value: number): number {
  const [shown, setShown] = useState(() => (calm() ? value : 0));
  const from = useRef(0);
  useEffect(() => {
    if (calm()) {
      setShown(value);
      return;
    }
    // (as long as the page's emphasis, twice over)
    const span = 2 * ms("--dur-emphasis");
    // (timed by the frames' own clock: that can stand before now, and a sum counted from before it began was millions below zero)
    let start: number | undefined;
    const was = from.current;
    let frame = requestAnimationFrame(function step(now) {
      const p = Math.min(1, Math.max(0, now - (start ??= now)) / span);
      setShown(Math.round(was + (value - was) * (1 - (1 - p) ** 3)));
      if (p < 1) frame = requestAnimationFrame(step);
    });
    from.current = value;
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return shown;
}

/** The total, large: counted up to, and in a size that keeps the whole of it on one line of a phone (by its last figure, not the one counting). */
function Total({ value, said }: { value: number; said: (n: number) => string }) {
  const shown = useCounted(value);
  // (a Chinese character is as wide as two digits)
  const wide = [...said(value)].reduce((n, letter) => n + (letter > "\u2e80" ? 2 : 1), 0);
  return (
    <strong class="rep-total" data-long={wide > 12 ? "2" : wide > 8 ? "1" : undefined}>
      {said(shown)}
    </strong>
  );
}

export function Report({ slug }: { slug: string }) {
  useLang();
  useTitle(t("reportTitle"));
  const [by, setBy] = useState<ReportBy>("week");
  const { page, trouble, load } = useMerchant(`/my/shops/${slug}/report?by=${by}`, () => getMyReport(slug, by));
  // the stretch tapped on the chart (null: the one now)
  const [picked, setPicked] = useState<number | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const costs = useCosts({ likely: !!page?.lackIn, say: setToast, onSaved: () => void load() });

  useEffect(() => onReturn(load), [load]);
  useEffect(() => setPicked(null), [by]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const report = page?.report.by === by ? page.report : null;
  const none = !!report && report.total.orders === 0 && report.before.orders === 0 && report.total.cancelled === 0;
  // (its tables, where any was opened in these periods or the ones before)
  const floor = page?.floor && page.floor.total.n + page.floor.before.n > 0 ? page.floor : null;

  return (
    <div class="page page-grouped page-wide">
      <header class="bar">
        <BackLink or={`${BASE}/my/shop`} />
      </header>
      <section class="hero">
        <ShopName slug={slug} name={page?.name} none={!!trouble} />
        <h1>{t("reportTitle")}</h1>
        <p>{t("reportLead")}</p>
        {page?.demo && <p class="hint">{t("reportDemo")}</p>}
      </section>
      <div class="seg" role="group" aria-label={t("reportTitle")}>
        {BYS.map((one) => (
          <button key={one} type="button" class="seg-btn" aria-pressed={by === one} onClick={() => setBy(one)}>
            {t(BY_WORDS[one])}
          </button>
        ))}
      </div>
      {trouble ? (
        <TroublePanel trouble={trouble} onRetry={load} />
      ) : !page || !report ? (
        <Skeleton />
      ) : none && floor ? (
        <FloorPart floor={floor} by={by} name={page.name} now={page.now} alone />
      ) : none ? (
        <div class="empty">
          <p>{t("reportNone")}</p>
          <a class="btn btn-primary" href={`${BASE}/my/new/${slug}`}>
            {t("editNew")}
          </a>
        </div>
      ) : (
        <>
          <div class="beside">
          <div>
          <section class="panel rep-top">
            <span class="field-label">{t(SPAN_WORDS[by])}</span>
            <Total value={report.total.sales} said={money} />
            <Change sales={report.total.sales} before={report.before.sales} />
            <div class="rep-nums">
              <p>
                <strong>{report.total.orders}</strong>
                <span class="hint">{t("reportOrders")}</span>
              </p>
              <p>
                <strong>{money(averageOf(report.total.sales, report.total.orders))}</strong>
                <span class="hint">{t("reportAvg")}</span>
              </p>
              <p>
                <strong>{money(report.total.paid)}</strong>
                <span class="hint">{t("reportPaid")}</span>
              </p>
            </div>
          </section>

          {page.goods.length > 0 && <EarnedCard earned={report.earned} coming={costs.coming} onFill={page.lackIn && !page.demo ? () => costs.show(page.lackIn!) : undefined} />}

          <section class="panel">
            <Chart
              periods={report.periods}
              by={by}
              picked={picked ?? report.periods.length - 1}
              onPick={setPicked}
              said={(one) => [money(one.sales), [t("pulseOrders", { n: one.orders }), one.earned !== undefined && stayed(one.earned)].filter(Boolean).join(" · ")]}
            />
            {report.periods.some((one) => (one.earned ?? 0) > 0) && <p class="hint rep-green">{t("earnGreen")}</p>}
            <Split report={report} />
            {(report.total.off > 0 || report.total.refunded > 0 || report.total.fee > 0 || report.total.cancelled > 0) && (
              <p class="hint">{t("reportExtra", { off: money(report.total.off), back: money(report.total.refunded), fee: money(report.total.fee), n: report.total.cancelled })}</p>
            )}
            <button type="button" class="btn btn-quiet" onClick={() => saveCsv(`${t("reportFile")} ${vancouverClock(page.now).slice(0, 10)}.csv`, periodsCsv(report, words()))}>
              <IconDownload />
              {t("reportExport")}
            </button>
          </section>
          <TaxPart report={report} />
          </div>
          <div>
          <section class="panel">
            <h2 class="panel-title">{t("reportGoods")}</h2>
            {page.goods.length === 0 ? (
              <p class="hint">{t("reportGoodsNone")}</p>
            ) : (
              <>
                <ol class="rep-goods">
                  {page.goods.map((good) => (
                    <li key={`${good.name} ${good.unit}`} style={{ "--w": good.amount / Math.max(1, page.goods[0].amount) }}>
                      <span class="rep-good">{good.name}</span>
                      <strong>{money(good.amount)}</strong>
                      <span class="hint rep-good-line">{[t("reportGoodsLine", { q: amountOf(good.unit, good.qty), n: good.orders }), good.known && stayed(good.known.sold - good.known.cost)].filter(Boolean).join(" · ")}</span>
                      <span class="rep-good-bar" aria-hidden="true" />
                    </li>
                  ))}
                </ol>
                <button type="button" class="btn btn-quiet" onClick={() => saveCsv(`${t("reportGoodsFile")} ${vancouverClock(page.now).slice(0, 10)}.csv`, goodsCsv(page.goods, words()))}>
                  <IconDownload />
                  {t("reportExportGoods")}
                </button>
              </>
            )}
          </section>

          <Sources sources={page.sources} />
          </div>
          </div>
          {floor && <FloorPart floor={floor} by={by} name={page.name} now={page.now} />}
        </>
      )}
      {costs.sheet}
      <Toast text={toast} />
    </div>
  );
}

/** "18.5 小时"; from a hundred up, whole ones */
const hoursText = (minutes: number): string => t("hoursN", { n: minutes < 6000 ? Math.round(minutes / 6) / 10 : Math.round(minutes / 60) });

/** What its tables came to: a bar a period, by kind, and the hours of the day people come. With no prices set, how many times and how long. `alone`: a hall that lists no goods, so this is its report. */
function FloorPart({ floor, by, name, now, alone = false }: { floor: FloorSales; by: ReportBy; name: string; now: number; alone?: boolean }) {
  const { unit, total, before, kinds, hours, priced, brought } = floor;
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => setPicked(null), [by]);
  const periods = floor.periods.map(({ day, n, amount }) => ({ day, orders: n, sales: priced ? amount : n }));
  const most = Math.max(1, ...kinds.map((kind) => (priced ? kind.amount : kind.minutes)));
  return (
    <div class="beside">
    <div>
      <section class="panel rep-top" aria-labelledby={alone ? undefined : "rep-floor"}>
        {alone ? (
          <span class="field-label">{t(SPAN_WORDS[by])}</span>
        ) : (
          <h2 class="panel-title" id="rep-floor">
            {floorWord(unit)}
          </h2>
        )}
        <Total value={priced ? total.amount : total.n} said={priced ? money : (n) => timesText(unit, n)} />
        <Change sales={priced ? total.amount : total.n} before={priced ? before.amount : before.n} said={priced ? money : (n) => timesText(unit, n)} />
        <div class="rep-nums">
          {priced && (
            <p>
              <strong>{total.n}</strong>
              <span class="hint">{timesWord(unit, total.n)}</span>
            </p>
          )}
          <p>
            <strong>{hoursText(total.minutes)}</strong>
            <span class="hint">{t("reportFloorHours")}</span>
          </p>
          <p>
            <strong>{priced ? money(averageOf(total.amount, total.n)) : hoursText(averageOf(total.minutes, total.n))}</strong>
            <span class="hint">{t("reportFloorEach")}</span>
          </p>
        </div>
        <p class="hint">{t(brought.things.length ? "reportFloorAll" : priced ? "reportFloorLead" : "reportFloorNoPrice")}</p>
      </section>

      <section class="panel">
        <Chart periods={periods} by={by} picked={picked ?? periods.length - 1} onPick={setPicked} said={(one) => (priced ? [money(one.sales), timesText(unit, one.orders)] : [timesText(unit, one.orders), ""])} />
      </section>
      <Hours hours={hours} />
    </div>
    <div>
      <section class="panel">
        <ol class="rep-goods">
          {kinds.map((kind) => (
            <li key={kind.what} style={{ "--w": (priced ? kind.amount : kind.minutes) / most }}>
              <span class="rep-good">{kind.what}</span>
              <strong>{priced ? money(kind.amount) : hoursText(kind.minutes)}</strong>
              <span class="hint rep-good-line">{[timesText(unit, kind.n), priced ? hoursText(kind.minutes) : ""].filter(Boolean).join(" · ")}</span>
              <span class="rep-good-bar" aria-hidden="true" />
            </li>
          ))}
        </ol>
        {brought.things.length > 0 && (
          <>
            <h2 class="panel-title">{t("reportBrought", { m: money(brought.amount) })}</h2>
            <ol class="rep-goods">
              {brought.things.map((one) => (
                <li key={one.name} style={{ "--w": one.amount / Math.max(1, brought.things[0].amount) }}>
                  <span class="rep-good">{one.name}</span>
                  <strong>{money(one.amount)}</strong>
                  <span class="hint rep-good-line">×{one.n}</span>
                  <span class="rep-good-bar" aria-hidden="true" />
                </li>
              ))}
            </ol>
          </>
        )}
        <button type="button" class="btn btn-quiet" onClick={() => saveCsv(`${name} ${floorWord(unit)} ${vancouverClock(now).slice(0, 10)}.csv`, floorCsv(floor, by, [t("reportColPeriod"), timesWord(unit, 2), t("reportColHours"), t("reportColSales")]))}>
          <IconDownload />
          {t("reportExport")}
        </button>
      </section>
    </div>
    </div>
  );
}

/** The hours of the day tables are opened in, from the first to the last anyone came in, a bar each; the busiest three together said in words. */
function Hours({ hours }: { hours: number[] }) {
  // (a hall's day starts at six: past midnight is still last night)
  const day = Array.from({ length: 24 }, (_, n) => (n + 6) % 24).map((hour) => ({ hour, n: hours[hour] ?? 0 }));
  const some = day.filter((one) => one.n > 0);
  if (some.length < 3) return null;
  const shown = day.slice(day.indexOf(some[0]), day.indexOf(some[some.length - 1]) + 1);
  const top = Math.max(...shown.map((one) => one.n));
  const runs = shown.slice(0, -2).map((_, at) => shown[at].n + shown[at + 1].n + shown[at + 2].n);
  const peak = runs.length ? runs.indexOf(Math.max(...runs)) : 0;
  const clock = (hour: number) => minuteText(hour * 60);
  return (
    <section class="panel">
      <h2 class="panel-title">{t("reportFloorWhen")}</h2>
      <p>{t("reportFloorPeak", { from: clock(shown[peak].hour), to: clock(shown[Math.min(shown.length - 1, peak + 2)].hour + 1) })}</p>
      <ol class="rep-hours" aria-hidden="true">
        {shown.map(({ hour, n }, at) => (
          <li key={hour} data-peak={at >= peak && at < peak + 3 ? "" : undefined} style={{ "--h": n / top }}>
            <span class="rep-hour" />
            <span>{at % 2 ? "" : getLang() === "en" ? hour % 12 || 12 : hour}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** How far it moved from the stretch before: up in green, down in the warning's color, or that there was nothing then. */
export function Change({ sales, before, said = money }: { sales: number; before: number; said?: (n: number) => string }) {
  const change = changeOf(sales, before);
  if (change === null) return <span class="rep-change">{t("reportNew")}</span>;
  return (
    <span class={`rep-change${change > 0 ? " rep-up" : change < 0 ? " rep-down" : ""}`}>
      {change > 0 ? t("reportUp", { p: change }) : change < 0 ? t("reportDown", { p: -change }) : t("reportSame")}
      <span class="hint"> · {t("reportBefore", { m: said(before) })}</span>
    </span>
  );
}

/** A bar for each stretch, its height its share of the best; a finger on it (tapped or slid along) picks one, which its caption names. The numbers are all said in words too, for whoever can't see bars. */
export function Chart({ periods, by, picked, onPick, said = (one) => [money(one.sales), t("pulseOrders", { n: one.orders })] }: { periods: ReportPeriod[]; by: ReportBy; picked: number; onPick: (at: number) => void; /** a period's figure, and what's said beside it */ said?: (one: ReportPeriod) => [string, string] }) {
  const top = Math.max(1, ...periods.map((one) => one.sales));
  const one = periods[Math.min(picked, periods.length - 1)];
  const [main, more] = said(one);
  const area = useRef<HTMLDivElement>(null);
  const at = (event: PointerEvent) => {
    const box = area.current?.getBoundingClientRect();
    if (!box) return;
    onPick(Math.max(0, Math.min(periods.length - 1, Math.floor(((event.clientX - box.left) / box.width) * periods.length))));
  };
  return (
    <div class="rep-chart">
      <p class="rep-caption" aria-live="polite">
        <strong>{periodName(one, by)}</strong>
        <span>{main}</span>
        <span class="hint">{more}</span>
      </p>
      <div
        ref={area}
        class="rep-bars"
        style={{ "--n": periods.length }}
        role="img"
        aria-label={t("reportChart", { span: t(SPAN_WORDS[by]), list: periods.map((p) => `${periodName(p, by)} ${said(p)[0]}`).join("; ") })}
        onPointerDown={(event) => {
          (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
          at(event);
        }}
        onPointerMove={(event) => event.buttons && at(event)}
      >
        {periods.map((p, i) => (
          <span key={p.day} class={i === picked ? "rep-bar rep-bar-on" : "rep-bar"} style={{ "--h": p.sales / top, "--i": i, "--e": Math.max(0, Math.min(1, (p.earned ?? 0) / Math.max(1, p.sales))) }} />
        ))}
      </div>
      <p class="rep-ends hint" aria-hidden="true">
        <span>{periodName(periods[0], by)}</span>
        <span>{t("reportTap")}</span>
        <span>{periodName(periods[periods.length - 1], by)}</span>
      </p>
    </div>
  );
}

const SOURCE_WORDS: Record<KeptSource | "none", Key> = { shop: "srcShop", poster: "srcPoster", friend: "srcFriend", home: "srcHome", wechat: "srcWechat", xhs: "srcXhs", other: "srcOther", none: "srcNone" };

/** 订单从哪来: the stretch's orders by how their buyers came in, the most first (those from before it was kept, last), each with a bar of its share and what it came to; none till one has been kept. */
export function Sources({ sources }: { sources: ReportSource[] }) {
  if (!sources.some((one) => one.source !== null)) return null;
  // (the orders from before the ways in were kept, last)
  const rows = [...sources.filter((one) => one.source !== null), ...sources.filter((one) => one.source === null)];
  const most = Math.max(1, ...rows.map((one) => one.orders));
  return (
    <section class="panel">
      <h2 class="panel-title">{t("reportSources")}</h2>
      <p class="hint">{t("reportSourcesLead")}</p>
      <ol class="rep-goods">
        {rows.map((one) => (
          <li key={one.source ?? "none"} style={{ "--w": one.orders / most }}>
            <span class="rep-good">{t(SOURCE_WORDS[one.source ?? "none"])}</span>
            <strong>{t("pulseOrders", { n: one.orders })}</strong>
            <span class="hint rep-good-line">{money(one.sales)} · {t("reportHanded", { n: one.handed })}</span>
            <span class="rep-good-bar" aria-hidden="true" />
          </li>
        ))}
      </ol>
    </section>
  );
}

/** 代收的税和小费 (T195): what checkout added on top for the shop, over the stretch; and by quarter, as returns are filed, where the report goes by month. */
function TaxPart({ report }: { report: ReportPage["report"] }) {
  const { taxes } = report;
  if (!taxes) return null;
  const kinds = ([["gst", "itemTaxGst"], ["pst", "itemTaxPst"], ["tip", "tipLine"]] satisfies [keyof Taxes, Key][]).filter(([kind]) => taxes[kind] > 0);
  const quarters = quartersOf(report).filter((one) => one.orders > 0);
  return (
    <section class="panel" aria-labelledby="rep-tax">
      <h2 class="panel-title" id="rep-tax">
        {t("reportTax")}
      </h2>
      <div class="rep-nums rep-taxes">
        {kinds.map(([kind, word]) => (
          <p key={kind}>
            <strong>{money(taxes[kind])}</strong>
            <span class="hint">{t(word)}</span>
          </p>
        ))}
      </div>
      {quarters.length > 0 && (
        <ol class="rep-quarters">
          {quarters.map((one) => (
            <li key={`${one.year}-${one.quarter}`}>
              <strong>{t("reportQuarter", { y: one.year, q: one.quarter })}{one.now && <span class="hint"> · {t("reportSoFar")}</span>}</strong>
              <span>{[`${t("reportColSales")} ${money(one.sales)}`, ...kinds.map(([kind, word]) => `${t(word)} ${money(one.taxes[kind])}`)].join(" · ")}</span>
            </li>
          ))}
        </ol>
      )}
      <p class="hint">{t(report.by === "month" ? "reportTaxLead" : "reportTaxMonths")}</p>
    </section>
  );
}

/** Pickup against delivery: one bar in two parts, and each in words. */
function Split({ report }: { report: ReportPage["report"] }) {
  const { pickup, delivery } = report.how;
  if (!delivery.orders || !pickup.orders) return null;
  const share = pickup.sales / Math.max(1, pickup.sales + delivery.sales);
  return (
    <div class="rep-split">
      <span class="rep-split-bar" style={{ "--w": share }} aria-hidden="true" />
      <p class="rep-split-words">
        <span>{t("reportPickup", { m: money(pickup.sales), n: pickup.orders })}</span>
        <span>{t("reportDelivery", { m: money(delivery.sales), n: delivery.orders })}</span>
      </p>
    </div>
  );
}


const words = (): ReportWords => ({
  periods: [t("reportColPeriod"), t("reportColOrders"), t("reportColSales"), t("reportColAvg")],
  taxes: [t("itemTaxGst"), t("itemTaxPst"), t("tipLine")],
  goods: [t("reportColItem"), t("reportColUnit"), t("reportColSold"), t("reportColOrders"), t("reportColAmount")],
  costs: [t("reportColCost"), t("reportColEarned")],
  unit: Object.fromEntries(UNITS.map((unit) => [unit, unitName(unit)])) as Record<Unit, string>,
});

