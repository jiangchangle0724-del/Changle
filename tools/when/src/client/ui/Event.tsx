// A gathering's page. One grid does two jobs, with a switch above it: "my times" (a tap marks a
// slot free, could-move-things, or not) and "everyone" (how many are free in each slot; a tap shows
// who). Under it the best three with their reasons, and who's in. The host's phone also sets the
// time, marks who must be there, and removes a duplicate row.
import { MessageCircle, Pointer } from "lucide-preact";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { BASE } from "../../base";
import { addDays, allFree, atTime, best, crewOf, dateLabel, dayLabel, dayNotes, deadlineAt, deadlineDays, deadlineLabel, hoursLabel, INVITED_MAX, inviteText, missing, nextAnswer, nudgeText, parseSlot, partHeading, partHeadingShort, partLabel, partRange, partsOf, quickFill, quickSlots, reason, sameName, shortDate, slotKey, slotLabel, slotsOf, spanLabel, splitNames, startWindow, tally, vancouverDay, vancouverMinutes, weatherAt, weekday, weekdayLabel, whenLabel, withNames } from "../../engine";
import { applyReading, heardLine, readSentence } from "../../engine";
import type { Answers, Day, EventState, Here, Lang, Part, Person, Quick, SentenceContext, SlotKey, Span, Times, Weather } from "../../engine";
import type { Tally } from "../../engine";
import type { HostAction } from "../../room/event";
import type { Snapshot } from "../../room/protocol";
import { adoptKey, api, ApiFail, crews, forget, moveLink, recents, remember, rememberCrew, savedName, saveName, storedKey, type Crew, type Recent } from "../api";
import emptyArt from "../art/empty.webp";
import { t, type Key } from "../i18n";
import { watch } from "../live";
import { After } from "./After";
import { AddToCalendar } from "./Calendar";
import { CopyButton, glued, IconCheck, IconClock, IconClose, IconCopy, IconPicture, IconQr, IconStar, IconWave, Keep, Qr, Sheet, Toast, TopBar, useLang } from "./common";
import { Glance, GLANCE_FROM } from "./Glance";
import { HereLine, useFinished } from "./Here";
import { MovingList, tokenMs } from "./Moving";
import { PictureSheet, daysLine, inviteLine, invitePicture } from "./Picture";
import { field, minutesOf, TimeSheet } from "./Times";
import { StartPoll, StartSheet } from "./Start";
import { useForecast, WeatherCredit, WeatherLine } from "./Weather";
import { Words } from "./Words";

type Open =
  | { kind: "slot"; slot: SlotKey }
  | { kind: "time"; slot: SlotKey }
  | { kind: "setTime" }
  | { kind: "person"; id: string }
  | { kind: "move" }
  | { kind: "copy" }
  | { kind: "say" }
  | { kind: "moveAsk"; key: string; here: string; there: string }
  | { kind: "claim" }
  | { kind: "qr" }
  | { kind: "invite" }
  | { kind: "created"; adminCode: string }
  | { kind: "words"; words: "invite" | "nudge" }
  | { kind: "invited" }
  | { kind: "deadline" }
  | { kind: "proxy" }
  | { kind: "starts" }
  | null;
type SaveState = "idle" | "saving" | "saved" | "failed";

const SAVE_AFTER_MS = 450;
const RETRY_SAVE_MS = 3000;
/** How long "undo" stays up after a quick fill. */
const UNDO_MS = 6000;
/** How long "set its time" stays up after a slot is tapped. */
const TAPPED_MS = 5000;
/** 拖着涂: how long a finger holds still on a slot before a drag paints instead of scrolling. */
const HOLD_MS = 280;
/** 拖着涂: how far a finger may wander while holding, in pixels, and still be holding. */
const HOLD_SLOP = 8;
/** 拖着涂: how near the top or bottom of the window a drag scrolls the page, in pixels. */
const EDGE = 56;
/** How long a slot someone else just changed shows it (a ring, and their name on the first of theirs). */
const PING_MS = 2400;
/** One slot someone else just changed, while the page shows it. `n` restarts its ring when it changes again. */
type Ping = { id: string; name: string; up: boolean; tag: boolean; n: number };
/** A fill of many slots lights them one after another: this much later each step from the top left, up to the last. */
const WAVE_STEP_MS = 24;
const WAVE_LAST_MS = 480;
/**
 * 拖着涂 (When2meet, Crab Fit and Timeful let people drag over many slots): a press on a slot of
 * "fill in" that moves on to others paints the rectangle from it to where it is now, everything in
 * it becoming what a tap makes of the first. A mouse paints at once; a finger first holds still for
 * HOLD_MS, so a swipe still scrolls the page.
 */
type Paint = {
  pointer: number;
  touch: boolean;
  from: SlotKey;
  to: SlotKey;
  brush: Answers[string] | undefined;
  /** painting (a finger held still long enough, or any mouse press) */
  armed: boolean;
  /** has been over another slot than the first */
  moved: boolean;
  x0: number;
  y0: number;
  x: number;
  y: number;
};
/** My row as this phone has it: my answers, and the part of a slot I gave where it isn't all of it. */
type Row = { answers: Answers; times: Times };
const same = (a: Row, b: Row) => {
  const keys = Object.keys(a.answers);
  const spans = Object.keys(a.times);
  return (
    keys.length === Object.keys(b.answers).length &&
    keys.every((key) => a.answers[key] === b.answers[key]) &&
    spans.length === Object.keys(b.times).length &&
    spans.every((key) => a.times[key][0] === b.times[key]?.[0] && a.times[key][1] === b.times[key]?.[1])
  );
};
/** Times only for slots that are answered. */
const keepTimes = (answers: Answers, times: Times): Times => Object.fromEntries(Object.entries(times).filter(([slot]) => answers[slot] !== undefined));
/**
 * How lit a slot is on "everyone", 0 to 4: its count against the most any slot has, as Crab Fit's
 * heatmap runs from the fewest to the most (2026-11-29). The slots most people can make are the
 * brightest even when few can; the number on each says how many. Nobody is 0, any one free person
 * at least 1.
 */
const heat = (yes: number, most: number) => (yes === 0 || most === 0 ? 0 : Math.max(1, Math.ceil((yes / most) * 4)));

/** Above a day in the grid: its holidays, its festivals and its long weekend, when it has any. */
function DayNotes({ day, days, lang }: { day: Day; days: readonly Day[]; lang: Lang }) {
  const notes = dayNotes(day, days, lang);
  if (notes.length === 0) return null;
  return (
    <p class="grid-note">
      {notes.map((note, i) => (
        <span key={i} data-kind={note.kind}>
          {i > 0 && " · "}
          {note.text}
        </span>
      ))}
    </p>
  );
}

/** `moving`: a key someone's own "edit on another phone" link brought (换手机也能改). */
export function EventPage({ code, moving = null }: { code: string; moving?: string | null }) {
  const lang = useLang();
  const link = `${location.origin}${BASE}/${code}`;
  // 换手机也能改: with no key of its own for the gathering, this phone takes the one the link brought
  // before it asks anything; one it had already is weighed once the page has looked (below)
  const [arrived] = useState(() => {
    if (!moving) return null;
    const own = storedKey(code);
    if (own === null || own === moving) adoptKey(code, moving);
    return { key: moving, taken: own === null || own === moving };
  });
  // which key the page looks and listens with: a key taken later opens the live line again
  const [keyTurn, setKeyTurn] = useState(0);
  const [snap, setSnap] = useState<Snapshot | null>(null);
  // who else has the page open: the newest the page was told, by the server's clock
  const [here, setHere] = useState<Here | null>(null);
  const takeHere = (fresh: Here) => setHere((before) => (before && before.at > fresh.at ? before : fresh));
  const [gone, setGone] = useState(false);
  /** false after a request couldn't reach the server at all, until one does */
  const [reach, setReach] = useState(true);
  const [name, setName] = useState(savedName);
  const [naming, setNaming] = useState(false);
  const [draft, setDraft] = useState<Row | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [mode, setMode] = useState<"fill" | "all">("fill");
  const [open, setOpen] = useState<Open>(null);
  const [toast, setToast] = useState<string | null>(null);
  // the slots a quick fill said "free" for and nobody has tapped since: one tap takes such a slot back
  const [quick, setQuick] = useState<ReadonlySet<SlotKey>>(() => new Set());
  // what the last quick fill replaced, while it can still be taken back
  const [undo, setUndo] = useState<{ row: Row; quick: ReadonlySet<SlotKey>; said: Key; vars?: Record<string, number> } | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout>>();
  // by the period: tapping a slot opens its time to the minute instead of going round
  const [minuteMode, setMinuteMode] = useState(false);
  // 只看几个人 (as Timeful and Crab Fit let people look at some of the people): in "everyone", the
  // grid counts only the people picked; null while nobody asked, empty while they're picking
  const [only, setOnly] = useState<ReadonlySet<string> | null>(null);
  // the slot just tapped, while "set its time" is offered for it
  const [tapped, setTapped] = useState<SlotKey | null>(null);
  const tappedTimer = useRef<ReturnType<typeof setTimeout>>();
  // 拖着涂: the press painting now (also in a ref, for the listeners on the window), and the click
  // a painting press ends with, which mustn't tap its slot again
  const [paint, setPaint] = useState<Paint | null>(null);
  const painting = useRef<Paint | null>(null);
  const holdTimer = useRef<ReturnType<typeof setTimeout>>();
  const edgeFrame = useRef(0);
  const noClickUntil = useRef(0);
  const gridRef = useRef<HTMLDivElement | null>(null);
  // a finger that is painting doesn't scroll the page (it can't be stopped once it has): the grid
  // listens for that itself, whenever it is (re)drawn
  const holdStill = useRef((e: TouchEvent) => void (painting.current?.armed && e.preventDefault())).current;
  const gridEl = useCallback((el: HTMLDivElement | null) => {
    if (gridRef.current === el) return;
    gridRef.current?.removeEventListener("touchmove", holdStill);
    if (gridRef.current) gridSight.current?.unobserve(gridRef.current);
    el?.addEventListener("touchmove", holdStill, { passive: false });
    if (el) gridSight.current?.observe(el);
    gridRef.current = el;
  }, []);
  // 多人实时: the slots others just changed, with who; the time this phone just set, flying up from
  // where it was tapped; the time someone else just set, lit for a moment
  const pings = useRef<ReadonlyMap<SlotKey, Ping>>(new Map());
  const pingsFor = useRef<number | null>(null);
  const [, setPingsGone] = useState(0);
  const pingTimer = useRef<ReturnType<typeof setTimeout>>();
  const pingCount = useRef(0);
  const lastPeople = useRef<readonly Person[] | null>(null);
  const flight = useRef<{ slot: SlotKey; from: DOMRect } | null>(null);
  const lastSet = useRef<SlotKey | null | undefined>(undefined);
  // what was in the middle of the window when a time set elsewhere came in, and where: the card
  // coming in above it mustn't push it away (not every browser keeps the view still by itself)
  const keepView = useRef<{ key: SlotKey; el: Element; top: number } | null>(null);
  const [justSet, setJustSet] = useState<SlotKey | null>(null);
  // 教一下: the first lesson in dragging, shown once per phone (which slots, how many of them lit so
  // far, and where the hand goes from and to, inside the grid)
  const [lesson, setLesson] = useState<{ slots: SlotKey[]; lit: number; tip: { y: number; below: boolean }; from: { x: number; y: number }; to: { x: number; y: number } } | null>(null);
  const hand = useRef<HTMLElement | null>(null);
  // 一眼看全部日子: the day just gone to from the calendar, lit for a moment
  const [flash, setFlash] = useState<Day | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout>>();
  // a fill of many slots at once: when each of them lights up, from the top left
  const [wave, setWave] = useState<ReadonlyMap<SlotKey, number> | null>(null);
  const waveTimer = useRef<ReturnType<typeof setTimeout>>();
  const [nudge, setNudge] = useState(false);
  const nameField = useRef<HTMLInputElement>(null);
  const fillPanel = useRef<HTMLElement | null>(null);
  // 底部的最佳时间: the best time so far stays at the bottom of the window once the grid reaches into
  // the top 60% of it (scrolled to, not just peeking in at the bottom, where the dock would cover
  // its first row), until the best three come into view; it changes as anyone answers, this
  // phone's own taps included
  const bestPanel = useRef<HTMLElement | null>(null);
  const seen = useRef({ grid: false, best: false });
  const [docked, setDocked] = useState(false);
  // the grid has been scrolled to (the top 60% of the window): the dock, and the first lesson, wait for it
  const [gridSeen, setGridSeen] = useState(false);
  const gridSight = useRef<IntersectionObserver | null>(null);
  const bestSight = useRef<IntersectionObserver | null>(null);
  if (!gridSight.current && typeof IntersectionObserver === "function") {
    const judge = () => (setDocked(seen.current.grid && !seen.current.best), setGridSeen(seen.current.grid));
    gridSight.current = new IntersectionObserver((entries) => ((seen.current.grid = entries[entries.length - 1].isIntersecting), judge()), { rootMargin: "0px 0px -40% 0px" });
    bestSight.current = new IntersectionObserver((entries) => ((seen.current.best = entries[entries.length - 1].isIntersecting), judge()));
  }
  useEffect(() => () => (gridSight.current?.disconnect(), bestSight.current?.disconnect()), []);
  const bestPanelEl = useCallback((el: HTMLElement | null) => {
    if (bestPanel.current === el) return;
    if (bestPanel.current) bestSight.current?.unobserve(bestPanel.current);
    if (el) bestSight.current?.observe(el);
    bestPanel.current = el;
  }, []);
  // a host filling in for someone (代填): the grid then fills in that row, not this phone's own
  const [proxy, setProxy] = useState<{ id: string } | null>(null);
  // whose row the draft is: a draft always goes to the row it was made for
  const draftFor = useRef<string | null>(null);

  // the latest of everything, for the timers and callbacks that outlive a render
  const now = useRef({ snap, draft, name, proxy });
  now.current = { snap, draft, name, proxy };
  const saveTimer = useRef<ReturnType<typeof setTimeout>>();
  const saving = useRef(false);
  const firstLook = useRef(true);
  // A count on "everyone" that changes while the page is open rolls in from the way it went, as
  // Rallly's scores do: what each slot showed last, and which way it went then (kept while the
  // number stays, so a render in between doesn't cut the roll short).
  const shownCounts = useRef(new Map<SlotKey, { n: number; roll?: "up" | "down" }>());
  const nextCounts = useRef<Map<SlotKey, { n: number; roll?: "up" | "down" }> | null>(null);
  useEffect(() => {
    if (nextCounts.current) shownCounts.current = nextCounts.current;
    nextCounts.current = null;
  });
  // Names that join while the page is open rise into "who's in", as Timeful's list moves (the ones
  // there when it opened just stand there).
  const firstNames = useRef<ReadonlySet<string> | null>(null);
  // On a computer, the mouse resting on a slot of "everyone" shows who is free there beside it, as
  // Crab Fit and When2meet do (phones tap for the same list). Where it is, and gone on a scroll.
  const [canHover] = useState(() => typeof matchMedia === "function" && matchMedia("(hover: hover) and (pointer: fine)").matches);
  const [hovered, setHovered] = useState<{ slot: SlotKey; x: number; top: number; bottom: number } | null>(null);
  useEffect(() => {
    if (!hovered) return;
    const away = () => setHovered(null);
    addEventListener("scroll", away, { passive: true });
    return () => removeEventListener("scroll", away);
  }, [hovered]);
  // still opening after 2 seconds: the page says the network is slow (the site's rule for loading)
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (snap) return;
    const timer = setTimeout(() => setSlow(true), 2000);
    return () => clearTimeout(timer);
  }, [snap === null]);
  // the first look with a key a link brought says whose row this phone edits now
  const welcome = useRef(arrived?.taken ?? false);

  const say = (key: Key, vars?: Record<string, string | number>) => {
    setToast(t(key, vars));
    setTimeout(() => setToast(null), 2600);
  };

  /** Take a state of the gathering, never an older one than the page already has. */
  const take = (state: EventState, more: Partial<Pick<Snapshot, "host" | "me">> = {}) =>
    setSnap((before) => (before ? { ...before, ...more, state: state.v >= before.state.v ? state : before.state } : before));

  const refresh = () =>
    api.get(code).then(
      (fresh) => {
        setReach(true);
        // An answer older than what the page has was on its way while something newer arrived
        // (this phone's name being saved, say): it takes nothing back. Not the gathering, not
        // "this row is yours", not "you manage this".
        setSnap((before) => (before && fresh.state.v < before.state.v ? { ...fresh, state: before.state, host: fresh.host || before.host, me: fresh.me ?? before.me } : fresh));
        if (fresh.here) takeHere(fresh.here);
        remember({ code, title: fresh.state.title, mine: fresh.host, at: Date.now(), days: fresh.state.days, grain: fresh.state.grain });
        if (firstLook.current) {
          firstLook.current = false;
          const mine = fresh.me && fresh.state.people.find((p) => p.id === fresh.me);
          if (mine) setName(mine.name);
          // someone coming back to look, or a time already set: show everyone first
          if (fresh.state.settled || (mine && Object.keys(mine.answers).length > 0)) setMode("all");
          if (welcome.current) {
            welcome.current = false;
            if (mine) say("moveDone", { name: mine.name });
            else say("moveNone");
          }
        }
      },
      (error) => {
        if (error instanceof ApiFail && error.status === 404) {
          forget(code);
          setGone(true);
        } else if (error instanceof ApiFail && error.code === "network") setReach(false);
      },
    );

  useEffect(() => {
    void refresh();
    try {
      const adminCode = sessionStorage.getItem(`when.fresh.${code}`);
      if (adminCode) {
        sessionStorage.removeItem(`when.fresh.${code}`);
        setOpen({ kind: "created", adminCode });
      }
    } catch {
      // private mode
    }
    return watch(code, { state: (state) => take(state), here: takeHere, gone: () => setGone(true), live: () => undefined, refresh: () => void refresh() });
  }, [code, keyTurn]);

  /** 换手机也能改: this phone edits the row of the key a link brought from now on (the page looks again, and its live line opens with that key). */
  const switchTo = (key: string, name: string) => {
    adoptKey(code, key);
    setDraft(null);
    setProxy(null);
    firstLook.current = true;
    setKeyTurn((n) => n + 1);
    say("moveDone", { name });
  };

  // A link brought a key and this phone had one of its own: the gathering as the link's key sees it
  // decides. Nobody's row in it: nothing changes. This phone runs the gathering and the link's key
  // doesn't: it keeps its own. This phone has no row of its own: it takes the link's. Both have a
  // row: it asks.
  const weighed = useRef(false);
  useEffect(() => {
    if (!snap || !arrived || arrived.taken || weighed.current) return;
    weighed.current = true;
    const ours = snap.me ? snap.state.people.find((p) => p.id === snap.me) : undefined;
    api.peek(code, arrived.key).then(
      (there) => {
        const theirs = there.me ? there.state.people.find((p) => p.id === there.me) : undefined;
        if (!theirs) return say("moveNone");
        if (snap.host && !there.host) return say("moveHostKeep");
        if (!ours) return switchTo(arrived.key, theirs.name);
        setOpen({ kind: "moveAsk", key: arrived.key, here: ours.name, there: theirs.name });
      },
      () => say("failed"),
    );
  }, [snap]);

  // the deadline passing changes the page (who's still to answer is marked): look again then
  const deadline = snap?.state.deadline ?? null;
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (deadline === null) return;
    const wait = deadline - Date.now();
    if (wait <= 0) return;
    // a timer can wait about 24 days at most; a later deadline is looked at again then
    const timer = setTimeout(() => setTick((n) => n + 1), Math.min(wait + 100, 2 ** 31 - 1));
    return () => clearTimeout(timer);
  }, [deadline, tick]);

  // the row being filled in for someone is gone (another host removed it): back to this phone's own
  useEffect(() => {
    if (proxy && snap && !snap.state.people.some((p) => p.id === proxy.id)) {
      setProxy(null);
      setDraft(null);
    }
  }, [snap, proxy]);

  // ---------- saving my row ----------
  async function flush() {
    clearTimeout(saveTimer.current);
    if (saving.current) return;
    const { snap: at, draft: row, name: typed, proxy: filling } = now.current;
    const target = row ? draftFor.current : (filling?.id ?? null);
    if (target) return void flushFor(target, row);
    const mine = at?.me ? at.state.people.find((p) => p.id === at.me) : undefined;
    const sending: Row = row ?? { answers: mine?.answers ?? {}, times: mine?.times ?? {} };
    const as = typed.trim();
    if (!at || !as) return;
    saving.current = true;
    setSaveState("saving");
    try {
      const saved = await api.save(code, { id: at.me ?? undefined, name: as, answers: sending.answers, times: sending.times });
      saveName(as);
      setReach(true);
      take(saved.state, { me: saved.id });
      saving.current = false;
      // taps made while this was on its way go out next
      if (now.current.draft && !same(now.current.draft, sending)) return void flush();
      setDraft(null);
      setSaveState("saved");
    } catch (error) {
      saving.current = false;
      const why = error instanceof ApiFail ? error.code : "network";
      if (why === "full") return setSaveState("idle"), say("full");
      if (why === "notfound" || why === "gone") return setGone(true);
      if (why === "network") setReach(false);
      setSaveState("failed");
      saveTimer.current = setTimeout(() => void flush(), RETRY_SAVE_MS);
    }
  }
  /** Save the row being filled in for someone: its name as it is, the answers as tapped. */
  async function flushFor(id: string, row: Row | null) {
    const was = now.current.snap?.state.people.find((p) => p.id === id);
    if (!was) return void setDraft(null);
    const sending: Row = row ?? { answers: was.answers, times: was.times ?? {} };
    saving.current = true;
    setSaveState("saving");
    try {
      const done = await api.host(code, { do: "proxy", id, name: was.name, answers: sending.answers, times: sending.times });
      setReach(true);
      take(done.state);
      saving.current = false;
      if (now.current.draft && !same(now.current.draft, sending)) return void flush();
      setDraft(null);
      setSaveState("saved");
    } catch (error) {
      saving.current = false;
      const why = error instanceof ApiFail ? error.code : "network";
      if (why === "notfound" || why === "gone") return setGone(true);
      // the row went, or this phone stopped being a host: back to its own row
      if (why === "bad" || why === "forbidden") return (setDraft(null), setProxy(null), setSaveState("idle"), say("failed"));
      if (why === "network") setReach(false);
      setSaveState("failed");
      saveTimer.current = setTimeout(() => void flush(), RETRY_SAVE_MS);
    }
  }
  /** Everything tapped is saved, or couldn't be for now: true when nothing is left to send. */
  async function saveAll(): Promise<boolean> {
    for (let i = 0; i < 40 && (saving.current || now.current.draft); i++) {
      if (saving.current) await new Promise((done) => setTimeout(done, 100));
      else {
        await flush();
        if (now.current.draft && !saving.current) break;
      }
    }
    return !saving.current && !now.current.draft;
  }
  const saveSoon = () => {
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => void flush(), SAVE_AFTER_MS);
  };
  useEffect(() => () => (clearTimeout(saveTimer.current), clearTimeout(undoTimer.current), clearTimeout(tappedTimer.current), clearTimeout(waveTimer.current), clearTimeout(pingTimer.current)), []);
  // one of the others has just filled in: the line at the top says so for a moment
  const done = useFinished(snap?.state.people, [snap?.me, proxy?.id]);
  // Vancouver's forecast, when any of the days asked about is in the coming week
  const forecast = useForecast(snap?.state.days);
  // a host's phone keeps who this gathering's people are, to ask them again next time (同一帮人再约)
  useEffect(() => {
    if (!snap?.host) return;
    const self = snap.state.people.find((p) => p.id === snap.me)?.name ?? null;
    rememberCrew({ code, title: snap.state.title, names: crewOf(snap.state.invited, snap.state.people, self), at: Date.now() });
  }, [snap?.host, snap?.state.v]);

  // 多人实时 (as people see each other in a shared document): a new state from the live line, and
  // someone else's answers in it changed. Each slot they changed shows a ring for a moment, and the
  // first of each person's carries their name. This phone's own row, and one it fills in for
  // someone, show nothing: the person tapping knows. Worked out as the page draws the new state, so
  // it costs no second drawing; only taking the rings away again does.
  if (snap && pingsFor.current !== snap.state.v) {
    pingsFor.current = snap.state.v;
    const now = snap.state.people;
    const before = lastPeople.current;
    lastPeople.current = now;
    const order = (slot: SlotKey) => {
      const at = parseSlot(slot);
      return at ? snap.state.days.indexOf(at.day) * 8 + partsOf(snap.state.grain).indexOf(at.part) : 0;
    };
    const showing = pings.current;
    let next: Map<SlotKey, Ping> | null = null;
    for (const p of before ? now : []) {
      if (p.id === snap.me || p.id === proxy?.id) continue;
      const was = before!.find((b) => b.id === p.id)?.answers ?? {};
      const changed = [...new Set([...Object.keys(was), ...Object.keys(p.answers)])].filter((slot) => (was[slot] ?? 0) !== (p.answers[slot] ?? 0)).sort((a, b) => order(a) - order(b));
      if (changed.length === 0) continue;
      // changes coming in one after another add up, and each person's name shows once among them
      next ??= new Map(showing);
      const named = [...showing.values()].some((x) => x.id === p.id && x.tag);
      changed.forEach((slot, i) => {
        const kept = showing.get(slot);
        next!.set(slot, { id: p.id, name: p.name, up: (p.answers[slot] ?? 0) > (was[slot] ?? 0), tag: (kept?.id === p.id && kept.tag) || (!named && i === 0), n: ++pingCount.current });
      });
    }
    if (next) {
      pings.current = next;
      clearTimeout(pingTimer.current);
      pingTimer.current = setTimeout(() => {
        pings.current = new Map();
        setPingsGone((n) => n + 1);
      }, PING_MS);
    }
  }

  // 定下来: the time set from this phone flies up from the row it was tapped on into the card at the
  // top of the page, which comes into view; one set elsewhere while the page was open says so, and
  // its slot lights for a moment. A page opened on a time already set shows it, plainly.
  const setKey = snap?.state.settled ? slotKey(snap.state.settled.day, snap.state.settled.part) : null;
  if (setKey && lastSet.current === null && flight.current?.slot !== setKey && keepView.current?.key !== setKey) {
    const el = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    if (el) keepView.current = { key: setKey, el, top: el.getBoundingClientRect().top };
  }
  useLayoutEffect(() => {
    const kept = keepView.current;
    if (!kept || kept.key !== setKey) return;
    keepView.current = null;
    if (!kept.el.isConnected) return;
    const by = kept.el.getBoundingClientRect().top - kept.top;
    if (Math.abs(by) > 1) scrollBy(0, by);
  }, [setKey]);
  useEffect(() => {
    if (!snap) return;
    const now = setKey;
    const was = lastSet.current;
    lastSet.current = now;
    if (was === undefined || now === was || now === null) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mine = flight.current?.slot === now ? flight.current : null;
    flight.current = null;
    if (mine) {
      scrollTo({ top: 0 });
      const card = document.querySelector<HTMLElement>(".set");
      if (!card || still || typeof card.animate !== "function") return;
      const to = card.getBoundingClientRect();
      const took = tokenMs(card, "--dur-emphasis") || 400;
      card.animate(
        [
          {
            transformOrigin: "top left",
            transform: `translate(${mine.from.left - to.left}px, ${mine.from.top - to.top}px) scale(${mine.from.width / to.width}, ${mine.from.height / to.height})`,
            opacity: 0.5,
          },
          { transformOrigin: "top left", transform: "none", opacity: 1 },
        ],
        { duration: took, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
      );
      return;
    }
    const set = snap.state.settled;
    if (was === null && set) {
      say("liveSet", { when: whenLabel(set.day, set.part, lang, set.from, set.to) });
      setJustSet(now);
      setTimeout(() => setJustSet(null), PING_MS);
    }
  }, [setKey, snap === null]);

  // 教一下: the first time this phone fills in, once the grid is scrolled to and the page has come to
  // rest, a hand presses the first of three slots in a row in view and drags over the other two, which
  // show what they'd become; nothing is answered. Once per phone ("when.taught"), not with less motion,
  // not over a sheet or while typing, and any tap, wheel or key stops it. (Dragging is the one way in
  // that a hint alone doesn't teach.)
  const filled = draft?.answers ?? snap?.state.people.find((p) => p.id === (proxy ? proxy.id : snap.me))?.answers ?? {};
  const newcomer = !!snap && mode === "fill" && !minuteMode && !!(proxy || name.trim()) && Object.keys(filled).length === 0;
  useEffect(() => {
    if (!gridSeen || !newcomer || !snap) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    try {
      if (localStorage.getItem("when.taught")) return;
    } catch {
      return;
    }
    const grid = gridRef.current;
    if (!grid) return;
    const beat = tokenMs(grid, "--dur-emphasis") || 400;
    const kinds = partsOf(snap.state.grain);
    const trios: SlotKey[][] =
      snap.state.grain === "day"
        ? snap.state.days.slice(0, -2).map((_, i) => snap.state.days.slice(i, i + 3).map((day) => slotKey(day, "day")))
        : snap.state.days.map((day) => kinds.slice(-3).map((part) => slotKey(day, part)));
    const boxes = (trio: SlotKey[]) => trio.map((slot) => grid.querySelector(`.cell[data-slot="${slot}"]`)?.getBoundingClientRect());
    // three across (by part of the day) say what they do under the row, clear of its headings; three
    // down (by the day) say it over the first, clear of the hand
    const across = snap.state.grain !== "day";
    const stops = ["pointerdown", "wheel", "keydown"];
    let rest: ReturnType<typeof setTimeout> | undefined;
    let steps: ReturnType<typeof setTimeout>[] = [];
    const quit = () => {
      clearTimeout(rest);
      steps.forEach(clearTimeout);
      removeEventListener("scroll", settle);
      stops.forEach((type) => removeEventListener(type, quit, true));
      setLesson(null);
    };
    const begin = () => {
      if (document.querySelector('[role="dialog"]') || document.activeElement?.matches("input, textarea")) return;
      const under = Math.max(0, grid.querySelector(".grid-heads")?.getBoundingClientRect().bottom ?? 0);
      const room = across ? { top: under + 4, bottom: innerHeight - 140 } : { top: under + 96, bottom: innerHeight - 96 };
      const slots = trios.find((trio) => boxes(trio).every((box) => box && box.top >= room.top && box.bottom <= room.bottom));
      if (!slots) return;
      try {
        localStorage.setItem("when.taught", "1");
      } catch {
        return;
      }
      removeEventListener("scroll", settle);
      const [first, , last] = boxes(slots) as DOMRect[];
      const g = grid.getBoundingClientRect();
      const centre = (box: DOMRect) => ({ x: box.left + box.width / 2 - g.left, y: box.top + box.height / 2 - g.top });
      setLesson({ slots, lit: 0, tip: across ? { y: last.bottom - g.top, below: true } : { y: first.top - g.top, below: false }, from: centre(first), to: centre(last) });
      steps = [1, 2.2, 3.4].map((at, i) => setTimeout(() => setLesson((now) => now && { ...now, lit: i + 1 }), beat * at));
      steps.push(setTimeout(quit, beat * 6.5));
      stops.forEach((type) => addEventListener(type, quit, true));
    };
    // a flick goes on scrolling after the finger lifts: wait until the page is still
    const settle = () => (clearTimeout(rest), (rest = setTimeout(begin, beat)));
    settle();
    addEventListener("scroll", settle, { passive: true });
    return quit;
  }, [gridSeen, newcomer]);
  // the hand's way: in, press, across, lift, out
  useEffect(() => {
    const el = hand.current;
    if (!lesson || !el || typeof el.animate !== "function") return;
    const [dx, dy] = [lesson.to.x - lesson.from.x, lesson.to.y - lesson.from.y];
    const beat = tokenMs(el, "--dur-emphasis") || 400;
    el.animate(
      [
        { opacity: 0, transform: "translate(0, 0) scale(1.15)" },
        { opacity: 1, transform: "translate(0, 0) scale(1.15)", offset: 0.1 },
        { opacity: 1, transform: "translate(0, 0) scale(0.9)", offset: 0.17 },
        { opacity: 1, transform: `translate(${dx}px, ${dy}px) scale(0.9)`, offset: 0.55 },
        { opacity: 1, transform: `translate(${dx}px, ${dy}px) scale(1.1)`, offset: 0.65 },
        { opacity: 1, transform: `translate(${dx}px, ${dy}px) scale(1.1)`, offset: 0.85 },
        { opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(1.1)` },
      ],
      { duration: beat * 6.5, easing: "ease-in-out", fill: "both" },
    );
  }, [lesson === null]);

  if (gone) {
    return (
      <div class="page">
        <TopBar />
        <div class="empty">
          <h1>{t("goneTitle")}</h1>
          <p>{t("goneBody")}</p>
          <a class="btn btn-primary" href={`${BASE}/`}>
            {t("goneAction")}
          </a>
        </div>
      </div>
    );
  }
  if (!snap) {
    // the page's shape while it opens, as Crab Fit and Rallly show theirs: a title, a line, the
    // buttons and the grid, all grey
    return (
      <div class="page">
        <TopBar />
        <div class="skeleton" aria-busy="true">
          <p class="sr-only" role="status">
            {t("loading")}
          </p>
          <span class="sk sk-title" />
          <span class="sk sk-line" />
          <div class="sk-row">
            <span class="sk sk-chip" />
            <span class="sk sk-chip" />
            <span class="sk sk-chip" />
          </div>
          <div class="panel">
            <span class="sk sk-line" />
            <div class="sk-grid">
              {Array.from({ length: 30 }, (_, i) => (
                <span class="sk sk-cell" key={i} />
              ))}
            </div>
          </div>
          {slow && (
            <p class="loading" role="status">
              {t("loadingSlow")}
            </p>
          )}
        </div>
      </div>
    );
  }

  const { state, host } = snap;
  const me = snap.me ? state.people.find((p) => p.id === snap.me) : undefined;
  firstNames.current ??= new Set(state.people.map((p) => p.id));
  const counts = new Map<SlotKey, { n: number; roll?: "up" | "down" }>();
  /** The count a slot shows on "everyone" and which way it just went, if it changed while the page was open. */
  const rollOf = (slot: SlotKey, n: number): "up" | "down" | undefined => {
    const before = shownCounts.current.get(slot);
    const roll = !before ? undefined : n === before.n ? before.roll : n > before.n ? "up" : "down";
    counts.set(slot, { n, roll });
    nextCounts.current = counts;
    return roll;
  };
  const joined = !!me;
  // the row the grid fills in: this phone's own, or the one a host is filling in for someone
  const proxyRow = proxy ? state.people.find((p) => p.id === proxy.id) : undefined;
  const editing = proxy ? proxyRow : me;
  const mine: Answers = draft?.answers ?? editing?.answers ?? {};
  const myTimes: Times = draft?.times ?? editing?.times ?? {};
  // everyone as shown: the row being filled in carries what was tapped, saved or not yet
  const people: Person[] = editing ? state.people.map((p) => (p.id === editing.id ? { ...p, answers: mine, times: myTimes } : p)) : state.people;
  const tallies = tally({ days: state.days, grain: state.grain, people, minPeople: state.minPeople });
  const top = best(tallies);
  const rankOf = (slot: SlotKey) => top.findIndex((x) => x.slot === slot) + 1;
  // other gatherings this phone has opened, asked the same way, with days in common: what it filled in there can come over
  const others = recents().filter((r) => r.code !== code && r.grain === state.grain && !!r.days?.some((day) => state.days.includes(day)));
  // the people the grid of "everyone" counts: some picked ones (nobody marked as a must among them, no
  // least number), or everyone; the best three always go by everyone
  const picked = mode === "all" && only ? people.filter((p) => only.has(p.id)) : [];
  const some = picked.length > 0 ? picked : null;
  const someTallies = some ? tally({ days: state.days, grain: state.grain, people: some.map((p) => ({ ...p, must: false })), minPeople: 0 }) : null;
  // the most free in any one slot, among the people the grid counts: the brightest
  const most = Math.max(0, ...(someTallies ?? tallies).map((x) => x.yes.length));
  const toggleOnly = (id: string) =>
    setOnly((was) => {
      const next = new Set(was);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const parts = partsOf(state.grain);
  // the grid names today's row "今天": where you are among the days, at a glance
  const today = vancouverDay(Date.now());
  // 一眼看全部日子: once more than two weeks are asked about, "everyone" opens with them as a calendar
  const yesOf = new Map((someTallies ?? tallies).map((x) => [x.slot, x.yes.length]));
  const glance =
    mode === "all" && state.days.length >= GLANCE_FROM
      ? state.days.map((day) => {
          const yes = Math.max(0, ...parts.map((part) => yesOf.get(slotKey(day, part)) ?? 0));
          return { day, yes, heat: heat(yes, most) };
        })
      : null;
  const goDay = (day: Day) => {
    const row = gridRef.current?.querySelector<HTMLElement>(`.grid-row[data-day="${day}"]`);
    if (!row) return;
    row.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    setFlash(day);
    clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlash(null), (tokenMs(row, "--dur-emphasis") || 400) * 4);
  };
  // 拖着涂: the slots a press is painting, once it shows (a finger that has held still, a mouse that has moved on)
  const paintedSlots = mode === "fill" && paint?.armed && (paint.moved || paint.touch) ? new Set(block(paint.from, paint.to)) : null;
  const everySlot = quickSlots({ kind: "all" }, state.days, state.grain);
  const weekendSlots = quickSlots({ kind: "weekends" }, state.days, state.grain);
  const eveningSlots = quickSlots({ kind: "evenings" }, state.days, state.grain);
  const settledSlot = state.settled ? slotKey(state.settled.day, state.settled.part) : null;
  const setOne = settledSlot ? tallies.find((x) => x.slot === settledSlot) : undefined;
  // the time that was set, counting who is free for all of it (by the period, to the minute)
  const settledTally = setOne && atTime(setOne, people, state.grain, state.settled?.from, state.settled?.to);
  /** The weather at a time, where the forecast reaches it. */
  const weatherOf = (day: Day, part: Part, from?: number, to?: number): Weather | null => weatherAt(forecast, { day, grain: state.grain, part, from, to }, Date.now());
  const settledWeather = state.settled ? weatherOf(state.settled.day, state.settled.part, state.settled.from, state.settled.to) : null;
  const topWeather = top.map((x) => weatherOf(x.day, x.part, x.meet?.from, x.meet?.to));
  /** The minutes a slot stands for, by the period; null otherwise. */
  const rangeOf = (slot: SlotKey): Span | null => {
    const at = parseSlot(slot);
    return at && partRange(state.grain, at.part);
  };
  /** The part of a slot I gave, or the whole of it. */
  const mySpan = (slot: SlotKey, range: Span): Span => (myTimes[slot] ? [myTimes[slot][0], myTimes[slot][1]] : range);
  /** What the line at the bottom says about the slot just tapped: its time, or that it's all of it. */
  const tappedLine = (slot: SlotKey): string => {
    const { day, part } = parseSlot(slot)!;
    const given = myTimes[slot];
    return given ? whenLabel(day, part, lang, given[0], given[1]) : t("timeTapped", { when: slotLabel(day, part, lang) });
  };
  /** Settle a slot: at the stretch that suits the most, by the period, when that's narrower than the whole of it. */
  const settle = (x: Tally) => {
    // where it was tapped, for it to fly up from once it's set
    const from = document.querySelector(`.best li[data-key="${x.slot}"]`)?.getBoundingClientRect();
    flight.current = from && !state.settled ? { slot: x.slot, from } : null;
    return act({ do: "settle", slot: x.slot, ...(x.meet ? { from: x.meet.from, to: x.meet.to } : {}) });
  };

  // when to answer by, and who on the host's list is still to answer
  const late = state.deadline !== null && Date.now() >= state.deadline;
  const waiting = missing(state.invited, people);
  const names = (list: readonly string[]) => list.join(lang === "zh" ? "、" : ", ");
  /** The deadline as the group messages say it, while it is still ahead. */
  const answerBy = (inLang: Lang) => (state.deadline !== null && !late ? deadlineLabel(state.deadline, inLang) : undefined);
  // nothing to offer: because nobody has answered, or because every slot people can make is ruled out
  const anyone = tallies.some((x) => x.yes.length + x.maybe.length > 0);
  const noBest: string = !anyone ? t("bestEmpty") : tallies.some((x) => x.out === "must") ? t("bestWaitMust") : t("bestFew", { n: state.minPeople });

  const act = (action: HostAction) =>
    api.host(code, action).then(
      (done) => take(done.state),
      () => say("failed"),
    );

  /** The start times asked about that suit me (几点开始). */
  const vote = (starts: number[]) =>
    api.vote(code, starts).then(
      (done) => take(done.state),
      () => say("failed"),
    );
  // when it can start, once the time is set (null where there are no minutes)
  const startsWindow = startWindow(state.grain, state.settled);

  /** Nothing is filled in before there's a name: ask for it. True when it had to. */
  function nameless(): boolean {
    if (proxy || name.trim()) return false;
    setNudge(true);
    setNaming(true);
    nameField.current?.focus();
    return true;
  }

  /** My answers are these now (and my times, for the slots still answered): show them, and save them in a moment. */
  function put(answers: Answers, times: Times = myTimes) {
    draftFor.current = proxy?.id ?? null;
    setDraft({ answers, times: keepTimes(answers, times) });
    setSaveState("saving");
    saveSoon();
  }

  const forgetUndo = () => (clearTimeout(undoTimer.current), setUndo(null));
  const forgetTapped = () => (clearTimeout(tappedTimer.current), setTapped(null));

  function tap(slot: SlotKey) {
    if (mode === "all") return setOpen({ kind: "slot", slot });
    if (nameless()) return;
    const range = rangeOf(slot);
    if (minuteMode && range) {
      // to the minute: the slot's own sheet. One not answered yet starts as free, all of it
      if (mine[slot] === undefined) put({ ...mine, [slot]: 2 });
      forgetUndo();
      return setOpen({ kind: "time", slot });
    }
    const next = { ...mine };
    const to = nextFor(slot);
    if (to) next[slot] = to;
    else delete next[slot];
    if (quick.has(slot)) setQuick(new Set([...quick].filter((x) => x !== slot)));
    forgetUndo();
    put(next);
    // by the period: a moment to set the time of what was just tapped, to the minute
    forgetTapped();
    if (range && to) {
      setTapped(slot);
      tappedTimer.current = setTimeout(() => setTapped(null), TAPPED_MS);
    }
  }

  /** What a tap makes of a slot: the next answer round; for one a quick fill gave and nobody has tapped since, "not this one". */
  function nextFor(slot: SlotKey) {
    return quick.has(slot) && mine[slot] === 2 ? undefined : nextAnswer(mine[slot]);
  }

  /** 拖着涂: every slot of the rectangle from one slot to another, along the days and the parts. */
  function block(a: SlotKey, b: SlotKey): SlotKey[] {
    const [one, two] = [parseSlot(a)!, parseSlot(b)!];
    const [d0, d1] = [state.days.indexOf(one.day), state.days.indexOf(two.day)].sort((x, y) => x - y);
    const [p0, p1] = [parts.indexOf(one.part), parts.indexOf(two.part)].sort((x, y) => x - y);
    const out: SlotKey[] = [];
    for (let d = d0; d <= d1; d++) for (let p = p0; p <= p1; p++) out.push(slotKey(state.days[d], parts[p]));
    return out;
  }

  /** Many slots at once to one answer (or none), with a moment to take it back: a drag over them. */
  function paintSlots(slots: readonly SlotKey[], brush: Answers[string] | undefined) {
    const next = { ...mine };
    for (const slot of slots) brush ? (next[slot] = brush) : delete next[slot];
    clearTimeout(undoTimer.current);
    forgetTapped();
    setUndo({ row: { answers: mine, times: myTimes }, quick, said: brush === 2 ? "paintedFree" : brush === 1 ? "paintedMaybe" : "paintedClear", vars: { n: slots.length } });
    undoTimer.current = setTimeout(() => setUndo(null), UNDO_MS);
    setQuick(new Set([...quick].filter((x) => !slots.includes(x))));
    put(next);
  }

  /** Light these slots up one after another, from the top left of the grid: many filled at once. */
  function lightUp(slots: Iterable<SlotKey>) {
    const when = new Map<SlotKey, number>();
    for (const slot of slots) {
      const at = parseSlot(slot);
      if (at) when.set(slot, Math.min(WAVE_LAST_MS, (state.days.indexOf(at.day) + parts.indexOf(at.part)) * WAVE_STEP_MS));
    }
    clearTimeout(waveTimer.current);
    setWave(when);
    waveTimer.current = setTimeout(() => setWave(null), WAVE_LAST_MS * 2 + 400);
  }

  /** 拖着涂: the slot of this grid under a point of the window, if any. */
  function slotAt(x: number, y: number): SlotKey | null {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>(".cell[data-slot]");
    return el && gridRef.current?.contains(el) ? (el.dataset.slot as SlotKey) : null;
  }

  /** 拖着涂: a press on the grid of "fill in". Answers what a click would, unless it moves on to other slots. */
  function press(e: PointerEvent) {
    if (mode !== "fill" || minuteMode || !(proxy || name.trim()) || painting.current) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const slot = (e.target as Element).closest<HTMLElement>(".cell[data-slot]")?.dataset.slot as SlotKey | undefined;
    if (!slot) return;
    const touch = e.pointerType === "touch";
    const p: Paint = { pointer: e.pointerId, touch, from: slot, to: slot, brush: nextFor(slot), armed: !touch, moved: false, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
    painting.current = p;
    const follow = () => {
      const now = painting.current;
      if (!now?.armed) return;
      const slot = slotAt(now.x, now.y);
      if (slot && slot !== now.to) {
        now.to = slot;
        now.moved ||= slot !== now.from;
        setPaint({ ...now });
      }
    };
    // near the top (under the sticky names of the periods) or the bottom of the window, the page
    // scrolls along, faster the nearer the edge
    const scrollAlong = () => {
      edgeFrame.current = 0;
      const now = painting.current;
      if (!now?.armed) return;
      const heads = gridRef.current?.querySelector(".grid-heads")?.getBoundingClientRect();
      const top = heads && heads.top <= 1 ? heads.bottom : 0;
      const by = now.y < top + EDGE ? -(top + EDGE - now.y) : now.y > innerHeight - EDGE ? now.y - (innerHeight - EDGE) : 0;
      if (by === 0) return;
      scrollBy(0, Math.max(-24, Math.min(24, Math.round(by / 3))));
      follow();
      edgeFrame.current = requestAnimationFrame(scrollAlong);
    };
    const move = (ev: PointerEvent) => {
      const now = painting.current;
      if (!now || ev.pointerId !== now.pointer) return;
      now.x = ev.clientX;
      now.y = ev.clientY;
      // a finger that moves before it has held still is scrolling
      if (!now.armed) return Math.hypot(now.x - now.x0, now.y - now.y0) > HOLD_SLOP && end(false);
      follow();
      if (!edgeFrame.current) scrollAlong();
    };
    const up = (ev: PointerEvent) => ev.pointerId === painting.current?.pointer && end(true);
    const cancel = (ev: PointerEvent) => ev.pointerId === painting.current?.pointer && end(false);
    const end = (keep: boolean) => {
      clearTimeout(holdTimer.current);
      cancelAnimationFrame(edgeFrame.current);
      edgeFrame.current = 0;
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", cancel);
      const done = painting.current;
      painting.current = null;
      setPaint(null);
      if (!keep || !done?.armed) return;
      // a mouse that never left its slot clicks it, as ever; anything else is answered here
      if (!done.moved && !done.touch) return;
      noClickUntil.current = performance.now() + 600;
      const slots = block(done.from, done.to);
      if (slots.length === 1) return tap(slots[0]);
      paintSlots(slots, done.brush);
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", cancel);
    if (touch)
      holdTimer.current = setTimeout(() => {
        const now = painting.current;
        if (!now || now.armed) return;
        now.armed = true;
        setPaint({ ...now });
        navigator.vibrate?.(8);
      }, HOLD_MS);
  }

  /** My answer to one slot, from its sheet: free, could move things, or not free (undefined). */
  function answerSlot(slot: SlotKey, answer: Answers[string] | undefined) {
    const next = { ...mine };
    if (answer) next[slot] = answer;
    else delete next[slot];
    if (quick.has(slot)) setQuick(new Set([...quick].filter((x) => x !== slot)));
    put(next);
  }

  /** The part of one slot I'm free for, from its sheet; all of it keeps no time. */
  function spanSlot(slot: SlotKey, span: Span) {
    const range = rangeOf(slot)!;
    const times = { ...myTimes };
    if (span[0] === range[0] && span[1] === range[1]) delete times[slot];
    else times[slot] = [span[0], span[1]];
    if (quick.has(slot)) setQuick(new Set([...quick].filter((x) => x !== slot)));
    put(mine, times);
  }

  /** The same answer and time for the same period on the other days I answered. */
  function sameForOthers(slot: SlotKey) {
    const { part } = parseSlot(slot)!;
    const range = rangeOf(slot)!;
    const span = mySpan(slot, range);
    const others = Object.keys(mine).filter((key) => key !== slot && parseSlot(key)?.part === part);
    const answers = { ...mine };
    const times = { ...myTimes };
    for (const key of others) {
      answers[key] = mine[slot];
      if (span[0] === range[0] && span[1] === range[1]) delete times[key];
      else times[key] = [span[0], span[1]];
    }
    put(answers, times);
    say("timeSameDone", { n: others.length });
  }

  /** A quick fill (or, with "none", clearing everything): many slots at once, and a moment to take it back. */
  function fill(which: Quick | { kind: "none" }) {
    if (nameless()) return;
    const slots = which.kind === "none" ? [] : quickSlots(which, state.days, state.grain);
    const filling = which.kind !== "none" && !allFree(mine, slots);
    const marks = new Set(which.kind === "none" ? [] : quick);
    for (const slot of slots) filling ? marks.add(slot) : marks.delete(slot);
    clearTimeout(undoTimer.current);
    // "everything" and "this whole day" leave out 凌晨: say so where there is one
    const skipped = filling && (which.kind === "all" || which.kind === "day" || which.kind === "weekends") && partsOf(state.grain).includes("dawn");
    forgetTapped();
    setUndo({ row: { answers: mine, times: myTimes }, quick, said: filling ? (skipped ? "quickFilledDawn" : "quickFilled") : "quickCleared" });
    undoTimer.current = setTimeout(() => setUndo(null), UNDO_MS);
    setQuick(marks);
    if (filling) lightUp(slots.filter((slot) => mine[slot] !== 2));
    put(which.kind === "none" ? {} : quickFill(mine, slots));
  }

  /**
   * 照别的聚会填 (as Crab Fit brings over what someone filled in for a recent event): the slots
   * marked free or could-move in another gathering are those here too, with their times; nothing
   * else changes, and it can be taken back like a quick fill.
   */
  function copyFrom(from: { answers: Answers; times: Times }) {
    const answers = { ...mine, ...from.answers };
    const times = { ...myTimes };
    for (const slot of Object.keys(from.answers)) {
      if (from.times[slot]) times[slot] = from.times[slot];
      else delete times[slot];
    }
    const marks = new Set(quick);
    for (const slot of Object.keys(from.answers)) marks.delete(slot);
    clearTimeout(undoTimer.current);
    forgetTapped();
    setUndo({ row: { answers: mine, times: myTimes }, quick, said: "copyDone" });
    undoTimer.current = setTimeout(() => setUndo(null), UNDO_MS);
    setQuick(marks);
    lightUp(Object.keys(from.answers).filter((slot) => mine[slot] !== from.answers[slot]));
    put(answers, times);
  }

  /** 一句话填: my answers as a sentence said them, all at once, and a moment to take it back. */
  function sayFill(next: { answers: Answers; times: Times }) {
    const changed = Object.keys({ ...mine, ...next.answers }).filter((slot) => mine[slot] !== next.answers[slot] || myTimes[slot]?.join() !== next.times[slot]?.join());
    clearTimeout(undoTimer.current);
    forgetTapped();
    setUndo({ row: { answers: mine, times: myTimes }, quick, said: "sayDone" });
    undoTimer.current = setTimeout(() => setUndo(null), UNDO_MS);
    setQuick(new Set([...quick].filter((slot) => !changed.includes(slot))));
    lightUp(changed.filter((slot) => next.answers[slot] && next.answers[slot] !== mine[slot]));
    put(next.answers, next.times);
  }

  function takeBack() {
    if (!undo) return;
    setQuick(undo.quick);
    put(undo.row.answers, undo.row.times);
    forgetUndo();
    forgetTapped();
  }

  /** Fill in for someone (代填): `id`, a row filled in for someone before; or a new one of `name`. */
  async function fillFor(target: { id: string } | { name: string }) {
    if (!(await saveAll())) return say("failed");
    let id = "id" in target ? target.id : null;
    if (!id) {
      try {
        const done = await api.host(code, { do: "proxy", name: (target as { name: string }).name, answers: {} });
        take(done.state);
        id = done.id ?? null;
      } catch {
        return say("failed");
      }
    }
    if (!id) return;
    setOpen(null);
    setDraft(null);
    forgetUndo();
    forgetTapped();
    setQuick(new Set());
    setMode("fill");
    setProxy({ id });
    // to the grid, once the sheet has closed: closing it steps the history back, which puts the
    // page back where it was
    let went = false;
    const go = () => {
      if (went) return;
      went = true;
      requestAnimationFrame(() => fillPanel.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
    };
    addEventListener("popstate", go, { once: true });
    setTimeout(go, 400);
  }
  /** Back to this phone's own row, once what was tapped for the other is saved. */
  async function doneFilling() {
    if (!(await saveAll())) return say("failed");
    setDraft(null);
    forgetUndo();
    forgetTapped();
    setQuick(new Set());
    setProxy(null);
  }

  function submitName(event: Event) {
    event.preventDefault();
    if (!name.trim()) return setNudge(true);
    setNudge(false);
    setNaming(false);
    void flush();
  }

  const showNameField = !proxy && (!joined || naming);
  // a row filled in for someone who has since filled in for themselves: one to remove
  const twice = host ? people.filter((p) => p.proxy && people.some((o) => !o.proxy && sameName(o.name, p.name))) : [];

  return (
    <div class="page page-event">
      <TopBar />

      <div class="event-head">
        <h1>{state.title}</h1>
        <p class="meta">
          <span>{daysLine(state, lang)}</span>
          <span>{state.people.length ? t("answered", { n: state.people.length }) : t("answeredNone")}</span>
          {state.deadline !== null && (
            <span class="meta-deadline" data-late={late ? "" : undefined}>
              {late ? t("deadlineOver") : t("deadlineMeta", { when: deadlineLabel(state.deadline, lang) })}
            </span>
          )}
        </p>
        <HereLine here={here} people={state.people} done={done} />
        <div class="row">
          <CopyButton text={link} label={t("copyLink")} />
          <button type="button" class="btn btn-quiet" onClick={() => setOpen({ kind: "qr" })}>
            <IconQr />
            {t("qr")}
          </button>
          <button type="button" class="btn btn-quiet" onClick={() => setOpen({ kind: "invite" })}>
            <IconPicture />
            {t("picInvite")}
          </button>
        </div>
      </div>

      {state.settled && settledTally && (
        <section class="set" aria-live="polite">
          <span class="set-tag">{t("settledTitle")}</span>
          <strong>
            <Keep text={whenLabel(state.settled.day, state.settled.part, lang, state.settled.from, state.settled.to)} />
          </strong>
          <p>{glued(reason(settledTally, people, lang))}</p>
          <WeatherLine as="p" weather={settledWeather} />
          {state.starts.length > 0 && (
            <StartPoll
              times={state.starts}
              people={people}
              me={me}
              host={host}
              onVote={(starts) => void vote(starts)}
              onSet={(at) => void act({ do: "start", at })}
              onChange={() => setOpen({ kind: "starts" })}
            />
          )}
          <AddToCalendar state={state} />
          {host && (
            <div class="row set-host">
              {startsWindow && state.starts.length === 0 && (
                <button type="button" class="link-btn on-gel" onClick={() => setOpen({ kind: "starts" })}>
                  {t("startOpen")}
                </button>
              )}
              {settledSlot && rangeOf(settledSlot) && (
                <button type="button" class="link-btn on-gel" onClick={() => setOpen({ kind: "setTime" })}>
                  {t("setTime")}
                </button>
              )}
              <button type="button" class="link-btn on-gel" onClick={() => act({ do: "reopen" })}>
                {t("reopen")}
              </button>
            </div>
          )}
        </section>
      )}

      {state.settled && settledTally && <After state={state} tally={settledTally} people={people} host={host} link={link} weather={settledWeather} />}

      {/* on a computer or a tablet: the grid on the left, the best three beside it, staying in view */}
      <div class="event-cols">
        <section class="panel event-main" ref={fillPanel} data-proxy={proxyRow ? "" : undefined}>
          {proxyRow ? (
            <div class="row-between proxy-bar">
              <p class="you">
                {/* the words around the name, in either language's order, with the name itself in bold */}
                {t("proxyFor", { name: "\u0000" })
                  .split("\u0000")
                  .map((words, i) => (i ? [<b key="name">{proxyRow.name}</b>, words] : words))}
              </p>
              <button type="button" class="link-btn" onClick={() => void doneFilling()}>
                {t("proxyDone")}
              </button>
            </div>
          ) : showNameField ? (
            <form class="name-form" onSubmit={submitName}>
              <label class="field">
                <span class="field-label">{t("nameLabel")}</span>
                <input
                  ref={nameField}
                  type="text"
                  value={name}
                  maxLength={16}
                  placeholder={t("namePlaceholder")}
                  autocomplete="nickname"
                  enterkeyhint="done"
                  aria-invalid={nudge && !name.trim()}
                  onInput={(event) => (setName(event.currentTarget.value), setNudge(false))}
                />
              </label>
              <button type="submit" class="btn btn-primary">
                {joined ? t("nameSave") : t("nameStart")}
              </button>
              {nudge && (
                <p class="problem" role="alert">
                  {t("nameNeeded")}
                </p>
              )}
            </form>
          ) : (
            <div class="row-between">
              <p class="you">
                {t("youAre")} <b>{me!.name}</b>
              </p>
              <span class="you-tools">
                <button type="button" class="link-btn" onClick={() => setNaming(true)}>
                  {t("rename")}
                </button>
                <button type="button" class="link-btn" onClick={() => setOpen({ kind: "move" })}>
                  {t("moveOpen")}
                </button>
              </span>
            </div>
          )}

          <div class="seg" role="group" aria-label={`${t("modeFill")} / ${t("modeAll")}`}>
            <button type="button" aria-pressed={mode === "fill"} onClick={() => setMode("fill")}>
              {t("modeFill")}
            </button>
            <button type="button" aria-pressed={mode === "all"} onClick={() => setMode("all")}>
              {t("modeAll")}
            </button>
          </div>
          <p class="hint">
            {mode === "all" && only
              ? some
                ? t("onlySome", { n: some.length })
                : t("onlyPick")
              : t(mode === "all" ? "allHint" : minuteMode && state.grain === "periods" ? "minuteHint" : state.grain !== "day" ? "fillHintRows" : "fillHint")}
          </p>
          {mode === "all" &&
            people.length >= 2 &&
            (only ? (
              <div class="only">
                <div class="quick" role="group" aria-label={t("onlyLabel")}>
                  {people.map((p) => (
                    <button type="button" key={p.id} aria-pressed={only.has(p.id)} onClick={() => toggleOnly(p.id)}>
                      {p.name}
                    </button>
                  ))}
                </div>
                <button type="button" class="link-btn" onClick={() => setOnly(null)}>
                  {t("onlyAll")}
                </button>
              </div>
            ) : (
              <button type="button" class="link-btn only-open" onClick={() => setOnly(new Set())}>
                {t("onlyOpen")}
              </button>
            ))}
          {mode === "fill" && (
            <div class="quick" role="group" aria-label={t("quickLabel")}>
              <button type="button" class="quick-say" onClick={() => !nameless() && setOpen({ kind: "say" })}>
                <MessageCircle size={18} strokeWidth={2.4} aria-hidden="true" />
                {t("sayOpen")}
              </button>
              <button type="button" aria-pressed={allFree(mine, everySlot)} onClick={() => fill({ kind: "all" })}>
                {t("quickAll")}
              </button>
              {weekendSlots.length > 0 && weekendSlots.length < everySlot.length && (
                <button type="button" aria-pressed={allFree(mine, weekendSlots)} onClick={() => fill({ kind: "weekends" })}>
                  {t("quickWeekends")}
                </button>
              )}
              {eveningSlots.length > 0 && (
                <button type="button" aria-pressed={allFree(mine, eveningSlots)} onClick={() => fill({ kind: "evenings" })}>
                  {t("quickEvenings")}
                </button>
              )}
              {state.grain === "periods" && (
                <button type="button" class="quick-minutes" aria-pressed={minuteMode} onClick={() => (setMinuteMode(!minuteMode), setTapped(null))}>
                  <IconClock />
                  {t("minuteMode")}
                </button>
              )}
              {!proxy && others.length > 0 && (
                <button type="button" class="quick-copy" onClick={() => !nameless() && setOpen({ kind: "copy" })}>
                  <IconCopy />
                  {t("copyOpen")}
                </button>
              )}
            </div>
          )}

          {glance && <Glance days={glance} best={some ? null : (parseSlot(top[0]?.slot)?.day ?? null)} today={today} lang={lang} onGo={goDay} />}

          <div
            class={`grid grid-${state.grain} grid-${mode}`}
            ref={gridEl}
            data-painting={paintedSlots ? "" : undefined}
            onPointerDown={press}
            onContextMenu={mode === "fill" ? (e) => e.preventDefault() : undefined}
          >
            {lesson && (
              <>
                <span class="lesson-tip" aria-hidden="true" data-below={lesson.tip.below ? "" : undefined} style={{ top: `${lesson.tip.y}px` }}>
                  {t("lessonPaint")}
                </span>
                <i class="lesson-hand" aria-hidden="true" ref={hand} style={{ left: `${lesson.from.x}px`, top: `${lesson.from.y}px` }}>
                  <Pointer size={30} strokeWidth={2} />
                </i>
              </>
            )}
            {state.grain !== "day" && (
              <div class="grid-row grid-heads" aria-hidden="true">
                <span />
                {parts.map((part) => {
                  const range = partRange(state.grain, part);
                  return (
                    <span key={part}>
                      {lang === "zh" ? (
                        <b>{partHeading(part, lang)}</b>
                      ) : (
                        <>
                          <b class="head-long">{partHeading(part, lang)}</b>
                          <b class="head-short">{partHeadingShort(part, lang)}</b>
                        </>
                      )}
                      {range && <small>{hoursLabel(range)}</small>}
                    </span>
                  );
                })}
              </div>
            )}
            {state.days.map((day) => (
              <div
                class="grid-row"
                key={day}
                data-day={day}
                data-weekend={weekday(day) % 6 === 0 ? "" : undefined}
                data-today={day === today ? "" : undefined}
                data-flash={day === flash ? "" : undefined}
              >
                <DayNotes day={day} days={state.days} lang={lang} />
                {mode === "fill" && state.grain !== "day" ? (
                  <button
                    type="button"
                    class="grid-date"
                    aria-label={t("quickDay", { day: dayLabel(day, lang) })}
                    aria-pressed={allFree(mine, quickSlots({ kind: "day", day }, state.days, state.grain))}
                    onClick={() => fill({ kind: "day", day })}
                  >
                    <b>{day === today ? t("todayShort") : weekdayLabel(day, lang)}</b>
                    <small>{(state.grain === "periods" ? shortDate : dateLabel)(day, lang)}</small>
                  </button>
                ) : (
                  <span class="grid-date">
                    <b>{day === today ? t("todayShort") : weekdayLabel(day, lang)}</b>
                    <small>{(state.grain === "periods" ? shortDate : dateLabel)(day, lang)}</small>
                  </span>
                )}
                {parts.map((part) => {
                  const slot = slotKey(day, part);
                  const tl = tallies.find((x) => x.slot === slot)!;
                  // what "everyone" shows here: the people picked, or everyone
                  const seen = someTallies?.find((x) => x.slot === slot) ?? tl;
                  const seenPeople = some ?? people;
                  // what the slot shows: my answer, or what a drag over it is painting
                  const painted = !!paintedSlots?.has(slot);
                  const ping = pings.current.get(slot);
                  const answer = painted ? paint!.brush : mine[slot];
                  const rank = some ? 0 : rankOf(slot);
                  const range = partRange(state.grain, part);
                  const given = mode === "fill" && answer !== undefined && range && myTimes[slot] ? mySpan(slot, range) : null;
                  const label = `${slotLabel(day, part, lang)}${given ? ` ${spanLabel(given)}` : ""}: ${mode === "fill" ? t(answer === 2 ? "legendFree" : answer === 1 ? "legendMaybe" : "legendNo") : reason(seen, seenPeople, lang)}`;
                  return (
                    <button
                      type="button"
                      key={slot}
                      class="cell"
                      data-heat={heat(seen.yes.length, most)}
                      data-mine={answer === 2 ? "yes" : answer === 1 ? "maybe" : "no"}
                      data-set={slot === settledSlot ? "" : undefined}
                      data-slot={slot}
                      data-paint={painted ? "" : undefined}
                      data-wave={wave?.has(slot) ? "" : undefined}
                      data-just-set={slot === justSet ? "" : undefined}
                      data-ghost={lesson && lesson.slots.indexOf(slot) >= 0 && lesson.slots.indexOf(slot) < lesson.lit ? "" : undefined}
                      style={wave?.has(slot) ? { "--wave": `${wave.get(slot)}ms` } : undefined}
                      aria-label={label}
                      aria-pressed={mode === "fill" ? answer !== undefined : undefined}
                      onClick={() => performance.now() > noClickUntil.current && tap(slot)}
                      onMouseEnter={
                        canHover && mode === "all"
                          ? (e) => {
                              const box = e.currentTarget.getBoundingClientRect();
                              setHovered({ slot, x: box.left + box.width / 2, top: box.top, bottom: box.bottom });
                            }
                          : undefined
                      }
                      onMouseLeave={canHover ? () => setHovered(null) : undefined}
                    >
                      {mode === "fill" ? (
                        <>
                          {answer === 2 ? <IconCheck size={22} /> : answer === 1 ? <IconWave size={22} /> : null}
                          {tl.yes.length > 0 && <small class="cell-count">{tl.yes.length}</small>}
                          {given && range && (
                            <i
                              class="cell-span"
                              style={{ "--from": `${((given[0] - range[0]) / (range[1] - range[0])) * 100}%`, "--to": `${((given[1] - range[0]) / (range[1] - range[0])) * 100}%` }}
                            />
                          )}
                        </>
                      ) : (
                        <>
                          {(() => {
                            const roll = rollOf(slot, seen.yes.length);
                            return (
                              (seen.yes.length > 0 || seen.maybe.length > 0) && (
                                <b key={seen.yes.length} data-roll={roll}>
                                  {seen.yes.length}
                                </b>
                              )
                            );
                          })()}
                          {seen.maybe.length > 0 && <small>+{seen.maybe.length}</small>}
                          {rank > 0 && <i class="cell-rank">{rank}</i>}
                        </>
                      )}
                      {ping && (
                        <i class="cell-ping" key={ping.n} data-up={ping.up ? "" : undefined} aria-hidden="true">
                          {ping.tag && <span>{ping.name}</span>}
                        </i>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          {mode === "all" && hovered && !open && <HoverCard at={hovered} tally={(someTallies ?? tallies).find((x) => x.slot === hovered.slot)} people={some ?? people} lang={lang} />}
          {mode === "fill" ? (
            <ul class="legend" aria-hidden="true">
              <li>
                <i data-mine="yes">
                  <IconCheck size={14} />
                </i>
                {t("legendFree")}
              </li>
              <li>
                <i data-mine="maybe">
                  <IconWave size={14} />
                </i>
                {t("legendMaybe")}
              </li>
              <li>
                <i data-mine="no" />
                {t("legendNo")}
              </li>
            </ul>
          ) : null}
          <div class="row-between grid-foot">
            {mode === "fill" && Object.keys(mine).length > 0 ? (
              <button type="button" class="link-btn" onClick={() => fill({ kind: "none" })}>
                {t("clearAll")}
              </button>
            ) : (
              <span />
            )}
            <p class="status" role="status" data-state={saveState === "failed" ? "failed" : !reach ? "offline" : saveState}>
              {saveState === "failed" ? t("saveFailed") : !reach ? t("offline") : saveState === "saving" ? t("saving") : saveState === "saved" ? t("saved") : ""}
            </p>
          </div>
        </section>

        <section class="panel event-best" ref={bestPanelEl}>
          <h2 class="panel-title">{t("bestTitle")}</h2>
          {top.length === 0 ? (
            <>
              {/* nobody has answered yet: the table waits for them (art/empty.webp), coming in once it has loaded */}
              {!anyone && (
                <img
                  class="best-empty"
                  onLoad={(e) => e.currentTarget.setAttribute("data-shown", "")}
                  src={emptyArt}
                  alt=""
                  width={800}
                  height={600}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                />
              )}
              <p class="hint">{noBest}</p>
            </>
          ) : (
            <MovingList class="best">
              {top.map((x, i) => (
                <li key={x.slot} data-key={x.slot} data-set={x.slot === settledSlot ? "" : undefined}>
                  <i class="best-rank" aria-hidden="true">
                    {i + 1}
                  </i>
                  <button type="button" class="best-what" onClick={() => setOpen({ kind: "slot", slot: x.slot })}>
                    <b>
                      <Keep text={whenLabel(x.day, x.part, lang, x.meet?.from, x.meet?.to)} />
                    </b>
                    <span>{glued(reason(x, people, lang))}</span>
                    <WeatherLine weather={topWeather[i]} />
                  </button>
                  {host && x.slot !== settledSlot && (
                    <button type="button" class="btn btn-primary btn-sm" onClick={() => settle(x)}>
                      {t("pick")}
                    </button>
                  )}
                </li>
              ))}
            </MovingList>
          )}
          {(settledWeather || topWeather.some(Boolean)) && <WeatherCredit />}
        </section>

        <div class="event-rest">
          {(people.length > 0 || !state.settled) && (
            <section class="panel">
              <h2 class="panel-title">{t("peopleTitle")}</h2>
              {people.length > 0 ? (
                <ul class="people">
                  {people.map((p) => {
                    const inner = (
                      <>
                        {p.must && (
                          <span class="must" title={t("must")}>
                            <IconStar />
                          </span>
                        )}
                        <b>{p.name}</b>
                        {p.id === me?.id && <small>{t("you")}</small>}
                        {p.proxy && <small>{t("proxyTag")}</small>}
                        <small>{Object.keys(p.answers).length === 1 ? t("slotsPickedOne") : t("slotsPicked", { n: Object.keys(p.answers).length })}</small>
                        {p.must && <span class="sr-only">{t("must")}</span>}
                      </>
                    );
                    return (
                      <li key={p.id} data-new={firstNames.current?.has(p.id) ? undefined : ""}>
                        {host ? (
                          <button type="button" class="person" onClick={() => setOpen({ kind: "person", id: p.id })}>
                            {inner}
                          </button>
                        ) : (
                          <span class="person">{inner}</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p class="hint">{t("answeredNone")}</p>
              )}
              {twice.map((p) => (
                <p key={p.id} class="note">
                  {t("proxyTwice", { name: p.name })}
                </p>
              ))}
              {state.invited.length > 0 &&
                (waiting.length > 0 ? (
                  <p class={late ? "note" : "hint"}>{t(late ? "missingLate" : "missingLine", { n: waiting.length, names: names(waiting) })}</p>
                ) : (
                  <p class="hint">{t("missingNone")}</p>
                ))}
              {!state.settled && (
                <div class="row">
                  <button type="button" class="btn btn-quiet btn-sm" onClick={() => setOpen({ kind: "words", words: "nudge" })}>
                    {t("wordsNudge")}
                  </button>
                  <button type="button" class="btn btn-quiet btn-sm" onClick={() => setOpen({ kind: "words", words: "invite" })}>
                    {t("wordsInvite")}
                  </button>
                </div>
              )}
            </section>
          )}

          {host ? (
            <section class="panel">
              <h2 class="panel-title">{t("hostTitle")}</h2>
              <p class="hint">{t("hostNote")}</p>
              <div class="row-between">
                <span id="min-label">{t("minPeople")}</span>
                <div class="stepper" role="group" aria-labelledby="min-label">
                  <button type="button" aria-label={t("fewer")} disabled={state.minPeople <= 1} onClick={() => act({ do: "edit", minPeople: state.minPeople - 1 })}>
                    −
                  </button>
                  <output aria-live="polite">{state.minPeople}</output>
                  <button type="button" aria-label={t("more")} disabled={state.minPeople >= 40} onClick={() => act({ do: "edit", minPeople: state.minPeople + 1 })}>
                    +
                  </button>
                </div>
              </div>
              <div class="host-row">
                <div class="row-between">
                  <span>{t("invitedTitle")}</span>
                  <button type="button" class="link-btn" onClick={() => setOpen({ kind: "invited" })}>
                    {state.invited.length ? t("change") : t("invitedWrite")}
                  </button>
                </div>
                {state.invited.length > 0 && <p class="hint">{names(state.invited)}</p>}
              </div>
              <div class="host-row">
                <div class="row-between">
                  <span>{t("deadlineTitle")}</span>
                  <button type="button" class="link-btn" onClick={() => setOpen({ kind: "deadline" })}>
                    {state.deadline !== null ? t("change") : t("deadlineSet")}
                  </button>
                </div>
                {state.deadline !== null && <p class="hint">{late ? t("deadlineOver") : deadlineLabel(state.deadline, lang)}</p>}
              </div>
              <div class="host-row">
                <div class="row-between">
                  <span>{t("proxyTitle")}</span>
                  <button type="button" class="link-btn" onClick={() => setOpen({ kind: "proxy" })}>
                    {t("proxyStart")}
                  </button>
                </div>
              </div>
            </section>
          ) : (
            <button type="button" class="link-btn center" onClick={() => setOpen({ kind: "claim" })}>
              {t("iAmHost")}
            </button>
          )}

          <p class="foot">{t("deletedOn", { day: dayLabel(vancouverDay(state.expiresAt), lang) })}</p>
        </div>
      </div>

      {open?.kind === "slot" && (
        <SlotSheet
          tl={tallies.find((x) => x.slot === open.slot)!}
          state={state}
          people={people}
          host={host}
          settled={open.slot === settledSlot}
          weather={weatherOf(parseSlot(open.slot)!.day, parseSlot(open.slot)!.part)}
          onPick={() => (setOpen(null), void settle(tallies.find((x) => x.slot === open.slot)!))}
          onClose={() => setOpen(null)}
        />
      )}
      {open?.kind === "time" && rangeOf(open.slot) && (
        <TimeSheet
          title={slotLabel(parseSlot(open.slot)!.day, parseSlot(open.slot)!.part, lang)}
          range={rangeOf(open.slot)!}
          span={mySpan(open.slot, rangeOf(open.slot)!)}
          onSpan={(span) => spanSlot(open.slot, span)}
          disabled={mine[open.slot] === undefined}
          top={
            <div class="seg seg-3" role="group" aria-label={slotLabel(parseSlot(open.slot)!.day, parseSlot(open.slot)!.part, lang)}>
              {([2, 1, undefined] as const).map((answer) => (
                <button key={String(answer)} type="button" aria-pressed={mine[open.slot] === answer} onClick={() => answerSlot(open.slot, answer)}>
                  {t(answer === 2 ? "legendFree" : answer === 1 ? "legendMaybe" : "legendNo")}
                </button>
              ))}
            </div>
          }
          bottom={
            mine[open.slot] !== undefined &&
            Object.keys(mine).some((key) => key !== open.slot && parseSlot(key)?.part === parseSlot(open.slot)!.part) && (
              <button type="button" class="link-btn" onClick={() => sameForOthers(open.slot)}>
                {t("timeSame", { part: partLabel(parseSlot(open.slot)!.part, lang) })}
              </button>
            )
          }
          footer={
            <button type="button" class="btn btn-primary btn-block" onClick={() => setOpen(null)}>
              {t("timeDone")}
            </button>
          }
          onClose={() => setOpen(null)}
        />
      )}
      {open?.kind === "setTime" && state.settled && settledSlot && rangeOf(settledSlot) && (
        <SetTimeSheet
          tl={tallies.find((x) => x.slot === settledSlot)!}
          state={state}
          people={people}
          range={rangeOf(settledSlot)!}
          onSet={(span) => (setOpen(null), void act({ do: "settle", slot: settledSlot, from: span[0], to: span[1] }))}
          onClose={() => setOpen(null)}
        />
      )}
      {open?.kind === "person" && people.some((p) => p.id === open.id) && <PersonSheet person={people.find((p) => p.id === open.id)!} onAct={(action) => (setOpen(null), void act(action))} onFill={(id) => void fillFor({ id })} onClose={() => setOpen(null)} />}
      {open?.kind === "proxy" && <ProxySheet people={people} onStart={(name) => void fillFor(people.find((p) => p.proxy && sameName(p.name, name)) ?? { name })} onClose={() => setOpen(null)} />}
      {open?.kind === "claim" && <ClaimSheet code={code} onDone={() => (setOpen(null), setSnap((before) => before && { ...before, host: true }), say("claimOk"))} onClose={() => setOpen(null)} />}
      {open?.kind === "invite" && (
        <PictureSheet picture={invitePicture(state, link, lang)} title={t("picInvite")} alt={t("picAltInvite", { title: state.title, days: inviteLine(state, lang) })} file={`when-${state.code}-invite.jpg`} onClose={() => setOpen(null)} />
      )}
      {open?.kind === "words" && (
        <Sheet title={t(open.words === "nudge" ? "wordsNudgeTitle" : "wordsInviteTitle")} onClose={() => setOpen(null)}>
          <p class="hint">{t("wordsHint")}</p>
          <Words
            write={(tone, inLang, pick) =>
              open.words === "nudge"
                ? nudgeText({ title: state.title, url: link, missing: waiting, deadline: answerBy(inLang) }, tone, inLang, pick)
                : inviteText({ title: state.title, url: link, days: state.days, deadline: answerBy(inLang) }, tone, inLang, pick)
            }
          />
        </Sheet>
      )}
      {open?.kind === "starts" && startsWindow && (
        <StartSheet
          window={startsWindow}
          asked={state.starts}
          onSend={(times) => (setOpen(null), void act({ do: "starts", times }))}
          onStop={() => (setOpen(null), void act({ do: "starts", times: [] }))}
          onClose={() => setOpen(null)}
        />
      )}
      {open?.kind === "invited" && (
        <InvitedSheet
          invited={state.invited}
          crews={crews().filter((c) => c.code !== code)}
          onSave={(list) => (setOpen(null), void act({ do: "edit", invited: list }))}
          onClose={() => setOpen(null)}
        />
      )}
      {open?.kind === "deadline" && (
        <DeadlineSheet
          state={state}
          onSet={(at) => (setOpen(null), void act({ do: "edit", deadline: at }))}
          onClear={() => (setOpen(null), void act({ do: "edit", deadline: null }))}
          onClose={() => setOpen(null)}
        />
      )}
      {open?.kind === "say" && (
        <SentenceSheet
          ctx={{ days: state.days, grain: state.grain, today: vancouverDay(Date.now()) }}
          mine={mine}
          myTimes={myTimes}
          onFill={(next) => (setOpen(null), sayFill(next))}
          onClose={() => setOpen(null)}
        />
      )}
      {open?.kind === "copy" && <CopySheet others={others} slots={slotsOf(state.days, state.grain)} onCopy={(from) => (setOpen(null), copyFrom(from))} onClose={() => setOpen(null)} />}
      {open?.kind === "move" && <MoveSheet link={moveLink(link, code)} host={host} onClose={() => setOpen(null)} />}
      {open?.kind === "moveAsk" && <MoveAskSheet here={open.here} there={open.there} onYes={() => (setOpen(null), switchTo(open.key, open.there))} onClose={() => setOpen(null)} />}
      {open?.kind === "qr" && (
        <Sheet title={t("qr")} onClose={() => setOpen(null)}>
          <Qr text={link} label={t("qr")} />
          <p class="hint center">{t("qrNote")}</p>
          <CopyButton text={link} label={t("copyLink")} />
        </Sheet>
      )}
      {open?.kind === "created" && (
        <Sheet
          title={t("createdTitle")}
          onClose={() => setOpen(null)}
          footer={
            <button type="button" class="btn btn-quiet btn-block" onClick={() => setOpen(null)}>
              {t("goFill")}
            </button>
          }
        >
          <p>{t("createdLine")}</p>
          <CopyButton text={link} label={t("copyLink")} kind="primary" />
          <div class="admin">
            <span class="field-label">{t("adminLabel")}</span>
            <output class="admin-code">{open.adminCode}</output>
            <p class="hint">{t("adminNote")}</p>
            <CopyButton text={open.adminCode} label={t("copyAdmin")} />
          </div>
        </Sheet>
      )}
      {top[0] && !state.settled && (
        <BestDock
          x={top[0]}
          people={people}
          lang={lang}
          shown={docked && !open}
          onGo={() => bestPanel.current?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
        />
      )}
      {/* "undo" and the slot just tapped belong to the grid: not over a sheet (what the page says still is) */}
      <Toast
        text={toast ?? (open ? null : undo ? t(undo.said, undo.vars) : tapped ? tappedLine(tapped) : null)}
        action={
          toast || open
            ? undefined
            : undo
              ? { label: t("undo"), run: takeBack }
              : tapped
                ? { label: t("timeAdjust"), run: () => (setTapped(null), setOpen({ kind: "time", slot: tapped })) }
                : undefined
        }
      />
    </div>
  );
}

/** People, each with the part of the slot they gave when it isn't all of it. */
function Names({ ids, people, slot }: { ids: string[]; people: Person[]; slot: SlotKey }) {
  if (!ids.length) return <p class="hint">{t("slotNobody")}</p>;
  return (
    <ul class="names">
      {ids.map((id) => {
        const p = people.find((x) => x.id === id);
        const given = p?.times?.[slot];
        return (
          p && (
            <li key={id}>
              {p.must && <IconStar />}
              {p.name}
              {given && <small class="nowrap">{spanLabel([given[0], given[1]])}</small>}
            </li>
          )
        );
      })}
    </ul>
  );
}

/** A host adjusts the time that was set, to the minute, seeing who is free for all of it. */
function SetTimeSheet({ tl, state, people, range, onSet, onClose }: { tl: Tally; state: EventState; people: Person[]; range: Span; onSet: (span: Span) => void; onClose: () => void }) {
  const lang = useLang();
  const settled = state.settled!;
  const [span, setSpan] = useState<Span>([settled.from ?? range[0], settled.to ?? range[1]]);
  return (
    <TimeSheet
      title={t("setTime")}
      hint={t("setTimeHint", { range: spanLabel(range) })}
      range={range}
      span={span}
      onSpan={setSpan}
      top={
        <>
          <p class="set-time-day">{slotLabel(settled.day, settled.part, lang)}</p>
          {tl.meet && (
            <p class="hint">
              <Keep text={t("timeMeet", { span: spanLabel([tl.meet.from, tl.meet.to]) })} />
            </p>
          )}
        </>
      }
      bottom={
        <p class="hint" aria-live="polite">
          {t("setTimeCount", { why: reason(atTime(tl, people, state.grain, span[0], span[1]), people, lang) })}
        </p>
      }
      footer={
        <button type="button" class="btn btn-primary btn-block" onClick={() => onSet(span)}>
          {t("setTimeGo")}
        </button>
      }
      onClose={onClose}
    />
  );
}

function SlotSheet({
  tl,
  state,
  people,
  host,
  settled,
  weather,
  onPick,
  onClose,
}: {
  tl: Tally;
  state: EventState;
  people: Person[];
  host: boolean;
  settled: boolean;
  weather: Weather | null;
  onPick: () => void;
  onClose: () => void;
}) {
  const lang = useLang();
  return (
    <Sheet
      title={slotLabel(tl.day, tl.part, lang)}
      onClose={onClose}
      footer={
        host && !settled ? (
          <button type="button" class="btn btn-primary btn-block" onClick={onPick}>
            {t("pick")}
          </button>
        ) : undefined
      }
    >
      <WeatherLine as="p" weather={weather} />
      {tl.out && <p class="note">{tl.out === "must" ? t("outMust") : t("outFew", { n: state.minPeople })}</p>}
      {tl.meet && (
        <p class="slot-meet">
          <Keep text={t("timeMeet", { span: spanLabel([tl.meet.from, tl.meet.to]) })} />
          <small>{reason(tl, people, lang)}</small>
        </p>
      )}
      <h3 class="list-title">
        {t("slotFree")} <small>{tl.yes.length}</small>
      </h3>
      <Names ids={tl.yes} people={people} slot={tl.slot} />
      <h3 class="list-title">
        {t("slotMaybe")} <small>{tl.maybe.length}</small>
      </h3>
      <Names ids={tl.maybe} people={people} slot={tl.slot} />
      <h3 class="list-title">
        {t("slotNo")} <small>{tl.no.length}</small>
      </h3>
      <Names ids={tl.no} people={people} slot={tl.slot} />
    </Sheet>
  );
}

function PersonSheet({ person, onAct, onFill, onClose }: { person: Person; onAct: (action: HostAction) => void; onFill: (id: string) => void; onClose: () => void }) {
  useLang();
  const [asking, setAsking] = useState(false);
  return (
    <Sheet title={person.name} onClose={onClose}>
      {person.proxy && (
        <>
          <button type="button" class="btn btn-quiet btn-block" onClick={() => onFill(person.id)}>
            {t("proxyEdit", { name: person.name })}
          </button>
          <p class="hint">{t("proxyNote")}</p>
        </>
      )}
      <button type="button" class="btn btn-quiet btn-block" aria-pressed={person.must} onClick={() => onAct({ do: "must", id: person.id, must: !person.must })}>
        <IconStar size={16} />
        {person.must ? t("unmarkMust") : t("markMust")}
      </button>
      <p class="hint">{t("mustNote")}</p>
      {asking ? (
        <div class="confirm" role="alert">
          <p>{t("removeAsk", { name: person.name })}</p>
          <div class="row">
            <button type="button" class="btn btn-danger" onClick={() => onAct({ do: "remove", id: person.id })}>
              {t("removeYes")}
            </button>
            <button type="button" class="btn btn-quiet" onClick={() => setAsking(false)}>
              {t("cancel")}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" class="link-btn danger" onClick={() => setAsking(true)}>
          {t("remove")}
        </button>
      )}
    </Sheet>
  );
}

/**
 * 换手机也能改 (the plan's "claim your row" of V2, the way Rallly's personal links and Crab Fit's
 * name-and-password do it): a link and its code carry this phone's key for the gathering to the
 * person's other phone or browser, which then edits the same row. For their eyes only: whoever
 * has it edits the row, and a host's runs the gathering too.
 */
function MoveSheet({ link, host, onClose }: { link: string; host: boolean; onClose: () => void }) {
  useLang();
  return (
    <Sheet title={t("moveTitle")} onClose={onClose}>
      <p>{t("moveHint")}</p>
      <p class="note" role="note">
        {t(host ? "moveWarnHost" : "moveWarn")}
      </p>
      <Qr text={link} label={t("moveQr")} />
      <CopyButton text={link} label={t("moveCopy")} kind="primary" />
    </Sheet>
  );
}

/**
 * 底部的最佳时间: the best time so far, at the bottom of the window while the grid is in view and
 * the best three aren't. It changes as answers come in, this phone's own taps included; when
 * everyone asked is free then, it says so and glows. A tap brings the best three into view.
 */
function BestDock({ x, people, lang, shown, onGo }: { x: Tally; people: readonly Person[]; lang: Lang; shown: boolean; onGo: () => void }) {
  const all = people.length > 1 && x.yes.length === people.length;
  const when = whenLabel(x.day, x.part, lang, x.meet?.from, x.meet?.to);
  // the page knows before it's drawn, so "undo" comes up above the dock in the same frame as it shows
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute("data-dock", shown);
    return () => document.documentElement.removeAttribute("data-dock");
  }, [shown]);
  return (
    <div class="dock" data-shown={shown ? "" : undefined} aria-hidden={shown ? undefined : "true"}>
      <button type="button" class="dock-btn" data-all={all ? "" : undefined} tabIndex={shown ? undefined : -1} aria-label={t("dockGo", { when, why: reason(x, people, lang) })} onClick={onGo}>
        <i class="dock-star" aria-hidden="true">
          <IconStar size={16} />
        </i>
        <span class="dock-text" key={x.slot}>
          <small>{t(all ? "dockAll" : "dockBest")}</small>
          <b>
            <Keep text={when} />
          </b>
        </span>
        <span class="dock-count" key={`${x.slot}:${x.yes.length}`}>
          {x.yes.length}/{people.length}
        </span>
      </button>
    </div>
  );
}

/**
 * On a computer, beside the slot of "everyone" the mouse rests on: when it is, how many can, and
 * everyone's names, the free ones lit, the could-moves outlined and the rest dimmed (Crab Fit's
 * tooltip). It takes no pointer and no screen reader: the slot's own label says the same, and a tap
 * opens the full list. Below the slot, or above it near the bottom of the window.
 */
function HoverCard({ at, tally, people, lang }: { at: { x: number; top: number; bottom: number }; tally: Tally | undefined; people: readonly Person[]; lang: Lang }) {
  if (!tally) return null;
  const above = at.bottom > innerHeight * 0.66;
  const x = Math.min(Math.max(at.x, 140), innerWidth - 140);
  return (
    <div
      class="hover-card"
      aria-hidden="true"
      data-above={above ? "" : undefined}
      style={above ? { left: `${x}px`, bottom: `${innerHeight - at.top + 8}px` } : { left: `${x}px`, top: `${at.bottom + 8}px` }}
    >
      <b>{slotLabel(tally.day, tally.part, lang)}</b>
      <small>{reason(tally, people, lang)}</small>
      {people.length > 0 && (
        <ul>
          {people.map((p) => (
            <li key={p.id} data-answer={tally.yes.includes(p.id) ? "yes" : tally.maybe.includes(p.id) ? "maybe" : "no"}>
              {p.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * 一句话填: say when you're free as you would in the group chat ("周末都行，工作日晚上可以，周三不行").
 * As it's written, the sheet says back what it understood, a line each, and how many slots that
 * makes; nothing changes until "fill it in". The chips under the field add a phrase, for a phone.
 */
function SentenceSheet({
  ctx,
  mine,
  myTimes,
  onFill,
  onClose,
}: {
  ctx: SentenceContext;
  mine: Answers;
  myTimes: Times;
  onFill: (next: { answers: Answers; times: Times }) => void;
  onClose: () => void;
}) {
  const lang = useLang();
  const [text, setText] = useState("");
  const reading = readSentence(text, ctx);
  const next = applyReading(reading, ctx, mine, myTimes);
  const count = (as: number) => Object.values(next.answers).filter((x) => x === as).length;
  const changes = Object.keys({ ...mine, ...next.answers }).some((slot) => mine[slot] !== next.answers[slot] || myTimes[slot]?.join() !== next.times[slot]?.join());
  const field = useRef<HTMLTextAreaElement>(null);
  const add = (phrase: string) => {
    const was = text.trim().replace(/[，,。.\s]+$/, "");
    setText(was ? `${was}${lang === "zh" ? "，" : ", "}${phrase}` : phrase);
    field.current?.focus();
  };
  return (
    <Sheet
      title={t("sayTitle")}
      onClose={onClose}
      footer={
        <button type="button" class="btn btn-primary btn-block" disabled={!changes} onClick={() => onFill(next)}>
          {t("sayFill")}
        </button>
      }
    >
      <p class="hint">{t("sayHint")}</p>
      <label class="field">
        <span class="sr-only">{t("sayLabel")}</span>
        <textarea ref={field} data-autofocus rows={2} maxLength={200} placeholder={t("sayExample")} value={text} onInput={(e) => setText(e.currentTarget.value)} />
      </label>
      <div class="quick say-chips" role="group" aria-label={t("sayChipsLabel")}>
        {(["sayChip1", "sayChip2", "sayChip3", "sayChip4"] as const).map((key) => (
          <button type="button" key={key} onClick={() => add(t(key))}>
            + {t(key)}
          </button>
        ))}
      </div>
      {text.trim() !== "" && (
        <div class="say-heard" role="status">
          {reading.heard.length === 0 ? (
            <p class="hint">{t("sayNothing")}</p>
          ) : (
            <>
              <ul>
                {reading.heard.map((h, i) => (
                  <li key={i} data-said={h.said}>
                    <i aria-hidden="true">{h.said === "yes" ? <IconCheck size={16} /> : h.said === "maybe" ? <IconWave size={16} /> : <IconClose size={16} />}</i>
                    <span>
                      <b>{heardLine(h, ctx, lang)}</b>
                      <small>{t(h.said === "yes" ? "legendFree" : h.said === "maybe" ? "legendMaybe" : "legendNo")}</small>
                    </span>
                  </li>
                ))}
              </ul>
              <p class="hint">{!changes ? t("saySame") : count(1) > 0 ? t("saySumMaybe", { free: count(2), maybe: count(1) }) : t("saySum", { free: count(2) })}</p>
            </>
          )}
        </div>
      )}
    </Sheet>
  );
}

/** What this phone filled in for another gathering that can come over: the slots both have, marked free or could-move there. */
type Lendable = { code: string; title: string; answers: Answers; times: Times; n: number };

/** 照别的聚会填: this phone's answers in its other gatherings with days in common, looked up when asked. */
function CopySheet({ others, slots, onCopy, onClose }: { others: Recent[]; slots: readonly SlotKey[]; onCopy: (from: Lendable) => void; onClose: () => void }) {
  useLang();
  const [found, setFound] = useState<Lendable[] | null>(null);
  useEffect(() => {
    let alive = true;
    const lend = (r: Recent) =>
      api.get(r.code).then(
        (snap): Lendable => {
          const me = snap.me ? snap.state.people.find((p) => p.id === snap.me) : undefined;
          const answers: Answers = {};
          const times: Times = {};
          for (const slot of slots) {
            const answer = me?.answers[slot];
            if (!answer) continue;
            answers[slot] = answer;
            const time = me?.times?.[slot];
            if (time) times[slot] = time;
          }
          return { code: r.code, title: snap.state.title, answers, times, n: Object.keys(answers).length };
        },
        (error) => {
          if (error instanceof ApiFail && error.status === 404) forget(r.code);
          return null;
        },
      );
    void Promise.all(others.map(lend)).then((all) => alive && setFound(all.filter((x): x is Lendable => x !== null)));
    return () => void (alive = false);
  }, []);
  return (
    <Sheet title={t("copyTitle")} onClose={onClose}>
      <p class="hint">{t("copyHint")}</p>
      {found === null ? (
        <p class="hint" role="status">
          {t("copyLoading")}
        </p>
      ) : found.some((x) => x.n > 0) ? (
        <ul class="copy-list">
          {found.map((x) => (
            <li key={x.code}>
              <button type="button" class="btn btn-quiet btn-block" disabled={x.n === 0} onClick={() => onCopy(x)}>
                <b>{x.title}</b>
                <small>{x.n === 0 ? t("copyNone") : x.n === 1 ? t("copyCountOne") : t("copyCount", { n: x.n })}</small>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p class="hint">{t("copyEmpty")}</p>
      )}
    </Sheet>
  );
}

/** A link brought someone's key to a phone with a row of its own: which row this phone edits from now on. */
function MoveAskSheet({ here, there, onYes, onClose }: { here: string; there: string; onYes: () => void; onClose: () => void }) {
  useLang();
  return (
    <Sheet title={t("moveAskTitle")} onClose={onClose}>
      <p>{t("moveAsk", { here, there })}</p>
      <button type="button" class="btn btn-primary btn-block" onClick={onYes}>
        {t("moveYes", { name: there })}
      </button>
      <button type="button" class="btn btn-quiet btn-block" onClick={onClose}>
        {t("moveNo", { name: here })}
      </button>
    </Sheet>
  );
}

/** Fill in for someone (代填): whose times. A name filled in for before goes on with that row. */
function ProxySheet({ people, onStart, onClose }: { people: Person[]; onStart: (name: string) => void; onClose: () => void }) {
  useLang();
  const [typed, setTyped] = useState("");
  const name = typed.trim();
  // someone of that name filled in for themselves: nothing to do for them
  const self = name ? people.find((p) => !p.proxy && sameName(p.name, name)) : undefined;
  const before = name ? people.find((p) => p.proxy && sameName(p.name, name)) : undefined;
  return (
    <Sheet title={t("proxyTitle")} onClose={onClose}>
      <form
        class="claim"
        onSubmit={(event) => {
          event.preventDefault();
          if (name && !self) onStart(name);
        }}
      >
        <p class="hint">{t("proxyNote")}</p>
        <label class="field">
          <span class="field-label">{t("proxyWho")}</span>
          <input data-autofocus type="text" maxLength={16} value={typed} placeholder={t("proxyPlaceholder")} enterkeyhint="go" onInput={(event) => setTyped(event.currentTarget.value)} />
        </label>
        {self && (
          <p class="problem" role="alert">
            {t("proxySelf", { name: self.name })}
          </p>
        )}
        <button type="submit" class="btn btn-primary btn-block" disabled={!name || !!self}>
          {before ? t("proxyGoOn", { name: before.name }) : t("proxyGo")}
        </button>
      </form>
    </Sheet>
  );
}

/** The host's list of who to ask, as typed: one name a line, or with 、，, between. */
function InvitedSheet({ invited, crews, onSave, onClose }: { invited: string[]; crews: Crew[]; onSave: (list: string[]) => void; onClose: () => void }) {
  useLang();
  const [text, setText] = useState(() => invited.join("\n"));
  // as the server will keep it: each name once
  const list = splitNames(text).filter((name, i, all) => all.findIndex((other) => sameName(other, name)) === i);
  const many = list.length > INVITED_MAX;
  return (
    <Sheet
      title={t("invitedTitle")}
      onClose={onClose}
      footer={
        <button type="button" class="btn btn-primary btn-block" disabled={many} onClick={() => onSave(list)}>
          {t("invitedSave")}
        </button>
      }
    >
      {crews.length > 0 && (
        <div class="field">
          <span class="field-label" id="crews-label">
            {t("crewFrom")}
          </span>
          {/* the people of a gathering hosted before, brought onto what's typed */}
          <div class="quick" role="group" aria-labelledby="crews-label">
            {crews.map((c) => (
              <button key={c.code} type="button" onClick={() => setText(withNames(splitNames(text), c.names).join("\n"))}>
                {t("crewChip", { title: c.title, n: c.names.length })}
              </button>
            ))}
          </div>
        </div>
      )}
      <label class="field">
        <span class="field-label">{t("invitedHint")}</span>
        <textarea data-autofocus rows={6} maxLength={800} value={text} placeholder={t("invitedPlaceholder")} onInput={(event) => setText(event.currentTarget.value)} />
      </label>
      <p class={many ? "problem" : "hint"} aria-live="polite">
        {many ? t("invitedTooMany", { n: INVITED_MAX }) : list.length === 1 ? t("invitedCountOne") : t("invitedCount", { n: list.length })}
      </p>
    </Sheet>
  );
}

/** When to answer by: a day from today to the last day asked about, and a time of it, in Vancouver. */
function DeadlineSheet({ state, onSet, onClear, onClose }: { state: EventState; onSet: (at: number) => void; onClear: () => void; onClose: () => void }) {
  const lang = useLang();
  const today = vancouverDay(Date.now());
  const days = deadlineDays(today, state.days);
  // the deadline there is, while it's ahead; otherwise 8 in the evening, tonight if that's a while off
  const [[day, minutes], setPick] = useState<[Day, number]>(() => {
    if (state.deadline !== null && state.deadline > Date.now()) return [vancouverDay(state.deadline), vancouverMinutes(state.deadline)];
    const evening = deadlineAt(today, 20 * 60) - Date.now() > 2 * 3_600_000 ? today : addDays(today, 1);
    return [days.includes(evening) ? evening : days[days.length - 1], 20 * 60];
  });
  const at = deadlineAt(day, minutes);
  const past = at <= Date.now();
  const typed = (event: Event) => {
    const next = minutesOf((event.currentTarget as HTMLInputElement).value);
    if (next !== null) setPick([day, next]);
  };
  return (
    <Sheet
      title={t("deadlineTitle")}
      onClose={onClose}
      footer={
        <button type="button" class="btn btn-primary btn-block" disabled={past} onClick={() => onSet(at)}>
          {t("deadlineGo")}
        </button>
      }
    >
      <p class="hint">{t("deadlineHint")}</p>
      <div class="deadline-fields">
        <label class="field">
          <span class="field-label">{t("deadlineDay")}</span>
          <select value={day} onChange={(event) => setPick([event.currentTarget.value as Day, minutes])}>
            {days.map((d) => (
              <option key={d} value={d}>
                {d === today ? t("deadlineToday", { day: dayLabel(d, lang) }) : d === addDays(today, 1) ? t("deadlineTomorrow", { day: dayLabel(d, lang) }) : dayLabel(d, lang)}
              </option>
            ))}
          </select>
        </label>
        <label class="field">
          <span class="field-label">{t("deadlineTime")}</span>
          <input type="time" step={60} value={field(minutes)} onInput={typed} onChange={typed} />
        </label>
      </div>
      {past && (
        <p class="problem" role="alert">
          {t("deadlinePast")}
        </p>
      )}
      {state.deadline !== null && (
        <button type="button" class="link-btn" onClick={onClear}>
          {t("deadlineClear")}
        </button>
      )}
    </Sheet>
  );
}

function ClaimSheet({ code, onDone, onClose }: { code: string; onDone: () => void; onClose: () => void }) {
  useLang();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Key | null>(null);
  async function submit(event: Event) {
    event.preventDefault();
    if (busy || typed.length !== 6) return;
    setBusy(true);
    setProblem(null);
    try {
      await api.claim(code, typed);
      onDone();
    } catch (error) {
      const why = error instanceof ApiFail ? error.code : "network";
      setProblem(why === "wrong" ? "claimWrong" : why === "locked" ? "claimLocked" : why === "limit" ? "claimLimit" : "failed");
      setBusy(false);
    }
  }
  return (
    <Sheet title={t("claimTitle")} onClose={onClose}>
      <form class="claim" onSubmit={submit}>
        <label class="field">
          <span class="field-label">{t("claimHint")}</span>
          <input class="code-input" data-autofocus type="text" inputMode="numeric" pattern="[0-9]*" maxLength={6} autocomplete="off" value={typed} onInput={(event) => (setTyped(event.currentTarget.value.replace(/\D/g, "").slice(0, 6)), setProblem(null))} />
        </label>
        {problem && (
          <p class="problem" role="alert">
            {t(problem)}
          </p>
        )}
        <button type="submit" class="btn btn-primary btn-block" disabled={busy || typed.length !== 6}>
          {t("claimDo")}
        </button>
      </form>
    </Sheet>
  );
}
