import { AnimatePresence, motion } from "motion/react";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { usePenaltyText, useStore, type Player } from "../store";
import { pick, shuffle } from "../lib/random";
import { BANKS, isWords, type Bank, type WordPair, type Words } from "../data/undercover";
import { tipsFor } from "../data/ucTips";
import { isPair, maxSide, maxUc, mostUc, paceOf, toCatch, usualUc, type Pace } from "../shared/engine/games/undercover";
import { haptic, sfx } from "../lib/sfx";
import { confetti } from "../lib/confetti";
import { reduced } from "../lib/motion";
import { AnotherGame } from "../party/undercover/AnotherGame";
import { castOf, type Member } from "../party/undercover/cast";
import { Choices, saysOf, wordsFor, WordsRow } from "../party/undercover/Choices";
import type { StageEngine, Shot } from "../party/undercover/engine";
import type { FaceName } from "../party/undercover/Face";
import { HoldButton } from "../party/undercover/HoldButton";
import type { Look } from "../party/undercover/Puppet";
import { SecretCard } from "../party/undercover/SecretCard";
import { tellQuick } from "../party/undercover/quick";
import { ShareCase } from "../party/undercover/ShareCase";
import { ucSfx } from "../party/undercover/sounds";
import { Stage, type Light } from "../party/undercover/Stage";
import { Stamp } from "../party/undercover/Stamp";
import { useTruth } from "../party/undercover/useTruth";
import { brief, CountIn, Hints, Name, Say, useFree, WordPairCards } from "../party/undercover/Words";
import { NO_PAIR, WriteWords, type OwnPair } from "../party/undercover/WriteWords";
import { GameShell, usePenalty } from "./GameShell";
import { GameToy } from "./GameToy";
import { Resume, useKeepProgress } from "./Resume";
import { PlayerPicker } from "../components/PlayerPicker";
import { Sheet } from "../ui/Sheet";
import { UI } from "../i18n";

type Role = "civilian" | "undercover" | "blank";
type Seat = { player: Player; role: Role; alive: boolean };
/** 自己出题: whoever wrote the words judges: not in the game, and not at the table while it's on. `at`: their place there, for everyone's colours */
type Judge = { player: Player; at: number };
/** write: the judge is putting two words down; talk: one after another, then all together; guess: the blank was voted out and has one try at the civilians' word */
type Phase = "setup" | "write" | "deal" | "talk" | "vote" | "reveal" | "guess" | "end";
type Winner = "civilians" | "undercovers" | "blank";
/** 换一组词 at most this many times a game, as online */
const MAX_REDEALS = 3;
/** the bulbs round the table: how long one speaker has, and the talk after it. Nothing happens when they're out. */
const TALK_MS = 40_000;
const OPEN_MS = 120_000;
/** 快局: a line is a few seconds' work; the last three tick, and a knock says it's time */
const QUICK_TALK_MS = 15_000;
const QUICK_OPEN_MS = 60_000;

/**
 * The pairs this phone has dealt tonight (a night ends after 12 hours without a deal), kept on the
 * phone so that 重开一局, or coming back to the game later in the evening, doesn't repeat one.
 */
const NIGHT_KEY = "changle.undercover.night";
const NIGHT_MS = 12 * 3600_000;
function dealtTonight(): string[] {
  try {
    const raw = localStorage.getItem(NIGHT_KEY);
    const night = raw ? (JSON.parse(raw) as { at?: unknown; used?: unknown }) : null;
    if (!night || typeof night.at !== "number" || !(Date.now() - night.at < NIGHT_MS) || !Array.isArray(night.used)) return [];
    return night.used.filter((k): k is string => typeof k === "string");
  } catch {
    return [];
  }
}
function keepTonight(used: string[]) {
  try {
    localStorage.setItem(NIGHT_KEY, JSON.stringify({ at: Date.now(), used }));
  } catch {
    // private browsing, or full: the words still deal, they just may come round sooner
  }
}

/** A pair this phone hasn't dealt tonight; once every pair has been, the bank starts over. */
function dealPair(from: Bank): WordPair {
  const bank = BANKS[from];
  const keyOf = (p: WordPair) => `${p.a.zh}|${p.b.zh}`;
  const used = dealtTonight();
  const fresh = bank.filter((p) => !used.includes(keyOf(p)));
  const pair = pick(fresh.length ? fresh : bank);
  // a bank dealt all the way through starts over; the other banks' memory stays
  const mine = new Set(bank.map(keyOf));
  keepTonight([...(fresh.length ? used : used.filter((k) => !mine.has(k))), keyOf(pair)]);
  return pair;
}

/** What a game under way keeps on the phone, to pick up after a reload: the words and who has which. */
type Kept = {
  /** the number of undercovers the host set by hand; null follows the table's size */
  undercovers: number | null;
  withBlank: boolean;
  /** where the words come from (everyday ones whenever the game is opened fresh); a game kept before 2026-12-22 only says whether it's 成人档 */
  words?: Words;
  adult?: boolean;
  judge?: Judge | null;
  phase: Phase;
  pair: WordPair | null;
  /** which of the pair's two words the undercover holds, decided at each deal, so the word itself gives nothing away */
  flip: boolean;
  seats: Seat[];
  dealIndex: number;
  round: number;
  /** who speaks this round, in turn, and how far they have got; past the last one everyone talks */
  order: string[];
  turn: number;
  /** 平票加赛: the tied players, who describe again and are the only ones to vote for */
  tied: string[];
  eliminated: Seat | null;
  winner: Winner | null;
  /** the blank's last guess: right, wrong, or not yet made */
  guessed: boolean | null;
  redeals: number;
  /** 快局 or not, if somebody chose (none: the table's size decides); whether this game is one */
  pace?: Pace | null;
  quick?: boolean;
  /** 快局: arrested together, and waiting for their turn under the lamp */
  held?: string[];
};

export function Undercover({ onBack }: { onBack: () => void }) {
  return (
    <Resume<Kept> game="undercover" version={3}>
      {(saved) => <UndercoverGame onBack={onBack} saved={saved} />}
    </Resume>
  );
}

/**
 * A link can say which words the game opens with (/g/undercover?words=van, in a post about them);
 * never the grown-ups'. The router has tidied the address by now, and there may have been names to
 * write first: what the page was opened with is still known to the browser.
 */
function linked(): Words | null {
  try {
    const w = new URL(performance.getEntriesByType("navigation")[0].name).searchParams.get("words");
    return isWords(w) && w !== "adult" ? w : null;
  } catch {
    return null;
  }
}

const SIDE = { civilian: "civ", undercover: "uc", blank: "blank" } as const;
/** a face for everyone who has nothing in particular to do, the same one for the same seat and moment */
const IDLE: FaceName[] = ["calm", "think", "calm", "sly", "calm", "worry", "calm", "happy"];

function UndercoverGame({ onBack, saved }: { onBack: () => void; saved: Kept | null }) {
  const { players, tr, lang, family } = useStore();
  const zh = lang === "zh";
  const [chosen, setChosen] = useState<number | null>(saved?.undercovers ?? null);
  const [withBlank, setWithBlank] = useState(saved?.withBlank ?? false);
  const [picked, setPicked] = useState<Words>(() => saved?.words ?? (saved?.adult ? "adult" : (linked() ?? "daily")));
  const [judge, setJudge] = useState<Judge | null>(saved?.judge ?? null);
  const [phase, setPhase] = useState<Phase>(saved?.phase ?? "setup");
  const [pair, setPair] = useState<WordPair | null>(saved?.pair ?? null);
  const [flip, setFlip] = useState(saved?.flip ?? false);
  const [seats, setSeats] = useState<Seat[]>(saved?.seats ?? []);
  const [dealIndex, setDealIndex] = useState(saved?.dealIndex ?? 0);
  const [round, setRound] = useState(saved?.round ?? 1);
  const [order, setOrder] = useState<string[]>(saved?.order ?? []);
  const [turn, setTurn] = useState(saved?.turn ?? 0);
  const [tied, setTied] = useState<string[]>(saved?.tied ?? []);
  const [eliminated, setEliminated] = useState<Seat | null>(saved?.eliminated ?? null);
  const [winner, setWinner] = useState<Winner | null>(saved?.winner ?? null);
  const [guessed, setGuessed] = useState<boolean | null>(saved?.guessed ?? null);
  const [redeals, setRedeals] = useState(saved?.redeals ?? 0);
  const [pace, setPace] = useState<Pace | null>(saved?.pace ?? null);
  const [quick, setQuick] = useState(saved?.quick ?? false);
  const [held, setHeld] = useState<string[]>(saved?.held ?? []);
  // kept from the deal to the end (a word half-read comes back with its card face down again)
  useKeepProgress<Kept>({ undercovers: chosen, withBlank, words: picked, judge, phase, pair, flip, seats, dealIndex, round, order, turn, tied, eliminated, winner, guessed, redeals, pace, quick, held }, phase !== "setup" && phase !== "write" && phase !== "end");

  /* ---- what only this screen knows, and a reload may forget ---- */
  /** the word on the card has been seen; someone is looking at it now */
  const [seen, setSeen] = useState(false);
  const [peeking, setPeeking] = useState(false);
  /** the table is spinning to find who starts */
  const [choosing, setChoosing] = useState(false);
  /** three, two, one, point */
  const [count, setCount] = useState<number | null>(null);
  const [suspect, setSuspect] = useState<string | null>(null);
  /** 快局: everyone picked out for the arrest so far */
  const [suspects, setSuspects] = useState<string[]>([]);
  /** 平票: picking everyone who tied */
  const [tying, setTying] = useState<string[] | null>(null);
  const [holding, setHolding] = useState(false);
  const [poked, setPoked] = useState<{ id: string; face: FaceName } | null>(null);
  // 忘词了: whoever forgot takes the phone, taps their own name and holds the card once more
  const [peekOpen, setPeekOpen] = useState(false);
  const [paid, setPaid] = useState(false);
  /** 自己出题: who writes next (the first at the table until somebody else is picked), and what they've put down */
  const [writer, setWriter] = useState<string | null>(saved?.judge?.player.id ?? null);
  const [typed, setTyped] = useState<OwnPair>(NO_PAIR);
  /** games played since this was opened: from the second on, nobody needs the rules under the heading */
  const [games, setGames] = useState(0);
  /** the game's toy, over from the home page's table, till the office's own pictures have come */
  const [toy, setToy] = useState(!saved);
  const penalty = usePenalty();
  const engine = useRef<StageEngine | null>(null);
  const words = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLCanvasElement>(null);
  const free = useFree(words);

  const from = wordsFor(picked, players.length, family);
  const writing = from === "own" ? (players.find((p) => p.id === writer) ?? players[0]) : null;
  // the same table math as online: how many undercovers a table this size takes, and how many unless set
  // by hand. A blank sits on their side of the table, so it takes the place of one; whoever writes the
  // words isn't in the game
  const inIt = players.length - (writing ? 1 : 0);
  const blankFits = maxSide(inIt) >= 2;
  const blankIn = withBlank && blankFits;
  const maxUndercovers = blankIn ? Math.min(mostUc(maxSide(inIt)), maxSide(inIt) - 1) : maxUc(inIt);
  const paceNow = paceOf(pace, inIt);
  const undercovers = Math.min(chosen ?? usualUc(inIt, paceNow, blankIn), maxUndercovers);
  const dealt = useRef(-1);
  const moved = useRef("");

  const inGame = phase !== "setup" && phase !== "write" && seats.length > 0;
  const table = inGame ? seats.map((s) => s.player) : [...players];
  // (the judge keeps their place in the row)
  if (inGame && judge) table.splice(judge.at, 0, judge.player);
  const cast = useMemo(() => castOf(table), [table.map((p) => `${p.id}:${p.name}:${p.c}:${p.h}`).join("|")]); // eslint-disable-line react-hooks/exhaustive-deps
  // the judge has the phone, not a seat, till the photo at the end
  const away = inGame && phase !== "end" ? judge?.player.id : undefined;
  const onStage = useMemo(() => (away ? cast.filter((m) => m.id !== away) : cast), [cast, away]);
  const who = useCallback((id: string | undefined | null): Member | undefined => cast.find((m) => m.id === id), [cast]);
  const seatOf = (id: string | null | undefined) => seats.find((s) => s.player.id === id);
  const alive = useMemo(() => seats.filter((s) => s.alive), [seats]);

  // everyone jumps up onto the table as the game opens
  useEffect(() => {
    if (!saved) engine.current?.enter();
    // once, as it opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 换一组词 keeps its count; a fresh game starts it again
  const start = (redeal = false) => {
    if (writing && !isPair(typed)) return;
    setRedeals(redeal ? (r) => r + 1 : 0);
    // 自己出题: the writer said which word is whose
    const own = writing && { a: { zh: typed.civ.trim(), en: typed.civ.trim() }, b: { zh: typed.uc.trim(), en: typed.uc.trim() } };
    const p = own || dealPair(from === "own" ? "daily" : from);
    const dealtIn = players.filter((pl) => pl.id !== writing?.id);
    const order = shuffle(dealtIn);
    const roles: Role[] = [];
    for (let i = 0; i < dealtIn.length; i++) roles.push(i < undercovers ? "undercover" : i === undercovers && blankIn ? "blank" : "civilian");
    const byId = new Map(order.map((pl, i) => [pl.id, roles[i]]));
    setPair(p);
    setJudge(writing ? { player: writing, at: players.indexOf(writing) } : null);
    // heads or tails for which word is the undercover's: with it always the pair's second word, a
    // regular would know their side from the word alone
    setFlip(!own && Math.random() < 0.5);
    setSeats(dealtIn.map((pl) => ({ player: pl, role: byId.get(pl.id)!, alive: true })));
    setQuick(paceNow === "quick");
    setHeld([]);
    setSuspects([]);
    dealt.current = -1;
    moved.current = "";
    setDealIndex(0);
    setSeen(false);
    setPeeking(false);
    setRound(1);
    setOrder([]);
    setTurn(0);
    setTied([]);
    setWinner(null);
    setEliminated(null);
    setGuessed(null);
    setSuspect(null);
    setTying(null);
    setPaid(false);
    setPhase("deal");
    sfx.shuffle();
  };

  /** A round of describing: from someone the table picks, round to the last of them. */
  const startTalk = (still: Seat[]) => {
    // anyone may open the round but the blank, who has no word to start from (the Undercover app's rule)
    const can = still.filter((s) => s.role !== "blank");
    const first = still.indexOf(pick(can.length ? can : still));
    const ids = [...still.slice(first), ...still.slice(0, first)].map((s) => s.player.id);
    setOrder(ids);
    setTurn(0);
    setSuspect(null);
    setSuspects([]);
    setTying(null);
    setChoosing(true);
    setPhase("talk");
  };
  // the table spins for whoever starts; it stops on who that is
  useEffect(() => {
    if (!choosing || !order.length) return;
    const e = engine.current;
    e?.whirl(order[0], 2, 2500);
    // if the stage never says it has stopped (a phone asleep), the game still goes on
    const t = window.setTimeout(() => setChoosing(false), 4200);
    return () => window.clearTimeout(t);
  }, [choosing, order]);
  const whirled = () => {
    if (!choosing) return;
    setChoosing(false);
    ucSfx.chosen();
    haptic([10, 40, 18]);
  };

  // the blank plays on the undercover's side, as at an online table: civilians win only once the
  // undercovers and the blank are all out
  const decide = (list: Seat[]) => {
    const still = list.filter((s) => s.alive);
    const side = still.filter((s) => s.role !== "civilian").length;
    const civ = still.length - side;
    if (side === 0) setWinner("civilians");
    else if (side >= civ) setWinner("undercovers");
  };

  /* ---- 快局: as many arrested at once as there are undercovers, then one after another under the lamp ---- */
  const sideIn = seats.filter((s) => s.role !== "civilian").length;
  /** how many are arrested together; with only one to catch, it goes as in any other round */
  const together = quick && sideIn > 1 ? Math.min(sideIn, seats.length - 1) : 1;
  /** how many of them have been under the lamp, or are waiting to be */
  const nabbed = seats.filter((s) => !s.alive).length + held.length;
  const decideQuick = (list: Seat[]) => {
    const caught = list.filter((s) => !s.alive && s.role !== "civilian").length;
    setWinner(caught >= toCatch(sideIn) ? "civilians" : "undercovers");
  };
  const under = (id: string, rest: string[], list: Seat[]) => {
    const next = list.map((s) => (s.player.id === id ? { ...s, alive: false } : s));
    const out = next.find((s) => s.player.id === id)!;
    setSeats(next);
    setEliminated(out);
    setHeld(rest);
    setGuessed(null);
    if (!rest.length && out.role !== "blank") decideQuick(next);
    setPhase("reveal");
  };
  const arrest = (ids: string[]) => {
    if (phase !== "vote" || !ids.length) return;
    ucSfx.cuffs();
    setSuspects([]);
    setHolding(false);
    // those who had nothing to do with it come first, and a blank, who still has a guess, last
    const rank = { civilian: 0, undercover: 1, blank: 2 };
    const queue = seats.filter((s) => ids.includes(s.player.id)).sort((a, b) => rank[a.role] - rank[b.role]).map((s) => s.player.id);
    under(queue[0], queue.slice(1), seats);
  };

  const eliminate = (id: string) => {
    if (phase !== "vote") return;
    const next = seats.map((s) => (s.player.id === id ? { ...s, alive: false } : s));
    const out = next.find((s) => s.player.id === id)!;
    ucSfx.cuffs();
    setSeats(next);
    setEliminated(out);
    setTied([]);
    setSuspect(null);
    setTying(null);
    setHolding(false);
    setGuessed(null);
    // a blank has one last chance before anything is decided: guess the civilians' word
    if (out.role !== "blank") {
      if (quick) decideQuick(next);
      else decide(next);
    }
    setPhase("reveal");
  };

  // the blank says a guess out loud, holds the card alone and says how it went (the end shows both words, so nobody can fib)
  const guessDone = (right: boolean) => {
    if (phase !== "guess") return;
    setGuessed(right);
    setSeen(false);
    if (right) {
      setWinner("blank");
      sfx.win();
    } else {
      if (!quick) decide(seats);
      else if (!held.length) decideQuick(seats);
      ucSfx.oops();
    }
    setPhase("reveal");
  };

  // a tie, as at an online table: first a run-off (the tied describe again, the rest vote between
  // them); a second tie and nobody is out, and the next round starts with a new first speaker
  const runoff = (ids: string[]) => {
    setTied(ids);
    startTalk(alive.filter((s) => ids.includes(s.player.id)));
  };
  const nobody = () => {
    setTied([]);
    setRound((r) => r + 1);
    startTalk(alive);
  };

  // 快局 has a single lap; a table that isn't sure yet takes another
  const anotherLap = () => {
    setRound((r) => r + 1);
    startTalk(alive);
  };

  const afterReveal = () => {
    // once per reveal: a double tap must not skip a round
    const key = `${round}:${eliminated?.player.id}:${guessed}`;
    if (moved.current === key) return;
    moved.current = key;
    if (eliminated?.role === "blank" && guessed === null) {
      setSeen(false);
      setPhase("guess");
      return;
    }
    if (held.length) return under(held[0], held.slice(1), seats);
    if (winner) {
      setPhase("end");
      return;
    }
    ucSfx.cage();
    setRound((r) => r + 1);
    startTalk(alive);
  };

  const custom = usePenaltyText().isCustom;
  // a blank who guessed the word wins alone: everyone else loses, the undercovers too
  const lost = (s: Seat) => (winner === "civilians" ? s.role !== "civilian" : winner === "blank" ? s.role !== "blank" : s.role === "civilian");
  const pay = () => {
    const note =
      winner === "civilians" ? (zh ? "卧底被揪出来了" : "The undercover got caught") : winner === "blank" ? (zh ? "白板猜中了平民的词" : "The blank guessed the civilians' word") : zh ? "卧底赢了" : "The undercover wins";
    penalty.show({ who: seats.filter(lost).map((s) => s.player.name), kind: "sip", note }, () => setPaid(true));
  };
  // somebody else writes: what the last one had begun is nobody else's to see
  const letWrite = (id: string) => {
    if (id !== writing?.id) setTyped(NO_PAIR);
    setWriter(id);
  };
  // the next game: with people's own words, whoever is next round the table writes them
  const again = () => {
    if (judge) {
      const at = players.findIndex((p) => p.id === judge.player.id);
      setWriter(players[(at + 1) % players.length]?.id ?? null);
    }
    setTyped(NO_PAIR);
    setJudge(null);
    setPhase("setup");
  };
  // case closed: paper everywhere
  useEffect(() => {
    if (phase !== "end") return;
    setGames((n) => n + 1);
    const t = window.setTimeout(() => {
      sfx.win();
      haptic([20, 40, 60]);
      if (!reduced()) {
        confetti(paper.current, { x: 0.12, y: 0.62, angle: -62, spread: 50, count: 90 });
        confetti(paper.current, { x: 0.88, y: 0.62, angle: -118, spread: 50, count: 90 });
      }
    }, 900);
    return () => window.clearTimeout(t);
  }, [phase]);

  // the pair's two words, as dealt this game
  const civWord = pair ? (flip ? pair.b : pair.a) : null;
  const ucWord = pair ? (flip ? pair.a : pair.b) : null;
  // (a blank's hints would say what kind of thing the others' word is: with one in the game they're the same for all)
  const hintsOf = (id: string) => {
    const at = seats.findIndex((s) => s.player.id === id);
    if (!pair || at < 0) return [];
    return tipsFor(seats.some((s) => s.role === "blank") ? "any" : pair.k, `${pair.a.zh}|${pair.b.zh}`, at).map(tr);
  };
  const cardOf = (s: Seat) => ({ ...faceOf(s), tips: hintsOf(s.player.id) });
  const faceOf = (s: Seat) => {
    if (s.role === "blank") return { title: zh ? "你是白板" : "You're the blank", word: zh ? "没有词" : "No word", second: null, note: zh ? "听别人说，跟着演" : "Listen, and play along" };
    const w = s.role === "undercover" ? ucWord! : civWord!;
    return { title: zh ? "你的词" : "Your word", word: tr(w), second: zh ? w.en : w.zh, note: null };
  };
  const roleName = (r: Role) => (r === "civilian" ? (zh ? "平民" : "Civilian") : r === "undercover" ? (zh ? "卧底" : "Undercover") : zh ? "白板" : "Blank");

  const gotIt = () => {
    // once per player: a quick double tap on this button must not skip the next player's word
    if (dealt.current === dealIndex) return;
    dealt.current = dealIndex;
    setSeen(false);
    setPeeking(false);
    if (dealIndex + 1 >= seats.length) startTalk(seats);
    else {
      setDealIndex(dealIndex + 1);
      sfx.whoosh(0.3);
    }
  };

  /* ---- three, two, one, point ---- */
  const countIn = () => {
    setCount(3);
    ucSfx.count(3);
    haptic(20);
  };
  useEffect(() => {
    if (count === null) return;
    const t = window.setTimeout(
      () => {
        if (count > 0) {
          setCount(count - 1);
          ucSfx.count(count - 1);
          haptic(count === 1 ? [30, 20, 50] : 20);
        } else {
          setCount(null);
          setPhase("vote");
        }
      },
      count > 0 ? 720 : 800,
    );
    return () => window.clearTimeout(t);
  }, [count]);
  const skipCount = () => {
    setCount(null);
    setPhase("vote");
  };

  /* ---- the talk: whose turn it is, and what a push of the table does ---- */
  const speaker = phase === "talk" && !choosing ? order[turn] : undefined;
  const open = phase === "talk" && !choosing && turn >= order.length;
  const clock = useMemo(() => (speaker ? { from: Date.now(), ms: quick ? QUICK_TALK_MS : TALK_MS } : open ? { from: Date.now(), ms: quick ? QUICK_OPEN_MS : OPEN_MS } : null), [speaker, open, quick]);
  // 快局: the last seconds of a line can be heard; nobody is cut off
  const [late, setLate] = useState(false);
  useEffect(() => {
    setLate(false);
    if (!quick || !speaker) return;
    const ts = [3, 2, 1].map((n, i) => window.setTimeout(() => sfx.countdown(n), QUICK_TALK_MS - 3000 + i * 1000));
    ts.push(
      window.setTimeout(() => {
        setLate(true);
        sfx.woodblock(0.8, 0.9);
        haptic([18, 40, 18]);
      }, QUICK_TALK_MS),
    );
    return () => ts.forEach((t) => window.clearTimeout(t));
  }, [quick, speaker]);
  const toSpeaker = (k: number) => {
    setTurn(Math.max(0, Math.min(order.length, k)));
    sfx.whoosh(0.28);
  };
  const front = useRef<string | undefined>(undefined);
  front.current = speaker;
  const onFront = (id: string, still: boolean) => {
    // 自己出题: whoever the table is turned to writes
    if (phase === "setup" && writing) return void (still && letWrite(id));
    if (phase !== "talk" || !front.current || id === front.current) return;
    const at = order.indexOf(id);
    if (at >= 0) return setTurn(at);
    if (!still) return;
    // pushed onto an empty seat or somebody behind bars: on to the next one that way
    const ids = seats.map((s) => s.player.id);
    const a = ids.indexOf(front.current);
    const b = ids.indexOf(id);
    const way = (b - a + ids.length) % ids.length <= ids.length / 2 ? 1 : -1;
    setTurn((t) => (t + way + order.length) % order.length);
  };
  useEffect(() => {
    engine.current?.glance(open || phase === "setup");
  }, [open, phase]);

  /* ---- a poke ---- */
  const poke = (id: string) => {
    engine.current?.hop(id);
    ucSfx.squeak(cast.findIndex((m) => m.id === id));
    haptic(8);
    setPoked({ id, face: pick(["happy", "shock", "sly", "dizzy"] as FaceName[]) });
  };
  useEffect(() => {
    if (!poked) return;
    const t = window.setTimeout(() => setPoked(null), 900);
    return () => window.clearTimeout(t);
  }, [poked]);

  const tap = (id: string) => {
    if (phase === "vote") {
      const s = seatOf(id);
      if (!s?.alive || (tied.length && !tied.includes(id))) return;
      haptic(10);
      if (together > 1) {
        const on = !suspects.includes(id);
        if (on) sfx.vote(alive.findIndex((x) => x.player.id === id));
        else sfx.pop();
        // (one too many: the first one picked is let go)
        setSuspects(on ? [...suspects, id].slice(-together) : suspects.filter((x) => x !== id));
        return;
      }
      if (tying) {
        sfx.pop();
        setTying(tying.includes(id) ? tying.filter((x) => x !== id) : [...tying, id]);
      } else {
        sfx.vote(alive.findIndex((x) => x.player.id === id));
        setSuspect(suspect === id ? null : id);
      }
      return;
    }
    if (choosing) return;
    if (phase === "setup" && writing) letWrite(id);
    poke(id);
  };

  /* ---- the truth ---- */
  const outId = eliminated?.player.id ?? null;
  const truth = useTruth(phase === "reveal" && guessed === null && outId ? `${round}:${outId}` : null, eliminated ? SIDE[eliminated.role] : null, engine, { played: !!saved && saved.phase === "reveal" });
  const dark = phase === "reveal" && guessed === null && truth.act === "dark";

  /* ================================================================ the picture */
  const looks: Record<string, Look> = {};
  let shot: Shot = { kind: "ring" };
  let light: Light = "on";
  let watch: string | null = null;
  const turnSeat = seats[dealIndex];
  seats.forEach((s) => {
    if (inGame && !s.alive && s.player.id !== (phase === "reveal" || phase === "guess" ? outId : null)) looks[s.player.id] = { out: true, face: "dizzy", pose: "slump", role: phase === "end" ? SIDE[s.role] : null };
  });
  const each = (f: (id: string, i: number, s: Seat) => Look) => seats.forEach((s, i) => s.alive && (looks[s.player.id] = f(s.player.id, i, s)));
  if (phase === "setup") {
    if (writing) shot = { kind: "ring", front: writing.id };
    players.forEach((p, i) => (looks[p.id] = { face: IDLE[(i * 3) % IDLE.length] === "worry" ? "calm" : IDLE[(i * 3) % IDLE.length], role: p.id === writing?.id ? "judge" : null }));
  } else if (phase === "write" && writing) {
    shot = { kind: "close", id: writing.id };
    watch = writing.id;
    // the others look away: the words are being written
    players.forEach((p) => (looks[p.id] = p.id === writing.id ? { role: "judge", face: isPair(typed) ? "sly" : "think", nameless: true } : { face: "calm", pose: "cover", nameless: true }));
  } else if (phase === "deal" && turnSeat) {
    const id = turnSeat.player.id;
    shot = { kind: "close", id };
    light = peeking ? "low" : "on";
    watch = id;
    // the others look away while a word is showing
    each((x) => (x === id ? { face: peeking ? "think" : seen ? "happy" : "calm", pose: peeking ? "shy" : "rest", nameless: true } : { face: "calm", pose: peeking ? "cover" : "rest", nameless: true }));
  } else if (phase === "talk") {
    shot = { kind: "ring", front: speaker ?? null, centre: speaker ?? null };
    watch = speaker ?? null;
    each((x, i) => (x === speaker ? { face: "talk", pose: "talk" } : { face: choosing ? "shock" : IDLE[(i + turn + round) % IDLE.length], pose: "rest" }));
  } else if (phase === "vote") {
    const ids = alive.filter((s) => !tied.length || tied.includes(s.player.id)).map((s) => s.player.id);
    shot = { kind: "line", ids, pick: tying ? null : suspect, head: tying || together > 1 ? 24 : 0 };
    watch = suspect;
    each((x, i) =>
      together > 1
        ? suspects.includes(x)
          ? { face: holding ? "shock" : "worry", pose: holding ? "cheer" : "shy", badge: { text: zh ? "嫌疑人" : "Sus", tone: "doubt" } }
          : { face: suspects.length ? "calm" : IDLE[(i * 5 + round) % IDLE.length] }
        : tying
        ? { face: tying.includes(x) ? "worry" : "calm", badge: tying.includes(x) ? { text: zh ? "平票" : "Tied", tone: "doubt" } : null }
        : x === suspect
          ? { face: holding ? "shock" : "worry", pose: holding ? "cheer" : "shy" }
          : { face: suspect ? "calm" : IDLE[(i * 5 + round) % IDLE.length] },
    );
  } else if ((phase === "reveal" || phase === "guess") && eliminated && outId) {
    shot = { kind: "close", id: outId };
    watch = outId;
    const side = SIDE[eliminated.role];
    light = dark ? "off" : guessed === true ? "party" : phase === "guess" ? "low" : side === "uc" ? "siren" : side === "civ" ? "cold" : "on";
    each(() => ({ nameless: true, ...(dark || side === "civ" ? { face: "shock" } : guessed === true ? { face: "worry" } : { face: "happy", pose: truth.act === "told" ? "cheer" : "rest" }) }));
    looks[outId] = dark ? { face: "shock" } : { role: side, face: side === "uc" ? "sly" : "cry", pose: guessed === true || side === "uc" ? "cheer" : side === "civ" ? "slump" : "rest", nameless: phase === "guess" };
    for (const id of Object.keys(looks)) if (id !== outId) looks[id] = { ...looks[id], nameless: true };
  } else if (phase === "end") {
    // the photo for the file: everyone in a row, their side under their name
    shot = { kind: "line", ids: cast.map((x) => x.id), label: 46 };
    light = "party";
    seats.forEach((s) => {
      const bad = lost(s);
      looks[s.player.id] = { role: SIDE[s.role], face: bad ? "cry" : s.role === "undercover" ? "sly" : "happy", pose: bad ? "slump" : "cheer", tag: s.role === "civilian" ? null : quick && s.alive && sideIn > 1 ? (zh ? "漏网" : "Got away") : roleName(s.role), tone: SIDE[s.role] };
    });
    if (judge) looks[judge.player.id] = { role: "judge", face: "happy", tag: zh ? "法官" : "Judge", tone: "judge" };
  }
  if (poked && looks[poked.id] && !looks[poked.id].out) looks[poked.id] = { ...looks[poked.id], face: poked.face };

  /* ================================================================ the words and the buttons */
  const left = alive.filter((s) => s.role !== "civilian").length;
  const m = (id: string | null | undefined) => {
    const x = who(id);
    return x ? <Name who={x} /> : null;
  };
  /** 小明、小红 和 小刚 */
  const all = (ids: string[]) =>
    ids.map((id, i) => (
      <Fragment key={id}>
        {i > 0 && (i === ids.length - 1 ? (zh ? " 和 " : " and ") : zh ? "、" : ", ")}
        {m(id)}
      </Fragment>
    ));
  // 快局: how it went, once the last of the arrested has been under the lamp
  const caught = sideIn - left;
  const underLamp = (role: "uc" | "civ" | "blank") => tellQuick(zh, { role, held: held.length, caught, side: sideIn, civWon: winner === "civilians" });
  const next = order[turn + 1];
  const forgot = (
    <button type="button" className="uc-quiet" onClick={() => setPeekOpen(true)}>
      {zh ? "忘了自己的词？" : "Forgot your word?"}
    </button>
  );
  const say = (() => {
    if (phase === "setup") {
      const row = games > 0 && <WordsRow now={from} people={players.length} family={family} zh={zh} onPick={setPicked} />;
      if (writing)
        return (
          <Say k={`setup-own-${writing.id}`} head={zh ? <>这局 {m(writing.id)} 出题</> : <>{m(writing.id)} writes the words</>} sub={row ? (zh ? "点谁就换谁" : "Tap someone else to swap") : zh ? "写完当法官，这局不玩。点谁就换谁。" : "They judge and sit this one out. Tap someone else to swap."}>
            {row}
          </Say>
        );
      return (
        <Say k="setup" head={zh ? "你们当中，混进了卧底" : "Someone here is undercover"} sub={row ? undefined : zh ? "大家的词都一样，只有卧底的差一点点。" : "Everyone gets the same word. The undercover's is a little off."}>
          {row}
        </Say>
      );
    }
    if (phase === "write" && writing)
      return (
        <Say k="write" over={zh ? "别让人看见" : "Don't let anyone look"} head={zh ? <>{m(writing.id)}，写两个像又不一样的词</> : <>{m(writing.id)}, write two similar words</>}>
          <WriteWords value={typed} onChange={setTyped} onDone={() => start(!!judge)} lang={lang} />
        </Say>
      );
    if (phase === "deal" && turnSeat) {
      const c = cardOf(turnSeat);
      const w = who(turnSeat.player.id)!;
      return (
        // a fresh pair (换一组词) is a fresh card
        <Say k={`deal-${redeals}-${dealIndex}`} over={
            seen && turnSeat.role !== "blank" && judge ? (
              <button
                type="button"
                className="uc-quiet"
                onClick={() => {
                  // (after a reload in the middle of the deal, the words are only in the pair itself)
                  if (!isPair(typed) && pair) setTyped({ civ: pair.a.zh, uc: pair.b.zh });
                  setPhase("write");
                }}
              >
                {zh ? <>不认识这个词？让 {brief(judge.player.name)} 换</> : <>Don't know it? Back to {brief(judge.player.name)}</>}
              </button>
            ) : seen && turnSeat.role !== "blank" && redeals < MAX_REDEALS ? (
              <button type="button" className="uc-quiet" onClick={() => start(true)}>
                {zh ? "不认识这个词？换一组" : "Don't know it? New pair"}
              </button>
            ) : redeals > 0 && dealIndex === 0 && !seen ? (
              zh ? (
                "换了一组新词，从头再看一次"
              ) : (
                "A fresh pair: everyone looks again"
              )
            ) : (
              `${dealIndex + 1} / ${seats.length}`
            )
          } head={zh ? <>手机交给 {m(turnSeat.player.id)}</> : <>Pass the phone to {m(turnSeat.player.id)}</>}>
          <SecretCard lang={lang} {...c} color={w.color} seen={seen} onOpen={setPeeking} onSeen={() => setSeen(true)} label={turnSeat.player.name} />
        </Say>
      );
    }
    if (phase === "talk" && choosing) return <Say k={`choose-${round}`} over={tied.length ? (zh ? "平票加赛" : "Tie run-off") : undefined} head={zh ? "从谁开始？" : "Who goes first?"} sub={tied.length ? (zh ? "平票的几位各再说一句，其他人听" : "The tied players say one more line each; everyone else listens") : zh ? "转盘说了算" : "The table decides"} />;
    if (phase === "talk" && speaker)
      return (
        <Say
          k={`talk-${round}-${turn}`}
          over={
            <>
              <span>{late ? (zh ? "时间到，说完就传给下一个" : "Time's up: finish and pass it on") : tied.length ? (zh ? "平票加赛，再说一句" : "Run-off: one more line") : `${turn + 1} / ${order.length}`}</span>
              {forgot}
            </>
          }
          head={zh ? <>{m(speaker)}，用一句话描述你的词</> : <>{m(speaker)}, describe your word in one sentence</>}
          sub={turn === 0 && round === 1 ? (zh ? "不能说出词里的字。太准会暴露，太虚像卧底。" : "Don't say the word itself. Too exact gives it away, too vague looks undercover.") : undefined}
        >
          <Hints tips={hintsOf(speaker)} lang={lang} />
        </Say>
      );
    if (phase === "talk")
      return (
        <Say
          k={`open-${round}`}
          over={forgot}
          head={zh ? "都说完了，谁最可疑？" : "That's everyone. Who sounds off?"}
          sub={
            // (快局: how many go, and how many of them have to be right, before anybody points)
            together > 1
              ? zh
                ? `每人指一个，被指最多的\u00a0${together}\u00a0个一起逮捕。抓对 ${toCatch(sideIn)} 个，平民就赢`
                : `Everyone points at one person. The top ${together} are arrested: get ${toCatch(sideIn)} right and the civilians win`
              : zh
                ? "随便聊，差不多了就一起指"
                : "Talk it over, then point together"
          }
        />
      );
    if (phase === "vote" && together > 1) {
      const more = together - suspects.length;
      return more > 0 ? (
        <Say
          k={`suspects-${suspects.length ? "more" : "none"}`}
          head={suspects.length ? (zh ? <>{all(suspects)}，还差 {more} 个</> : <>{all(suspects)}, and {more} more</>) : zh ? `被指最多的 ${together} 个人是谁？` : `Which ${together} have the most fingers?`}
          sub={zh ? "点一下他们。票数一样，就再指一次" : "Tap them. A tie? Point again"}
        />
      ) : (
        <Say k="suspects-all" head={zh ? <>逮捕 {all(suspects)}？</> : <>Arrest {all(suspects)}?</>} sub={zh ? "按住下面的按钮，一起带走" : "Hold the button to take them in together"} />
      );
    }
    if (phase === "vote" && tying) return <Say k="tying" head={zh ? "谁和谁平票？" : "Who's tied?"} sub={zh ? "把票数一样多的都点上" : "Tap everyone with the same number of fingers"} />;
    if (phase === "vote" && suspect) return <Say k={`suspect-${suspect}`} head={zh ? <>逮捕 {m(suspect)}？</> : <>Arrest {m(suspect)}?</>} sub={zh ? "按住下面的按钮，松手就算了" : "Hold the button; let go and nothing happens"} />;
    if (phase === "vote")
      return (
        <Say
          k="vote"
          over={tied.length ? (zh ? "加赛：平票的人不投，又平了就没人出局" : "Run-off: the tied don't vote. Tied again, and nobody goes") : undefined}
          head={zh ? "谁被指得最多？" : "Who has the most fingers on them?"}
          sub={zh ? "点一下" : "Tap them"}
        />
      );
    if (phase === "reveal" && dark) return <Say k={`dark-${outId}`} over={together > 1 && nabbed > 1 ? `${nabbed - held.length} / ${nabbed}` : undefined} head={zh ? <>{m(outId)} 的真实身份是…</> : <>{m(outId)} is really…</>} />;
    if (phase === "reveal" && eliminated && guessed !== null)
      return (
        <Say
          k={`guessed-${guessed}`}
          head={guessed ? (zh ? <>猜中了！{m(outId)} 一个人赢</> : <>Got it! {m(outId)} wins alone</>) : quick ? (zh ? "没猜中" : "Wrong") : zh ? "没猜中，游戏接着玩" : "Wrong. The game goes on"}
          sub={guessed ? undefined : quick ? underLamp("blank") : winner ? undefined : zh ? `还剩 ${alive.length} 人，里面藏着 ${left} 个` : `${alive.length} left, ${left} of them hiding`}
        />
      );
    if (phase === "reveal" && eliminated) {
      const side = SIDE[eliminated.role];
      return (
        <Say
          k={`out-${round}-${outId}`}
          head={<Stamp side={side}>{roleName(eliminated.role)}</Stamp>}
          sub={
            truth.act !== "told"
              ? "\u00a0"
              : side === "blank"
                ? zh
                  ? "还有最后一搏：猜中平民的词，就一个人赢"
                  : "One last shot: guess the civilians' word and win alone"
                : quick
                  ? underLamp(side)
                : winner === "civilians"
                  ? zh
                    ? "一个不剩，全抓到了"
                    : "That's all of them"
                  : winner === "undercovers"
                    ? zh
                      ? "平民不够多了，卧底赢了"
                      : "Too few civilians left: the undercover side wins"
                    : side === "uc"
                      ? zh
                        ? `抓到了！剩下 ${alive.length} 人里还藏着 ${left} 个`
                        : `Got one! ${left} more hiding among the ${alive.length} left`
                      : zh
                        ? `抓错人了。剩下 ${alive.length} 人里还藏着 ${left} 个`
                        : `The wrong one. ${left} still hiding among the ${alive.length} left`
          }
        />
      );
    }
    if (phase === "guess" && civWord && outId)
      return (
        <Say k="guess" head={zh ? <>{m(outId)}，大声说出平民的词</> : <>{m(outId)}, guess the word out loud</>} sub={zh ? "说完了自己按住看答案，别人别看" : "Then hold the card to check. Everyone else, look away"}>
          <SecretCard lang={lang} title={zh ? "平民的词" : "The civilians' word"} word={tr(civWord)} second={zh ? civWord.en : civWord.zh} color={who(outId)!.color} seen={seen} onOpen={setPeeking} onSeen={() => setSeen(true)} label={eliminated!.player.name} hint={zh ? "按住看答案" : "Hold to check"} />
        </Say>
      );
    if (phase === "end" && civWord && ucWord)
      return (
        <Say k="end" head={winner === "civilians" ? (zh ? "结案：平民赢了" : "Case closed: civilians win") : winner === "blank" ? (zh ? "结案：白板一个人赢了" : "Case closed: the blank wins alone") : zh ? "结案：卧底赢了" : "Case closed: undercovers win"}>
          <WordPairCards civ={civWord} uc={ucWord} lang={lang} delay={0.35} />
          <div className="uc-links">
            <ShareCase
              make={() => ({
                lang,
                winner: winner === "civilians" ? "civ" : winner === "blank" ? "blank" : "uc",
                civ: civWord,
                uc: ucWord,
                people: cast.map((x) => {
                  const s = seatOf(x.id);
                  return s ? { who: x, role: SIDE[s.role], lost: lost(s) } : { who: x, role: "judge", lost: false };
                }),
              })}
            />
            <AnotherGame lang={lang} onAll={onBack} />
          </div>
        </Say>
      );
    return null;
  })();

  const big = "btn btn-primary btn-lg";
  const quiet = "btn btn-ghost btn-lg";
  // each moment's button, at the bottom by the thumb
  const actions =
    phase === "setup" && writing ? (
      <button
        type="button"
        className={big}
        onClick={() => {
          setPhase("write");
          sfx.pop();
        }}
      >
        {zh ? "去写词" : "Write the words"}
      </button>
    ) : phase === "setup" ? (
      <button type="button" className={big} onClick={() => start()}>
        {zh ? "发词" : "Deal the words"}
      </button>
    ) : phase === "write" ? (
      <>
        {/* (asked for another pair half way through the deal, there may be nothing wrong with this one) */}
        <button type="button" className={`${quiet} uc-narrow`} onClick={() => setPhase(judge ? "deal" : "setup")}>
          {judge ? (zh ? "不换了" : "Keep these") : zh ? "换人写" : "Not me"}
        </button>
        <button type="button" className={big} disabled={!isPair(typed)} onClick={() => start(!!judge)}>
          {zh ? "发词" : "Deal the words"}
        </button>
      </>
    ) : phase === "deal" ? (
        <button type="button" className={big} disabled={!seen} onClick={gotIt}>
          {!seen ? (zh ? "先按住卡片看词" : "Hold the card first") : dealIndex + 1 >= seats.length ? (judge ? (zh ? `记住了，还给 ${brief(judge.player.name)}` : `Got it, back to ${brief(judge.player.name)}`) : zh ? "记住了，开始" : "Got it, start") : zh ? `记住了，传给 ${brief(seats[dealIndex + 1]?.player.name)}` : `Got it, pass to ${brief(seats[dealIndex + 1]?.player.name)}`}
        </button>
    ) : phase === "talk" && choosing ? (
      <button type="button" className={quiet} onClick={() => engine.current?.finish()}>
        {zh ? "别转了" : "Stop there"}
      </button>
    ) : phase === "talk" && speaker ? (
      <>
        {next && (
          <button type="button" className={quiet} onClick={() => toSpeaker(order.length)}>
            {zh ? "都说完了" : "All done"}
          </button>
        )}
        <button type="button" className={big} onClick={() => toSpeaker(turn + 1)}>
          {next ? (zh ? `下一个：${brief(who(next)?.name)}` : `Next: ${brief(who(next)?.name)}`) : zh ? "说完了" : "Done"}
        </button>
      </>
    ) : phase === "talk" ? (
      <>
        {quick && (
          <button type="button" className={`${quiet} uc-narrow`} onClick={anotherLap} disabled={count !== null}>
            {zh ? "再说一圈" : "Another lap"}
          </button>
        )}
        <button type="button" className={big} onClick={countIn} disabled={count !== null}>
          {zh ? "三二一，一起指" : quick ? "3, 2, 1, point" : "Three, two, one, point"}
        </button>
      </>
    ) : phase === "vote" && together > 1 && suspects.length === together ? (
      <>
        <button type="button" className={`${quiet} uc-narrow`} onClick={() => setSuspects([])}>
          {zh ? "重选" : "Start over"}
        </button>
        <HoldButton key={suspects.join()} again={zh ? "再点一次确认" : "Tap again to confirm"} onDone={() => arrest(suspects)} onHold={setHolding}>
          {zh ? "按住，一起逮捕" : "Hold to arrest"}
        </HoldButton>
      </>
    ) : phase === "vote" && together > 1 ? (
      <>
        <button
          type="button"
          className={quiet}
          onClick={() => {
            setTurn(order.length);
            setPhase("talk");
          }}
        >
          {zh ? "再聊聊" : "Talk more"}
        </button>
        <button type="button" className={quiet} onClick={countIn} disabled={count !== null}>
          {zh ? "再指一次" : "Point again"}
        </button>
      </>
    ) : phase === "vote" && tying ? (
      <>
        <button type="button" className={quiet} onClick={() => setTying(null)}>
          {zh ? "取消" : "Cancel"}
        </button>
        <button type="button" className={big} disabled={tying.length < 2} onClick={() => runoff(tying)}>
          {zh ? "加赛一轮" : "Run-off"}
        </button>
      </>
    ) : phase === "vote" && suspect ? (
      <>
        <button type="button" className={`${quiet} uc-narrow`} onClick={() => setSuspect(null)}>
          {zh ? "换人" : "Not them"}
        </button>
        <HoldButton key={suspect} again={zh ? "再点一次确认" : "Tap again to confirm"} onDone={() => eliminate(suspect)} onHold={setHolding}>
          {zh ? "按住逮捕" : "Hold to arrest"}
        </HoldButton>
      </>
    ) : phase === "vote" ? (
      // the main move is a tap on a player above; these two are for a table that can't agree
      <>
        <button
          type="button"
          className={quiet}
          onClick={() => {
            setTurn(order.length);
            setPhase("talk");
          }}
        >
          {zh ? "再聊聊" : "Talk more"}
        </button>
        <button type="button" className={quiet} onClick={() => (tied.length ? nobody() : setTying([]))}>
          {tied.length ? (zh ? "又平了" : "Tied again") : zh ? "平票了" : "It's a tie"}
        </button>
      </>
    ) : phase === "guess" ? (
      <>
        <button type="button" className={quiet} disabled={!seen} onClick={() => guessDone(false)}>
          {zh ? "没猜中" : "Wrong"}
        </button>
        <button type="button" className={big} disabled={!seen} onClick={() => guessDone(true)}>
          {zh ? "猜中了" : "Got it right"}
        </button>
      </>
    ) : phase === "reveal" && dark ? (
      <button type="button" className={quiet} onClick={truth.skip}>
        {zh ? "开灯" : "Lights on"}
      </button>
    ) : phase === "reveal" && eliminated ? (
      <button type="button" className={big} onClick={afterReveal}>
        {eliminated.role === "blank" && guessed === null ? (zh ? "猜平民的词" : "Guess the word") : held.length ? (zh ? "下一个是谁？" : "Who's next?") : winner ? (zh ? "看结案" : "Close the case") : zh ? "下一轮" : "Next round"}
      </button>
    ) : phase === "end" ? (
      <>
        <button type="button" className={paid ? big : quiet} onClick={again}>
          {zh ? "再来一局" : "Play again"}
        </button>
        {!paid && (
          <button type="button" className={big} onClick={pay}>
            {custom ? (zh ? "输的受罚" : "Losers pay") : zh ? "输的喝" : "Losers drink"}
          </button>
        )}
      </>
    ) : undefined;

  // before the words are dealt: one line says how, a sheet changes it (as in every game)
  const now = { people: players.length, uc: undercovers, blank: blankIn, words: from, pace: paceNow };
  const choosePace = (p: Pace) => {
    setPace(p);
    // how many undercovers goes with it, until somebody says otherwise again
    setChosen(null);
  };
  const setup = phase === "setup" ? { says: saysOf(now, zh), children: <Choices now={now} max={maxUndercovers} blankFits={blankFits} zh={zh} family={family} onUc={setChosen} onBlank={setWithBlank} onWords={setPicked} onPace={choosePace} /> } : undefined;

  const brisk = inGame ? quick : paceNow === "quick";
  const lines = zh
    ? [
        "每人按住卡片看一个词。大多数人的词一样，卧底的差一点点。卡片上还有三个小问题，不知道说什么就答一个。",
        ...(brisk
          ? ["快局：只说一圈，每人用一句话描述自己的词，不能说出词里的字。", "数三二一，一起指最可疑的人。有几个卧底，就抓被指最多的几个，一个一个揭晓。", `抓到一半以上（两个里抓到一个也算），平民赢；不然卧底赢。输的一方${custom ? "受罚" : "喝"}。`]
          : ["轮流用一句话描述自己的词，不能说出词里的字。", "数三二一，一起指最可疑的人，被指最多的出局。平票就加赛一轮，又平了就没人出局。", `卧底全部出局，平民赢；卧底人数追平平民，卧底赢。输的一方${custom ? "受罚" : "喝"}。`]),
        `加了白板：白板没有词，跟卧底一伙${brisk ? "，也算一个" : ""}。白板${brisk ? "被抓" : "出局"}时能猜一次平民的词，猜中他一个人赢。`,
      ]
    : [
        "Everyone holds the card to see a word. Most share the same one; the undercover's is a little off. The card has three small questions too: stuck for a line, answer one.",
        ...(brisk
          ? ["Quick game: once round the table, one sentence each about your word. Don't say the word itself.", "Three, two, one: everyone points at a suspect. As many are arrested as there are undercovers, and you see who they were one by one.", `Catch half of them or more (one of two will do): civilians win. If not, the undercovers do. The losing side ${custom ? "takes the penalty" : "drinks"}.`]
          : ["Take turns describing your word in one sentence. Don't say the word itself.", "Three, two, one: everyone points at a suspect. Most fingers is out. A tie means a run-off; tied again and nobody goes.", `All undercovers out: civilians win. Undercovers as many as civilians: undercovers win. The losing side ${custom ? "takes the penalty" : "drinks"}.`]),
        `With a blank: it has no word and sides with the undercover${brisk ? ", and counts as one" : ""}. ${brisk ? "Arrested" : "Voted out"}, it gets one guess at the civilians' word and wins alone if it's right.`,
      ];
  if (from === "own" || judge) lines.push(zh ? "自己出题：一个人写两个像又不一样的词，当法官，这局不玩。下一局轮到下一个人写。" : "Your own words: one of you writes two similar words, judges, and sits the game out. Next game, the next person writes.");
  const rules = (
    <ol className="rule-list">
      {lines.map((l, i) => (
        <li key={i}>
          <span className="rule-rank">{i + 1}</span>
          <span>{l}</span>
        </li>
      ))}
    </ol>
  );

  return (
    <GameShell title={UI.gameUndercover} rules={rules} onBack={onBack} penalty={penalty.call} onPenaltyDone={penalty.done} status={inGame && phase !== "end" && !(quick && round === 1) ? { kind: "round", current: round } : undefined} actions={actions} setup={setup}>
      <div className="uc-fill" style={{ "--below": `${free.bottom}px` } as CSSProperties} onClick={dark ? truth.skip : undefined}>
        <Stage
          cast={onStage}
          looks={looks}
          shot={shot}
          light={light}
          watch={watch}
          free={free}
          engineRef={engine}
          spin={phase === "setup" ? "free" : speaker ? "step" : "off"}
          onFront={onFront}
          onOpen={() => setToy(false)}
          onWhirl={whirled}
          onTap={dark || phase === "end" ? undefined : tap}
          tapLabel={(id) => (phase === "vote" ? (suspect === id || suspects.includes(id) ? (zh ? "已选" : "chosen") : zh ? "点他" : "choose") : phase === "setup" && writing ? (writing.id === id ? (zh ? "这局出题" : "writes this game") : zh ? "换他出题" : "let them write") : undefined)}
          bulbs={clock}
          label={zh ? "圆桌" : "The table"}
        />
        <canvas ref={paper} className="uc-confetti" aria-hidden="true" />
        <AnimatePresence>
          {toy && (
            <motion.div className="uc-toy" exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.22, ease: "easeOut" }}>
              <GameToy id="undercover" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {count !== null && <CountIn n={count} lang={lang} onSkip={skipCount} />}
      <div className="uc-words" ref={words} aria-live="polite">
        {say}
      </div>
      <PeekSheet open={peekOpen} onClose={() => setPeekOpen(false)} cast={cast} seats={alive} card={cardOf} first={speaker} />
    </GameShell>
  );
}

/**
 * 忘词了: the phone goes to whoever forgot, they tap their own name and hold the card once more,
 * the way the words were dealt. The phone's back button closes it.
 */
function PeekSheet({ open, onClose, cast, seats, card, first }: { open: boolean; onClose: () => void; cast: Member[]; seats: Seat[]; card: (s: Seat) => { title: string; word: string; second: string | null; note: string | null; tips: string[] }; first?: string }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [id, setId] = useState<string | null>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (open) return;
    setId(null);
    setSeen(false);
  }, [open]);
  const s = seats.find((x) => x.player.id === id);
  const color = cast.find((m) => m.id === id)?.color ?? 0;
  // whoever is up now is the likeliest to have forgotten
  const list = [...seats].sort((a, b) => Number(b.player.id === first) - Number(a.player.id === first));
  return (
    <Sheet open={open} onClose={onClose} lang={lang} title={zh ? "看自己的词" : "Check your word"}>
      {!s ? (
        <div className="stack" style={{ gap: "var(--space-4)" }}>
          <p className="hint">{zh ? "谁忘了？拿着手机点自己的名字，别人别看。" : "Who forgot? Take the phone and tap your own name. Everyone else, look away."}</p>
          <PlayerPicker players={list.map((x) => x.player)} onPick={(p) => setId(p.id)} />
        </div>
      ) : (
        <div className="uc-peek">
          <p className="uc-head">
            <Name who={{ name: s.player.name, color }} />
          </p>
          <SecretCard lang={lang} {...card(s)} color={color} seen={seen} onSeen={() => setSeen(true)} label={s.player.name} />
          <button type="button" className="btn btn-primary btn-lg btn-block" disabled={!seen} onClick={onClose}>
            {seen ? (zh ? "记住了" : "Got it") : zh ? "按住卡片看词" : "Hold the card"}
          </button>
        </div>
      )}
    </Sheet>
  );
}
