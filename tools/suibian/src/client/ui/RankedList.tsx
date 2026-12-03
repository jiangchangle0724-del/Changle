// Every place in range and budget, best first: the top as full cards with photos, then shorter
// cards that open with "More", ten more at a time, so a long list stays quick to scroll.
import { Fragment, type ComponentChildren } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import type { OccasionId } from "../../engine";
import type { CardView } from "../../room/protocol";
import { t } from "../i18n";
import { reduced, slideFrom } from "../motion";
import { Btn, Segmented } from "./common";
import { PlaceCard } from "./PlaceCard";
import { radarEdge } from "../radar";
import { Radar } from "./Radar";

/** Shorter cards at first, and how many more each "show more" adds. */
const STEP = 10;

export function RankedList(p: {
  cards: CardView[];
  /** This phone's veto dims only the card it was used on. */
  veto?: string | null;
  /** How many full cards at the top. */
  top: number;
  /** What the meal is for (a card says when a place suits it). */
  occasion?: OccasionId;
  /** Places open then but over someone's budget (the count says so). */
  overBudget?: number;
  /** The buttons under each card (votes, "this one"); `full` for the top ones. */
  action: (c: CardView, full: boolean) => ComponentChildren;
  /** Shown once the whole list is on screen. */
  end?: ComponentChildren;
  /**
   * Round 2 (Steve, 2026-11-25): each phone can show the list nearest first instead of best match
   * first. Only this phone's order: the table's ranking and the votes don't change.
   */
  sortable?: boolean;
  /** Round 2: places everyone at the table ticked and nobody vetoed (RoomView.match). */
  matched?: string[];
  /** Under the full cards at the top, in best-match order (round 2's "换一批"). */
  afterTop?: ComponentChildren;
  /** A short card opened: round 2 asks for its photos and reviews. */
  onOpen?: (id: string) => void;
  /** Round 2: how many at the table want this place, shown once someone besides you does (0: nothing). */
  heat?: (id: string) => number;
  /** Round 2 (Steve, 2026-12-02): a third way to look, the radar. The range, and this phone's ticks. */
  radar?: { rangeMeters: number; mine: string[] };
}) {
  const [shown, setShown] = useState(p.top + STEP);
  const [order, setOrder] = useState<"best" | "near" | "radar">("best");
  const [picked, setPicked] = useState<string | null>(null);
  const initial = useRef(new Map(p.cards.slice(0, shown).map((c, i) => [c.place.id, i])));
  const cards = order === "near" ? [...p.cards].sort((a, b) => a.meters - b.meters) : p.cards;
  const more = Math.min(STEP, cards.length - shown);
  // Changing the order, the cards on screen slide to their new places instead of jumping there.
  const list = useRef<HTMLDivElement>(null);
  const before = useRef<Map<string, DOMRect> | null>(null);
  const onScreen = () => Array.from(list.current?.querySelectorAll<HTMLElement>(":scope > .place") ?? []);
  const sort = (o: typeof order) => {
    before.current = new Map(onScreen().map((el) => [el.dataset.place ?? "", el.getBoundingClientRect()]));
    setOrder(o);
  };
  useLayoutEffect(() => {
    if (before.current) slideFrom(before.current, onScreen());
    before.current = null;
  }, [order]);
  return (
    <>
      {p.sortable && (
        <Segmented
          class="sort"
          label={t("sortBy")}
          value={order}
          onChange={sort}
          options={(p.radar ? (["best", "near", "radar"] as const) : (["best", "near"] as const)).map((o) => ({
            id: o,
            label: t(o === "best" ? "sortBest" : o === "near" ? "sortNear" : "sortRadar"),
            data: { "data-sort": o },
          }))}
        />
      )}
      {order === "radar" && p.radar ? <RadarView {...p} radar={p.radar} picked={picked ?? p.cards[0]?.place.id ?? null} pick={setPicked} /> : <>
      <div class="places" ref={list}>
        {cards.slice(0, shown).map((c, i) => (
          <Fragment key={c.place.id}>
            {/* Nearest first, the rank numbers would jump about: they're the best-match order. */}
            <PlaceCard c={c} ranked={order === "best"} compact={i >= p.top} occasion={p.occasion} vetoed={p.veto === c.place.id} matched={p.matched?.includes(c.place.id)} heat={p.heat?.(c.place.id)} arrival={initial.current.get(c.place.id) ?? -1} onOpen={p.onOpen && (() => p.onOpen!(c.place.id))}>
              {p.action(c, i < p.top)}
            </PlaceCard>
            {i === p.top - 1 && order === "best" && p.afterTop}
          </Fragment>
        ))}
      </div>
      <p class="muted small">
        {t("listCount", { n: p.cards.length })}
        {p.overBudget ? t("listOver", { n: p.overBudget }) : ""}
      </p>
      {more > 0 ? (
        <Btn wide onClick={() => setShown(shown + STEP)}>
          {t("showMore", { n: more })}
        </Btn>
      ) : (
        p.end
      )}
      </>}
    </>
  );
}

/** The radar, and under it the card of the dot picked, with its votes. */
function RadarView(p: Parameters<typeof RankedList>[0] & { radar: NonNullable<Parameters<typeof RankedList>[0]["radar"]>; picked: string | null; pick: (id: string) => void }) {
  const card = p.cards.find((c) => c.place.id === p.picked) ?? p.cards[0];
  return (
    <div class="radar-view">
      <Radar
        cards={p.cards}
        edgeMeters={radarEdge(p.cards, p.radar.rangeMeters)}
        selected={card?.place.id}
        onPick={(id) => {
          p.pick(id);
          p.onOpen?.(id);
        }}
        onShow={(id) => document.querySelector<HTMLElement>(`.radar-view [data-place="${CSS.escape(id)}"]`)?.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" })}
        heat={p.heat}
        matched={p.matched}
        mine={p.radar.mine}
        veto={p.veto}
      />
      <p class="radar-caption muted small">{t("radarHere")}</p>
      {card && (
        <PlaceCard key={card.place.id} c={card} ranked occasion={p.occasion} vetoed={p.veto === card.place.id} matched={p.matched?.includes(card.place.id)} heat={p.heat?.(card.place.id)} arrival={0}>
          {p.action(card, true)}
        </PlaceCard>
      )}
    </div>
  );
}
