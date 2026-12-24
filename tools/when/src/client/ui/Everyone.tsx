// Everyone's times: the best time over the table, who is still to answer, and the grid with each
// cell as full as the share of people who are free. The names over the grid pick whose times it
// counts. The host's own tools stay behind one button.
import { Armchair, Pencil, Repeat2, Send, SlidersHorizontal } from "lucide-preact";
import { BASE } from "../../base";
import { useMemo, useState } from "preact/hooks";
import { layOf, parseSlot, reason, sameName, tally } from "../../engine";
import type { Day, Person, SlotKey, Tally } from "../../engine";
import { UNNAMED, type Gathering } from "../gathering";
import { t } from "../i18n";
import { HoverCard } from "./Answers";
import { Foot, glued, Keep, still, useLang, useMedia } from "./common";
import { Face } from "./Faces";
import { Glance, GLANCE_FROM } from "./Glance";
import { HeatGrid } from "./Grid";
import { HereLine, type Done } from "./Here";
import { Hero, type HeroTime } from "./Hero";
import type { Ping } from "./pings";
import type { View } from "./view";
import { WeatherCredit, WeatherLine } from "./Weather";

const NTH = ["heroFirst", "heroSecond", "heroThird"] as const;

export function Everyone({
  g,
  view,
  at,
  onAt,
  sitDown,
  done,
  wide,
  busy,
  onFill,
  onGuest,
  onShare,
  onNudge,
  onSeats,
  onAuto,
  onDeadline,
  onManage,
  onPick,
  ...rest
}: {
  g: Gathering;
  view: View;
  /** which of the best three is shown */
  at: number;
  onAt: (at: number) => void;
  sitDown: string | null;
  done: Done | null;
  wide: boolean;
  /** the time is being set */
  busy: boolean;
  onFill: () => void;
  onGuest: (id: string) => void;
  onShare: () => void;
  onNudge: () => void;
  onSeats: () => void;
  onAuto: (on: boolean) => void;
  onDeadline: () => void;
  onManage: () => void;
  onPick: (x: Tally) => void;
} & AllProps) {
  const lang = useLang();
  const { state, top, say } = view;
  const now = top[Math.min(at, top.length - 1)];
  const weather = top.map((x) => view.weatherOf(x.day, x.part, x.meet?.from, x.meet?.to));
  // 人齐了 is for a table that is full: where the host never said how many there will be, nobody knows that
  const full = (x: Tally) => view.allIn && x.yes.length === view.people.length && !x.meet;
  // one answer alone makes no best time yet: the table waits for the others, with that one at it
  const alone = !!now && view.answered < 2;
  const times: HeroTime[] = (alone ? [] : top).map((x, i) => ({
    key: x.slot,
    label: `${say.full(x.day, x.part)}: ${reason(x, view.people, lang)}`,
    head: (
      <>
        <p class="hero-kick" data-full={full(x) ? "" : undefined}>
          {t(full(x) ? "heroFull" : NTH[i])}
        </p>
        <When text={say.short(x.day, x.part, x.meet?.from, x.meet?.to)} />
        <p class="hero-date">
          <Keep text={say.under(x.day, x.part, x.meet?.from, x.meet?.to)} />
        </p>
        <p class="hero-who">{glued(reason(x, view.people, lang))}</p>
        <WeatherLine as="p" weather={weather[i]} soon={view.weatherSoon(x.day)} />
        {say.call && <Elsewhere at={say.elsewhere(x.day, x.part, x.meet?.from, x.meet?.to)} />}
      </>
    ),
  }));
  // several have answered, and not one of them is free at any of it: other days, then
  const nobody = times.length === 0 && !view.done && !view.none && view.answered >= 2;
  /** still waiting for people: how many are to come, or the question, to the host, how many that is */
  const waitsFor = alone || (times.length === 0 && !view.done && !view.none && !nobody);
  const asks = waitsFor && g.host && !view.known;
  if (times.length === 0) {
    const [title, line] = alone
      ? (["heroWait", "heroAlone"] as const)
      : view.done
        ? (["heroDone", "heroDoneLine"] as const)
        : view.none
          ? (["heroNone", view.none === "must" ? "bestWaitMust" : "bestFew"] as const)
          : nobody
            ? (["heroNone", "heroNobody"] as const)
            : (["heroWait", "heroWaitLine"] as const);
    times.push({
      key: "none",
      label: t(title),
      head: (
        <>
          <h2 class="hero-when hero-none">{t(title)}</h2>
          {asks ? (
            <button type="button" class="chip hero-ask" onClick={(e) => (e.stopPropagation(), onSeats())}>
              <Armchair size={18} strokeWidth={2.2} aria-hidden="true" focusable="false" />
              {t("seatsTitle")}
            </button>
          ) : (
            <p class="hero-who">{waitsFor && view.answered > 0 && view.left > 0 ? t("chairsLeft", { n: view.left }) : t(line, { n: nobody ? view.answered : state.minPeople })}</p>
          )}
        </>
      ),
    });
  }
  const names = view.waiting.join(lang === "zh" ? "、" : ", ");
  // the one chair left, and whoever holds the phone (the host too) isn't sitting on any
  const mineLeft = !names && view.left === 1 && !g.me;
  const late = state.deadline !== null && Date.now() >= state.deadline;
  /** the deadline still ahead, in a word or two */
  const by = state.deadline !== null && !late ? say.soon(state.deadline, Date.now()) : null;
  // before two people have answered there is nothing to decide: the thing to do is to ask more of them
  const deciding = g.host && !!now && view.answered >= 2;
  const waits = !g.host && !!g.me && !wide && !view.done;
  // from two answers on, what's passed on is how far it has got
  const telling = view.answered >= 2 ? "afterTell" : "share";

  return (
    <section class="everyone">
      {(!wide || g.host) && (
        <div class="all-top">
          {!wide && !view.done ? (
            <button type="button" class="chip" onClick={onFill}>
              <Pencil size={16} strokeWidth={2.4} aria-hidden="true" focusable="false" />
              {t(g.me ? "modeEdit" : "modeFill")}
            </button>
          ) : (
            <span />
          )}
          {g.host && (
            <button type="button" class="chip" onClick={onManage}>
              <SlidersHorizontal size={16} strokeWidth={2.4} aria-hidden="true" focusable="false" />
              {t("hostTitle")}
            </button>
          )}
        </div>
      )}

      <Hero times={times} at={Math.min(at, times.length - 1)} onAt={onAt} guests={view.guestsAt(now ?? null)} mine={view.mine} exact={view.known} activity={view.activity} sitDown={sitDown} onGuest={onGuest} />
      <HereLine here={g.here} people={state.people} done={done} />

      {/* who is still to come; and, while nobody has said how many that is, the host is asked (over the table, until two have answered) */}
      {!view.done && (view.left > 0 || view.answered > (view.known ? 0 : 1)) && (
        <div class="missing">
          <p data-late={late && view.left > 0 ? "" : undefined}>
            {names
              ? t(late ? "missingLate" : "missingLine", { n: view.left, names })
              : mineLeft
                ? t("chairsYou")
                : view.left > 0
                ? t(late ? "chairsLate" : "chairsLeft", { n: view.left })
                : view.known
                  ? t(state.invited.length > 0 ? "missingNone" : "chairsNone", { n: view.answered })
                  : t("answered", { n: view.answered })}
          </p>
          {mineLeft ? (
            !wide && (
              <button type="button" class="chip" onClick={onFill}>
                {t("modeFill")}
              </button>
            )
          ) : view.left > 0 ? (
            <button type="button" class="chip" onClick={onNudge}>
              {t("wordsNudge")}
            </button>
          ) : (
            g.host &&
            !view.known && (
              <button type="button" class="chip" onClick={onSeats}>
                {t("seatsOf")}
              </button>
            )
          )}
        </div>
      )}
      {/* 坐满就自动定, 到点就自动定: the host needn't come back at all. With everyone in and a time for all of them there's nothing to wait for: the button sets it */}
      {!view.done && g.host && (view.left > 0 || (by && !view.ready)) && (
        <button type="button" class="auto" role="switch" aria-checked={state.auto} onClick={() => onAuto(!state.auto)}>
          <span>
            <b>{t(view.left > 0 ? "autoTitle" : "autoDue")}</b>
            <small>{by ? t(view.left > 0 ? "autoWhyBy" : "autoDueWhy", { when: by }) : t("autoWhy")}</small>
          </span>
          <i aria-hidden="true" />
        </button>
      )}
      {/* one person who never answers would hold it up for good */}
      {!view.done && g.host && state.auto && view.left > 0 && !by && (
        <button type="button" class="link-btn center" onClick={onDeadline}>
          {t("autoLate")}
        </button>
      )}

      <AllTimes g={g} view={view} {...rest} />
      {!alone && weather.some(Boolean) && <WeatherCredit />}

      <Foot class={waits ? "foot-wait" : "foot-plain"}>
        {waits ? (
          // a guest who has filled in is done: say what happens next, and leave telling the group at
          // hand. That's how the host hears of it: with nobody missing, it's the thing to do
          <>
            <div class="foot-say">
              <b>{t(view.allIn ? "allIn" : "youreIn")}</b>
              <small>{state.auto && by && !state.settled && !view.allIn ? t("autoSoonBy", { when: by }) : t(state.settled ? "autoNow" : !view.allIn ? (state.auto && view.left > 0 ? "autoSoon" : "youreInLine") : now ? "allInLine" : "allInNone")}</small>
            </div>
            <button type="button" class={`btn ${view.allIn ? "btn-amber" : "btn-ghost"}`} onClick={onShare}>
              <Send size={20} strokeWidth={2.4} aria-hidden="true" focusable="false" />
              {t(view.answered >= 2 ? telling : "callMore")}
            </button>
          </>
        ) : view.done || (nobody && g.host) ? (
          <a class="btn btn-ink btn-lg" href={`${BASE}/?again=${state.code}`}>
            <Repeat2 size={20} strokeWidth={2.4} aria-hidden="true" focusable="false" />
            {t(view.done ? "again" : "againOther")}
          </a>
        ) : deciding ? (
          <>
            <button type="button" class="btn btn-white btn-round" aria-label={t(telling)} onClick={onShare}>
              <Send size={22} strokeWidth={2.3} aria-hidden="true" focusable="false" />
            </button>
            <button type="button" class="btn btn-ink btn-lg" disabled={busy} aria-busy={busy} onClick={() => onPick(now)}>
              {t("settleOn", { when: say.short(now.day, now.part, now.meet?.from, now.meet?.to) })}
            </button>
          </>
        ) : !g.me && !wide && !view.done ? (
          <>
            <button type="button" class="btn btn-white btn-round" aria-label={t(telling)} onClick={onShare}>
              <Send size={22} strokeWidth={2.3} aria-hidden="true" focusable="false" />
            </button>
            <button type="button" class="btn btn-ink btn-lg" onClick={onFill}>
              {t("modeFill")}
            </button>
          </>
        ) : (
          <button type="button" class="btn btn-ink btn-lg" onClick={onShare}>
            <Send size={20} strokeWidth={2.4} aria-hidden="true" focusable="false" />
            {t(telling)}
          </button>
        )}
      </Foot>
    </section>
  );
}

/** The best time in large; one with long hours ("周日 10:00–11:30", "Sun 9 am–12 pm") a size down, so it stays on one line. */
function When({ text }: { text: string }) {
  // about how many times its own size it is wide, in the display font
  const wide = [...text].reduce((sum, ch) => sum + (ch >= "\u2e80" ? 1 : ch === " " || ch === ":" ? 0.33 : 0.7), 0);
  return (
    <h2 class="hero-when" data-long={wide > 7.6 ? "" : undefined}>
      {text}
    </h2>
  );
}

/** When a time is where the others are, two of them at most: "中国 周日 9–14 点". The ticket has them all. */
function Elsewhere({ at }: { at: readonly { name: string; when: string }[] }) {
  const some = at.slice(0, 2);
  return (
    <p class="hero-there">
      {some.map(({ name, when }, i) => (
        <span key={name}>
          <b>{name}</b> {when}
          {/* (never on a line of its own) */}
          {i === some.length - 1 && at.length > some.length && " …"}
        </span>
      ))}
    </p>
  );
}

type AllProps = {
  pings: ReadonlyMap<SlotKey, Ping>;
  only: ReadonlySet<string>;
  onOnly: (ids: ReadonlySet<string>) => void;
  onOpen: (slot: SlotKey) => void;
  /** a host opens someone's sheet; everyone else picks whose times the grid counts */
  onPerson: (id: string) => void;
  /** a sheet is open over the page */
  covered: boolean;
};

/** All the times, and whose they are: the grid counts the people picked, or everyone while nobody is. */
export function AllTimes({ g, view, pings, only, onOnly, onOpen, onPerson, covered }: { g: Gathering; view: View } & AllProps) {
  const lang = useLang();
  const mouse = useMedia("(hover: hover) and (pointer: fine)");
  const [hovered, setHovered] = useState<{ slot: SlotKey; x: number; top: number; bottom: number } | null>(null);
  const { state, people, say } = view;
  const picked = people.filter((p) => only.has(p.id));
  const some = picked.length > 0 ? picked : null;
  const tallies = some ? tally({ days: state.days, grain: state.grain, hours: state.hours, people: some.map((p) => ({ ...p, must: false })), minPeople: 0 }) : view.tallies;
  const best = some ? null : (view.top[0]?.slot ?? null);
  // 凌晨 has a row only where someone is free then
  const night = people.some((p) => Object.keys(p.answers).some((slot) => slot.endsWith(":dawn")));
  const parts = view.parts.filter((part) => part !== "dawn" || night || view.settledSlot?.endsWith(":dawn") || say.call);
  const lay = useMemo(() => layOf(state, parts, say.tz), [state.days.join(), state.grain, parts.join(), say.tz]);
  const toggle = (id: string) => {
    const next = new Set(only);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onOnly(next);
  };
  // a row filled in for someone who has since filled in for themselves: one to remove
  const twice = g.host ? people.filter((p) => p.proxy && people.some((o) => !o.proxy && sameName(o.name, p.name))) : [];
  if (people.length === 0) return null;
  // 一眼看全部日子: with more than two weeks to look through, a small calendar of them comes first
  const total = (some ?? people).length;
  const glance = lay.days.length < GLANCE_FROM ? null : lay.days.map((day) => ({ day, yes: Math.max(0, ...tallies.filter((x) => say.dayOf(x.day, x.part) === day).map((x) => x.yes.length)) })).map((x) => ({ ...x, share: total ? x.yes / total : 0 }));
  const goDay = (day: Day) => {
    const head = document.querySelector<HTMLElement>(`.grid-all [data-head="${day}"]`);
    head?.closest(".grid-band")?.scrollIntoView({ block: "center", behavior: still() ? "auto" : "smooth" });
    head?.animate?.([{ transform: "none" }, { transform: "scale(1.35)" }, { transform: "none" }], { duration: 700, delay: 250, easing: "ease-in-out" });
  };
  const tag = (p: Person) => (p.id === g.me?.id || p.id === UNNAMED ? t("you") : p.proxy ? t("proxyTag") : null);
  return (
    <section class="all">
      <div class="all-head">
        <h2>{t("allTitle")}</h2>
        {some && (
          <button type="button" class="link-btn" onClick={() => onOnly(new Set())}>
            {t("onlyAll")}
          </button>
        )}
      </div>
      <ul class="people" aria-label={t("peopleTitle")} data-picking={some ? "" : undefined}>
        {people.map((p) => (
          <li key={p.id}>
            <button type="button" class="person" aria-pressed={some ? only.has(p.id) : undefined} onClick={() => (some || !g.host || p.id === UNNAMED ? toggle(p.id) : onPerson(p.id))}>
              <Face name={p.name || t("youShort")} tone={view.tones.get(p.id) ?? 0} size={32} />
              <b>{p.name || t("youShort")}</b>
              {tag(p) && p.name && <small>{tag(p)}</small>}
              {p.must && <small class="must">{t("must")}</small>}
            </button>
          </li>
        ))}
      </ul>
      {twice.map((p) => (
        <p key={p.id} class="note">
          {t("proxyTwice", { name: p.name })}
        </p>
      ))}
      {glance && <Glance days={glance} best={best ? say.dayOf(parseSlot(best)!.day, parseSlot(best)!.part) : null} today={view.today} lang={lang} onGo={goDay} />}
      <HeatGrid
        lay={lay}
        say={say}
        today={view.today}
        tallies={tallies}
        people={some ?? people}
        best={best}
        settled={view.settledSlot}
        pings={pings}
        over={view.over}
        onOpen={onOpen}
        onHover={(at) => mouse && setHovered(at)}
      />
      <p class="hint">{some ? t("onlySome", { names: some.map((p) => p.name || t("youShort")).join(lang === "zh" ? "、" : ", ") }) : t("allHint")}</p>
      {hovered && !covered && <HoverCard at={hovered} tally={tallies.find((x) => x.slot === hovered.slot)} people={some ?? people} say={say} />}
    </section>
  );
}
