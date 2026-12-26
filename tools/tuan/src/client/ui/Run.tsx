// 送货 (送货路线, T115; /tuan/my/s/<shop>/run): a round of deliveries, on the phone of whoever drives it. First which doors, each
// ticked with its number as pictures are picked in a phone's album, in an order worked out from their addresses
// (src/engine/route.ts) and put right by hand where the merchant knows better. Then a door at a time: who, where, what's to be
// handed over and what's to be paid, the way there on the phone's map, and one button; whoever waits sees how many doors are
// before theirs (Ticket.tsx Road). What's done where there's no signal is kept on the phone and sent once there is. At an
// example shop all of it is played on the phone: made-up deliveries to public places, and nobody's told.
import "../i18n-run";
import type { ComponentChildren } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { RunOrder, RunPage } from "../../api";
import { BASE } from "../../base";
import { refCustom } from "../../engine/custom";
import { phoneDigits, tailOf } from "../../engine/phone";
import { wayUrl } from "../../engine/place";
import { placeOf, routeOf, sketchOf, type Place, type Spot } from "../../engine/route";
import { moveRun, RUN_MAX, runOver, sampleDrops, startRun, toGo, type Run as Round, type RunMove, type Stop } from "../../engine/run";
import { clockOf } from "../../engine/slots";
import { vancouverDay } from "../../engine/time";
import { ApiFail } from "../api";
import { getRun, keepWaiting, moveOn, runPath, setOff, waitingOf, type Waiting } from "../api-run";
import { said, slotDayWords, t } from "../i18n";
import { lookingAt } from "../look";
import { useArrange } from "./arrange";
import { useAwake } from "./awake";
import { CopyButton, IconCheck, IconDown, IconNext, Lines, money, qtyText, Sheet, Skeleton, svg, Toast, useLang, useTitle } from "./common";
import { confetti } from "./confetti";
import { tick } from "./haptic";
import { IconChat, IconPhone } from "./icons-my";
import { BackLink, goodsSaid, onReturn, TroublePanel, useMerchant } from "./My";

/** Said at the foot of the page, and the way back from it. */
interface Say {
  words: string;
  undo?: () => void;
}
const SAY_MS = 4_500;
/** Where there was no signal, how often it's tried again. */
const AGAIN_MS = 10_000;
/** Something else than no signal: tried so many times, then left. */
const TRIES = 4;

const IconGrip = () => svg(20, <path d="M5 9h14M5 15h14" />, 2.4);
const IconWay = () => svg(20, <path d="M20.500 3.500L3.500 10.500l7.500 2.500 2.500 7.500z" />, 2.2);

const whoOf = (order: RunOrder): string => order.name || (order.phone ? `···· ${tailOf(order.phone)}` : `#${order.seq}`);
// (送礼物, T158: a gift is paid for by whoever gives it, never at the door)
const owes = (order: RunOrder): boolean => !order.gift && order.paidAt === null && !order.weigh && order.due > 0;
/** The day it's wanted: its time's, or the one something made to order was promised for (T118); "" for no day in particular. */
const dayOf = (order: RunOrder): string => order.made?.day ?? (order.slotAt === null ? "" : vancouverDay(order.slotAt));
const span = (order: RunOrder): string => (order.slotAt === null ? "" : `${clockOf(order.slotAt)}–${clockOf(order.slotEnd ?? order.slotAt)}`);

/** A postal code stays in one piece where its line turns. */
const whole = (address: string): string => address.replace(/\b([A-Z]\d[A-Z]) (\d[A-Z]\d)\b/gi, "$1\u00a0$2");
const inLine = (address: string): string => address.replace(/\s*\n\s*/g, ", ");

/** 示例店: the page with made-up deliveries on it, in the words of whoever looks. */
const played = (page: RunPage): RunPage => ({
  ...page,
  others: [],
  fresh: 0,
  orders: sampleDrops(page.goods ?? [], [{ name: t("rnWho1"), note: t("rnNote1") }, { name: t("rnWho2") }, { name: t("rnWho3"), note: t("rnNote3") }, { name: t("rnWho4") }, { name: t("rnWho5") }, { name: t("rnWho6") }], page.now, page.kinds),
});

export function Run({ slug }: { slug: string }) {
  const lang = useLang();
  useTitle(t("rnTitle"));
  const play = !!lookingAt();
  const { page: got, setPage, trouble, load } = useMerchant<RunPage>(runPath(slug), () => getRun(slug));
  // (played here: the round there is only on this phone)
  const [game, setGame] = useState<Round | null>(null);
  const page = useMemo(() => got && (play ? { ...played(got), run: game } : got), [got, game, lang]);
  // this phone's own round, done with: what it came to stays till it's put away
  const [over, setOver] = useState<RunPage | null>(null);
  const [toast, setToast] = useState<Say | null>(null);
  useEffect(() => onReturn(load), [load]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), SAY_MS);
    return () => clearTimeout(timer);
  }, [toast]);
  const take = (next: RunPage) => {
    if (play) setGame(next.run);
    else setPage(next);
    setOver(next.run && runOver(next.run, Date.now()) ? next : null);
  };
  const again = () => {
    setGame(null);
    setOver(null);
    if (!play) void load();
  };
  const shown = over ?? page;
  const say = (words: string, undo?: () => void) => setToast(words ? { words, undo } : null);
  return (
    <div class="page page-grouped page-with-dock">
      <header class="bar">
        <BackLink or={`${BASE}/my/orders`} />
      </header>
      {trouble ? (
        <TroublePanel trouble={trouble} onRetry={() => void load()} />
      ) : !shown ? (
        <>
          <Hero />
          <Skeleton />
        </>
      ) : shown.run ? (
        <Drive key={shown.run.id} slug={slug} page={shown} run={shown.run} play={play} onPage={take} onSay={say} onAgain={again} reload={load} />
      ) : (
        <Plan slug={slug} page={shown} play={play} onPage={take} onSay={say} reload={load} />
      )}
      <Toast
        text={toast?.words ?? null}
        action={toast?.undo && t("undoButton")}
        onAction={
          toast?.undo &&
          (() => {
            toast.undo!();
            setToast(null);
          })
        }
      />
    </div>
  );
}

const Hero = () => (
  <section class="hero">
    <h1>{t("rnTitle")}</h1>
    <p>{t("rnLead")}</p>
  </section>
);

// ---------- which, and in what order ----------

/** Where a round starts from: the shop's own places, the one last taken here. */
function useStart(slug: string, places: RunPage["from"]) {
  const key = `tuan.start.${slug}`;
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  });
  const pick = (to: string) => {
    setName(to);
    try {
      localStorage.setItem(key, to);
    } catch {
      // (it's asked again next time)
    }
  };
  return [places.find((one) => one.name === name) ?? places[0] ?? null, pick] as const;
}

function Plan({ slug, page, play, onPage, onSay, reload }: { slug: string; page: RunPage; play: boolean; onPage: (page: RunPage) => void; onSay: (words: string) => void; reload: () => unknown }) {
  const today = vancouverDay(page.now);
  const elsewhere = new Map(page.others.flatMap((run) => run.codes.map((code): [string, string] => [code, run.who])));
  const all = page.orders.filter((order) => !order.gone && order.pickedAt === null);
  const free = all.filter((order) => !elsewhere.has(order.code));
  // what goes by itself: its goods are in, and it's for today (or for no day in particular)
  const ready = new Set(
    free
      .filter((order) => order.here && dayOf(order) <= today)
      .slice(0, RUN_MAX)
      .map((order) => order.code),
  );
  const [ticked, setTicked] = useState<ReadonlyMap<string, boolean>>(() => new Map());
  const [hand, setHand] = useState<readonly string[] | null>(null);
  const [start, setStart] = useStart(slug, page.from);
  const [busy, setBusy] = useState(false);
  const goes = (order: RunOrder): boolean => ticked.get(order.code) ?? ready.has(order.code);
  const picked = free.filter(goes);
  const route = useMemo(() => routeOf(picked, start), [picked.map((order) => `${order.code} ${order.address}`).join("\n"), start?.name]);
  // (put in order by hand: one ticked since comes after them)
  const stops = hand ? [...hand.flatMap((code) => picked.find((order) => order.code === code) ?? []), ...route.stops.filter((order) => !hand.includes(order.code))] : route.stops;
  const lost = new Set(route.lost.map((order) => order.code));
  const rest = [...free.filter((order) => !goes(order)), ...all.filter((order) => elsewhere.has(order.code))];
  const { root, grip } = useArrange([...stops, ...rest].map((order) => order.code), setHand);
  const owed = stops.reduce((sum, order) => sum + (owes(order) ? order.due : 0), 0);

  const toggle = (order: RunOrder) => {
    const on = goes(order);
    if (!on && stops.length >= RUN_MAX) return onSay(t("rnMost", { n: RUN_MAX }));
    tick();
    setTicked((was) => new Map(was).set(order.code, !on));
  };
  async function go() {
    const codes = stops.map((order) => order.code);
    if (!codes.length || busy) return;
    tick();
    if (play) return onPage({ ...page, run: startRun("play", "", codes, Date.now()) });
    setBusy(true);
    try {
      onPage(await setOff(slug, codes));
      scrollTo({ top: 0, behavior: "instant" });
    } catch (e) {
      const code = e instanceof ApiFail ? e.code : "failed";
      onSay(t(code === "busy" ? "rnTaken" : code === "network" ? "netDown" : "failed"));
      if (code === "busy") void reload();
      setBusy(false);
    }
  }
  const more = (order: RunOrder): string => {
    const day = dayOf(order);
    return [
      elsewhere.has(order.code) ? t("rnWith", { who: elsewhere.get(order.code)! }) : order.here ? "" : t(order.made ? "rnNotMade" : "rnNotIn"),
      day && day !== today ? slotDayWords(day, today).date : "",
      span(order),
      order.made ? t("rnMade") : "",
      goodsSaid(order.lines),
    ].filter(Boolean).join(" · ");
  };

  return (
    <>
      <Hero />
      {play && <p class="demo-note">{t("rnSample")}</p>}
      {page.fresh > 0 && (
        <a class="wb-owed run-fresh" href={`${BASE}/my/orders`}>
          <span>
            <strong>{t("rnFresh", { n: page.fresh })}</strong>
            <span class="hint">{t("rnFreshLine")}</span>
          </span>
          <IconNext />
        </a>
      )}
      {!all.length ? (
        <div class="wb-done">
          <h2>{t("rnNone")}</h2>
          <p class="hint">{t("rnNoneLine")}</p>
        </div>
      ) : (
        <div class="run-plan" ref={root}>
          <section class="run-list" aria-labelledby="run-these">
            <div class="run-head">
              <h2 class="wb-part-title" id="run-these">
                {t("rnThese", { n: stops.length })}
              </h2>
              {owed > 0 && <span class="run-owed">{t("rnCollect", { m: money(owed) })}</span>}
            </div>
            <Sketch stops={stops} start={start} />
            <div class="run-how">
              {page.from.length > 1 ? (
                <label class="run-from">
                  <span>{t("rnFromWhere")}</span>
                  <select value={start?.name} onChange={(event) => setStart(event.currentTarget.value)}>
                    {page.from.map((one) => (
                      <option key={one.name} value={one.name}>
                        {said(one.name)}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                start && <p class="hint">{t("rnFrom", { place: start.name })}</p>
              )}
              {hand && (
                <button type="button" class="btn btn-quiet btn-sm" onClick={() => setHand(null)}>
                  {t("rnSort")}
                </button>
              )}
            </div>
            <ol class="run-rows">
              {stops.map((order, n) => (
                <Row key={order.code} order={order} n={n + 1} more={more(order)} lost={lost.has(order.code)} onTick={() => toggle(order)} grip={stops.length > 1 ? grip : undefined} />
              ))}
            </ol>
          </section>
          {rest.length > 0 && (
            <section class="run-list" aria-labelledby="run-not">
              <h2 class="wb-part-title" id="run-not">
                {t("rnNot")} <span class="wb-part-n">{rest.length}</span>
              </h2>
              <ul class="run-rows">
                {rest.map((order) => (
                  <Row key={order.code} order={order} n={null} more={more(order)} taken={elsewhere.has(order.code)} onTick={() => toggle(order)} />
                ))}
              </ul>
            </section>
          )}
          <div class="run-credit">
            <p class="hint">{t("rnGoHint")}</p>
            <p class="hint">{t("rnCredit")}</p>
          </div>
        </div>
      )}
      {all.length > 0 && (
        <div class="dock">
          <button type="button" class="btn btn-primary btn-block" disabled={!stops.length || busy} onClick={() => void go()}>
            {t(stops.length ? "rnGo" : "rnPickSome", { n: stops.length })}
          </button>
        </div>
      )}
    </>
  );
}

/** A door in the list: its number once it's ticked, who and where. The whole of it ticks; the handle at its end moves it. */
function Row({ order, n, more, lost = false, taken = false, onTick, grip }: { order: RunOrder; n: number | null; more: string; lost?: boolean; taken?: boolean; onTick: () => void; grip?: ReturnType<typeof useArrange>["grip"] }) {
  return (
    <li class="run-row" data-row={order.code}>
      <button type="button" class="run-tick" aria-pressed={n !== null} disabled={taken} onClick={onTick}>
        <span class="run-n">{n !== null && <span data-n="">{n}</span>}</span>
        <Said order={order} more={more} />
        {lost && <span class="run-lost">{t("rnLost")}</span>}
      </button>
      {grip && (
        <button type="button" class="run-grip" aria-label={t("rnMoveIt", { name: whoOf(order), n: n! })} {...grip}>
          <IconGrip />
        </button>
      )}
    </li>
  );
}
const Said = ({ order, more }: { order: RunOrder; more: string }) => (
  <span class="run-said">
    <span class="run-top">
      <strong>{whoOf(order)}</strong>
      {owes(order) && <span class="run-due">{money(order.due)}</span>}
    </span>
    <span class="run-where">{whole(inLine(order.address))}</span>
    {more && <span class="run-more">{more}</span>}
  </span>
);

// ---------- the shape of it ----------

const [WIDE, HIGH, EDGE] = [320, 148, 20];
/** Told apart up to so many: more are dots. */
const NUMBERED = 14;
/** About where the doors are and the way round them, drawn from their postal codes: a sketch, no map. */
function Sketch({ stops, start }: { stops: readonly RunOrder[]; start: Place | null }) {
  const known = stops.flatMap(({ code, address }, at) => {
    const place = placeOf(address);
    return place ? [{ code, n: at + 1, place }] : [];
  });
  if (known.length < 2) return null;
  const { spots, from } = sketchOf(known.map((one) => one.place), start, WIDE, HIGH, EDGE);
  const small = known.length > NUMBERED;
  return (
    <svg class="run-sketch" viewBox={`0 0 ${WIDE} ${HIGH}`} aria-hidden="true">
      <path key={known.map((one) => one.code).join()} class="run-way" d={curve(from ? [from, ...spots] : spots)} pathLength={1} />
      {from && <circle class="run-start" cx={from.x} cy={from.y} r={6} />}
      {known.map(({ code, n }, at) => (
        <g key={code} class="run-dot" transform={`translate(${spots[at].x} ${spots[at].y})`}>
          <circle r={small ? 5 : 11} />
          {!small && (
            <text y={4.2} text-anchor="middle">
              {n}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}
/** A line through points, rounded where it turns. */
function curve(points: readonly Spot[]): string {
  const n = (value: number) => value.toFixed(1);
  return points.reduce((path, point, at) => {
    if (!at) return `M${n(point.x)} ${n(point.y)}`;
    const [before, from, after] = [points[at - 2] ?? points[at - 1], points[at - 1], points[at + 1] ?? point];
    return `${path}C${n(from.x + (point.x - before.x) / 7)} ${n(from.y + (point.y - before.y) / 7)} ${n(point.x - (after.x - from.x) / 7)} ${n(point.y - (after.y - from.y) / 7)} ${n(point.x)} ${n(point.y)}`;
  }, "");
}

// ---------- on the road ----------

function Drive({ slug, page, run, play, onPage, onSay, onAgain, reload }: { slug: string; page: RunPage; run: Round; play: boolean; onPage: (page: RunPage) => void; onSay: (words: string, undo?: () => void) => void; onAgain: () => void; reload: () => unknown }) {
  // what's been done and not told yet, over what the site knows
  const [waiting, setWaiting] = useState<readonly Waiting[]>(() => (play ? [] : waitingOf(run.id)));
  const queue = useRef(waiting);
  const sending = useRef(false);
  const tries = useRef(0);
  const [cut, setCut] = useState(false);
  const now = waiting.reduce((was, { move, at }) => moveRun(was, move, at) ?? was, run);
  const latest = useRef(now);
  latest.current = now;
  const orders = new Map(page.orders.map((order) => [order.code, order]));
  const left = toGo(now).flatMap((stop) => orders.get(stop.code) ?? []);
  const over = runOver(now, Date.now());
  const [away, setAway] = useState(false);
  const [ending, setEnding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  useAwake(!over);

  const put = (list: readonly Waiting[]) => {
    queue.current = list;
    setWaiting(list);
    keepWaiting(run.id, list);
  };
  async function send() {
    if (sending.current) return;
    sending.current = true;
    while (queue.current.length) {
      try {
        const next = await moveOn(slug, run.id, queue.current[0].move);
        put(queue.current.slice(1));
        tries.current = 0;
        setCut(false);
        onPage(next);
      } catch (e) {
        const code = e instanceof ApiFail ? e.code : "failed";
        // (nobody signed in any more: it's still here once they are)
        if (code === "signin") {
          void reload();
          break;
        }
        const told = code === "price" || code === "state" || code === "notfound" || code === "forbidden" || code === "bad" || code === "cancelled";
        if (!told && (code === "network" || ++tries.current < TRIES)) {
          setCut(true);
          break;
        }
        tries.current = 0;
        put(queue.current.slice(1));
        onSay(t(code === "price" ? "rnPriceChanged" : "rnChanged"));
        await reload();
      }
    }
    sending.current = false;
  }
  useEffect(() => {
    if (play) return;
    void send();
    const again = () => void (document.hidden || send());
    addEventListener("online", again);
    document.addEventListener("visibilitychange", again);
    return () => {
      removeEventListener("online", again);
      document.removeEventListener("visibilitychange", again);
    };
  }, []);
  useEffect(() => {
    if (!cut) return;
    const timer = setInterval(() => void send(), AGAIN_MS);
    return () => clearInterval(timer);
  }, [cut]);

  function move(one: RunMove) {
    const next = moveRun(latest.current, one, Date.now());
    if (!next || next === latest.current) return;
    latest.current = next;
    tick();
    if (play) return onPage({ ...page, run: next });
    put([...queue.current, { move: one, at: Date.now() }]);
    void send();
  }
  const undo = (code: string) => () => move({ do: "undo", code });
  // (a sheet that opens isn't written over by what was said before it)
  const ask = (open: () => void) => () => {
    onSay("");
    open();
  };
  const { root, grip } = useArrange(left.map((order) => order.code), (codes) => move({ do: "order", codes: [...(left[0] ? [left[0].code] : []), ...codes] }));

  // the next door is at the top of the page: there it's looked at
  const next = over ? undefined : left[0]?.code;
  const was = useRef(next);
  useEffect(() => {
    if (was.current !== next && next !== undefined) scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    was.current = next;
  }, [next]);

  if (over) return <Over page={page} run={now} cut={cut && waiting.length > 0} onAgain={onAgain} />;
  const at = left[0];
  const gone = now.stops.filter((stop) => stop.state !== "to");
  const opened = open === null ? undefined : left.find((order) => order.code === open);
  // (a driver may have an order nobody can read any more: it's gone past by itself on the server's next word)
  if (!at) return <Skeleton />;
  const done = (paid: boolean) => {
    move({ do: "done", code: at.code, ...(paid ? { paid: at.due } : {}) });
    onSay(t("rnSaidDone", { name: whoOf(at) }), undo(at.code));
  };
  return (
    <div class="run-drive" ref={root}>
      <section class="run-now">
        <h1 class="run-nth" aria-live="polite">
          {t("rnNow", { n: gone.length + 1, of: now.stops.length })}
        </h1>
        <div class="run-bar" aria-hidden="true">
          {now.stops.map((stop) => (
            <span key={stop.code} data-state={stop.code === at.code ? "now" : stop.state} />
          ))}
        </div>
        {cut && waiting.length > 0 && (
          <p class="run-cut" role="status">
            {t("rnNoSignal")}
          </p>
        )}
      </section>
      <section class="panel run-door" key={at.code} aria-labelledby="run-who">
        <Door order={at} shop={page.name} slug={play ? "" : slug} id="run-who" />
        {owes(at) && (
          <button type="button" class="link-btn run-owing" onClick={() => done(false)}>
            {t("rnDoneOwed")}
          </button>
        )}
      </section>
      {left.length > 1 && (
        <section class="run-list" aria-labelledby="run-next">
          <h2 class="wb-part-title" id="run-next">
            {t("rnNext")} <span class="wb-part-n">{left.length - 1}</span>
          </h2>
          <ol class="run-rows">
            {left.slice(1).map((order, n) => (
              <li key={order.code} class="run-row" data-row={order.code}>
                <button type="button" class="run-tick" onClick={ask(() => setOpen(order.code))}>
                  <span class="run-n run-n-to">
                    <span>{gone.length + n + 2}</span>
                  </span>
                  <Said order={order} more={[span(order), order.made ? t("rnMade") : ""].filter(Boolean).join(" · ")} />
                </button>
                {left.length > 2 && (
                  <button type="button" class="run-grip" aria-label={t("rnMoveIt", { name: whoOf(order), n: gone.length + n + 2 })} {...grip}>
                    <IconGrip />
                  </button>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
      {gone.length > 0 && <Went stops={gone} orders={orders} onUndo={(code) => move({ do: "undo", code })} />}
      <button type="button" class="btn btn-quiet btn-block" onClick={ask(() => setEnding(true))}>
        {t("rnEnd")}
      </button>
      <div class="dock run-dock">
        <button type="button" class="btn btn-quiet" onClick={ask(() => setAway(true))}>
          {t("rnAway")}
        </button>
        <button type="button" class="btn btn-primary" onClick={() => done(owes(at))}>
          {owes(at) ? t("rnDonePaid", { m: money(at.due) }) : t("rnDone")}
        </button>
      </div>
      {away && (
        <Sheet title={t("rnAwayTitle", { name: whoOf(at) })} onClose={() => setAway(false)}>
          <div class="run-ways">
            {left.length > 1 && (
              <Way
                words={t("rnLater")}
                line={t("rnLaterLine")}
                onPick={() => {
                  setAway(false);
                  move({ do: "later", code: at.code });
                  onSay(t("rnSaidLater", { name: whoOf(at) }));
                }}
              />
            )}
            <Way
              words={t("rnMissed")}
              line={t("rnMissedLine")}
              onPick={() => {
                setAway(false);
                move({ do: "missed", code: at.code });
                onSay(t("rnSaidMissed", { name: whoOf(at) }), undo(at.code));
              }}
            />
          </div>
        </Sheet>
      )}
      {opened && (
        <Sheet title={whoOf(opened)} onClose={() => setOpen(null)}>
          <Door order={opened} shop={page.name} slug={play ? "" : slug} />
          <div class="run-ways">
            <button
              type="button"
              class="btn btn-primary btn-block"
              onClick={() => {
                setOpen(null);
                move({ do: "order", codes: [opened.code, ...left.filter((order) => order !== opened).map((order) => order.code)] });
              }}
            >
              {t("rnFirst")}
            </button>
            <button
              type="button"
              class="btn btn-quiet btn-block"
              onClick={() => {
                setOpen(null);
                move({ do: "missed", code: opened.code });
                onSay(t("rnSaidMissed", { name: whoOf(opened) }), undo(opened.code));
              }}
            >
              {t("rnMissed")}
            </button>
          </div>
        </Sheet>
      )}
      {ending && (
        <Sheet title={t("rnEnd")} onClose={() => setEnding(false)}>
          <p>{t("rnEndAsk", { n: left.length })}</p>
          <div class="run-ways">
            <button type="button" class="btn btn-primary btn-block" onClick={() => setEnding(false)}>
              {t("rnEndNo")}
            </button>
            <button
              type="button"
              class="btn btn-quiet btn-block"
              onClick={() => {
                setEnding(false);
                move({ do: "end" });
              }}
            >
              {t("rnEnd")}
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

const Way = ({ words, line, onPick }: { words: string; line: string; onPick: () => void }) => (
  <button type="button" class="run-way-pick" onClick={onPick}>
    <strong>{words}</strong>
    <span class="hint">{line}</span>
  </button>
);

/** A door, as whoever stands before it needs it: whose, where, what to say, the way there, what's handed over and what's paid. */
function Door({ order, shop, slug, id }: { order: RunOrder; shop: string; /** its address, for what's written on something made to order; "" where it's only played */ slug: string; /** its name is a heading here (a sheet says it itself) */ id?: string }) {
  const digits = phoneDigits(order.phone);
  const made = order.made && slug && refCustom(order.code);
  const text = t("rnTextSay", { shop });
  return (
    <>
      {(id || order.slotAt !== null) && (
        <div class="row-between">
          {id && (
            <h2 class="run-who" id={id}>
              {whoOf(order)}
            </h2>
          )}
          {order.slotAt !== null && <span class="chip">{span(order)}</span>}
        </div>
      )}
      <div class="run-address">
        <Lines text={whole(order.address)} />
        <CopyButton text={inLine(order.address)} label={t("rnCopyDoor")} short />
      </div>
      {order.note && <Lines class="run-note" text={order.note} />}
      {order.gift?.words && <Lines class="run-note" text={t("giftCard", { words: order.gift.words })} />}
      <div class="run-acts">
        <a class="btn btn-quiet" href={wayUrl(order.address)} target="_blank" rel="noopener noreferrer">
          <IconWay />
          {t("rnNav")}
        </a>
        {digits && (
          <>
            <a class="btn btn-quiet" href={`tel:${digits.length === 10 ? `+1${digits}` : digits}`}>
              <IconPhone />
              {t("rnCall")}
            </a>
            <a class="btn btn-quiet" href={`sms:${digits.length === 10 ? `+1${digits}` : digits}?&body=${encodeURIComponent(text)}`}>
              <IconChat />
              {t("rnText")}
            </a>
          </>
        )}
      </div>
      <ul class="run-goods">
        {order.lines.map((line, n) => (
          <li key={n}>
            <span>{line.name}</span>
            <strong>×{qtyText(line.unit, line.qty)}</strong>
          </li>
        ))}
      </ul>
      {made && (
        <a class="link-btn run-made" href={`${BASE}/my/s/${slug}/customs/${made}`}>
          {t("rnMadeSee")}
          <IconNext size={16} />
        </a>
      )}
      <p class="run-pay" data-owed={owes(order) ? "" : undefined}>
        {/* (送礼物, T158: nobody at the door is asked for money) */}
        {order.gift && order.paidAt === null && order.due > 0 ? t("giftPays", { name: order.gift.from || t("giftGiver") }) : order.weigh ? t("rnWeigh") : owes(order) ? t("rnCollect", { m: money(order.due) }) : t("rnPaid")}
      </p>
    </>
  );
}

/** Those gone to, the last first: each can be taken back. */
function Went({ stops, orders, onUndo }: { stops: readonly Stop[]; orders: ReadonlyMap<string, RunOrder>; onUndo: (code: string) => void }) {
  return (
    <section class="panel folds">
      <details class="fold run-went">
        <summary>
          <strong>{t("rnWent", { n: stops.length })}</strong>
          <IconDown size={18} />
        </summary>
        <ul class="stack">
        {[...stops].reverse().map((stop) => {
          const order = orders.get(stop.code);
          return (
            order && (
              <li key={stop.code} class="row-between">
                <span>
                  <strong>{whoOf(order)}</strong>
                  <span class="hint">{stop.state === "done" ? t("rnDoneAt", { at: stop.at === null ? "" : clockOf(stop.at) }) : t("rnMissed")}</span>
                </span>
                <button type="button" class="btn btn-quiet btn-sm" onClick={() => onUndo(stop.code)}>
                  {t("undoButton")}
                </button>
              </li>
            )
          );
        })}
        </ul>
      </details>
    </section>
  );
}

/** What it came to. */
function Over({ page, run, cut, onAgain }: { page: RunPage; run: Round; cut: boolean; onAgain: () => void }) {
  const mark = useRef<HTMLSpanElement>(null);
  const orders = new Map(page.orders.map((order) => [order.code, order]));
  const done = run.stops.filter((stop) => stop.state === "done");
  const left = run.stops.length - done.length;
  const took = done.reduce((sum, stop) => sum + (stop.paid ? (orders.get(stop.code)?.due ?? 0) : 0), 0);
  const minutes = Math.max(1, Math.round(((run.endedAt ?? Date.now()) - run.startedAt) / 60_000));
  const time = minutes < 60 ? t("rnMinutes", { m: minutes }) : t("rnHours", { h: Math.floor(minutes / 60), m: minutes % 60 });
  useEffect(() => {
    scrollTo({ top: 0, behavior: "instant" });
    if (done.length && !left) confetti(mark.current);
  }, []);
  const lines: ComponentChildren[] = [done.length ? t("rnOverLine", { n: done.length, time }) : t("rnOverNone"), took > 0 && t("rnTook", { m: money(took) }), left > 0 && t("rnLeft", { n: left })];
  return (
    <section class="wb-done run-over">
      {done.length > 0 && (
        <span class="wb-done-tick" ref={mark} aria-hidden="true">
          <IconCheck size={40} />
        </span>
      )}
      <h1>{t(left ? "rnOverPart" : "rnOver")}</h1>
      {lines.filter(Boolean).map((line, n) => (
        <p key={n} class={n ? "hint" : undefined}>
          {line}
        </p>
      ))}
      {cut && <p class="run-cut">{t("rnNoSignal")}</p>}
      <a class="btn btn-primary" href={`${BASE}/my/orders`}>
        {t("rnBack")}
      </a>
      <button type="button" class="link-btn" onClick={onAgain}>
        {t("rnAgain")}
      </button>
    </section>
  );
}
