// 订单 (T81), of 商家后台's places (Desk.tsx): every group buy's orders of the last 30 days on one list,
// each a card with the one thing it needs next as its one button (src/engine/desk.ts). It opens on
// what's to be done, the most pressing first; a card done with ticks itself off and folds away, and a
// toast takes a payment or a hand-over back. Or: what waits to be confirmed, to be paid, to be handed
// over (by place and time), or all of them; or whatever is typed. A card opens its order (MyOffer.tsx,
// ?order=). In an example shop's back office it can all be tried: nothing of it is sent. What's asked for to order (定制)
// is the page's other list (T108), a tap at the top.
import { IconPresent } from "./Stamps";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { AmountChange, DeskPage, OrderMove } from "../../api";
import { BASE } from "../../base";
import { deskCounts, deskFinds, deskGroups, deskMoved, DESK_VIEWS, isView, partOf, saysPaid, stepOf, toRead, type DeskGroup, type DeskOrder, type DeskPart, type DeskView } from "../../engine/desk";
import { saidPaidIn } from "../../engine/talk";
import { plainDollars } from "../../engine/money";
import { waitingHere } from "../../engine/here";
import { ORDER_RE } from "../../engine/ids";
import { vancouverDay } from "../../engine/time";
import { weighed } from "../../engine/types";
import { fetched } from "../again";
import { plainOf, useAlike } from "../alike";
import { ApiFail, deskPath, getDesk, moveOrder, moveOrders } from "../api";
import { clockSpan, type Key, said, saidAt, slotDayWords, t } from "../i18n";
import { nowish } from "../now";
import { replaceAddress } from "../nav";
import { IconCheck, IconClock, IconClose, IconNext, IconPeople, IconPin, IconPlus, IconSearch, inkTo, money, qtyText, Skeleton } from "./common";
import { confetti } from "./confetti";
import { Desk, isTaking, makesNow, notNews, sellsGoods, type DeskAt } from "./Desk";
import { goodsSaid, offerState, TroublePanel, useMerchant } from "./My";
import { useShopTalk } from "./ShopTalk";
import { useSome } from "./some";
import { useWrite } from "./WriteDoor";
import { TalkStrip } from "./TalkStrip";
import { PrepRow } from "./PrepDoor";
import { ToBring } from "./ToBring";
import { useOwed } from "./OwedDoor";
import type { OwedList } from "./OwedSheet";

export function MyOrders() {
  return (
    <Desk at="orders" title="wbOrders">
      {(desk) => <OrdersAt key={desk.shop.slug} desk={desk} />}
    </Desk>
  );
}

const VIEW_WORDS: Record<DeskView, Key> = { do: "wbDo", confirm: "wbConfirm", pay: "wbPay", hand: "wbHand", all: "wbEvery" };
const PART_WORDS: Record<DeskPart, Key> = { here: "wbPartHere", said: "saidPart", issue: "issueChipOpen", owes: "wbPartOwes", claimed: "wbPartClaimed", confirm: "wbConfirm", weigh: "wbPartWeigh", today: "wbPartToday", paid: "wbPay", later: "wbPartLater" };
const NONE_WORDS: Record<Exclude<DeskView, "do">, Key> = { confirm: "wbNoneConfirm", pay: "wbNonePay", hand: "wbNoneHand", all: "wbNoneYet" };

/** What a card's one button does. `both`: paid and handed over at once, for someone paying as they pick up. */
type Act = "confirm" | "paid" | "hand" | "both";
/** …for an order in this view: at a pickup, handing over comes before anything else. null: nothing here (an open problem, a weight to enter, or money to give back, is done on its own page; a message is answered over the list). */
function actOf(order: DeskOrder, view: DeskView, part: DeskPart | null): Act | "weigh" | "issue" | "said" | "owes" | null {
  if (part === "said" || part === "owes") return part;
  if (part === "claimed") return "paid";
  if (order.status === "cancelled") return order.issue ? "issue" : null;
  const handing = order.pickedAt === null && (view === "hand" || part === "here" || part === "today");
  if (view === "do" && part === "issue") return "issue";
  if (order.weigh && (handing || (view === "pay" && order.paidAt === null))) return "weigh";
  if (handing) return order.paidAt === null ? "both" : "hand";
  if (view === "pay" && order.paidAt === null) return "paid";
  return stepOf(order);
}
/** The moves it takes: an order paid for or handed over is confirmed along the way. */
const movesOf = (order: DeskOrder, act: Act): ("confirm" | "paid" | "hand")[] => [...(order.status === "new" ? (["confirm"] as const) : []), ...(act === "paid" || act === "both" ? (["paid"] as const) : []), ...(act === "hand" || act === "both" ? (["hand"] as const) : [])];

function actWord(order: DeskOrder, act: Act | "weigh" | "issue" | "said" | "owes"): string {
  // (weighed again after it was paid for, T204: only the difference is still to come, or to go back)
  const [still, back] = [order.still ?? order.due, order.still !== undefined && order.still < 0];
  const amount = plainDollars(Math.abs(still) || order.due);
  if (act === "confirm") return t("confirm");
  if (act === "weigh") return t("wbWeigh");
  if (act === "issue") return t("wbAnswer");
  if (act === "said") return t("saidReply");
  if (act === "owes") return t("soGoGive");
  if (act === "paid") return back ? t("soGaveBack") : t("wbGot", { m: amount });
  if (act === "both") return t(order.how === "delivery" ? (back ? "wbBackSent" : "wbGotSent") : back ? "wbBackHanded" : "wbGotHanded", { m: amount });
  return t(order.post ? "wbPosted" : order.how === "delivery" ? "wbSent" : "wbHanded");
}
// (one written down at an example shop, only to try it, has no page: its list)
const orderHref = (order: DeskOrder): string => `${BASE}/my/t/${order.offerId}${ORDER_RE.test(order.code) ? `?${order.issue ? "issue" : "order"}=${order.code}` : ""}`;
const whoOf = (order: DeskOrder): string => order.name || (order.tail ? `···· ${order.tail}` : `#${order.seq}`);

/** How long a card done with stays, ticked, before it folds away (the fold itself ends it: this is for when no animation runs). */
const SETTLE_MS = 1100;

/** 订单 holds two lists (T108): its goods' orders, and what's been asked for to order, for a shop that makes things so; with only one of them, that one. */
type Of = "goods" | "made";
function OrdersAt({ desk }: { desk: DeskAt }) {
  const { shop } = desk;
  const [asked, setAsked] = useState<Of>(() => (new URLSearchParams(location.search).get("of") === "made" ? "made" : "goods"));
  const makes = makesNow(shop);
  const both = makes && sellsGoods(shop);
  const of: Of = both ? asked : makes ? "made" : "goods";
  const n: Record<Of, number> = { goods: shop.pulse.todo.confirm + (shop.talks ?? 0), made: shop.custom?.fresh ?? 0 };
  return (
    <>
      {both && (
        <div class="seg" role="group" aria-label={t("wbOrders")}>
          {(["goods", "made"] as const).map((one) => (
            <button
              type="button"
              key={one}
              class="seg-btn"
              aria-pressed={of === one}
              onClick={() => {
                setAsked(one);
                replaceAddress(`${BASE}/my/orders${one === "made" ? "?of=made" : ""}`);
              }}
            >
              {t(one === "made" ? "ordersMade" : "ordersGoods")}
              {n[one] > 0 && <span class="wb-view-n">{n[one]}</span>}
            </button>
          ))}
        </div>
      )}
      {of === "made" ? <Made slug={shop.slug} /> : <GoodsOrders desk={desk} />}
    </>
  );
}

/** 定制's list (CustomDesk.tsx): its script comes the first time it's wanted. */
let customs: typeof import("./CustomDesk") | undefined;
function Made({ slug }: { slug: string }) {
  const [part, setPart] = useState(customs);
  const [lost, setLost] = useState(false);
  const bring = () => {
    setLost(false);
    fetched(() => import("./CustomDesk")).then(
      (got) => setPart((customs = got)),
      () => setLost(true),
    );
  };
  useEffect(() => void (part || bring()), []);
  return lost ? <TroublePanel trouble="network" onRetry={bring} /> : part ? <part.CustomsIn slug={slug} /> : <Skeleton />;
}

function GoodsOrders({ desk }: { desk: DeskAt }) {
  const { shop, home, looking, came, say, load: readHome } = desk;
  const { page, setPage, trouble, load } = useMerchant<DeskPage>(deskPath(shop.slug), () => getDesk(shop.slug));
  const [view, setView] = useState<DeskView>(() => {
    const asked = new URLSearchParams(location.search).get("show");
    return isView(asked) ? asked : "do";
  });
  const [typed, setTyped] = useState("");
  const alike = useAlike(typed);
  const [busy, setBusy] = useState<string | null>(null);
  // cards done with, as they were: they keep their place, ticked, until they've folded away
  const [settling, setSettling] = useState<ReadonlyMap<string, DeskOrder>>(() => new Map());
  // …and the ones that came to a new place because of it
  const [arrived, setArrived] = useState<ReadonlySet<string>>(() => new Set());
  const [sure, setSure] = useState(false);
  const tick = useRef<HTMLSpanElement>(null);
  const cleared = useRef(false);

  // (read again whenever the home is: new orders come up here too)
  const seen = useRef(home.now);
  useEffect(() => {
    if (seen.current === home.now) return;
    seen.current = home.now;
    void load();
  }, [home.now]);
  const show = (to: DeskView) => {
    setView(to);
    setSure(false);
    setArrived(new Set());
    replaceAddress(`${BASE}/my/orders${to === "do" ? "" : `?show=${to}`}`);
  };
  useEffect(() => {
    if (!sure) return;
    const timer = setTimeout(() => setSure(false), 4000);
    return () => clearTimeout(timer);
  }, [sure]);

  const now = page?.now ?? home.now;
  /** There's something to order: a list that's up, or things made to order. */
  const selling = isTaking(shop, now) || shop.offers.some((offer) => offerState(offer, now) === "soon") || !!shop.custom?.on;
  const orders = page?.orders ?? [];
  // (a card settling stands where it was)
  const standing = useMemo(() => orders.map((order) => settling.get(order.code) ?? order), [orders, settling]);
  const looked = typed.trim() ? "all" : view;
  const groups = useMemo(() => deskGroups(typed.trim() ? standing.filter((order) => deskFinds(order, typed, plainOf)) : standing, looked, now), [standing, looked, typed, now, alike]);
  const counts = deskCounts(orders, now);
  // (a long list is drawn a part at a time)
  const long = groups.flatMap((group) => group.orders.map((order) => order.code));
  const { some, end, need } = useSome<HTMLSpanElement>(typed.trim() ? "" : `${shop.slug} ${view}`, long.length);
  const whole = useRef(long);
  whole.current = long;
  let room = some;
  const drawn = groups.flatMap((group) => {
    const part = group.orders.slice(0, room);
    room -= part.length;
    return part.length ? [{ group, part }] : [];
  });

  // the last of the list done with, by hand: a little paper for it
  useEffect(() => {
    if (!cleared.current || !page || groups.length || view !== "do") return;
    cleared.current = false;
    confetti(tick.current);
  }, [groups.length, view]);

  /** The home's own counts (今天's tiles, the bar's badge) follow, once the cards have settled. */
  const soon = useRef<ReturnType<typeof setTimeout>>();
  const follow = () => {
    clearTimeout(soon.current);
    if (!looking) soon.current = setTimeout(() => void readHome(), SETTLE_MS + 200);
  };

  // 订单留言 (T144): answered over the list. Read, it goes to whatever its order needs next, once the sheet's closed
  const talk = useShopTalk({
    likely: orders.some((order) => order.said),
    say,
    onRead: (code, { notes }) => {
      const claimed = saidPaidIn(notes);
      setPage((was) => was && { ...was, orders: was.orders.map((order) => (order.code === code && (order.said || order.claimed !== claimed) ? { ...order, said: undefined, claimed } : order)) });
      follow();
    },
  });

  // 记一单 (T146): at the top of the list as it's put in, in whichever view it belongs to
  const write = useWrite({
    shop,
    say,
    onWrote: (orders, shown) => {
      if (!looking) notNews(orders);
      setPage((was) => was && orders.reduce((page, order) => {
        // (tried at an example shop, it's the next one of its list on this phone)
        const seq = order.seq || 1 + Math.max(0, ...page.orders.map((one) => (one.offerId === order.offerId ? one.seq : 0)));
        return { ...page, orders: [{ ...order, seq }, ...page.orders.filter((one) => one.code !== order.code)] };
      }, was));
      setArrived((had) => new Set([...had, ...orders.map((order) => order.code)]));
      follow();
      // (brought in sight, where this view has it: among many it would seem to have gone nowhere)
      const see = () => document.getElementById(`desk-${orders[0].code}`)?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      if (shown) setTimeout(() => (need(whole.current.indexOf(orders[0].code) + 1), setTimeout(see, 60)), 60);
    },
  });

  // 催付款 (T148): the ones still to pay, a list at a time
  const owing = orders.filter((order) => order.status !== "cancelled" && order.paidAt === null && order.due > 0);
  const toAsk = owing.filter((order) => !saysPaid(order)).length;
  const owed = useOwed({ likely: view === "pay" && toAsk > 1, say });
  const listsOf = (page: DeskPage): OwedList[] =>
    [...new Set(owing.map((order) => order.offerId))].map((id) => ({
      id, title: page.offers[id] ?? "", quiet: page.quiet.includes(id), whole: false,
      orders: owing.filter((order) => order.offerId === id).sort((a, b) => a.seq - b.seq).map((order) => ({ n: order.seq, name: order.name, tail: order.tail, due: order.due, weigh: order.weigh, paid: false, claimed: saysPaid(order), lines: order.lines })),
    }));

  if (trouble) return <TroublePanel trouble={trouble} onRetry={() => void load()} />;
  if (!page) return <Skeleton />;

  const put = (code: string, change: Partial<DeskOrder>) => setPage((was) => was && { ...was, orders: was.orders.map((order) => (order.code === code ? { ...order, ...change } : order)) });
  const settled = (code: string) => {
    setSettling((had) => {
      if (!had.has(code)) return had;
      const next = new Map(had);
      next.delete(code);
      return next;
    });
  };
  /** Kept where it was, ticked, then folded away. */
  function settle(done: readonly DeskOrder[]) {
    setSettling((had) => new Map([...had, ...done.map((order) => [order.code, order] as const)]));
    setArrived((had) => new Set([...had, ...done.map((order) => order.code)]));
    for (const order of done) setTimeout(() => settled(order.code), SETTLE_MS);
  }

  /** One move, sent (or, at an example shop, only shown): what it changed, or why not. */
  async function send(order: DeskOrder, move: "confirm" | "paid" | "hand", on = true): Promise<{ order: DeskOrder; changed?: AmountChange }> {
    if (looking) {
      const at = on ? nowish() : null;
      return { order: { ...order, rev: order.rev + 1, ...(move === "confirm" ? { status: "confirmed" as const } : move === "paid" ? { paidAt: at } : { pickedAt: at }) } };
    }
    const body: OrderMove = move === "confirm" ? { do: "confirm" } : move === "paid" ? { do: "paid", on, expectedRev: order.rev, expectedDue: order.due } : { do: "picked", on };
    const got = await moveOrder(order.code, body);
    return { order: { ...order, ...deskMoved(got.order as Parameters<typeof deskMoved>[0]) }, changed: got.changed };
  }
  const failed = (e: unknown) => {
    const code = e instanceof ApiFail ? e.code : "failed";
    say(t(code === "busy" ? "errMoveBusy" : code === "cancelled" ? "errCancelled" : code === "network" ? "netDown" : "failed"));
    if (code !== "network") void load();
  };

  async function move(order: DeskOrder, act: Act) {
    setBusy(order.code);
    let at = order;
    try {
      for (const one of movesOf(order, act)) {
        const got = await send(at, one);
        at = got.order;
        if (got.changed) {
          // (weighed or refunded since: the amount is looked at before it's marked)
          put(order.code, at);
          say(t("wbChanged", { was: money(got.changed.expectedDue), now: money(got.changed.due) }));
          return;
        }
      }
    } catch (e) {
      failed(e);
      return;
    } finally {
      setBusy(null);
    }
    const left = orders.filter((one) => one.code !== order.code && partOf(one, now) !== null).length;
    cleared.current = view === "do" && !left && partOf(at, now) === null;
    settle([order]);
    put(order.code, at);
    follow();
    const name = whoOf(order);
    const word = act === "confirm" ? t("wbSaidConfirm", { name }) : act === "paid" ? t("wbSaidPaid", { name, m: money(order.due) }) : t(order.post ? "wbSaidPosted" : order.how === "delivery" ? "wbSaidSent" : "wbSaidHanded", { name });
    // (whoever ordered was told it's confirmed: that isn't taken back. The rest was only written down.)
    say(word, act === "confirm" ? undefined : { word: t("undoButton"), go: () => void back(at, act) });
  }
  async function back(order: DeskOrder, act: Act) {
    say(null);
    setBusy(order.code);
    try {
      let at = order;
      for (const one of movesOf(order, act).filter((each) => each !== "confirm").reverse()) at = (await send(at, one, false)).order;
      settled(order.code);
      put(order.code, at);
      follow();
    } catch (e) {
      failed(e);
    } finally {
      setBusy(null);
    }
  }
  /** Every order that waits to be confirmed, a group buy at a time. */
  async function confirmAll(its: readonly DeskOrder[]) {
    setSure(false);
    setBusy("all");
    try {
      const done: DeskOrder[] = [];
      for (const offerId of new Set(its.map((order) => order.offerId))) {
        const theirs = its.filter((order) => order.offerId === offerId);
        if (!looking) await moveOrders(offerId, "confirm", theirs.map((order) => order.code));
        done.push(...theirs);
      }
      settle(done);
      for (const order of done) put(order.code, { status: "confirmed", ...(looking ? {} : { rev: order.rev + 1 }) });
      say(t("bulkDoneConfirm", { n: done.length }));
      if (!looking) void load();
    } catch (e) {
      failed(e);
    } finally {
      setBusy(null);
    }
  }

  const waiting = groups.find((group) => group.part === "confirm" || looked === "confirm")?.orders.filter((order) => !settling.has(order.code)) ?? [];
  return (
    <>
      <div class="wb-find-row">
        <label class="search wb-find">
          <IconSearch />
          <span class="hidden-words">{t("wbFind")}</span>
          <input type="search" value={typed} placeholder={t("wbFind")} autocomplete="off" enterkeyhint="search" onInput={(event) => setTyped(event.currentTarget.value)} />
          {typed && (
            <button type="button" class="wb-find-clear" aria-label={t("wbFindClear")} onClick={() => setTyped("")}>
              <IconClose size={18} />
            </button>
          )}
        </label>
        <button type="button" class="btn btn-quiet write-go" aria-busy={write.coming ? "true" : undefined} onClick={write.open}>
          <IconPlus size={18} />
          {t("writeGo")}
        </button>
      </div>
      {!typed.trim() && <Views view={view} counts={counts} onPick={show} />}

      {!typed.trim() && (view === "do" || view === "hand") && <ToBring slug={shop.slug} n={page.orders.filter((order) => order.status === "confirmed" && order.how === "delivery" && !order.post && order.pickedAt === null).length + (page.made ?? 0)} runs={page.runs} looking={looking && sellsGoods(shop)} />}
      {/* 要备的货 (T152): how much of each thing, a day at a time */}
      {looked === "hand" && <PrepRow shop={shop} orders={orders} lists={page.offers} most={page.more} now={now} say={say} />}
      {looked === "pay" && counts.pay > 0 && (
        <a class="wb-owed" href={`${BASE}/my/s/${shop.slug}/pay`}>
          <span>
            <strong>{t("wbOwed", { m: money(orders.reduce((sum, order) => sum + (order.status !== "cancelled" && order.paidAt === null ? order.due : 0), 0)) })}</strong>
            <span class="hint">{t("wbOwedLine")}</span>
          </span>
          <IconNext />
        </a>
      )}
      {looked === "pay" && toAsk > 1 && (
        <button type="button" class="wb-owed wb-ask" aria-busy={owed.coming ? "true" : undefined} onClick={() => owed.open({ slug: shop.slug, name: shop.name, ...page.paid }, listsOf(page))}>
          <span>
            <strong>{t("wbAsk", { n: toAsk })}</strong>
            <span class="hint">{t("wbAskLine")}</span>
          </span>
          <IconNext />
        </button>
      )}

      {drawn.map(({ group, part }) => (
        <section key={group.key} class="wb-group" data-part={group.part} data-done={group.orders.every((order) => settling.has(order.code)) ? "" : undefined}>
          <div class="wb-group-head">
            <h2 class="wb-part-title">
              {headOf(group, looked, now)} <span class="wb-part-n">{group.orders.length}</span>
            </h2>
            {(group.part === "confirm" || looked === "confirm") && waiting.length > 1 && (
              <button type="button" class="btn btn-quiet btn-sm" disabled={busy !== null} data-sure={sure ? "" : undefined} onClick={() => (sure ? void confirmAll(waiting) : setSure(true))}>
                {t(sure ? "wbAllSure" : "wbAllConfirm", { n: waiting.length })}
              </button>
            )}
          </div>
          <ul>
            {part.map((order) => (
              <Card
                key={order.code}
                order={order}
                list={page.offers[order.offerId] ?? ""}
                several={Object.keys(page.offers).length > 1}
                act={actOf(order, looked, group.part ?? (looked === "all" ? partOf(order, now) : null))}
                view={looked}
                now={now}
                busy={busy !== null}
                done={settling.has(order.code)}
                fresh={arrived.has(order.code)}
                came={came.has(order.offerId) && order.status === "new"}
                onAct={(act) => void move(order, act)}
                answering={talk.coming}
                onSaid={() => talk.open({ code: order.code, status: order.status, how: order.how, pickedAt: order.pickedAt, paidAt: order.paidAt, name: whoOf(order), last: order.said ?? null })}
                onGone={() => settled(order.code)}
              />
            ))}
          </ul>
        </section>
      ))}
      {some < long.length && <span ref={end} aria-hidden="true" />}

      {!groups.length &&
        (typed.trim() ? (
          <p class="hint center">{t("wbFindNone")}</p>
        ) : view === "do" && counts.all > 0 ? (
          <div class="wb-done">
            <span class="wb-done-tick" ref={tick} aria-hidden="true">
              <IconCheck size={40} />
            </span>
            <h2>{t("wbClear")}</h2>
            <p class="hint">{t("wbClearLine")}</p>
          </div>
        ) : !counts.all ? (
          <div class="wb-done">
            <h2>{t("wbNoneYet")}</h2>
            {/* (nothing to order yet: that comes first) */}
            <p class="hint">{t(selling ? "wbNoneYetLine" : "wbNoneSell")}</p>
            <a class="btn btn-primary" href={selling ? `${BASE}/my/shop?open=poster` : `${BASE}/my/goods`}>
              {t(selling ? "shopPoster" : "firstSell")}
            </a>
          </div>
        ) : (
          <p class="hint center">{t(NONE_WORDS[view as Exclude<DeskView, "do">])}</p>
        ))}
      {!typed.trim() && view === "all" && groups.length > 0 && <p class="hint center">{t(page.more ? "wbMostRecent" : "wbSince", { n: orders.length })}</p>}
      {talk.sheet}
      {write.sheet}
      {owed.sheet}
    </>
  );
}

function headOf(group: DeskGroup, view: DeskView, now: number): string {
  const today = vancouverDay(now);
  if (group.part) return t(PART_WORDS[group.part]);
  if (group.day) {
    const { top, date } = slotDayWords(group.day, today);
    return group.day === today ? `${top} · ${date}` : `${date} ${top}`;
  }
  if (group.place) {
    const { slot, name, hours, how, post } = group.place;
    const where = post ? t("post") : how === "delivery" ? `${t("delivery")} · ${said(name)}` : said(name);
    if (!slot) return [where, said(hours)].filter(Boolean).join(" · ");
    const { top, date } = slotDayWords(vancouverDay(slot.at), today);
    return `${vancouverDay(slot.at) === today ? top : `${date} ${top}`} ${clockSpan(slot.at, slot.end)} · ${where}`;
  }
  return t(VIEW_WORDS[view]);
}

/** The views along the top, how many orders each holds; the ink slides to the one shown. */
function Views({ view, counts, onPick }: { view: DeskView; counts: Record<DeskView, number>; onPick: (view: DeskView) => void }) {
  const row = useRef<HTMLDivElement>(null);
  const ink = useRef<HTMLSpanElement>(null);
  const numbers = DESK_VIEWS.map((one) => counts[one]).join();
  useLayoutEffect(() => {
    const on = row.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!row.current || !on) return;
    inkTo(ink.current, on);
    const { scrollLeft, clientWidth } = row.current;
    if (on.offsetLeft < scrollLeft || on.offsetLeft + on.offsetWidth > scrollLeft + clientWidth) row.current.scrollLeft = on.offsetLeft - (clientWidth - on.offsetWidth) / 2;
  }, [view, numbers]);
  return (
    <div class="wb-views" role="group" aria-label={t("wbViews")} data-scroll-row="desk-views" ref={row}>
      <span class="wb-views-ink" ref={ink} aria-hidden="true" />
      {DESK_VIEWS.map((one) => (
        <button type="button" key={one} class="wb-view" aria-pressed={one === view} onClick={() => onPick(one)}>
          {t(VIEW_WORDS[one])}
          {one !== "all" && counts[one] > 0 && <span class="wb-view-n">{counts[one]}</span>}
        </button>
      ))}
    </div>
  );
}

/** An order in the list: whose it is, what's in it, where and when it goes, what it comes to; and its one button. */
function Card({ order, list, several, act, view, now, busy, done, fresh, came, answering, onAct, onSaid, onGone }: { order: DeskOrder; list: string; several: boolean; act: ReturnType<typeof actOf>; view: DeskView; now: number; busy: boolean; done: boolean; fresh: boolean; came: boolean; answering: boolean; onAct: (act: Act) => void; /** 订单留言: read what they wrote, and answer it */ onSaid: () => void; onGone: () => void }) {
  const here = waitingHere(order, now);
  // (to hand over: the heading says when; to be paid: every one of them isn't)
  const timed = view !== "hand";
  const gone = order.status === "cancelled";
  const slot = order.slotAt !== null && order.slotEnd !== null ? { at: order.slotAt, end: order.slotEnd } : null;
  const day = slot && slotDayWords(vancouverDay(slot.at), vancouverDay(now));
  const word = act && actWord(order, act);
  const claims = saysPaid(order);
  const read = toRead(order);
  return (
    <li class="wb-order" id={`desk-${order.code}`} data-done={done ? "" : undefined} data-in={fresh && !done ? "" : undefined} data-came={came && !done ? "" : undefined} onAnimationEnd={(event) => done && event.target === event.currentTarget && onGone()}>
      <div class="wb-order-in">
        <div class="wb-order-card" data-gone={gone ? "" : undefined}>
          <a class="wb-order-main" href={orderHref(order)}>
            <span class="wb-order-top">
              <strong class="wb-order-who">{whoOf(order)}</strong>
              <span class="wb-order-seq">#{order.seq}</span>
              <span class="wb-order-due">
                {order.weigh && "≈ "}
                {money(order.due)}
              </span>
            </span>
            <span class="wb-order-goods">{goodsSaid(order.lines)}</span>
            {order.note && <span class="wb-order-note">{t("orderNote", { note: order.note })}</span>}
            {/* 送礼物 (T158) */}
            {order.to && (
              <span class="wb-order-note wb-order-gift">
                <IconPresent size={16} />
                {[order.to.name ? t("giftFor", { name: order.to.name }) : t("giftHid"), order.to.words && t("giftCard", { words: order.to.words })].filter(Boolean).join(" · ")}
              </span>
            )}
            {/* 一起点 (T169) */}
            {order.party && order.party.length > 1 && (
              <span class="wb-order-note wb-order-gift">
                <IconPeople size={16} />
                {order.party.some(Boolean) ? t("pyDesk", { n: order.party.length, names: order.party.join(t("homeAnd")) }) : t("pyOrder", { n: order.party.length })}
              </span>
            )}
            <span class="wb-order-where">
              {here ? (
                <span class="wb-order-here">
                  <span class="here-dot" aria-hidden="true" />
                  {now - order.hereAt! < 60_000 ? t("hereBadgeJust") : t("hereBadge", { n: Math.floor((now - order.hereAt!) / 60_000) })}
                </span>
              ) : (
                <>
                  {slot && timed ? <IconClock size={14} /> : <IconPin size={14} />}
                  <span>
                    {slot && day && timed && `${day.top} ${clockSpan(slot.at, slot.end)} · `}
                    {order.post ? t("post") : order.how === "delivery" ? `${t("delivery")}${order.place ? ` ${said(order.place)}` : ""}` : order.place}
                    {several && list && ` · ${said(list)}`}
                  </span>
                </>
              )}
            </span>
          </a>
          {/* (我付好了, T150: that's looked for in the bank, and the button says it's in) */}
          {claims && (
            <p class="wb-claimed">
              <span>{t("wbClaimed", { when: saidAt(order.claimed!) })}</span>
              {!done && (
                <button type="button" class="link-btn" aria-busy={answering ? "true" : undefined} onClick={onSaid}>
                  {t("wbNotSeen")}
                </button>
              )}
            </p>
          )}
          {read && <TalkStrip who={whoOf(order)} last={read} fresh none={t("saidHid")} onOpen={onSaid} />}
          <div class="wb-order-foot">
            <span class="wb-order-states">
              {order.issue && <span class="chip chip-bad">{t("issueChipOpen")}</span>}
              {!!order.owes && <span class="chip chip-bad">{t("soOwesChip", { m: money(order.owes) })}</span>}
              {gone ? (
                <span class="chip chip-bad">{t("statusCancelled")}</span>
              ) : (
                <>
                  {order.status === "new" && act !== "confirm" && <span class="chip chip-new">{t("statFresh")}</span>}
                  {order.recheck && <span class="chip chip-bad">{order.still ? t(order.still < 0 ? "soOwesChip" : "wbStill", { m: money(Math.abs(order.still)) }) : t("wbRecheck")}</span>}
                  {(order.paidAt !== null || (view !== "pay" && order.still === undefined)) && <span class={order.paidAt !== null ? "chip chip-good" : "chip"}>{t(order.paidAt !== null ? "statPaid" : "wbUnpaid")}</span>}
                  {order.pickedAt !== null && <span class="chip chip-good">{t(order.post ? "wbWasPosted" : order.how === "delivery" ? "wbWasSent" : "wbWasHanded")}</span>}
                </>
              )}
            </span>
            {word &&
              (act === "said" ? (
                <button type="button" class="btn btn-primary btn-sm wb-order-act" aria-busy={answering ? "true" : undefined} aria-label={t("wbActOf", { act: word, name: whoOf(order) })} onClick={onSaid}>
                  {word}
                </button>
              ) : act === "weigh" || act === "issue" || act === "owes" ? (
                <a class="btn btn-quiet btn-sm wb-order-act" href={orderHref(order)}>
                  {word}
                  <IconNext size={16} />
                </a>
              ) : (
                <button type="button" class="btn btn-primary btn-sm wb-order-act" disabled={busy || done} aria-label={t("wbActOf", { act: word, name: whoOf(order) })} onClick={() => onAct(act as Act)}>
                  {done ? <IconCheck size={20} /> : word}
                </button>
              ))}
          </div>
        </div>
      </div>
    </li>
  );
}
