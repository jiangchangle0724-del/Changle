// 销售报表 (Steve's "继续", 2026-12-12; /tuan/my/s/<shop>/report), for those who run a shop, as a shop
// admin's sales report: what came in a day, a week or a month at a time (src/engine/report.ts, from
// Codex's card T3), the total counting up, set against the stretch before; a bar for each stretch to
// tap or slide a finger over; pickup against delivery; the goods that sold; and both as spreadsheets.
// Only the merchant's pages download it.
import { useEffect, useRef, useState } from "preact/hooks";
import type { ReportPage, ReportSource } from "../../api";
import { BASE } from "../../base";
import { averageOf, changeOf, goodsCsv, periodsCsv, type ReportBy, type ReportPeriod, type ReportWords } from "../../engine/report";
import { vancouverClock } from "../../engine/time";
import { UNITS, weighed, type Source, type Unit } from "../../engine/types";
import { getMyReport, session } from "../api";
import { t, unitName, type Key } from "../i18n";
import { IconBack, money, qtyText, useLang, useTitle } from "./common";
import { IconDownload } from "./icons-my";
import { onReturn, troubleOf, TroublePanel, type Trouble } from "./My";

const BYS: readonly ReportBy[] = ["day", "week", "month"];
const BY_WORDS: Record<ReportBy, Key> = { day: "reportByDay", week: "reportByWeek", month: "reportByMonth" };
const SPAN_WORDS: Record<ReportBy, Key> = { day: "reportSpanDay", week: "reportSpanWeek", month: "reportSpanMonth" };

/** A stretch as its caption names it: "12月7日", "12月7日起的一周", "2026年12月". */
function periodName(period: ReportPeriod, by: ReportBy): string {
  const [y, m, d] = period.day.split("-").map(Number);
  const mon = t("reportMonths").split(",")[m - 1];
  return t(by === "day" ? "reportDay" : by === "week" ? "reportWeek" : "reportMonth", { y, m, d, mon });
}

/** A number that counts up to what it is (at once with reduced motion). */
function useCounted(value: number): number {
  const [shown, setShown] = useState(value);
  const from = useRef(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(value);
      return;
    }
    // (as long as the page's emphasis, twice over)
    const ms = 2 * (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--dur-emphasis")) || 400);
    const start = performance.now();
    const was = from.current;
    let frame = requestAnimationFrame(function step(now) {
      const p = Math.min(1, (now - start) / ms);
      setShown(Math.round(was + (value - was) * (1 - (1 - p) ** 3)));
      if (p < 1) frame = requestAnimationFrame(step);
    });
    from.current = value;
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return shown;
}

export function Report({ slug }: { slug: string }) {
  useLang();
  useTitle(t("reportTitle"));
  const [by, setBy] = useState<ReportBy>("week");
  const [page, setPage] = useState<ReportPage | null>(null);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  // the stretch tapped on the chart (null: the one now)
  const [picked, setPicked] = useState<number | null>(null);

  async function load(asked: ReportBy) {
    if (!session()) return setTrouble("signin");
    try {
      const got = await getMyReport(slug, asked);
      setPage(got);
      setTrouble(null);
    } catch (e) {
      setTrouble(troubleOf(e));
    }
  }
  useEffect(() => {
    void load(by);
    setPicked(null);
    return onReturn(() => void load(by));
  }, [by]);

  const report = page?.report.by === by ? page.report : null;
  const total = useCounted(report?.total.sales ?? 0);

  return (
    <div class="page page-grouped">
      <header class="bar">
        <a class="bar-back" href={`${BASE}/my`}>
          <IconBack />
          {t("myTitle")}
        </a>
      </header>
      <section class="hero">
        {/* (the shop's name and the page's, each kept whole when the line breaks: not 阿梅家的饺/子) */}
        <h1>
          {page ? (
            <>
              <span>{page.name}</span> <span>· {t("reportTitle")}</span>
            </>
          ) : (
            t("reportTitle")
          )}
        </h1>
        <p>{t("reportLead")}</p>
      </section>
      <div class="seg" role="group" aria-label={t("reportTitle")}>
        {BYS.map((one) => (
          <button key={one} type="button" class="seg-btn" aria-pressed={by === one} onClick={() => setBy(one)}>
            {t(BY_WORDS[one])}
          </button>
        ))}
      </div>
      {trouble ? (
        <TroublePanel trouble={trouble} onRetry={() => void load(by)} />
      ) : !page || !report ? (
        <p class="loading">{t("loading")}</p>
      ) : report.total.orders === 0 && report.before.orders === 0 && report.total.cancelled === 0 ? (
        <div class="empty">
          <p>{t("reportNone")}</p>
          <a class="btn btn-primary" href={`${BASE}/my/new/${slug}`}>
            {t("editNew")}
          </a>
        </div>
      ) : (
        <>
          <section class="panel rep-top">
            <span class="field-label">{t(SPAN_WORDS[by])}</span>
            <strong class="rep-total">{money(total)}</strong>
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

          <section class="panel">
            <Chart periods={report.periods} by={by} picked={picked ?? report.periods.length - 1} onPick={setPicked} />
            <Split report={report} />
            {(report.total.off > 0 || report.total.refunded > 0 || report.total.fee > 0 || report.total.cancelled > 0) && (
              <p class="hint">{t("reportExtra", { off: money(report.total.off), back: money(report.total.refunded), fee: money(report.total.fee), n: report.total.cancelled })}</p>
            )}
            <button type="button" class="btn btn-quiet" onClick={() => save(`${t("reportFile")} ${vancouverClock(page.now).slice(0, 10)}.csv`, periodsCsv(report, words()))}>
              <IconDownload />
              {t("reportExport")}
            </button>
          </section>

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
                      <span class="hint rep-good-line">{t("reportGoodsLine", { q: soldText(good.unit, good.qty), n: good.orders })}</span>
                      <span class="rep-good-bar" aria-hidden="true" />
                    </li>
                  ))}
                </ol>
                <button type="button" class="btn btn-quiet" onClick={() => save(`${t("reportGoodsFile")} ${vancouverClock(page.now).slice(0, 10)}.csv`, goodsCsv(page.goods, words()))}>
                  <IconDownload />
                  {t("reportExportGoods")}
                </button>
              </>
            )}
          </section>

          <Sources sources={page.sources} />
        </>
      )}
    </div>
  );
}

/** How far it moved from the stretch before: up in green, down in the warning's color, or that there was nothing then. */
export function Change({ sales, before }: { sales: number; before: number }) {
  const change = changeOf(sales, before);
  if (change === null) return <span class="rep-change">{t("reportNew")}</span>;
  return (
    <span class={`rep-change${change > 0 ? " rep-up" : change < 0 ? " rep-down" : ""}`}>
      {change > 0 ? t("reportUp", { p: change }) : change < 0 ? t("reportDown", { p: -change }) : t("reportSame")}
      <span class="hint"> · {t("reportBefore", { m: money(before) })}</span>
    </span>
  );
}

/** A bar for each stretch, its height its share of the best; a finger on it (tapped or slid along) picks one, which its caption names. The numbers are all said in words too, for whoever can't see bars. */
export function Chart({ periods, by, picked, onPick }: { periods: ReportPeriod[]; by: ReportBy; picked: number; onPick: (at: number) => void }) {
  const top = Math.max(1, ...periods.map((one) => one.sales));
  const one = periods[Math.min(picked, periods.length - 1)];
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
        <span>{money(one.sales)}</span>
        <span class="hint">{t("pulseOrders", { n: one.orders })}</span>
      </p>
      <div
        ref={area}
        class="rep-bars"
        style={{ "--n": periods.length }}
        role="img"
        aria-label={t("reportChart", { span: t(SPAN_WORDS[by]), list: periods.map((p) => `${periodName(p, by)} ${money(p.sales)}`).join("; ") })}
        onPointerDown={(event) => {
          (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
          at(event);
        }}
        onPointerMove={(event) => event.buttons && at(event)}
      >
        {periods.map((p, i) => (
          <span key={p.day} class={i === picked ? "rep-bar rep-bar-on" : "rep-bar"} style={{ "--h": p.sales / top, "--i": i }} />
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

const SOURCE_WORDS: Record<Source | "none", Key> = { poster: "srcPoster", friend: "srcFriend", home: "srcHome", wechat: "srcWechat", xhs: "srcXhs", other: "srcOther", none: "srcNone" };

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
            <span class="hint rep-good-line">{money(one.sales)}</span>
            <span class="rep-good-bar" aria-hidden="true" />
          </li>
        ))}
      </ol>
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

const soldText = (unit: Unit, qty: number): string => `${qtyText(unit, qty)}${weighed(unit) ? "" : ` ${unitName(unit)}`}`;

const words = (): ReportWords => ({
  periods: [t("reportColPeriod"), t("reportColOrders"), t("reportColSales"), t("reportColAvg")],
  goods: [t("reportColItem"), t("reportColUnit"), t("reportColSold"), t("reportColOrders"), t("reportColAmount")],
  unit: Object.fromEntries(UNITS.map((unit) => [unit, unitName(unit)])) as Record<Unit, string>,
});

/** Save a spreadsheet's text as a file the phone keeps (CSV: Excel, Numbers and Google Sheets open it). */
function save(name: string, text: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  link.download = name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ");
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
