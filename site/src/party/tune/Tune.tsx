import { ListPlus, Mic, Play } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { themeBy, themesFor } from "../../data/ourThemes";
import { firstRec, REC, recOf, shelf, twinOf, type RecordId } from "../../data/records";
import { useGameRun } from "../../games/GameRun";
import { GameShell, usePenalty } from "../../games/GameShell";
import { NextUp } from "../../games/NextUp";
import { Resume, useKeepProgress } from "../../games/Resume";
import { clearSaved, readSaved, tableOf } from "../../games/saved";
import { GAME_BY_ID } from "../../games/registry";
import type { Person } from "../../lib/crowd";
import { holdBackground } from "../../lib/music";
import { cutOff, forgetPreviews } from "../../lib/preview";
import { setLight } from "../../lib/motion";
import { seatNumber } from "../../lib/people";
import { track as count } from "../../lib/track";
import { useStaysLit } from "../../lib/wakeLock";
import { differentOf, eachFor, OURS_LEAST } from "../../shared/ours";
import { firstMix } from "../../shared/songs";
import { go } from "../../router";
import { usePenaltyText, useStore } from "../../store";
import { ToastProvider } from "../../ui/Toast";
import { keepAsked, readAsked } from "./asked";
import { challengeFrom, newSeed, readChallenge, type Challenge } from "./challenge";
import { ChallengeIntro, ChallengeResult } from "./ChallengeParts";
import { Sleeve } from "./Crate";
import { DAILY_SONGS, dailyIds, dailyPool, dailySeed, dayKey, keepDaily, readDaily, type DailyDone } from "./daily";
import { sleeveSlide } from "./deckSound";
import { Finale } from "./Finale";
import { leaveShelf, type From } from "./flight";
import { Gather, type GatherKept, type Put } from "./Gather";
import { HowBody, howSays, keepHow, readHow, type How } from "./How";
import { under, useSaid } from "./letters";
import { looksOf } from "./looks";
import { OurRules } from "./OurRules";
import { Own, type OwnKept } from "./Own";
import { tuneChoice } from "./parts";
import type { Result } from "./result";
import { ShareButton } from "./Share";
import { Shelf } from "./Shelf";
import { TuneAction, TuneActionHost } from "./ShellActions";
import { loadFor } from "./songbook";
import { specialBy, specialName } from "./specials";
import { Table, type RoundLog, type TableKept, type Way } from "./Table";
import { dealOurs, dealSongs, dealTunes, type Track } from "./tracks";
import "../../styles/party.css";

/** one game on one phone: the record, and how it's played */
type Game = {
  rec: RecordId;
  pool: string;
  way: Way;
  hard: boolean;
  total: number;
  seed: number;
  challenge: Challenge | null;
  /** today's record: the day it is ("" for any other) */
  day: string;
  /** one person, whoever else is on this phone's list */
  alone: boolean;
  /** 一人一首: the question, how many each, and what everyone put in */
  ours?: { theme: string; each: number; put: Put[] };
};
type Kept = { game: Game; tracks: Track[]; scores: Record<string, number>; table?: TableKept; own?: OwnKept; gather?: GatherKept };
const VERSION = 2;

function ClearTune() {
  useKeepProgress(null, false);
  return null;
}

/**
 * 猜歌名 on one phone (made over Dec 21 2026): flip through the crate, put a record on, and slap your
 * own 团子 the moment you know the song. The phone lies in the middle of the table: nobody holds it,
 * nobody keeps score.
 */
export function Tune({ onBack, challenge }: { onBack: () => void; challenge?: string }) {
  const { players } = useStore();
  // a challenge link: straight to it, unless it's the game this phone left half played
  useState(() => {
    if (!challenge) return;
    const kept = readSaved<Kept>("tune", VERSION, tableOf(players));
    if (kept && JSON.stringify(kept.data.game?.challenge ?? null) !== JSON.stringify(readChallenge(challenge))) clearSaved("tune");
  });
  return (
    <ToastProvider>
      <Resume<Kept> game="tune" version={VERSION}>
        {(saved) => <TuneGame onBack={onBack} saved={saved} code={challenge} />}
      </Resume>
    </ToastProvider>
  );
}

function TuneGame({ onBack, saved, code }: { onBack: () => void; saved: Kept | null; code?: string }) {
  const { players, lang, family } = useStore();
  const custom = usePenaltyText().isCustom;
  const zh = lang === "zh";
  const say = useSaid();
  const [alone, setAlone] = useState(saved?.game.alone ?? false);
  // one alone is 你, looking like the first one at the table (by name, when the table is only them and has it)
  const me = useMemo<Person>(() => {
    const p = players[0] as Person | undefined;
    return players.length === 1 && p && !seatNumber(p.name) ? p : { id: "me", name: zh ? "你" : "You", c: p?.c, h: p?.h };
  }, [players, zh]);
  const people = useMemo(() => (players.length > 1 && !alone ? players : [me]), [players, alone, me]);
  const [today] = useState(() => new Date());
  const many = people.length >= OURS_LEAST;

  const [asked, setAsked] = useState<Challenge | null>(() => (saved ? null : code ? readChallenge(code) : null));
  const [phase, setPhase] = useState<"ask" | "shelf" | "gather" | "play" | "end">(saved ? (saved.gather ? "gather" : "play") : asked ? "ask" : "shelf");
  const [at, setAt] = useState<RecordId>(saved?.game.rec ?? firstRec(zh));
  // (picked up again after the page turned to the other language: its record is still there)
  const kept = saved?.game.rec;
  const recs = useMemo(() => shelf(zh, today, { group: many, on: kept, reads: navigator.languages }).filter((r) => (r.kind !== "own" || people.length > 1) && (r.kind !== "ours" || many)), [zh, today, people.length, many, kept]);
  const [how, setHow] = useState<How>(readHow);
  const [singer, setSinger] = useState(saved?.game.pool.startsWith("@") ? saved.game.pool.slice(1) : "");
  const [singing, setSinging] = useState(false);
  const [mix, setMix] = useState(() => firstMix(zh));
  // (the page turned to the other language: the record in front is that language's own)
  const spoke = useRef(zh);
  useEffect(() => {
    if (spoke.current === zh) return;
    spoke.current = zh;
    setAt((id) => twinOf(id, zh));
    setMix((m) => (m === firstMix(!zh) ? firstMix(zh) : m));
  }, [zh]);
  const [daily, setDaily] = useState<DailyDone | null>(readDaily);
  // (down to two of them: nobody left to guess about, and the record goes back in its box)
  useEffect(() => {
    if (!many) setAt((was) => (was === "ours" ? firstRec(zh) : was));
  }, [many, zh]);
  // 一人一首: the question next in turn, and how many songs each
  const [askedIds, setAskedIds] = useState(readAsked);
  const themes = useMemo(() => themesFor(today, askedIds, family), [today, askedIds, family]);
  const [themeAt, setThemeAt] = useState(0);
  const theme = themes[themeAt % themes.length];
  const [each, setEach] = useState(0);
  const perHead = each || eachFor(people.length);

  const [game, setGame] = useState<Game | null>(saved?.game ?? null);
  const [tracks, setTracks] = useState<Track[]>(saved?.tracks ?? []);
  const [dealt, setDealt] = useState(!!saved);
  const [problem, setProblem] = useState<"" | "offline" | "empty">("");
  const [scores, setScores] = useState<Record<string, number>>(saved?.scores ?? {});
  const [log, setLog] = useState<RoundLog[]>([]);
  const [round, setRound] = useState(1);
  const [run, setRun] = useState(0);
  const [retried, setRetried] = useState(false);
  const from = useRef<From | null>(null);
  const first = useRef(saved);
  /** where the round stood last, for picking it up again when the connection comes back */
  const stood = useRef<TableKept | null>(null);
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const crate = useRef<HTMLDivElement>(null);
  const disc = useRef<HTMLSpanElement>(null);
  const deck = useRef<HTMLDivElement>(null);
  const refs = useRef({ crate, disc, deck }).current;
  const penalty = usePenalty();
  /** the site round this game: another one, with the same people (下一道) */
  const site = useGameRun();

  // the game has its own sound (the songs, the tunes, the players' own app): the lounge music waits
  useEffect(() => holdBackground(), []);
  // the phone lies in the middle of the table, and nobody may touch it for a whole song
  useStaysLit(phase === "play" || phase === "end", phase === "end" ? 2 : 10);
  useEffect(() => () => forgetPreviews(), []);

  /* ---------- a record goes on ---------- */

  const dealing = useRef(0);
  const deal = async (g: Game) => {
    const n = ++dealing.current;
    setProblem("");
    setDealt(false);
    setTracks([]);
    if (g.rec === "own") return;
    if (g.ours) {
      const all = await dealOurs(g.ours.put, g.hard, g.seed).catch(() => null);
      if (n !== dealing.current) return;
      if (!all?.length) return setProblem("offline");
      setTracks(all);
      setGame((was) => was && { ...was, total: all.length });
      return setDealt(true);
    }
    if (g.way === "tune") {
      setTracks(dealTunes(g.total, g.seed, zh));
      return setDealt(true);
    }
    try {
      const fixed = g.challenge ? g.challenge.ids : g.day ? dailyIds((await loadFor(g.pool)).base.map((s) => s.id), g.day) : undefined;
      const all = await dealSongs({ pool: g.pool, total: g.total, hard: g.hard, seed: g.seed, fixed }, (t) => n === dealing.current && setTracks([t]));
      if (n !== dealing.current) return;
      if (!all) return setProblem("empty");
      setTracks(all);
      setDealt(true);
    } catch {
      if (n === dealing.current) setProblem("offline");
    }
  };
  const start = (g: Game, off?: From) => {
    from.current = off ?? leaveShelf(refs);
    if (!off) sleeveSlide();
    first.current = null;
    setRetried(false);
    setGame(g);
    setScores({});
    setLog([]);
    setRound(1);
    setRun((r) => r + 1);
    setPhase("play");
    void deal(g);
  };
  const open = () => {
    const r = REC[at];
    const day = dayKey();
    if (r.kind === "singer" && !singer) return setSinging(true);
    if (r.kind === "daily" && daily?.day === day && daily.zh === zh) return setPhase("end"), setGame(null);
    const base = { rec: at, seed: newSeed(), challenge: null, day: "", alone, hard: how.level === "hard", total: how.total };
    if (r.kind === "ours") {
      leaveShelf(refs);
      sleeveSlide();
      first.current = null;
      setGame({ ...base, pool: "", way: how.level === "snap" ? "snap" : "whole", total: people.length * perHead, ours: { theme: theme.id, each: perHead, put: [] } });
      setRound(1);
      setScores({});
      setAskedIds(keepAsked(theme.id));
      setThemeAt(0);
      return setPhase("gather");
    }
    if (r.kind === "melody") return start({ ...base, pool: "", way: "tune", hard: false });
    if (r.kind === "own") return start({ ...base, pool: "", way: "whole" });
    if (r.kind === "daily") return start({ ...base, pool: dailyPool(zh), way: "whole", hard: false, total: DAILY_SONGS, day, seed: dailySeed(day) });
    const pool = r.kind === "singer" ? `@${singer}` : r.kind === "mix" ? mix : (r.pool ?? `#${r.id}`);
    start({ ...base, pool, way: how.level === "snap" ? "snap" : "whole" });
  };
  const take = (c: Challenge) => start({ rec: recOf("songs", c.pool).id, pool: c.pool, way: c.snap ? "snap" : "whole", hard: c.hard, total: c.ids.length, seed: c.seed, challenge: c, day: "", alone });

  // 一人一首: everyone's song is in, and the record they made goes on
  const played = (put: Put[], off: From) => {
    if (game?.ours) start({ ...game, seed: newSeed(), total: differentOf(put.map((p) => p.found)), ours: { ...game.ours, put } }, off);
  };
  const onTurn = useCallback((turn: number) => setRound(turn + 1), []);

  // a song that's gone from Apple's shelves: a spare in its place, or one fewer
  const rounds = game ? (dealt ? Math.min(game.total, tracks.length) : game.total) : 0;
  const onDead = useCallback(
    (i: number) => {
      // (two in a row that never came: that's the connection, not the songs)
      if (cutOff()) return setProblem("offline");
      setTracks((ts) => {
        const spare = ts.length > (game?.total ?? 0) ? ts[ts.length - 1] : null;
        if (spare && i < ts.length - 1) return ts.slice(0, -1).map((t, k) => (k === i ? spare : t));
        return ts.length > 1 ? ts.filter((_, k) => k !== i) : ts;
      });
    },
    [game?.total],
  );

  /* ---------- and comes off ---------- */

  // today's record is for one: everyone gets the same five songs, and one go
  const playing = game?.day ? [me] : people;
  const finish = (songs: RoundLog[], final = scores) => {
    setLog(songs);
    setPhase("end");
    if (game?.day) setDaily(keepDaily(game.day, zh, songs.map((s) => s.pts)));
    if (playing.length < 2) return;
    const vals = playing.map((p) => final[p.id] ?? 0);
    const lo = Math.min(...vals);
    if (lo === Math.max(...vals)) return;
    const losers = playing.filter((p) => (final[p.id] ?? 0) === lo).map((p) => p.name);
    window.setTimeout(() => penalty.show({ who: losers, kind: "two", note: zh ? "猜歌名：最后一名" : "Name That Tune: last place" }), 3200);
  };
  const again = () => {
    if (!game) return;
    if (!dealt || !tracks.length) return void deal(game);
    first.current = { game, tracks, scores, table: stood.current ?? undefined };
    setRetried(true);
    setProblem("");
    setRun((r) => r + 1);
  };
  const toShelf = () => {
    if (asked || game?.challenge) go({ kind: "game", id: "tune" }, true);
    setAsked(null);
    dealing.current++;
    if (phase === "end") count("again", "tune", "one");
    if (game && !game.day) setAt(recs.some((r) => r.id === game.rec) ? game.rec : firstRec(zh));
    setPhase("shelf");
  };
  const wrong = useCallback(
    (name: string, then: () => void, why?: "slip" | "nobody") =>
      penalty.show(
        {
          who: why === "nobody" ? name.split(zh ? "、" : ", ") : [name],
          kind: "sip",
          note: why === "slip" ? (zh ? "一人一首：拍了自己放的歌" : "Our Mixtape: slapped on their own song") : why === "nobody" ? (zh ? "一人一首：放的歌没人听过" : "Our Mixtape: nobody knew the song") : zh ? "猜歌名：抢答错了" : "Name That Tune: wrong answer",
        },
        then,
      ),
    [penalty, zh],
  );

  const rec = REC[game?.rec ?? at];
  /** what the bar and the buttons are coloured by: the record in front, or the one that's on */
  const { gel } = phase === "shelf" ? REC[at] : phase === "ask" && asked ? recOf("songs", asked.pool) : rec;
  const special = game?.pool.startsWith("@") ? specialBy(game.pool.slice(1)) : null;
  /** the game as the last screen and the poster tell it (today's record, opened again: only its score) */
  const result = (): Result => {
    const looks = looksOf(playing);
    const people = playing.map((p) => ({ id: p.id, name: p.name, look: looks.get(p.id)!, score: scores[p.id] ?? 0 })).sort((a, b) => b.score - a.score);
    const got = (r: RoundLog) => (r.pid && r.pts ? [{ id: r.pid, pts: r.pts }] : []);
    const best = people[0];
    return {
      rec,
      title: special ? specialName(special, zh) : zh ? rec.zh : rec.en,
      people,
      solo: playing.length < 2,
      songs: log.flatMap((r, i) => {
        const t = tracks.find((x) => x.id === r.id);
        if (!t) return [];
        const said = say(t.id, t.t);
        const c = t.url ? { t: said.t, a: t.by, ae: under(said, t.byEn) } : tuneChoice(t.id, zh);
        return [{ key: `${r.id}-${i}`, t: c.t, by: zh ? c.a : c.ae, art: t.art, link: t.link, got: got(r), from: r.by, saw: r.saw ? [r.saw] : [] }];
      }),
      worth: log.map((r) => ({ got: got(r) })),
      day: game?.day ?? "",
      ours: game?.ours ? { theme: themeBy(game.ours.theme) } : undefined,
      challenge:
        game && game.way !== "tune" && !game.ours
          ? challengeFrom(
              { pool: game.pool, hard: game.hard, snap: game.way === "snap", seed: game.seed },
              { id: best.id, name: best.id === "me" ? "" : best.name },
              log.map((r) => ({ id: r.id, pts: r.pid ? { [r.pid]: r.pts } : {}, b: !!tracks.find((t) => t.id === r.id)?.base })),
            )
          : null,
    };
  };
  const lookedAgain = (d: DailyDone): Result => ({
    rec: REC.daily,
    title: zh ? REC.daily.zh : REC.daily.en,
    people: [{ ...me, look: looksOf([me]).get(me.id)!, score: sum(d.pts) }],
    solo: true,
    songs: [],
    worth: d.pts.map((pts) => ({ got: pts ? [{ id: me.id, pts }] : [] })),
    day: d.day,
    challenge: null,
  });
  const ended = phase === "end" ? (game ? result() : daily ? lookedAgain(daily) : null) : null;
  const keepWith = (part: Partial<Kept>): Kept => ({ game: game!, tracks, scores, ...part });

  const mixtape = phase === "shelf" ? REC[at].kind === "ours" : !!game?.ours;
  const rules = mixtape ? (
    <OurRules zh={zh} custom={custom} />
  ) : (
    <div className="hw-rules">
      <p>
        {zh
          ? `翻一翻，挑一张唱片，点「放这张」。歌响了，谁听出来就拍屏幕上自己的团子，唱片会停下，10 秒内从四个歌名里点出对的。越早越值钱：唱针在外圈 3 分，中圈 2 分，里圈 1 分。${custom ? "答错受罚" : "答错喝一口"}，这首歌也不能再抢。一个人玩，四个歌名一直在，点错一次少一分。`
          : `Flip through the crate and put a record on. When you know the song, slap your own dumpling: the record stops, and you have 10 seconds to pick the right one of four titles. Sooner is worth more: 3 points on the outer ring, 2 on the middle one, 1 on the inner. ${custom ? "Wrong takes the penalty" : "Wrong is a sip"}, and you're out till the next song. Alone, the four titles are there from the start and each miss costs a point.`}
      </p>
      <p>{zh ? "想听清楚一点，用手把唱片往回转。想换玩法，点按钮上面那行「轻松 · 8 首」：难，只写歌名；一秒猜歌，先只放一秒。三个人起，左边那张「一人一首」：每人偷偷放一首自己的歌，再猜是谁放的。" : "Want to hear a bit again? Turn the record back with a finger. To change how it's played, tap “Easy · 8 songs” above the button: Hard shows titles only, One second starts with just one second. Three or more? Our Mixtape, on the left: everyone sneaks in a song of their own, and you guess whose."}</p>
      <p>{zh ? `八音盒不用联网。放你自己的歌：用你们的音乐 App 放，这里只管抢答和计分。${custom ? "最后一名受罚。" : "最后一名喝两口。"}` : `The Music Box needs no internet. Your Own Music: play from any app, this phone is the buzzers and the score. ${custom ? "Last place takes the penalty." : "Last place drinks two."}`}</p>
    </div>
  );

  // how it's played: the line above the button, as in every game (your own music has nothing to choose,
  // and today's record is the same for everyone)
  const kind = REC[at].kind;
  const choice = { how, level: kind !== "melody", each: kind === "ours" ? perHead : undefined };
  const setup =
    phase === "shelf" && kind !== "own" && kind !== "daily"
      ? {
          says: howSays(choice, zh),
          children: (
            <HowBody
              {...choice}
              onHow={(h) => {
                setHow(h);
                keepHow(h);
              }}
              onEach={setEach}
            />
          ),
        }
      : undefined;

  return (
    <TuneActionHost.Provider value={host}>
      {phase !== "play" && <ClearTune />}
      <GameShell
        title={GAME_BY_ID.tune.name}
        rules={rules}
        onBack={onBack}
        penalty={penalty.call}
        onPenaltyDone={penalty.done}
        status={phase === "play" && game && game.rec !== "own" ? { kind: "round", current: Math.min(round, rounds || 1), total: rounds || undefined } : undefined}
        roster={phase === "gather" ? { turn: people[Math.min(round, people.length) - 1]?.id, hidden: true } : undefined}
        setup={setup}
        actions={<div className="tb-acts" ref={setHost} />}
        gel={gel}
      >
        {phase === "ask" && asked && <Ask c={asked} onTake={() => take(asked)} onOwn={toShelf} refs={refs} />}

        {phase === "shelf" && (
          <Shelf
            recs={recs}
            at={at}
            onAt={setAt}
            onOpen={open}
            singer={singer}
            onSinger={setSinger}
            singerOpen={singing}
            onSingerOpen={setSinging}
            mix={mix}
            onMix={setMix}
            say={daily?.day === dayKey() && daily.zh === zh ? { daily: zh ? `今天 ${sum(daily.pts)} 分，满分 ${daily.pts.length * 3}。明天有新的` : `${sum(daily.pts)} of ${daily.pts.length * 3} today. A new one tomorrow` } : undefined}
            refs={refs}
            people={people}
            alone={alone}
            onAlone={setAlone}
            theme={theme}
            onTheme={() => setThemeAt((i) => (i + 1) % themes.length)}
          >
            <TuneAction>
              <button type="button" className="btn btn-primary btn-lg btn-block" onClick={open}>
                {REC[at].kind === "singer" && !singer ? <Mic size={19} aria-hidden="true" /> : REC[at].kind === "ours" ? <ListPlus size={20} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
                {REC[at].kind === "singer" && !singer ? (zh ? "选歌手" : "Pick a singer") : REC[at].kind === "ours" ? (zh ? "开始收歌" : "Collect the songs") : REC[at].kind === "daily" && daily?.day === dayKey() && daily.zh === zh ? (zh ? "看今天的成绩" : "Today's score") : zh ? "放这张" : "Put it on"}
              </button>
            </TuneAction>
          </Shelf>
        )}

        {phase === "gather" && game?.ours && <Gather people={people} theme={themeBy(game.ours.theme)} each={game.ours.each} saved={first.current?.gather ?? null} keepWith={(gather) => keepWith({ gather })} onTurn={onTurn} onDone={played} />}
        {phase === "play" && game?.rec === "own" && <Own key={run} rec={rec} people={people} scores={scores} setScores={setScores} saved={first.current?.own ?? null} keepWith={(own) => keepWith({ own })} from={from.current} onWrong={wrong} onEnd={() => finish([])} />}
        {phase === "play" && game && game.rec !== "own" && !problem && (
          <Table
            key={run}
            rec={rec}
            tracks={tracks}
            rounds={rounds}
            dealt={dealt}
            theme={game.ours ? themeBy(game.ours.theme) : undefined}
            way={game.way}
            people={playing}
            scores={scores}
            setScores={setScores}
            saved={first.current?.table ?? null}
            eager={retried}
            keepWith={(table) => keepWith({ table: (stood.current = table) })}
            from={from.current}
            onRound={setRound}
            onWrong={wrong}
            onDead={onDead}
            onEnd={finish}
          />
        )}
        {phase === "play" && problem && (
          <Stuck
            what={problem}
            onShelf={toShelf}
            onAgain={again}
            onBox={() => {
              setProblem("");
              start({ rec: "box", pool: "", way: "tune", hard: false, total: how.total, seed: newSeed(), challenge: null, day: "", alone });
            }}
          />
        )}

        {phase === "end" && (
          <>
            {ended && (
              <Finale
                key={run}
                r={ended}
                foot={site && <NextUp after="tune" onStart={site.next} onAll={onBack} />}
                note={game?.challenge && log.length > 0 ? <ChallengeResult c={game.challenge} ids={log.map((r) => r.id)} best={bestOf(playing, scores)} /> : ended.day && daily ? <DailyNote done={daily} zh={zh} /> : null}
              />
            )}
            <TuneAction>{ended && game?.rec !== "own" && <ShareButton r={ended} />}</TuneAction>
            <TuneAction>
              <button type="button" className="btn btn-primary btn-lg btn-block" onClick={toShelf}>
                {zh ? "再来一张" : "Another record"}
              </button>
            </TuneAction>
          </>
        )}
      </GameShell>
    </TuneActionHost.Provider>
  );
}

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
/** the table's best, to send on or to set against a challenge's */
const bestOf = (people: { id: string; name: string }[], scores: Record<string, number>) => people.reduce((b, p) => ((scores[p.id] ?? 0) > b.score ? { name: p.name, score: scores[p.id] ?? 0 } : b), { name: people[0].name, score: scores[people[0].id] ?? 0 });

function DailyNote({ done, zh }: { done: DailyDone; zh: boolean }) {
  return <p className="fin-note">{done.run > 1 ? (zh ? `连续玩了 ${done.run} 天。明天零点换新唱片` : `${done.run} days running. A new record at midnight`) : zh ? "明天零点换新唱片，五首新歌" : "A new record at midnight: five new songs"}</p>;
}

/** A friend's challenge, before taking it on: their record, their score. */
function Ask({ c, onTake, onOwn, refs }: { c: Challenge; onTake: () => void; onOwn: () => void; refs: { crate: React.RefObject<HTMLDivElement | null>; disc: React.RefObject<HTMLSpanElement | null> } }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  /** the songs this phone has (a list from before or after the link's may lack some): null while loading */
  const [found, setFound] = useState<number[] | null>(null);
  const rec = recOf("songs", c.pool);
  const special = c.pool.startsWith("@") ? specialBy(c.pool.slice(1)) : null;
  useEffect(() => setLight(rec.gel, 0.6), [rec.gel]);
  useEffect(() => {
    let live = true;
    loadFor(c.pool).then(
      ({ base }) => {
        const have = new Set(base.map((x) => x.id));
        if (live) setFound(c.ids.filter((id) => have.has(id)));
      },
      () => live && setFound(c.ids),
    );
    return () => {
      live = false;
    };
  }, [c]);
  return (
    <div className="shf-ask">
      <div className="shf-ask-sleeve" ref={refs.crate}>
        <Sleeve rec={rec} title={special ? specialName(special, zh) : undefined} now discRef={refs.disc} />
      </div>
      <ChallengeIntro c={c} found={found} />
      <TuneAction>
        <button type="button" className={`btn btn-lg btn-block ${found?.length === 0 ? "btn-primary" : "btn-ghost"}`} onClick={onOwn}>
          {zh ? "自己选歌" : "Pick my own"}
        </button>
      </TuneAction>
      {found?.length !== 0 && (
        <TuneAction>
          <button type="button" className="btn btn-primary btn-lg btn-block" disabled={!found} onClick={onTake}>
            <Play size={18} aria-hidden="true" />
            {zh ? "接受挑战" : "Take it on"}
          </button>
        </TuneAction>
      )}
    </div>
  );
}

/** No songs: the list didn't load, or this mix has none. */
function Stuck({ what, onShelf, onAgain, onBox }: { what: "offline" | "empty"; onShelf: () => void; onAgain: () => void; onBox: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const off = what === "offline";
  return (
    <div className="shf-stuck">
      <img src="/art/v1/record/box.webp" alt="" width={180} height={180} />
      <h2>{off ? (zh ? "网络断了" : "No connection") : zh ? "这样挑，一首歌都没有" : "No songs in that mix"}</h2>
      <p>{off ? (zh ? "歌要联网才放得出来，分数都还在。八音盒不用联网。" : "Real songs need the internet. Your scores are safe, and the Music Box plays without it.") : zh ? "少选一个类别或年代试试。" : "Try one category or decade fewer."}</p>
      {off && (
        <TuneAction>
          <button type="button" className="btn btn-ghost btn-lg btn-block" onClick={onBox}>
            {zh ? "放八音盒" : "Music Box"}
          </button>
        </TuneAction>
      )}
      <TuneAction>
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={off ? onAgain : onShelf}>
          {off ? (zh ? "再试一次" : "Try again") : zh ? "换一张" : "Another record"}
        </button>
      </TuneAction>
    </div>
  );
}
