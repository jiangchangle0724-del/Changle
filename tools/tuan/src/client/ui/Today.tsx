// 今天 (T81), the first of 商家后台's places (Desk.tsx): what to do now and how it's going. The three
// things orders wait for, each a tile with how many, a tap from the list of them; under them, who waits
// for the shop's word (Waits.tsx, T159); how its tables stand and who comes next, where the shop takes
// bookings (T86); the next times to hand orders over; what came in today and this week; what's on sale;
// and what's running low. A
// new shop has its first steps here, and a shop still asking to open, where its asking stands.
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { MyHome, MyShop } from "../../api";
import { BASE } from "../../base";
import { can } from "../../engine/helpers";
import type { Pulse } from "../../engine/pulse";
import { booksFirst } from "../../engine/shop";
import { vancouverDay } from "../../engine/time";
import { SITE_MAIL } from "../../engine/reports";
import { fetched } from "../again";
import { clockSpan, clockText, dayText, type Key, slotDayWords, t } from "../i18n";
import { nowish } from "../now";
import { ApplyIntro, Asked, mayApply } from "./Apply";
import { AwayBar } from "./AwayBar";
import { LowRows, useStock } from "./StockBar";
import { Facts, unitCount, whenIn } from "./BookCard";
import { Cheer, cheerDue } from "./Cheer";
import { IconCalendar, IconCheck, IconNext, money, Phrases, useTurned } from "./common";
import { BellCard } from "./BellCard";
import { booksOnly, Columns, Desk, FloorBar, floorWord, isTaking, sellsGoods, shutWord, timesText, useWide, type DeskAt } from "./Desk";
import { DingRow } from "./ding";
import { IconCoins, IconNine, IconPalette } from "./icons-my";
import { offerState } from "./My";
import { ShopBadges } from "./MyBadges";
import { OfferRow, SellWays } from "./Lists";
import { shopPost, useMoments } from "./MomentsDoor";
import { ShopPoster } from "./ShopPoster";
import { useSoon } from "./soon";
import { Step, type NextStep } from "./Step";
import { ToBring } from "./ToBring";
import { anyWaits, Waits } from "./Waits";

const DAY = 24 * 60 * 60 * 1000;
/** Keep the 新店 window in step with Home.tsx. */
const NEW_SHOP_DAYS = 30;
/** What's on sale, at most: the rest are under 商品. */
const ON_SALE = 4;

export function Today() {
  return (
    <Desk
      at="today"
      title="wbToday"
      line={({ now, shop }) => {
        const shut = shutWord(shop);
        return shut ? <span class={shop.give ? "chip" : "chip chip-bad"}>{t(shut)}</span> : <p class="hint">{dayText(now)}</p>;
      }}
      without={(home) => <NoShop home={home} />}
    >
      {(desk) => <TodayAt key={desk.shop.slug} desk={desk} />}
    </Desk>
  );
}

function NoShop({ home }: { home: MyHome }) {
  if (home.me.owner) return <p class="hint">{t("noShops", { email: home.me.email })}</p>;
  return (
    <>
      <p class="hint">{t("signedInAs", { name: home.me.name, email: home.me.email })}</p>
      {mayApply(home) && <ApplyIntro />}
    </>
  );
}

function TodayAt({ desk }: { desk: DeskAt }) {
  const { home, shop, now, owner, looking, came, say, load } = desk;
  const wide = useWide();
  const stock = useStock({ shop, looking, say, load });
  const [poster, setPoster] = useState(false);
  // 怎么收款、怎么找你 (T109): its sheet comes when it's wanted
  const [telling, setTelling] = useState<typeof import("./TellSheet") | null>(null);
  const { coming, get } = useSoon(() => import("./TellSheet"), !looking && !tellsAll(shop));
  const tell = () => get(setTelling, () => say(t("netDown")));
  // 发朋友圈 (T181), of a new shop's first steps
  const moments = useMoments(() => shopPost(shop.slug), !looking && shop.status === "live" && can(shop.rights, "page") && isTaking(shop, now), say);
  // 卖出第一单: cheered once, on this phone, while it's new (Cheer.tsx); it says what the new
  // order's toast would, which would sit over its buttons
  const [cheer, setCheer] = useState(false);
  useEffect(() => {
    if (!owner && cheerDue(shop, nowish())) setCheer(true);
  }, [shop.firstAt, shop.status, shop.rights, shop.slug, owner]);
  // (the desk rings for that order after this, with its own words: they go as the sheet comes)
  useEffect(() => {
    if (cheer) say(null);
  }, [cheer]);
  // (the asking, as the merchant who sent it sees it: the owner answers it under 站长)
  const asked = owner ? undefined : shop.application;
  const declined = asked?.state === "declined";
  const goods = can(shop.rights, "goods");
  const page = can(shop.rights, "page");
  const listed = isTaking(shop, now);
  const setup = shop.status === "live" && page && goods;
  const only = booksOnly(shop);
  // (在线预约, T80: a hall or a salon starts with what it takes bookings for, not with goods to list)
  const toBook = setup && !shop.booking && !shop.offers.length && booksFirst(shop.kind);
  const waiting = shop.status === "pending" && !declined && goods;
  const live = shop.status !== "pending" && !asked;
  const sold = shop.offers.some((offer) => offer.orders > 0);
  // (what it started with, T108; and whether anybody has come of it)
  const way = listed || sold ? "goods" : shop.custom?.on ? "custom" : shop.booking?.on ? "book" : null;
  const begun = sold || shop.custom?.asked === true || shop.booking?.first === true;
  const selling = shop.offers.filter((offer) => ["open", "soon"].includes(offerState(offer, now)) || (!goods && offer.status !== "draft"));
  const steps = setup && !toBook && !looking && <FirstSteps shop={shop} way={way} came={begun} onPost={moments.show} posting={moments.coming} onTell={tell} telling={coming} />;
  // what to do; how it's selling; what it sells; and what else wants a look
  const work = (
    <>
      {shop.give && <Given shop={shop} give={shop.give} ready={way !== null} now={now} say={say} load={load} />}
      {live && !looking && <AwayBar shop={shop} now={now} say={say} load={load} />}
      {live && way && !looking && can(shop.rights, "handle") && <BellCard books={only} say={say} />}
      {asked && (
        <section class="panel">
          <Asked application={asked} email={home.me.email} />
          {waiting && (
            <div class="stack">
              {booksFirst(shop.kind) && !shop.offers.length ? (
                <a class={shop.booking ? "btn btn-quiet" : "btn btn-primary"} href={`${BASE}/my/s/${shop.slug}/booking`}>
                  {t(shop.booking ? "applyBookSet" : "applyDoneBook")}
                </a>
              ) : (
                <>
                  <p class="ways-title">{t("waysWait")}</p>
                  <SellWays shop={shop} first />
                </>
              )}
              {!tellsAll(shop) && <Step step={{ icon: <IconCoins />, name: "firstTells", line: booksFirst(shop.kind) ? "firstTellsPlace" : "firstTellsLine", onClick: tell, busy: coming }} />}
              <p class="hint">{t("firstFree")}</p>
            </div>
          )}
        </section>
      )}
      {toBook && (
        <section class="panel">
          <div class="setup">
            <h2 class="setup-title">{t("doorStart")}</h2>
            <p class="hint">{t("doorStartLine")}</p>
            <a class="btn btn-primary btn-block" href={`${BASE}/my/s/${shop.slug}/booking`}>
              <IconCalendar />
              {t("doorStartGo")}
            </a>
          </div>
        </section>
      )}
      {!begun && steps}
      {live && can(shop.rights, "handle") && (sold || (listed && !setup)) && <Todo pulse={shop.pulse} more={anyWaits(shop)} />}
      {live && <Waits shop={shop} now={now} />}
      {live && <Wanted shop={shop} stock={stock} />}
      {live && <Floor shop={shop} now={now} />}
      {live && can(shop.rights, "handle") && (shop.bring || (looking && sellsGoods(shop))) && <ToBring slug={shop.slug} n={shop.bring?.n ?? 0} runs={shop.bring?.runs} looking={looking} />}
      {live && can(shop.rights, "handle") && shop.pulse.next.length > 0 && <Next next={shop.pulse.next} now={now} />}
    </>
  );
  const sales = live && can(shop.rights, "numbers") && (only ? <Tables shop={shop} /> : <Sales shop={shop} />);
  const onSale = (
    <>
      {shop.role === "helper" && !looking && can(shop.rights, "handle") && (
        <p class="hint">
          <span class="chip">{t("helperChip")}</span> {t("helperHome")}
        </p>
      )}
      {(live || shop.give) && selling.length > 0 && (
        <section class="wb-part" aria-labelledby="wb-selling">
          <h2 class="wb-part-title" id="wb-selling">
            {t(goods ? "wbSelling" : "wbLists")}
            {goods && (
              <a class="wb-all" href={`${BASE}/my/goods`}>
                {t("wbAll")}
                <IconNext size={16} />
              </a>
            )}
          </h2>
          <ul class="wb-lists">
            {selling.slice(0, goods ? ON_SALE : undefined).map((offer) => (
              <OfferRow key={offer.id} offer={offer} now={now} came={came} away={shop.away} />
            ))}
          </ul>
        </section>
      )}
      {/* (once it sells, what's left of the first steps comes after the work) */}
      {begun && steps}
    </>
  );
  const mind = (
    <>
      {live && <Low shop={shop} stock={stock} />}
      {live && goods && way === "goods" && (begun || looking) && <Promoted slug={shop.slug} />}
      {live && way && shop.status === "live" && page && !owner && !looking && <Boost shop={shop} now={now} onShare={() => setPoster(true)} />}
      {live && !looking && (shop.custom?.on || shop.offers.some((offer) => offerState(offer, now) === "open")) && <DingRow say={say} />}
      {/* 店铺勋章 (T75): a new one is cheered here, once (not while the first order is); they're all under 店铺 */}
      {live && <ShopBadges shop={shop} owner={owner} quiet={cheer} row={false} />}
      {/* (a helper, or someone looking at an example shop's: a shop of their own comes after the work here) */}
      {(looking || (!home.me.owner && mayApply(home))) && <ApplyIntro />}
    </>
  );
  return (
    <>
      {/* 告诉温村好物 (T201): the site's owner has stopped it, and nobody can order */}
      {shop.status === "paused" && (
        <p class="wb-claimed wb-owes" role="status">
          {t("shopStopped", { mail: SITE_MAIL })}
        </p>
      )}
      {wide ? <Columns main={[work, onSale]} side={[sales, mind]} /> : [work, sales, onSale, mind]}
      {poster && <ShopPoster slug={shop.slug} name={shop.name} onClose={() => setPoster(false)} />}
      {stock.sheet}
      {moments.sheet}
      {telling && (
        <telling.TellSheet
          slug={shop.slug}
          email={home.me.email}
          onClose={() => setTelling(null)}
          onTold={() => {
            setTelling(null);
            say(t("shopSaved"));
            void load();
          }}
        />
      )}
      {cheer && (
        <Cheer
          shop={shop}
          onShare={() => {
            setCheer(false);
            setPoster(true);
          }}
          onClose={() => setCheer(false)}
        />
      )}
    </>
  );
}

/** 推广战报 (T183): a script and an ask of their own, once the page is drawn. */
function Promoted({ slug }: { slug: string }) {
  const [part, setPart] = useState<typeof import("./PromoNews") | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => void fetched(() => import("./PromoNews"), true).then(setPart, () => undefined), 600);
    return () => clearTimeout(timer);
  }, []);
  return part && <part.PromoNews slug={slug} />;
}

/** 帮人开店 (T122): over a shop that waits to be taken, for the site's owner alone, so its script comes only here. */
function Given(props: Parameters<typeof import("./Give").GiveCard>[0]) {
  const [part, setPart] = useState<typeof import("./Give") | null>(null);
  useEffect(() => void fetched(() => import("./Give")).then(setPart, () => props.say(t("netDown"))), []);
  return part && <part.GiveCard {...props} />;
}

/** The three things orders wait for: how many of each, a tap from the list of them. All done, and nothing else waits (`more`): said so. */
function Todo({ pulse, more }: { pulse: Pulse; more: boolean }) {
  const { confirm, pay, hand } = pulse.todo;
  if (!confirm && !pay && !hand)
    return more ? null : (
      <div class="wb-clear">
        <span class="wb-clear-tick" aria-hidden="true">
          <IconCheck size={22} />
        </span>
        <div>
          <h2 class="wb-clear-title">{t("wbClear")}</h2>
          <p class="hint">{t("wbClearLine")}</p>
        </div>
      </div>
    );
  const tiles = [
    { view: "confirm", n: confirm, word: "wbConfirm" },
    { view: "pay", n: pay, word: "wbPay" },
    { view: "hand", n: hand, word: "wbHand" },
  ] as const;
  return (
    <nav class="wb-todo" aria-label={t("wbTodo")}>
      {tiles.map(({ view, n, word }) => (
        <a key={view} class="wb-tile" data-view={view} data-none={n ? undefined : ""} href={`${BASE}/my/orders?show=${view}`}>
          <TileCount n={n} />
          <span class="wb-tile-word">{t(word)}</span>
          <IconNext size={16} />
        </a>
      ))}
    </nav>
  );
}

/** A tile's number: it pops where it changes while it's looked at. */
const TileCount = ({ n }: { n: number }) => (
  <strong class="wb-tile-n" key={n} data-new={useTurned(n)}>
    {n}
  </strong>
);

/** 接下来: the next booked times orders are handed over at. */
function Next({ next, now }: { next: Pulse["next"]; now: number }) {
  const today = vancouverDay(now);
  return (
    <section class="wb-part" aria-labelledby="wb-next">
      <div class="row-between">
        <h2 class="wb-part-title" id="wb-next">
          {t("wbNext")}
        </h2>
        <a class="link-btn" href={`${BASE}/my/orders?show=hand&prep=1`}>
          {t("prepRow")}
        </a>
      </div>
      <ul class="wb-next">
        {next.map((one) => {
          const { top, date } = slotDayWords(vancouverDay(one.at), today);
          return (
            <li key={`${one.at}/${one.how}/${one.place}`}>
              <a href={`${BASE}/my/orders?show=hand`}>
                <span class="wb-next-when">
                  <strong>{top}</strong>
                  <span>{date}</span>
                </span>
                <span class="wb-next-what">
                  <strong>
                    {clockSpan(one.at, one.end)}
                  </strong>
                  <span class="hint">{one.place}</span>
                </span>
                <span class="wb-next-n">{t(one.how === "delivery" ? "wbNextDeliver" : "wbNextPick", { n: one.orders })}</span>
                <IconNext size={16} />
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Today's figure large, a bar for each of seven days (today's lit), the week in a line, and the way to the whole report. */
function SoldCard({ href, days, now, week }: { href: string; days: { day: string; n: number }[]; now: ComponentChildren; week: ComponentChildren }) {
  const top = Math.max(1, ...days.map((day) => day.n));
  const letters = t("pulseDays").split(",");
  return (
    <a class="wb-sales" href={href}>
      <span class="wb-sales-now">{now}</span>
      {/* (the numbers beside it say it; the bars show its shape) */}
      <ol class="wb-bars" aria-hidden="true">
        {days.map((day, at) => (
          <li key={day.day} class={at === days.length - 1 ? "wb-bar wb-bar-today" : "wb-bar"} style={{ "--h": day.n / top }}>
            <span class="wb-bar-fill" />
            <span>{letters[new Date(`${day.day}T12:00:00Z`).getUTCDay()]}</span>
          </li>
        ))}
      </ol>
      <span class="wb-sales-week">
        <span>{week}</span>
        <IconNext size={16} />
      </span>
    </a>
  );
}

/** What came in today and in the last seven days. Nothing in the last 30: nothing to show. */
function Sales({ shop: { slug, pulse } }: { shop: MyShop }) {
  if (!pulse.days.some((day) => day.orders > 0) && !pulse.best.length) return null;
  const today = pulse.days[pulse.days.length - 1];
  return (
    <SoldCard
      href={`${BASE}/my/s/${slug}/report`}
      days={pulse.days.map((day) => ({ day: day.day, n: day.sales }))}
      now={
        <>
          <span>{t("wbSoldToday")}</span>
          <strong>{money(today.sales)}</strong>
          <span>{t("pulseOrders", { n: today.orders })}</span>
        </>
      }
      week={
        <>
          {t("pulseWeek")} <strong>{money(pulse.week.sales)}</strong> · {t("pulseOrders", { n: pulse.week.orders })}
          {pulse.week.orders > 0 && ` · ${t("pulseAvg", { m: money(Math.round(pulse.week.sales / pulse.week.orders)) })}`}
        </>
      }
    />
  );
}

/** 有人等到货 (T126): what's sold out that people asked to hear is back, a tap from putting more of it there. */
function Wanted({ shop, stock }: { shop: MyShop; stock: ReturnType<typeof useStock> }) {
  const wanted = shop.pulse.low.filter((good) => good.out && good.waiting > 0);
  if (!wanted.length) return null;
  return (
    <section class="wb-part" aria-labelledby="wb-wanted">
      <h2 class="wb-part-title" id="wb-wanted">
        {t("stockWanted")}
      </h2>
      <div class="wb-rows">
        <LowRows low={wanted} stock={stock} />
      </div>
    </section>
  );
}

/** Goods running low (库存, T126: a tap puts more of it there). What people wait for is higher up: Wanted. */
function Low({ shop, stock }: { shop: MyShop; stock: ReturnType<typeof useStock> }) {
  const low = shop.pulse.low.filter((good) => !good.out || !good.waiting);
  if (!low.length) return null;
  return (
    <section class="wb-part" aria-labelledby="wb-low">
      <h2 class="wb-part-title" id="wb-low">
        {t("pulseLow")}
      </h2>
      <div class="wb-rows">
        <LowRows low={low} stock={stock} />
      </div>
    </section>
  );
}

/** Another day than today, over its time: 明天, or its date. */
function nextDayWord(at: number, now: number): string {
  const { top, date } = slotDayWords(vancouverDay(at), vancouverDay(now));
  return top === t("slotTomorrow") ? top : date;
}

/** 预约和开台 (T80, T86): how a shop's tables stand this minute, what waits for its word, and who comes next, each a tap from the board. */
function Floor({ shop, now }: { shop: MyShop; now: number }) {
  const floor = shop.booking;
  if (!floor || !can(shop.rights, "handle")) return null;
  const board = `${BASE}/my/s/${shop.slug}/bookings`;
  if (!floor.on)
    return (
      <a class="book-door" href={board}>
        <span class="book-door-n" aria-hidden="true">
          {floor.today}
        </span>
        <span class="book-door-what">
          <strong>{t("doorTitle")}</strong>
          <span class="hint">{t("doorOff")}</span>
        </span>
        <IconNext size={18} />
      </a>
    );
  const asks = [floor.wants > 0 && t("doorWants", { n: floor.wants }), floor.fresh > 0 && t("doorFresh", { n: floor.fresh }), floor.waiting > 0 && t("doorWaiting", { n: floor.waiting })].filter((one): one is string => !!one);
  const more = floor.today - floor.coming.length;
  return (
    <section class="floor" aria-labelledby="floor-title">
      <a class="floor-now" href={board}>
        <span class="floor-head">
          <strong id="floor-title">{t("doorTitle")}</strong>
          <IconNext size={18} />
        </span>
        <span class="board-free" data-full={floor.open && floor.spare === 0 ? "" : undefined}>
          {floor.open ? (floor.spare > 0 ? t("bookFreeNow", { what: unitCount(floor.unit, floor.spare) }) : t("bookFullNow")) : floor.turns !== null ? <Phrases text={t("bdClosedTill", { when: whenIn(floor.turns, now) })} /> : t("bdClosed")}
        </span>
        {/* (shut, with a table still running: nobody closed it) */}
        {(floor.open || floor.now.busy > 0) && <FloorBar now={floor.now} />}
      </a>
      {asks.map((ask) => (
        <a key={ask} class="floor-ask" href={board}>
          <span>{ask}</span>
          <IconNext size={16} />
        </a>
      ))}
      {floor.coming.map((one) => (
        <a key={one.code} class="floor-one" href={`${board}?see=${one.code}`}>
          <strong>
            {vancouverDay(one.at) !== vancouverDay(now) && <small>{nextDayWord(one.at, now)}</small>}
            {clockText(one.at)}
          </strong>
          <span>
            {one.name || t("floorNext")}
            <Facts parts={[one.what, one.people > 1 && t("floorPeople", { n: one.people })]} />
          </span>
          <IconNext size={16} />
        </a>
      ))}
      {more > 0 && floor.coming.length > 0 && (
        <a class="floor-more" href={board}>
          <span>{t("floorMore", { n: more })}</span>
          <IconNext size={16} />
        </a>
      )}
    </section>
  );
}

/** What its tables came to today and over seven days, for a shop that lists no goods: as Sales is for one that does. (With no prices set: how many times one was opened.) */
function Tables({ shop: { slug, booking } }: { shop: MyShop }) {
  if (!booking?.days?.some((day) => day.n > 0)) return null;
  const { unit, days, priced } = booking;
  const today = days[days.length - 1];
  const [week, times] = [days.reduce((sum, day) => sum + day.amount, 0), days.reduce((sum, day) => sum + day.n, 0)];
  const said = (n: number, amount: number) => (priced ? [money(amount), timesText(unit, n)] : [timesText(unit, n), ""]);
  const [main, more] = said(today.n, today.amount);
  const [all, count] = said(times, week);
  return (
    <SoldCard
      href={`${BASE}/my/s/${slug}/report`}
      days={days.map((day) => ({ day: day.day, n: priced ? day.amount : day.n }))}
      now={
        <>
          <span>{t(priced ? "floorSold" : "floorUsed", { what: floorWord(unit) })}</span>
          <strong>{main}</strong>
          <span>{more}</span>
        </>
      }
      week={
        <>
          {t("pulseWeek")} <strong>{all}</strong>
          {count && ` · ${count}`}
        </>
      }
    />
  );
}

/** How far along: the steps done, as a bar in as many parts. */
function Progress({ steps, n }: { steps: readonly { key: Key }[]; n: number }) {
  return (
    <>
      <div class="setup-head">
        <h2 class="setup-title">{t("firstTitle")}</h2>
        <span class="setup-count">{t("firstCount", { n, of: steps.length })}</span>
      </div>
      <div class="progress-segs" role="progressbar" aria-label={t("firstTitle")} aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={n}>
        {steps.map((step, at) => (
          <span key={step.key} class="progress-seg" data-done={at < n ? "" : undefined} />
        ))}
      </div>
    </>
  );
}
const StepDone = ({ name, fresh = false }: { name: Key; fresh?: boolean }) => (
  <li class="setup-step" data-done="">
    <span class="setup-icon" data-new={fresh ? "" : undefined} aria-hidden="true">
      <IconCheck size={16} />
    </span>
    <span>
      {t(name)}
      <span class="first-said">{t("firstDone")}</span>
    </span>
  </li>
);

/** It says how it's paid and how it's reached. */
const tellsAll = ({ tells, role }: MyShop): boolean => !tells || role !== "full" || (tells.pay && tells.reach);
/** What each way to sell asks of a new shop: what it opened, and what comes of it. */
const FIRST = {
  goods: { open: "firstSell", came: "firstOrder" },
  custom: { open: "firstCustom", came: "firstAsked" },
  book: { open: "floorStepOpen", came: "floorStepFirst" },
} as const;

/**
 * 开张四步: what's left to do before people find a new shop, by the way it took to selling (T108): its goods, what it
 * makes to order, or bookings, each with the thing to send out or put up. None yet: every way there is, to start by
 * one. Before anything's sent out, how it's paid and reached (T109). Gone once it's all done.
 */
function FirstSteps({ shop, way, came, onPost, posting, onTell, telling }: { shop: MyShop; way: keyof typeof FIRST | null; /** somebody has ordered, asked or booked */ came: boolean; onPost: () => void; /** its sheet is on its way */ posting: boolean; onTell: () => void; telling: boolean }) {
  const told = tellsAll(shop);
  const steps: readonly { key: Key; done: boolean }[] = [
    { key: FIRST[way ?? "goods"].open, done: way !== null },
    { key: "firstTells", done: told },
    { key: FIRST[way ?? "goods"].came, done: came },
    { key: "firstDress", done: shop.dressed },
  ];
  const previous = useRef(steps);
  const before = previous.current;
  useEffect(() => {
    previous.current = steps;
  });
  const n = steps.filter((step) => step.done).length;
  if (n === steps.length) return null;
  const at = `${BASE}/my/s/${shop.slug}`;
  const send: Record<keyof typeof FIRST, NextStep> = {
    goods: { icon: <IconNine />, name: "firstPost", line: "firstPostLine", onClick: onPost, busy: posting },
    custom: { name: "shareCustom", line: "shareCustomLine", copy: `${location.origin}${BASE}/s/${shop.slug}/custom` },
    book: { icon: <IconCalendar />, name: "floorSign", line: "floorSignLine", href: `${at}/booking?sign=1` },
  };
  return (
    <section class="panel">
      <div class="setup">
        <Progress steps={steps} n={n} />
        {!way && (
          <>
            <p class="ways-title">{t("waysFirst")}</p>
            <SellWays shop={shop} first />
            <p class="hint">{t("firstFree")}</p>
          </>
        )}
        {n > 0 && (
          <ul class="setup-steps">
            {steps.map((step, at) => step.done && <StepDone key={step.key} name={step.key} fresh={!before[at].done} />)}
          </ul>
        )}
        {way && !told && <Step step={{ icon: <IconCoins />, name: "firstTells", line: booksFirst(shop.kind) ? "firstTellsPlace" : "firstTellsLine", onClick: onTell, busy: telling }} next />}
        {way && !came && <Step step={send[way]} next={told} />}
        {way && !shop.dressed && <Step step={{ icon: <IconPalette />, name: "shopEditTitle", line: "firstDressLine", href: at }} />}
      </div>
    </section>
  );
}

function Boost({ shop, now, onShare }: { shop: MyShop; now: number; onShare: () => void }) {
  const left = shop.since + NEW_SHOP_DAYS * DAY - now;
  if (left <= 0) return null;
  return (
    <div class="boost">
      <span class="boost-tag">{t("boostTag")}</span>
      <span class="boost-line">{shop.listed ? t("boostListed", { n: Math.ceil(left / DAY) }) : t("boostUnlisted")}</span>
      {shop.listed ? (
        <button type="button" class="btn btn-quiet btn-sm" onClick={onShare}>
          {t("boostShare")}
        </button>
      ) : (
        <a class="btn btn-quiet btn-sm" href={`${BASE}/my/s/${shop.slug}`}>
          {t("boostOpen")}
        </a>
      )}
    </div>
  );
}
