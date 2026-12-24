import { ChevronRight, ExternalLink, FastForward, Play, RotateCcw, Volume2 } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { OurTheme } from "../../data/ourThemes";
import { labelArt, sleeveArt, type Rec } from "../../data/records";
import { TUNES } from "../../data/tunes";
import { beatIndexAt, beatsFor } from "../../lib/beats";
import { useKeepProgress } from "../../games/Resume";
import { setLight } from "../../lib/motion";
import type { TuneHandle } from "../../lib/music";
import { loadPreview, rememberSong } from "../../lib/preview";
import { haptic, sfx } from "../../lib/sfx";
import { canTick } from "../../lib/switch";
import { afterTap, Tick } from "../../lib/tick";
import { SNAP_SECONDS } from "../../shared/songs";
import { useStore } from "../../store";
import { Bloom } from "./Bloom";
import { Buddy, Buzzers, padCols, useLooks, type Pad } from "./Buzzers";
import { Deck, type DeckLive, type DeckMood } from "./Deck";
import { needleDrop, scratchVoice } from "./deckSound";
import { FLIGHT, useFlight, type From } from "./flight";
import { Four } from "./Four";
import type { Dressed } from "./looks";
import { clipSeconds, hookOf, playClip, tuneChoice, useSongAudio } from "./parts";
import { SongPlayer } from "./player";
import { Question } from "./Question";
import { TuneAction } from "./ShellActions";
import { tintOf, type Tint } from "./tint";
import type { Track } from "./tracks";
import "./table.css";

/** one song of a game on one phone: who got it and for how much */
export type RoundLog = { id: number; pid: string | null; pts: number; /** 一人一首: whose it was, and who saw it */ by?: string[]; saw?: string | null };
/** straight through; a second at a time (一秒猜歌); a built-in tune, a few notes at a time */
export type Way = "whole" | "snap" | "tune";
export type TableKept = { round: number; out: string[]; tried: number[]; misses: number; spent: number; stage: number; scored: boolean; log: RoundLog[] };
type Person = Dressed & { name: string };
type Step = "cue" | "play" | "answer" | "wrong" | "right" | "reveal" | "paused";

/** the seconds a price lasts to: 3 points, 2, 1 */
const PRICE_S = [8, 18, 30];
const WHOLE = PRICE_S.map((s) => s / 30);
const BITS = [1 / 3, 2 / 3, 1];
const ANSWER_MS = 10_000;
const NEXT_MS = 8000;
/** 一人一首: the title has its moment, then whose it was; that has one too before anybody drinks to it */
const WHOSE_MS = 1300;
const NOBODY_MS = 1700;
/** the arm on its way over */
const ARM_MS = 520;
/** hands still coming down on the pads as the titles come up don't pick one */
const HANDS_OFF = 450;

type Props = {
  rec: Rec;
  tracks: Track[];
  /** how many of them count (the rest are spares) */
  rounds: number;
  /** they're all here (the first comes a moment before the rest) */
  dealt: boolean;
  /** 一人一首: the question every song on it answers */
  theme?: OurTheme;
  way: Way;
  people: Person[];
  scores: Record<string, number>;
  setScores: (s: Record<string, number>) => void;
  saved: TableKept | null;
  /** straight on with it, if the round hadn't begun */
  eager?: boolean;
  /** the game as it is kept for later, round and all */
  keepWith: (k: TableKept) => unknown;
  /** where the player and the record come from */
  from: From | null;
  onRound: (round: number) => void;
  /** a wrong answer's penalty, then on with the song */
  onWrong: (name: string, then: () => void, why?: "slip" | "nobody") => void;
  /** this song won't play: another in its place */
  onDead: (round: number) => void;
  onEnd: (log: RoundLog[]) => void;
};

/**
 * A record on, one phone (Dec 21). The needle runs in: 3 points, 2, then 1. Whoever knows it slaps their
 * own 团子; the record stops under their hand; four titles, ten seconds. Right, and the cover comes up;
 * wrong, and they're out till the next song while the record picks up again. Alone, the four titles are
 * there from the first note and a wrong one costs a point.
 *
 * 一人一首 (a track with `from`): it can't be won by whoever brought it (slap on your own and you've given
 * yourself away, and drink). When the title is out, whoever got it guesses whose it was, on the same pads: a
 * point if they're right, one for its owner if they're not. Nobody knew it: that's on the owner, who drinks.
 */
export function Table({ rec, tracks, rounds, dealt, theme, way, people, scores, setScores, saved, eager = false, keepWith, from, onRound, onWrong, onDead, onEnd }: Props) {
  const { lang, setSound } = useStore();
  const zh = lang === "zh";
  const solo = people.length < 2;
  const looks = useLooks(people);

  const [round, setRound] = useState(saved ? saved.round + (saved.scored ? 1 : 0) : 0);
  const fresh = !saved || saved.scored;
  // (one from before waits for a tap; after 再试一次, that was the tap)
  const [step, setStep] = useState<Step>(saved && !(eager && saved.spent < 0.3 && (fresh || !saved.out.length)) ? "paused" : "cue");
  const [stage, setStage] = useState(fresh ? 0 : saved.stage);
  const [misses, setMisses] = useState(fresh ? 0 : saved.misses);
  const [out, setOut] = useState<string[]>(fresh ? [] : saved.out);
  const [tried, setTried] = useState<number[]>(fresh ? [] : saved.tried);
  const [who, setWho] = useState<string | null>(null);
  const [got, setGot] = useState<{ pid: string | null; pts: number } | null>(null);
  /** the record is making a sound now (between a second and the next, it isn't) */
  const [on, setOn] = useState(false);
  const [flash, setFlash] = useState(false);
  const [auto, setAuto] = useState(true);
  const [left, setLeft] = useState(ANSWER_MS / 1000);
  const [slow, setSlow] = useState(false);
  const [beat, setBeat] = useState<{ len: number; since: number } | null>(null);
  const log = useRef<RoundLog[]>(saved?.log ?? []);
  const track = tracks[round] as Track | undefined;
  const tune = way === "tune";
  /** 一人一首: who brought the one that's on; gave themselves away; whose it was, once that's told */
  const own = track?.from ?? NONE;
  const [slip, setSlip] = useState(false);
  const [told, setTold] = useState<{ guess: string | null; ok: boolean } | null>(null);
  const [asks, setAsks] = useState(false);
  useLayoutEffect(() => onRound(round + 1), [round, onRound]);

  /* ---------- sound ---------- */

  const audio = useSongAudio(track?.url ?? null);
  const ready = tune || (audio.url === track?.url && (audio.status === "ready" || (audio.status === "failed" && !audio.dead && !audio.lost)));
  const muted = !tune && audio.status === "muted";
  const player = useRef(new SongPlayer()).current;
  const melody = useRef<TuneHandle | null>(null);
  const beats = useMemo(() => (audio.url && audio.buf ? beatsFor(audio.url, audio.buf) : null), [audio.url, audio.buf]);
  const length = audio.buf?.duration ?? 30;
  const hook = useMemo(() => hookOf(beats, length) / 1000, [beats, length]);
  // the next song loads while this one plays
  const next = tracks[round + 1]?.url;
  useEffect(() => {
    if (ready && next) void loadPreview(next);
  }, [ready, next]);

  /** the price clock (whole songs): what has been heard so far, and since when it has been running */
  const clock = useRef({ spent: fresh ? 0 : Math.max(saved.spent, saved.stage ? PRICE_S[saved.stage - 1] : 0), since: 0 }).current;
  const spent = (now = performance.now()) => clock.spent + (clock.since ? (now - clock.since) / 1000 : 0);
  /** the bit playing now (a second at a time, a few notes at a time) */
  const bit = useRef({ from: 0, len: 0, far: 0 }).current;
  const bitFar = (now: number) => (bit.from ? Math.min(1, (now - bit.from) / 1000 / bit.len) : bit.far);

  /** when the arm may come over, and when the needle is down */
  const arm = useRef(performance.now() + (from ? FLIGHT : 60));

  const onBeat = useCallback(
    (at: number) => {
      if (tune) {
        const len = 60 / (TUNES[track?.id ?? 0]?.bpm ?? 110);
        return setBeat({ len: len < 0.42 ? len * 2 : len, since: 0 });
      }
      if (!beats?.beats.length) return setBeat(null);
      const i = Math.max(0, beatIndexAt(beats.beats, at));
      const len = 60 / beats.bpm;
      setBeat({ len, since: Math.max(0, at - beats.beats[i]) });
    },
    [beats, tune, track?.id],
  );

  const quiet = (fade = 0.12) => {
    player.stop(fade);
    melody.current?.stop();
    melody.current = null;
  };
  const playBit = (st: number) => {
    if (!track) return;
    quiet(0.05);
    const len = tune ? clipSeconds(track.id, st) : st < SNAP_SECONDS.length ? SNAP_SECONDS[st] : Math.max(1, length - hook);
    if (tune) melody.current = playClip(track.id, st);
    else player.play(audio, hook, { seconds: len, fadeIn: st < 2 ? 0.03 : 0.2, fadeOut: st < 2 ? 0.12 : 0.6 });
    bit.from = performance.now();
    bit.len = len;
    setStage(st);
    setOn(true);
    onBeat(tune ? 0 : hook);
  };
  /** the record goes on from where it is */
  const goOn = () => {
    if (way === "whole") {
      player.play(audio, player.pos(), { wind: true });
      clock.since = performance.now();
      setOn(true);
      onBeat(player.pos());
    } else playBit(stage);
  };
  /** a hand on it */
  const hold = () => {
    const now = performance.now();
    if (way === "whole") {
      clock.spent = spent(now);
      clock.since = 0;
    } else {
      bit.far = bitFar(now);
      bit.from = 0;
    }
    player.hold();
    melody.current?.stop();
    melody.current = null;
    setOn(false);
  };
  useEffect(
    () => () => {
      player.stop(0.12);
      melody.current?.stop();
    },
    [player],
  );

  /* ---------- the round ---------- */

  const dropped = useRef(-1);
  // the needle comes down: the first song once the record has landed, the others as the arm gets back
  useEffect(() => {
    if (step !== "cue" || !track || muted) return;
    const now = performance.now();
    const down = arm.current + ARM_MS;
    const drop = window.setTimeout(
      () => {
        if (dropped.current === round) return;
        dropped.current = round;
        needleDrop();
      },
      Math.max(0, down - 110 - now),
    );
    const late = window.setTimeout(() => setSlow(true), Math.max(0, down - now) + 1200);
    if (!ready) return () => (window.clearTimeout(drop), window.clearTimeout(late));
    const go = window.setTimeout(
      () => {
        if (way === "whole") {
          clock.spent = 0;
          clock.since = performance.now();
          player.play(audio, 0, { wind: true });
          setOn(true);
          onBeat(0);
        } else playBit(0);
        setStep("play");
        // the cover and its colours, before they're wanted
        if (track.art) void tintOf(track.art);
      },
      Math.max(0, down - now),
    );
    return () => (window.clearTimeout(drop), window.clearTimeout(late), window.clearTimeout(go));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, track?.id, ready, muted]);
  useEffect(() => {
    if (step !== "cue") setSlow(false);
  }, [step]);

  // the needle runs in
  useEffect(() => {
    if (step !== "play") return;
    const look = () => {
      const now = performance.now();
      // the rules, or ‹ and the tally, over the game: the needle waits
      if (covered()) {
        hold();
        return setStep("paused");
      }
      if (way === "whole") {
        const s = spent(now);
        setStage(s < PRICE_S[0] ? 0 : s < PRICE_S[1] ? 1 : 2);
        if (s >= Math.min(PRICE_S[2], length)) nobody();
      } else if (bit.from && now - bit.from > bit.len * 1000 + 60) {
        bit.far = 1;
        bit.from = 0;
        setOn(false);
      }
    };
    const id = window.setInterval(look, 100);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, way, length]);

  const price = Math.max(0, 3 - stage - (solo ? misses : 0));

  /** two hands down in the same instant: the first one has it */
  const taken = useRef(false);
  useEffect(() => {
    if (step === "play") taken.current = false;
  }, [step]);
  const buzz = (id: string, i: number) => {
    if (step !== "play" || taken.current || out.includes(id)) return;
    taken.current = true;
    hold();
    setWho(id);
    if (own.includes(id)) {
      setSlip(true);
      sfx.wrong();
      haptic([60, 40, 60]);
      return setStep("wrong");
    }
    setLeft(ANSWER_MS / 1000);
    due.current = performance.now() + ANSWER_MS;
    setStep("answer");
    sfx.buzz(i);
    haptic(30);
    if (canTick()) setLifting(true);
  };
  /**
   * An iPhone ticks in the hand as the finger lifts, if the pad is there still (lib/tick.tsx). So there the pads
   * stay a moment longer, unseen, over the titles coming in: nobody's hand counts that soon anyway (HANDS_OFF).
   * And nothing new may be pressed until then: when something to press turns up between a finger's coming down and its
   * lifting, Safari takes the tap for a look around (as a mouse passing over a menu), and sends no click: no tick.
   */
  const [lifting, setLifting] = useState(false);
  useEffect(() => {
    if (!lifting) return;
    const id = window.setTimeout(() => setLifting(false), HANDS_OFF);
    return () => window.clearTimeout(id);
  }, [lifting]);
  const due = useRef(0);
  useEffect(() => {
    if (step !== "answer") return;
    const id = window.setInterval(() => {
      const s = Math.max(0, Math.ceil((due.current - performance.now()) / 1000));
      setLeft((was) => {
        if (s < was && s > 0 && s <= 3) sfx.tick(0.9);
        return s;
      });
      if (s === 0) miss(null);
    }, 100);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const score = (pid: string | null, pts: number) => {
    if (!track) return;
    if (pid && pts) setScores({ ...scores, [pid]: (scores[pid] ?? 0) + pts });
    if (!tune) rememberSong(track.id);
    log.current = [...log.current, { id: track.id, pid, pts, ...(own.length ? { by: own } : {}) }];
    setGot({ pid, pts });
    setAuto(true);
  };
  const right = () => {
    const pid = solo ? people[0].id : who;
    score(pid, price);
    sfx.correct();
    haptic([12, 30, 12]);
    if (solo) return setStep("reveal");
    setStep("right");
  };
  const nobody = () => {
    score(null, 0);
    sfx.reveal();
    setWho(null);
    setStep("reveal");
  };
  const miss = (id: number | null) => {
    if (id !== null) setTried((t) => [...t, id]);
    sfx.wrong();
    haptic(40);
    if (solo) {
      setMisses((m) => m + 1);
      setFlash(true);
      return;
    }
    setStep("wrong");
  };
  const pick = (id: number) => {
    if (!track || !(solo ? step === "play" && price > 0 : step === "answer")) return;
    if (!solo && performance.now() - (due.current - ANSWER_MS) < HANDS_OFF) return;
    if (id === track.id) right();
    else miss(id);
  };
  useEffect(() => {
    if (!flash) return;
    const id = window.setTimeout(() => {
      setFlash(false);
      if (step === "play" && price <= 0) nobody();
    }, 620);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flash]);
  // a beat to see it was right, then the song comes back up and the cover with it
  useEffect(() => {
    if (step !== "right") return;
    const id = window.setTimeout(() => setStep("reveal"), 420);
    return () => window.clearTimeout(id);
  }, [step]);
  // a beat to see it was wrong, the penalty, and the record picks up again
  const wronged = useRef(onWrong);
  wronged.current = onWrong;
  useEffect(() => {
    if (step !== "wrong" || !who) return;
    const id = window.setTimeout(() => {
      const name = people.find((p) => p.id === who)?.name ?? "";
      wronged.current(name, () => {
        const gone = [...out, who];
        setOut(gone);
        setWho(null);
        if (people.every((p) => gone.includes(p.id) || own.includes(p.id))) nobody();
        else {
          goOn();
          setStep("play");
        }
      }, own.includes(who) ? "slip" : undefined);
    }, own.includes(who) ? 1300 : 850);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // out it comes: the song plays on, the room turns its colour
  const [tint, setTint] = useState<Tint | null>(null);
  const shownAt = useRef(0);
  useEffect(() => {
    if (step !== "reveal" || !track) return;
    shownAt.current = performance.now();
    clock.spent = spent();
    clock.since = 0;
    if (tune) playBit(2);
    else if (way === "snap") {
      player.play(audio, hook, { seconds: 16, fadeIn: 0.2 });
      setOn(true);
      onBeat(hook);
    } else {
      const at = player.pos();
      // (hardly any of it left: from the bit everyone knows)
      if (!player.on || length - at < 9) {
        const to = length - at < 9 ? hook : at;
        player.play(audio, to, { wind: !solo });
        onBeat(to);
      }
      setOn(true);
    }
    let live = true;
    if (track.art) void tintOf(track.art).then((t) => live && (setTint(t), t && setLight(t.main)));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  /* ---------- 一人一首: whose was it? ---------- */

  const mystery = step === "reveal" && own.length > 0;
  const tell = (guess: string | null) => {
    if (told || !own.length) return;
    const ok = !!guess && own.includes(guess);
    setTold({ guess, ok });
    setAsks(false);
    const by = got?.pid;
    if (guess && by) {
      const next = { ...scores };
      for (const pid of ok ? [by] : own) next[pid] = (next[pid] ?? 0) + 1;
      setScores(next);
    }
    log.current = log.current.map((r, i) => (i === log.current.length - 1 ? { ...r, saw: ok ? by : null } : r));
    if (ok) sfx.correct();
    else sfx.reveal();
    haptic(ok ? [12, 30, 12] : 30);
  };
  const telling = useRef(tell);
  telling.current = tell;
  useEffect(() => {
    if (!mystery) return;
    // (nobody knew it, or it was given away already: there's nobody to guess, or nothing to)
    const id = window.setTimeout(() => (got?.pid && !slip ? setAsks(true) : telling.current(null)), WHOSE_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mystery, round]);
  // nobody knew it: whoever brought it drinks, once they've been seen
  const drinks = !!told && !got?.pts && !slip;
  const [drank, setDrank] = useState(false);
  useEffect(() => {
    if (!drinks || drank) return;
    const id = window.setTimeout(() => {
      setAuto(false);
      wronged.current(people.filter((p) => own.includes(p.id)).map((p) => p.name).join(zh ? "、" : ", "), () => (setDrank(true), setAuto(true)), "nobody");
    }, NOBODY_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drinks, drank]);
  /** the song has nothing left to say */
  const over = !own.length || (!!told && (!drinks || drank));

  const last = dealt && round + 1 >= rounds;
  const onward = () => {
    if (last) {
      quiet(0.5);
      return onEnd(log.current);
    }
    quiet(0.2);
    setLight(rec.gel);
    setTint(null);
    setGot(null);
    setWho(null);
    setOut([]);
    setTried([]);
    setMisses(0);
    setSlip(false);
    setTold(null);
    setAsks(false);
    setDrank(false);
    setStage(0);
    setOn(false);
    clock.spent = 0;
    clock.since = 0;
    bit.from = 0;
    bit.far = 0;
    arm.current = performance.now() + 80;
    setRound((r) => r + 1);
    setStep("cue");
  };
  // on to the next by itself, unless they'd rather stay with this one
  const go = useRef(onward);
  go.current = onward;
  useEffect(() => {
    if (step !== "reveal" || !auto || last || !over) return;
    const id = window.setTimeout(() => (covered() ? setAuto(false) : go.current()), own.length ? NEXT_MS - 1500 : NEXT_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, auto, last, over]);

  // the phone locked, or another app in front: the needle waits
  useEffect(() => {
    const seen = () => {
      if (!document.hidden) return;
      setAuto(false);
      if (step !== "play" && step !== "cue") return;
      hold();
      setStep("paused");
    };
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);
  // (back from a reload: the song from where the needle was)
  useState(() => player.seek(clock.spent));

  // a preview gone from Apple's shelves, or one that never came: another song in its place
  useEffect(() => {
    if ((step === "cue" || step === "paused") && audio.url === track?.url && audio.status === "failed" && (audio.dead || audio.lost)) onDead(round);
  }, [step, audio, track?.url, round, onDead]);

  const keep: TableKept = { round, out, tried, misses, stage, spent: step === "play" ? 0 : Math.round(clock.spent * 10) / 10, scored: step === "right" || step === "reveal", log: log.current };
  useKeepProgress(keepWith(keep), true);

  const choices = useMemo(() => (track ? (tune ? track.four.map((c) => tuneChoice(c.id, zh)) : track.four) : []), [track, tune, zh]);
  /** slapped on their own song: no titles for anybody to read meanwhile */
  const caught = step === "wrong" && !!who && own.includes(who);
  const titles = solo || step === "answer" || (step === "wrong" && !caught) || step === "right";
  const guess = (id: string) => id !== got?.pid && tell(id);
  // at a computer: 1 to 4 (or A to D) are the titles, and the players' numbers their pads
  const keys = useRef((_: number) => {});
  keys.current = (n) => {
    if (titles) {
      if (choices[n]) pick(choices[n].id);
    } else if (people[n]) (asks ? guess : buzz)(people[n].id, n);
  };
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || covered() || (e.target as HTMLElement | null)?.closest?.("input, textarea")) return;
      const n = /^[1-9]$/.test(e.key) ? Number(e.key) - 1 : /^[a-d]$/i.test(e.key) ? e.key.toLowerCase().charCodeAt(0) - 97 : -1;
      if (n >= 0) keys.current(n);
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, []);

  /* ---------- a hand on the record ---------- */

  const scratch = useRef<{ from: number; voice: ReturnType<typeof scratchVoice> } | null>(null);
  const loose = way === "whole" && (step === "play" || step === "reveal");
  const grab = () => {
    if (step === "reveal") setAuto(false);
    scratch.current = { from: player.pos(), voice: scratchVoice() };
    player.hold();
    haptic(8);
  };
  const turn = (deg: number, speed: number) => {
    const s = scratch.current;
    if (!s) return;
    s.voice.turn(speed);
    player.seek(s.from + deg / 200);
  };
  const letGo = () => {
    scratch.current?.voice.stop();
    scratch.current = null;
    if (step === "play" || step === "reveal") {
      player.play(audio, player.pos(), { wind: true });
      onBeat(player.pos());
    }
  };

  /* ---------- what it looks like ---------- */

  const deck = useRef<HTMLDivElement>(null);
  const disc = useRef<HTMLDivElement>(null);
  useFlight(from, deck, disc);

  const live = (): DeckLive => {
    const now = performance.now();
    if (step === "cue") return { turning: now >= arm.current - 160, at: now >= arm.current ? 0 : null };
    if (way === "whole") {
      const s = step === "reveal" ? clock.spent + (now - shownAt.current) / 1000 : spent(now);
      return { turning: step === "play" || step === "reveal", at: Math.min(1, s / PRICE_S[2]) };
    }
    const lo = stage ? BITS[stage - 1] : 0;
    return { turning: on, at: lo + (BITS[stage] - lo) * bitFar(now) };
  };

  const mood: DeckMood =
    step === "answer" ? "held" : step === "wrong" || flash ? "wrong" : step === "right" || step === "reveal" ? (got?.pts ? "right" : "over") : step === "paused" || (step === "play" && !on) ? "idle" : "play";
  const hand = who ? looks.get(who)?.color : undefined;
  const shown = step === "reveal" && track;
  const title = track ? (tune ? tuneChoice(track.id, zh) : { t: track.t, a: track.by, ae: track.byEn }) : null;
  const by = title ? (zh ? title.a : title.ae) : "";
  const inside = step === "play" || step === "answer" || step === "wrong" || step === "paused";
  const nameOf = (id: string | null) => people.find((p) => p.id === id)?.name ?? "";
  const streak = solo ? streakOf(log.current) : 0;

  const pads: Pad[] = people.map((p) => ({
    id: p.id,
    name: p.name,
    look: looks.get(p.id)!,
    score: scores[p.id] ?? 0,
    mood: step === "reveal" ? (told && own.includes(p.id) ? "up" : got?.pid === p.id ? "win" : "easy") : caught && who === p.id ? "lose" : out.includes(p.id) ? "out" : step === "play" && on ? "bop" : "easy",
    plus: step !== "reveal" ? undefined : (got?.pid === p.id ? got.pts + (told?.ok ? 1 : 0) : 0) + (told?.guess && !told.ok && own.includes(p.id) ? 1 : 0) || undefined,
    off: asks && got?.pid === p.id,
    lit: !!told && own.includes(p.id),
  }));

  let line: ReactNode;
  if (muted)
    line = (
      <button type="button" className="tb-unmute" onClick={() => setSound(true)}>
        <Volume2 size={18} aria-hidden="true" />
        {zh ? "声音关着，点这里打开" : "Sound is off. Tap to turn it on"}
      </button>
    );
  else if (step === "cue") line = slow ? (zh ? "歌在路上，马上就响" : "The song is on its way") : zh ? (solo ? "听好了，四个里选一个" : "听出来了，就拍自己的团子") : solo ? "Listen, then pick one of four" : "Know it? Slap your own dumpling";
  else if (step === "paused") line = zh ? "停在这里了" : "Paused here";
  else if (step === "play")
    line = zh ? (
      <>
        {solo ? "现在选对" : "现在抢"}，值 <b className="tabular">{price}</b> 分
      </>
    ) : (
      <>
        {solo ? "Get it now for" : "Buzz now for"} <b className="tabular">{price}</b> {price === 1 ? "point" : "points"}
      </>
    );
  else if (told)
    line = (
      <span className="tb-say">
        <Names of={people.filter((p) => own.includes(p.id))} looks={looks} zh={zh} />
        {zh ? " 放的" : " brought it"}
        {told.guess ? (told.ok ? (zh ? `，${nameOf(got?.pid ?? null)} 猜中 +1` : `. ${nameOf(got?.pid ?? null)} saw it: +1`) : zh ? "，藏住了 +1" : ", and kept it quiet: +1") : slip ? (zh ? "，早就露馅了" : ", as we heard") : !got?.pts ? (zh ? "，没人听过" : ". Nobody knew it") : ""}
      </span>
    );
  else if (asks)
    line = (
      <>
        {got?.pid && <Buddy look={looks.get(got.pid)!} mood="up" className="tb-who" />}
        <span className="tb-say">
          <b style={{ color: looks.get(got?.pid ?? "")?.color }}>{nameOf(got?.pid ?? null)}</b>
          {zh ? "，猜猜是谁放的？" : ", whose is it?"}
        </span>
      </>
    );
  else if (step === "reveal")
    line = got?.pts ? (
      <>
        <b style={{ color: solo ? undefined : looks.get(got.pid ?? "")?.color }}>{solo ? "" : nameOf(got.pid)}</b> {zh ? (solo ? "答对了" : "答对了") : solo ? "Right" : "got it"} <b className="tabular">+{got.pts}</b>
        {solo && streak >= 3 ? (zh ? `，连对 ${streak} 首` : `, ${streak} in a row`) : ""}
      </>
    ) : solo ? (
      zh ? "这首没猜到" : "Missed that one"
    ) : zh ? (
      "没人猜到"
    ) : (
      "Nobody got it"
    );
  else
    line = (
      <>
        {who && <Buddy look={looks.get(who)!} mood={step === "wrong" ? "lose" : step === "right" ? "win" : "up"} className="tb-who" />}
        <span className="tb-say">
          <b style={{ color: hand }}>{nameOf(who)}</b>
          {step === "wrong" ? caught ? (zh ? "，这首就是你放的！" : ": that's your own!") : (zh ? "，不是这首" : ": not that one") : step === "right" ? (zh ? "，对了！" : ": that's it!") : zh ? "，是哪首？" : ", which one?"}
        </span>
        {step === "answer" && (
          <span className={`tb-left tabular ${left <= 3 ? "is-short" : ""}`} style={{ ["--tc" as string]: hand } as CSSProperties} aria-label={zh ? `还有 ${left} 秒` : `${left} seconds left`}>
            {left}
          </span>
        )}
      </>
    );

  return (
    <div className={`tb ${solo ? "is-solo" : ""} n${people.length}`} style={{ ["--rows" as string]: solo ? 3 : Math.ceil(people.length / padCols(people.length)) } as CSSProperties} data-step={step}>
      <p className="tb-line" role="status" aria-live="polite">
        {line}
      </p>
      <div className="tb-deck" ref={deck}>
        <Deck
          live={live}
          mood={mood}
          gel={rec.gel}
          deep={rec.deep}
          prices={way === "whole" ? WHOLE : BITS}
          stage={inside ? Math.min(2, stage + (solo ? misses : 0)) : null}
          hand={hand}
          label={<img className="is-toy" src={labelArt(rec)} alt="" draggable={false} />}
          onGrab={grab}
          onTurn={loose ? turn : undefined}
          onLetGo={letGo}
          discRef={disc}
          zh={zh}
        >
          {shown && title && <Bloom song={{ t: title.t, by, y: track.y || undefined, cover: track.art || null, link: track.link || null, key: track.id }} tint={tint} got={!!got?.pts} toy={sleeveArt(rec)} peek={own.length ? { who: told ? people.filter((p) => own.includes(p.id)).map((p) => ({ look: looks.get(p.id)!, name: p.name })) : null, says: told && theme ? <Question theme={theme} of={nameOf(own[0])} zh={zh} /> : undefined } : null} />}
        </Deck>
      </div>
      <div className={`tb-below ${titles ? "has-titles" : ""}`}>
        {titles && (
          <Four key={`${round}`} choices={choices} tried={tried} right={step === "right" || step === "reveal" ? (track?.id ?? null) : null} disabled={!(solo ? step === "play" : step === "answer") || lifting} blank={solo && step === "cue"} onPick={pick} />
        )}
        {(!titles || lifting) && <Buzzers key="pads" pads={pads} live={step === "play" || asks} onBuzz={asks ? guess : buzz} beat={beat} label={asks ? (zh ? "是谁放的：点一个人" : "Whose was it? Tap one") : undefined} />}
      </div>

      {step === "reveal" ? (
        <>
          {/* (staying with this one: then the whole of it is a tap away) */}
          {over && ((!last && auto) || track?.link) ? (
            <TuneAction>
              {!last && auto ? (
                <button type="button" className="btn btn-ghost btn-lg btn-block" onClick={() => setAuto(false)}>
                  {zh ? "多听一会儿" : "Keep it playing"}
                </button>
              ) : (
                <a className="btn btn-ghost btn-lg btn-block" href={track!.link} target="_blank" rel="noopener noreferrer">
                  {zh ? "听整首" : "Hear it all"}
                  <ExternalLink size={16} aria-hidden="true" />
                </a>
              )}
            </TuneAction>
          ) : null}
          <TuneAction>
            {own.length > 0 && !told ? (
              <button type="button" className="btn btn-ghost btn-lg btn-block" disabled={!asks} onClick={() => tell(null)}>
                {zh ? "猜不出，直接看" : "No idea, show us"}
              </button>
            ) : (
              <button type="button" className={`btn btn-primary btn-lg btn-block tb-next ${auto && !last && over ? "is-running" : ""}`} style={{ ["--next" as string]: `${own.length ? NEXT_MS - 1500 : NEXT_MS}ms` } as CSSProperties} disabled={!over} onClick={() => afterTap(onward)}>
                {last ? (zh ? "看结果" : "Scores") : zh ? "下一首" : "Next song"}
                <ChevronRight size={20} aria-hidden="true" />
                <Tick />
              </button>
            )}
          </TuneAction>
        </>
      ) : step === "paused" ? (
        <TuneAction>
          <button
            type="button"
            className="btn btn-primary btn-lg btn-block"
            disabled={!ready}
            onClick={() => {
              if (clock.spent < 0.3 && way === "whole" && !out.length) {
                arm.current = performance.now();
                return setStep("cue");
              }
              goOn();
              setStep("play");
            }}
          >
            <Play size={18} />
            {zh ? "继续放" : "Play on"}
          </button>
        </TuneAction>
      ) : step === "answer" || step === "wrong" || step === "right" ? (
        <TuneAction>
          <button type="button" className="btn btn-ghost btn-lg btn-block" disabled={step !== "answer" || lifting} onClick={() => miss(null)}>
            {zh ? "想不起来" : "It's gone"}
          </button>
        </TuneAction>
      ) : way === "whole" ? (
        <TuneAction>
          {solo ? (
            <button type="button" className="btn btn-ghost btn-lg btn-block" disabled={step !== "play"} onClick={nobody}>
              {zh ? "想不起来，看答案" : "No idea, show me"}
            </button>
          ) : (
            <HoldButton disabled={step !== "play"} onHeld={nobody}>
              {zh ? "都想不起来？按住看答案" : "Nobody knows? Hold to see"}
            </HoldButton>
          )}
        </TuneAction>
      ) : (
        <>
          <TuneAction>
            <button type="button" className="btn btn-ghost btn-lg btn-block" disabled={step !== "play"} onClick={() => playBit(stage)}>
              <RotateCcw size={18} aria-hidden="true" />
              {zh ? "再放一遍" : "Again"}
            </button>
          </TuneAction>
          <TuneAction>
            {stage < 2 ? (
              <button type="button" className="btn btn-primary btn-lg btn-block" disabled={step !== "play"} onClick={() => playBit(stage + 1)}>
                <FastForward size={18} aria-hidden="true" />
                {tune ? (zh ? "多放几个音" : "More notes") : stage === 0 ? (zh ? "放 3 秒" : "Play 3 s") : zh ? "一直放" : "Play on"}
              </button>
            ) : (
              <button type="button" className="btn btn-ghost btn-lg btn-block" disabled={step !== "play"} onClick={nobody}>
                {zh ? "看答案" : "Show me"}
              </button>
            )}
          </TuneAction>
        </>
      )}
    </div>
  );
}

const NONE: string[] = [];
/** Some names, each in its own colour. */
export function Names({ of, looks, zh }: { of: { id: string; name: string }[]; looks: ReturnType<typeof useLooks>; zh: boolean }) {
  return of.map((p, i) => (
    <b key={p.id} style={{ color: looks.get(p.id)?.color }}>
      {i ? (zh ? "和" : " and ") : ""}
      {p.name}
    </b>
  ));
}

/** a sheet over the game (the rules, ‹'s tally): both kinds the site has */
const covered = () => !!document.querySelector("dialog[open], .sheet-backdrop, .sheet");

/**
 * Hands are coming down all round the pads, so the button beside them needs meaning it: hold it, and it
 * fills. A stray slap does nothing.
 */
function HoldButton({ onHeld, disabled, children }: { onHeld: () => void; disabled: boolean; children: ReactNode }) {
  const [held, setHeld] = useState(false);
  const timer = useRef(0);
  const act = useRef(onHeld);
  act.current = onHeld;
  const stop = () => {
    window.clearTimeout(timer.current);
    setHeld(false);
  };
  const start = () => {
    if (disabled) return;
    setHeld(true);
    haptic(8);
    timer.current = window.setTimeout(() => {
      setHeld(false);
      act.current();
    }, HOLD_MS);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (disabled) stop();
  }, [disabled]);
  return (
    <button
      type="button"
      className={`btn btn-ghost btn-lg btn-block tb-hold ${held ? "is-held" : ""}`}
      style={{ ["--hold" as string]: `${HOLD_MS}ms` } as CSSProperties}
      disabled={disabled}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onClick={(e) => {
        // from the keyboard, or a screen reader's double tap: there is nothing to brush against
        if (e.detail === 0 && !disabled) act.current();
      }}
    >
      {children}
    </button>
  );
}
const HOLD_MS = 650;

/** how many in a row, up to the last song */
export const streakOf = (log: RoundLog[]) => {
  let n = 0;
  for (let i = log.length - 1; i >= 0 && log[i].pts > 0; i--) n++;
  return n;
};
