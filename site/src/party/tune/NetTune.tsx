import { Check, ChevronRight, ListPlus, Mic, Play as PlayIcon, SkipForward, UserPlus, Volume2, X } from "lucide-react";
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { themeBy, themesFor } from "../../data/ourThemes";
import { labelArt, oneSided, REC, recOf, shelf, sleeveArt, type Rec, type RecordId } from "../../data/records";
import { TUNES } from "../../data/tunes";
import { GAME_BY_ID } from "../../games/registry";
import { soundAs } from "../../lib/audio/core";
import { beatsFor } from "../../lib/beats";
import { setLight } from "../../lib/motion";
import { holdBackground } from "../../lib/music";
import { heardSongs, loadPreview, rememberSong } from "../../lib/preview";
import { haptic, sfx } from "../../lib/sfx";
import { NetFrame, useFrame, Within } from "../../online/NetFrame";
import { usePlayers, useWatching } from "../../online/players";
import { useCue, useRoom } from "../../online/RoomContext";
import { NextDish } from "../../online/table/NextDish";
import { NEXT_MS } from "../../shared/kingPlay";
import { eachFor, OURS_LEAST } from "../../shared/ours";
import type { SeatView, TuneView } from "../../shared/protocol";
import { firstMix, type SongRow } from "../../shared/songs";
import { usePenaltyText, useStore } from "../../store";
import { ToastProvider } from "../../ui/Toast";
import { keepAsked, readAsked } from "./asked";
import { Bloom } from "./Bloom";
import { Buddy, Buzzers, type BuddyMood, type Pad } from "./Buzzers";
import { chartsForRoom, loadCharts } from "./charts";
import { Deck, type DeckMood } from "./Deck";
import { sleeveSlide } from "./deckSound";
import { Finale } from "./Finale";
import { leaveShelf, useFlight, type From } from "./flight";
import { Four } from "./Four";
import { HowLine, type How } from "./How";
import { HANDS_OFF, useLifting } from "./lifting";
import { under, useSaid } from "./letters";
import { looksOfSeats, type Look } from "./looks";
import { NetGather } from "./NetGather";
import { netResult } from "./netResult";
import { OurRules } from "./OurRules";
import { hookOf, tuneChoice } from "./parts";
import { Question } from "./Question";
import type { Result } from "./result";
import { ShareButton } from "./Share";
import { Shelf } from "./Shelf";
import { Names } from "./Table";
import { tintOf, type Tint } from "./tint";
import { useNetSong } from "./useNetSong";
import { drinksTo, gotIt } from "./whose";
import "../../styles/party.css";
import "./table.css";
import "./net-tune.css";

// (this file is fetched while the table looks at the game's dish: what its first screen stands on comes with it)
for (const part of ["base", "vinyl", "arm"]) new Image().src = `/art/v1/deck/${part}.webp`;

/** how long the reveal stays before the next song, as the server counts it (engine/games/tune.ts) */
const NEXT = { songs: 9500, melody: 7500, ours: 6500, once: NEXT_MS };

/**
 * 猜歌名 at a table of phones (made over Dec 21 2026): the same record on the same second everywhere.
 * The host flips through the crate and everyone watches it go by; then the four titles are on every
 * phone, or it's a race and your 团子 is your buzzer. Everyone dances in front of the record player,
 * and what a song brought each of them is said under it: points, or a sip.
 *
 * 一人一首 (`v.ours`): first everyone sneaks a song in (NetGather.tsx). On your own song you can't win: tap any
 * title, and don't give yourself away. When it's out, the titles make way for everyone else at the table: whose
 * was it?
 *
 * `v.once`: three songs in the middle of 国王游戏 (party/king/play/), and then back to the court. Whoever isn't in it listens.
 */
export function NetTune({ v, onLeave }: { v: TuneView; onLeave: () => void }) {
  const { room, me, isHost, g, nameOf } = useRoom();
  const { lang } = useStore();
  const custom = usePenaltyText().isCustom;
  const zh = lang === "zh";
  const say = useSaid();
  const players = usePlayers();
  const host = room?.host;
  const dj = v.mode === "dj";
  // (the DJ plays the songs, so the DJ isn't guessing)
  const playing = useMemo(() => players.filter((s) => !dj || s.id !== host), [players, dj, host]);
  const seatKey = `${host}|${(room?.seats ?? []).map((s) => `${s.id}:${s.c}:${s.h}:${s.feel?.until ?? ""}:${s.quiet ?? ""}`).join()}`;
  const looks = useMemo(() => looksOfSeats(room?.seats ?? [], host), [seatKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const song = useNetSong(v, true);
  const rec = v.ours ? REC.ours : recOf(v.mode, v.pool);
  const from = useRef<From | null>(null);
  const ready = v.phase === "ready";
  const gather = v.phase === "gather";
  const end = v.phase === "end";
  /** 一人一首: this phone is finding its song */
  const [picking, setPicking] = useState(false);

  // the game has its own soundtrack: the lounge music waits
  useEffect(() => holdBackground(), []);
  // every screen of it starts at its top
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [ready, gather, end]);

  /* ---------- what this phone tells the table ---------- */

  // whether it reads Chinese: what a table opens at is what everybody there knows (again, if the table has forgotten)
  const asks = v.reads === "";
  useEffect(() => g("reads", { zh }), [zh, asks]); // eslint-disable-line react-hooks/exhaustive-deps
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

  const result = useMemo<Result | null>(
    () => (end ? netResult(v, rec, playing, looks, zh, say) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [end, say, v.log, v.cards, JSON.stringify(v.scores), zh, seatKey],
  );

  const center =
    ready || end ? undefined : gather && v.ours ? (
      <span className="nt-bar">
        <strong>{zh ? REC.ours.zh : REC.ours.en}</strong>
        <small className="tabular">{zh ? `放了 ${sum(v.ours.count)} 首` : `${sum(v.ours.count)} in`}</small>
      </span>
    ) : (
      <span className="nt-bar">
        <strong className="tabular">{zh ? `第 ${v.round} 首` : `Song ${v.round}`}</strong>
        {!dj && <small className="tabular">{zh ? `共 ${v.total} 首` : `of ${v.total}`}</small>}
      </span>
    );
  // the answer first (the title big, the right one lit); a moment later everyone comes forward with
  // what it brought them
  // (一人一首: once it's told whose it was, and that has had its moment too)
  const reveal = v.phase === "reveal";
  const whose = reveal ? (v.ours?.whose ?? null) : null;
  const asking = !!whose?.open;
  const [told, setTold] = useState(false);
  useEffect(() => {
    if (!reveal || asking) return setTold(false);
    const id = window.setTimeout(() => setTold(true), whose ? 2100 : v.quiz && !dj ? 1500 : 700);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reveal, v.round, asking]);
  // (the reactions wait while a song is on: four more buttons right under the four titles, and the
  // record player can have their room. Where they'd be, the host has the button that goes on)
  const dock = !isHost && (ready || (gather && !picking) || (reveal && told));

  return (
    <ToastProvider>
      <NetFrame title={GAME_BY_ID.tune.name} center={center} rules={<Rules zh={zh} custom={custom} ours={!!v.ours} />} onLeave={onLeave} follow={ready} dock={dock}>
        {ready ? (
          <Choose v={v} looks={looks} people={players} onGone={(f) => (from.current = f)} />
        ) : gather && v.ours ? (
          <NetGather v={v} looks={looks} people={players} onGone={(f) => (from.current = f)} onPicking={setPicking} />
        ) : end && result ? (
          <>
            {/* (the site's row of reactions, which has the way on to another game in it, isn't on this screen) */}
            <Finale r={result} foot={isHost && <NextDish />} />
            <div className="nt-acts is-end" style={{ ["--gel" as string]: rec.gel } as CSSProperties}>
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
  const { lang, tvSound, setSound } = useStore();
  const within = useContext(Within);
  const zh = lang === "zh";
  const say = useSaid();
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
  const due = answering ? v.answerEndsAt : v.phase === "reveal" && v.ours?.whose?.open ? v.ours.whose.endsAt : 0;
  useEffect(() => {
    if (!due) return;
    const look = () => setLeft(Math.max(0, Math.ceil((due - (Date.now() + offset)) / 1000)));
    look();
    const id = window.setInterval(look, 200);
    return () => window.clearInterval(id);
  }, [due, offset]);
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

  /* ---------- 一人一首: whose was it? ---------- */

  const o = v.ours ?? null;
  const whose = reveal ? (o?.whose ?? null) : null;
  /** the song on now is this phone's own */
  const own = !!o?.isMine;
  const by = whose?.by ?? null;
  const [ask, setAsk] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  useEffect(() => {
    if (!reveal) return setAsk(false), setSent(null);
    if (!whose?.open) return;
    // (the title has its moment first)
    const id = window.setTimeout(() => setAsk(true), Math.max(0, whose.startsAt - (Date.now() + offset)));
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reveal, v.round, whose?.open]);
  const naming = !!whose && (ask || !whose.open);
  const guess = whose?.mine ?? sent;
  const canGuess = naming && !!whose?.open && inGame && !own && !guess;
  const sayWho = (pid: string) => {
    if (!canGuess) return;
    setSent(pid);
    g("guess", { pid });
    haptic(20);
  };
  const saw = !!whose && whose.right.includes(me);
  useEffect(() => {
    if (by && inGame) haptic(saw || (own && !whose?.right.length) ? [18, 40, 18, 40, 50] : 24);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!by]);
  const whoPads: Pad[] = playing
    .filter((s) => s.id !== me)
    .map((s) => ({
      id: s.id,
      name: s.name,
      look: looks.get(s.id)!,
      score: 0,
      mood: by ? (by.includes(s.id) ? "win" : guess === s.id ? "lose" : "easy") : guess === s.id ? "up" : "easy",
      lit: by ? by.includes(s.id) : guess === s.id,
      off: by ? !by.includes(s.id) : !!guess && guess !== s.id,
    }));
  // (the host's songs may come from this very phone: our sounds don't stop them)
  useEffect(() => {
    if (!judging) return;
    soundAs("ambient");
    return () => soundAs("playback");
  }, [judging]);
  const choices = song.melody ? (v.options ?? []).map((o) => tuneChoice(o, zh)) : (v.choices ?? []);
  const right = !reveal ? null : song.melody ? v.tune : (v.song?.id ?? null);
  const mine = v.quiz ? v.mine : null;
  const locked = v.locked.includes(me);
  const iBuzzed = v.buzzer === me;
  const winners = gotIt(v);
  const iWon = winners.includes(me);
  const titles = !judging && !dj && (v.quiz || answering);
  const open = inGame && !reveal && (v.quiz ? song.started && mine === null : answering && iBuzzed);
  const slapAt = useRef(-HANDS_OFF);
  const pick = (id: number) => {
    // (slapped twice, to be sure: the second one came down on whichever title was there by then)
    if (!open || performance.now() - slapAt.current < HANDS_OFF) return;
    g("answer", { choice: id });
    haptic(20);
  };
  const canBuzz = inGame && !v.quiz && !judging && v.phase === "listen" && (dj || song.started) && !locked && !own;
  // (an iPhone's pad stays under the finger till it lifts, unseen, however soon the titles are there)
  const [lifting, slapped] = useLifting();
  const buzz = () => {
    if (!canBuzz) return;
    slapAt.current = performance.now();
    g("buzz");
    haptic(25);
    slapped();
  };
  // at a computer: 1 to 4 (or A to D) are the titles, space the buzzer
  const keys = useRef<(k: string) => boolean>(() => false);
  keys.current = (k) => {
    if (k === " ") return canBuzz && (buzz(), true);
    if (naming) return /^[1-9]$/.test(k) && canGuess && !!whoPads[Number(k) - 1] && (sayWho(whoPads[Number(k) - 1].id), true);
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
  const fours = titles || (marks && reveal);
  useEffect(() => {
    if (reveal && inGame) haptic(iWon ? [18, 40, 18, 40, 50] : 24);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reveal, v.round]);

  /* ---------- in words ---------- */

  const price = 3 - song.stage;
  const hand = v.buzzer ? looks.get(v.buzzer)?.color : undefined;
  const mood: DeckMood = answering ? "held" : reveal ? (winners.length ? "right" : "over") : missed ? "wrong" : song.hearing ? "play" : "idle";
  const called = v.song ? say(v.song.id, v.song.t) : null;
  const said = v.song && called ? { t: called.t, by: under(called, zh ? v.song.a : v.song.ae) } : song.melody && v.tune >= 0 && TUNES[v.tune] ? { t: tuneChoice(v.tune, zh).t, by: tuneChoice(v.tune, zh).a } : null;
  const sip = penalty.isCustom ? penalty.text : penalty.sip;
  /** 一人一首: nobody knew it, so it's whoever brought it who drinks */
  const unknown = !!o && reveal && !winners.length;

  let line: ReactNode;
  if (song.audio.status === "muted" && !tvSound && !reveal)
    line = (
      <button type="button" className="tb-unmute" onClick={() => setSound(true)}>
        <Volume2 size={18} aria-hidden="true" />
        {/* (short on the host's phone: 看答案 is beside it) */}
        {isHost ? (zh ? "点这里开声音" : "Tap for sound") : zh ? "声音关着，点这里打开" : "Sound is off. Tap to turn it on"}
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
  else if (by && whose)
    line = (
      <span className="tb-say">
        {own ? (
          whose.right.length ? (zh ? `${whose.right.length} 个人看穿了你` : `${whose.right.length} saw through you`) : <>{zh ? "没人猜到是你" : "Nobody saw it was you"} {whose.in.length > 0 && <b className="tabular">+1</b>}</>
        ) : (
          <>
            <Names of={playing.filter((s) => by.includes(s.id))} looks={looks} zh={zh} />
            {zh ? " 放的" : " brought it"}
            {saw ? <>{zh ? "，你猜中了 " : ". You saw it "}<b className="tabular">+1</b></> : !whose.right.length && whose.in.length ? (zh ? "，藏住了" : ", and hid it well") : ""}
          </>
        )}
        {own && unknown ? (zh ? `${whose.right.length ? "，" : "，可"}也没人听过，${sip}` : `, but nobody knew it. ${sip}`) : ""}
      </span>
    );
  else if (naming && whose)
    line = (
      <>
        <span className="tb-say">{!inGame || own ? (zh ? "大家在猜是谁放的" : "They're guessing whose it is") : guess ? (zh ? "猜好了，等大家" : "Guessed. Waiting for the rest") : zh ? "这首是谁放的？" : "Whose song is it?"}</span>
        <span className={`tb-left tabular ${left <= 3 ? "is-short" : ""}`} style={{ ["--tc" as string]: rec.gel } as CSSProperties} aria-label={zh ? `还有 ${left} 秒` : `${left} seconds left`}>
          {left}
        </span>
      </>
    );
  else if (reveal && own) line = zh ? "你放的这首，稳住" : "That's yours. Poker face";
  else if (reveal)
    line = iWon ? (
      <>
        {zh ? "答对了" : "Right"} <b className="tabular">+{won(me) || 1}</b>
      </>
    ) : unknown ? (
      zh ? "没人听出来" : "Nobody knew it"
    ) : v.quiz && inGame ? (
      zh ? `没猜到${v.free ? "" : `，${sip}`}` : `Missed it.${v.free ? "" : ` ${sip}`}`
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
        <b style={{ color: looks.get(missed)?.color }}>{missed === me ? (zh ? "你" : "You") : nameOf(missed)}</b> {zh ? `答错了${v.free ? "" : `，${sip}`}` : `missed.${v.free ? "" : ` ${sip}`}`}
      </span>
    );
  else if (dj) line = judging ? (zh ? "放你的歌，谁抢到会亮在这里" : "Play your song. Whoever buzzes shows here") : locked ? (zh ? "这首你错过了，等下一首" : "You missed this one") : zh ? "听出来就拍！" : "Know it? Slap!";
  else if (!song.started) line = song.audio.status === "loading" ? (zh ? "歌在路上，马上就响" : "The song is on its way") : zh ? "听好了" : "Listen";
  else if (song.audio.dead || song.audio.lost) line = zh ? "这台手机没加载出来，听旁边的" : "It didn't load on this phone. Listen to theirs";
  // (borrowed for one alone: the others have the four titles as well, and nothing to tap)
  else if (v.once && v.quiz && !inGame && playing.length === 1) line = zh ? `${playing[0].name} 在猜，别说出来` : `${playing[0].name} is guessing. No hints!`;
  else if (own) line = v.quiz && mine === null ? (zh ? "这首是你放的，随便点一个" : "This one's yours. Tap any title") : zh ? "你放的这首，别露馅" : "It's yours. Don't let on";
  else if (mine !== null) line = <span className="tabular">{zh ? `选好了，等大家 ${v.answered.length}/${playing.length}` : `Picked. ${v.answered.length} of ${playing.length} in`}</span>;
  else if (locked) line = zh ? "这首你错过了，等下一首" : "You missed this one";
  else
    line = zh ? (
      <>
        {v.quiz ? "现在选对" : "现在抢"}，值 <b className="tabular">{price}</b> 分
      </>
    ) : (
      // (short: the host's button is beside it)
      <>
        <b className="tabular">{price}</b> {price === 1 ? "point" : "points"} now
      </>
    );

  /** 一人一首, while they guess whose it is: who got the title isn't shown (when all the others did, it's whoever didn't) */
  const hush = !!whose?.open;
  const pointsOf = (pid: string) => (hush && before.current?.round === v.round ? before.current.scores : v.scores)[pid] ?? 0;
  const moodOf = (pid: string): BuddyMood =>
    hush ? "easy" : reveal && by ? (won(pid) > 0 ? "win" : by.includes(pid) && !unknown ? "easy" : "lose") : reveal ? (winners.includes(pid) ? "win" : v.quiz ? "lose" : v.locked.includes(pid) ? "lose" : "easy") : v.buzzer === pid ? "up" : v.locked.includes(pid) ? "out" : v.quiz && v.answered.includes(pid) ? "up" : song.hearing ? "bop" : "easy";
  /** what's over each one's head once the song is out: points, or a drink */
  const drink = penalty.isCustom ? (zh ? "罚" : "!") : zh ? "喝" : "sip";
  const tagOf = (pid: string) => {
    if (!reveal || whose?.open) return null;
    const n = won(pid);
    if (drinksTo(v, pid)) return { t: n > 0 ? `+${n}·${drink}` : drink, good: false };
    return n > 0 ? { t: `+${n}`, good: true } : null;
  };

  const padName = own ? (zh ? "你放的，别出声" : "Yours. Say nothing") : locked ? (zh ? "这首歇一下" : "Out this song") : !answering ? (zh ? "拍！" : "Slap!") : iBuzzed ? (zh ? "说出歌名！" : "Name it!") : zh ? `${nameOf(v.buzzer)} 抢到了` : `${nameOf(v.buzzer)} got in`;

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
      style={{ ["--gel" as string]: rec.gel, ["--nt-all" as string]: Math.max(1, n), ["--nt-half" as string]: Math.ceil(n / 2), ["--nt-cols" as string]: two ? Math.ceil(n / 2) : Math.max(1, n), ["--next" as string]: `${v.once ? NEXT.once : whose ? NEXT.ours : song.melody ? NEXT.melody : NEXT.songs}ms`, ["--beat" as string]: `${song.beat?.len ?? 0.6}s`, ["--since" as string]: `${-(song.beat?.since ?? 0)}s` } as CSSProperties}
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
        {isHost && naming && whose?.open && (
          <button type="button" className="nt-skip" onClick={() => g("go")}>
            {zh ? "揭晓" : "Tell us"}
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
          {reveal && said && <Bloom song={{ t: said.t, by: said.by, y: v.song?.y, cover: v.song?.art || null, link: null, key: v.round }} tint={tint} got={iWon || (!v.quiz && winners.length > 0)} toy={sleeveArt(rec)} peek={whose && o ? { who: by ? playing.filter((s) => by.includes(s.id)).map((s) => ({ look: looks.get(s.id)!, name: s.name })) : null, says: by ? <Question theme={themeBy(o.theme)} of={by.includes(me) ? null : nameOf(by[0])} zh={zh} /> : undefined } : null} />}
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
              <b className="tabular">{pointsOf(s.id)}</b>
              <span className="nt-name">{s.id === me ? (zh ? "你" : "You") : s.name}</span>
            </span>
          );
        })}
      </div>
      <div className={`tb-below ${!naming && fours ? "has-titles" : ""}`}>
        {judging ? (
          answering && <Judge zh={zh} g={g} />
        ) : naming && whose ? (
          inGame && !own ? (
            <Buzzers key="who" plain pads={whoPads} live={canGuess} onBuzz={sayWho} label={zh ? "是谁放的：点一个人" : "Whose was it? Tap someone"} />
          ) : (
            <div className="nt-mum">
              {own && look && <Buddy look={look} mood={!by ? "easy" : whose.right.length ? "lose" : "win"} />}
              <strong>{!own ? (zh ? "大家在猜是谁放的" : "Whose is it?") : !by ? (zh ? "稳住，别笑" : "Keep a straight face") : whose.right.length ? (zh ? "露馅了" : "Busted") : zh ? "藏住了！" : "Got away with it!"}</strong>
              {!by && <small className="tabular">{zh ? `${whose.in.length} 个人猜好了` : `${whose.in.length} guessed`}</small>}
            </div>
          )
        ) : fours ? (
          <Four key={v.round} choices={choices} right={right} mine={mine} blank={!song.started && !reveal && !answering} disabled={!open || lifting} onPick={pick} />
        ) : (inGame && look) || (v.once && reveal) ? null : (
          <p className="nt-wait">{v.once ? (zh ? "听着就好，别说出来" : "Just listen. No hints!") : zh ? "你在旁观" : "You're watching"}</p>
        )}
        {!judging && !(naming && whose) && (!fours || lifting) && inGame && look && (
          <Buzzers
            key="pad"
            pads={[{ id: me, name: padName, look, score: v.scores[me] ?? 0, mood: moodOf(me), plus: won(me) || undefined }]}
            live={canBuzz}
            onBuzz={buzz}
            beat={song.beat}
          />
        )}
        {reveal && isHost && !whose?.open && (
          // (the host's own songs wait for the host)
          <button type="button" className={`btn btn-primary btn-lg btn-block nt-next tb-next ${(last && !v.once) || dj ? "" : "is-running"}`} onClick={() => g(last ? "end" : "go")}>
            {last && v.once ? (within?.back?.[lang] ?? (zh ? "回大殿" : "Back to court")) : last ? (zh ? "看结果" : "Scores") : zh ? (dj ? "放下一首" : "下一首") : "Next song"}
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
  const { lang, family } = useStore();
  const zh = lang === "zh";
  const [today] = useState(() => new Date());
  // (today's record is for one, on a phone of their own)
  const many = people.length >= OURS_LEAST;
  const on = v.ours ? "ours" : recOf(v.mode, v.pool).id;
  const recs = useMemo(() => shelf(zh, today, { daily: false, group: true, table: true, reads: navigator.languages, on }), [zh, today, on]);
  const frame = useFrame();
  // 一人一首: the questions as they come round on the host's phone
  const [asked, setAsked] = useState(readAsked);
  const themes = useMemo(() => themesFor(today, asked, family), [today, asked, family]);
  const theme = v.ours ? themeBy(v.ours.theme) : themes[0];
  // (again, with the same people: another question)
  useEffect(() => {
    if (isHost && v.ours && asked.includes(v.ours.theme)) g("theme", { id: themes[0].id });
    // once, as the crate comes back
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [at, setAt] = useState<RecordId>(on);
  // (until the host touches it, the shelf goes along with the table: somebody whose phone is in English sits down, and it opens at what both know)
  const touched = useRef(false);
  useEffect(() => {
    if (!touched.current) setAt(on);
  }, [on]);
  const [singer, setSinger] = useState(v.pool.startsWith("@") ? v.pool.slice(1) : "");
  const [singing, setSinging] = useState(false);
  const [mix, setMix] = useState(() => (on === "mix" ? v.pool : firstMix(zh)));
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
    if (r.kind === "ours") {
      if (!v.ours) g("mode", { mode: "ours", theme: themes[0].id });
      return true;
    }
    if (r.kind === "melody" || r.kind === "own") {
      const mode = r.kind === "melody" ? "melody" : "dj";
      if (v.mode !== mode || v.ours) g("mode", { mode });
      return true;
    }
    const pool = r.kind === "singer" ? (who ? `@${who}` : "") : r.kind === "mix" ? blend : (r.pool ?? `#${r.id}`);
    if (!pool) return false;
    if (v.mode !== "songs") g("mode", { mode: "songs" });
    if (v.pool !== pool || v.ours) g("pool", { pool });
    return true;
  };
  // the host's thumb goes past a dozen records in a second: the table sees where it stops
  const later = useRef(0);
  const flip = (id: RecordId) => {
    touched.current = true;
    setAt(id);
    window.clearTimeout(later.current);
    later.current = window.setTimeout(() => show(id), 240);
  };
  useEffect(() => () => window.clearTimeout(later.current), []);

  // the host's phone fetches today's charts from Apple (Apple turns servers away) and hands them in with the first song
  const charts = useRef<SongRow[]>([]);
  const wantsCharts = REC[at].kind === "mix" || at === "world" || at === "world-en";
  useEffect(() => {
    if (isHost && wantsCharts) void loadCharts().then((rows) => (charts.current = rows));
  }, [isHost, wantsCharts]);
  const open = () => {
    if (REC[at].kind === "singer" && !singer) return setSinging(true);
    const ours = REC[at].kind === "ours";
    if (ours && !many) return frame.openInvite();
    window.clearTimeout(later.current);
    if (!show(at)) return;
    if (ours) setAsked(keepAsked(theme.id));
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
  const collecting = REC[at].kind === "ours";
  const short = OURS_LEAST - people.length;
  return (
    <Shelf
      recs={recs}
      at={isHost ? at : on}
      onAt={flip}
      onOpen={open}
      singer={isHost ? singer : theirs}
      onSinger={(who) => {
        touched.current = true;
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
      looksBy={looks}
      refs={refs}
      people={people}
      theme={theme}
      onTheme={() => g("theme", { id: themes[(themes.indexOf(theme) + 1) % themes.length].id })}
      other={isHost && v.reads === "both" && oneSided(REC[at], zh) ? { say: zh ? "有人用英文：放《中外都会》" : "For everyone here", go: zh ? "换" : "Common Ground", onGo: () => flip("both") } : undefined}
      disabled={!isHost}
    >
      <div className="nt-acts is-one">
        {v.noSongs && <p className="nt-wait">{zh ? "这样挑，一首歌都没有，换一张试试" : "No songs in that mix. Try another record"}</p>}
        {REC[isHost ? at : on].kind !== "own" && (
          <HowLine how={how} onHow={setHow} level={REC[isHost ? at : on].kind !== "melody"} race={!v.quiz} onRace={(race) => g("quiz", { on: !race })} each={(isHost ? at : on) === "ours" ? (v.ours?.each ?? eachFor(people.length)) : undefined} onEach={(n) => g("each", { n })} gel={REC[isHost ? at : on].gel} disabled={!isHost} />
        )}
        {isHost ? (
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={open}>
            {picking ? <Mic size={19} aria-hidden="true" /> : collecting ? many ? <ListPlus size={20} aria-hidden="true" /> : <UserPlus size={19} aria-hidden="true" /> : <PlayIcon size={18} aria-hidden="true" />}
            {picking ? (zh ? "选歌手" : "Pick a singer") : collecting ? (many ? (zh ? "开始收歌" : "Collect the songs") : zh ? `再叫 ${short} 个人就能玩` : `Invite ${short} more to play`) : zh ? "放这张" : "Put it on"}
          </button>
        ) : (
          <p className="nt-wait">{zh ? `${nameOf(room?.host)} 在挑唱片` : `${nameOf(room?.host)} is picking a record`}</p>
        )}
      </div>
    </Shelf>
  );
}

const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);

function Rules({ zh, custom, ours }: { zh: boolean; custom: boolean; ours: boolean }) {
  if (ours) return <OurRules zh={zh} custom={custom} net />;
  return (
    <div className="hw-rules">
      <p>
        {zh
          ? `主人挑一张唱片，所有手机同一秒放同一首歌。一起选：四个歌名一直在手机上，各选各的，唱针越靠外越值钱（3、2、1 分），没选对的${custom ? "受罚" : "喝一口"}。抢答：听出来就拍自己的团子，唱片停下，10 秒内从四个歌名里点，答错${custom ? "受罚" : "喝一口"}，这首不能再抢。`
          : `The host puts a record on and every phone plays the same second of it. Everyone picks: the four titles stay on every phone, the further out the needle the more it's worth (3, 2, 1), and a miss ${custom ? "takes the penalty" : "is a sip"}. Buzz in: slap your own dumpling, the record stops, and you have 10 seconds to pick the title. Wrong ${custom ? "takes the penalty" : "is a sip"}, and you're out for that song.`}
      </p>
      <p>
        {zh
          ? `点按钮上面那行字可以改：难，只写歌名；一秒猜歌，先一起放一秒，6 秒后放三秒，13 秒后一直放。八音盒不用联网；放你自己的歌，由主人放、主人判。最后一名${custom ? "受罚" : "喝两口"}。`
          : `Change it from the line above the button: Hard shows titles only; One second plays one second, three at 6 s, the rest from 13 s. The Music Box needs no internet; with Your Own Music the host plays and judges. Last place ${custom ? "takes the penalty" : "drinks two"}.`}
      </p>
    </div>
  );
}
