// Round 2: which places? One line with the question and the three ways to look (a list, one by one, a
// radar), one row of filters, and the first place right under them: on an iPhone the whole first card
// is on screen, its two answers included (2026-12-21; the rules, the range, the sorting and the duel
// used to fill that screen before any place did). 想去 as many as you like, 否决 once.
//
// What the table asked for is the list, closed places too, each saying when it opens; a switch takes
// those away (Steve, 2026-12-21). Whatever else is around waits under it, folded up: someone who said
// 川菜 doesn't want a Tim Hortons in the middle of it.
import { ArrowDownWideNarrow, Ban, Check, ChevronDown, Clock, DoorOpen, Heart, PartyPopper, Salad, Swords, TrendingUp, UserPlus } from "lucide-preact";
import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { RANGES, TOP_COUNT, reachOf, type RangeId } from "../../engine";
import type { CardView, RoomView } from "../../room/protocol";
import { Mascot } from "../art/mascot";
import { dishName, getLang, hoodShort, t, tx } from "../i18n";
import { buzz, fillFrom, flyTo, play, reduced } from "../motion";
import { radarEdge } from "../radar";
import { send } from "../store";
import { whenLabel } from "../when";
import { Btn, Dock, Faces, Segmented, atTable } from "./common";
import { DietSheet, dietWords } from "./DietCard";
import { InviteSheet, leads, useDiet } from "./Lobby";
import { PlaceCard, Rank } from "./PlaceCard";
import { Radar } from "./Radar";
import { RangePicker } from "./RangePicker";
import { RankedList } from "./RankedList";
import { Sheet } from "./Sheet";
import { SwipeDeck } from "./SwipeDeck";
import { NextRound, Waiting } from "./Waiting";
import { WhenPicker } from "./WhenPicker";
import { rangeIcon, rangeShort } from "./Wishes";

const VIEWS = [["list", "viewList"], ["swipe", "viewSwipe"], ["radar", "viewRadar"]] as const;
type View = (typeof VIEWS)[number][0];

/** Somewhere to walk into at the meal's time, or not known not to be. */
const isOpen = (c: CardView) => c.door !== "closed" && c.door !== "closing";

/** What the table asked for, in words: the line's own ("自助烤肉"), or what round 1 liked, most first. Empty: nothing in particular. */
export function wanting(v: RoomView): string {
  if (v.words) return getLang() === "en" ? v.words[0].toUpperCase() + v.words.slice(1) : v.words;
  const liked = v.chips.filter((c) => c.likes > c.bans).sort((a, b) => b.likes - a.likes).map((c) => dishName(c.cuisine));
  return liked.slice(0, 2).join(t("listSep")) + (liked.length > 2 ? t("andMore", { n: liked.length }) : "");
}

/** Where it looked, in words: "列治文", "走路 10 分钟以内"; "in Richmond", "within a 10 min walk". */
const lookedIn = (v: RoomView) => (v.range === "any" ? t("inCity") : v.range === "area" && v.area ? t("inArea", { area: hoodShort(v.area) }) : t("withinRange", { range: tx(RANGES[v.range]) }));

export function Cards({ v }: { v: RoomView }) {
  const [view, setView] = useState<View>("list");
  const [order, setOrder] = useState<"best" | "near">("best");
  const [approve, setApprove] = useState<string[]>(v.you.ballot.approve);
  const [veto, setVeto] = useState<string | null>(v.you.ballot.veto);
  /** Closed places taken off this phone's list. */
  const [openOnly, setOpenOnly] = useState(false);
  /** The rest of what's around, unfolded. */
  const [others, setOthers] = useState(false);
  const [inviting, setInviting] = useState(false);
  /** A place opened on its own: from the radar, the leading line, or while waiting. */
  const [open, setOpen] = useState<string | null>(null);
  const done = v.members.find((m) => m.id === v.you.id)?.done ?? false;
  const lead = leads(v);
  const alone = atTable(v).length < 2;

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

  // The list: what they asked for; everything, when that's nothing (or none was found). The rest after it.
  const wanted = v.cards.filter((c) => c.wanted);
  const main = wanted.length ? wanted : v.cards;
  const rest = wanted.length ? v.cards.filter((c) => !c.wanted) : [];
  const kept = (cs: CardView[]) => (openOnly ? cs.filter((c) => c.door !== "closed") : cs);
  const list = kept(main);
  const more = kept(rest);
  // 只看开着的, and none of what they want is: what else is open is what there is to see.
  const unfolded = others || (openOnly && !list.length);
  const looking = unfolded ? [...list, ...more] : list;

  // How many want each place: the server's count, with this phone's own answer as it is right now.
  const theirs = (id: string) => (v.heat[id] ?? 0) - (v.you.ballot.approve.includes(id) ? 1 : 0);
  const heat = (id: string) => (theirs(id) > 0 ? theirs(id) + (approve.includes(id) ? 1 : 0) : 0);
  const leading = v.cards
    .map((c) => ({ c, n: theirs(c.place.id) + (approve.includes(c.place.id) ? 1 : 0) }))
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
  /** The rest of what's around, brought to the finger that asked for it. */
  const unfold = () => {
    setOthers(true);
    requestAnimationFrame(() => document.querySelector(".others")?.scrollIntoView({ block: "start", behavior: reduced() ? "auto" : "smooth" }));
  };
  const listed = {
    matched: v.match, heat, occasion: v.occasion, veto, action: votes, order,
    onOpen: (id: string) => send({ t: "open", id }),
  };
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
      <Filters v={v} order={order} setOrder={setOrder} openOnly={openOnly} setOpenOnly={setOpenOnly} />
      <Outlook v={v} wanted={wanted} main={main} open={rest.filter(isOpen).length} hidden={openOnly && !list.length ? main.length : 0} setOpenOnly={setOpenOnly} />
      {!looking.length ? null : view === "swipe" ? (
        <SwipeDeck
          key={`${v.round}-${v.batch}-${openOnly}-${others}-${v.at ?? 0}`}
          cards={looking}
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
        <Radar cards={looking} area={v.range === "area" ? v.area : null} edgeMeters={radarEdge(looking, reachOf({ label: v.area ?? undefined }, v.range).meters)} heat={heat} matched={v.match} mine={approve} veto={veto} onShow={show} />
      ) : (
        <>
          <RankedList
            key={`${v.batch}`}
            {...listed}
            cards={list}
            top={TOP_COUNT}
            afterTop={lead && v.moreLeft > 0 ? <MoreBatch v={v} /> : undefined}
            foot={list.length > 0 && <Count list={main} overBudget={rest.length ? 0 : v.overBudget} />}
          />
          {more.length > 0 && (
            <section class="others">
              {unfolded ? <h2>{t("othersTitle")}</h2> : (
                <button type="button" class="btn wide press others-show" onClick={unfold}>{t("othersShow", { n: more.length })}<ChevronDown aria-hidden="true" /></button>
              )}
              {unfolded && <RankedList {...listed} cards={more} top={0} foot={<Count list={rest} overBudget={v.overBudget} />} />}
            </section>
          )}
        </>
      )}
      {!v.demo && <p class="google muted small center">{t("google")}</p>}
      <Dock
        side={alone ? (
          <button type="button" class="round big press invite-open" aria-label={t("inviteGo")} onClick={() => setInviting(true)}><UserPlus aria-hidden="true" /></button>
        ) : <Faces v={v} />}
        status={match || (top ? (
          <button type="button" class="lead-chip press" onClick={() => show(top.c.place.id)}>
            <TrendingUp aria-hidden="true" /><span class="lead-name">{t("leadingIs", { name: top.c.place.name, n: top.n })}</span>
          </button>
        ) : view === "list" && !approve.length && !veto ? <p class="hint">{t(alone ? "round2HintAlone" : "round2Hint")}</p> : undefined)}
      >
        {match ? matchGo : (
          <Btn kind="primary" wide class="cards-done" onClick={() => push(approve, veto, true)}>
            {approve.length ? t("pickedN", { n: approve.length }) : t(alone ? "pickForMe" : "anything")}
          </Btn>
        )}
      </Dock>
      {inviting && <InviteSheet code={v.code} close={() => setInviting(false)} />}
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

/** "共 7 家，2 家开着". */
function Count({ list, overBudget }: { list: CardView[]; overBudget: number }) {
  const open = list.filter(isOpen).length;
  return (
    <p class="muted small center list-count">
      {t("listCount", { n: list.length })}
      {open < list.length ? t("listOpen", { n: open }) : ""}
      {overBudget ? t("listOver", { n: overBudget }) : ""}
    </p>
  );
}

/**
 * When the list isn't what they hoped: all of it closed then, none of it inside, or none at all. It says
 * so in a line, with the next thing to tap: another time, what's still open, further away.
 */
function Outlook({ v, wanted, main, open, hidden, setOpenOnly }: {
  v: RoomView;
  wanted: CardView[];
  /** The list: what was wanted, or everything. */
  main: CardView[];
  /** Other places open then. */
  open: number;
  /** Closed places the switch has taken away, when nothing is left. */
  hidden: number;
  setOpenOnly: (on: boolean) => void;
}) {
  const [further, setFurther] = useState(false);
  const lead = leads(v);
  const what = wanting(v);
  const line = (title: string, hint: string | null, act: ComponentChildren) => (
    <div class="outlook" role="status">
      <Mascot face="oops" arms={false} />
      <div class="outlook-words">
        <b>{title}</b>
        {hint && <p class="small">{hint}</p>}
      </div>
      <div class="outlook-act">{act}</div>
      {further && <RangeSheet v={v} close={() => setFurther(false)} />}
    </div>
  );
  const seeOpen = open > 0 && <button type="button" class="wish press see-open" onClick={() => setOpenOnly(true)}><DoorOpen aria-hidden="true" /><span>{t("othersOpen", { n: open })}</span></button>;
  const look = lead && v.searchesLeft > 0 && v.range !== "any" && <button type="button" class="wish press look-further" onClick={() => setFurther(true)}><span>{t("lookFurther")}</span></button>;
  if (hidden) return line(what ? t("openNone", { what }) : t("openNoneAny"), null, <button type="button" class="wish press" onClick={() => setOpenOnly(false)}><span>{t("openNoneShow", { n: hidden })}</span></button>);
  if (what && !wanted.length && main.length) return line(t("noneFound", { what, where: lookedIn(v) }), t("noneHint"), look);
  if (main.length && !main.some(isOpen)) {
    return line(what ? t(v.at ? "allShutThen" : "allShut", { what }) : t(v.at ? "allShutAnyThen" : "allShutAny"), t("shutHint"), <>
      {lead && v.better && <button type="button" class="wish go press eat-then" onClick={() => send({ t: "when", at: v.better })}><Clock aria-hidden="true" /><span>{t("eatThen", { when: whenLabel(v.better) })}</span></button>}
      {seeOpen}
    </>);
  }
  if (what && wanted.length && wanted.every((c) => c.place.far)) return line(t("noneInside", { what, where: lookedIn(v) }), null, look);
  return null;
}

type Open = "range" | "duel" | "when" | "diet" | null;

/** What the list is by, as capsules in a row that scrolls: only the open ones, where, when, what for, its order, and the duel when you're two. */
function Filters({ v, order, setOrder, openOnly, setOpenOnly }: { v: RoomView; order: "best" | "near"; setOrder: (o: "best" | "near") => void; openOnly: boolean; setOpenOnly: (on: boolean) => void }) {
  const [open, setOpen] = useState<Open>(null);
  const answer = useDiet();
  const leave = useRef<(() => void) | null>(null);
  const lead = leads(v);
  const close = () => setOpen(null);
  const RangeIcon = rangeIcon(v.range);
  const range = rangeShort(v.range, v.area);
  const two = v.members.filter((m) => m.online).length === 2 && v.cards.length >= 2;
  const what = wanting(v);
  const shut = v.cards.some((c) => c.door === "closed");
  return (
    <div class="filters">
      {(shut || openOnly) && (
        <button type="button" class="wish press open-only" aria-pressed={openOnly} onClick={() => { buzz(8); setOpenOnly(!openOnly); }}>
          {openOnly ? <Check aria-hidden="true" /> : <DoorOpen aria-hidden="true" />}<span>{t("openOnly")}</span>
        </button>
      )}
      {two && <button type="button" class="wish press duel-open" onClick={() => setOpen("duel")}><Swords aria-hidden="true" /><span>{t("duelOffer")}</span></button>}
      {what && (lead ? (
        <button type="button" class="wish press change-wish" aria-label={t("changeWish", { what })} onClick={() => send({ t: "back", phase: v.phase })}><Heart aria-hidden="true" /><span>{what}</span></button>
      ) : <span class="wish"><Heart aria-hidden="true" /><span>{what}</span></span>)}
      {lead && v.searchesLeft > 0 ? (
        <button type="button" class="wish press change-range" aria-label={`${range} · ${t("changeRange")}`} onClick={() => setOpen("range")}><RangeIcon aria-hidden="true" /><span>{range}</span></button>
      ) : <span class="wish"><RangeIcon aria-hidden="true" /><span>{range}</span></span>}
      {lead ? (
        <button type="button" class="wish press change-when" aria-label={t("changeWhen", { when: whenLabel(v.at) })} onClick={() => setOpen("when")}><Clock aria-hidden="true" /><span>{whenLabel(v.at)}</span></button>
      ) : <span class="wish"><Clock aria-hidden="true" /><span>{whenLabel(v.at)}</span></span>}
      {/* In an area, how far a place is from its middle is nobody's question. */}
      {v.range !== "area" && (
        <button type="button" class="wish press" data-sort={order} aria-label={t("sortIs", { now: t(order === "best" ? "sortBest" : "sortNear"), other: t(order === "best" ? "sortNear" : "sortBest") })} onClick={() => setOrder(order === "best" ? "near" : "best")}>
          <ArrowDownWideNarrow aria-hidden="true" /><span>{t(order === "best" ? "sortBest" : "sortNear")}</span>
        </button>
      )}
      <button type="button" class="wish press change-diet" aria-label={`${t("editCard")} ${dietWords(v.you.limits)}`} onClick={() => setOpen("diet")}><Salad aria-hidden="true" /><span>{dietWords(v.you.limits)}</span></button>
      {open === "range" && <RangeSheet v={v} close={close} />}
      {open === "duel" && <DuelSheet v={v} close={close} />}
      {open === "when" && (
        <Sheet title={t("when")} close={close} leave={leave}>
          <WhenPicker value={v.at} onChange={(at) => send({ t: "when", at })} onPick={() => leave.current?.()} />
        </Sheet>
      )}
      {open === "diet" && <DietSheet initial={v.you.limits} onDone={answer} close={close} />}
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
      <RangePicker value={range} onChange={setRange} area={v.area} />
      <p class="muted small">{t("researchNote", { n: v.searchesLeft })}</p>
    </Sheet>
  );
}

/** Two of you: the places face off two at a time (Steve, 2026-12-02). */
function DuelSheet({ v, close }: { v: RoomView; close: () => void }) {
  // Of what they asked for and can walk into, as the server picks them (Room.pool).
  const open = v.cards.filter(isOpen);
  const pool = [open.filter((c) => c.wanted), open, v.cards].find((x) => x.length >= 2) ?? v.cards;
  const n = pool.length >= 8 ? 8 : pool.length >= 4 ? 4 : 2;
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
