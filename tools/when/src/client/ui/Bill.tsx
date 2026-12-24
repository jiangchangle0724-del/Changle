// 算账, on the ticket. Once the gathering has begun, whoever paid taps it, types one amount in 两清
// (everyone who was there goes along, so nobody types a name) and comes back: a slip prints out from
// under the ticket with what it came to, who paid, and what is mine to pay or to get. Everyone in the
// ledger sees it on their own phone, and goes in from here as themselves. Once nobody owes anybody, it
// is stamped 两清.
// The ledger and its sums are 两清's: what goes across to its page is in site/src/split/table.ts, and
// what comes back to the gathering's server, in tables.ts there.
import { ChevronRight } from "lucide-preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { Ledger } from "../../../../../site/src/split/core";
import { money } from "../../../../../site/src/split/format";
import { handSeat, handTable, HELD, heldHere, SPLIT } from "../../../../../site/src/split/table";
import { billOf, billSaid, dateLabel, turnAt, type Bill, type BillSaid, type Lang, type OnTicket } from "../../engine";
import type { LedgerWay } from "../../room/protocol";
import { api, billSeen, keyFor, seenBill } from "../api";
import { landed } from "../carry";
import type { Gathering } from "../gathering";
import { getLang, t } from "../i18n";
import { leaveFor, still, useLang } from "./common";
import type { View } from "./view";

/** How often a ticket that lies open looks at the ledger again; it does each time the page comes back to the front, too. */
const LOOK_MS = 30_000;
/** As long as a ledger's name gets (site/src/split/ops.ts, LEDGER_NAME_MAX). */
const NAMED = 30;
/** After a look that came to nothing it does so sooner: at a table with hardly any signal, what one owes shouldn't be half a minute in coming. */
const AGAIN_MS = [1500, 4000, 10_000];

/** The ledger as 两清's server has it; "lost" when it is gone, or its owner has changed the key; null when nothing answered. */
async function read({ id, key }: LedgerWay): Promise<Ledger | "lost" | null> {
  try {
    const res = await fetch(`/split/api/ledgers/${id}`, { headers: { "x-split-key": key }, cache: "no-store" });
    const said = (await res.json()) as { ledger?: Ledger; error?: string };
    if (res.ok) return said.ledger?.id === id ? said.ledger : null;
    return said.error === "gone" || said.error === "key" ? "lost" : null;
  } catch {
    return null;
  }
}

/** (a ledger written by a newer 两清 than this page knows how to read says nothing here, and its way in is there all the same) */
function sumOf(ledger: Ledger, me: string): Bill | null {
  try {
    return billOf(ledger, me);
  } catch {
    return null;
  }
}

export type OnSlip = {
  /** what everyone is told: that there is one, and who put it there */
  on: OnTicket;
  /** I'm in it: the sums are mine to see, and the way in */
  mine: boolean;
  /** what it comes to; null until it is here */
  sum: Bill | null;
  nameOf: (id: string) => string;
  /** it can't be opened any more: someone in it starts another */
  lost: boolean;
  /** the ledger's own invitation, where the ticket can't let everyone in: somebody was added in 两清, or the host had filled in for them here, so no phone of theirs has a row */
  invite: string | null;
};

/**
 * The ledger on this gathering's ticket, for whoever holds this phone. `start` hands everyone who was
 * there over to 两清, `open` goes in; both leave the page.
 */
export function useBill(code: string, g: Gathering, view: View | null) {
  const on = g.state?.ledger ?? null;
  const me = g.me?.id;
  const mine = !!on && !!me && on.people.includes(me);
  const way = useRef<LedgerWay | null>(null);
  const square = useRef(false);
  const [got, setGot] = useState<{ of: string; ledger: Ledger | "lost" } | null>(null);
  // a phone that has the ledger knows what it comes to before anybody has been asked
  const [had] = useState(() => new Map<string, Ledger | null>());
  if (on && mine && !had.has(on.id)) had.set(on.id, heldHere(on.id)?.ledger ?? null);
  useEffect(() => {
    if (!on || !mine) return;
    let stopped = false;
    let again: ReturnType<typeof setTimeout> | undefined;
    const look = async (tries = 0) => {
      if (document.visibilityState === "hidden") return;
      clearTimeout(again);
      let ledger: Ledger | "lost" | null = null;
      try {
        // (what this phone opens it with, where it's in it already: its owner may have changed the key since)
        const held = heldHere(on.id);
        if (held) way.current = { id: on.id, key: held.key };
        else if (way.current?.id !== on.id) way.current = await api.ledger(code);
        ledger = await read(way.current!);
      } catch {
        // the way to it couldn't be had: as when nothing answers
      }
      if (stopped) return;
      if (ledger) setGot({ of: on.id, ledger });
      else if (tries < AGAIN_MS.length) again = setTimeout(() => void look(tries + 1), AGAIN_MS[tries]);
    };
    const back = () => void look();
    back();
    // (all square, it is only looked at again when somebody comes back to it)
    const timer = setInterval(() => void (square.current || look()), LOOK_MS);
    document.addEventListener("visibilitychange", back);
    addEventListener("pageshow", back);
    return () => {
      stopped = true;
      clearInterval(timer);
      clearTimeout(again);
      document.removeEventListener("visibilitychange", back);
      removeEventListener("pageshow", back);
    };
  }, [on?.id, mine]);

  const ledger = on && mine ? (got?.of === on.id ? got.ledger : (had.get(on.id) ?? null)) : null;
  const book = ledger && ledger !== "lost" ? ledger : null;
  const sum = book && me ? sumOf(book, me) : null;
  square.current = !!sum?.clear;
  const slip: OnSlip | null = on && {
    on,
    mine,
    sum,
    // (as the ledger calls them: the second 小王 is 小王 2 there)
    nameOf: (id) => book?.members.find((m) => m.id === id)?.name ?? g.state?.people.find((p) => p.id === id)?.name ?? "",
    lost: ledger === "lost",
    invite: book && way.current && book.members.some((m) => !g.state!.people.some((p) => p.id === m.id && !p.proxy)) ? `${location.origin}${inOf(way.current)}` : null,
  };
  return {
    slip,
    /** 算账: everyone the ticket counts, over to 两清; `last`: everyone who was at the one before it. `as` is one of them, and holds this phone. False where the browser keeps nothing for the next page. */
    start(as: string, last = false): boolean {
      const { set, coming, turn } = view!;
      const of = last && view!.last ? view!.last : { set: set!, coming, n: turn };
      // (each week has a ledger of its own, and they aren't all called the same)
      const lang = getLang();
      const date = g.state!.weekly ? ` ${dateLabel(of.set.day, lang)}` : "";
      const name = date ? `${Array.from(g.state!.title).slice(0, NAMED - date.length).join("").trim()}${date}` : g.state!.title;
      const handed = handTable({ code, key: keyFor(code), name, day: of.set.day, me: as, people: of.coming.map(({ id, name }) => ({ id, name })), lang, ...(slip?.lost && (slip.on.n ?? 0) === of.n ? { instead: true } : {}) });
      if (handed) leaveFor(SPLIT);
      return handed;
    },
    /** Into the ledger, as myself. `view`: straight to 结清, or to 记一笔 for one more expense of that day, and back here. */
    async open(view?: "settle" | "add") {
      if (!on || !me) return;
      const held = heldHere(on.id);
      if (!held && way.current?.id !== on.id) way.current = await api.ledger(code);
      handSeat({ ledger: on.id, me, lang: getLang(), ...(view ? { view } : {}), ...(view === "add" ? { day: turnAt(g.state!, on.n ?? 0)!.set.day } : {}) });
      leaveFor(held ? `${SPLIT}/${on.id}` : inOf(way.current!));
    },
  };
}

/** Where a ledger is, with what opens it: only this phone sees that part, and 两清's invitations are written so too. */
const inOf = ({ id, key }: LedgerWay) => `${SPLIT}/${id}#k=${key}`;

/** 两清 is another page, which opens without a signal only on a phone that has been there before. */
export function canLeave(): boolean {
  if (navigator.onLine) return true;
  try {
    return !!navigator.serviceWorker?.controller && localStorage.getItem(HELD) !== null;
  } catch {
    return false;
  }
}

/** What it came to, written out, for the slip and for the words to the group. */
export function saidOf({ sum, nameOf }: OnSlip, lang: Lang): BillSaid & { total: string; left: number } {
  const { currency, total, n, payers, each, left } = sum!;
  return { total: money(total, currency, lang), n, payers: payers.map(nameOf), each: each && { amount: money(each.amount, currency, lang), of: each.of }, left };
}
/** What is mine: to pay, and whom; or to get. */
function mineOf({ sum, nameOf }: OnSlip, lang: Lang): { words: string; amount: string } {
  const { owes, owed, n, people, clear, currency } = sum!;
  if (people === 1) return { words: t("billAlone"), amount: "" };
  if (owes.length) return { words: owes.length === 1 ? t("billPay", { name: nameOf(owes[0].to) }) : t("billPayMany", { n: owes.length }), amount: money(owes.reduce((all, one) => all + one.amount, 0), currency, lang) };
  if (owed > 0) return { words: t("billGet"), amount: money(owed, currency, lang) };
  return { words: clear ? t("billClear") : n ? t("billEven") : "", amount: "" };
}
/** Where it takes two lines, the first ends at a comma: "3 个人每人 $50.00" stays in one piece (with the slip's keep-all). */
const byPhrase = (words: string) => words.replace(/,? /g, (gap) => (gap === " " ? "\u00a0" : gap));
/** A line on the slip that begins with it: English starts it with a capital. */
const begun = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

/**
 * The slip under the ticket. `fresh`: this phone hasn't seen it before, so it prints, and what lies under
 * it is pushed down as it comes. A line at a time, the way those printers do. `of`: it is for one before
 * the ticket's, where it is every week, and says which; it stays until everybody has paid.
 */
export function Slip({ code, slip, of, onOpen }: { code: string; slip: OnSlip; of?: string; onOpen: () => void }) {
  const lang = useLang();
  const { on, mine, sum, nameOf } = slip;
  const whole = useRef<HTMLDivElement>(null);
  const seal = useRef<HTMLSpanElement>(null);
  const total = useRef<HTMLElement>(null);
  const [fresh] = useState(() => seenBill(code) !== on.at);
  const clear = !!sum?.clear;
  // (all paid the first time this tab hears of it: there is nothing more to say of one that has been)
  const owed = useRef(false);
  if (of && sum) owed.current = owing(code, on.id, !clear) || owed.current;
  const shown = !of || owed.current;
  useEffect(() => {
    if (of && sum && !shown) billSeen(code, on.at);
  }, [of, !!sum, shown]);
  // (someone in it is shown it with its sums, which are here in a moment)
  const ready = shown && (!mine || !!sum);
  /** the slip lies there in full: at once where it had been seen before, otherwise once it has printed */
  const out = useRef<Promise<void> | null>(fresh ? null : Promise.resolve());
  useLayoutEffect(() => {
    if (!ready) return;
    billSeen(code, on.at);
    out.current ??= print(whole.current!);
  }, [ready]);
  // stamped while it lies open, or once it has printed; a slip that was stamped before just has its seal
  const stamped = useRef(!fresh && (!sum || clear));
  useLayoutEffect(() => {
    if (!sum || !shown) return;
    if (!clear) return void (stamped.current = false);
    if (stamped.current) return;
    stamped.current = true;
    const mark = seal.current!;
    mark.style.visibility = "hidden";
    void out.current!.then(() => rest(BEAT_MS)).then(() => stamp(mark));
  }, [!!sum, clear]);
  // one more expense is in it, somebody's here or my own a moment ago in 两清: the new amount shows itself
  useLayoutEffect(() => {
    if (sum && shown && cameTo(code, `${sum.currency} ${sum.total}`)) void landed().then(() => rest(BEAT_MS)).then(() => pop(total.current!));
  }, [sum?.total]);
  if (!ready && (fresh || !shown)) return null;

  const said = mine && sum ? saidOf(slip, lang) : null;
  const my = mine && sum ? mineOf(slip, lang) : null;
  const about = said && (said.n ? begun(billSaid(said, lang)) : t("billNone"));
  /** who put it there; nobody's name, where their row has gone since */
  const by = on.by ? nameOf(on.by) : "";
  const paper = (
    <>
      {of && <b class="slip-of">{of}</b>}
      <span class="slip-line">
        <span>{mine ? t("billTotal") : t(by ? "billBy" : "billByAny", { name: by })}</span>
        <span class="slip-led">
          <i aria-hidden="true" />
          {mine ? <b class="slip-total" ref={total} data-long={!said || said.total.length < 8 ? undefined : said.total.length < 11 ? "1" : "2"}>{said ? said.total : <span class="sk slip-wait" />}</b> : <b>{t("billPeople", { n: on.people.length })}</b>}
        </span>
      </span>
      <small>
        {byPhrase(mine ? (about ?? "") : t(by ? "billAsk" : "billAskAny", { name: by })) || "\u00a0"}
        {mine && <ChevronRight size={18} strokeWidth={2.6} aria-hidden="true" focusable="false" />}
      </small>
      {mine && (!my || my.words) && (
        <span class="slip-line slip-mine">
          <span>{my ? my.words : "\u00a0"}</span>
          {my?.amount && (
            <span class="slip-led">
              <i aria-hidden="true" />
              <b>{my.amount}</b>
            </span>
          )}
        </span>
      )}
      {clear && (
        <span class="slip-seal" ref={seal} aria-hidden="true">
          {t("billSeal")}
        </span>
      )}
    </>
  );
  return (
    <div class="slip" ref={whole} role="status">
      {mine ? (
        <button type="button" class="slip-paper" onClick={onOpen}>
          {paper}
          <span class="sr-only">{t("billOpen")}</span>
        </button>
      ) : (
        <div class="slip-paper">{paper}</div>
      )}
    </div>
  );
}

const PRINT_MS = 1000;
const FEEDS = 5;
/** Between the ticket lying still and the first feed, and between the last and the stamp. */
const BEAT_MS = 160;
const rest = (ms: number) => new Promise((done) => setTimeout(done, ms));
/** A phone lets a page shake it once somebody has touched the page. */
const shake = (pattern: number[]) => navigator.userActivation?.hasBeenActive !== false && navigator.vibrate?.(pattern);

/** Out from under the ticket, a feed at a time; everything under it goes down with it. Not before the ticket has been laid down itself, on the way back from 两清 (carry.ts). */
async function print(slip: HTMLElement): Promise<void> {
  if (typeof slip.animate !== "function") return;
  // (someone who is further down the page has it said to them instead: Event.tsx)
  if (slip.getBoundingClientRect().bottom < 0) return;
  if (still()) return void slip.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
  const height = slip.offsetHeight;
  const frames: Keyframe[] = [{ offset: 0, transform: `translateY(${-height}px)` }];
  for (let i = 1; i <= FEEDS; i++) {
    const at = `translateY(${-height * (1 - i / FEEDS)}px)`;
    frames.push({ offset: (i - 0.4) / FEEDS, transform: at }, { offset: i / FEEDS, transform: at });
  }
  const moving: Element[] = [slip];
  // (what stands at the foot of the screen stays there)
  for (let under = slip.nextElementSibling; under; under = under.nextElementSibling) if (!under.matches(".foot")) moving.push(under);
  const runs = moving.map((el) => el.animate(frames, { duration: PRINT_MS }));
  for (const run of runs) run.pause();
  slip.style.visibility = "hidden";
  await landed();
  await rest(BEAT_MS);
  slip.style.visibility = "";
  for (const run of runs) run.play();
  shake(Array.from({ length: FEEDS * 2 - 1 }, (_, i) => (i % 2 ? 160 : 8)));
  await runs[0].finished.catch(() => undefined);
}
/** Whether somebody still owes somebody; or did, when this tab last showed it: then its stamp is still to come. */
function owing(code: string, ledger: string, open: boolean): boolean {
  const as = `when.owing.${code}`;
  try {
    if (open) sessionStorage.setItem(as, ledger);
    return open || sessionStorage.getItem(as) === ledger;
  } catch {
    return open;
  }
}
/** What this tab last showed it to come to, kept over the way to 两清 and back. True when it is another amount now. */
function cameTo(code: string, total: string): boolean {
  const as = `when.sum.${code}`;
  try {
    const was = sessionStorage.getItem(as);
    sessionStorage.setItem(as, total);
    return was !== null && was !== total;
  } catch {
    return false;
  }
}
/** Larger for a moment, toward the words it ends the line of. */
function pop(amount: HTMLElement) {
  if (typeof amount.animate !== "function" || still()) return;
  amount.animate([{ transform: "none" }, { transform: "scale(1.18)", offset: 0.35 }, { transform: "scale(0.98)", offset: 0.7 }, { transform: "none" }], { duration: 460, easing: "ease-out" });
}
/** 两清, brought down on it. */
function stamp(seal: HTMLElement) {
  seal.style.visibility = "";
  if (typeof seal.animate !== "function" || still()) return;
  seal.animate([{ transform: "rotate(-4deg) scale(2.6)", opacity: 0 }, { transform: "rotate(-12deg) scale(0.92)", opacity: 1, offset: 0.7 }, { transform: "rotate(-12deg) scale(1)", opacity: 1 }], { duration: 340, easing: "cubic-bezier(0.5, 0, 0.75, 0)" });
  setTimeout(() => shake([24, 40, 12]), 240);
}
