// A gathering's page. Three screens, one at a time on a phone: my times (Fill), everyone's with the
// best time over the table (Everyone), and, once the time is set, the ticket (Ticket). Someone new
// starts by filling in and says who they are last; someone coming back sees the table. On a wide
// screen the first two stand side by side, and the table changes as you paint. What the server
// knows and what's still to be saved is in ../gathering.ts; every sheet opens from here.
import type { RefObject } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { BASE } from "../../base";
import { awayOnce, billText, callDeadline, counted, dateLabel, dayLabel, deadlineLabel, dishOf, inviteText, isNamed, linkCard, missing, nudgeText, parseSlot, readerOf, readerZone, reason, resultText, resultWords, rollText, sameName, setDay, slotOver, slotsOf, spotOnce, startWindow, tableLink, turnAt, turnOf, turnout, vancouverDay, VANCOUVER, weatherSaid } from "../../engine";
import type { Answer, Lang, Named, SlotKey, Span, Tally } from "../../engine";
import type { HostAction } from "../../room/event";
import { crews, looked, moveLink, recents, rememberSpot, seated } from "../api";
import { landed } from "../carry";
import { useTable } from "../eat";
import { useGathering, type Row } from "../gathering";
import { t, type Key } from "../i18n";
import { useRoom } from "../room";
import { TABLE_R, VIEW } from "../seats";
import { passed, track, trackWeekly } from "../track";
import { canLeave, saidOf, useBill } from "./Bill";
import { AnswerSeg, CopySheet, SentenceSheet, SetTimeSheet, SlotSheet } from "./Answers";
import { ClockSheet } from "./Clock";
import { still, Toast, TopBar, useLang, useMedia } from "./common";
import { AllTimes, Everyone } from "./Everyone";
import { Fill } from "./Fill";
import { useFinished } from "./Here";
import { AdminSheet, ClaimSheet, DeadlineSheet, InvitedSheet, ManageSheet, PersonSheet, ProxySheet, SeatsSheet } from "./Host";
import { MoveAskSheet, MoveSheet, NameSheet } from "./Me";
import { Plate } from "./Plate";
import { inviteLine, invitePicture, PictureSheet, resultPicture } from "./Picture";
import { usePings } from "./pings";
import { QrSheet, ShareSheet } from "./Share";
import { eatFrom, SpotSheet } from "./Spot";
import { StartSheet } from "./Start";
import { RoundTable } from "./Table";
import { Ticket } from "./Ticket";
import { TimeSheet } from "./Times";
import { viewOf } from "./view";
import { useForecast } from "./Weather";

type Open =
  | { kind: "slot"; slot: SlotKey }
  | { kind: "time"; slot: SlotKey }
  | { kind: "person"; id: string }
  | { kind: "come"; start?: number; bill?: boolean; only?: boolean }
  | { kind: "moveAsk"; key: string; here: string; there: string }
  | { kind: "share"; what: "made" | "invite" | "roll" | "nudge" | "result" | "bill" }
  | { kind: "qr"; link: string }
  | { kind: "name" | "me" | "move" | "copy" | "say" | "claim" | "picture" | "invited" | "seats" | "deadline" | "proxy" | "starts" | "setTime" | "spot" | "manage" | "admin" | "clock" }
  | null;

/** 坐满就自动定: whoever was the last one in is seen sitting down before the time sets itself. */
const SEEN_MS = 1100;
/** The chairs go round the table one after another (`.seat-chair` in table.css): what's said of them waits until they stand. */
const CHAIRS_MS = 900;
const CHAIR_MS = 60;
/** For so long after it was put there, the bill of the one that has been is what the group is told first. */
const BILL_FRESH_MS = 36 * 3_600_000;
const FLOOD_MS = 820;
/** How much of that until the page is under it: the rest of the way it only slows down, out of sight, and the ticket needn't wait. */
const COVERED = 0.76;
/** The table on the page, and an amber disc that lies on it exactly; `far`: how many times its size it takes to cover the page. */
function disc() {
  const table = document.querySelector<SVGSVGElement>(".hero .table");
  if (!table || still() || typeof table.animate !== "function") return null;
  const box = table.getBoundingClientRect();
  const r = (box.width / VIEW.w) * TABLE_R;
  const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
  const drop = document.createElement("div");
  drop.className = "flood";
  Object.assign(drop.style, { left: `${x - r}px`, top: `${y - r}px`, width: `${r * 2}px`, height: `${r * 2}px` });
  return { table, drop, far: (Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) / r) * 1.06 };
}
/** The table's amber runs out over the whole page: the time is set. Done once nothing else of the page is to be seen. */
function flood(): Promise<void> {
  const it = disc();
  if (!it) return Promise.resolve();
  const { table, drop, far } = it;
  const susan = table.querySelector<SVGGElement>(".susan");
  susan?.animate([{ transform: susan.style.transform || "rotate(0deg)" }, { transform: "rotate(-540deg)" }], { duration: 760, easing: "cubic-bezier(0.5, 0, 0.9, 0.7)", fill: "forwards" });
  document.body.appendChild(drop);
  const run = drop.animate(
    [
      { transform: "scale(0.6)", opacity: 0 },
      { transform: "scale(1)", opacity: 1, offset: 0.35 },
      { transform: `scale(${far})`, opacity: 1 },
    ],
    { duration: FLOOD_MS, easing: "cubic-bezier(0.65, 0, 0.25, 1)", fill: "forwards" },
  );
  return new Promise((done) => {
    const over = () => {
      done();
      // the ticket's page has the same amber: once it's drawn, this can go
      requestAnimationFrame(() => requestAnimationFrame(() => drop.remove()));
    };
    run.oncancel = over;
    setTimeout(over, FLOOD_MS * COVERED);
  });
}

/** And back into the table, when the time is being chosen again. Called once the table is on the page. */
function ebb() {
  const it = disc();
  if (!it) return;
  document.body.appendChild(it.drop);
  const run = it.drop.animate([{ transform: `scale(${it.far})`, opacity: 1 }, { transform: "scale(1)", opacity: 1, offset: 0.8 }, { transform: "scale(1)", opacity: 0 }], { duration: 560, easing: "cubic-bezier(0.3, 0, 0.2, 1)" });
  run.onfinish = run.oncancel = () => it.drop.remove();
}

/** `moving`: a key someone's own "edit on another phone" link brought (换手机也能改). */
export function EventPage({ code, moving = null }: { code: string; moving?: string | null }) {
  const lang = useLang();
  const wide = useMedia("(min-width: 900px)");
  const tight = useRoom() === "tight" && !wide;
  const link = `${location.origin}${BASE}/${code}`;
  const [stage, setStage] = useState<"fill" | "all">("fill");
  const [open, setOpen] = useState<Open>(null);
  const [toast, setToast] = useState<{ text: string; go?: { label: string; run: () => void } } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();
  /** how many times something has been said: whether a failure has been explained already */
  const saidSo = useRef(0);
  const say = (key: Key, vars?: Record<string, string | number>, go?: { label: string; run: () => void }, ms = 2800) => {
    saidSo.current++;
    clearTimeout(toastTimer.current);
    setToast({ text: t(key, vars), go });
    toastTimer.current = setTimeout(() => setToast(null), ms);
  };
  // the time is set: null until the page knows; false while it isn't, and while the amber runs out
  const [ticket, setTicket] = useState<boolean | null>(null);
  const [fresh, setFresh] = useState(false);
  /** who they are couldn't be saved yet: the sheet that asked says so, and that it goes on trying by itself */
  const [stuck, setStuck] = useState(false);
  const g = useGathering(code, moving, {
    say: (key, vars) => (setStuck(false), say(key, vars)),
    first: (state, mine) => {
      // someone coming back to look, a time already set, or days that have all gone by: the table first
      const now = Date.now();
      if (state.settled || mine || slotsOf(state.days, state.grain, state.hours).every((slot) => (({ day, part }) => slotOver(day, part, state.grain, now, state.hours))(parseSlot(slot)!))) setStage("all");
    },
    // whichever way it was saved: a name given now, or known from before
    joined: () => {
      if (!g.host) (track("join"), track("fill"));
      setSitDown("me");
      if (!stuck) return;
      // it went through by itself after a failure: nobody has to be asked their name again
      setStuck(false);
      if (open?.kind !== "come" && open?.kind !== "name") return;
      setOpen(null);
      if (open.kind === "come") (open.only && void g.come(turnOf(g.state!, Date.now())!.n, true), open.start !== undefined && void g.vote([open.start]), open.bill ? setSplitting(true) : toTicket());
      else if (!wide) go("all");
    },
    moveAsk: (ask) => setOpen({ kind: "moveAsk", ...ask }),
  });
  const { state } = g;
  // whose clock a call between places is read by: this phone's own, or another place's once someone has asked for that
  const [clockAt, setClockAt] = useState<string | null>(null);
  // (what is every week goes on past its first days, and clocks may change)
  const next = state ? turnOf(state, Date.now()) : null;
  const nextDay = state?.weekly ? next?.set.day : undefined;
  const own = useMemo(() => (state?.places ? readerZone(state.places, nextDay ? [...state.days, nextDay] : state.days) : VANCOUVER), [state?.places?.join(), state?.days.join(), nextDay]);
  const zone = clockAt ?? own;
  // (nobody goes out for a call)
  const forecast = useForecast(!state || state.places ? undefined : nextDay ? [...state.days, nextDay] : state.days);
  // where to eat, while (and once) it's chosen in 随便
  const spot = state ? spotOnce(state, next?.n ?? 0) : null;
  const eating = useTable(spot && !isNamed(spot) ? spot : null);
  const view = state ? viewOf(g, forecast, lang, Date.now(), zone, eating) : null;
  const bill = useBill(code, g, view);
  /** the ticket counts me among those who are coming */
  const coming = !!g.me && !!view?.coming.some((p) => p.id === g.me!.id);
  // 算账, tapped by someone the ticket didn't count yet: it takes everyone who was there along, so off they go once it does
  const [splitting, setSplitting] = useState(false);
  useEffect(() => {
    if (!splitting || !coming) return;
    setSplitting(false);
    if (!bill.start(g.me!.id)) say("failed");
  }, [splitting, coming]);
  // the rows this phone fills in itself: a new one can come in over the live line before the answer
  // that says it's mine, and is known by its name until then
  const rows = [g.me?.id, g.proxy?.id, ...(g.me || !g.name.trim() ? [] : (state?.people ?? []).filter((p) => sameName(p.name, g.name)).map((p) => p.id))];
  const pings = usePings(state, rows);
  // one of the others has just filled in: the table's line says so for a moment
  const done = useFinished(state?.people, rows);
  /** which of the best three the table shows */
  const [at, setAt] = useState(0);
  /** whose times the grid counts; nobody picked: everyone's */
  const [only, setOnly] = useState<ReadonlySet<string>>(new Set());
  /** who has just joined from this phone: they take their seat when the table comes into view */
  const [sitDown, setSitDown] = useState<string | null>(null);
  useEffect(() => {
    if (g.me) seated(code, g.me.id);
  }, [g.me?.id]);
  const [filled, setFilled] = useState<{ row: Row; slots: SlotKey[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const title = useRef<HTMLElement>(null);
  // a gathering made a moment ago on this phone: the first thing is to send it to people
  useEffect(() => {
    if (!state) return;
    try {
      if (sessionStorage.getItem(`when.fresh.${code}`)) {
        sessionStorage.removeItem(`when.fresh.${code}`);
        // once its dish has landed beside the title
        void landed().then(() => setOpen((now) => now ?? { kind: "share", what: "made" }));
      }
    } catch {
      // private mode: the same sheet is one tap away
    }
  }, [state === undefined]);
  // the page's title is what WeChat puts on a link sent on from here: the question, then the answer
  const says = state && linkCard(state, lang).title;
  useEffect(() => {
    if (says) document.title = says;
  }, [says]);

  // opened on this phone before: its name is known already, and whether the table comes first
  const [known] = useState(() => recents().find((r) => r.code === code));
  useEffect(() => {
    if (state && !known && !g.host && !g.me) track("open");
  }, [state === undefined]);
  // what this phone has seen of it: the first page says what's new since
  useEffect(() => {
    if (state) looked(code, state.people.length, setDay(state, Date.now()), state.weekly);
  }, [state?.people.length, state?.settled?.day, state?.weekly]);
  // still opening after 2 seconds: the page says the network is slow (the site's rule for loading)
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (state) return;
    const timer = setTimeout(() => setSlow(true), 2000);
    return () => clearTimeout(timer);
  }, [state === undefined]);

  /** the page as it is now, for what is said a moment later */
  const latest = useRef({ state, open });
  latest.current = { state, open };
  /** what I've just filled in is on its way: it may be the last answer, the one that sets the time */
  const filling = useRef(false);
  // 定下来: with the table in view its amber runs out over the page and the ticket drops in, on every
  // phone that has it open; someone in the middle of filling in is told, and keeps their place
  const setKey = state?.settled ? `${state.settled.day}:${state.settled.part}` : null;
  useLayoutEffect(() => {
    if (!state) return;
    if (ticket === null) return setTicket(setKey !== null);
    if (setKey === null) {
      // being chosen again: from the top, as any other screen that comes up
      if (ticket) scrollTo({ top: 0 });
      return (setTicket(false), setFresh(false));
    }
    if (ticket) return;
    const { day, part, from, to } = state.settled!;
    const last = filling.current;
    if (last) track("set");
    if (stage === "fill" && !wide && !last) {
      setTicket(true);
      return say("liveSet", { when: readerOf(state, zone, lang).full(day, part, from, to) }, { label: t("liveSee"), run: () => (setToast(null), go("all")) }, 8000);
    }
    let on = true;
    const seen = last || (state.auto && !busy) ? SEEN_MS : 0;
    void new Promise((done) => setTimeout(done, seen)).then(() => (on ? flood() : undefined)).then(() => on && (setFresh(true), setTicket(true), setBusy(false), scrollTo({ top: 0 })));
    return () => void (on = false);
  }, [setKey, state === undefined]);

  const go = (next: "fill" | "all") => {
    setStage(next);
    scrollTo({ top: 0 });
  };

  // the ticket has just gone, for the table: before that is seen, its amber is all over the page still
  const lay = useRef(false);
  useLayoutEffect(() => {
    if (lay.current && !showTicket && state?.settled === null) ebb();
    lay.current = showTicket;
  });

  const showTicket = ticket === true && !!state?.settled && (stage === "all" || wide) && !g.proxy;
  /** Up to the ticket, to see what has just changed on it (once the sheet that changed it has gone). */
  const toTicket = () => setTimeout(() => scrollTo({ top: 0, behavior: still() ? "auto" : "smooth" }), 80);
  /** The host changes something on the ticket from further down the page. */
  const change = (action: HostAction, then?: () => void) => {
    setOpen(null);
    void g.act(action).then((ok) => ok && (toTicket(), then?.()));
  };
  /** 去哪儿, written by the host: up on the ticket, and the group can be told; or, while the time is still open, on the invitation. Null takes it off. */
  const putSpot = (spot: Named | null, only = false) => {
    const settled = !!state?.settled;
    if (spot) rememberSpot(spot);
    const said = () => {
      if (!spot) return;
      if (!settled) return say("spotDoneEarly");
      say("spotDone", undefined, { label: t("afterTell"), run: () => (setToast(null), setOpen({ kind: "share", what: "result" })) }, 8000);
    };
    if (settled) return change({ do: "edit", spot, ...(only ? { only } : {}) }, said);
    setOpen(null);
    void g.act({ do: "edit", spot }).then((ok) => ok && said());
  };
  // the host has just asked what time to start: a guest who's further down the page is told
  const asking = !!state?.starts.length;
  const asked = useRef<boolean | null>(null);
  useEffect(() => {
    if (!state) return;
    if (asked.current === false && asking && showTicket && !g.host && scrollY > 200) say("startLive", undefined, { label: t("liveSee"), run: () => (setToast(null), toTicket()) }, 8000);
    asked.current = asking;
  }, [state === undefined, asking]);
  // or has opened a table in 随便 to choose where to eat
  const voting = spot && !isNamed(spot) ? spot.table : "";
  const voted = useRef<string | null>(null);
  useEffect(() => {
    if (!state) return;
    if (voted.current === "" && voting && showTicket && !g.host && scrollY > 200) say("spotLive", undefined, { label: t("spotVote"), run: () => location.assign(tableLink(code, voting)) }, 8000);
    voted.current = voting;
  }, [state === undefined, voting]);
  // or has made it one that is every week
  const weekly = !!state?.weekly;
  const wasWeekly = useRef<boolean | null>(null);
  useEffect(() => {
    if (!state || !view?.set) return;
    if (wasWeekly.current === false && weekly && showTicket && !g.host && scrollY > 200) say("weeklyLive", { every: view.say.every(view.set.day, view.set.part, view.set.from) }, { label: t("liveSee"), run: () => (setToast(null), toTicket()) }, 8000);
    wasWeekly.current = weekly;
  }, [state === undefined, weekly]);
  // and so is anyone, when somebody has said what it came to (算账)
  const billed = state?.ledger;
  const said = useRef<string | null>(null);
  useEffect(() => {
    if (!state) return;
    const by = billed && billed.by !== g.me?.id && state.people.find((p) => p.id === billed.by)?.name;
    if (said.current === "" && by && showTicket && scrollY > 200) say("billLive", { name: by }, { label: t("liveSee"), run: () => (setToast(null), toTicket()) }, 8000);
    said.current = billed?.id ?? "";
  }, [state === undefined, billed?.id]);
  // the page behind everything: cream, or the table's amber under a ticket
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute("data-set", showTicket);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", showTicket ? "#ffb82e" : "#fffaf1");
    return () => document.documentElement.removeAttribute("data-set");
  }, [showTicket]);

  const home = `${BASE}/`;
  if (g.gone)
    return (
      <div class="page">
        <TopBar title={t("brand")} back={home} backLabel={t("backHome")} />
        <div class="empty">
          <RoundTable guests={[]} activity="own" label="" class="table-lost" />
          <h1>{t("goneTitle")}</h1>
          <p>{t("goneBody")}</p>
          <a class="btn btn-ink btn-lg" href={home}>
            {t("goneAction")}
          </a>
        </div>
      </div>
    );
  if (!state || !view || ticket === null)
    // the page's shape while it opens, as Crab Fit and Rallly show theirs: the table, where this phone
    // has a seat at it (people sit down a moment later), or the grid someone new fills in
    return (
      <div class="page">
        <TopBar title={known?.title ?? ""} back={home} backLabel={t("backHome")} />
        <div class="skeleton" aria-busy="true">
          <p class="sr-only" role="status">
            {t("loading")}
          </p>
          {known?.seat ? (
            <div class="hero sk-hero">
              <span class="sk sk-when" />
              <span class="sk sk-who" />
              <RoundTable guests={[]} activity={dishOf(known)} label="" />
            </div>
          ) : (
            <>
              <div class="sk-head">
                <span class="sk sk-plate" />
                <span class="sk sk-title" />
              </div>
              <span class="sk sk-line" />
              {(["brush", "chip"] as const).map((of) => (
                <div class="sk-row" key={of}>
                  {Array.from({ length: of === "brush" ? 2 : 3 }, (_, i) => (
                    <span class={`sk sk-${of}`} key={i} />
                  ))}
                </div>
              ))}
              <div class="sk-grid">
                {Array.from({ length: 28 }, (_, i) => (
                  <span class="sk sk-cell" key={i} />
                ))}
              </div>
            </>
          )}
          {slow && (
            <p class="loading" role="status">
              {t("loadingSlow")}
            </p>
          )}
        </div>
      </div>
    );

  const { people } = view;
  const late = state.deadline !== null && Date.now() >= state.deadline;
  /** The deadline as the group messages say it, while it is still ahead. */
  const answerBy = (inLang: Lang) => (state.deadline === null || late ? undefined : state.places ? callDeadline(state.places, state.deadline, inLang) : deadlineLabel(state.deadline, inLang));
  /** a call between places, for the words that are passed on: they say the time in every one of them */
  const call = state.places ? state : undefined;
  // other gatherings this phone has opened, asked the same way, with days in common: what it filled in there can come over
  const others = recents().filter((r) => r.code !== code && r.grain === state.grain && !!r.days?.some((day) => state.days.includes(day)));
  const toneNext = state.people.length;
  /** the names someone new can tap: whoever was asked and has no row yet (mine too, until it's saved) */
  const unsaid = missing(state.invited, state.people);

  const who = view.usual && counted(view.usual);

  /** Set a time: at the stretch that suits the most, by the period, when that's narrower than the whole of it. */
  const settle = async (x: Tally) => {
    setOpen(null);
    setBusy(true);
    const ok = await g.act({ do: "settle", slot: x.slot, ...(x.meet ? { from: x.meet.from, to: x.meet.to } : {}) });
    if (ok && !state.settled) track("set");
    if (!ok || state.settled) setBusy(false);
  };

  type Said = [key: Key, vars?: Record<string, string | number>];
  /** What the host has just said, and beside it, one tap away, what follows from it: the time can set itself. */
  const offerAuto = (what: Said, label: Key, then: Said) => say(...what, { label: t(label), run: () => void g.act({ do: "edit", auto: true }).then((ok) => (ok ? say(...then) : setToast(null))) }, 8000);
  const answersBy = async (at: number) => {
    setOpen(null);
    const when = view.say.soon(at, Date.now());
    if (!(await g.act({ do: "edit", deadline: at }))) return;
    if (state.settled || view.ready) return say("deadlineSet", { when });
    if (state.auto) return say("deadlineSets", { when });
    offerAuto(["deadlineSet", { when }], "autoDue", ["deadlineSets", { when }]);
  };
  /** Who comes, or how many: offered once the chairs have gone round the table, if any is free. */
  const whoComes = async (who: { seats: number } | { invited: string[] }) => {
    setOpen(null);
    const [n, free] = "seats" in who ? [who.seats, who.seats - view.answered] : [who.invited.length, missing(who.invited, state.people).length];
    if (!(await g.act({ do: "edit", ...who })) || free <= 0) return;
    setTimeout(() => {
      const { state: now, open: covered } = latest.current;
      if (now && !now.auto && !now.settled && !covered) offerAuto(["seats" in who ? "seatsN" : n === 1 ? "invitedCountOne" : "invitedCount", { n }], "autoTitle", ["autoSoon"]);
    }, CHAIRS_MS + n * CHAIR_MS);
  };

  /** "Done": what was tapped is saved under a name (asked for now, if there isn't one), and the table comes up with me at it. */
  const finish = async (as: string) => {
    const before = saidSo.current;
    setBusy(true);
    filling.current = true;
    const ok = await g.nameMe(as);
    setTimeout(() => (filling.current = false), SEEN_MS);
    setBusy(false);
    // (a full table has said so already)
    if (!ok) return setStuck(saidSo.current === before);
    setStuck(false);
    setOpen(null);
    if (!wide) go("all");
  };
  const doneFilling = () => {
    if (g.proxy) return void g.doneFilling().then((ok) => ok && !wide && go("all"));
    if (!g.name.trim()) return setOpen({ kind: "name" });
    if (!g.me) return void finish(g.name);
    // what's left to save goes on saving behind the table
    void g.saveAll();
    if (!wide) go("all");
    else say("saved");
  };
  const fillFor = async (target: { id: string } | { name: string }) => {
    if (await g.fillFor(target)) {
      setOpen(null);
      go("fill");
    }
  };

  /** My answer to one time, from its sheet: free, will try, or not free (undefined). To the time that's set, it means all of it. */
  const answerSlot = (slot: SlotKey, answer: Answer | undefined) => {
    const next = { ...g.mine };
    const times = { ...g.myTimes };
    if (answer) next[slot] = answer;
    else delete next[slot];
    if (slot === view.settledSlot) delete times[slot];
    g.put(next, times);
  };
  /** 我也来, off the ticket: someone it doesn't count yet can make it. With the start time they tapped, if that's how they came; or on their way to 算账. `only`: this one, and not every week. */
  const come = async (as: string, { start, bill, only }: { start?: number; bill?: boolean; only?: boolean } = {}) => {
    const before = saidSo.current;
    setBusy(true);
    if (!only) answerSlot(view.settledSlot!, 2);
    // (they may have said that they can't make this one)
    const ok = (await g.nameMe(as)) && (only || view.said === false ? await g.come(view.turn, true) : true);
    setBusy(false);
    if (!ok) {
      // not through yet: it goes on trying by itself (a full table has said so already)
      if (saidSo.current !== before) return;
      setStuck(true);
      // the sheet says so, if their name was asked for
      if (!open) say("saveFailed");
      return;
    }
    setStuck(false);
    setOpen(null);
    if (start !== undefined) void g.vote([start]);
    if (bill) setSplitting(true);
    else toTicket();
  };
  const comeOrName = (how: { start?: number; bill?: boolean; only?: boolean }) => {
    const as = g.me?.name ?? g.name.trim();
    if (as) void come(as, how);
    else setOpen({ kind: "come", ...how });
  };
  /** 算账, with everyone who was there (`last`: at the one before this); and into the ledger, once there is one. Both are another page. */
  const splitBill = (last = false) => (!canLeave() ? say("billOffline") : !coming && !last ? comeOrName({ bill: true, only: !!state.weekly }) : bill.start(g.me!.id, last) || say("failed"));
  const openBook = (view?: "settle" | "add") => (canLeave() ? void bill.open(view).catch(() => say("failed")) : say("billOffline"));
  /** the link that goes along: this one's own, unless its ticket can't let everyone in to the bill */
  const sending = (what: string) => (what === "bill" && bill.slip?.invite) || link;
  /** the bill is what the group is told, from when there is one until everyone has paid; the one before's, for a while, and beside the next one */
  const open0 = !!bill.slip?.sum?.n && !bill.slip.sum.clear;
  const billFor = bill.slip?.on.n ?? 0;
  const lastBill = open0 && billFor === view.last?.n;
  const news = (open0 && billFor === view.turn && view.begun) || (lastBill && Date.now() - bill.slip!.on.at < BILL_FRESH_MS) ? "bill" : "result";
  /** One of those that are every week isn't on, or is after all: the group had better hear of it. */
  const putOff = (n: number, off: boolean) => {
    const { set } = turnAt(state, n)!;
    const day = dateLabel(view.say.dayOf(set.day, set.part, set.from), lang);
    void g.act({ do: "off", n, off }).then((ok) => {
      if (!ok) return;
      if (off) toTicket();
      say(off ? "offDone" : "onAgain", { day }, { label: t("afterTell"), run: () => (setToast(null), setOpen({ kind: "share", what: "result" })) }, 8000);
    });
  };
  /** My own answer to a time, on its sheet; not while I fill in for someone, or once it's gone by. */
  const mineAt = (slot: SlotKey) => {
    const { day, part } = parseSlot(slot)!;
    if (!g.me || g.proxy || (view.over(day, part) && !(state.weekly && slot === view.settledSlot))) return undefined;
    // the time that was set can be narrower than what I gave: what counts is whether I'm counted (every week, where it is that)
    const answer: Answer | undefined = slot === view.settledSlot && who ? (who.yes.includes(g.me.id) ? 2 : who.maybe.includes(g.me.id) ? 1 : undefined) : g.mine[slot];
    return { answer, onAnswer: (next: Answer | undefined) => answerSlot(slot, next) };
  };
  /** The part of one time I'm free for, from its sheet; all of it keeps no hours. */
  const spanSlot = (slot: SlotKey, span: Span) => {
    const range = view.rangeOf(slot)!;
    const times = { ...g.myTimes };
    if (span[0] === range[0] && span[1] === range[1]) delete times[slot];
    else times[slot] = [span[0], span[1]];
    g.put(g.mine, times);
  };
  const mySpan = (slot: SlotKey, range: Span): Span => (g.myTimes[slot] ? [g.myTimes[slot][0], g.myTimes[slot][1]] : range);
  /** The same answer and hours for the same period on the other days I answered. */
  const sameForOthers = (slot: SlotKey) => {
    const { part } = parseSlot(slot)!;
    const range = view.rangeOf(slot)!;
    const span = mySpan(slot, range);
    const same = Object.keys(g.mine).filter((key) => key !== slot && parseSlot(key)?.part === part);
    const answers = { ...g.mine };
    const times = { ...g.myTimes };
    for (const key of same) {
      answers[key] = g.mine[slot];
      if (span[0] === range[0] && span[1] === range[1]) delete times[key];
      else times[key] = [span[0], span[1]];
    }
    g.put(answers, times);
    say("timeSameDone", { n: same.length });
  };
  /** Many answers at once from a sheet: they light up on the grid, which offers to take them back. */
  const fillFrom = (next: Row) => {
    setOpen(null);
    const slots = Object.keys({ ...g.mine, ...next.answers }).filter((slot) => next.answers[slot] && (g.mine[slot] !== next.answers[slot] || g.myTimes[slot]?.join() !== next.times[slot]?.join()));
    setFilled({ row: { answers: g.mine, times: g.myTimes }, slots });
    g.put(next.answers, next.times);
  };

  /** Someone as the host sees them where it is every week: whether they come every week, and to this one. */
  const weeklyOf = (id: string) => {
    const [every, now] = [counted(view.usual!), counted(view.settledTally!)];
    return { every: every.yes.includes(id) ? (2 as const) : every.maybe.includes(id) ? (1 as const) : undefined, comes: now.yes.includes(id) || now.maybe.includes(id), onComes: (comes: boolean) => (setOpen(null), void g.act({ do: "who", n: view.turn, id, comes })) };
  };
  /** Passing it on: an invitation until two have answered; how far it has got from then on; the answer, once there is one. */
  const passOn = () => setOpen({ kind: "share", what: state.settled ? "result" : view.answered >= 2 ? "roll" : "invite" });
  /** By name, where the host wrote down who to ask; to the whole group otherwise. */
  const nudge = () => (view.waiting.length > 0 ? setOpen({ kind: "share", what: "nudge" }) : passOn());
  const onGuest = (id: string) => {
    if (id.startsWith("waiting:")) return nudge();
    if (g.host && state.people.some((p) => p.id === id)) return setOpen({ kind: "person", id });
    setOnly(new Set(only.has(id) && only.size === 1 ? [] : [id]));
    document.querySelector(".all")?.scrollIntoView({ block: "start", behavior: still() ? "auto" : "smooth" });
  };
  const all = { pings, only, onOnly: setOnly, onOpen: (slot: SlotKey) => setOpen({ kind: "slot", slot }), onPerson: (id: string) => setOpen({ kind: "person", id }), covered: open !== null };
  const fill = (
    <Fill
      g={g}
      view={view}
      others={others.length > 0}
      titleRef={title as RefObject<HTMLDivElement>}
      wide={wide}
      tight={tight}
      just={filled}
      onDone={doneFilling}
      onSee={() => go("all")}
      onShare={passOn}
      onMe={() => setOpen({ kind: "me" })}
      onSay={() => setOpen({ kind: "say" })}
      onCopy={() => setOpen({ kind: "copy" })}
      onTime={(slot) => setOpen({ kind: "time", slot })}
      onClock={() => setOpen({ kind: "clock" })}
    />
  );
  const rest = (
    <>
      {/* a guest who's done here may have a gathering of their own to plan (on the ticket it's among what's next) */}
      {!g.host && g.me && !showTicket && (
        <a class="own" href={home}>
          <Plate activity="own" size={44} covered={false} />
          <span>
            <b>{t("ownOne")}</b>
            <small>{t("ownLine")}</small>
          </span>
        </a>
      )}
      {!g.host && (
        <button type="button" class="link-btn center" onClick={() => setOpen({ kind: "claim" })}>
          {t("iAmHost")}
        </button>
      )}
      <p class="fine">{state.weekly ? t("deletedIdle") : t("deletedOn", { day: dayLabel(vancouverDay(state.expiresAt), lang) })}</p>
    </>
  );
  const table = showTicket ? (
    <Ticket g={g} view={view} fresh={fresh} counts={coming} wide={wide} busy={busy} bill={bill.slip} onCome={(how = {}) => comeOrName(how)} onBill={splitBill} onBook={openBook} titleRef={wide ? null : (title as RefObject<HTMLHeadingElement>)} onTell={() => setOpen({ kind: "share", what: news })} onPeople={() => setOpen({ kind: "slot", slot: view.settledSlot! })} onStarts={() => setOpen({ kind: "starts" })} onTime={() => setOpen({ kind: "setTime" })} onSpot={() => setOpen({ kind: "spot" })} onWeekly={(on) => void g.act({ do: "weekly", on }).then((ok) => ok && on && trackWeekly())} onOff={putOff} onWeek={(n, comes) => void g.come(n, comes)}>
      <div class="set-more">
        <div class="set-more-top">
          {!wide && !view.behind && (
            <button type="button" class="chip" onClick={() => go("fill")}>
              {t(g.me ? "modeEdit" : "modeFill")}
            </button>
          )}
          {g.host && (
            <button type="button" class="chip" onClick={() => setOpen({ kind: "manage" })}>
              {t("hostTitle")}
            </button>
          )}
        </div>
        {view.turn === 0 && <AllTimes g={g} view={view} {...all} />}
        {rest}
      </div>
    </Ticket>
  ) : (
    <div class="table-side">
      <Everyone
        g={g}
        view={view}
        at={at}
        onAt={setAt}
        sitDown={sitDown === "me" ? (g.me?.id ?? null) : null}
        done={done}
        wide={wide}
        busy={busy}
        onFill={() => go("fill")}
        onGuest={onGuest}
        onShare={passOn}
        onNudge={nudge}
        onSeats={() => setOpen({ kind: "seats" })}
        // (whatever was just said offered the same, or doesn't hold any more)
        onAuto={(on) => (setToast(null), void g.act({ do: "edit", auto: on }))}
        onDeadline={() => setOpen({ kind: "deadline" })}
        onManage={() => setOpen({ kind: "manage" })}
        onPick={(x) => void settle(x)}
        {...all}
      />
      {rest}
    </div>
  );

  /** where it is, for the words that are passed on and the pictures; or that everyone can still have a say in it */
  const whereSaid = view.where?.kind === "known" ? { where: view.where.name } : { vote: view.where?.kind === "choosing" && !view.where.asked };
  /** and in what a picture is said to show */
  const placed = whereSaid.where ? `${lang === "zh" ? "，" : ", "}${whereSaid.where}` : "";
  const settledTally = view.settledTally;
  const { set } = view;
  const settledWeather = set && view.weatherOf(set.day, set.part, set.from, set.to);
  const whenSaid = set ? (state.weekly ? view.say.everyFull : view.say.full)(set.day, set.part, set.from, set.to) : "";
  const whoSaid = settledTally ? (state.weekly ? turnout : reason)(settledTally, people, lang) : "";
  const pictureOf = () => (state.settled && settledTally ? resultPicture(state, settledTally, view, link, lang, settledWeather) : invitePicture(state, view, link, lang));
  const window = startWindow(state.grain, state.settled, state.hours);
  // the title is up in the bar on everyone's screen, and on mine where there's little height
  const inBar = !wide && !showTicket && (stage === "fill" || g.proxy ? tight : true);
  const tally = (slot: SlotKey) => view.tallyOf(slot);
  return (
    <div class={`page page-event ${wide && !view.behind ? "page-wide" : ""}`}>
      <TopBar title={state.title} back={home} backLabel={t("backHome")} heading={inBar} under={inBar ? undefined : title} />
      {wide ? (
        <div class="sides">
          {!view.behind && fill}
          {table}
        </div>
      ) : stage === "fill" || g.proxy ? (
        fill
      ) : (
        table
      )}

      {open?.kind === "slot" && (
        <SlotSheet slot={open.slot} view={view} host={g.host} weather={open.slot === view.settledSlot ? settledWeather : view.weatherOf(parseSlot(open.slot)!.day, parseSlot(open.slot)!.part)} mine={mineAt(open.slot)} onPick={() => void settle(tally(open.slot))} onPerson={g.host ? (id) => setOpen({ kind: "person", id }) : undefined} onClose={() => setOpen(null)} />
      )}
      {open?.kind === "time" && view.rangeOf(open.slot) && (
        <TimeSheet
          title={view.say.full(parseSlot(open.slot)!.day, parseSlot(open.slot)!.part)}
          say={view.say}
          day={parseSlot(open.slot)!.day}
          range={view.rangeOf(open.slot)!}
          span={mySpan(open.slot, view.rangeOf(open.slot)!)}
          onSpan={(span) => spanSlot(open.slot, span)}
          disabled={g.mine[open.slot] === undefined}
          top={<AnswerSeg answer={g.mine[open.slot]} label={view.say.full(parseSlot(open.slot)!.day, parseSlot(open.slot)!.part)} onAnswer={(answer) => answerSlot(open.slot, answer)} />}
          bottom={
            g.mine[open.slot] !== undefined &&
            Object.keys(g.mine).some((key) => key !== open.slot && parseSlot(key)?.part === parseSlot(open.slot)!.part) && (
              <button type="button" class="link-btn" onClick={() => sameForOthers(open.slot)}>
                {t("timeSame")}
              </button>
            )
          }
          footer={
            <button type="button" class="btn btn-ink btn-block btn-lg" onClick={() => setOpen(null)}>
              {t("timeDone")}
            </button>
          }
          onClose={() => setOpen(null)}
        />
      )}
      {open?.kind === "setTime" && state.settled && view.settledSlot && view.rangeOf(view.settledSlot) && (
        <SetTimeSheet
          tl={tally(view.settledSlot)}
          view={view}
          range={view.rangeOf(view.settledSlot)!}
          onSet={(span) => change({ do: "settle", slot: view.settledSlot!, from: span[0], to: span[1] })}
          onClose={() => setOpen(null)}
        />
      )}
      {open?.kind === "come" && <NameSheet first name={g.name} waiting={unsaid} tone={toneNext} busy={busy} stuck={stuck} onName={(as) => void come(as, open)} onClose={() => setOpen(null)} />}
      {open?.kind === "name" && <NameSheet first name={g.name} waiting={unsaid} tone={toneNext} busy={busy} stuck={stuck} onName={(as) => void finish(as)} onClose={() => setOpen(null)} />}
      {open?.kind === "me" && g.me && (
        <NameSheet first={false} name={g.me.name} waiting={[]} tone={toneNext} busy={busy} onName={(as) => (setOpen(null), void g.nameMe(as))} onClose={() => setOpen(null)} onMove={() => setOpen({ kind: "move" })} />
      )}
      {open?.kind === "move" && <MoveSheet link={moveLink(link, code)} host={g.host} onClose={() => setOpen(null)} />}
      {open?.kind === "moveAsk" && <MoveAskSheet here={open.here} there={open.there} onYes={() => (setOpen(null), g.switchTo(open.key, open.there))} onClose={() => setOpen(null)} />}
      {open?.kind === "say" && <SentenceSheet ctx={{ days: state.days, grain: state.grain, today: view.today }} mine={g.mine} myTimes={g.myTimes} onFill={fillFrom} onClose={() => setOpen(null)} />}
      {open?.kind === "copy" && (
        <CopySheet
          others={others}
          slots={slotsOf(state.days, state.grain, state.hours).filter((slot) => !view.over(parseSlot(slot)!.day, parseSlot(slot)!.part))}
          onCopy={(from) => {
            const times = { ...g.myTimes };
            for (const slot of Object.keys(from.answers)) {
              if (from.times[slot]) times[slot] = from.times[slot];
              else delete times[slot];
            }
            fillFrom({ answers: { ...g.mine, ...from.answers }, times });
          }}
          onClose={() => setOpen(null)}
        />
      )}
      {open?.kind === "share" && (
        <ShareSheet
          key={open.what}
          title={t(open.what === "made" ? "madeTitle" : open.what === "nudge" ? "wordsNudgeTitle" : open.what === "invite" ? "wordsInviteTitle" : "afterTell")}
          lead={open.what === "made" ? t("madeLine") : undefined}
          // (there is something to say of the one that has been, and of the next)
          which={lastBill && (open.what === "bill" || open.what === "result") ? [["result", t("tellNext")], ["bill", t("tellLast")]].map(([what, label]) => ({ label, on: open.what === what, go: () => setOpen({ kind: "share", what: what as "result" | "bill" }) })) : undefined}
          name={state.title}
          link={sending(open.what)}
          // (of a call's result the words are the point: they have the time in every place)
          whole={open.what === "roll" || open.what === "bill" || (open.what === "result" && !!call)}
          write={(tone, inLang, pick) => {
            const url = passed(sending(open.what), "friend");
            if (open.what === "roll") {
              // what I've tapped without a name yet isn't anyone's answer: the best time that counts it isn't the group's
              const best = view.answered === people.length ? (view.top[0] ?? null) : null;
              return rollText({ title: state.title, url, people: view.named, left: { names: view.waiting, n: view.left }, best, ask: !view.allIn ? "rest" : g.host ? null : "host", auto: state.auto, deadline: answerBy(inLang), call }, tone, inLang, pick);
            }
            if (open.what === "bill" && bill.slip?.sum) return billText({ title: state.title, url, ...saidOf(bill.slip, inLang) }, tone, inLang, pick);
            if (open.what === "nudge") return nudgeText({ title: state.title, url, missing: view.waiting, deadline: answerBy(inLang), auto: state.auto }, tone, inLang, pick);
            if (open.what === "result" && set && settledTally) return resultText(resultWords({ title: state.title, ...set, tally: settledTally, people, url, weather: settledWeather, starts: state.starts, missing: view.turn > 0 ? [] : view.waiting, late: view.turn > 0 ? 0 : view.left, call, weekly: state.weekly ? (view.turn > 0 ? "next" : "first") : undefined, away: awayOnce(view.usual!, state.once?.[view.turn]), skipped: view.ahead.filter(({ n, off }) => off && n < view.turn).map(({ set }) => view.say.dayOf(set.day, set.part, set.from)), ...whereSaid }), tone, inLang, pick);
            return inviteText({ title: state.title, url, days: state.days, deadline: answerBy(inLang), auto: state.auto, call, ...whereSaid }, tone, inLang, pick);
          }}
          // (its picture says when, and who's coming: that is over)
          onPicture={open.what === "bill" ? undefined : () => setOpen({ kind: "picture" })}
          onQr={() => setOpen({ kind: "qr", link: sending(open.what) })}
          onClose={() => setOpen(null)}
        />
      )}
      {open?.kind === "picture" && (
        <PictureSheet
          picture={pictureOf()}
          title={t(state.settled ? "picResult" : "picInvite")}
          alt={
            set && settledTally
              ? settledWeather
                ? t("picAltResultWx", { title: state.title, when: whenSaid + placed, who: whoSaid, weather: weatherSaid(settledWeather, lang) })
                : t("picAltResult", { title: state.title, when: whenSaid + placed, who: whoSaid })
              : t("picAltInvite", { title: state.title, days: inviteLine(state, lang) + placed })
          }
          file={`when-${state.code}-${state.settled ? "result" : "invite"}.jpg`}
          onClose={() => setOpen(null)}
        />
      )}
      {open?.kind === "qr" && <QrSheet link={open.link} activity={view.activity} onClose={() => setOpen(null)} />}
      {open?.kind === "manage" && <ManageSheet state={state} say={view.say} late={late} place={whereSaid.where ?? (view.where ? t("spotChoosing") : undefined)} onAct={(action) => void g.act(action)} onOpen={(kind) => setOpen({ kind: kind === "invited" && state.seats > 0 && state.invited.length === 0 ? "seats" : kind })} onClose={() => setOpen(null)} />}
      {open?.kind === "admin" && <AdminSheet code={code} onClose={() => setOpen(null)} />}
      {open?.kind === "person" && state.people.some((p) => p.id === open.id) && (
        <PersonSheet
          person={people.find((p) => p.id === open.id)!}
          tone={view.tones.get(open.id) ?? 0}
          weekly={state.weekly && !view.begun ? weeklyOf(open.id) : undefined}
          onAct={(action) => (setOpen(null), void g.act(action))}
          onFill={(id) => void fillFor({ id })}
          onOnly={() => (setOpen(null), setOnly(new Set([open.id])), setTimeout(() => document.querySelector(".all")?.scrollIntoView({ block: "start", behavior: still() ? "auto" : "smooth" }), 80))}
          onClose={() => setOpen(null)}
        />
      )}
      {open?.kind === "proxy" && (
        // (where it is every week, the days there were to choose from are behind it: they come every week, or are put down as not coming to one)
        <ProxySheet people={people} weekly={!!state.weekly} onStart={(name) => (state.weekly ? (setOpen(null), void g.act({ do: "proxy", name, answers: { [view.settledSlot!]: 2 }, ...((had) => (had ? { id: had.id } : {}))(people.find((p) => p.proxy && sameName(p.name, name))) }).then((ok) => ok && toTicket())) : void fillFor(people.find((p) => p.proxy && sameName(p.name, name)) ?? { name }))} onClose={() => setOpen(null)} />
      )}
      {open?.kind === "claim" && <ClaimSheet code={code} onDone={() => (setOpen(null), g.becomeHost(), say("claimOk"))} onClose={() => setOpen(null)} />}
      {open?.kind === "invited" && <InvitedSheet invited={state.invited} crews={crews().filter((c) => c.code !== code)} onSave={(list) => void whoComes({ invited: list })} onSeats={() => setOpen({ kind: "seats" })} onClose={() => setOpen(null)} />}
      {open?.kind === "seats" && <SeatsSheet seats={state.seats} answered={view.answered} onSet={(n) => void whoComes({ seats: n })} onNames={() => setOpen({ kind: "invited" })} onClose={() => setOpen(null)} />}
      {open?.kind === "deadline" && (
        <DeadlineSheet state={state} say={view.say} onSet={(at) => void answersBy(at)} onClear={() => (setOpen(null), void g.act({ do: "edit", deadline: null }))} onClose={() => setOpen(null)} />
      )}
      {open?.kind === "starts" && window && (
        <StartSheet
          time={(minutes) => view.say.clock(state.settled!.day, minutes)}
          window={window}
          asked={state.starts}
          onSend={(times) => change({ do: "starts", times }, () => say("startAsked", undefined, { label: t("afterTell"), run: () => (setToast(null), setOpen({ kind: "share", what: "result" })) }, 8000))}
          onStop={() => (setOpen(null), void g.act({ do: "starts", times: [] }))}
          onClose={() => setOpen(null)}
        />
      )}
      {open?.kind === "spot" && (
        <SpotSheet
          now={spot && isNamed(spot) ? spot : null}
          onTicket={!!state.settled}
          weekly={state.weekly}
          usual={view.whereOnce && !!state.spot}
          // (back to the table there is, to choose something else)
          eat={spot && !isNamed(spot) && view.where ? tableLink(code, spot.table) : eatFrom(view)}
          onSave={putSpot}
          onClear={spot ? () => putSpot(null) : undefined}
          onClose={() => setOpen(null)}
        />
      )}
      {open?.kind === "clock" && <ClockSheet state={state} own={own} at={zone} onPick={(tz) => (setClockAt(tz), setOpen(null))} onClose={() => setOpen(null)} />}
      <Toast text={toast?.text ?? null} action={toast?.go} low={showTicket && !wide && (coming || view.past)} />
    </div>
  );
}
