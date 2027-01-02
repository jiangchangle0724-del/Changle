import { useEffect, useRef, useState } from "preact/hooks";
import type { GrowthPage, NewcomersPage } from "../../api";
import { vancouverDay, vancouverTime } from "../../engine/time";
import { BASE } from "../../base";
import type { GrowthBy } from "../../engine/growth";
import { getGrowth, getNewcomers } from "../api";
import { t, type Key } from "../i18n";
import { money, Skeleton, useLang, useTitle } from "./common";
import { BackLink, useMerchant, onReturn, TroublePanel } from "./My";
import { Change, Chart, Sources } from "./Report";

export function Growth() {
  useLang();
  useTitle(t("growthTitle"));
  const [by, setBy] = useState<GrowthBy>("week");
  return (
    <div class="page page-grouped">
      <header class="bar">
        <BackLink or={`${BASE}/my/owner`} />
      </header>
      <section class="hero">
        <h1>{t("growthTitle")}</h1>
        <p>{t("growthLead")}</p>
      </section>
      <div class="seg" role="group" aria-label={t("growthTitle")}>
        {(["week", "month"] as const).map(one => (
          <button key={one} type="button" class="seg-btn" aria-pressed={by === one} onClick={() => setBy(one)}>
            {t(one === "week" ? "reportByWeek" : "reportByMonth")}
          </button>
        ))}
      </div>
      <Figures key={by} by={by} />
    </div>
  );
}

function Stat({ label, value }: { label: Key; value: number | string }) {
  return <p><strong>{value}</strong><span class="hint">{t(label)}</span></p>;
}

function ratio(count: number | null, total: number) {
  if (count === null || !total) return t("growthNoData");
  return `${count} / ${total} · ${Math.round(100 * count / total)}%`;
}

function Follow({ page }: { page: GrowthPage }) {
  const { week, cohorts, repeat, ownerCreated } = page.growth.follow;
  const progress = useRef<HTMLElement>(null);
  const complete = cohorts.filter(c => c.second !== null).at(-1);
  return (
    <>
      <section class="panel">
        <h2 class="panel-title">{t("growthWeekly")}</h2>
        <p class="hint">{week.start} – {vancouverDay(page.now)} · {t("growthLocal")}</p>
        <ul class="rep-goods">
          <li><strong>{t("growthActive", { n: week.shops, of: week.real })}</strong></li>
          <li><span>{t("growthRetained")}</span><strong>{ratio(week.retained, week.shops)}</strong></li>
          <li><span>{t("growthPosted")}</span><strong>{week.posted}</strong></li>
        </ul>
        <div class="stack">
          <button type="button" class="btn btn-quiet" onClick={() => {
            progress.current?.focus({ preventScroll: true });
            progress.current?.scrollIntoView();
          }}>{t("growthProgress")}</button>
          <a class="btn btn-primary" href={`${BASE}/my/owner/weekly`}>{t("growthRoundup")}</a>
        </div>
        <p class="hint">{t("growthScope")}</p>
      </section>
      <section class="panel">
        <h2 class="panel-title">{t("growthRepeat")}</h2>
        <strong>{ratio(repeat.returned, repeat.eligible)}</strong>
        <p class="hint">{t("growthFirstDates")} {repeat.from} – {repeat.through}</p>
        <p class="hint">{t("growthRepeatHint")}</p>
      </section>
      <section class="panel" tabIndex={-1} ref={progress}>
        <h2 class="panel-title">{t("growthCohorts")}</h2>
        <p class="hint">{t("growthWindows")}</p>
        {!cohorts.length && <p>{t("growthNoData")}</p>}
        {cohorts.slice().reverse().map(row => (
          <details class="wiz-more" key={row.week} open={row === complete}>
            <summary>{row.week} · {t("growthApproved", { n: row.shops })}</summary>
            <ul class="rep-goods">
              <li><span>{t("growthSeven")}</span><strong>{ratio(row.listed, row.shops)}</strong></li>
              <li><span>{t("growthFourteen")}</span><strong>{ratio(row.first, row.shops)}</strong></li>
              <li><span>{t("growthTwentyEight")}</span><strong>{ratio(row.second, row.shops)}</strong></li>
            </ul>
          </details>
        ))}
        <p class="hint">{t("growthManual", { n: ownerCreated })}</p>
      </section>
    </>
  );
}

function Figures({ by }: { by: GrowthBy }) {
  const { page, trouble, load } = useMerchant(`/owner/growth?by=${by}`, () => getGrowth(by));
  const [picked, setPicked] = useState<number | null>(null);

  useEffect(() => onReturn(load), [load]);

  if (trouble) return <TroublePanel trouble={trouble} onRetry={load} />;
  if (!page) return <Skeleton />;
  const { periods, total, now } = page.growth;
  const index = picked ?? periods.length - 1;
  const current = periods[index];
  const bulk = page.aiBulk?.[index];
  const next = periods[index + 1];
  const end = next ? vancouverDay(vancouverTime(next.day, 0) - 1) : vancouverDay(page.now);

  return (
    <>
      <Follow page={page} />
      <section class="panel rep-top">
        <span class="field-label">{t("reportOrders")}</span>
        <strong class="rep-total">{current.orders}</strong>
        <div class="rep-nums">
          <Stat label="growthBuyers" value={current.buyers} />
          <Stat label="growthNewBuyers" value={current.newBuyers} />
          <Stat label="growthNewShops" value={current.shops} />
        </div>
        {index > 0 && current.orders >= 5 && periods[index - 1].orders >= 5 && index < periods.length - 1 && <p class="hint">{t("reportColSales")} <Change sales={current.sales} before={periods[index - 1].sales} /></p>}
        <Chart periods={periods} by={by} picked={index} onPick={setPicked} />
      </section>
      <section class="panel">
        <h2 class="panel-title">{t(by === "week" ? "growthTotalWeek" : "growthTotalMonth")}</h2>
        <div class="rep-nums">
          <Stat label="reportOrders" value={total.orders} />
          <Stat label="reportColSales" value={money(total.sales)} />
          <Stat label="growthBuyers" value={total.buyers} />
          <Stat label="growthNewBuyers" value={total.newBuyers} />
          <Stat label="growthAgain" value={total.again} />
          <Stat label="growthNewShops" value={total.shops} />
        </div>
        <p class="hint">{t("growthAgainHint")}</p>
      </section>
      <section class="panel">
        <h2 class="panel-title">{t("growthFunnelTitle")}</h2>
        <div class="rep-nums">
          <Stat label="growthApplied" value={current.applied} />
          <Stat label="growthOpened" value={current.opened} />
          <Stat label="growthSold" value={current.sold} />
        </div>
        <p>{t(by === "week" ? "growthFunnelWeek" : "growthFunnelMonth", { a: total.applied, o: total.opened, s: total.sold })}</p>
        {now.waiting > 0 && <a class="btn btn-quiet" href={`${BASE}/my`}>{t("growthWaiting", { n: now.waiting })}</a>}
        <Coming />
      </section>
      <section class="panel">
        <h2 class="panel-title">{t("growthShopsTitle")}</h2>
        <div class="rep-nums">
          <Stat label="growthLive" value={now.live} />
          <Stat label="growthListed" value={now.listed} />
          <Stat label="growthHaveSold" value={now.sold} />
        </div>
      </section>
      {page.aiUses != null && <p class="hint">{t("growthAi", { n: page.aiUses })}</p>}
      {bulk && (
        <section class="panel">
          <h2 class="panel-title">{t("growthBulkTitle")}</h2>
          <p class="hint">{current.day} – {end}{!next && ` · ${t("growthLocal")}`}</p>
          <ul class="rep-goods">
            <li><span>{t("growthBulkShown")}</span><strong>{bulk.shown}</strong></li>
            <li><span>{t("growthBulkYes")}</span><strong>{bulk.shown ? ratio(bulk.yes, bulk.shown) : bulk.yes}</strong></li>
            <li><span>{t("editBulkNo")}</span><strong>{bulk.no}</strong></li>
            <li><span>{t("growthBulkUsed")}</span><strong>{bulk.used}</strong></li>
            <li><span>{t("growthBulkSaved")}</span><strong>{bulk.saved}</strong></li>
          </ul>
          {bulk.shops.length > 0 && (
            <div class="field">
              <h3 class="field-label">{t("growthBulkShops")}</h3>
              {bulk.shops.map((name, i) => <p class="rep-good" key={i}>{name}</p>)}
            </div>
          )}
        </section>
      )}
      <Sources sources={page.sources} />
      {page.events?.[index] && <Activity range={`${current.day} – ${end}`} ongoing={!next} counts={page.events[index]} searches={page.events.at(-1)?.searches} />}
    </>
  );
}

/** 谁在看开店页 (T184): how many looked at the pages for merchants, how far they went, and what brought them. */
function Coming() {
  const [page, setPage] = useState<NewcomersPage | null>(null);
  useEffect(() => void getNewcomers().then(setPage, () => undefined), []);
  if (!page) return null;
  return (
    <div class="stack" data-coming="">
      <h3>{t("growthComing", { n: page.days })}</h3>
      {!page.seen ? (
        <p class="hint">{t("growthComingNone")}</p>
      ) : (
        <>
          <table class="sheet-table">
            <thead>
              <tr>
                <th scope="col">{t("growthFrom")}</th>
                <th scope="col">{t("growthSaw")}</th>
                <th scope="col">{t("growthTried")}</th>
                <th scope="col">{t("growthTapped")}</th>
              </tr>
            </thead>
            <tbody>
              {[{ ...page, source: null }, ...page.sources].map((row) => (
                <tr key={row.source ?? ""}>
                  <th scope="row">{t(row.source === null ? "growthAll" : row.source === "friend" ? "growthFromFriend" : sourceLabels[row.source])}</th>
                  <td>{row.seen}</td>
                  <td>{row.tried}</td>
                  <td>{row.opened}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>{t("growthAsked", { n: page.applied })}</p>
        </>
      )}
      <p class="hint">{t("growthComingHint")}</p>
    </div>
  );
}

const sourceLabels = { poster: "srcPoster", friend: "srcFriend", home: "srcHome", wechat: "srcWechat", xhs: "srcXhs", other: "srcOther" } as const;

type ActivityCounts = GrowthPage["events"][number];

function Activity({ range, ongoing, counts, searches }: { range: string; ongoing: boolean; counts: ActivityCounts; searches: ActivityCounts["searches"] }) {
  const { funnel, sources, shops } = counts;
  const empty = <p class="hint">{t("growthEmpty")}</p>;
  if (!funnel) return <section class="panel"><h2 class="panel-title">{t("growthFunnel")}</h2><p>{range} · {t("growthNoData")}</p></section>;
  return (
    <div class="stack" data-activity="">
      <section class="panel">
        <h2 class="panel-title">{t("growthFunnel")}</h2>
        <p class="hint">{range}{ongoing && ` · ${t("growthLocal")}`}</p>
        {ongoing && <p class="hint">{t("growthPartial")}</p>}
        <p class="hint">{t("growthUncounted")}</p>
        <ol class="rep-goods">
          {t("growthFunnelSteps").split(" · ").map((label, i) => (
            <li key={label}>
              <span>{label}</span>
              <strong>{i ? ratio(funnel[i], funnel[i - 1]) : funnel[i]}</strong>
            </li>
          ))}
        </ol>
        <p>{t("growthDirect")} · <strong>{t("growthDevices", { n: counts.directAdds ?? 0 })}</strong></p>
        <p class="hint">{t("growthDirectHint")}</p>
        {counts.extra !== null && <p>{t("growthExtra")} · <strong>{counts.extra.seen ? t("growthExtraN", { n: counts.extra.seen, m: counts.extra.added }) : 0}</strong></p>}
      </section>
      <section class="panel">
        <h2 class="panel-title">{t("growthSources")}</h2>
        {!sources.length ? empty : <ol class="rep-goods">
          {sources.map(row => <li key={row.source}>
            <span class="rep-good">{t(sourceLabels[row.source])}</span>
            <span>{t("growthTraffic", { d: row.devices, o: row.orders })}</span>
          </li>)}
        </ol>}
      </section>
      <section class="panel">
        <h2 class="panel-title">{t("growthSearches")}</h2>
        <p class="hint">{t("growthSearchWindow")}</p>
        {(["helped", "missing"] as const).map(key => (
          <div class="stack" key={key}>
            <h3>{t(key === "helped" ? "growthHelped" : "growthMissing")}</h3>
            <p class="hint">{t(key === "helped" ? "growthRename" : "growthInvite")}</p>
            {!searches?.[key]?.length ? <p class="hint">{t("growthNoWords")}</p> : <ol class="rep-goods">
              {searches[key].map(row => <li key={row.q}>
                <span class="rep-good">{row.q}</span>
                <strong>{t("growthDevices", { n: row.devices })}</strong>
              </li>)}
            </ol>}
          </div>
        ))}
      </section>
      <section class="panel">
        <h2 class="panel-title">{t("growthShops")}</h2>
        <p class="hint">{t("growthThreshold")}</p>
        {!shops.length ? empty : <ol class="rep-goods">
          {shops.map(row => <li key={row.shop}>
            <span class="rep-good">{row.label || row.shop}</span>
            <span>{t("growthShopCounts", { v: row.views, a: row.adds, o: row.orders })}</span>
          </li>)}
        </ol>}
      </section>
    </div>
  );
}
