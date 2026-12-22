// Round 2: which places? One line with the question and the three ways to look (a list, one by one, a
// radar), one row of filters, and the first place right under them: on an iPhone the whole first card
// is on screen, its two answers included (2026-12-21; the rules, the range, the sorting and the duel
// used to fill that screen before any place did). 想去 as many as you like, 否决 once.
import { ArrowDownWideNarrow, Ban, Clock, Heart, PartyPopper, Swords, TrendingUp } from "lucide-preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { RANGES, TOP_COUNT, type RangeId } from "../../engine";
import type { CardView, RoomView } from "../../room/protocol";
import { t, tx } from "../i18n";
import { buzz, fillFrom, flyTo, play, reduced } from "../motion";
import { radarEdge } from "../radar";
import { send } from "../store";
import { whenLabel } from "../when";
import { Btn, Dock, Faces, Segmented } from "./common";
import { leads } from "./Lobby";
import { PlaceCard, Rank, distance } from "./PlaceCard";
import { Radar } from "./Radar";
import { RangePicker } from "./RangePicker";
import { RankedList } from "./RankedList";
import { Sheet } from "./Sheet";
import { SwipeDeck } from "./SwipeDeck";
import { NextRound, Waiting } from "./Waiting";
import { rangeIcon } from "./Wishes";

const VIEWS = [["list", "viewList"], ["swipe", "viewSwipe"], ["radar", "viewRadar"]] as const;
type View = (typeof VIEWS)[number][0];

export function Cards({ v }: { v: RoomView }) {
  const [view, setView] = useState<View>("list");
  const [order, setOrder] = useState<"best" | "near">("best");
  const [approve, setApprove] = useState<string[]>(v.you.ballot.approve);
  const [veto, setVeto] = useState<string | null>(v.you.ballot.veto);
  /** A place opened on its own: from the radar, the leading line, or while waiting. */
  const [open, setOpen] = useState<string | null>(null);
  const done = v.members.find((m) => m.id === v.you.id)?.done ?? false;
  const lead = leads(v);

  const push = (a: string[], x: string | null, finished: boolean) => send({ t: "ballot", approve: a, veto: x, done: finished, round: v.round });
  const set = (a: string[], x: string | null) => {
    setApprove(a);
    setVeto(x);
    push(a, x, false);
  };
  const vote = (id: string, action: "approve" | "veto", toggle = false) => {
    if (action === "veto" && veto !== null && veto !== id) return;
    const a = action === "veto" || (toggle && approve.includes(id)) ? approve.filter((x) => x !== id) : approve.includes(id) ? approve : [...approve, id];
    set(a, action === "veto" ? (toggle && veto === id ? null : id) : veto === id ? null : veto);
  };

  // How many want each place: the server's count, with this phone's own answer as it is right now.
  const others = (id: string) => (v.heat[id] ?? 0) - (v.you.ballot.approve.includes(id) ? 1 : 0);
  const heat = (id: string) => (others(id) > 0 ? others(id) + (approve.includes(id) ? 1 : 0) : 0);
  const leading = v.cards
    .map((c) => ({ c, n: (v.heat[c.place.id] ?? 0) - (v.you.ballot.approve.includes(c.place.id) ? 1 : 0) + (approve.includes(c.place.id) ? 1 : 0) }))
    .filter((x) => x.n >= 1)
    .sort((a, b) => b.n - a.n || a.c.rank - b.c.rank)
    .slice(0, 3);
  const show = (id: string) => {
    send({ t: "open", id });
    setOpen(id);
  };
  const votes = (c: CardView) => <Votes id={c.place.id} approve={approve} veto={veto} vote={vote} />;
  const opened = v.cards.find((c) => c.place.id === open);
  const sheet = opened && (
    <Sheet title={opened.place.name} class="place-sheet" close={() => setOpen(null)}>
      <PlaceCard c={opened} ranked open occasion={v.occasion} matched={v.match.includes(opened.place.id)} heat={heat(opened.place.id)} vetoed={veto === opened.place.id}>
        {votes(opened)}
      </PlaceCard>
    </Sheet>
  );

  // Everyone at the table wants the same place (Steve, 2026-11-26): said once, when it happens.
  const matchLine = useRef<HTMLParagraphElement>(null);
  const matchKey = v.match.join(",");
  const lastMatch = useRef(matchKey);
  useLayoutEffect(() => {
    if (matchKey && matchKey !== lastMatch.current && matchLine.current) {
      play(matchLine.current, "match");
      buzz([10, 40, 10]);
    }
    lastMatch.current = matchKey;
  }, [matchKey]);
  const matchName = v.cards.find((c) => c.place.id === v.match[0])?.place.name ?? "";
  const match = v.match.length > 0 && (
    <p class="match-line" ref={matchLine} role="status">
      <PartyPopper aria-hidden="true" />
      <span>{v.match.length === 1 ? t("matchOne", { name: matchName }) : t("matchMany", { n: v.match.length })}</span>
    </p>
  );
  const matchGo = (
    <Btn kind="primary" wide class="match-go" onClick={() => send({ t: "match" })}>
      {v.match.length === 1 ? t("matchGo") : t("matchSpin", { n: v.match.length })}
    </Btn>
  );
  const alone = v.members.filter((m) => m.online).length < 2;

  if (done) {
    const mine = v.cards.filter((c) => approve.includes(c.place.id)).slice(0, 8);
    return (
      <>
        <Waiting
          v={v}
          plates={mine.map((c) => ({ key: c.place.id, dish: c.cuisines[0] ?? c.place.cuisine, label: c.place.name }))}
          note={mine.length ? undefined : t("anythingGoes")}
          status={match}
          dock={<>
            <Btn kind="quiet" wide={!match && !lead} onClick={() => push(approve, veto, false)}>{t("changeMind")}</Btn>
            {match ? matchGo : <NextRound v={v} />}
          </>}
        >
          {leading.length > 0 && (
            <ol class="race" aria-label={t("leading")}>
              {leading.map(({ c, n }) => (
                <li key={c.place.id}>
                  <button type="button" class="race-row press" onClick={() => show(c.place.id)}>
                    <Rank n={c.rank} />
                    <span class="race-name">{c.place.name}</span>
                    <span class="race-hearts num"><Heart aria-hidden="true" />{n}<span class="sr">{t("heat", { n })}</span></span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </Waiting>
        {sheet}
      </>
    );
  }

  const top = leading.find((x) => x.n >= 2 && !v.match.includes(x.c.place.id));
  return (
    <>
      <section class="ask-row">
        <h2>{t("round2")}</h2>
        <Segmented
          class="cards-view"
          label={t("cardsView")}
          value={view}
          onChange={setView}
          options={VIEWS.map(([id, text]) => ({ id, label: t(text), data: { "data-view": id } }))}
        />
      </section>
      {view === "list" && <Filters v={v} order={order} setOrder={setOrder} />}
      {view === "swipe" ? (
        <SwipeDeck
          key={`${v.round}-${v.batch}`}
          cards={v.cards}
          occasion={v.occasion}
          approve={approve}
          veto={veto}
          matched={v.match}
          heat={heat}
          onApprove={(id) => vote(id, "approve")}
          onVeto={(id) => vote(id, "veto")}
          onUndo={set}
          onOpen={(id) => send({ t: "open", id })}
          onList={() => setView("list")}
        />
      ) : view === "radar" ? (
        <Radar cards={v.cards} edgeMeters={radarEdge(v.cards, RANGES[v.range].meters)} heat={heat} matched={v.match} mine={approve} veto={veto} onShow={show} />
      ) : (
        <RankedList
          key={v.batch}
          order={order}
          cards={v.cards}
          matched={v.match}
          heat={heat}
          onOpen={(id) => send({ t: "open", id })}
          afterTop={lead && v.moreLeft > 0 ? <MoreBatch v={v} /> : undefined}
          top={TOP_COUNT}
          occasion={v.occasion}
          overBudget={v.overBudget}
          veto={veto}
          action={votes}
        />
      )}
      {!v.demo && <p class="google muted small center">{t("google")}</p>}
      <Dock
        side={alone ? undefined : <Faces v={v} />}
        status={match || (top ? (
          <button type="button" class="lead-chip press" onClick={() => show(top.c.place.id)}>
            <TrendingUp aria-hidden="true" /><span class="lead-name">{t("leadingIs", { name: top.c.place.name, n: top.n })}</span>
          </button>
        ) : view === "list" && !approve.length && !veto ? <p class="hint">{t("round2Hint")}</p> : undefined)}
      >
        {match ? matchGo : (
          <Btn kind="primary" wide class="cards-done" onClick={() => push(approve, veto, true)}>
            {approve.length ? t("pickedN", { n: approve.length }) : t(alone ? "pickForMe" : "anything")}
          </Btn>
        )}
      </Dock>
      {sheet}
    </>
  );
}

/** A place's two answers, in words: 想去 fills up and its heart flies to 好了; 否决 is one a person. */
function Votes({ id, approve, veto, vote }: { id: string; approve: string[]; veto: string | null; vote: (id: string, action: "approve" | "veto", toggle?: boolean) => void }) {
  const yes = approve.includes(id);
  const no = veto === id;
  return (
    <div class="votes">
      <button
        type="button"
        class="vote approve press"
        aria-pressed={yes}
        onClick={(e) => {
          if (!yes) {
            fillFrom(e.currentTarget, e);
            const heart = e.currentTarget.querySelector<SVGElement>("svg");
            if (heart) flyTo(heart, document.querySelector<HTMLElement>(".dock .btn.primary"));
            buzz(10);
          }
          vote(id, "approve", true);
        }}
      >
        <span class="approve-fill" aria-hidden="true" /><Heart aria-hidden="true" /><span>{t("approve")}</span>
      </button>
      <button
        type="button"
        class="vote veto press"
        aria-pressed={no}
        disabled={veto !== null && !no}
        onClick={() => {
          if (!no) buzz([20, 40, 20]);
          vote(id, "veto", true);
        }}
      >
        <Ban aria-hidden="true" /><span>{t(no ? "vetoed" : "veto")}</span>
      </button>
    </div>
  );
}

/** What the list is by, as capsules: its order, how far, when, and the duel when you're two. */
function Filters({ v, order, setOrder }: { v: RoomView; order: "best" | "near"; setOrder: (o: "best" | "near") => void }) {
  const [open, setOpen] = useState<"range" | "duel" | null>(null);
  const lead = leads(v);
  const RangeIcon = rangeIcon(v.range);
  const range = tx(RANGES[v.range]);
  const two = v.members.filter((m) => m.online).length === 2 && v.cards.length >= 2;
  return (
    <div class="filters">
      <button type="button" class="wish press" data-sort={order} aria-label={t("sortIs", { now: t(order === "best" ? "sortBest" : "sortNear"), other: t(order === "best" ? "sortNear" : "sortBest") })} onClick={() => setOrder(order === "best" ? "near" : "best")}>
        <ArrowDownWideNarrow aria-hidden="true" /><span>{t(order === "best" ? "sortBest" : "sortNear")}</span>
      </button>
      {lead && v.searchesLeft > 0 ? (
        <button type="button" class="wish press change-range" aria-label={`${range} · ${t("changeRange")}`} onClick={() => setOpen("range")}><RangeIcon aria-hidden="true" /><span>{range}</span></button>
      ) : <span class="wish"><RangeIcon aria-hidden="true" /><span>{range}</span></span>}
      {two && <button type="button" class="wish press duel-open" onClick={() => setOpen("duel")}><Swords aria-hidden="true" /><span>{t("duelOffer")}</span></button>}
      {v.at && <span class="wish"><Clock aria-hidden="true" /><span>{whenLabel(v.at)}</span></span>}
      {open === "range" && <RangeSheet v={v} close={() => setOpen(null)} />}
      {open === "duel" && <DuelSheet v={v} close={() => setOpen(null)} />}
    </div>
  );
}

/**
 * Another range, by whoever leads (Steve, 2026-11-25): Google is searched again; round 1's picks stay,
 * everyone's votes start over.
 */
function RangeSheet({ v, close }: { v: RoomView; close: () => void }) {
  const [range, setRange] = useState<RangeId>(v.range);
  const leave = useRef<(() => void) | null>(null);
  return (
    <Sheet
      title={t("range")}
      close={close}
      leave={leave}
      foot={
        <Btn kind="primary" wide class="research-go" disabled={range === v.range} onClick={() => { send({ t: "research", range }); leave.current?.(); }}>
          {t("researchGo")}
        </Btn>
      }
    >
      <RangePicker value={range} onChange={setRange} />
      <p class="muted small">{t("researchNote", { n: v.searchesLeft })}</p>
    </Sheet>
  );
}

/** Two of you: the places face off two at a time (Steve, 2026-12-02). */
function DuelSheet({ v, close }: { v: RoomView; close: () => void }) {
  const n = v.cards.length >= 8 ? 8 : v.cards.length >= 4 ? 4 : 2;
  return (
    <Sheet
      title={t("duelOffer")}
      close={close}
      foot={leads(v) ? <Btn kind="primary" wide class="duel-go" onClick={() => send({ t: "duel" })}><Swords aria-hidden="true" />{t("duelStart")}</Btn> : <p class="muted center">{t("duelWaitHost")}</p>}
    >
      <p class="center">{t("duelOfferNote", { n })}</p>
    </Sheet>
  );
}

/**
 * 换一批 (Steve, 2026-11-26): the host brings the next best places of the same search to the top.
 * Nothing is searched again; their photos come as the first ones' did. The votes stay.
 */
function MoreBatch({ v }: { v: RoomView }) {
  return (
    <div class="more-batch">
      <Btn wide onClick={() => send({ t: "more", batch: v.batch })}>{t("moreBatch")}</Btn>
      <p class="muted small">{t("moreBatchNote", { n: v.moreLeft })}</p>
    </div>
  );
}
