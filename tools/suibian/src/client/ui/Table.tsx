// One table on a phone: lobby → round 1 (mood) → round 2 (cards) → spinner → result.
import { Check, Copy, Navigation, Share2, TriangleAlert, X } from "lucide-preact";
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { BASE } from "../../base";
import { CUISINES, OCCASIONS, RANGES, TOP_COUNT, type Limits, type MoodPick, type OccasionId, type RangeId } from "../../engine";
import { PATHS, groupState, leafText, setAll, type Group, type Leaf, type PathId, type Picks } from "../paths";
import { TIMING, type CardView, type RoomView } from "../../room/protocol";
import { t, tx, type Key } from "../i18n";
import { copyText } from "../copy";
import { googleCalendarUrl, ics, opensIcs, type MealEvent } from "../calendar";
import { drawPoster, posterBlob, type PosterInput } from "../poster";
import { api } from "../net";
import { prefs } from "../prefs";
import { send, serverNow, toast, useApp } from "../store";
import { buzz, duration, fillFrom, moodTap, play, reduced } from "../motion";
import { AVATAR_GELS } from "./colors";
import { Avatar, Btn, DemoBanner, Dock, Message, MotionScreen, Qr, Segmented, Steps, TableLimits, TopBar, memberName, useBackCloses } from "./common";
import { DietCard } from "./DietCard";
import { Duel, DuelOffer } from "./Duel";
import { PlaceCard, price } from "./PlaceCard";
import { RangePicker } from "./RangePicker";
import { radarEdge } from "../radar";
import { Radar } from "./Radar";
import { RankedList } from "./RankedList";
import { SwipeDeck } from "./SwipeDeck";
import { OccasionPicker } from "./OccasionPicker";
import { WhenPicker } from "./WhenPicker";
import { whenLabel } from "../when";
import { directionsUrl } from "../maps";

/**
 * What places for each occasion usually cost a person at least: a diet card budget below it would
 * leave most of them off the list, so the lobby says so (to that person only; budgets are private).
 */
const OCCASION_BUDGET: Partial<Record<OccasionId, number>> = { business: 60, date: 35, birthday: 35 };

function lowBudget(v: RoomView): boolean {
  const floor = OCCASION_BUDGET[v.occasion];
  const b = v.you.limits?.budget ?? 0;
  return !!floor && b > 0 && b < floor;
}

export function Table({ home }: { home: () => void }) {
  const { view: v, status, fatal, me } = useApp();
  // Changing one's diet card, opened in the lobby: kept here so the host starting round 1 doesn't
  // throw away what's being typed. It closes on the phone's back button, and the top bar's back.
  const [editing, setEditing] = useState(false);
  const edit = editing && !!v?.you.limits && v.phase !== "spin" && v.phase !== "result";
  useBackCloses(edit, () => setEditing(false));
  useEffect(() => {
    if (editing && !edit && v) setEditing(false);
  }, [edit]);
  if (fatal) {
    return (
      <main class="page">
        <TopBar title="title" home={home} />
        <Message error>{t(fatal === "identity" ? "identity" : fatal === "full" ? "roomFull" : "noRoom")}</Message>
        <Btn onClick={home}>{t("home")}</Btn>
      </main>
    );
  }
  if (!v) return <main class="page center muted"><TopBar title="title" home={home} /><p>{t("connecting")}</p></main>;
  // Without a diet card, that comes first, in any round before the result: someone who joins late
  // (or was still filling it in when the host started) still gets notes on the cards for what they
  // can't eat, and their budget. The card stays on screen across phase changes, so nothing typed is lost.
  const showDiet = !v.you.limits && v.phase !== "spin" && v.phase !== "result";
  // In the rounds, the top bar's back is the step before, for the whole table (Steve, 2026-11-26);
  // only the host (or anyone once the host's phone is gone) moves the table.
  const lead = v.you.host || !v.members.find((m) => m.host)?.online;
  const step = !showDiet && !edit && (v.phase === "mood" || v.phase === "cards" || v.phase === "duel");
  const back = () => (lead ? send({ t: "back", phase: v.phase }) : toast(t("backHostOnly")));
  return (
    <main class={`page phase-${v.phase}`}>
      <TopBar
        title={showDiet || edit ? "table" : v.phase === "mood" ? "round1" : v.phase === "cards" ? "round2" : v.phase === "duel" ? "duelTitle" : v.phase === "result" || v.phase === "spin" ? "pickTitle" : "table"}
        vars={{ code: v.code }} home={home} back={step ? back : undefined}
        noBack={v.phase === "result" || v.phase === "spin" || v.phase === "finding"}
        large={!showDiet && !edit && (v.phase === "mood" || v.phase === "cards" || v.phase === "duel")}
      />
      <Steps at={showDiet || edit || v.phase === "lobby" ? 0 : v.phase === "mood" ? 1 : v.phase === "finding" || v.phase === "cards" || v.phase === "duel" ? 2 : 3} />
      {status === "reconnecting" && <Message>{t("reconnecting")}</Message>}
      <DemoBanner demo={v.demo} />
      {showDiet && v.phase !== "lobby" && <Message>{t("dietLate")}</Message>}
      <MotionScreen scene={showDiet ? "diet" : edit ? "edit" : v.phase}>
        {showDiet ? (
          <DietCard
            initial={me?.card ?? null}
            saved={!!me?.user}
            onDone={(l) => {
              send({ t: "limits", limits: l });
              if (me?.user) void api("/api/me/card", { method: "PUT", body: JSON.stringify(l) });
            }}
          />
        ) : edit ? (
          <DietCard initial={v.you.limits} onDone={(l: Limits) => (send({ t: "limits", limits: l }), setEditing(false))} />
        ) : v.phase === "lobby" || v.phase === "finding" ? (
          <Lobby v={v} edit={() => setEditing(true)} />
        ) : v.phase === "mood" ? (
          <Mood v={v} />
        ) : v.phase === "duel" && v.duel ? (
          <Duel v={v} dock={<Dock status={<Progress v={v} />}><NextRound v={v} /></Dock>} />
        ) : v.phase === "cards" ? (
          <Cards v={v} />
        ) : (
          <Result v={v} />
        )}
      </MotionScreen>
    </main>
  );
}

/** Allergies and typed "don't eat"s are listed once above the cards, not on every card. */
const needsServer = (v: RoomView) => Object.keys(v.table.allergies).length > 0 || v.table.custom.length > 0;

/** The link in the QR code and the copy button: changle.ca/eat/r/1234. */
const joinUrl = (code: string) => `${location.origin}${BASE}/r/${code}`;

function Lobby({ v, edit }: { v: RoomView; edit: () => void }) {
  const { me } = useApp();
  const [copied, setCopied] = useState(false);
  const [name, setName] = useState(v.you.name || prefs.name);
  // A signed-in phone with no name yet goes by its Google first name (it can still be changed here).
  useEffect(() => {
    const n = me?.user?.name?.trim().slice(0, 16);
    if (!n || v.you.name || prefs.name) return;
    setName(n);
    prefs.name = n;
    send({ t: "name", name: n });
  }, [me?.user?.name]);
  const [range, setRange] = useState<RangeId>(v.range);
  const [when, setWhen] = useState<number | null>(null);
  const [occasion, setOccasion] = useState<OccasionId>(v.occasion);
  // Which of the table's settings the host is changing.
  const [changing, setChanging] = useState<"when" | "occasion" | null>(null);
  const host = v.you.host || !v.members.find((m) => m.host)?.online;
  const ready = v.members.filter((m) => m.ready).length;
  const people = useRef<HTMLUListElement>(null);
  const seen = useRef(new Map<string, boolean>());
  useLayoutEffect(() => {
    if (!people.current) return;
    const hadPeople = seen.current.size > 0;
    for (const member of v.members) {
      const el = Array.from(people.current.children).find((child) => (child as HTMLElement).dataset.member === member.id) as HTMLElement | undefined;
      if (!el) continue;
      if (!seen.current.has(member.id)) {
        play(el, "join");
        if (host && hadPeople) buzz(10);
      }
      if (member.ready && !seen.current.get(member.id)) {
        const badge = el.querySelector<HTMLElement>(".ready-badge");
        if (badge) play(badge, "ready");
      }
      seen.current.set(member.id, member.ready);
    }
    // Do not cancel arrivals when another member's state arrives during the animation.
  });
  if (v.phase === "finding") {
    return (
      <div class="finding">
        <Radar cards={[]} edgeMeters={radarEdge([], RANGES[v.range].mode === "any" ? 5000 : RANGES[v.range].meters)} sweep />
        <p class="big center">{t("finding")}</p>
      </div>
    );
  }
  return (
    <>
      {/* Who's here comes first, the invite under it, small (Codex's review, 2026-12-03). */}
      <section class="card">
        <h2>{t("people")}</h2>
        <ul class="people" ref={people}>
          {v.members.map((m) => (
            <li key={m.id} class={`member${m.id === v.you.id ? " mine" : ""}`} data-member={m.id}>
              <Avatar v={v} m={m} />
              <span class="member-name">{memberName(v, m)}</span>
              <span class="member-tags">
                {m.id === v.you.id && <small>({t("you")})</small>}
                {m.host && <small>{t("host")}</small>}
              </span>
              {(!m.online || !m.ready) && <small class="muted">{t(!m.online ? "away" : "notReady")}</small>}
            </li>
          ))}
        </ul>
      </section>

      <section class="card invite">
        <Qr text={joinUrl(v.code)} size={120} />
        <div>
          <p class="code num">{v.code}</p>
          <p class="muted small">{t("scan", { host: location.host + BASE })}</p>
          <Btn
            kind="quiet"
            onClick={() => {
              void copyText(joinUrl(v.code)).then((ok) => (ok ? setCopied(true) : toast(t("copyFailed"))));
            }}
          >
            <Copy aria-hidden="true" />{copied ? t("copied") : t("copyLink")}
          </Btn>
        </div>
      </section>

      <section class="card settings">
        <p class="whenrow">
          {/* Settings rows as on an iPhone: a tinted icon tile, the words, the change in amber at the end. */}
          <span>
            <i class="row-icon" aria-hidden="true">{OCCASIONS[v.occasion].emoji}</i>{" "}
            {t("lobbyOccasion", { what: tx(OCCASIONS[v.occasion]) })}
          </span>
          {host && changing === null && (
            <Btn kind="quiet" class="change-occasion" onClick={() => (setOccasion(v.occasion), setChanging("occasion"))}>
              {t("changeOccasion")}
            </Btn>
          )}
        </p>
        {changing === "occasion" && (
          <>
            <OccasionPicker value={occasion} onChange={setOccasion} />
            <Btn kind="quiet" wide onClick={() => (send({ t: "occasion", occasion }), setChanging(null))}>
              {t("done")}
            </Btn>
          </>
        )}
        <p class="whenrow">
          <span><i class="row-icon time" aria-hidden="true">🕒</i> {t("lobbyWhen", { when: whenLabel(v.at) })}</span>
          {host && changing === null && (
            <Btn kind="quiet" class="change-when" onClick={() => (setWhen(v.at), setChanging("when"))}>
              {t("changeWhen")}
            </Btn>
          )}
        </p>
        {changing === "when" && (
          <>
            <WhenPicker value={when} onChange={setWhen} />
            <Btn kind="quiet" wide onClick={() => (send({ t: "when", at: when }), setChanging(null))}>
              {t("done")}
            </Btn>
          </>
        )}
        {lowBudget(v) && (
          <p class="budget-low">
            <span class="budget-warning"><TriangleAlert aria-hidden="true" />{t("budgetLow", { n: v.you.limits!.budget, occasion: t(`occFor_${v.occasion}` as Key) })}</span>
            <Btn kind="quiet" class="change-budget" onClick={edit}>
              {t("budgetChange")}
            </Btn>
          </p>
        )}
      </section>

      <label class="field">
        <span>{t("yourName")}</span>
        <input
          value={name}
          maxLength={16}
          onInput={(e) => setName((e.target as HTMLInputElement).value)}
          onBlur={() => {
            prefs.name = name.trim();
            send({ t: "name", name: name.trim() });
          }}
        />
      </label>


      {v.error && (
        <section class="card">
          <Message error>{t(v.error)}</Message>
          {host && v.error !== "searchLimit" && (
            <>
              <RangePicker value={range} onChange={setRange} />
              <Btn kind="primary" wide onClick={() => send({ t: "again", range })}>
                {t("wider")}
              </Btn>
            </>
          )}
        </section>
      )}

      {!v.error && <Dock status={host ? t("readyCount", { n: ready, m: v.members.length }) : undefined}>
        <Btn kind="quiet" onClick={edit}>{t("editCard")}</Btn>
        {host ? <Btn kind="primary" wide onClick={() => send({ t: "start" })}>{t("start")}</Btn> : <p class="muted center">{t("waitHost")}</p>}
      </Dock>}
    </>
  );
}

/** The host can advance either round, as before the screen redesign. */
function NextRound({ v }: { v: RoomView }) {
  const host = v.you.host || !v.members.find((m) => m.host)?.online;
  return host ? <Btn kind="quiet" onClick={() => send({ t: "next", phase: v.phase })}>{t("skipAhead")}</Btn> : null;
}

function Progress({ v }: { v: RoomView }) {
  const here = v.members.filter((m) => m.online);
  const dots = useRef<HTMLSpanElement>(null);
  const previous = useRef(new Map<string, boolean>());
  useLayoutEffect(() => {
    v.members.forEach((m, i) => {
      const el = dots.current?.children[i] as HTMLElement | undefined;
      if (el && m.done && !previous.current.get(m.id)) play(el, "dot");
      previous.current.set(m.id, m.done);
    });
  });
  return (
    <div class="progress">
      <span class="progress-dots" ref={dots} aria-hidden="true">{v.members.map((m) => <span key={m.id} class={`progress-dot${m.done ? " done" : ""}`} />)}</span>
      <span>{t("waitingOthers", { n: here.filter((m) => m.done).length, m: here.length })}</span>
    </div>
  );
}

/** A taste of each way in, on its big button. */
const PATH_EMOJI: Record<PathId, string> = { cuisine: "🥢 🍣 🍝", dish: "🍢 🍲 🍜" };

/**
 * Round 1. First the way in: by cuisine or by what you feel like eating (Steve, 2026-11-19). Then a
 * grid of big groups: 想吃 or 不想 at a tile's foot answers for the whole group, its name opens it
 * to pick inside (Steve, 2026-12-03: answers you can see, not counted taps). The server still only
 * gets which menu items each person likes or refuses.
 */
function Mood({ v }: { v: RoomView }) {
  const [picks, setPicks] = useState<Picks>(v.you.mood);
  const [path, setPath] = useState<PathId | null>(Object.keys(v.you.mood).length ? "cuisine" : null);
  const [open, setOpen] = useState<string | null>(null);
  useBackCloses(open !== null, () => setOpen(null));
  const done = v.members.find((m) => m.id === v.you.id)?.done ?? false;
  const push = (p: Picks, finished: boolean) => send({ t: "mood", picks: p, done: finished, round: v.round });
  const change = (p: Picks) => {
    setPicks(p);
    push(p, false);
  };
  const groups = path ? PATHS[path] : [];
  const opened = groups.find((g) => g.id === open);
  return (
    <>
      <ul class="rules">
        <li>{t("rule1Like")}</li>
        <li>{t("rule1Ban")}</li>
      </ul>
      <MotionScreen scene={`${path}:${open}`}>
        {!path ? (
          <section class="menu paths">
            <h3>{t("pathAsk")}</h3>
            {(["cuisine", "dish"] as const).map((p) => (
              <button key={p} type="button" class="choice press" data-path={p} onClick={() => setPath(p)}>
                <span class="emoji" aria-hidden="true">{PATH_EMOJI[p]}</span>
                <span class="label">{t(p === "cuisine" ? "byCuisine" : "byDish")}</span>
                <span class="hint">{t(p === "cuisine" ? "byCuisineEg" : "byDishEg")}</span>
              </button>
            ))}
          </section>
        ) : opened ? (
          <section class="menu inside-group">
            <button type="button" class="back-all press" onClick={() => setOpen(null)}>
              ‹ {tx(opened.text)}
            </button>
            <div class="moods">
              {opened.leaves.map((l) => (
                <LeafChip key={l.id} l={l} picks={picks} done={done} change={change} />
              ))}
            </div>
          </section>
        ) : (
          <section class="menu">
            <Segmented
              class="path-switch"
              value={path}
              onChange={setPath}
              options={(["cuisine", "dish"] as const).map((p) => ({ id: p, label: t(p === "cuisine" ? "byCuisine" : "byDish"), data: { "data-path": p } }))}
            />
            <div class="moods">
              {groups.map((g) =>
                g.leaves.length === 1 ? (
                  <LeafChip key={g.id} l={g.leaves[0]} picks={picks} done={done} change={change} />
                ) : (
                  <GroupTile key={g.id} g={g} picks={picks} done={done} change={change} openIt={() => setOpen(g.id)} />
                ),
              )}
            </div>
          </section>
        )}
      </MotionScreen>
      <Dock status={<Progress v={v} />}>
        <NextRound v={v} />
        {done ? (
          <Btn kind="quiet" wide onClick={() => push(picks, false)}>{t("changeMind")}</Btn>
        ) : (
          <Btn kind="primary" wide onClick={() => push(picks, true)}>{t("done")}</Btn>
        )}
      </Dock>
    </>
  );
}

/**
 * A tile's two answers, side by side in a capsule at its foot (Steve, 2026-12-03, from Codex's
 * review: answers you can see instead of counted taps). The one already chosen takes it back.
 */
function Picks({ now, name, done, set }: { now: MoodPick | "none" | "some"; name: string; done: boolean; set: (to: MoodPick | "none", tile: HTMLElement) => void }) {
  return (
    <div class="mood-picks">
      {(["like", "ban"] as const).map((p) => (
        <button
          key={p}
          type="button"
          class={`pick press ${p}`}
          aria-pressed={now === p}
          aria-label={t(p === "like" ? "pickYesFor" : "pickNoFor", { name })}
          disabled={done}
          onClick={(e) => set(now === p ? "none" : p, e.currentTarget.closest<HTMLElement>(".mood")!)}
        >
          {t(p === "like" ? "pickYes" : "pickNo")}
        </button>
      ))}
    </div>
  );
}

function LeafChip({ l, picks, done, change }: { l: Leaf; picks: Picks; done: boolean; change: (p: Picks) => void }) {
  const now: MoodPick | "none" = picks[l.id] ?? "none";
  const name = tx(leafText(l));
  const set = (to: MoodPick | "none", tile: HTMLElement) => {
    moodTap(tile, to);
    change(setAll(picks, [l.id], to));
  };
  return (
    <div class={`mood ${now}`} data-cuisine={l.id}>
      {/* A finger on the name says 想吃 too; the two buttons are the answers, for keys and readers as well. */}
      <div class="mood-main press" onClick={(e) => !done && set(now === "like" ? "none" : "like", e.currentTarget.parentElement!)}>
        <span class="emoji" aria-hidden="true">
          {CUISINES[l.id].emoji}
        </span>
        <span class="label">{name}</span>
      </div>
      <Picks now={now} name={name} done={done} set={set} />
    </div>
  );
}

function GroupTile({ g, picks, done, change, openIt }: { g: Group; picks: Picks; done: boolean; change: (p: Picks) => void; openIt: () => void }) {
  const { state, likes, bans } = groupState(g, picks);
  const name = tx(g.text);
  const status = state === "like" ? t("allYes") : state === "ban" ? t("allNo") : state === "some" ? t("someYes", { likes, bans }) : "";
  const set = (to: MoodPick | "none", tile: HTMLElement) => {
    moodTap(tile, to);
    change(setAll(picks, g.leaves.map((l) => l.id), to));
  };
  return (
    <div class={`mood ${state}`} data-group={g.id}>
      {/* The name opens the group to pick inside; the answers below are for all of it. */}
      <button type="button" class="mood-main press" aria-label={status ? t("insideStatus", { inside: t("insideOf", { name }), status }) : t("insideOf", { name })} onClick={openIt}>
        <span class="emoji" aria-hidden="true">
          {g.emoji}
        </span>
        <span class="label">{name}</span>
        <span class="mood-sub" aria-hidden="true">
          {state === "some" ? [likes && `👍${likes}`, bans && `🚫${bans}`].filter(Boolean).join(" ") : t("inside")} ›
        </span>
      </button>
      <Picks now={state} name={name} done={done} set={set} />
    </div>
  );
}

/**
 * Round 2: how far the table looks, and for the host a way to search Google again with another
 * range (Steve, 2026-11-25). Round 1's picks stay; everyone's ticks and vetoes start over.
 */
function RangeRow({ v }: { v: RoomView }) {
  const host = v.you.host || !v.members.find((m) => m.host)?.online;
  const [open, setOpen] = useState(false);
  const [range, setRange] = useState<RangeId>(v.range);
  return (
    <section class="range-row">
      <div class="range-now">
        <span class="small muted">{t("rangeNow", { range: tx(RANGES[v.range]) })}</span>
        {host && v.searchesLeft > 0 && !open && (
          <Btn kind="quiet" class="link-btn" onClick={() => { setRange(v.range); setOpen(true); }}>
            {t("changeRange")}
          </Btn>
        )}
      </div>
      {open && (
        <div class="card research">
          <RangePicker value={range} onChange={setRange} />
          <p class="muted small">{t("researchNote", { n: v.searchesLeft })}</p>
          <div class="research-actions">
            <Btn kind="quiet" onClick={() => setOpen(false)}>{t("researchCancel")}</Btn>
            <Btn wide disabled={range === v.range} onClick={() => send({ t: "research", range })}>
              {t("researchGo")}
            </Btn>
          </div>
        </div>
      )}
    </section>
  );
}

function Cards({ v }: { v: RoomView }) {
  const [view, setView] = useState<"list" | "swipe">("list");
  const [approve, setApprove] = useState<string[]>(v.you.ballot.approve);
  const [veto, setVeto] = useState<string | null>(v.you.ballot.veto);
  const picked = useRef<HTMLParagraphElement>(null);
  const previousCount = useRef(approve.length);
  useLayoutEffect(() => {
    if (previousCount.current !== approve.length && picked.current) play(picked.current, "picked");
    previousCount.current = approve.length;
  }, [approve.length]);
  const done = v.members.find((m) => m.id === v.you.id)?.done ?? false;
  const push = (a: string[], x: string | null, finished: boolean) => send({ t: "ballot", approve: a, veto: x, done: finished, round: v.round });
  const vote = (id: string, action: "approve" | "veto", toggle = false) => {
    if (done || (action === "veto" && veto !== null && veto !== id)) return;
    const a = action === "veto" || (toggle && approve.includes(id)) ? approve.filter((x) => x !== id) : approve.includes(id) ? approve : [...approve, id];
    const x = action === "veto" ? (toggle && veto === id ? null : id) : veto === id ? null : veto;
    setApprove(a);
    setVeto(x);
    push(a, x, false);
  };
  const lead = v.you.host || !v.members.find((m) => m.host)?.online;
  // Everyone at the table ticked the same place (Steve, 2026-11-26): said once, when it happens.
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
  // How many want each place: the server's count, with this phone's own tick as it is right now.
  const others = (id: string) => (v.heat[id] ?? 0) - (v.you.ballot.approve.includes(id) ? 1 : 0);
  const heat = (id: string) => (others(id) > 0 ? others(id) + (approve.includes(id) ? 1 : 0) : 0);
  const leading = v.cards
    .map((c) => ({ c, n: heat(c.place.id) }))
    .filter((x) => x.n >= 2 && !v.match.includes(x.c.place.id))
    .sort((a, b) => b.n - a.n || a.c.rank - b.c.rank)
    .slice(0, 3);
  return (
    <>
      {/* The rules and the range, close together: the first place shows high on the screen. */}
      <section class="round-head">
        <ul class="rules">
          <li>{t("rule2Tick")}</li>
          <li>{t("rule2Veto")}</li>
        </ul>
        <RangeRow v={v} />
      </section>
      {v.at && <p class="planned small">{t("plannedFor", { when: whenLabel(v.at) })}</p>}
      <TableLimits l={v.table} quiet />
      {v.members.filter((m) => m.online).length === 2 && v.cards.length >= 2 && <DuelOffer v={v} />}
      {leading.length > 0 && (
        <div class="leading" role="status">
          <span class="muted small">🔥 {t("leading")}</span>
          {leading.map(({ c, n }) => (
            <button key={c.place.id} type="button" class="btn quiet press lead-chip" onClick={() => { setView("list"); requestAnimationFrame(() => showCard(c.place.id)); }}>
              <span class="lead-name">{c.place.name}</span> <span class="num">×{n}</span>
            </button>
          ))}
        </div>
      )}
      <Segmented
        class="cards-view"
        label={t("cardsView")}
        value={view}
        onChange={setView}
        options={[{ id: "list", label: t("viewList") }, { id: "swipe", label: t("viewSwipe") }]}
      />
      {view === "swipe" ? <SwipeDeck
        key={`${v.round}-${v.batch}`}
        cards={v.cards}
        occasion={v.occasion}
        approve={approve}
        veto={veto}
        done={done}
        matched={v.match}
        heat={heat}
        onApprove={(id) => vote(id, "approve")}
        onVeto={(id) => vote(id, "veto")}
        onOpen={(id) => send({ t: "open", id })}
        onList={() => setView("list")}
      /> : <RankedList
        key={v.batch}
        sortable
        cards={v.cards}
        matched={v.match}
        heat={heat}
        radar={{ rangeMeters: RANGES[v.range].meters, mine: approve }}
        onOpen={(id) => send({ t: "open", id })}
        afterTop={lead && v.moreLeft > 0 ? <MoreBatch v={v} /> : undefined}
        top={TOP_COUNT}
        occasion={v.occasion}
        overBudget={v.overBudget}
        veto={veto}
        action={(c) => {
          const id = c.place.id;
          const yes = approve.includes(id);
          const no = veto === id;
          return (
            <div class="vote">
              <Btn
                kind="quiet"
                pressed={yes}
                disabled={done}
                class="approve"
                onClick={(e) => {
                  if (!yes) { fillFrom(e.currentTarget, e); play(e.currentTarget, "approve"); buzz(10); }
                  vote(id, "approve", true);
                }}
              >
                <span class="approve-fill" aria-hidden="true" /><Check aria-hidden="true" /><span>{t("approve")}</span>
              </Btn>
              <Btn
                kind="quiet"
                pressed={no}
                disabled={done || (veto !== null && !no)}
                class="veto"
                onClick={() => {
                  if (!no) buzz([20, 40, 20]);
                  vote(id, "veto", true);
                }}
              >
                {no ? t("vetoed") : <>🚫 {veto !== null ? t("vetoUsed") : t("veto")}</>}
              </Btn>
            </div>
          );
        }}
      />}
      {!v.demo && <p class="google muted small">{t("google")}</p>}
      <Dock
        status={<>
          {v.match.length > 0 && (
            <p class="match-line" ref={matchLine} role="status">
              🎉 {v.match.length === 1 ? t("matchOne", { name: matchName }) : t("matchMany", { n: v.match.length })}
            </p>
          )}
          <p class="picked num" ref={picked}>{t("picked", { n: approve.length })} · {t(veto ? "vetoUsed" : "vetoLeft")}</p>
          <Progress v={v} />
        </>}
      >
        {v.match.length > 0 ? (
          <>
            <Btn kind="quiet" onClick={() => push(approve, veto, !done)}>{t(done ? "changeMind" : "done")}</Btn>
            <Btn kind="primary" wide class="match-go" onClick={() => send({ t: "match" })}>
              {v.match.length === 1 ? t("matchGo") : t("matchSpin", { n: v.match.length })}
            </Btn>
          </>
        ) : (
          <>
            <NextRound v={v} />
            {done ? (
              <Btn kind="quiet" wide onClick={() => push(approve, veto, false)}>{t("changeMind")}</Btn>
            ) : (
              <Btn kind="primary" wide onClick={() => push(approve, veto, true)}>{t("done")}</Btn>
            )}
          </>
        )}
      </Dock>
    </>
  );
}

/** Bring a card of round 2 into view, and make it wink. */
function showCard(id: string) {
  const el = document.querySelector<HTMLElement>(`[data-place="${CSS.escape(id)}"]`);
  if (!el) return;
  el.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "center" });
  play(el, "wink");
}

/**
 * 换一批 (Steve, 2026-11-26): the host brings the next best places of the same search to the top.
 * Nothing is searched again; their photos come as the first ones' did. The votes stay.
 */
function MoreBatch({ v }: { v: RoomView }) {
  return (
    <div class="more-batch">
      <Btn kind="quiet" wide onClick={() => send({ t: "more", batch: v.batch })}>{t("moreBatch")}</Btn>
      <p class="muted small">{t("moreBatchNote", { n: v.moreLeft })}</p>
    </div>
  );
}

/** The drum's rows, from two above the band to two below. */
const DRUM = [-2, -1, 0, 1, 2];

function Spinner({ v }: { v: RoomView }) {
  const tied = v.result!.tied;
  const winner = v.result!.winner;
  const ends = v.phaseEnds ?? serverNow();
  const [frame, setFrame] = useState({ step: -1, previous: -1, quiet: reduced(), landed: false, travel: duration("enter") });
  useEffect(() => {
    // The wheel's schedule is anchored to server time, including a phone joining mid-spin.
    const spin = TIMING.spin; // the server's own length of the spin phase
    const start = ends - spin;
    const steps = 18;
    let timer: ReturnType<typeof setTimeout>;
    let previous = -1;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      clearTimeout(timer);
      const now = serverNow();
      const quiet = reduced();
      const travel = duration("enter");
      const at = (step: number) => start + (spin - travel) * (step / steps) ** 1.8;
      let step = 0;
      while (step < steps && at(step + 1) <= now) step++;
      const landed = now >= ends;
      if (!quiet && step !== previous && previous >= 0) buzz(5);
      setFrame({ step, previous, quiet, landed, travel: Math.max(0, Math.min(travel, (step < steps ? at(step + 1) : ends) - now)) });
      previous = step;
      if (!landed) timer = setTimeout(update, Math.max(1, (quiet || step === steps ? ends : at(step + 1)) - now));
    };
    update();
    media.addEventListener("change", update);
    return () => { clearTimeout(timer); media.removeEventListener("change", update); };
  }, [ends, winner]);
  const name = (step: number) => {
    const index = tied.indexOf(winner);
    const id = tied[((index - (18 - Math.max(0, step))) % tied.length + tied.length) % tied.length];
    return (v.cards.find((c) => c.place.id === id) ?? (v.winner?.place.id === id ? v.winner : undefined))?.place.name ?? "";
  };
  // An iPhone picker's drum (Steve, 2026-12-02: Apple's style): five names on a turning cylinder, the
  // middle one in the band; each step turns it by one name.
  const moved = frame.previous >= 0 && frame.previous !== frame.step;
  return (
    <section class="card spin center">
      <p>{t("spinning")}</p>
      <div class="spin-window" aria-live="off" style={{ "--wheel-step": `${frame.travel}ms` }}>
        {frame.quiet ? frame.landed && <p class="spinname wheel-fade">{name(18)}</p> : (
          <div key={frame.step} class={`wheel-drum${moved ? " turning" : ""}`}>
            {DRUM.map((d) => (
              <p key={d} class={`spinname${d ? "" : " on"}`} aria-hidden={d ? "true" : undefined} style={`--d:${d};--far:${Math.abs(d)}`}>
                {name(frame.step + d)}
              </p>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/** Art colors are a named palette, as for the table's avatars. */
const SPARK_GELS = ["var(--gel-amber)", "var(--gel-honey)", "var(--gel-mint)"] as const;

function Reveal({ children }: { children: ComponentChildren }) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = root.current!;
    const clean: (() => void)[] = [];
    el.querySelectorAll<HTMLElement>("[data-reveal-move]").forEach((part) => {
      const move = part.dataset.revealMove!;
      if (move === "spark" && reduced()) return;
      clean.push(play(part, move, move === "stamp" ? (name) => {
        if (name === "stamp-hit") buzz([20, 40, 30]);
      } : undefined, move === "stamp" ? "stamp-settle" : undefined));
    });
    return () => clean.forEach((stop) => stop());
  }, []);
  return <div class="result-reveal" ref={root}>
    <div class="reveal-scrim" data-reveal-move="dim" aria-hidden="true" />
    {children}
  </div>;
}

function Result({ v }: { v: RoomView }) {
  const { me } = useApp();
  const r = v.result;
  const win = v.winner ?? v.cards.find((c) => c.place.id === r?.winner);
  const [poster, setPoster] = useState(false);
  useEffect(() => {
    if (v.phase === "result" && win && me?.user) void api("/api/me/last", { method: "POST", body: JSON.stringify({ code: v.code, name: win.place.name }) });
  }, [v.phase, win?.place.id]);
  if (v.phase === "spin") return <Spinner v={v} />;
  if (!r || !win) return <p class="muted center">{t("connecting")}</p>;
  const s = r.scores.find((x) => x.id === r.winner)!;
  const rateUrl = `${location.origin}${BASE}/r/${v.code}/rate`;
  const map = win.place.mapsUrl ?? "";
  const share = async () => {
    const vars = { name: win.place.name, map, rate: rateUrl };
    const text = v.at ? t("shareTextAt", { ...vars, when: whenLabel(v.at) }) : t("shareText", vars);
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch (e) {
        // Closed without sharing: that's all. Anything else (sharing not allowed here): copy instead.
        if ((e as Error)?.name === "AbortError") return;
      }
    }
    toast(t((await copyText(text)) ? "copied" : "copyFailed"));
  };
  const meal: MealEvent | null = v.at
    ? { uid: `${v.code}-${v.at}@changle.ca`, title: t("calendarTitle", { name: win.place.name }), at: v.at, minutes: 90, address: win.place.address, url: win.place.mapsUrl, note: t("table", { code: v.code }) }
    : null;
  return (
    <Reveal key={r.winner}>
      <h2 class="center winner-title" data-reveal-move="headline">{v.at ? t("winnerAt", { when: whenLabel(v.at) }) : t("winner")}</h2>
      <div class="winner-card" data-reveal-move="winner">
        <PlaceCard c={win} occasion={v.occasion} win />
        <span class="spark-burst" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} class="spark" data-reveal-move="spark" style={{ "--a": `${i * 30}deg`, "--spark-color": SPARK_GELS[i % SPARK_GELS.length] }} />)}</span>
        <span class="stamp" data-reveal-move="stamp" aria-hidden="true">{t("stamp")}</span>
      </div>
      {/* Where and how to get there come right under the pass (Codex's review, 2026-12-03). */}
      <p class="links winner-links" data-reveal-move="tail">
        {win.place.mapsUrl && <a class="btn quiet press" href={win.place.mapsUrl} target="_blank" rel="noopener">{t("map")}</a>}
        {win.place.phone && <a class="btn quiet press" href={`tel:${win.place.phone.replace(/[^\d+]/g, "")}`}>{t("call")}</a>}
        {meal && (
          // A planned meal into the calendar: iPhone and Mac open the .ics themselves, the rest get Google's page.
          <a
            class="btn quiet press"
            href={googleCalendarUrl(meal)}
            target="_blank"
            rel="noopener"
            onClick={(e) => {
              if (!opensIcs()) return;
              e.preventDefault();
              location.href = URL.createObjectURL(new Blob([ics(meal)], { type: "text/calendar" }));
            }}
          >
            {t("calendarAdd")}
          </a>
        )}
      </p>
      <Diners v={v} />
      <div class="reveal-tail" data-reveal-move="tail">
        <p class="muted small center">{t("votes", { yes: s.yes, veto: s.vetoes })}</p>
        {v.winner?.unsafe && <Message>{t(v.winner.unsafe === "budget" ? "winnerOverBudget" : "winnerUnsafe")}</Message>}
        {needsServer(v) && (
          <>
            <TableLimits l={v.table} />
            <Message>{t("tellServer")}</Message>
          </>
        )}
        <a class="btn quiet press wide" href={`${BASE}/r/${v.code}/rate`}>
          {t("rateAfter")}
        </a>
        {v.ratings.n > 0 && <p class="center">{t("tableScore", { n: v.ratings.liked, m: v.ratings.n })}</p>}
        {/* The made-up restaurants aren't Google's: the banner says so instead. */}
        {!v.demo && <p class="google muted small">{t("google")}</p>}
        {(v.you.host || !v.members.find((m) => m.host)?.online) && (
          <>
            {/* Steve, 2026-11-25: a way back to round 2's cards from here, to pick again. */}
            {v.ratings.n === 0 && (
              <Btn kind="quiet" wide onClick={() => send({ t: "back", phase: "result" })}>
                ‹ {t("backToCards")}
              </Btn>
            )}
            <Btn kind="quiet" onClick={() => send({ t: "again" })}>
              {t("again")}
            </Btn>
          </>
        )}
      </div>
      {/* Getting there is what everyone needs next; the poster for the group sits beside it (Codex's review, 2026-12-03). */}
      <Dock>
        {win.place.mapsUrl && (
          <a class="btn primary press" href={directionsUrl(win.place, win.drive)} target="_blank" rel="noopener" data-reveal-move="tail">
            <Navigation aria-hidden="true" />{t("directions")}
          </a>
        )}
        <Btn kind={win.place.mapsUrl ? "quiet" : "primary"} wide={!win.place.mapsUrl} reveal onClick={() => setPoster(true)}><Share2 aria-hidden="true" />{t("share")}</Btn>
      </Dock>
      {poster && <PosterSheet v={v} win={win} close={() => setPoster(false)} words={() => void share()} />}
    </Reveal>
  );
}

/** Who's eating: the table's faces in a row, popping in once the stamp is down (Steve, 2026-12-02). */
function Diners({ v }: { v: RoomView }) {
  const names = v.members.map((m) => memberName(v, m));
  const shown = v.members.slice(0, 8);
  return (
    <div class="diners" data-reveal-move="diners">
      <span class="diner-faces" aria-hidden="true">
        {shown.map((m, i) => (
          <span key={m.id} class="diner" style={`--i:${i};background:${AVATAR_GELS[i % AVATAR_GELS.length]}`}>
            {Array.from(names[i])[0]}
          </span>
        ))}
      </span>
      <span class="small muted">{t("posterTogether", { names: names.slice(0, 6).join(t("listSep")) + (names.length > 6 ? "…" : "") })}</span>
    </div>
  );
}

/** What the poster says, from the table and its winner. */
function posterInput(v: RoomView, win: CardView): PosterInput {
  const c = CUISINES[win.place.cuisine];
  const names = v.members.map((m) => memberName(v, m));
  const shown = names.slice(0, 6);
  return {
    title: v.at ? t("winnerAt", { when: whenLabel(v.at) }) : t("winner"),
    table: t("table", { code: v.code }),
    brand: t("posterBrand"),
    name: win.place.name,
    emoji: c.emoji,
    info: [`${c.emoji} ${tx(c)}`, price(win.place), win.place.rating ? `★ ${win.place.rating.toFixed(1)}` : "", win.drive ? t("driveMin", { n: win.driveMin }) : t("walkMin", { n: win.walkMin })].filter(Boolean).join(" · "),
    address: win.place.address,
    members: names,
    together: t("posterTogether", { names: shown.join(t("listSep")) + (names.length > shown.length ? "…" : "") }),
    photo: win.place.photo ? `${BASE}/api/photo?u=${encodeURIComponent(win.place.photo)}` : undefined,
    photoBy: win.place.photo && win.place.photoBy?.name ? t("posterPhotoBy", { name: win.place.photoBy.name }) : undefined,
    credit: v.demo ? t("posterDemo") : t("google"),
    qr: win.place.mapsUrl,
    qrLabel: t("posterScan"),
    stamp: t("stamp"),
  };
}

/**
 * The poster (Steve, 2026-12-02): one picture of where the table eats, made on this phone, to send
 * (where the phone can share pictures), save, or press and hold in WeChat. The words alone still go too.
 */
function PosterSheet({ v, win, close, words }: { v: RoomView; win: CardView; close: () => void; words: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [failed, setFailed] = useState(false);
  useBackCloses(true, close);
  useEffect(() => {
    let gone = false;
    void (async () => {
      try {
        const canvas = await drawPoster(posterInput(v, win));
        const blob = await posterBlob(canvas);
        if (gone) return;
        if (!blob) return setFailed(true);
        setFile(new File([blob], `suibian-${v.code}.png`, { type: "image/png" }));
        // A data address, not a blob one: WeChat's press-and-hold saves only pictures it can read.
        setUrl(canvas.toDataURL("image/png"));
      } catch {
        if (!gone) setFailed(true);
      }
    })();
    return () => {
      gone = true;
    };
  }, []);
  const canSend = !!file && !!navigator.canShare?.({ files: [file] });
  // Pulled down by its head, it goes, as an iOS sheet does; let go early and it settles back
  // (Codex's review, 2026-12-03: the grabber only looked like one). The page brightens as it goes.
  const sheet = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; t: number } | null>(null);
  const gone = useRef(false);
  const pulled = (dy: number) => {
    if (sheet.current) sheet.current.style.transform = dy ? `translateY(${dy}px)` : "";
    if (scrim.current) scrim.current.style.opacity = dy && sheet.current ? String(Math.max(0, 1 - dy / sheet.current.offsetHeight)) : "";
  };
  const settling = (on: boolean) => [sheet.current, scrim.current].forEach((el) => el?.classList.toggle("settling", on));
  const letGo = (e: PointerEvent, cancel = false) => {
    const d = drag.current;
    drag.current = null;
    const el = sheet.current;
    if (!d || !el) return;
    const dy = cancel ? 0 : Math.max(0, e.clientY - d.y);
    const flick = dy > 24 && dy / Math.max(1, e.timeStamp - d.t) > 0.6;
    settling(true);
    if (dy < el.offsetHeight / 4 && !flick) return pulled(0);
    const done = () => {
      if (gone.current) return;
      gone.current = true;
      close();
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return done();
    el.addEventListener("transitionend", done, { once: true });
    setTimeout(done, 600);
    pulled(el.offsetHeight);
  };
  return (
    <>
    {/* An iOS sheet: it comes up from the bottom over a dimmed page; a tap on the page closes it. */}
    <div class="sheet-scrim" ref={scrim} aria-hidden="true" onClick={close} />
    <div class="poster-sheet" ref={sheet} role="dialog" aria-modal="true" aria-labelledby="poster-title">
      <div
        class="sheet-head"
        onPointerDown={(e) => {
          if ((e.target as Element).closest("button")) return;
          drag.current = { y: e.clientY, t: e.timeStamp };
          e.currentTarget.setPointerCapture(e.pointerId);
          settling(false);
        }}
        onPointerMove={(e) => drag.current && pulled(Math.max(0, e.clientY - drag.current.y))}
        onPointerUp={(e) => letGo(e)}
        onPointerCancel={(e) => letGo(e, true)}
      >
        <i class="grabber" aria-hidden="true" />
        <h2 id="poster-title">{t("share")}</h2>
        <button type="button" class="sheet-close press" aria-label={t("posterClose")} onClick={close}><X aria-hidden="true" /></button>
      </div>
      {url ? (
        <img class="poster-img" src={url} alt={t("posterAlt", { name: win.place.name })} />
      ) : (
        <p class="center big">{t(failed ? "posterFailed" : "posterMaking")}</p>
      )}
      <div class="poster-actions">
        {canSend && (
          <Btn kind="primary" wide onClick={() => void navigator.share({ files: [file!], text: win.place.name }).catch(() => {})}>
            {t("posterSend")}
          </Btn>
        )}
        {url && (
          <a class={`btn press wide ${canSend ? "quiet" : "primary"}`} href={url} download={`suibian-${v.code}.png`}>
            {t("posterSave")}
          </a>
        )}
        {url && <p class="muted small center">{t("posterHold")}</p>}
        <Btn kind="quiet" wide onClick={words}>{t("posterWords")}</Btn>
      </div>
    </div>
    </>
  );
}
