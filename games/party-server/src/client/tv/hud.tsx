// Everything written on the TV, over the stage: the ticket to scan, the song's name in lights, the move
// that's on as a strip of pictures with the next one under it, the floor's streak, two teams pulling,
// the stars at the end. Plain views of what screen.ts says the moment is; nothing here can be pressed.
// Sizes are in --u, a pixel of a full-HD screen (tv.css), so every TV shows the same picture.
import { type ComponentChildren, type RefObject } from "preact";
import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import type { Part } from "../../shared/lesson";
import type { Results, Team } from "../../shared/protocol";
import { starsOf } from "../../shared/stars";
import { tr } from "../common";
import { Hall } from "../hall";
import { coverWith } from "./solo";
import { awardName, partName, teamName, teamOutcome, teamPoints, teamWinsLine } from "../words";

export interface HudPlayer {
  id: string;
  name: string;
  color: string;
  isHost: boolean;
  /** their phone isn't following them yet */
  adrift: boolean;
  /** the song they'd like next */
  want?: string;
  team?: Team;
}

export interface Card {
  /** changes when the move does: the next card slides up into its place */
  key: string;
  name: string;
  other: string;
  move: string | null;
  /** 1 to 8 */
  count: number;
  gold: boolean;
}

export interface NextCard {
  key: string;
  name: string;
  move: string | null;
  beats: number;
}

/** A lesson, a part of a move at a time (shared/lesson.ts). */
export interface LessonView {
  /** changes with every part */
  key: string;
  part: Part;
  /** a word for the move just learned, before this one's title */
  praise: string | null;
  title: string;
  hint: string;
  /** which of the lesson's moves, of how many; the parts this one goes through */
  n: number;
  of: number;
  parts: Part[];
  /** what's called on each of the eight counts, and which foot comes down on it (1 right, -1 left, 0 neither) */
  calls: { word: string; foot: 1 | -1 | 0 }[];
  /** the count that's on; while everybody's counted in: 5 to 8 */
  count: number;
  ready: boolean;
}

export type Mood = "lobby" | "calibrating" | "title" | "learn" | "dance" | "paused" | "held" | "results" | "ended" | "fatal" | "connecting";

export interface HudView {
  mood: Mood;
  code: string | null;
  url: string;
  qr: string;
  /** what this device still needs, once */
  setup: "sound" | "video" | "done" | "none";
  players: HudPlayer[];
  teams: [number, number] | null;
  /** the song the coach is showing in the lobby */
  demo: { id: string; title: string; artist: string } | null;
  note: string;
  song: { id: string; title: string; artist: string; about: string } | null;
  /** 0 to 1 through the song, and its clock */
  through: number | null;
  clock: string;
  stage: { name: string; hint: string; kind: "watch" | "follow" | "warmup" | "dance" | "other" } | null;
  card: Card | null;
  next: NextCard | null;
  steps: HTMLElement | null;
  lesson: LessonView | null;
  countdown: number | null;
  /** beats to the next gold move (0: now), when it's near */
  goldIn: number | null;
  cheer: string;
  streak: number;
  dancers: number;
  pull: [number | null, number | null] | null;
  calibrate: { got: number; of: number; text: string } | null;
  held: { title: string; text: string } | null;
  results: Results | null;
  star: { id: string; name: string; why: string } | null;
  remind: { title: string; text: string } | null;
  back: string | null;
  /** no 3D here: the page draws its flat dancers in these */
  flat: boolean;
  /** one phone by itself: its own page, over this one, has the lobby and the results (tv/solo.ts) */
  solo: boolean;
  /** a song's short turn, over another game (tv/bit.ts) */
  bit: BitView | null;
}

export interface BitView {
  /** changes when what it says does */
  key: string;
  /** the song is on its way; it waits for the one tap an iPhone or Safari wants on the video */
  loading: boolean;
  tap: boolean;
  /** the two moves are being taught */
  lesson: boolean;
  onStop: () => void;
  onSkip: () => void;
  onDrums: () => void;
}

export interface Stickers {
  get(move: string, at: number): HTMLCanvasElement | null;
}

/** A move's picture: the same canvas each time, moved in where it's shown. */
function Pic({ from, move, at, on }: { from: Stickers | null; move: string; at: number; on?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const c = from?.get(move, at) ?? null;
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const had = box.firstElementChild as HTMLCanvasElement | null;
    if (!c) {
      had?.remove();
      return;
    }
    // (one canvas can only be in one place: this place gets its own copy)
    const mine = had ?? document.createElement("canvas");
    if (mine.dataset.of !== `${move}@${at}`) {
      mine.width = c.width;
      mine.height = c.height;
      mine.getContext("2d")!.drawImage(c, 0, 0);
      mine.dataset.of = `${move}@${at}`;
    }
    if (!had) box.append(mine);
  });
  return <span ref={ref} class={`pic${on ? " is-on" : ""}${c ? "" : " is-none"}`} aria-hidden="true" />;
}

const BEATS = [0, 2, 4, 6];

/** The move that's on, as four pictures and its count; in its foot, what comes next and in how many beats. */
function MoveCard({ card, next, from, lesson }: { card: Card | null; next: NextCard | null; from: Stickers | null; lesson: LessonView | null }) {
  const near = !!next && next.beats <= 4;
  return (
    <section class={`card${card?.gold ? " is-gold" : ""}${lesson && card ? " is-lesson" : ""}`}>
      {card && (
        <div class="card-now" key={lesson ? `${lesson.n}${card.move}` : card.key}>
          {lesson && <p class="card-n">{tr(`动作 ${lesson.n}/${lesson.of}`, `Move ${lesson.n} of ${lesson.of}`)}</p>}
          <h2 class="card-name">{card.name}</h2>
          {card.move && (
            <div class="strip">
              {BEATS.map((at, i) => (
                <Pic key={at} from={from} move={card.move!} at={at} on={i === Math.floor((card.count - 1) / 2)} />
              ))}
            </div>
          )}
          {lesson ? (
            <ol class="parts">
              {lesson.parts.map((p, i) => (
                <li key={p} class={p === lesson.part ? "is-now" : i < lesson.parts.indexOf(lesson.part) ? "is-done" : ""}>{partName(p)}</li>
              ))}
            </ol>
          ) : (
            <div class="dots" aria-hidden="true">
              {Array.from({ length: 8 }, (_, i) => (
                <i key={i} class={i < card.count ? (i === card.count - 1 ? "is-now" : "is-on") : ""} />
              ))}
            </div>
          )}
        </div>
      )}
      {next && (
        <div key={next.key} class={`next${near ? " is-near" : ""}`}>
          <span class="next-label">{tr("接下来", "Next")}</span>
          {next.move && <Pic from={from} move={next.move} at={0} />}
          <h3 class="next-name">{next.name}</h3>
          <span class="next-beats">{near ? Math.max(1, Math.ceil(next.beats)) : ""}</span>
        </div>
      )}
    </section>
  );
}

/** The ticket: scan it and you're on the stage. */
function Ticket({ v }: { v: HudView }) {
  return (
    <aside class="ticket">
      <div class="ticket-in">
        <p class="ticket-call">{tr("扫码上台", "Scan to get on stage")}</p>
        <div class="qr" dangerouslySetInnerHTML={{ __html: v.qr }} />
        <p class="code" aria-label={tr("房间码", "Room code")}>{v.code ?? "····"}</p>
        <p class="url">{v.url}</p>
      </div>
    </aside>
  );
}

function Brand() {
  return (
    <header class="marquee">
      <h1 class="brand">{tr("一起跳", "Dance Along")}</h1>
      <p class="tagline">{tr("手机拿在手里，跟着老师跳", "Phone in your hand, dance with the coach")}</p>
      <Hall cls="tv-hall" />
    </header>
  );
}

function Lobby({ v }: { v: HudView }) {
  const some = v.players.length > 0;
  const late = v.players.filter((p) => p.adrift);
  return (
    <div class="lobby">
      {/* (the video to tap lies where the name does) */}
      {v.setup !== "video" && <Brand />}
      {/* (not while it asks for a tap: that's the one thing to do) */}
      {!some && v.setup !== "sound" && v.setup !== "video" && (
        <ol class="how">
          <li><b>1</b>{tr("手机扫码", "Scan with your phone")}</li>
          <li><b>2</b>{tr("手机像荧光棒一样握着", "Hold it like a glow stick")}</li>
          <li><b>3</b>{tr("跟着老师发光的手跳", "Follow the coach's glowing hand")}</li>
        </ol>
      )}
      {v.teams && (
        <div class="rosters">
          <p class="teams-line">{`${tr("分两队比赛", "Team battle")} · ${teamWinsLine(v.teams)}`}</p>
          {([0, 1] as const).map((t) => (
            <p key={t} class={`roster t${t}`}>
              <span class={`team-tag t${t}`}>{teamName(t)}</span>
              {v.players.filter((p) => p.team === t).map((p) => p.name).join(tr("、", ", ")) || tr("还没有人", "nobody yet")}
            </p>
          ))}
        </div>
      )}
      {v.demo && (
        <p class="demo" key={v.demo.id}>
          <b>{v.demo.title}</b>
          <span>{v.demo.artist}</span>
        </p>
      )}
      <p class="lobby-line phase">
        {!some ? tr("等大家扫码加入", "Waiting for people to join") : late.length ? tr(`${late.map((p) => p.name).slice(0, 3).join("、")}：点一下手机，让它跟上你`, `${late.map((p) => p.name).slice(0, 3).join(", ")}: tap your phone so it can follow you`) : tr("人齐了，主人在手机上选歌", "When everyone's in, the host picks a song")}
      </p>
      {v.note && <p class="status">{v.note}</p>}
      <Ticket v={v} />
    </div>
  );
}

function Title({ v }: { v: HudView }) {
  if (!v.song) return null;
  return (
    <div class="title" key={v.song.id}>
      <p class="title-about">{v.song.about}</p>
      <h1 class="title-name">{v.song.title}</h1>
      <p class="title-artist">{v.song.artist}</p>
      {v.note && <p class="title-note">{v.note}</p>}
    </div>
  );
}

function SongLine({ v }: { v: HudView }) {
  if (!v.song) return null;
  return (
    <div class="song">
      <p class="song-name coach-dance">{v.song.title}<span>{v.song.artist}</span><b class="song-clock">{v.clock}</b></p>
      <div class="song-line"><i style={{ transform: `scaleX(${(v.through ?? 0).toFixed(3)})` }} /></div>
    </div>
  );
}

function Pull({ v }: { v: HudView }) {
  if (!v.pull) return null;
  const [a, b] = v.pull;
  // Red's share of the two: level in the middle (and before anyone has a score)
  const share = a === null || b === null || a + b <= 0 ? 0.5 : Math.min(0.9, Math.max(0.1, 0.5 + (a - b) / 40));
  return (
    <div class="team-bar">
      <span class="team-bar-side t0">{`${teamName(0)} ${a === null ? "–" : Math.round(a)}`}</span>
      <div class="team-bar-track"><i style={{ width: `${(share * 100).toFixed(1)}%` }} /></div>
      <span class="team-bar-side t1">{`${b === null ? "–" : Math.round(b)} ${teamName(1)}`}</span>
    </div>
  );
}

function Steps({ el, called }: { el: HTMLElement | null; called: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const b = ref.current;
    if (!b || b.firstElementChild === el) return;
    b.replaceChildren(...(el ? [el] : []));
    // (as long as it can be without reaching the words along the bottom)
    b.classList.remove("is-tight");
    const calls = document.querySelector(".calls");
    if (el && calls && b.getBoundingClientRect().bottom > calls.getBoundingClientRect().top - 8) b.classList.add("is-tight");
  });
  return <div class={`lesson${el ? "" : " is-none"}${called ? " is-called" : ""}`} ref={ref} />;
}

/** What the teacher calls, a word a count, along the bottom: the light runs through them, 5 to 8 to count everybody in and then 1. */
function Calls({ l }: { l: LessonView }) {
  return (
    <ol class={`calls is-${l.part}${l.ready ? " is-ready" : ""}`} aria-hidden="true">
      {l.calls.map((c, i) => (
        <li key={i} class={`${i === l.count - 1 ? "is-now" : ""}${c.foot > 0 ? " is-r" : c.foot < 0 ? " is-l" : ""}${c.word ? "" : " is-rest"}`}>
          <i>{i + 1}</i>
          <b class={c.word.length > 6 ? "is-long" : ""}>{c.word}</b>
        </li>
      ))}
    </ol>
  );
}

function Dance({ v, from }: { v: HudView; from: Stickers | null }) {
  const learn = v.mood === "learn";
  const l = learn ? v.lesson : null;
  return (
    <div class={`dance${learn ? " is-learn" : ""}`}>
      {!learn && <SongLine v={v} />}
      {v.stage && learn && (
        <div class={`now is-${v.stage.kind}${l ? ` is-part${l.ready ? " is-ready" : ""}` : ""}`} key={l ? l.key + l.title : v.stage.kind + v.stage.name}>
          <p class="phase">{l?.praise && <><span class="clause">{l.praise}</span>{tr("", " ")}</>}{l ? <span class="clause">{l.title}</span> : v.stage.name}</p>
          {!l?.praise && <p class="now-hint">{l ? l.hint : v.stage.hint}</p>}
        </div>
      )}
      {!learn && <Pull v={v} />}
      {learn && <Steps el={v.steps} called={!!l && l.calls.length > 0} />}
      {(v.card || v.next) && <MoveCard card={v.card} next={v.next} from={from} lesson={l} />}
      {l && l.calls.length > 0 && <Calls l={l} />}
      {v.countdown !== null && <p class="countdown" key={v.countdown}>{v.countdown === 0 ? tr("跳！", "Go!") : v.countdown}</p>}
      {v.goldIn !== null && v.goldIn > 0 && <p class="gold-soon" key={v.goldIn}>{tr("金色动作", "Gold move")}<b>{v.goldIn}</b></p>}
      {v.goldIn === 0 && <p class="gold-now">{tr("用力！", "Big!")}</p>}
      {v.streak >= 4 && !learn && <p class={`streak${v.streak >= 16 ? " is-hot" : ""}`}>{tr("全场连击", "Streak")}<b key={v.streak}>{v.streak}</b></p>}
      <p class="room-pill">{`${tr("房间", "Room")} ${v.code ?? ""}`}</p>
    </div>
  );
}

function Stars({ n, base = 0, fresh }: { n: number; base?: number; fresh: boolean }) {
  return (
    <span class="star-marks" role="img" aria-label={tr(`${n} 颗星`, `${n} of 5 stars`)}>
      {Array.from({ length: 5 }, (_, k) => (
        <span key={k} class={`star${k < n ? " is-on" : ""}`} aria-hidden="true" style={{ "--d": `${fresh ? base + k * 0.13 : 0}s` }}>★</span>
      ))}
    </span>
  );
}

/** How many can have their stars over their own heads; more than this and there's a list. */
const HEADS = 9;

const AWARDS = ["hype", "effort", "steady"] as const;

/** One dancer's evening: their stars lighting up, what they won. */
function Won({ r, id, fresh, i }: { r: Results; id: string; fresh: boolean; i: number }) {
  const p = r.players.find((x) => x.id === id);
  if (!p) return null;
  const { stars, superstar } = starsOf(p.participation);
  return (
    <span class="won">
      <span class="star-tags">
        {superstar && <span class="star-badge">{tr("超级巨星", "SUPERSTAR")}</span>}
        {AWARDS.filter((k) => r.awards[k] === id).map((k) => <span key={k} class="award">{awardName(k)}</span>)}
      </span>
      <Stars n={stars} base={0.5 + i * 0.18} fresh={fresh} />
      {r.difficulty !== "easy" && <span class="star-score">{p.participation}</span>}
    </span>
  );
}

function ResultsBoard({ v, r, fresh }: { v: HudView; r: Results; fresh: boolean }) {
  const ranked = r.difficulty !== "easy";
  const side = (id: string) => r.teams?.of[id] ?? 2;
  const list = ranked ? [...r.players].sort((a, b) => b.participation - a.participation) : r.teams ? [...r.players].sort((a, b) => side(a.id) - side(b.id)) : r.players;
  return (
    <div class={`results${!v.flat && list.length > HEADS ? " has-list" : ""}`}>
      <div class="results-head">
        <p class="phase">{r.teams ? teamOutcome(r.teams) : tr("跳完啦！", "What a dance!")}</p>
        {r.teams && r.players.length > 0 ? (
          <div class={`team-result${r.teams.winner !== null ? ` t${r.teams.winner}` : ""}`}>
            <p class="team-result-score"><span class="t0">{`${teamName(0)} ${teamPoints(r.teams.scores[0])}`}</span><span class="team-result-vs">:</span><span class="t1">{`${teamPoints(r.teams.scores[1])} ${teamName(1)}`}</span></p>
            <p class="team-result-why">{`${tr("到现在", "So far")} ${teamWinsLine(r.teams.wins)}`}</p>
          </div>
        ) : (
          v.song && <p class="results-song">{v.song.title}</p>
        )}
      </div>
      {!r.players.length && <p class="results-none lead">{tr("这一首没有人的手机在动。拿着手机跳，就能上榜。", "No phone moved this time. Dance with yours in your hand to get on the board.")}</p>}
      {(v.flat || list.length > HEADS) && (
        <ol class="stars">
          {list.map((p, i) => {
            const { stars, superstar } = starsOf(p.participation);
            const mine = r.teams?.of[p.id];
            return (
              <li key={p.id} class="star-row" style={{ "--c": v.players.find((x) => x.id === p.id)?.color ?? "#f5f4fd", "--i": i }}>
                <span class={`star-name${mine !== undefined ? ` t${mine}` : ""}`}>{p.name}</span>
                <span class="star-tags">
                  {superstar && <span class="star-badge">{tr("超级巨星", "SUPERSTAR")}</span>}
                  {AWARDS.filter((k) => r.awards[k] === p.id).map((k) => <span key={k} class="award">{awardName(k)}</span>)}
                </span>
                <Stars n={stars} base={0.5 + i * 0.12} fresh={fresh} />
              </li>
            );
          })}
        </ol>
      )}
      {v.star && (
        <div class="star-of" key={v.star.id}>
          <b>{v.star.name}</b>
          <span class="star-why">{v.star.why}</span>
          <Won r={r} id={v.star.id} fresh={fresh} i={list.findIndex((p) => p.id === v.star!.id)} />
        </div>
      )}
      {v.remind && <p class="remind"><strong class="remind-title">{v.remind.title}</strong><span class="remind-text">{v.remind.text}</span></p>}
      {r.players.length > 0 && <p class="results-floor">{tr("全场一起动了", "Together")} <b>{r.together}%</b> · {tr("最长连击", "Best streak")} <b>{r.bestStreak}</b></p>}
      <p class="results-next">{tr("下一首：主人在手机上选", "Next: the host picks on their phone")}</p>
    </div>
  );
}

/** A short turn on a phone: what there is to press, along the bottom (on a TV the phones have it). */
function BitBar({ b, song, mute }: { b: BitView; song: HudView["song"]; /** the page may not sound yet: any tap on it lets it (an iPhone, when no tap began this) */ mute: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => coverWith("bar", ref.current?.getBoundingClientRect().height ?? 0));
  return (
    <div class="bit-bar" ref={ref}>
      <button type="button" class="bit-btn" onClick={b.onStop}>{tr("不跳了", "Stop")}</button>
      {mute ? (
        <button type="button" class="bit-btn is-main">{tr("打开声音", "Turn on the sound")}</button>
      ) : b.loading ? (
        <button type="button" class="bit-btn is-late" onClick={b.onDrums}>{tr("不放歌，用鼓点跳", "No song, just drums")}</button>
      ) : b.lesson ? (
        <button type="button" class="bit-btn is-main" onClick={b.onSkip}>{tr("会了，直接跳", "Skip to the dance")}</button>
      ) : (
        <p class="bit-song">{song?.title}</p>
      )}
    </div>
  );
}

/** Something everybody has to know: a pause, a stuck video, the room over. */
function Notice({ title, text, children }: { title: string; text?: string; children?: ComponentChildren }) {
  return (
    <div class="veil" role="status">
      <h1 class="veil-title phase">{title}</h1>
      {text && <p class="veil-text lead">{text}</p>}
      {children}
    </div>
  );
}

export function Hud({ v, from, fresh, tagsRef }: { v: HudView; from: Stickers | null; fresh: boolean; tagsRef: RefObject<HTMLDivElement> }) {
  // (the page's own words for a phone held upright as the stage)
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    root.current?.classList.add("is-in");
  }, []);
  const running = v.mood === "dance" || v.mood === "learn";
  const r = v.mood === "results" ? v.results : null;
  const heads = !!r && !v.flat && r.players.length <= HEADS;
  return (
    <div class={`hud is-${v.mood}`} ref={root}>
      <div class={`tags${v.mood === "title" ? " is-hidden" : ""}`} ref={tagsRef}>
        {!v.solo && v.players.map((p) => (
          <div key={p.id} class={`tag${p.team !== undefined ? ` t${p.team}` : ""}${p.adrift ? " is-adrift" : ""}`} data-id={p.id} style={{ "--c": p.color }}>
            {v.mood === "lobby" && p.want && !p.adrift && <img class="tag-want" key={p.want} src={`/party/covers/${p.want}.webp?v=__COVERS__`} alt="" />}
            {heads && p.id !== v.star?.id && <Won r={r} id={p.id} fresh={fresh} i={r.players.findIndex((x) => x.id === p.id)} />}
            <span class="tag-word" />
            {!(r && p.id === v.star?.id) && <span class="tag-name">{p.name}</span>}
            {v.mood === "dance" && !p.adrift && <span class="tag-stars"><i /></span>}
            {p.adrift && <span class="tag-need">{tr("点一下手机", "Tap your phone")}</span>}
          </div>
        ))}
      </div>
      {v.mood === "lobby" && !v.solo && <Lobby v={v} />}
      {v.mood === "title" && <Title v={v} />}
      {running && <Dance v={v} from={from} />}
      {v.mood === "results" && v.results && !v.solo && !v.bit && <ResultsBoard v={v} r={v.results} fresh={fresh} />}
      {v.bit && v.mood === "results" && (
        <div class="bit-bow">
          <p class="phase">{tr("跳得漂亮！", "Great dancing!")}</p>
          {v.song && <p class="results-song">{v.song.title}</p>}
        </div>
      )}
      {v.bit?.tap && <p class="bit-tap">{tr("点一下视频，歌才能出声", "Tap the video so the song can play")}</p>}
      {v.bit && v.solo && (v.mood === "title" || running) && <BitBar b={v.bit} song={v.song} mute={v.setup === "sound"} />}
      {v.solo && v.mood === "dance" && <div class="solo-line"><span class="solo-word" /><span class="tag-stars solo-stars"><i /></span></div>}
      {v.mood === "calibrating" && v.calibrate && !v.solo && (
        <Notice title={tr("量电视的延迟：跟着声音点", "Measuring the TV's delay: tap with the sound")} text={v.calibrate.text}>
          <p class="cal"><b>{v.calibrate.got}</b> / {v.calibrate.of}</p>
        </Notice>
      )}
      {v.mood === "paused" && <Notice title={tr("暂停", "Paused")} text={v.solo ? tr("点「继续」就接着跳，会先倒回去放一小段。", "Tap Carry on: it picks up from here, after a short run-up.") : tr("主人点「继续」就接着跳，会先倒回去放一小段。", "When the host taps Carry on, it picks up from here, after a short run-up.")} />}
      {v.mood === "held" && v.held && <Notice title={v.held.title} text={v.held.text} />}
      {v.mood === "ended" && !v.solo && <Notice title={tr("房间已结束", "The room has ended")} text={tr("跳得开心！想再来，刷新这一页就是新房间。", "Good dancing! Reload this page for a new room.")} />}
      {v.mood === "fatal" && (
        <Notice title={tr("开不了房间", "Couldn't open a room")} text={tr("看看网络，再试一次。", "Check the connection, then try again.")}>
          <button type="button" class="veil-btn" onClick={() => location.reload()}>{tr("再试一次", "Try again")}</button>
        </Notice>
      )}
      {v.mood === "connecting" && !v.bit && <Notice title={tr("连接中……", "Connecting…")} />}
      <p class="cheer" aria-live="polite">{v.cheer}</p>
      {v.setup === "sound" && !v.solo && (
        <div class="ask"><b>{tr("点一下屏幕，打开声音", "Tap the screen to turn the sound on")}</b><span>{tr("这台设备只当舞台，点这一下就好。选歌、开始都在手机上。", "This device is only the stage: one tap, and everything else is on the phones.")}</span></div>
      )}
      {v.setup === "video" && !v.solo && (
        <div class="ask is-video"><b>{tr("再点一下左上角的视频", "Now tap the video in the top left")}</b><span>{tr("iPhone、iPad 和 Safari 要在视频上点过一次，歌才能出声。只要这一次。", "iPhones, iPads and Safari play a video's sound only after a tap on it. Just this once.")}</span></div>
      )}
      {v.back && <a class="chip back" href={v.back}>{tr("回到桌子", "Back to the table")}</a>}
      {!v.solo && <div class="rotate">
        <div class="rotate-phone" />
        <p class="rotate-title">{tr("把手机横过来", "Turn the phone sideways")}</p>
        <p class="lead">{tr("这台手机是舞台：投屏到电视，横着放。画面没跟着转的话，在控制中心关掉竖屏锁定。", "This phone is the stage: mirror it to the TV and lay it sideways. If the screen doesn't turn, switch off the portrait lock in Control Center.")}</p>
        <p class="lead">{tr("它不参与游玩：大家用自己的手机扫码。", "It isn't a player: everyone scans with their own phone.")}</p>
      </div>}
    </div>
  );
}
