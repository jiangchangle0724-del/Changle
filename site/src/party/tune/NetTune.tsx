import { Check, ChevronRight, Mic, Play as PlayIcon, SkipForward, Volume2, X } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { labelArt, REC, recOf, shelf, sleeveArt, type Rec, type RecordId } from "../../data/records";
import { TUNES } from "../../data/tunes";
import { GAME_BY_ID } from "../../games/registry";
import { beatsFor } from "../../lib/beats";
import { setLight } from "../../lib/motion";
import { holdBackground } from "../../lib/music";
import { heardSongs, loadPreview, rememberSong } from "../../lib/preview";
import { haptic, sfx } from "../../lib/sfx";
import { NetFrame } from "../../online/NetFrame";
import { usePlayers, useWatching } from "../../online/players";
import { useCue, useRoom } from "../../online/RoomContext";
import type { SeatView, TuneView } from "../../shared/protocol";
import { DEFAULT_POOL, type SongRow } from "../../shared/songs";
import { usePenaltyText, useStore } from "../../store";
import { ToastProvider } from "../../ui/Toast";
import { Bloom } from "./Bloom";
import { Buddy, Buzzers, looksOfSeats, type BuddyMood, type Look } from "./Buzzers";
import { chartsForRoom, loadCharts } from "./charts";
import { challengeFrom } from "./challenge";
import { Deck, type DeckMood } from "./Deck";
import { sleeveSlide } from "./deckSound";
import { Finale } from "./Finale";
import { leaveShelf, useFlight, type From } from "./flight";
import { Four } from "./Four";
import type { How } from "./How";
import { hookOf, tuneChoice } from "./parts";
import type { Result } from "./result";
import { ShareButton } from "./Share";
import { Shelf } from "./Shelf";
import { specialBy, specialName } from "./specials";
import { tintOf, type Tint } from "./tint";
import { useNetSong } from "./useNetSong";
import "../../styles/party.css";
import "./table.css";
import "./net-tune.css";

/** how long the reveal stays before the next song, as the server counts it (engine/games/tune.ts) */
const NEXT = { songs: 9500, melody: 7500 };

/**
 * 猜歌名 at a table of phones (made over Dec 21 2026): the same record on the same second everywhere.
 * The host flips through the crate and everyone watches it go by; then the four titles are on every
 * phone, or it's a race and your 团子 is your buzzer. Everyone dances in front of the record player,
 * and what a song brought each of them is said under it: points, or a sip.
 */
export function NetTune({ v, onLeave }: { v: TuneView; onLeave: () => void }) {
  const { room, me, isHost, g, nameOf } = useRoom();
  const { lang } = useStore();
  const custom = usePenaltyText().isCustom;
  const zh = lang === "zh";
  const players = usePlayers();
  const host = room?.host;
  const dj = v.mode === "dj";
  // (the DJ plays the songs, so the DJ isn't guessing)
  const playing = useMemo(() => players.filter((s) => !dj || s.id !== host), [players, dj, host]);
  const seatKey = `${host}|${(room?.seats ?? []).map((s) => `${s.id}:${s.uid ? (s.ac ?? 0) : ""}`).join()}`;
  const looks = useMemo(() => looksOfSeats(room?.seats ?? [], host), [seatKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const song = useNetSong(v, true);
  const rec = recOf(v.mode, v.pool);
  const special = v.pool.startsWith("@") ? specialBy(v.pool.slice(1)) : null;
  const from = useRef<From | null>(null);
  const ready = v.phase === "ready";
  const end = v.phase === "end";

  // the game has its own soundtrack: the lounge music waits
  useEffect(() => holdBackground(), []);
  // every screen of it starts at its top
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [ready, end]);

  /* ---------- what this phone tells the table ---------- */

  // this phone's recent songs go to the table once, so tonight's list is new to everyone
  const sentHeard = useRef(false);
  useEffect(() => {
    if (sentHeard.current) return;
    sentHeard.current = true;
    const ids = heardSongs();
    if (ids.length) g("heard", { ids });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (v.song) rememberSong(v.song.id);
  }, [v.song?.id]);
  // one second: the host's phone works out where each preview's snippets start, and tells the table
  const hooked = useRef(new Set<string>());
  useEffect(() => {
    if (!isHost || !song.songs || !v.snap) return;
    for (const url of [v.phase === "listen" ? v.audio : null, v.pre]) {
      if (!url || hooked.current.has(url)) continue;
      hooked.current.add(url);
      void loadPreview(url).then((buf) => {
        if (buf) g("hook", { p: url, at: hookOf(beatsFor(url, buf), buf.duration) });
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHost, song.songs, v.snap, v.audio, v.pre, v.phase]);
  useCue(v.phase === "answer", () => {
    // (each player's own buzzer sound, by their place among the players)
    sfx.buzz(Math.max(0, players.findIndex((s) => s.id === v.buzzer)));
    haptic(v.buzzer === me ? [30, 40, 30] : 15);
  });

  /* ---------- the last screen, and the poster ---------- */

  const result = useMemo<Result | null>(() => {
    if (!end) return null;
    const people = playing.map((s) => ({ id: s.id, name: s.name, look: looks.get(s.id)!, score: v.scores[s.id] ?? 0 })).sort((a, b) => b.score - a.score);
    const got = (pts: Record<string, number>) =>
      Object.entries(pts)
        .filter(([, n]) => n > 0)
        .sort((a, b) => b[1] - a[1])
        .map(([id, n]) => ({ id, pts: Math.min(3, n) }));
    const log = v.log ?? [];
    return {
      rec,
      title: special && rec.id === "singer" ? specialName(special, zh) : zh ? rec.zh : rec.en,
      people,
      solo: false,
      songs: log.flatMap((r, i) => {
        const c = v.cards?.[i];
        return c ? [{ key: `${r.id}-${i}`, t: c.t, by: zh ? c.a : c.ae, art: c.art, link: c.url, got: got(r.pts) }] : [];
      }),
      worth: log.map((r) => ({ got: got(r.pts) })),
      day: "",
      challenge: people.length && log.length ? challengeFrom({ pool: v.pool, hard: v.hard, snap: v.snap, seed: v.seed }, people[0], log) : null,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [end, v.log, v.cards, JSON.stringify(v.scores), zh, seatKey]);

  const center =
    ready || end ? undefined : (
      <span className="nt-bar">
        <strong>{zh ? GAME_BY_ID.tune.name.zh : GAME_BY_ID.tune.name.en}</strong>
        <small className="tabular">{dj ? (zh ? `第 ${v.round} 首` : `Song ${v.round}`) : zh ? `第 ${v.round} 首，共 ${v.total} 首` : `Song ${v.round} of ${v.total}`}</small>
      </span>
    );
  // the answer first (the title big, the right one lit); a moment later everyone comes forward with
  // what it brought them
  const reveal = v.phase === "reveal";
  const [told, setTold] = useState(false);
  useEffect(() => {
    if (!reveal) return setTold(false);
    const id = window.setTimeout(() => setTold(true), v.quiz && !dj ? 1500 : 700);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reveal, v.round]);
  // (the reactions wait while a song is on: four more buttons right under the four titles, and the
  // record player can have their room. Where they'd be, the host has the button that goes on)
  const dock = !isHost && (ready || (reveal && told));

  return (
    <ToastProvider>
      <NetFrame title={GAME_BY_ID.tune.name} center={center} rules={<Rules zh={zh} custom={custom} />} onLeave={onLeave} follow={ready} dock={dock}>
        {ready ? (
          <Choose v={v} looks={looks} people={players} onGone={(f) => (from.current = f)} />
        ) : end && result ? (
          <>
            <Finale r={result} />
            <div className="nt-acts is-end">
              {result.worth.length > 0 && <ShareButton r={result} />}
              {isHost ? (
                <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => g("again")}>
                  {zh ? "再来一张" : "Another record"}
                </button>
              ) : (
                <p className="nt-wait">{zh ? `等 ${nameOf(host)} 换唱片` : `${nameOf(host)} picks the next record`}</p>
              )}
            </div>
          </>
        ) : (
          <Play v={v} rec={rec} song={song} looks={looks} playing={playing} told={told} from={from} />
        )}
      </NetFrame>
    </ToastProvider>
  );
}

/* ------------------------------------------------------------------ the song is on */

function Play({ v, rec, song, looks, playing, told, from }: { v: TuneView; rec: Rec; song: ReturnType<typeof useNetSong>; looks: Map<string, Look>; playing: SeatView[]; /** the answer has had its moment */ told: boolean; from: { current: From | null } }) {
  const { room, me, isHost, g, nameOf, offset } = useRoom();
  const { lang, setSound } = useStore();
  const zh = lang === "zh";
  const penalty = usePenaltyText();
  const watching = useWatching();
  const dj = v.mode === "dj";
  const reveal = v.phase === "reveal";
  const answering = v.phase === "answer";

  const deck = useRef<HTMLDivElement>(null);
  const disc = useRef<HTMLDivElement>(null);
  useFlight(from.current, deck, disc);

  /* ---------- what this song brought each of them ---------- */

  const before = useRef<{ round: number; scores: Record<string, number> } | null>(null);
  if (v.phase === "listen" && before.current?.round !== v.round) before.current = { round: v.round, scores: { ...v.scores } };
  const won = (pid: string) => (reveal && before.current?.round === v.round ? (v.scores[pid] ?? 0) - (before.current.scores[pid] ?? 0) : 0);

  /* ---------- the cover's colours ---------- */

  const [tint, setTint] = useState<Tint | null>(null);
  useEffect(() => {
    if (!reveal || !v.song?.art) {
      setTint(null);
      setLight(rec.gel);
      return;
    }
    let on = true;
    void tintOf(v.song.art).then((t) => on && (setTint(t), t && setLight(t.main)));
    return () => {
      on = false;
    };
  }, [reveal, v.song?.art, rec.gel]);

  /* ---------- how long there is to answer; a wrong answer, said for a moment ---------- */

  const [left, setLeft] = useState(10);
  useEffect(() => {
    if (!answering) return;
    const look = () => setLeft(Math.max(0, Math.ceil((v.answerEndsAt - (Date.now() + offset)) / 1000)));
    look();
    const id = window.setInterval(look, 200);
    return () => window.clearInterval(id);
  }, [answering, v.answerEndsAt, offset]);
  const [missed, setMissed] = useState<string | null>(null);
  const misses = v.locked.length;
  const lastMisses = useRef(misses);
  useEffect(() => {
    const more = misses > lastMisses.current;
    lastMisses.current = misses;
    if (!more || !v.last || v.last.ok) return;
    setMissed(v.last.pid);
    if (v.last.pid === me) haptic([60, 50, 60]);
    const id = window.setTimeout(() => setMissed(null), 3200);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [misses]);

  /* ---------- who, and what they can press ---------- */

  const look = looks.get(me);
  const inGame = !watching && playing.some((s) => s.id === me);
  const judging = dj && isHost;
  const choices = song.melody ? (v.options ?? []).map((o) => tuneChoice(o, zh)) : (v.choices ?? []);
  const right = !reveal ? null : song.melody ? v.tune : (v.song?.id ?? null);
  const mine = v.quiz ? v.mine : null;
  const locked = v.locked.includes(me);
  const iBuzzed = v.buzzer === me;
  const winners = v.quiz ? v.right : v.correct ? [v.correct] : [];
  const iWon = winners.includes(me);
  const titles = !judging && !dj && (v.quiz || answering);
  const open = inGame && !reveal && (v.quiz ? song.started && mine === null : answering && iBuzzed);
  const pick = (id: number) => {
    if (!open) return;
    g("answer", { choice: id });
    haptic(20);
  };
  const canBuzz = inGame && !v.quiz && !judging && v.phase === "listen" && (dj || song.started) && !locked;
  const buzz = () => {
    if (!canBuzz) return;
    g("buzz");
    haptic(25);
  };
  // at a computer: 1 to 4 (or A to D) are the titles, space the buzzer
  const keys = useRef<(k: string) => boolean>(() => false);
  keys.current = (k) => {
    if (k === " ") return canBuzz && (buzz(), true);
    const n = /^[1-4]$/.test(k) ? Number(k) - 1 : /^[a-d]$/i.test(k) ? k.toLowerCase().charCodeAt(0) - 97 : -1;
    return n >= 0 && open && !!choices[n] && (pick(choices[n].id), true);
  };
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || document.querySelector("[role=dialog]") || (e.target as HTMLElement | null)?.closest?.("input, textarea, button")) return;
      if (keys.current(e.key)) e.preventDefault();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, []);

  const marks = v.quiz && !dj;
  useEffect(() => {
    if (reveal && inGame) haptic(iWon ? [18, 40, 18, 40, 50] : 24);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reveal, v.round]);

  /* ---------- in words ---------- */

  const price = 3 - song.stage;
  const hand = v.buzzer ? looks.get(v.buzzer)?.color : undefined;
  const mood: DeckMood = answering ? "held" : reveal ? (winners.length ? "right" : "over") : missed ? "wrong" : song.hearing ? "play" : "idle";
  const said = v.song ? { t: v.song.t, by: zh ? v.song.a : v.song.ae } : song.melody && v.tune >= 0 && TUNES[v.tune] ? { t: tuneChoice(v.tune, zh).t, by: tuneChoice(v.tune, zh).a } : null;
  const sip = penalty.isCustom ? penalty.text : penalty.sip;

  let line: ReactNode;
  if (song.audio.status === "muted" && !reveal)
    line = (
      <button type="button" className="tb-unmute" onClick={() => setSound(true)}>
        <Volume2 size={18} aria-hidden="true" />
        {zh ? "声音关着，点这里打开" : "Sound is off. Tap to turn it on"}
      </button>
    );
  else if (answering)
    line = (
      <>
        {v.buzzer && looks.get(v.buzzer) && <Buddy look={looks.get(v.buzzer)!} mood="up" className="tb-who" />}
        <span className="tb-say">
          <b style={{ color: hand }}>{iBuzzed ? (zh ? "你" : "You") : nameOf(v.buzzer)}</b>
          {dj ? (zh ? "，说出歌名！" : iBuzzed ? ", name it!" : ": name it!") : iBuzzed ? (zh ? "抢到了，是哪首？" : " got in. Which one?") : zh ? "，是哪首？" : ", which one?"}
        </span>
        {!dj && (
          <span className={`tb-left tabular ${left <= 3 ? "is-short" : ""}`} style={{ ["--tc" as string]: hand } as CSSProperties} aria-label={zh ? `还有 ${left} 秒` : `${left} seconds left`}>
            {left}
          </span>
        )}
      </>
    );
  else if (reveal)
    line = iWon ? (
      <>
        {zh ? "答对了" : "Right"} <b className="tabular">+{won(me) || 1}</b>
      </>
    ) : v.quiz && inGame ? (
      zh ? `没猜到，${sip}` : `Missed it. ${sip}`
    ) : winners.length > 1 ? (
      zh ? `${winners.length} 个人答对了` : `${winners.length} got it`
    ) : winners.length ? (
      <>
        <b style={{ color: looks.get(winners[0])?.color }}>{nameOf(winners[0])}</b> {zh ? "答对了" : "got it"} <b className="tabular">+{won(winners[0]) || 1}</b>
      </>
    ) : zh ? (
      "没人猜到"
    ) : (
      "Nobody got it"
    );
  else if (missed)
    line = (
      <span className="tb-say">
        <b style={{ color: looks.get(missed)?.color }}>{missed === me ? (zh ? "你" : "You") : nameOf(missed)}</b> {zh ? `答错了，${sip}` : `missed. ${sip}`}
      </span>
    );
  else if (dj) line = judging ? (zh ? "放你的歌，谁抢到会亮在这里" : "Play your song. Whoever buzzes shows here") : locked ? (zh ? "这首你错过了，等下一首" : "You missed this one") : zh ? "听出来就拍！" : "Know it? Slap!";
  else if (!song.started) line = song.audio.status === "loading" ? (zh ? "歌在路上，马上就响" : "The song is on its way") : zh ? "听好了" : "Listen";
  else if (mine !== null) line = <span className="tabular">{zh ? `选好了，等大家 ${v.answered.length}/${playing.length}` : `Picked. ${v.answered.length} of ${playing.length} in`}</span>;
  else if (locked) line = zh ? "这首你错过了，等下一首" : "You missed this one";
  else
    line = zh ? (
      <>
        {v.quiz ? "现在选对" : "现在抢"}，值 <b className="tabular">{price}</b> 分
      </>
    ) : (
      <>
        {v.quiz ? "Get it now for" : "Buzz now for"} <b className="tabular">{price}</b> {price === 1 ? "point" : "points"}
      </>
    );

  const moodOf = (pid: string): BuddyMood =>
    reveal ? (winners.includes(pid) ? "win" : v.quiz ? "lose" : v.locked.includes(pid) ? "lose" : "easy") : v.buzzer === pid ? "up" : v.locked.includes(pid) ? "out" : v.quiz && v.answered.includes(pid) ? "up" : song.hearing ? "bop" : "easy";
  /** what's over each one's head once the song is out: points, or a drink */
  const tagOf = (pid: string) => (!reveal ? null : won(pid) > 0 ? { t: `+${won(pid)}`, good: true } : v.quiz && !winners.includes(pid) ? { t: penalty.isCustom ? (zh ? "罚" : "!") : zh ? "喝" : "sip", good: false } : null);

  const padName = locked ? (zh ? "这首歇一下" : "Out this song") : !answering ? (zh ? "拍！" : "Slap!") : iBuzzed ? (zh ? "说出歌名！" : "Name it!") : zh ? `${nameOf(v.buzzer)} 抢到了` : `${nameOf(v.buzzer)} got in`;

  const last = v.round >= v.total;
  const n = playing.length;
  // past eight they stand in two rows; five to eight do when they come forward, where there's the height
  const two = n > 8;
  return (
    <div
      className={`tb is-net is-solo ${two ? "is-two" : n > 4 ? "is-mid" : ""}`}
      data-step={v.phase}
      data-told={told || undefined}
      data-host={isHost || undefined}
      style={{ ["--nt-all" as string]: Math.max(1, n), ["--nt-half" as string]: Math.ceil(n / 2), ["--nt-cols" as string]: two ? Math.ceil(n / 2) : Math.max(1, n), ["--next" as string]: `${song.melody ? NEXT.melody : NEXT.songs}ms`, ["--beat" as string]: `${song.beat?.len ?? 0.6}s`, ["--since" as string]: `${-(song.beat?.since ?? 0)}s` } as CSSProperties}
    >
      <div className="nt-line">
        <p className="tb-line" role="status" aria-live="polite">
          {line}
        </p>
        {isHost && !dj && v.phase === "listen" && song.started && (
          <button type="button" className="nt-skip" onClick={() => g("skip")}>
            {zh ? "看答案" : "Reveal"}
            <SkipForward size={14} aria-hidden="true" />
          </button>
        )}
      </div>
      <div className="tb-deck" ref={deck}>
        <Deck
          live={song.live}
          mood={mood}
          gel={rec.gel}
          deep={rec.deep}
          prices={dj ? undefined : song.bands}
          stage={!dj && !reveal && (song.started || answering) ? song.stage : null}
          hand={hand}
          label={<img className="is-toy" src={labelArt(rec)} alt="" draggable={false} />}
          discRef={disc}
          zh={zh}
        >
          {reveal && said && <Bloom song={{ t: said.t, by: said.by, y: v.song?.y, cover: v.song?.art || null, link: null, key: v.round }} tint={tint} got={iWon || (!v.quiz && winners.length > 0)} toy={sleeveArt(rec)} />}
        </Deck>
      </div>
      <div className="nt-crowd" role="list" aria-label={zh ? "大家的分数" : "Everyone's points"}>
        {playing.map((s, i) => {
          const tag = tagOf(s.id);
          const away = !(room?.seats.find((x) => x.id === s.id)?.on ?? s.on);
          return (
            <span key={s.id} role="listitem" className={`nt-one ${s.id === me ? "is-me" : ""} ${away ? "is-away" : ""}`} style={{ ["--tc" as string]: looks.get(s.id)?.color, ["--k" as string]: i } as CSSProperties}>
              {tag && <i className={`nt-tag tabular ${tag.good ? "is-good" : ""}`}>{tag.t}</i>}
              <Buddy look={looks.get(s.id)!} mood={moodOf(s.id)} i={i} />
              <b className="tabular">{v.scores[s.id] ?? 0}</b>
              <span className="nt-name">{s.id === me ? (zh ? "你" : "You") : s.name}</span>
            </span>
          );
        })}
      </div>
      <div className={`tb-below ${titles || (marks && reveal) ? "has-titles" : ""}`}>
        {judging ? (
          answering && <Judge zh={zh} g={g} />
        ) : titles || (marks && reveal) ? (
          <Four key={v.round} choices={choices} right={right} mine={mine} blank={!song.started && !reveal && !answering} disabled={!open} onPick={pick} />
        ) : inGame && look ? (
          <Buzzers
            pads={[{ id: me, name: padName, look, score: v.scores[me] ?? 0, mood: moodOf(me), plus: won(me) || undefined }]}
            live={canBuzz}
            onBuzz={buzz}
            beat={song.beat}
          />
        ) : (
          <p className="nt-wait">{zh ? "你在旁观" : "You're watching"}</p>
        )}
        {reveal && isHost && (
          // (the host's own songs wait for the host)
          <button type="button" className={`btn btn-primary btn-lg btn-block nt-next tb-next ${last || dj ? "" : "is-running"}`} onClick={() => g(last ? "end" : "go")}>
            {last ? (zh ? "看结果" : "See the scores") : zh ? (dj ? "放下一首" : "下一首") : "Next song"}
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        )}
        {judging && v.phase === "listen" && (
          <button type="button" className="btn btn-ghost btn-lg btn-block nt-next" onClick={() => g("skip")}>
            {zh ? "没人听出来，跳过" : "Nobody knows it. Skip"}
          </button>
        )}
      </div>
      {v.noSongs && <p className="nt-wait">{zh ? "这张唱片放完了，主人换一张" : "This record has run out of songs"}</p>}
    </div>
  );
}

/** The host plays DJ from their own app, and says whether it was right. */
function Judge({ zh, g }: { zh: boolean; g: (x: string, more?: Record<string, unknown>) => void }) {
  return (
    <div className="nt-judge">
      <button type="button" className="nt-verdict is-no" onClick={() => g("judge", { ok: false })}>
        <X size={44} strokeWidth={3} aria-hidden="true" />
        {zh ? "不对" : "Wrong"}
      </button>
      <button type="button" className="nt-verdict is-yes" onClick={() => g("judge", { ok: true })}>
        <Check size={44} strokeWidth={3} aria-hidden="true" />
        {zh ? "对了" : "Right"}
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ before the first song */

/** The host at the crate, everyone else watching it go by. */
function Choose({ v, looks, people, onGone }: { v: TuneView; looks: Map<string, Look>; people: { id: string; name: string }[]; onGone: (from: From) => void }) {
  const { isHost, g, nameOf, room } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const [today] = useState(() => new Date());
  // (today's record is for one, on a phone of their own)
  const recs = useMemo(() => shelf(zh, today).filter((r) => r.kind !== "daily"), [zh, today]);
  const on = recOf(v.mode, v.pool).id;
  const [at, setAt] = useState<RecordId>(on);
  const [singer, setSinger] = useState(v.pool.startsWith("@") ? v.pool.slice(1) : "");
  const [singing, setSinging] = useState(false);
  const [mix, setMix] = useState(on === "mix" ? v.pool : DEFAULT_POOL);
  const crate = useRef<HTMLDivElement>(null);
  const disc = useRef<HTMLSpanElement>(null);
  const deck = useRef<HTMLDivElement>(null);
  const refs = useRef({ crate, disc, deck }).current;

  // the record goes on: on every phone at once, out of its sleeve and over to the player
  const gone = useRef(onGone);
  gone.current = onGone;
  useLayoutEffect(() => {
    const came = performance.now();
    return () => {
      if (performance.now() - came < 250) return;
      gone.current(leaveShelf(refs));
      sleeveSlide();
    };
  }, [refs]);

  /** put this one up for the table to see (and for the server to deal from) */
  const show = (id: RecordId, who = singer, blend = mix) => {
    const r = REC[id];
    if (r.kind === "melody" || r.kind === "own") {
      const mode = r.kind === "melody" ? "melody" : "dj";
      if (v.mode !== mode) g("mode", { mode });
      return true;
    }
    const pool = r.kind === "singer" ? (who ? `@${who}` : "") : r.kind === "mix" ? blend : (r.pool ?? `#${r.id}`);
    if (!pool) return false;
    if (v.mode !== "songs") g("mode", { mode: "songs" });
    if (v.pool !== pool) g("pool", { pool });
    return true;
  };
  // the host's thumb goes past a dozen records in a second: the table sees where it stops
  const later = useRef(0);
  const flip = (id: RecordId) => {
    setAt(id);
    window.clearTimeout(later.current);
    later.current = window.setTimeout(() => show(id), 240);
  };
  useEffect(() => () => window.clearTimeout(later.current), []);

  // the host's phone fetches today's charts from Apple (Apple turns servers away) and hands them in with the first song
  const charts = useRef<SongRow[]>([]);
  const wantsCharts = REC[at].kind === "mix" || at === "world";
  useEffect(() => {
    if (isHost && wantsCharts) void loadCharts().then((rows) => (charts.current = rows));
  }, [isHost, wantsCharts]);
  const open = () => {
    if (REC[at].kind === "singer" && !singer) return setSinging(true);
    window.clearTimeout(later.current);
    if (!show(at)) return;
    g("go", wantsCharts && charts.current.length ? { charts: chartsForRoom(charts.current) } : undefined);
  };

  const how: How = { level: v.snap ? "snap" : v.hard ? "hard" : "easy", total: v.total };
  const setHow = (h: How) => {
    if ((h.level === "snap") !== v.snap) g("snap", { on: h.level === "snap" });
    if ((h.level === "hard") !== v.hard) g("hard", { on: h.level === "hard" });
    if (h.total !== v.total) g("total", { n: h.total });
  };
  const theirs = v.pool.startsWith("@") ? v.pool.slice(1) : "";
  const picking = REC[at].kind === "singer" && !singer;
  return (
    <Shelf
      recs={recs}
      at={isHost ? at : on}
      onAt={flip}
      onOpen={open}
      how={how}
      onHow={setHow}
      singer={isHost ? singer : theirs}
      onSinger={(who) => {
        setSinger(who);
        setAt("singer");
        show("singer", who);
      }}
      singerOpen={singing}
      onSingerOpen={setSinging}
      mix={isHost ? mix : on === "mix" ? v.pool : mix}
      onMix={(pool) => {
        setMix(pool);
        show("mix", singer, pool);
      }}
      race={!v.quiz}
      onRace={(race) => g("quiz", { on: !race })}
      looksBy={looks}
      refs={refs}
      people={people}
      disabled={!isHost}
    >
      <div className="nt-acts is-one">
        {v.noSongs && <p className="nt-wait">{zh ? "这样挑，一首歌都没有，换一张试试" : "No songs in that mix. Try another record"}</p>}
        {isHost ? (
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={open}>
            {picking ? <Mic size={19} aria-hidden="true" /> : <PlayIcon size={18} aria-hidden="true" />}
            {picking ? (zh ? "选歌手" : "Pick a singer") : zh ? "放这张" : "Put it on"}
          </button>
        ) : (
          <p className="nt-wait">{zh ? `${nameOf(room?.host)} 在挑唱片` : `${nameOf(room?.host)} is picking a record`}</p>
        )}
      </div>
    </Shelf>
  );
}

function Rules({ zh, custom }: { zh: boolean; custom: boolean }) {
  return (
    <div>
      <p>
        {zh
          ? `主人挑一张唱片，所有手机同一秒放同一首歌。一起选：四个歌名一直在手机上，各选各的，唱针越靠外越值钱（3、2、1 分），没选对的${custom ? "受罚" : "喝一口"}。抢答：听出来就拍自己的团子，唱片停下，10 秒内从四个歌名里点，答错${custom ? "受罚" : "喝一口"}，这首不能再抢。`
          : `The host puts a record on and every phone plays the same second of it. Everyone picks: the four titles stay on every phone, the further out the needle the more it's worth (3, 2, 1), and a miss ${custom ? "takes the penalty" : "is a sip"}. Buzz in: slap your own dumpling, the record stops, and you have 10 seconds to pick the title. Wrong ${custom ? "takes the penalty" : "is a sip"}, and you're out for that song.`}
      </p>
      <p>
        {zh
          ? `点唱片下面那行字可以改：难，只写歌名；一秒猜歌，先一起放一秒，6 秒后放三秒，13 秒后一直放。八音盒不用联网；放你自己的歌，由主人放、主人判。最后一名${custom ? "受罚" : "喝两口"}。`
          : `Change it from the line under the record: Hard shows titles only; One second plays one second, three at 6 s, the rest from 13 s. The Music Box needs no internet; with Your Own Music the host plays and judges. Last place ${custom ? "takes the penalty" : "drinks two"}.`}
      </p>
    </div>
  );
}
