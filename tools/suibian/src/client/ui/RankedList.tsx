// Every place in range and budget, best first: the top as full cards with photos, then smaller cards
// that open with "More", ten more at a time, so a long list stays quick to scroll. Each phone can show
// it nearest first instead (Steve, 2026-11-25): only its own order; the table's ranking and the votes
// don't change.
import { Fragment, type ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { OccasionId } from "../../engine";
import type { CardView } from "../../room/protocol";
import { t } from "../i18n";
import { duration, slideFrom } from "../motion";
import { Btn } from "./common";
import { PlaceCard, type Vote } from "./PlaceCard";

/** Smaller cards at first, and how many more each "show more" adds. */
const STEP = 10;
/** Drawn at once, about a screenful. The rest come one a frame, once the screen has arrived or a finger touches it. */
const FIRST = 3;
/** A frame that took longer than this (ms) was late: the next one brings twice as many, so a slow phone isn't at it for long. */
const LATE = 34;

export function RankedList(p: {
  cards: CardView[];
  order: "best" | "near";
  /** This phone's answers: the places it would go to, and the one it can't (that card alone goes dim). */
  approve: string[];
  veto: string | null;
  onVote: Vote;
  /** How many full cards at the top. */
  top: number;
  /** What the meal is for (a card says when a place suits it). */
  occasion?: OccasionId;
  /** Under it, before "show more": how many there are. */
  foot?: ComponentChildren;
  /** After the last of them, where "show more" was: whether there are any to find. */
  end?: ComponentChildren;
  /** Places everyone at the table ticked and nobody vetoed (RoomView.match). */
  matched?: string[];
  /** Under the full cards at the top, in best-match order ("换一批"). */
  afterTop?: ComponentChildren;
  /** A smaller card opened: its photos and reviews are wanted too. */
  onOpen?: (id: string) => void;
  /** How many at the table want this place, shown once someone besides you does (0: nothing). */
  heat?: (id: string) => number;
}) {
  const [shown, setShown] = useState(p.top + STEP);
  const [drawn, setDrawn] = useState(FIRST);
  const wanted = Math.min(shown, p.cards.length);
  /** The screen is still sliding in: a card nobody sees yet would only make it stumble. */
  const [arriving, setArriving] = useState(true);
  useEffect(() => {
    if (!arriving) return;
    const here = () => setArriving(false);
    const timer = setTimeout(here, duration("emphasis"));
    for (const what of ["pointerdown", "scroll"]) addEventListener(what, here, { passive: true });
    return () => {
      clearTimeout(timer);
      for (const what of ["pointerdown", "scroll"]) removeEventListener(what, here);
    };
  }, [arriving]);
  const pace = useRef({ n: 1, at: 0 });
  useLayoutEffect(() => {
    if (arriving) return;
    if (drawn >= wanted) return void (pace.current = { n: 1, at: 0 });
    const next = requestAnimationFrame((now) => {
      const { n, at } = pace.current;
      pace.current = { n: at && now - at > LATE ? n * 2 : 1, at: now };
      setDrawn(drawn + pace.current.n);
    });
    return () => cancelAnimationFrame(next);
  }, [arriving, drawn, wanted]);
  // The first cards rise into place, and a new one at the top fades in. One that comes further down is simply
  // there: nobody sees it come, and while a card moves it is a sheet of its own to the phone, as big as itself.
  const initial = useRef(new Set(p.cards.slice(0, FIRST).map((c) => c.place.id)));
  const arrivals = useRef(new Map<string, number | undefined>());
  const arrival = (id: string, i: number) => {
    if (!arrivals.current.has(id)) arrivals.current.set(id, i >= FIRST ? undefined : initial.current.has(id) ? i : -1);
    return arrivals.current.get(id);
  };
  const cards = p.order === "near" ? [...p.cards].sort((a, b) => a.meters - b.meters) : p.cards;
  const more = Math.min(STEP, cards.length - shown);
  // Whoever has seen them all and asked for more (接着找) sees the first of those without another tap.
  const had = useRef(cards.length);
  useLayoutEffect(() => {
    if (cards.length > had.current && shown >= had.current) setShown(Math.max(shown, had.current + STEP));
    had.current = cards.length;
  }, [cards.length]);
  // Another order, or the closed ones taken away: the cards on screen slide to their new places instead of
  // jumping there. Where they were is read here, while the page is still as it was.
  const list = useRef<HTMLDivElement>(null);
  const arranged = cards.map((c) => c.place.id).join();
  const before = useRef(arranged);
  const onScreen = () => Array.from(list.current?.querySelectorAll<HTMLElement>(":scope > .place") ?? []);
  const from = before.current === arranged ? null : new Map(onScreen().map((el) => [el.dataset.place ?? "", el.getBoundingClientRect()]));
  useLayoutEffect(() => {
    before.current = arranged;
    if (from) slideFrom(from, onScreen());
  }, [arranged]);
  return (
    <>
      {/* Busy while the rest are on their way. */}
      <div class="places" ref={list} aria-busy={drawn < wanted || undefined}>
        {cards.slice(0, Math.min(shown, drawn)).map((c, i) => (
          <Fragment key={c.place.id}>
            {/* Nearest first, the rank numbers would jump about: they're the best-match order. */}
            <PlaceCard c={c} ranked={p.order === "best"} compact={i >= p.top} occasion={p.occasion} onVote={p.onVote} yes={p.approve.includes(c.place.id)} vetoed={p.veto === c.place.id} spent={p.veto !== null} matched={!!p.matched?.includes(c.place.id)} heat={p.heat?.(c.place.id) ?? 0} arrival={arrival(c.place.id, i)} onOpen={p.onOpen} />
            {i === p.top - 1 && p.order === "best" && p.afterTop}
          </Fragment>
        ))}
      </div>
      {p.foot}
      {more > 0 ? <Btn wide onClick={() => setShown(shown + STEP)}>{t("showMore", { n: more })}</Btn> : p.end}
    </>
  );
}
