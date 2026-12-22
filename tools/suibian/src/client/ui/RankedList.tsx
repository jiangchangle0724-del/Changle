// Every place in range and budget, best first: the top as full cards with photos, then smaller cards
// that open with "More", ten more at a time, so a long list stays quick to scroll. Each phone can show
// it nearest first instead (Steve, 2026-11-25): only its own order; the table's ranking and the votes
// don't change.
import { Fragment, type ComponentChildren } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import type { OccasionId } from "../../engine";
import type { CardView } from "../../room/protocol";
import { t } from "../i18n";
import { slideFrom } from "../motion";
import { Btn } from "./common";
import { PlaceCard } from "./PlaceCard";

/** Smaller cards at first, and how many more each "show more" adds. */
const STEP = 10;

export function RankedList(p: {
  cards: CardView[];
  order: "best" | "near";
  /** This phone's veto dims only the card it was used on. */
  veto?: string | null;
  /** How many full cards at the top. */
  top: number;
  /** What the meal is for (a card says when a place suits it). */
  occasion?: OccasionId;
  /** Places open then but over someone's budget (the count says so). */
  overBudget?: number;
  /** The buttons under each card. */
  action: (c: CardView) => ComponentChildren;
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
  const initial = useRef(new Map(p.cards.slice(0, shown).map((c, i) => [c.place.id, i])));
  const cards = p.order === "near" ? [...p.cards].sort((a, b) => a.meters - b.meters) : p.cards;
  const more = Math.min(STEP, cards.length - shown);
  // Changing the order, the cards on screen slide to their new places instead of jumping there.
  const list = useRef<HTMLDivElement>(null);
  const before = useRef<{ order: string; at: Map<string, DOMRect> } | null>(null);
  const onScreen = () => Array.from(list.current?.querySelectorAll<HTMLElement>(":scope > .place") ?? []);
  useLayoutEffect(() => {
    if (before.current && before.current.order !== p.order) slideFrom(before.current.at, onScreen());
    return () => {
      before.current = { order: p.order, at: new Map(onScreen().map((el) => [el.dataset.place ?? "", el.getBoundingClientRect()])) };
    };
  }, [p.order]);
  return (
    <>
      <div class="places" ref={list}>
        {cards.slice(0, shown).map((c, i) => (
          <Fragment key={c.place.id}>
            {/* Nearest first, the rank numbers would jump about: they're the best-match order. */}
            <PlaceCard c={c} ranked={p.order === "best"} compact={i >= p.top} occasion={p.occasion} vetoed={p.veto === c.place.id} matched={p.matched?.includes(c.place.id)} heat={p.heat?.(c.place.id)} arrival={initial.current.get(c.place.id) ?? -1} onOpen={p.onOpen && (() => p.onOpen!(c.place.id))}>
              {p.action(c)}
            </PlaceCard>
            {i === p.top - 1 && p.order === "best" && p.afterTop}
          </Fragment>
        ))}
      </div>
      <p class="muted small center list-count">
        {t("listCount", { n: p.cards.length })}
        {p.overBudget ? t("listOver", { n: p.overBudget }) : ""}
      </p>
      {more > 0 && <Btn wide onClick={() => setShown(shown + STEP)}>{t("showMore", { n: more })}</Btn>}
    </>
  );
}
