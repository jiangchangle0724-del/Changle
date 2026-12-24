// 推上首页 (Steve, 2026-12-21, the free version 2026-12-22; /tuan/my/s/<shop>/top): a merchant puts one of the shop's goods
// at the front of 为你推荐, home's first row (热门 15, src/engine/top.ts), for some days: which, what days, one button. Free
// for now. Under it, what the shop has there and what came of it: seen, opened, sold; each can be taken down again, and one
// that's there today is a tap from home as buyers see it. A script of its own, fetched when it's wanted.
import { useEffect, useState } from "preact/hooks";
import type { TopPage } from "../../api";
import { BASE } from "../../base";
import { EACH_SHOP, MEMBER_DAYS } from "../../engine/top";
import { ApiFail, getMyTop, photoUrl, putMyTop, takeMyTop } from "../api";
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
  const { page, setPage, trouble, load } = useMerchant(`/my/shops/${slug}/top`, () => getMyTop(slug));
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
        <p>{t("upLead")}</p>
      </section>
      {trouble ? <TroublePanel trouble={trouble} onRetry={load} /> : !page ? <Skeleton /> : page.why ? <Why slug={slug} why={page.why} /> : <Put slug={slug} page={page} onPage={setPage} onSay={setToast} />}
      {page && page.up.length > 0 && <Ups slug={slug} page={page} onPage={setPage} onSay={setToast} />}
      <Toast text={toast} />
    </div>
  );
}

/** Why this shop can't, and what to do about it. */
function Why({ slug, why }: { slug: string; why: NonNullable<TopPage["why"]> }) {
  return (
    <section class="panel">
      <p>{t(why === "demo" ? "upDemo" : why === "closed" ? "upClosed" : "upUnlisted")}</p>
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

/** Which good, what days, and the button. */
function Put({ slug, page, onPage, onSay }: { slug: string; page: TopPage; onPage: (page: TopPage) => void; onSay: (words: string) => void }) {
  const [good, setGood] = useState<Good | null>(page.goods.length === 1 ? page.goods[0] : null);
  const [days, setDays] = useState<string[]>([]);
  const [all, setAll] = useState(false);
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
  // (full for this shop, and a member would still find a place)
  const waits = !page.member && page.days.some((one) => !one.spot && one.left > 0 && one.mine < EACH_SHOP);
  async function send() {
    if (!good || !days.length || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const { page: next, got, full } = await putMyTop(slug, good.offerId, good.id, days);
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
        <div class="slot-days" role="group" aria-labelledby="up-when" data-scroll-row="days">
          {page.days.map(({ day, spot: free, left, mine, away }) => {
            const { top, date } = slotDayWords(day, page.today);
            const has = there.has(day);
            // (休息几天: what the shop sells any day isn't to be had then)
            const rests = !has && !!away && !!good?.rests;
            const spot = rests ? null : free;
            const state = has ? t("upThere") : rests ? t("upRests") : spot ? date : mine >= EACH_SHOP ? t("upMine", { n: mine }) : t("upDayFull");
            return (
              <button type="button" key={day} class="slot-day" aria-pressed={days.includes(day)} disabled={!good || has || !spot} data-shut={has || !spot ? "" : undefined} onClick={() => setDays((was) => (was.includes(day) ? was.filter((one) => one !== day) : [...was, day].sort()))}>
                <strong>{top}</strong>
                <span>{state}</span>
                {spot && !has && <span class="up-left">{spot === "member" ? t("upMemberSpot") : t("upLeft", { n: left })}</span>}
              </button>
            );
          })}
        </div>
        <p class="hint">{t(page.member ? "upMember" : "upRules", { n: EACH_SHOP, m: page.member ? page.memberLeft : MEMBER_DAYS })}</p>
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
    try {
      onPage(await takeMyTop(slug, one.offerId, one.name, on(one).map(({ day }) => day)));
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
                      {coming[0].day === page.today && (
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
