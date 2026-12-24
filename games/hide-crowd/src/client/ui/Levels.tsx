// 闯关, on one phone (Steve, 2026-12-22: "关卡太少了"): the map (a chapter is a place, seen from the air with
// nobody in it, its eight levels a trail across its floor, your 团子 on the one you're up to), what a level
// asks before it starts, its three goals by the clock while it's on, and its stars once it's over. The levels
// themselves are room/levels.ts; what this phone has got through, client/levels.ts.
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { ARENAS, type ArenaId, type Mode } from "../../engine";
import { CHAPTER, isLimit, levelAt, LEVELS, type LevelSpec } from "../../room/levels";
import type { ClientMsg, LevelView, RoomView } from "../../room/protocol";
import { art } from "../base";
import { t, type Key } from "../i18n";
import { allStars, goalCount, goalText, hatName, hintFor, isOpen, LET_BY, levelHead, levelName, rivalsOf, starCount, twistsOf, whereNow, type LevelRecord, type Records } from "../levels";
import { usePlacesAhead } from "../placeFiles";
import { reducedNow } from "../prefs";
import { say, sfx } from "../sound";
import { track } from "../track";
import { preloadArena } from "./Arena";
import { HATS, type Hat } from "../dango";
import { Icon, Sheet } from "./chrome";
import { Dango } from "./Dango";
import { HatChip, HatRack, type Wardrobe } from "./Hats";
import { ModeFilm } from "./ModeCard";
import { MODE_HOW, PLAY_ICON, PLAY_LINE, PLAY_NAME } from "./modes";
import { clockText } from "./Play";
import { isLong, Mine } from "./Result";

export function Star(props: { on?: boolean; size?: number; class?: string }) {
  return (
    <svg class={`star${props.on ? " is-on" : ""}${props.class ? ` ${props.class}` : ""}`} width={props.size ?? 16} height={props.size ?? 16} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.8l2.75 5.75 6.3.85-4.6 4.4 1.13 6.25L12 17l-5.58 3.05 1.13-6.25-4.6-4.4 6.3-.85z" />
    </svg>
  );
}

function Heart(props: { on: boolean }) {
  return (
    <svg class={`heart${props.on ? " is-on" : ""}`} width={16} height={16} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 20.4S4.2 15.7 4.2 10a4.4 4.4 0 0 1 7.8-2.8A4.4 4.4 0 0 1 19.8 10c0 5.7-7.8 10.4-7.8 10.4z" />
    </svg>
  );
}

export const bits = (stars: number) => [0, 1, 2].map((index) => !!(stars & (1 << index)));

// ---------- the map ----------

/** where a chapter's eight stand on its board (0 to 100 across and down): a wave across a wide one, there and back on a narrow one */
const WAVE: readonly (readonly [number, number])[] = [[0, 62], [14.5, 8], [28.5, 74], [43, 18], [57, 84], [71, 14], [85, 72], [100, 6]];
const BACK_AND_FORTH: readonly (readonly [number, number])[] = [[0, 14], [33, 0], [67, 18], [100, 6], [100, 88], [67, 100], [33, 80], [0, 96]];
/** the trail runs on past the first and the last, off the edges */
const WAVE_ENDS = { from: [-16, 30], to: [116, 44] } as const;
const BACK_ENDS = { from: [-24, 34], to: [-24, 84] } as const;

/** A smooth line through all of them (each stretch a curve that leaves and arrives along its neighbours), from one of them to another. */
function trail(points: readonly (readonly [number, number])[], start: number, end: number): string {
  const at = (index: number) => points[Math.min(points.length - 1, Math.max(0, index))];
  let line = `M${points[start][0]} ${points[start][1]}`;
  for (let index = start; index < end; index++) {
    const [before, from, to, after] = [at(index - 1), at(index), at(index + 1), at(index + 2)];
    const out = [from[0] + (to[0] - before[0]) / 6, from[1] + (to[1] - before[1]) / 6];
    const into = [to[0] - (after[0] - from[0]) / 6, to[1] - (after[1] - from[1]) / 6];
    line += `C${[...out, ...into, ...to].map((value) => value.toFixed(1)).join(" ")}`;
  }
  return line;
}

function Trail(props: { kind: "wave" | "back"; reached: number }) {
  const { kind, reached } = props;
  const ends = kind === "wave" ? WAVE_ENDS : BACK_ENDS;
  const points = [ends.from, ...(kind === "wave" ? WAVE : BACK_AND_FORTH), ends.to];
  const last = points.length - 1;
  return (
    <svg class={`trail is-${kind}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {reached < last && <path class="trail-ahead" d={trail(points, reached, last)} />}
      {reached > 0 && <path class="trail-done" d={trail(points, 0, reached)} />}
    </svg>
  );
}

/** The three halves of playing by yourself: the levels, today's one, or whatever you like. `due`: today's is still to be got through. */
export function SoloTabs(props: { tab: SoloTab; due: boolean; onTab: (tab: SoloTab) => void }) {
  return (
    <div class="solo-tabs" role="tablist">
      {(["levels", "today", "free"] as const).map((tab) => (
        <button type="button" key={tab} role="tab" aria-selected={props.tab === tab} class={props.tab === tab ? "is-on" : ""} aria-label={tab === "today" && props.due ? t("todayDot") : undefined} onClick={() => props.onTab(tab)}>
          {t(tab === "levels" ? "soloLevels" : tab === "today" ? "soloToday" : "soloFree")}
          {tab === "today" && props.due && <i class="solo-due" aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
}
export type SoloTab = "levels" | "today" | "free";

/**
 * The map. `from`: the level your 团子 last stood on (it hops on to where you're up to now); `picked`: a level
 * just played, for the map to open at.
 */
export function LevelMap(props: { records: Records; seat: number; from?: number; picked?: number; wardrobe: Wardrobe; onSeen: () => void; send: (message: ClientMsg) => void }) {
  const { records, seat, wardrobe } = props;
  const now = whereNow(records);
  const [asked, setAsked] = useState<number | null>(null);
  const [hats, setHats] = useState(false);
  const map = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  // (the arena and the place you're up to, fetched while you look at the map: a level starts at once)
  useEffect(() => {
    if (!location.search.includes("flat=1")) void preloadArena().catch(() => undefined);
  }, []);
  usePlacesAhead(true, [levelAt(now)!.arena]);
  useLayoutEffect(() => {
    const node = (id: number) => map.current?.querySelector<HTMLElement>(`[data-level="${id}"]`) ?? null;
    (node(props.picked && props.picked !== now ? props.picked : now) ?? node(now))?.scrollIntoView({ block: "center", inline: "center" });
    // one level on: it hops there
    const [from, to] = [node(props.from ?? now), node(now)];
    props.onSeen();
    if (!from || !to || from === to || from.parentElement !== to.parentElement || reducedNow() || !marker.current) return;
    const [a, b] = [from.getBoundingClientRect(), to.getBoundingClientRect()];
    const [dx, dy] = [a.left + a.width / 2 - b.left - b.width / 2, a.top - b.top];
    marker.current.animate(
      [{ translate: `${dx}px ${dy}px` }, { translate: `${dx * 0.55}px ${Math.min(dy, 0) - 34}px`, offset: 0.45, easing: "ease-in" }, { translate: "0 0" }],
      { duration: 620, delay: 420, fill: "backwards", easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
    );
    const timer = window.setTimeout(() => sfx.hop(), 420);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div class="page-body level-map" ref={map}>
      <h1 class="sr-only">{t("levelsTitle")}</h1>
      {ARENAS.map((arena, chapter) => (
        <Chapter key={arena} arena={arena} chapter={chapter} records={records} now={now} seat={seat} hat={wardrobe.hat} marker={marker} onAsk={setAsked} onHats={() => setHats(true)} />
      ))}
      <Sheet open={hats} title={t("hats")} onClose={() => setHats(false)} wide>
        <HatRack {...wardrobe} records={records} seat={seat} />
      </Sheet>
      <LevelSheet
        id={asked}
        records={records}
        onClose={() => setAsked(null)}
        onStart={(id) => {
          setAsked(null);
          // (the first of a visit is its start, which the site has counted)
          if (props.picked) track("again", "one");
          // (what it asks has just been read: no card)
          props.send({ t: "level", id, card: false });
        }}
      />
    </div>
  );
}

function Chapter(props: { arena: ArenaId; chapter: number; records: Records; now: number; seat: number; hat: Hat; marker: { current: HTMLSpanElement | null }; onAsk: (id: number) => void; onHats: () => void }) {
  const { arena, chapter, records, now } = props;
  const first = chapter * CHAPTER + 1;
  const list = LEVELS.slice(first - 1, first - 1 + CHAPTER);
  const got = allStars(records.slice(first - 1, first - 1 + CHAPTER));
  // (how far the trail is lit: to the last one that may be played, and on past the end once all are through)
  const open = list.filter((_, index) => isOpen(records, first + index)).length;
  const reached = open === CHAPTER && isOpen(records, first + CHAPTER) ? CHAPTER + 1 : open;
  return (
    <section class={`chapter is-${arena}${open ? "" : " is-shut"}`} aria-labelledby={`chapter-${arena}`}>
      <img class="chapter-picture" src={art(`map-${arena}.webp`)} alt="" width={1280} height={560} loading={chapter > Math.floor((now - 1) / CHAPTER) + 1 ? "lazy" : "eager"} decoding="async" draggable={false} />
      <header class="chapter-head">
        <small>{t("chapterNo", { n: chapter + 1 })}</small>
        <h2 id={`chapter-${arena}`}>{t(arena)}</h2>
        <span class={`chapter-stars${got === CHAPTER * 3 ? " is-all" : ""}`} aria-label={t("chapterStars", { n: got, k: CHAPTER * 3 })}>
          <Star on size={16} />
          <b class="tabular">
            {got}/{CHAPTER * 3}
          </b>
        </span>
      </header>
      <HatChip hat={HATS[chapter]} on={props.hat === HATS[chapter]} records={records} seat={props.seat} onOpen={props.onHats} />
      <div class="chapter-board">
        <Trail kind="wave" reached={reached} />
        <Trail kind="back" reached={reached} />
        {list.map((spec, index) => {
          const id = first + index;
          const record = records[id - 1];
          const shut = !isOpen(records, id);
          const [x, y] = WAVE[index];
          const [px, py] = BACK_AND_FORTH[index];
          return (
            <button
              type="button"
              key={id}
              data-level={id}
              class={`level is-${spec.play}${index === CHAPTER - 1 ? " is-boss" : ""}${shut ? " is-shut" : ""}${id === now ? " is-now" : ""}${record.stars ? " is-through" : ""}`}
              style={{ "--x": `${x}%`, "--y": `${y}%`, "--px": `${px}%`, "--py": `${py}%` }}
              aria-label={shut ? t("levelShut", { i: id, name: levelName(id) }) : t("levelLabel", { i: id, name: levelName(id), n: starCount(record) })}
              onClick={() => props.onAsk(id)}
            >
              <span class="level-disc">
                <b class="tabular">{id}</b>
                <i class="level-kind">
                  <Icon name={shut ? "lock" : PLAY_ICON[spec.play]} size={14} />
                </i>
              </span>
              <span class="level-stars">
                {bits(record.stars).map((on, star) => (
                  <Star key={star} on={on} size={15} />
                ))}
              </span>
              {id === now && (
                <span class="level-you" ref={props.marker}>
                  <Dango seat={props.seat} mood="happy" />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** How a level is played, in a little film and a line: its way to play, or, in a 混战 that's about its four spots or about staying hidden, that. */
export function howOf(spec: LevelSpec): { film: { mode: Mode; walk: boolean }; line: Key } {
  const [first] = spec.goals;
  const quiet = spec.play === "classic" && (first.k === "quest" || isLimit(first.k));
  const mode = spec.play === "gauntlet" ? "classic" : spec.play;
  return { film: { mode, walk: quiet }, line: quiet ? (first.k === "quest" ? "howQuest" : "howHold") : spec.play === "gauntlet" ? PLAY_LINE.gauntlet : MODE_HOW[mode] };
}

/** What a level asks, before it starts: a film of how it's played, what's odd about it, its three goals and who's against you. */
function LevelSheet(props: { id: number | null; records: Records; onClose: () => void; onStart: (id: number) => void }) {
  // (its words stay while the sheet goes)
  const id = props.id ?? 1;
  const spec = levelAt(id)!;
  const record = props.records[id - 1];
  const shut = !isOpen(props.records, id);
  const how = howOf(spec);
  return (
    <Sheet open={props.id !== null} title={`${t("levelNo", { n: id })} · ${levelName(id)}`} onClose={props.onClose} wide>
      <div class={`level-sheet is-${spec.play}`}>
        <div class="level-sheet-film">
          <ModeFilm {...how.film} eager />
          <p>
            <Icon name={PLAY_ICON[spec.play]} size={18} />
            <strong>{t(PLAY_NAME[spec.play])}</strong>
          </p>
          <small>{t(how.line)}</small>
        </div>
        <div class="level-sheet-text">
          <GoalList spec={spec} stars={record.stars} />
          <Twists spec={spec} />
          <p class="level-rivals">
            <span>{t("levelRivals")}</span>
            {rivalsOf(spec).map(({ level, text }) => (
              <b key={level} class={`is-level-${level + 1}`}>
                {text}
              </b>
            ))}
            {!!spec.seconds && !spec.twists?.includes("hold") && <b class="tabular">{t("levelTime", { n: clockText(spec.seconds) })}</b>}
          </p>
        </div>
      </div>
      <div class="level-sheet-go">
        <button type="button" class="btn btn-primary btn-lg btn-block" disabled={shut} onClick={() => props.onStart(id)}>
          {shut ? t("levelShutWhy", { n: id - 1 }) : t(record.stars ? "levelRetry" : "levelStart")}
        </button>
      </div>
    </Sheet>
  );
}

/** The three goals, a star each: lit where it's been earned. */
export function GoalList(props: { spec: LevelSpec; stars: number }) {
  return (
    <ol class="goal-list">
      {props.spec.goals.map((goal, index) => (
        <li key={index} class={index ? "" : "is-main"}>
          <Star on={bits(props.stars)[index]} size={22} />
          <span>{goalText(props.spec, goal)}</span>
        </li>
      ))}
    </ol>
  );
}

export function Twists(props: { spec: LevelSpec }) {
  const list = twistsOf(props.spec);
  if (!list.length) return null;
  return (
    <ul class="level-twists">
      {list.map((twist) => (
        <li key={twist.key} class={`is-${twist.key}`}>
          <b>{twist.name}</b>
          <span>{twist.why}</span>
        </li>
      ))}
    </ul>
  );
}

/** The opening card of a level (ui/ModeCard.tsx): what's odd about it, or how it's played, and its goals. */
export function LevelCardText(props: { level: LevelView; mode: Mode }) {
  const spec = levelAt(props.level.id);
  if (!spec) return null;
  const [twist] = twistsOf(spec);
  const [number, name] = levelHead(props.level.id);
  return (
    <>
      <p class="mode-card-stage">
        <b>{number}</b>
        <span>{t(PLAY_NAME[spec.play])}</span>
      </p>
      <h2>
        <span>{name}</span>
      </h2>
      {/* (a level named after what's odd about it: not said twice) */}
      <p class="mode-card-how">{!twist ? t(howOf(spec).line) : twist.name === name ? twist.why : t("twistLine", { name: twist.name, why: twist.why })}</p>
      <GoalList spec={spec} stars={0} />
    </>
  );
}

// ---------- while it's on ----------

/** how long the other two goals are spelled out: as the round begins, and whenever one of the three changes */
const SPELLED_FIRST_MS = 6_500;
const SPELLED_MS = 2_800;

/**
 * Its goals under the clock: the one it takes to get through, with how far along it is, and a star for each as
 * it stands (hollow: still to be had; lit: got; crossed out: gone). The other two are spelled out as the
 * round begins and when one changes, and then make room for the crowd again.
 */
export function LevelGoals(props: { level: LevelView; playing: boolean; ready: boolean }) {
  const { level, playing, ready } = props;
  const spec = levelAt(level.id);
  const states = level.goals.map((goal) => goal.state).join();
  const heard = useRef(states);
  const [spelled, setSpelled] = useState(true);
  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => setSpelled(false), SPELLED_FIRST_MS);
    return () => window.clearTimeout(timer);
  }, [ready]);
  useEffect(() => {
    const [was, is] = [heard.current.split(","), states.split(",")];
    if (heard.current === states) return;
    heard.current = states;
    if (!playing) return;
    const won = is.findIndex((state, index) => state === "done" && was[index] === "open");
    if (won >= 0) sfx.star(won);
    else if (is.some((state, index) => state === "lost" && was[index] === "open")) sfx.starLost();
    setSpelled(true);
    const timer = window.setTimeout(() => setSpelled(false), SPELLED_MS);
    return () => window.clearTimeout(timer);
  }, [states]);
  if (!spec) return null;
  const [main, ...others] = level.goals;
  return (
    <div class="level-goals" role="status">
      <p class={`level-main is-${main.state}`}>
        {level.hearts !== undefined && (
          <span class="level-hearts" aria-label={t("heartsLeft", { n: level.hearts })}>
            {Array.from({ length: spec.hearts ?? level.hearts }, (_, index) => (
              <Heart key={`${index}${index < level.hearts!}`} on={index < level.hearts!} />
            ))}
          </span>
        )}
        {level.fists !== undefined && (
          <span class={`level-fists${level.fists < 2 ? " is-low" : ""}`} aria-label={t("fistsLeft", { n: level.fists })}>
            <Icon name="fist" size={16} />
            <b key={level.fists} class="tabular">
              {level.fists}
            </b>
          </span>
        )}
        <span class="level-goal-text">{goalText(spec, main)}</span>
        {goalCount(spec, main) && (
          <b key={main.have} class="level-count tabular">
            {goalCount(spec, main)}
          </b>
        )}
        <span class="level-kept">
          {level.goals.map((goal, index) => (
            <Star key={`${index}${goal.state}`} on={goal.state === "done"} class={`is-${goal.state}`} size={16} />
          ))}
        </span>
      </p>
      <ul class={spelled ? "is-up" : ""}>
        {others.map((goal, index) => (
          <li key={index} class={`is-${goal.state}`}>
            <span class="level-goal-text">{goalText(spec, goal)}</span>
            {goalCount(spec, goal) && <b class="tabular">{goalCount(spec, goal)}</b>}
            <Star on={goal.state === "done"} class={`is-${goal.state}`} size={14} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** What the level on asks, and how each of it stands: while it's paused. */
export function LevelAsks(props: { level: LevelView }) {
  const { level } = props;
  const spec = levelAt(level.id);
  if (!spec) return null;
  return (
    <div class="level-asks">
      <p>{levelHead(level.id).join(" · ")}</p>
      <ol class="goal-list">
        {level.goals.map((goal, index) => (
          <li key={index} class={`is-${goal.state}${index ? "" : " is-main"}`}>
            <Star on={goal.state === "done"} class={`is-${goal.state}`} size={20} />
            <span class="level-goal-text">{goalText(spec, goal)}</span>
            {goalCount(spec, goal) && <b class="tabular">{goalCount(spec, goal)}</b>}
          </li>
        ))}
      </ol>
    </div>
  );
}

// ---------- once it's over ----------

const STAR_FROM_MS = 380;
const STAR_STEP_MS = 340;

/** What a level came to, over everything else a round's results say: cleared or not, in a word (a chapter's last: the whole place). */
export function levelTitle(level: LevelView): string {
  if (!level.end?.passed) return t("levelFailed");
  if (level.id === LEVELS.length) return t("levelsDone");
  if (level.id % CHAPTER === 0) return t("chapterDone", { place: t(levelAt(level.id)!.arena) });
  return t(level.end.stars.every(Boolean) ? "levelPerfect" : "levelPassed");
}

/** The three stars stamped on one by one, each with its note (all at once when `now`): how many are on so far. */
export function useStamps(stars: readonly boolean[], now: boolean): number {
  const [stamped, setStamped] = useState(now ? 3 : 0);
  useEffect(() => {
    if (now) {
      setStamped(3);
      return;
    }
    const timers = stars.map((on, index) =>
      window.setTimeout(() => {
        setStamped(index + 1);
        if (on) sfx.star(index);
      }, STAR_FROM_MS + index * STAR_STEP_MS)
    );
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [now]);
  return stamped;
}
/** (the announcer waits for them) */
export const STAMPED_MS = STAR_FROM_MS + 3 * STAR_STEP_MS;

/** What a level came to: its three stars, large, and what each was for. `had`: the ones it had before this try. */
export function StarList(props: { level: LevelView; spec: LevelSpec; had: number; stamped: number }) {
  const { level, spec, had: before, stamped } = props;
  const stars = level.end?.stars ?? [false, false, false];
  return (
    <>
      <div class="big-stars" aria-hidden="true">
        {stars.map((on, index) => (
          <span key={index} class={`big-star${index < stamped && on ? " is-on" : ""}`}>
            <Star on={on} size={64} />
          </span>
        ))}
      </div>
      <ol class="goal-list is-over">
        {level.goals.map((goal, index) => {
          const had = !!(before & (1 << index));
          const count = goalCount(spec, goal);
          return (
            <li key={index} class={`${stars[index] ? "is-got" : had ? "is-had" : "is-missed"}${index ? "" : " is-main"}`} style={{ "--i": index }}>
              <Star on={stars[index] || had} size={20} />
              <span>{goalText(spec, goal)}</span>
              {stars[index] && !had && !!before && <em>{t("levelNewStar")}</em>}
              {!stars[index] && had && <em>{t("levelHad")}</em>}
              {!stars[index] && !had && count && <b class="tabular">{count}</b>}
            </li>
          );
        })}
      </ol>
    </>
  );
}

/**
 * The end of a level: the winner still dancing on one side; on the other its three stars, stamped on one by
 * one, what each was for, and the next level under the thumb. `before`: how it stood before this try; `hat`:
 * the one it won, its place's last level got through.
 */
export function LevelResult(props: { view: RoomView; level: LevelView; records: Records; before: LevelRecord; hat: Hat; send: (message: ClientMsg) => void }) {
  const { view, level, records, before, hat, send } = props;
  const spec = levelAt(level.id)!;
  const stars = level.end?.stars ?? [false, false, false];
  const passed = !!level.end?.passed;
  const [now, setNow] = useState(() => reducedNow());
  const stamped = useStamps(stars, now);
  // (and the announcer, once the stars are on)
  useEffect(() => {
    if (!passed) return;
    const timer = window.setTimeout(() => say(level.id === LEVELS.length ? "champion" : "qualified"), STAMPED_MS);
    return () => window.clearTimeout(timer);
  }, []);
  const nextId = level.id + 1;
  const next = levelAt(nextId) && isOpen(records, nextId) ? nextId : null;
  // (lost often enough: the next one opens all the same)
  const letBy = !passed && !before.stars && before.lost + 1 === LET_BY && next !== null;
  const go = (id: number, card: boolean) => {
    track("again", "one");
    send({ t: "level", id, card });
  };
  const nextButton = (primary: boolean) =>
    next !== null && (
      <button type="button" class={`btn btn-lg ${primary ? "btn-primary" : "btn-quiet"}`} onClick={() => go(next, true)}>
        {t(passed || before.stars ? "levelNext" : "levelSkip")}
        {primary && (
          <small>
            {next}. {levelName(next)}
          </small>
        )}
      </button>
    );
  const againButton = (primary: boolean) => (
    <button type="button" class={`btn btn-lg ${primary ? "btn-primary" : "btn-quiet"}`} onClick={() => go(level.id, false)}>
      {t("levelRetry")}
    </button>
  );
  return (
    <div
      class={`result-layer is-level${now ? " is-now" : ""}`}
      onClick={(event) => {
        if (!(event.target as HTMLElement).closest("button")) setNow(true);
      }}
    >
      <header class="result-scene">
        <p class="result-round">
          {levelHead(level.id).join(" · ")}
        </p>
        <h2 id="result-title" class={`result-title${isLong(levelTitle(level)) ? " is-long" : ""}`}>
          {levelTitle(level)}
        </h2>
        {view.result?.mine && <Mine mine={view.result.mine} />}
      </header>
      <section class={`result is-stars${passed ? " is-passed" : ""}`} aria-labelledby="result-title">
        <StarList level={level} spec={spec} had={before.stars} stamped={stamped} />
        {!passed && <p class={`level-hint${letBy ? " is-letby" : ""}`}>{t(letBy ? "levelLetBy" : hintFor(spec, level))}</p>}
        {hat > 0 && (
          <p class="level-hint is-hat">
            <Dango seat={view.players.find((player) => player.you)?.seat ?? 0} mood="happy" hat={hat} />
            <span>{t("hatNew", { hat: hatName(hat) })}</span>
          </p>
        )}
        <div class="result-actions">
          {passed ? (
            <>
              {nextButton(true)}
              {!stars.every(Boolean) || next === null ? againButton(next === null) : null}
            </>
          ) : (
            <>
              {againButton(true)}
              {nextButton(false)}
            </>
          )}
          <button type="button" class="btn btn-quiet btn-lg level-to-map" onClick={() => send({ t: "lobby" })}>
            <Icon name="map" size={20} />
            <span>{t("levelMap")}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
