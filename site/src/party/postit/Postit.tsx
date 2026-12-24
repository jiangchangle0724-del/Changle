import { ArrowDown, ArrowUp, Share2, VolumeX } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { decksFor, type HeadsDeck } from "../../data/postit";
import { GameShell, usePenalty } from "../../games/GameShell";
import { Choice } from "../../games/Setup";
import { Resume, useKeepProgress } from "../../games/Resume";
import { GAME_BY_ID } from "../../games/registry";
import { clearSaved } from "../../games/saved";
import type { T } from "../../i18n";
import { personHue } from "../../lib/people";
import { shuffle } from "../../lib/random";
import { sfx } from "../../lib/sfx";
import { track } from "../../lib/track";
import { nyeNow } from "../../router";
import { usePenaltyText, useStore } from "../../store";
import { Button } from "../../ui/Button";
import { afterTap, Tick } from "../../lib/tick";
import { enableSensors, useSensorStatus, useWakeLock } from "../sensors";
import { deckArt, noteArt, padOf, POSTIT_ART, warm, type PaperColor } from "./art";
import { useFace, type FaceKept } from "./Face";
import { BUZZ, buzz, paper, tick } from "./feel";
import { useFilm } from "./film";
import { Haul, type Answer } from "./Haul";
import { NoteSays, Who } from "./notes";
import type { Face } from "./paper/faces";
import { asDeck, blank, giftIn, hasIt, NEW, OWN, read, useOwn, type Gift, type OwnDeck } from "./own";
import { AiRow, GiftSheet, OwnRow, OwnSheet } from "./OwnSheet";
import { usePadAi } from "./padAi";
import { marker, markerReady } from "./paper/marker";
import { Podium } from "./Podium";
import { pairIn } from "./pair";
import { PosterSheet } from "./PosterSheet";
import { FilmCard, FilmsButton, FilmSwitch, Replay } from "./Replay";
import { Shelf } from "./Shelf";
import { useTwo, type TwoKept } from "./Two";
import { cross, dealOut, mostTeams, SIDED, TEAMS, tidy, upFor } from "./teams";
import { Sides, Ways } from "./Ways";
import { keepWay, lastWay, PASSES, WAYS, type Phones, type Way } from "./way";
import { HeadsStage, type StageHandle } from "./HeadsStage";
import { markSeen, NIGHT_MS, pileOf } from "./words";
import "../../styles/party.css";
import "./postit.css";

/**
 * setup: which deck, and which way to play it (way.ts). sides: who is with whom. Then for each player (or side): ready
 * (the phone changes hands), up (the pad is out, waiting to be put on a forehead), count (3, 2, 1), play, time (the
 * gong), done (the notes they got). Then final.
 */
type Phase =
  | { k: "setup" }
  | { k: "sides" }
  /** two of them, face to face: over one phone (Face.tsx has the rest), or with one each (Two.tsx) */
  | { k: "face" }
  | { k: "two" }
  | { k: "ready"; i: number }
  | { k: "up"; i: number }
  | { k: "count"; i: number; n: number }
  | { k: "play"; i: number }
  | { k: "time"; i: number }
  | { k: "done"; i: number }
  | { k: "final" };
/** a turn under way: what is still in the pile, the word on the pad, the seconds left */
type Run = { i: number; pile: T[]; word: T | null; left: number };
type Kept = { deck: string; seconds: number; phase: Phase; turns: Record<string, Answer[]>; run: Run | null; /** (a game kept before there was more than one way has none of these) */ way?: Way; teams?: string[][]; lap?: number; face?: FaceKept; two?: TwoKept };
/** Who takes a turn: a player, or a side with one of its people up. */
type Unit = { id: string; name: string; color: number; paper?: PaperColor; /** who holds the phone for the side */ by?: string; /** the names a penalty lands on */ all: string[] };

const COUNT_MS = 820;
const TIME_MS = 1600;
const VOID_MS = 620;
const LAST_DECK = "changle.postit.deck";
/** The deck they last had, and whether that was tonight. */
const lastDeck = (): { id?: string; tonight: boolean } => {
  try {
    const [id, at] = (localStorage.getItem(LAST_DECK) ?? "").split("|");
    return { id: id || undefined, tonight: Date.now() - Number(at || 0) < NIGHT_MS };
  } catch {
    return { tonight: false };
  }
};

/**
 * One phone: the forehead game. Hold the phone to your forehead, screen out, upright or on its side: it
 * is a pad of paper, a word on every sheet. The table gives clues. Nod when you get it and the sheet
 * tears off; tip back and it flips over, passed.
 */
export function Postit({ onBack }: { onBack: () => void }) {
  // (opened by the code on somebody's phone: they are waiting, and an evening of before is not what it is about)
  useState(() => pairIn(location.hash) && clearSaved("postit"));
  return (
    <Resume<Kept> game="postit" version={2}>
      {(saved) => <PostitGame onBack={onBack} saved={saved} />}
    </Resume>
  );
}

function PostitGame({ onBack, saved }: { onBack: () => void; saved: Kept | null }) {
  const { players, lang, family } = useStore();
  const zh = lang === "zh";
  const people = useMemo(() => (players.length ? players : [{ id: "me", name: zh ? "你" : "You" }]), [players, zh]);
  const [way, setWay] = useState<Way>(() => saved?.way ?? (saved ? "clue" : lastWay().way));
  const [phones, setPhones] = useState<Phones>(() => (saved?.two ? 2 : lastWay().phones));
  /** how many sides, where they are chosen */
  const [many, setMany] = useState(saved?.teams?.length || 2);
  const [teams, setTeams] = useState<string[][]>(saved?.teams ?? []);
  /** how often everybody has been round: the next one up for a side */
  const [lap, setLap] = useState(saved?.lap ?? 0);
  /** a table that hasn't said its names plays in colours */
  const nameless = players.length < 2;
  /** sides, for an act-it-out with enough people for them (two or three take turns, the others act) */
  const sided = way === "mime" && (nameless || players.length >= SIDED);
  const n = way === "face" ? 2 : nameless ? many : Math.min(many, mostTeams(players.length));
  const sides = useMemo(() => (nameless ? Array.from({ length: n }, () => []) : tidy(teams, players.map((p) => p.id), n)), [teams, players, n, nameless]);
  const units = useMemo<Unit[]>(
    () =>
      sided
        ? sides.map((ids, k) => {
            const t = TEAMS[k];
            const at = players.findIndex((p) => p.id === upFor(ids, lap));
            const name = zh ? t.name.zh : t.name.en;
            return { id: `side-${k}`, name, color: at < 0 ? t.who : personHue(at), paper: t.paper, by: players[at]?.name, all: ids.length ? players.filter((p) => ids.includes(p.id)).map((p) => p.name) : [name] };
          })
        : people.map((p, k) => ({ id: p.id, name: p.name, color: players.length ? personHue(k) : 4, all: [p.name] })),
    [sided, sides, people, players, lap, zh],
  );
  const alone = units.length === 1;
  const day = useMemo(() => {
    const d = nyeNow();
    return `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }, []);
  const own = useOwn();
  const decks = useMemo(() => [...decksFor(family, day), ...own.decks.map(asDeck), ...(own.decks.length < OWN.decks ? [NEW] : [])], [family, day, own.decks]);
  // (a holiday's deck is what they see first, until they have picked something else tonight)
  const [first] = useState(() => {
    const last = lastDeck();
    return { deck: decks[0].season && !last.tonight ? decks[0].id : (last.id ?? decks[0].id), picked: last.tonight };
  });
  /** somebody has picked a deck tonight: another way to play leaves it where it is */
  const picked = useRef(first.picked);
  /** (until then the shelf stands at the deck this way is best with) */
  const bestFor = (w: Way) => (!picked.current && WAYS.find((x) => x.id === w)?.deck) || first.deck;
  const [deckId, setDeckId] = useState(() => saved?.deck ?? bestFor(way));
  // (family mode switched on mid-game: a deck that isn't for it goes back to the first)
  const deck: HeadsDeck = decks.find((d) => d.id === deckId) ?? decks[0];
  /** the one being written, as it is now (one with nothing on it is on no shelf) */
  const [draft, setDraft] = useState<OwnDeck | null>(null);
  const [gift, setGift] = useState<Gift | null>(null);
  const [seconds, setSeconds] = useState(saved?.seconds ?? 60);
  const [phase, setPhase] = useState<Phase>(saved?.phase ?? { k: "setup" });
  const [turns, setTurns] = useState<Record<string, Answer[]>>(saved?.turns ?? {});
  const [word, setWord] = useState<T | null>(null);
  const [left, setLeft] = useState(seconds);
  const [run, setRun] = useState(0);
  const [paused, setPaused] = useState(false);
  const pile = useRef<T[]>(saved?.run?.pile ?? []);
  const resume = useRef<Run | null>(saved?.run ?? null);
  const ends = useRef(0);
  const leftMs = useRef(0);
  const answered = useRef(0);
  const stage = useRef<StageHandle>(null);
  /** a word stamped void is on its way off (its timer) */
  const voided = useRef(0);
  /** the word on the pad now, for the clock (its timer was set when an earlier one was) */
  const onPad = useRef<T | null>(null);
  onPad.current = word;
  const sensors = useSensorStatus();
  const film = useFilm();
  /** whose film is being watched */
  const [watch, setWatch] = useState<string | null>(null);
  const penalty = usePenalty();
  const custom = usePenaltyText().isCustom;
  const i = "i" in phase ? phase.i : 0;
  const cur = "i" in phase ? units[i] : null;
  const color = cur?.paper ?? padOf(deck.id);
  const myTurn = cur ? (turns[cur.id] ?? []) : [];
  const score = myTurn.filter((x) => x.ok).length;
  /** how many more they may pass, when they may only act it out */
  const passes = way === "mime" ? Math.max(0, PASSES - myTurn.filter((x) => !x.ok && !x.foul).length) : undefined;
  const [nope, setNope] = useState(0);
  /** the sides a penalty is for: its stamp says their colour, not everybody's name */
  const [losing, setLosing] = useState<string>();
  const face = useFace({ deck, family, zh, players, sides, penalty, saved: saved?.face, onLosing: setLosing, onOut: (words) => faceUp(words), onShelf: () => setPhase({ k: "setup" }) });
  const two = useTwo({ deck, family, zh, feels: sensors === "on", wake: async () => (sensors === "off" ? enableSensors() : new Promise<void>((on) => afterTap(on))), penalty, saved: saved?.two, onOut: (words) => faceUp(words), onShelf: () => setPhase({ k: "setup" }) });
  const playing = phase.k === "play";
  const onStage = phase.k === "up" || phase.k === "count" || playing || phase.k === "time";
  useWakeLock(onStage);

  // the pictures and the pen for what comes next
  useEffect(() => {
    void markerReady();
    warm(noteArt(color), `${POSTIT_ART}/stuck-${color}.webp`, deckArt(deck.id), ...people.slice(0, 8).map((_, n) => `${POSTIT_ART}/who-${personHue(n)}.webp`));
  }, [color, deck.id, people]);

  // coming back after a reload: a turn picks up behind the curtain, with its words and its time kept
  const held: Run | null = onStage && phase.k !== "time" ? { i, pile: pile.current, word, left: playing ? left : (resume.current?.left ?? seconds) } : phase.k === "ready" ? resume.current : null;
  useKeepProgress<Kept>({ deck: deck.id, seconds, phase: onStage ? (phase.k === "time" ? { k: "done", i } : { k: "ready", i }) : phase, turns, run: held, way, teams: sides, lap, face: phase.k === "face" ? face.kept : undefined, two: phase.k === "two" ? two.kept : undefined }, phase.k === "face" ? face.going : phase.k === "two" ? two.going : phase.k !== "setup" && phase.k !== "final");

  /** There are always a few sheets under the one on top. */
  const stock = (now: T | null) => {
    if (pile.current.length >= 3) return;
    const has = new Set([now?.zh, ...pile.current.map((w) => w.zh)]);
    pile.current = [...pileOf(deck, family).filter((w) => !has.has(w.zh)), ...pile.current];
  };
  const draw = () => {
    stock(word);
    const next = pile.current.pop()!;
    stock(next);
    markSeen(next);
    setWord(next);
    film.word(next);
  };

  const pickDeck = (id: string) => {
    picked.current = true;
    setDeckId(id);
    pile.current = [];
    if (id === NEW.id) return;
    try {
      localStorage.setItem(LAST_DECK, `${id}|${Date.now()}`);
    } catch {
      // private browsing: it opens on the first deck next time
    }
  };
  const pickWay = (w: Way) => {
    setWay(w);
    keepWay(w, phones);
    if (!picked.current) setDeckId(bestFor(w));
    pile.current = [];
  };
  const pickPhones = (x: Phones) => {
    setPhones(x);
    keepWay(way, x);
  };
  const ai = usePadAi(phase.k === "setup" && deck.group === "own");
  const [byAi, setByAi] = useState(false);
  const write = (id: string, ai = false) => {
    setByAi(ai);
    setDraft(own.decks.find((d) => d.id === id) ?? blank(own.decks));
  };
  const written = (d: OwnDeck) => {
    setDraft(d);
    own.put(d);
    // (the pad it is on is in the middle once the sheet is gone; one thrown away leaves the blank one there)
    pickDeck(d.words.length || d.name ? d.id : NEW.id);
  };
  // a pad came with the link: said once. The address is this game's own again before the sheet opens (which
  // leaves this one behind it in the history, to come back to)
  useEffect(() => {
    const look = () => {
      const g = giftIn(location.hash);
      const half = pairIn(location.hash);
      if (!g && !half) return;
      window.history.replaceState(window.history.state, "", location.pathname + location.search);
      if (g) setGift(g);
      // (from somebody they stand in front of: straight to it)
      if (!half) return;
      if (half === "broken") return setGift("broken");
      setWay("face");
      setPhones(2);
      two.join(half);
      setPhase({ k: "two" });
    };
    look();
    window.addEventListener("hashchange", look);
    return () => window.removeEventListener("hashchange", look);
  }, []);
  const take = (g: Exclude<Gift, "broken">) => {
    // (what is on them stays face down: whoever opened the link is going to guess them)
    const d = hasIt(own.decks, g) ?? { ...blank(own.decks), ...g, shut: g.words };
    own.put(d);
    if (phase.k === "setup") pickDeck(d.id);
    setGift(null);
  };
  // what has been on a forehead is no secret any more: on a friend's pad those lie face up now
  const faceUp = (words: T[]) => {
    const d = own.decks.find((x) => x.id === deck.id);
    if (d?.shut) own.put(read(d, words.map((w) => w.zh)));
  };
  useEffect(() => {
    if (phase.k === "done") faceUp(myTurn.map((x) => x.word));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase.k]);
  // (what people write may need characters the pen only fetches when they are asked for)
  useEffect(() => {
    if (deck.group === "own" && deck.words.length) void document.fonts?.load(marker(40), deck.name.zh + deck.words.map((w) => w.zh + w.en).join("")).catch(() => {});
  }, [deck]);

  /** A tap that moves the game on. */
  const go = (to: () => void) => {
    tick();
    afterTap(to);
  };
  const begin = async () => {
    tick();
    // (both inside this tap: an iPhone asks again about a camera that is opened outside one)
    film.arm();
    if (sensors === "off") await enableSensors();
    else await new Promise<void>((on) => afterTap(on));
    const kept = resume.current?.i === i ? resume.current : null;
    resume.current = kept;
    if (kept?.word) setWord(kept.word);
    else draw();
    setLeft(kept?.left ?? seconds);
    setRun(0);
    setPaused(false);
    setPhase({ k: "up", i });
  };

  const raised = () => {
    if (phase.k !== "up") return;
    stage.current?.tear("up");
    paper.flip();
    setPhase({ k: "count", i, n: 3 });
  };

  // 3, 2, 1, each on a sheet of its own
  useEffect(() => {
    if (phase.k !== "count") return;
    sfx.countdown(phase.n);
    buzz(BUZZ.count);
    const id = window.setTimeout(() => {
      stage.current?.tear("down");
      paper.tear();
      if (phase.n > 1) return setPhase({ ...phase, n: phase.n - 1 });
      const time = (resume.current?.left ?? seconds) * 1000;
      resume.current = null;
      ends.current = performance.now() + time;
      film.roll({ id: units[phase.i].id, who: units[phase.i].name, total: time, turn: stage.current?.turn() ?? 0, word: onPad.current });
      setPhase({ k: "play", i: phase.i });
      sfx.gong("small", 0.8);
      buzz(BUZZ.go);
    }, COUNT_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // the clock
  useEffect(() => {
    if (!playing || paused) return;
    let last = Math.ceil((ends.current - performance.now()) / 1000);
    const id = window.setInterval(() => {
      const s = Math.max(0, Math.ceil((ends.current - performance.now()) / 1000));
      if (s === last) return;
      last = s;
      setLeft(s);
      if (s <= 0) return finishTurn();
      if (s <= 5) {
        sfx.countdown(s);
        buzz(BUZZ.last);
      } else if (s <= 10) sfx.clock(s % 2 === 0);
    }, 100);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, paused]);

  const finishTurn = () => {
    stage.current?.stamp(zh ? "时间到" : "Time!");
    sfx.timeUp();
    buzz(BUZZ.timeUp);
    // the word it ended on is on the wall too, not counted: the table may say it was got in time
    const last = onPad.current;
    // (unless it has just been stamped void: that one is written down already)
    const gone = !!voided.current;
    window.clearTimeout(voided.current);
    voided.current = 0;
    if (last && !gone) setTurns((t) => ({ ...t, [units[i].id]: [...(t[units[i].id] ?? []), { word: last, ok: false }] }));
    film.timeUp();
    setPaused(false);
    setPhase({ k: "time", i });
  };
  useEffect(() => {
    if (phase.k !== "time") return;
    const id = window.setTimeout(() => {
      void film.cut(units[phase.i].id);
      setPhase({ k: "done", i: phase.i });
    }, TIME_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const pause = () => {
    if (!playing || paused) return;
    leftMs.current = ends.current - performance.now();
    film.pause();
    setPaused(true);
  };
  const goOn = () => {
    ends.current = performance.now() + Math.max(1000, leftMs.current);
    film.resume();
    setPaused(false);
  };
  // a call comes in, or the phone is put away: the turn waits
  const pauseRef = useRef(pause);
  pauseRef.current = pause;
  useEffect(() => {
    const vis = () => document.visibilityState === "hidden" && pauseRef.current();
    document.addEventListener("visibilitychange", vis);
    return () => document.removeEventListener("visibilitychange", vis);
  }, []);

  const answer = (ok: boolean) => {
    const now = performance.now();
    // (one nod is one answer, however it was read)
    if (!playing || paused || !word || voided.current || now - answered.current < 280) return;
    answered.current = now;
    if (!ok && passes === 0) {
      // (the sheet leans with the head, and stays on)
      paper.no();
      buzz(BUZZ.no);
      setNope((x) => x + 1);
      return;
    }
    const id = units[i].id;
    setTurns((t) => ({ ...t, [id]: [...(t[id] ?? []), { word, ok }] }));
    film.answer(ok);
    stage.current?.tear(ok ? "down" : "up", ok ? "ok" : undefined);
    if (ok) {
      paper.got(run + 1);
      buzz(BUZZ.ok);
      setRun(run + 1);
    } else {
      paper.flip();
      buzz(BUZZ.pass);
      setRun(0);
    }
    draw();
  };

  /** Somebody said something: that one doesn't count, and it isn't one of their passes either. */
  const foul = () => {
    const now = performance.now();
    if (!playing || paused || !word || voided.current || now - answered.current < 280) return;
    answered.current = now;
    const id = units[i].id;
    setTurns((t) => ({ ...t, [id]: [...(t[id] ?? []), { word, ok: false, foul: true }] }));
    film.answer(false);
    stage.current?.stamp(zh ? "作废" : "Void");
    paper.no();
    buzz(BUZZ.no);
    setRun(0);
    // (stamped long enough for everybody to see, then off it goes)
    voided.current = window.setTimeout(() => {
      voided.current = 0;
      stage.current?.tear("up");
      paper.flip();
      draw();
    }, VOID_MS);
  };
  useEffect(() => () => window.clearTimeout(voided.current), []);

  const scoreOf = (id: string) => (turns[id] ?? []).filter((x) => x.ok).length;
  const scored = useRef(false);
  const [poster, setPoster] = useState(false);
  const [counted, setCounted] = useState(false);
  /** the films of the round, whoever got the most first */
  const filmed = units.slice().sort((a, b) => scoreOf(b.id) - scoreOf(a.id)).flatMap((p) => film.films[p.id] ?? []);
  /** what is there to watch: this turn's, or at the end everybody's */
  const playable = phase.k === "final" ? filmed : filmed.filter((f) => f.id === watch);
  const standings = units.map((p) => ({ id: p.id, name: p.name, color: p.color, paper: p.paper, score: scoreOf(p.id) }));
  const shown = () => {
    if (scored.current) return;
    scored.current = true;
    setCounted(true);
    const scores = units.map((p) => scoreOf(p.id));
    const lo = Math.min(...scores);
    if (units.length > 1 && lo < Math.max(...scores)) {
      const losers = units.filter((_, n) => scores[n] === lo);
      setLosing(sided ? losers.map((u) => u.name).join(zh ? "、" : ", ") : undefined);
      window.setTimeout(() => penalty.show({ who: losers.flatMap((u) => u.all), kind: "sip", note: zh ? "猜得最少" : "Fewest right" }), 2400);
    }
  };
  const again = () => {
    scored.current = false;
    setCounted(false);
    setTurns({});
    film.drop();
    resume.current = null;
    track("again", "postit", "one");
    // (on a side somebody else goes up now)
    setLap(lap + 1);
    setPhase({ k: "ready", i: 0 });
  };
  const another = () => {
    scored.current = false;
    setCounted(false);
    setTurns({});
    film.drop();
    resume.current = null;
    setLap(lap + 1);
    setPhase({ k: "setup" });
  };

  const rules =
    way === "face" ? (
      <p>
        {zh
          ? "两个人面对面，头上各有一个词，自己不知道，对方知道。先拿着手机，轮流看一眼对方头上是什么，再把手机平放在两个人中间：一人一半，各朝一边。轮流问问题，只能问能用「是」或「不是」回答的，被问的人点一下答案。谁先说出自己头上是什么，对面点「猜中了」，就赢这一张，没先猜出来的喝一口。人多就分两队，每次各派一个，每人上过一次以后，赢得多的那队赢。想不出问题，点黄色那张卡就行；忘了对方的词、想要提示，点中间的圆钮。有两部手机，点「开始」上面的「1 部手机」改成 2 部：对面扫个码，各举一部在自己额头上，放下来它自己盖住，再点一下谁先说中的。"
          : "Two people, face to face, each with a word on their forehead that only the other one knows. First take turns with the phone to look at each other's word, then lay it flat between you: a half each. Ask by turns, only questions that yes or no answers, and whoever is asked taps the answer. Say your own word first and the other taps Got it right: that one's yours, and the other takes a sip. With more people, make two sides and send one each; once everybody has been up, the side with more wins. Can't think of a question? Tap the yellow card. Forgot the word, or want a hint? The round button in the middle. With two phones, tap \"1 phone\" over Start and pick two: the other one scans a code, you each hold a phone to your forehead, it covers itself when it comes down, and you tap who was first."}
      </p>
    ) : way === "mime" ? (
      <p>
        {zh
          ? `分成几队，每队轮流上一个人，把手机举到额头上。队友只能比划，不能说话，也不能出声，别的队盯着：谁说话了，就点屏幕下面的「有人说话」，那张作废。猜对了低头，想跳过就仰头，一轮最多跳过 ${PASSES} 次。每队时间一样，猜对最多的赢，最少的喝一口。人不够分队就每人轮一次，其他人比划。`
          : `Split into sides. Each side sends one person up, phone to their forehead. Their side may only act the word out: no talking, no sounds. The others keep watch: if somebody talks, tap "Someone talked" at the foot of the screen and that word is void. Nod for got it, tip back to pass, ${PASSES} passes a turn at most. Everybody gets the same time. Most right wins; fewest right takes a sip. Too few for sides? Take turns, and everyone else acts.`}
      </p>
    ) : (
      <p>
        {zh
          ? `轮到的人把手机举到额头上，屏幕朝外，竖着横着都行，词会自己转正。其他人看着词给提示：可以说，可以演，就是不能说出那个词。猜对了低头，那张纸就撕下来；想跳过就仰头，翻到下一张。手机没有动作感应，就请旁边的人点：下半边算猜对，上半边算跳过，往下撕、往上翻也行。每人一轮，猜得最少的${custom ? "受罚" : "喝"}。`
          : `Whoever's up holds the phone to their forehead, screen out, upright or on its side: the word turns to read the right way up. Everyone else gives clues: talk, act it out, just don't say the word. Got it? Nod, and the sheet tears off. Pass? Tip back, and it flips over. No motion sensor? Someone next to you taps: the lower half for got it, the upper half to pass (or pull the sheet down, or flick it up). One turn each; fewest right ${custom ? "takes the penalty" : "drinks"}.`}
      </p>
    );

  const next = phase.k === "done" && i + 1 < units.length ? units[i + 1] : null;
  /** From the shelf: with sides, first who is with whom. */
  const start = () => {
    if (way !== "face" || phones === 1) return begins();
    two.start();
    setPhase({ k: "two" });
  };
  const begins = () => ((way === "face" ? players.length > 2 : sided && !nameless) ? setPhase({ k: "sides" }) : firstUp());
  const firstUp = () => {
    if (way !== "face") return setPhase({ k: "ready", i: 0 });
    face.start();
    setPhase({ k: "face" });
  };
  /** enough on it to play */
  const enough = deck.group !== "own" || deck.words.length >= OWN.least;
  // (each its own button: one that turned into the next would show its colours changing)
  const actions =
    phase.k === "setup" ? (
      <div className="pi-start" key="start">
        <Ways way={way} zh={zh} says={way === "face" ? (zh ? `${phones} 部手机` : phones > 1 ? "2 phones" : "1 phone") : zh ? `${seconds} 秒` : `${seconds}s`} onPick={pickWay}>
          {way === "face" && (
            <Choice
              label={zh ? "用几部手机" : "How many phones"}
              value={phones}
              onPick={pickPhones}
              options={[
                { value: 1, label: zh ? "1 部" : "One" },
                { value: 2, label: zh ? "2 部" : "Two" },
              ]}
              note={phones === 1 ? (zh ? "手机平放在两个人中间，一人一半" : "It lies flat between the two of you, a half each") : zh ? "各举一部在自己额头上，对面扫个码就能一起玩" : "Each holds one to their forehead. The other one scans a code to join"}
            />
          )}
          {way !== "face" && <Choice label={sided ? (zh ? "每队多久" : "Time for a side") : zh ? "每人多久" : "Time each"} value={seconds} onPick={setSeconds} options={[45, 60, 90, 120].map((s) => ({ value: s, label: zh ? `${s} 秒` : `${s}s` }))} />}
          {sided && (nameless || mostTeams(players.length) > 2) && (
            <Choice label={zh ? "分几队" : "How many sides"} value={n} onPick={setMany} options={TEAMS.slice(1, nameless ? undefined : mostTeams(players.length)).map((_, k) => ({ value: k + 2, label: zh ? `${k + 2} 队` : `${k + 2}` }))} />
          )}
        </Ways>
        <button type="button" className="btn btn-primary btn-lg" onClick={() => go(() => (enough ? start() : write(deck.id)))}>
          {enough ? (zh ? "开始" : "Start") : deck.words.length ? (zh ? `接着写，还差 ${OWN.least - deck.words.length} 个` : `Keep writing, ${OWN.least - deck.words.length} to go`) : zh ? "写一本" : "Write one"}
          <Tick />
        </button>
      </div>
    ) : phase.k === "sides" ? (
      <>
        <button key="shuffle" type="button" className="btn btn-lg" onClick={() => (tick(), paper.slide(1), setTeams(dealOut(shuffle(players.map((p) => p.id)), n)))}>
          {zh ? "打乱" : "Shuffle"}
          <Tick />
        </button>
        <button key="sides" type="button" className="btn btn-primary btn-lg" onClick={() => go(firstUp)}>
          {zh ? "就这么分" : "Play"}
          <Tick />
        </button>
      </>
    ) : phase.k === "face" ? (
      face.actions
    ) : phase.k === "two" ? (
      two.actions
    ) : phase.k === "ready" ? (
      <button key="ready" type="button" className="btn btn-primary btn-lg" onClick={() => void begin()}>
        {sensors === "asking" ? (zh ? "正在开启动作感应" : "Turning on motion") : zh ? "准备好了" : "I'm ready"}
        <Tick />
      </button>
    ) : phase.k === "done" && next ? (
      <button key="next" type="button" className="btn btn-primary btn-lg" onClick={() => go(() => setPhase({ k: "ready", i: i + 1 }))}>
        {zh ? `${sided ? "下一队" : "下一位"}：${next.name}` : `Next: ${next.name}`}
        <Tick />
      </button>
    ) : phase.k === "done" && !alone ? (
      <button key="who" type="button" className="btn btn-primary btn-lg" onClick={() => go(() => setPhase({ k: "final" }))}>
        {zh ? (sided ? "看哪队猜得最多" : "看谁猜得最多") : "See who got the most"}
        <Tick />
      </button>
    ) : phase.k === "done" || phase.k === "final" ? (
      <>
        <button key="another" type="button" className="btn btn-lg" onClick={() => go(another)}>
          {zh ? "换一本词" : "Another deck"}
          <Tick />
        </button>
        <button key="again" type="button" className="btn btn-primary btn-lg" onClick={() => go(again)}>
          {zh ? "再来一轮" : "Go again"}
          <Tick />
        </button>
      </>
    ) : undefined;

  const mine = {
    open: (id: string) => write(id),
    says: (id: string) => {
      const d = own.decks.find((x) => x.id === id);
      if (d) return <OwnRow deck={d} zh={zh} onEdit={() => write(id)} />;
      return ai.on ? <AiRow zh={zh} onOpen={() => write(id, true)} /> : <span>{zh ? "朋友的名字、公司的人、只有你们懂的梗" : "Friends, people at work, jokes only you get"}</span>;
    },
  };

  const feels = sensors === "on";
  const word3 = pile.current;
  const wordFaces: Face[] = [word, word3[word3.length - 1], word3[word3.length - 2]].filter((w): w is T => !!w).map((t) => ({ k: "word", t }));
  const faces: Face[] =
    phase.k === "up"
      ? [
          feels
            ? { k: "raise", big: zh ? "举到｜额头上" : "Up to your forehead", small: zh ? "屏幕朝外，｜拿稳就开始" : "Screen out. Hold it still to start" }
            : { k: "raise", big: zh ? "举到｜额头上" : "Up to your forehead", small: zh ? "屏幕朝外，｜点一下就开始" : "Screen out, then tap to start" },
          { k: "digit", n: 3 },
          { k: "digit", n: 2 },
        ]
      : phase.k === "count"
        ? [...[3, 2, 1].filter((n) => n <= phase.n).map((n): Face => ({ k: "digit", n })), ...wordFaces].slice(0, 3)
        : wordFaces;

  return (
    <GameShell title={GAME_BY_ID.postit.name} rules={rules} onBack={onBack} penalty={penalty.call} onPenaltyDone={penalty.done} roster={{ turn: phase.k === "two" ? "two" : phase.k === "face" ? face.turn : sided ? (players.find((p) => p.name === cur?.by)?.id ?? cur?.id) : cur?.id, hidden: phase.k === "face" || phase.k === "two" || phase.k === "sides" }} actions={actions} names={losing}>
      <div className={phase.k === "final" ? "pi is-final" : "pi"}>
        {phase.k === "setup" && (
          <>
            <p className="pi-pitch" key={way}>
              {WAYS.find((w) => w.id === way)!.pitch[lang]}
            </p>
            <Shelf decks={decks} value={deck.id} onPick={pickDeck} zh={zh} family={family} day={day} mine={mine} />
          </>
        )}

        {phase.k === "sides" && <Sides teams={sides} players={players} zh={zh} onCross={(id) => setTeams(cross(sides, id))} />}

        {phase.k === "face" && face.body}
        {phase.k === "two" && two.body}

        {phase.k === "ready" && cur && (
          <div className="pass-curtain pi-hand" key={cur.id}>
            <Who color={cur.color} paper={color} className="pi-hand-who side-picture">
              <NoteSays note={null} zh={zh} />
            </Who>
            <p className="pass-lead">
              {resume.current?.i === i
                ? zh
                  ? `还有 ${resume.current.left} 秒，接着来`
                  : `${resume.current.left}s left. Carry on`
                : sided
                  ? zh
                    ? cur.by ? `${cur.name}派出` : "派一个人上来"
                    : cur.by ? `${cur.name} sends` : "Send one up"
                  : zh
                    ? "轮到"
                    : "Up next"}
            </p>
            <p className="pass-name">{cur.by ?? cur.name}</p>
            {way === "mime" && (
              <p className="pi-hush">
                <VolumeX size={18} strokeWidth={2.6} aria-hidden="true" />
                {zh ? (sided ? "队友只能比划，说话就作废" : "大家只能比划，说话就作废") : "Acting only. Talk and it's void"}
              </p>
            )}
            <div className="pi-how">
              <span className="is-ok">
                <ArrowDown size={18} strokeWidth={2.8} aria-hidden="true" />
                {zh ? "低头，猜对" : "Nod: got it"}
              </span>
              <span>
                <ArrowUp size={18} strokeWidth={2.8} aria-hidden="true" />
                {way === "mime" ? (zh ? `仰头，跳过（${PASSES} 次）` : `Tip back: pass (${PASSES})`) : zh ? "仰头，跳过" : "Tip back: pass"}
              </span>
            </div>
            <p className={`hint ${sensors === "none" || sensors === "denied" ? "is-needed" : ""}`}>
              {sensors === "none" || sensors === "denied"
                ? zh
                  ? "这部手机没有动作感应，旁边的人帮你点：下半边猜对，上半边跳过。"
                  : "No motion sensor here. Someone next to you taps: lower half for got it, upper half to pass."
                : zh
                  ? "手机拿来放额头上，屏幕朝外。别偷看。"
                  : "Take the phone, put it on your forehead, screen out. No peeking."}
            </p>
            <FilmSwitch film={film} zh={zh} acting={way === "mime"} />
          </div>
        )}

        {onStage && cur && (
          <HeadsStage
            ref={stage}
            step={phase.k === "up" ? "raise" : phase.k === "count" ? "count" : phase.k === "play" ? "play" : "time"}
            faces={faces}
            paper={color}
            zh={zh}
            who={cur.by ?? cur.name}
            you={!players.length && !sided}
            left={left}
            score={score}
            run={run}
            endsAt={ends.current}
            total={seconds}
            feels={feels}
            paused={paused}
            filming={film.rolling}
            passes={passes}
            nope={nope}
            onRaised={raised}
            onAnswer={answer}
            onFoul={way === "mime" ? foul : undefined}
            onPause={pause}
            onResume={goOn}
            onEnd={finishTurn}
            onLeave={() => {
              film.cancel();
              setPhase({ k: "ready", i });
            }}
          />
        )}

        {phase.k === "done" && cur && (
          <Haul
            key={cur.id}
            who={cur.name}
            turn={myTurn}
            paper={color}
            zh={zh}
            onFlip={(n) => setTurns((t) => ({ ...t, [cur.id]: (t[cur.id] ?? []).map((x, m) => (m === n ? { ...x, ok: !x.ok } : x)) }))}
            film={film.films[cur.id] ? <FilmCard film={film.films[cur.id]} zh={zh} onOpen={() => setWatch(cur.id)} /> : film.cutting === cur.id ? <span className="pi-film is-coming" aria-hidden="true" /> : film.lost === cur.id ? <p className="pi-film-lost">{zh ? "这轮没录上：摄像头可能正被别的 App 用着" : "This turn wasn't filmed: another app may have the camera"}</p> : undefined}
          />
        )}

        {phase.k === "final" && (
          <>
            <h2 className="pl-board-title">{zh ? (sided ? "看哪队头上最高" : "看谁头上最高") : "Tallest pile wins"}</h2>
            <Podium rows={standings} paper={color} zh={zh} onDone={shown} />
            {/* (its place is kept while the piles grow, so nothing moves when it turns up) */}
            <div className={`pi-share ${counted ? "is-in" : ""}`}>
              {filmed[0] && <FilmsButton film={filmed[0]} disabled={!counted} zh={zh} onOpen={() => setWatch(filmed[0].id)} />}
              <Button tone="quiet" icon={Share2} disabled={!counted} onClick={() => (tick(), setPoster(true))}>
                {zh ? "发战报" : "Share the round"}
                <Tick />
              </Button>
            </div>
            <PosterSheet
              open={poster}
              onClose={() => setPoster(false)}
              input={() => ({ lang, rows: standings, paper: color, deck: deck.name, words: units.slice().sort((a, b) => scoreOf(b.id) - scoreOf(a.id)).flatMap((p) => (turns[p.id] ?? []).filter((x) => x.ok).map((x) => x.word)) })}
            />
          </>
        )}
      </div>
      <OwnSheet deck={draft} people={players.map((p) => p.name)} zh={zh} ai={ai} byAi={byAi} onWay={setByAi} family={family} onChange={written} onClose={() => setDraft(null)} />
      <GiftSheet gift={gift} room={own.decks.length < OWN.decks || (!!gift && gift !== "broken" && !!hasIt(own.decks, gift))} zh={zh} onTake={take} onClose={() => setGift(null)} />
      {watch && playable.length > 0 && (
        <Replay
          films={playable}
          first={watch}
          paper={color}
          zh={zh}
          you={!players.length}
          onClose={() => setWatch(null)}
          onDrop={(id) => {
            film.drop(id);
            if (playable.length < 2) setWatch(null);
          }}
        />
      )}
    </GameShell>
  );
}
