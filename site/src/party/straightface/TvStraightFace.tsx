/**
 * 一本正经 on the big screen, out of the same pieces as the phones (Dictionary, Entry, Stage, Show), at the
 * stage's size: everyone's dictionary on the shelf; the word on its slip with the meaning blacked out;
 * whoever explains behind the lectern; the hands going up as the bets come in; the judge, thinking; the
 * gavel, the books opening one by one, and the bars running off the meaning; and tonight's dictionary, a
 * page at a time. Nothing on this screen is anyone's part: it is drawn from the table's view only.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { reduced } from "../../lib/anim";
import { art } from "../../lib/art";
import { sfx } from "../../lib/sfx";
import { useRoom } from "../../online/RoomContext";
import type { Mood } from "../../online/table/Guest";
import { GAVEL_MS, runningTime } from "../../shared/straightface/show";
import type { PublicView, StraightFaceView } from "../../shared/straightface/types";
import { joinNames, RoundTag, TvClock, TvShow, useConfetti, useLang, useSeats } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import { prop } from "../../ui/props";
import { DictBook, useOpening } from "./Dictionary";
import { Entry } from "./Entry";
import { displayEms, serifEms } from "./fit";
import { inOnePiece, pagesOf, type NightRow } from "./Night";
import { InSeason } from "./parts";
import { points, Said, useSay } from "./say";
import { useSeatPeople } from "./seatWho";
import { BookShow, Standings, type Standing } from "./Show";
import { moreSong } from "./song";
import { cue } from "./sounds";
import { GavelDown, Lectern } from "./Stage";
import { S } from "./text";
import { CAST, COSTUME, THING, warmThings, warmVerdict } from "./things";
import { Worn, type Who } from "./who";
import { Words } from "./Words";
import "./straightface.css";
import "./night.css";
import "./tv-straightface.css";

const vars = (v: Record<string, string | number>) => v as CSSProperties;
/** One penalty holds the screen this long (tv/moments.tsx): what it all meant waits until they are gone. */
const STAMP_MS = 4600;

export default function TvStraightFace({ v, sound }: TvViewProps<StraightFaceView>) {
  const { zh } = useLang();
  const { room } = useRoom();
  const who = useSeatPeople(room?.seats);
  const t = v.table;
  const phase = v.phase;
  useEffect(() => {
    warmThings();
    const id = window.setTimeout(warmVerdict, 4000);
    return () => window.clearTimeout(id);
  }, []);
  // (the names on the last page are set in the dictionary's type)
  const names = (room?.seats ?? []).map((s) => s.name).join("");
  useEffect(() => void moreSong(names), [names]);
  // (the lectern has its own clock; the judge's is up here)
  const clock = t && phase === "accuse" && <TvClock key={`a${t.roundNumber}`} endsAt={v.stepAt + t.timers.accuse * 1000} total={t.timers.accuse * 1000} sound={sound} />;
  const n = t ? Math.max(1, phase === "between" || phase === "lobby" ? t.roundNumber + 1 : t.roundNumber) : 0;
  const tag =
    t && phase !== "setup" && phase !== "finished" ? (
      <RoundTag>
        {zh ? `第 ${n} 轮` : `Round ${n}`}
        <small>{zh ? ` / 共 ${t.roundsPlanned} 轮` : ` of ${t.roundsPlanned}`}</small>
      </RoundTag>
    ) : null;
  const all = { v, who, sound };
  return (
    <TvShow game="straightface" className="tvsf" phase={phase} round={tag} clock={clock}>
      {phase === "setup" && <Lobby {...all} />}
      {t && phase === "peek" && <Reading key={`${t.roundNumber}:${t.term?.zh}`} t={t} {...all} />}
      {t && phase === "explain" && <Explain t={t} {...all} />}
      {t && phase === "bets" && <Bets t={t} {...all} />}
      {t && phase === "accuse" && <Judging t={t} {...all} />}
      {t && phase === "reveal" && <Reveal key={t.roundNumber} t={t} {...all} />}
      {t && (phase === "between" || phase === "lobby") && <Next {...all} />}
      {t && phase === "finished" && <Finale t={t} {...all} />}
    </TvShow>
  );
}

type Scene = { v: StraightFaceView; who: (id: string | null | undefined) => Who; sound: boolean };
type Round = Scene & { t: PublicView };

/** How many times a thing has gone up, sounded as it does (a bet, a "got it"): the view says how many, never who. */
function useRise(n: number, sound: boolean, play: (n: number) => void) {
  const was = useRef(n);
  useEffect(() => {
    if (n > was.current && sound) play(n);
    was.current = n;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);
}

/* ---------- the shelf ---------- */

/** A dictionary standing on the shelf; now and then somebody lifts the corner of a cover (`alive`). */
function Standing1({ who, i, alive }: { who: Who; i: number; alive: boolean }) {
  const { p, to } = useOpening();
  const say = useSay();
  useEffect(() => {
    if (!alive || reduced()) return;
    let down = 0;
    const lift = () => {
      to(0.09 + Math.random() * 0.1);
      down = window.setTimeout(() => to(0), 260 + Math.random() * 520);
    };
    const id = window.setInterval(lift, 2300 + ((i * 677) % 1900));
    return () => {
      window.clearInterval(id);
      window.clearTimeout(down);
      to(0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alive]);
  return <DictBook p={p} color={who.color} face={who.face(120)} title={say(S.dictName, { name: who.name })} sub={say(S.dictOf)} />;
}

/** Everyone's dictionary in a row at the front of the stage. `nth`: the order they speak in. */
function Shelf({ people, room = 0, alive = false, nth = false, small = false }: { people: Who[]; /** places kept for those still to come */ room?: number; alive?: boolean; nth?: boolean; small?: boolean }) {
  return (
    <ul className={`tvsf-shelf ${small ? "is-small" : ""} ${people.length + room > 5 ? "is-many" : ""}`} style={vars({ "--n": Math.max(4, people.length + room) })}>
      {people.map((x, i) => (
        <li key={x.id} style={vars({ "--i": i })}>
          <Standing1 who={x} i={i} alive={alive} />
          {nth && <b className="tvsf-nth tabular">{i + 1}</b>}
        </li>
      ))}
      {Array.from({ length: room }, (_, i) => (
        <li key={`free-${i}`} className="is-free" aria-hidden="true">
          <i />
        </li>
      ))}
    </ul>
  );
}

/** The judge in the wig, and what is being waited for. */
function Bench({ judge, children }: { judge: Who; children: ReactNode }) {
  return (
    <aside className="tvsf-bench">
      <Worn who={judge} as="judge" size={190} />
      {children}
    </aside>
  );
}

function Lobby({ v, who }: Scene) {
  const { zh } = useLang();
  const { players } = useSeats();
  const say = useSay();
  const short = Math.max(0, 3 - players.length);
  const written = (v.writing?.written ?? []).filter((id) => players.some((p) => p.id === id)).length;
  return (
    <div className="tvsf-scene tvsf-lobby">
      <img className="tvsf-toy" src={art("dish", "straightface")} alt="" width={448} height={448} />
      <div className="tvsf-says">
        <h1>{say(S.startLine)}</h1>
        <p>{say(S.startLine2)}</p>
        <p className="tvsf-pill tabular">
          {short > 0
            ? say(S.needMore, { n: short })
            : v.writing
              ? zh
                ? `每人在手机上写一个自己懂的词 · ${written}/${players.length}`
                : `Everyone writes a word they know, on their phone · ${written} of ${players.length}`
              : zh
                ? "主人在手机上点开始"
                : "The host starts it on their phone"}
        </p>
        <InSeason packs={v.setup.packs} />
      </div>
      <Shelf people={players.slice(0, 9).map((s) => who(s.id))} room={short} />
    </div>
  );
}

/* ---------- the word is up, and everyone looks in their own ---------- */

function Reading({ v, t, who, sound }: Round) {
  const say = useSay();
  const judge = who(t.judgeId);
  useEffect(() => {
    if (!sound) return;
    cue.deal();
    cue.termUp();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useRise(t.peekedCount, sound, () => sfx.pop());
  return (
    <div className="tvsf-scene tvsf-word">
      <Entry term={t.term!} pack={t.pack} level={t.level} className="is-dealt" />
      <Bench judge={judge}>
        <p><Said t={S.judgeSits} name={judge.name} /></p>
        <p className="tvsf-pill tabular" key={t.peekedCount}>
          {say(S.readyN, { n: t.peekedCount, m: t.peekTotal })}
        </p>
      </Bench>
      <Shelf people={v.players.filter((id) => id !== t.judgeId).map(who)} alive={t.peekedCount < t.peekTotal} />
    </div>
  );
}

/* ---------- somebody at the lectern ---------- */

/** What a face does while its owner explains: mostly it looks you in the eye. */
const TALKING: [Mood, number][] = [["idle", 2600], ["left", 900], ["idle", 1700], ["right", 1000], ["idle", 3200], ["down", 650], ["idle", 2300], ["right", 800], ["left", 900]];

/** Whoever explains, in person: a wave as they step up, and then their eyes go round the table. */
function Speaking({ who }: { who: Who }) {
  const [mood, setMood] = useState<Mood>(reduced() ? "idle" : "wave");
  useEffect(() => {
    if (reduced()) return;
    let i = 0;
    let timer = window.setTimeout(next, 1700);
    function next() {
      const [look, ms] = TALKING[i++ % TALKING.length];
      setMood(look);
      timer = window.setTimeout(next, ms);
    }
    return () => window.clearTimeout(timer);
  }, []);
  return <>{who.stand?.(mood)}</>;
}

function Explain({ v, t, who, sound }: Round) {
  const say = useSay();
  const { offset } = useRoom();
  const judge = who(t.judgeId);
  const order = t.speakOrder.map(who);
  const idx = t.speakerId ? t.speakOrder.indexOf(t.speakerId) : -1;
  useEffect(() => {
    if (sound && idx >= 0) sfx.woodblock(1.1, 0.7);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);
  if (idx < 0)
    return (
      <div className="tvsf-scene tvsf-word">
        <Entry term={t.term!} pack={t.pack} level={t.level} />
        <Bench judge={judge}>
          <p><Said t={S.waitJudgeStart} name={judge.name} /></p>
        </Bench>
        <Shelf people={order} nth />
      </div>
    );
  return (
    <div className="tvsf-scene tvsf-talk">
      <Lectern who={order[idx]} person={order[idx].stand && <Speaking key={order[idx].id} who={order[idx]} />} seconds={t.timers.explain} resetKey={`${t.roundNumber}-${idx}`} endsAt={v.stepAt + t.timers.explain * 1000} offset={offset} line={say(S.nthOf, { i: idx + 1, n: order.length })} quiet={!sound} />
      <div className="tvsf-side">
        <Entry term={t.term!} pack={t.pack} level={t.level} />
        <ol className="tvsf-queue">
          {order.map((x, i) => (
            <li key={x.id} className={i < idx ? "is-done" : i === idx ? "is-now" : ""}>
              {x.face(72)}
              <span>{x.name}</span>
            </li>
          ))}
        </ol>
        <p className="tvsf-listens">
          <Worn who={judge} as="judge" size={50} />
          <span><Said t={S.judgeListens} name={judge.name} /></span>
        </p>
      </div>
    </div>
  );
}

/* ---------- the bets: a hand goes up for each ---------- */

function Bets({ v, t, who, sound }: Round) {
  const say = useSay();
  useRise(t.betsPlaced, sound, (n) => cue.bet(n));
  useRise(v.crowd?.count ?? 0, sound, () => sfx.pop());
  return (
    <div className="tvsf-scene tvsf-bets">
      <h1>{say(S.betPick)}</h1>
      <ul className="tvsf-hands" style={vars({ "--n": t.betsExpected })}>
        {Array.from({ length: t.betsExpected }, (_, i) => (
          <li key={i} className={i < t.betsPlaced ? "is-up" : ""}>
            <img src={prop("hand-1")} alt="" width={220} height={220} />
          </li>
        ))}
      </ul>
      <p className="tvsf-pill tabular">
        {say(S.betsIn, { n: t.betsPlaced, m: t.betsExpected })}
        {!!v.crowd?.count && ` · ${say(S.crowdCount, { n: v.crowd.count })}`}
      </p>
      <Shelf people={t.speakOrder.map(who)} small />
    </div>
  );
}

/* ---------- the judge decides ---------- */

function Judging({ t, who }: Round) {
  const judge = who(t.judgeId);
  return (
    <div className="tvsf-scene tvsf-judging">
      <div className="tvsf-thinks">
        <Worn who={judge} as="judge" size={250} />
        <img className="tvsf-gavel" src={THING.gavel} alt="" width={600} height={600} />
      </div>
      <h1><Said t={S.judgeDeciding} name={judge.name} /></h1>
      <Shelf people={t.speakOrder.map(who)} small />
    </div>
  );
}

/* ---------- the gavel, the books, and what it all meant ---------- */

function Reveal({ v, t, who, sound }: Round) {
  const say = useSay();
  const { lang } = useLangOf();
  const { now } = useRoom();
  const burst = useConfetti();
  const f = v.facts;
  const rv = t.reveal;
  const people = t.speakOrder.map(who);
  const right = !!f && f.accusedId === f.honestId;
  const length = f ? runningTime(t.speakOrder, f.accusedId, f.honestId) : 0;
  // (a screen that comes on when it is all over goes straight to what it meant)
  const [stage, setStage] = useState<"gavel" | "show" | "result">(() => (now() - v.stepAt > GAVEL_MS + length ? "result" : "gavel"));
  const late = useRef(stage === "result");
  const [hammered, setHammered] = useState(late.current);
  const verdict = useMemo(() => (f ? { judge: who(f.judgeId), accused: who(f.accusedId), honest: who(f.honestId), speakers: people } : null), [f?.accusedId, f?.honestId, who]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!f || !rv || !verdict) return null;
  // the drinks land on the last picture of the show (the room sends them); then the meaning
  const drinks = (right ? 0 : 1) + (f.suspectId && f.suspectId !== f.honestId ? 1 : 0);
  const over = () =>
    window.setTimeout(
      () => {
        setStage("result");
        if (sound) cue.wipe();
      },
      700 + drinks * STAMP_MS,
    );
  const outcome = say(right ? S.resultRight : S.resultFooled, { judge: verdict.judge.name, name: verdict.accused.name });
  const rows: Standing[] = [verdict.judge, ...people].map((x) => ({
    who: x,
    part: x.id === f.judgeId ? "judge" : x.id === f.honestId ? "honest" : "bluffer",
    tagged: f.suspectId === x.id,
    delta: rv.result.deltas[x.id] ?? 0,
    total: t.scores[x.id] ?? 0,
  }));
  const backed = Object.values(v.crowd?.bets ?? {});
  const fact = rv.funFact[lang];
  return (
    <>
      {stage === "show" && (
        <div className="tvsf-scene tvsf-show">
          <BookShow verdict={verdict} onEnd={over} onTruth={(at) => burst({ ...at, count: right ? 260 : 130, power: 24, spread: 100 })} quiet={!sound} />
        </div>
      )}
      {stage === "result" && (
        <div className="tvsf-scene tvsf-result">
          <Entry term={t.term!} pack={t.pack} level={t.level} definition={rv.definition} wiping={!late.current} shown className={isWordy(rv.definition[lang] + fact) ? "is-wordy" : ""}>
            {(fact || t.own) && (
              <p className="entry-fact">
                {t.own && <b><Said t={S.ownBy} name={who(t.authorId).name} /></b>}
                <Words>{fact}</Words>
              </p>
            )}
          </Entry>
          <aside className="tvsf-verdict">
            <img src={right ? CAST.right : CAST.fooled} alt="" width={480} height={480} />
            <h1 className={right ? "is-right" : ""} style={vars({ "--ems": displayEms(outcome) })}>
              {outcome}
            </h1>
            {v.master && <p className="tvsf-pill"><Said t={S.masterPicking} name={who(v.master).name} /></p>}
            {v.picked && <p className="tvsf-pill"><Said t={S.masterPicked} name={verdict.accused.name} target={who(v.picked).name} /></p>}
            {backed.length > 0 && !v.master && !v.picked && <p className="tvsf-pill tabular">{say(S.crowdResult, { n: backed.filter((x) => x === f.honestId).length, m: backed.length })}</p>}
          </aside>
          <Standings rows={rows} />
        </div>
      )}
      {!hammered && <GavelDown quiet={!sound} onHit={() => setStage("show")} onDone={() => setHammered(true)} />}
    </>
  );
}

/** A long meaning and a long story after it: set a size smaller, so the scores keep their place under the slip. */
export const isWordy = (s: string) => [...s].reduce((n, c) => n + (c > "⺀" ? 1.9 : 1), 0) > 168;

function useLangOf(): { lang: "zh" | "en" } {
  const { zh } = useLang();
  return { lang: zh ? "zh" : "en" };
}

/** Seldom seen (the next round is dealt as this one is done, unless somebody left just then). */
function Next({ v, who }: Scene) {
  const next = who(v.nextJudge);
  return (
    <div className="tvsf-scene tvsf-judging">
      <div className="tvsf-thinks">
        <Worn who={next} as="judge" size={250} />
      </div>
      <h1><Said t={S.nextRoundJudge} name={next.name} /></h1>
      <Shelf people={v.players.filter((id) => id !== v.nextJudge).map(who)} small />
    </div>
  );
}

/* ---------- tonight's dictionary, a page at a time ---------- */

const PAGE_MS = 6500;

/** Whoever came first, in person: both arms up, in a scholar's cap. */
function Champion({ who }: { who: Who }) {
  if (!who.stand) return <Worn who={who} as="winner" size={230} />;
  return (
    <span className={`tvsf-champ ${who.drawn ? "is-drawn" : ""}`}>
      {who.stand("cheer", true)}
      {!who.drawn && (
        <span className="tvsf-cap" aria-hidden="true">
          <span>
            <img src={COSTUME.winner} alt="" draggable={false} />
          </span>
        </span>
      )}
    </span>
  );
}

function Finale({ v, t, who, sound }: Round) {
  const say = useSay();
  const { zh } = useLang();
  const { lang } = useLangOf();
  const burst = useConfetti();
  const board = useMemo(() => {
    const rows: NightRow[] = v.players.map((id) => ({ id, score: t.scores[id] ?? 0, place: 0 })).sort((a, b) => b.score - a.score || (v.fooled[b.id] ?? 0) - (v.fooled[a.id] ?? 0) || who(a.id).name.localeCompare(who(b.id).name));
    rows.forEach((b, i) => {
      const prev = rows[i - 1];
      b.place = prev && prev.score === b.score && (v.fooled[prev.id] ?? 0) === (v.fooled[b.id] ?? 0) ? prev.place : i + 1;
    });
    return rows;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.players.join(), who]);
  const words = v.learned ?? [];
  const pages = useMemo(() => pagesOf({ words: [], careers: v.night?.careers ?? {}, seed: v.night?.turn ?? 0 }, board, (id) => who(id).name, lang, say), [board, lang, who]); // eslint-disable-line react-hooks/exhaustive-deps
  const [at, setAt] = useState(0);
  const total = pages.length + words.length;
  useEffect(() => {
    const id = window.setInterval(() => {
      setAt((n) => (n + 1) % Math.max(1, total));
      if (sound) sfx.cardSlide();
    }, PAGE_MS);
    return () => window.clearInterval(id);
  }, [total, sound]);
  useEffect(() => {
    if (sound) cue.finale();
    const id = window.setTimeout(() => burst({ x: 0.24, y: 0.5, count: 260, power: 25, spread: 100 }), 500);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const top = board.filter((b) => b.place === 1);
  const won = top.length === 1 ? say(S.nightWon, { name: who(top[0].id).name }) : say(S.nightTied, { names: joinNames(top.map((b) => who(b.id).name), zh) });
  const page = pages[at];
  const word = words[at - pages.length];
  // the audience's best, once there is one
  const right = Object.entries(v.crowd?.right ?? {});
  const best = Math.max(0, ...right.map(([, n]) => n));
  return (
    <div className="tvsf-scene tvsf-night">
      <div className="tvsf-first">
        <span>
          {top.slice(0, 3).map((b) => (
            <Champion key={b.id} who={who(b.id)} />
          ))}
        </span>
        <h1 style={vars({ "--ems": displayEms(won) })}>{won}</h1>
        {best > 0 && <p className="tvsf-pill">{say(S.crowdBest, { names: joinNames(right.filter(([, n]) => n === best).map(([id]) => who(id).name), zh), n: best })}</p>}
      </div>
      <div className="tvsf-page" key={at}>
        {page ? (
          <article className="entry sf-slip" style={{ backgroundImage: `url(${THING.page})` }}>
            <span className="entry-head">
              <span className="entry-pack">{say(S.nightTitle)}</span>
              <b className="sf-slip-score tabular">{points(say, page.score)}</b>
            </span>
            <span className="sf-slip-who">
              <Worn who={who(page.id)} as={page.place === 1 ? "winner" : null} size={110} />
              <span>
                <strong className="entry-word" style={vars({ "--ems": serifEms(page.name) })}>{page.name}</strong>
                <i>{page.kind}</i>
              </span>
            </span>
            <p className="entry-def">
              <Words>{page.means}</Words>
            </p>
            <p className="sf-slip-use">
              <b>{say(S.nightUse)}</b>
              {inOnePiece(page.use, page.name)}
            </p>
            {page.did.length > 0 && <p className="sf-slip-did">{page.did.join(" · ")}</p>}
          </article>
        ) : word ? (
          <Entry term={word.term} pack={word.pack ?? null} level={word.level ?? null} definition={word.definition} shown className="sf-slip" />
        ) : null}
      </div>
      <ul className="tvsf-rank">
        {board.map((b) => (
          <li key={b.id}>
            {who(b.id).face(64)}
            <span>{who(b.id).name}</span>
            <b className="tabular">{points(say, b.score)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}
