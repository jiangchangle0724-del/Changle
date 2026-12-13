import { useEffect, useState } from "preact/hooks";
import type { GrowthPage } from "../../api";
import { BASE } from "../../base";
import type { GrowthBy } from "../../engine/growth";
import { getGrowth, session } from "../api";
import { t, type Key } from "../i18n";
import { IconBack, money, useLang, useTitle } from "./common";
import { onReturn, troubleOf, TroublePanel, type Trouble } from "./My";
import { Change, Chart, Sources } from "./Report";

export function Growth() {
  useLang();
  useTitle(t("growthTitle"));
  const [by, setBy] = useState<GrowthBy>("week");
  return (
    <div class="page page-grouped">
      <header class="bar">
        <a class="bar-back" href={`${BASE}/my`}><IconBack />{t("myTitle")}</a>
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

function Figures({ by }: { by: GrowthBy }) {
  const [page, setPage] = useState<GrowthPage | null>(null);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [picked, setPicked] = useState<number | null>(null);

  async function load() {
    if (!session()) return setTrouble("signin");
    try {
      setPage(await getGrowth(by));
      setTrouble(null);
    } catch (e) {
      setTrouble(troubleOf(e));
    }
  }
  useEffect(() => {
    void load();
    return onReturn(() => void load());
  }, [by]);

  if (trouble) return <TroublePanel trouble={trouble} onRetry={() => void load()} />;
  if (!page) return <p class="loading">{t("loading")}</p>;
  const { periods, total, now } = page.growth;
  const index = picked ?? periods.length - 1;
  const current = periods[index];

  return (
    <>
      <section class="panel rep-top">
        <span class="field-label">{t("reportOrders")}</span>
        <strong class="rep-total">{current.orders}</strong>
        <div class="rep-nums">
          <Stat label="growthBuyers" value={current.buyers} />
          <Stat label="growthNewBuyers" value={current.newBuyers} />
          <Stat label="growthNewShops" value={current.shops} />
        </div>
        {index > 0 && <p class="hint">{t("reportColSales")} <Change sales={current.sales} before={periods[index - 1].sales} /></p>}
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
        <p class="hint">{t("growthFunnelHint")}</p>
      </section>
      <section class="panel">
        <h2 class="panel-title">{t("growthShopsTitle")}</h2>
        <div class="rep-nums">
          <Stat label="growthLive" value={now.live} />
          <Stat label="growthListed" value={now.listed} />
          <Stat label="growthHaveSold" value={now.sold} />
        </div>
      </section>
      <Sources sources={page.sources} />
      <EventPanels events={page.events} />
    </>
  );
}

const sourceWords = { poster: "srcPoster", friend: "srcFriend", home: "srcHome", wechat: "srcWechat", xhs: "srcXhs", other: "srcOther" } as const;

function EventPanels({ events }: { events: GrowthPage["events"] }) {
  const { funnel, sources, searches, shops } = events;
  const steps = t("growthFunnelSteps").split(" · ");
  const counts = [funnel.views, funnel.adds, funnel.checkouts, funnel.orders];
  return (
    <>
      <section class="panel">
        <h2 class="panel-title">{t("growthFunnel")}</h2>
        <ol class="rep-goods">
          {counts.map((n, i) => (
            <li key={steps[i]} style={{ "--w": n / Math.max(1, ...counts) }}>
              <span class="rep-good">{steps[i]}</span>
              <strong>{t("growthDevices", { n })}{i > 0 && counts[i - 1] > 0 && " · " + Math.round(100 * n / counts[i - 1]) + "%"}</strong>
              <span class="rep-good-bar" aria-hidden="true" />
            </li>
          ))}
        </ol>
      </section>
      <section class="panel">
        <h2 class="panel-title">{t("growthSources")}</h2>
        <ol class="rep-goods">
          {sources.map(row => (
            <li key={row.source}>
              <span class="rep-good">{t(sourceWords[row.source])}</span>
              <strong>{t("growthDevices", { n: row.devices })} · {t("pulseOrders", { n: row.orders })}</strong>
            </li>
          ))}
        </ol>
      </section>
      <section class="panel">
        <h2 class="panel-title">{t("growthSearches")}</h2>
        <ol class="rep-goods">
          {searches.map(row => (
            <li key={row.q}>
              <span class="rep-good">{row.q}</span>
              <strong>{row.noFind > 0 && <span class="hint">{t("growthNoFind")} · </span>}{row.searches}</strong>
            </li>
          ))}
        </ol>
      </section>
      <section class="panel">
        <h2 class="panel-title">{t("growthShops")}</h2>
        <ol class="rep-goods">
          {shops.map(row => (
            <li key={row.shop}>
              <span class="rep-good">{row.shop}</span>
              <strong>{row.views}</strong>
              <span class="hint rep-good-line">{steps[1]} {row.adds} · {t("pulseOrders", { n: row.orders })}</span>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
