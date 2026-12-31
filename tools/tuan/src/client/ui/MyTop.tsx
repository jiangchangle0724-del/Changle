// 推广商品 (/tuan/my/s/<shop>/top): a merchant puts one of the shop's goods forward for some days: where, which, what days,
// one button. At the front of 为你推荐, home's first row (热门 15, src/engine/top.ts; Steve, 2026-12-21, the free version
// 2026-12-22); or, with ?at=near, under other shops' goods that it's like (类似商品, src/engine/near.ts; 2026-12-25). Free for
// now. Under it, what the shop has there and what came of it: seen, opened, sold; each can be taken down again, and one
// that's at the top of home today is a tap from it as buyers see it. A script of its own, fetched when it's wanted.
import { useEffect, useState } from "preact/hooks";
import type { TopPage } from "../../api";
import { BASE } from "../../base";
import { plainDollars } from "../../engine/money";
import { type AdPlace, COSTS, EACH_DAY, MEMBER_DAYS, PLACES } from "../../engine/top";
import { ApiFail, getMyTop, photoUrl, putMyTop, takeMyTop, topPath } from "../api";
import { slotDayWords, t } from "../i18n";
import { IconCheck, money, Skeleton, Toast, useLang, useTitle } from "./common";
import { BackLink, onReturn, TroublePanel, useMerchant } from "./My";

type Good = TopPage["goods"][number];
type Up = TopPage["up"][number];
/** The goods shown at first; the rest at a tap. */
const GOODS_SHOWN = 9;

export function MyTop({ slug }: { slug: string }) {
  useLang();
  useTitle(t("upTitle"));
  const [place, setPlace] = useState<AdPlace>(() => (new URLSearchParams(location.search).get("at") === "near" ? "near" : "home"));
  const { page, setPage, trouble, load } = useMerchant(topPath(slug, place), () => getMyTop(slug, place));
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => onReturn(load), [load]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  return (
    <div class="page page-grouped page-with-dock">
      <header class="bar">
        <BackLink or={`${BASE}/my/goods`} />
      </header>
      <section class="hero">
        <h1>{t("upTitle")}</h1>
        <div class="seg" role="group" aria-label={t("upPlaces")}>
          {PLACES.map((one) => (
            <button
              type="button"
              key={one}
              class="seg-btn"
              aria-pressed={one === place}
              onClick={() => {
                setPlace(one);
                history.replaceState(history.state, "", `${location.pathname}${one === "near" ? "?at=near" : ""}`);
              }}
            >
              {t(one === "near" ? "upNear" : "upHome")}
            </button>
          ))}
        </div>
        <p>{t(place === "near" ? "upNearLead" : "upLead")}</p>
        <p class="hint">{t("upCost", { day: plainDollars(COSTS[place].day), week: plainDollars(COSTS[place].week), month: plainDollars(COSTS[place].month) })}</p>
        {page?.sample && <p class="hint">{t("upSample")}</p>}
      </section>
      {trouble ? <TroublePanel trouble={trouble} onRetry={load} /> : !page ? <Skeleton /> : page.why ? <Why slug={slug} why={page.why} /> : <Put key={place} slug={slug} page={page} onPage={setPage} onSay={setToast} />}
      {page && page.up.length > 0 && <Ups slug={slug} page={page} onPage={setPage} onSay={setToast} />}
      <Toast text={toast} />
    </div>
  );
}

/** Why this shop can't, and what to do about it. */
function Why({ slug, why }: { slug: string; why: NonNullable<TopPage["why"]> }) {
  return (
    <section class="panel">
      <p>{t(why === "closed" ? "upClosed" : "upUnlisted")}</p>
      {why === "unlisted" && (
        <a class="btn btn-quiet" href={`${BASE}/my/s/${slug}`}>
          {t("upUnlistedGo")}
        </a>
      )}
    </section>
  );
}

const words = (error: unknown): string => {
  const code = error instanceof ApiFail ? error.code : "failed";
  return t(code === "full" ? "upFull" : code === "item" ? "upGone" : code === "network" ? "netDown" : "failed");
};

/** An example shop's: as it would be with this good there on these days, on this page alone. */
function asIfPut(page: TopPage, good: Good, days: readonly string[]): TopPage {
  const had = page.up.find((one) => one.offerId === good.offerId && one.name === good.name);
  const there = days.map((day) => ({ day, kind: "free" as const }));
  const one: Up = had ? { ...had, days: [...had.days, ...there].sort((a, b) => (a.day < b.day ? -1 : 1)) } : { offerId: good.offerId, itemId: good.id, name: good.name, photo: good.photo, days: there, seen: 0, opened: 0, sold: 0 };
  return {
    ...page,
    up: had ? page.up.map((other) => (other === had ? one : other)) : [one, ...page.up],
    days: page.days.map((its) => (days.includes(its.day) ? { ...its, mine: its.mine + 1, left: its.left - 1, spot: its.mine + 1 < EACH_DAY[page.place] ? its.spot : null } : its)),
  };
}

/** Which good, what days, and the button. */
function Put({ slug, page, onPage, onSay }: { slug: string; page: TopPage; onPage: (page: TopPage) => void; onSay: (words: string) => void }) {
  // (?good=<id>: 再放几天, from 今天's word on it)
  const [good, setGood] = useState<Good | null>(() => page.goods.find((one) => one.id === new URLSearchParams(location.search).get("good")) ?? (page.goods.length === 1 ? page.goods[0] : null));
  const [days, setDays] = useState<string[]>([]);
  const [all, setAll] = useState(() => !!good && page.goods.indexOf(good) >= GOODS_SHOWN);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const there = new Set(page.up.filter((one) => one.offerId === good?.offerId && one.name === good.name).flatMap((one) => one.days.map(({ day }) => day)));
  if (!page.goods.length)
    return (
      <section class="panel">
        <p>{t("upNoGoods")}</p>
        <a class="btn btn-quiet" href={`${BASE}/my/goods?shop=${slug}&open=pictures`}>
          {t("upNoGoodsGo")}
        </a>
      </section>
    );
  const shown = all ? page.goods : page.goods.slice(0, GOODS_SHOWN);
  const each = EACH_DAY[page.place];
  // (full for this shop, and a member would still find a place)
  const waits = page.place === "home" && !page.member && page.days.some((one) => !one.spot && one.left > 0 && one.mine < each);
  async function send() {
    if (!good || !days.length || busy) return;
    if (page.sample) {
      onPage(asIfPut(page, good, days));
      setDays([]);
      return onSay(t("upDone", { n: days.length }));
    }
    setBusy(true);
    setProblem(null);
    try {
      const { page: next, got, full } = await putMyTop(slug, page.place, good.offerId, good.id, days);
      onPage(next);
      setDays([]);
      onSay(full.length ? t("upSome", { n: got.length, m: full.length }) : t("upDone", { n: got.length }));
    } catch (error) {
      setProblem(words(error));
    }
    setBusy(false);
  }
  return (
    <>
      <section class="panel" aria-labelledby="up-what">
        <h2 class="panel-title" id="up-what">
          {t("upWhat")}
        </h2>
        <div class="up-goods" role="group" aria-labelledby="up-what">
          {shown.map((one) => {
            const on = one === good || (good !== null && one.id === good.id);
            return (
              <button
                type="button"
                key={`${one.offerId}:${one.id}`}
                class="up-good"
                aria-pressed={on}
                onClick={() => {
                  setGood(one);
                  setDays([]);
                  setProblem(null);
                }}
              >
                <span class="good-pic">
                  <img src={photoUrl(one.photo!, true)} alt="" loading="lazy" decoding="async" />
                  {on && (
                    <span class="up-tick">
                      <IconCheck size={16} />
                    </span>
                  )}
                </span>
                <span class="up-name">{one.name}</span>
                <span class="hint">{money(one.price)}</span>
                {/* (one that's in a group buy, and maybe in the shop's own list too: which this is) */}
                {one.title && <span class="hint up-from">{one.title}</span>}
              </button>
            );
          })}
        </div>
        {page.goods.length > shown.length && (
          <button type="button" class="link-btn" onClick={() => setAll(true)}>
            {t("upAll", { n: page.goods.length })}
          </button>
        )}
      </section>
      <section class="panel" aria-labelledby="up-when">
        <h2 class="panel-title" id="up-when">
          {t("upWhen")}
        </h2>
        <div class="slot-days" role="group" aria-labelledby="up-when" data-scroll-row="days" tabIndex={good ? undefined : 0}>
          {page.days.map(({ day, spot: free, left, mine, away }) => {
            const { top, date } = slotDayWords(day, page.today);
            const has = there.has(day);
            // (休息几天: what the shop sells any day isn't to be had then)
            const rests = !has && !!away && !!good?.rests;
            const spot = rests ? null : free;
            const state = has ? t("upThere") : rests ? t("upRests") : spot ? date : mine >= each ? t("upMine", { n: mine }) : t("upDayFull");
            return (
              <button type="button" key={day} class="slot-day" aria-pressed={days.includes(day)} disabled={!good || has || !spot} data-shut={has || !spot ? "" : undefined} onClick={() => setDays((was) => (was.includes(day) ? was.filter((one) => one !== day) : [...was, day].sort()))}>
                <strong>{top}</strong>
                <span>{state}</span>
                {page.place === "home" && spot && !has && <span class="up-left">{spot === "member" ? t("upMemberSpot") : t("upLeft", { n: left })}</span>}
              </button>
            );
          })}
        </div>
        <p class="hint">{t(page.member && page.place === "home" ? "upMember" : "upRules", { n: each, m: page.member ? page.memberLeft : MEMBER_DAYS })}</p>
        {waits && (
          <p class="hint">
            {t("upJoin", { m: MEMBER_DAYS })}{" "}
            <a class="link-btn" href="/member">
              {t("upJoinGo")}
            </a>
          </p>
        )}
      </section>
      <div class="dock">
        {problem && (
          <p class="problem center" role="alert">
            {problem}
          </p>
        )}
        <button type="button" class="btn btn-primary btn-block" disabled={!good || !days.length || busy} onClick={() => void send()}>
          {t(!good ? "upPickGood" : !days.length ? "upPickDays" : "upGo", { n: days.length })}
        </button>
      </div>
    </>
  );
}

/** What the shop has there, and what came of it. */
function Ups({ slug, page, onPage, onSay }: { slug: string; page: TopPage; onPage: (page: TopPage) => void; onSay: (words: string) => void }) {
  const [asking, setAsking] = useState<string | null>(null);
  const on = (one: Up) => one.days.filter(({ day }) => day >= page.today);
  // (what's there or to come first, then what was)
  const ups = [...page.up].sort((a, b) => Number(on(b).length > 0) - Number(on(a).length > 0) || b.seen - a.seen);
  async function off(one: Up) {
    if (page.sample) {
      onPage({ ...page, up: page.up.flatMap((other) => (other !== one ? [other] : one.days[0].day < page.today ? [{ ...one, days: one.days.filter(({ day }) => day < page.today) }] : [])) });
      setAsking(null);
      return onSay(t("upOff"));
    }
    try {
      onPage(await takeMyTop(slug, page.place, one.offerId, one.name, on(one).map(({ day }) => day)));
      onSay(t("upOff"));
    } catch (error) {
      onSay(words(error));
    }
    setAsking(null);
  }
  return (
    <section class="panel" aria-labelledby="up-mine">
      <h2 class="panel-title" id="up-mine">
        {t("upYours")}
      </h2>
      <ul class="up-list">
        {ups.map((one) => {
          const key = `${one.offerId}\n${one.name}`;
          const coming = on(one);
          return (
            <li key={key} class="up-one">
              <span class="good-pic">{one.photo ? <img src={photoUrl(one.photo, true)} alt="" loading="lazy" decoding="async" /> : null}</span>
              <div class="up-said">
                <strong>{one.name}</strong>
                <span class="hint">{coming.length ? coming.map(({ day }) => (day === page.today ? t("slotToday") : slotDayWords(day, page.today).date)).join(" · ") : t("upOver")}</span>
                <span class="up-numbers">{t("upNumbers", { seen: one.seen, opened: one.opened, sold: one.sold })}</span>
                {coming.length > 0 &&
                  (asking === key ? (
                    <span class="row">
                      <button type="button" class="btn btn-quiet btn-sm" onClick={() => void off(one)}>
                        {t("upTakeSure")}
                      </button>
                      <button type="button" class="btn btn-quiet btn-sm" onClick={() => setAsking(null)}>
                        {t("upKeep")}
                      </button>
                    </span>
                  ) : (
                    <span class="row up-acts">
                      {page.place === "home" && coming[0].day === page.today && (
                        <a class="link-btn" href={`${BASE}/`}>
                          {t("upSee")}
                        </a>
                      )}
                      <button type="button" class="link-btn" onClick={() => setAsking(key)}>
                        {t("upTake")}
                      </button>
                    </span>
                  ))}
              </div>
            </li>
          );
        })}
      </ul>
      <p class="hint">{t("upCounted")}</p>
    </section>
  );
}
