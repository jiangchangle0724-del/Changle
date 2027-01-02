import { Layers } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { usePenaltyText, useStore, type Player } from "../store";
import { Deck as CardDeck, shuffle } from "../lib/random";
import { personHue } from "../lib/people";
import { refreshIfQuiet } from "../lib/audio/engine";
import { haptic, sfx } from "../lib/sfx";
import { canSnatch, cardsOf, CUP_ALL, cupNow, fullDeck, hasCup, KING, MANY, perRank, POWER_RANK, ROGUE_MS, ROGUE_NOTES, ruleFor, ruleWords, VARIANTS, whyNote, type Card, type CustomWay, type Power, type Rank, type Rule } from "../data/rogue13";
import { AV_COLORS } from "../account/Avatar";
import { GameShell, usePenalty, useTurnOrder } from "./GameShell";
import { Resume, useKeepProgress } from "./Resume";
import { seatArt, warm, type Mood } from "./rogueArt";
import { BigCard, LANDED_MS, TURN_MS } from "./rogueBig";
import { askOf, canShoot, Opening, releaseShot, SavePhoto, Snapshot, useEye, useViewfinder, Viewfinder, type Shot } from "./rogueCamera";
import { Deck, type DeckHandle, type Spot } from "./rogueDeck";
import { HouseContext } from "./rogueCards";
import { CUP_HOW, cupLine, KingsCup, POUR_MS } from "./rogueCup";
import { Hand, handSpot, type Held } from "./rogueHand";
import { RogueRules, RogueSetup, setupSays, useHouseStorage } from "./rogueHouse";
import { RogueLog, stockOf, type LogLine, type Person } from "./rogueLog";
import { Drinkers } from "./rogueDrinkers";
import { KissMark, useLadyHere } from "./rogueLady";
import { hushLady, ladyHello, warmLady } from "./rogueLadyVoice";
import { Faces, GardenPick, SevensStart } from "./rogueParts";
import { useSoloRound } from "./rogueRound";
import { saySeated, useCountSound } from "./countVoice";
import { CountOff, PeopleGrid, RING_MAX, SeatOffer } from "./rogueSeats";
import { ShakeHint, useShakeToShuffle } from "./rogueShake";
import { useSoloSnatch, warmSnatch } from "./rogueSnatch";
import { cupCall, hostCalls, hostLeft, hostOpens, hostSays, hushHost, useHost, warmHost, type Table } from "./rogueHost";
import { playPower, playSting, stingOf, warmHi } from "./rogueSounds";
import { RoundTable, type TableSeat } from "./rogueTable";
import { Trio } from "./rogueTrio";
import { warmCards } from "./rogueWarm";
import { TimerArc } from "../components/TimerArc";
import type { PenaltyCall } from "../components/PenaltyStamp";
import { UI, type T } from "../i18n";
import { useBackCloses } from "../router";
import { useWakeLock } from "../party/sensors";
import "../styles/rogue-play.css";

/**
 * 流氓十三张 on one phone (Dec 22, made over): everyone sits round the table on the screen in the order
 * they sit in the room, and the table turns to whoever has the phone. A card pulled off the deck comes
 * up big and acts out what it asks; whatever has only one answer happens by itself; picking someone is
 * touching them; and the phone runs the rounds (rogueRound.tsx).
 */

/** What is on: the deck waits, a card is up, the table picks someone (whom a card points at, or who lost). A round has its own state. */
type Phase = "idle" | "up" | "pick" | "loser";

/** How long a button ignores taps after it changed what it does (a quick double tap is ~120–250ms apart). */
const SETTLE_MS = 450;
/** The pile comes back onto the deck, the deck is shuffled, then the next card comes. */
const RIFFLE_MS = 1050;
/** A card with only one answer gives it by itself, this long after it has landed; so does one that asks for somebody. */
const TELL_MS = 2300;
const ASK_MS = 1500;

/** A power being used: the camera opening (`blind`: they'd rather not), the freeze and its photo, or a question put to the table. */
type Using = { power: "camera"; step: "open" | "freeze" | "judge"; blind?: boolean } | { power: "nose"; step: "touch" | "ask" } | { power: "wc"; /** they need to go and haven't got the pass: drink first, or fight for it? */ who?: Player } | { power: "trouble" };

type Kept = {
  cards: number[];
  card: Card | null;
  phase: Phase;
  holders: Partial<Record<Rank, Player>>;
  /** the bathroom pass has been used once this deck */
  wcUsed?: boolean;
  /** 抢票: who has already been after it, and off whom ("p2>p0") */
  tried?: string[];
  /** the camera and the nose go once per card: which ones their holder has used */
  used?: { camera?: boolean; nose?: boolean };
  turn: number;
  /** 牌谱: this deck's cards as they came, with names */
  log?: LogLine[];
  /** this deck's penalties by name, the powers' included */
  tally?: Record<string, number>;
  /** which deck of the night this is, from 1 */
  decks?: number;
  /** last deck's kings, by name: they wear the crown for this one */
  kings?: string[];
  /** 国王杯: how many kings have poured into the cup this deck, one that is up included */
  cup?: number;
  /** 快局: this deck is half of one */
  quick?: boolean;
  /** everyone's colour, by id: it stays theirs when people swap seats */
  colors?: Record<string, number>;
};

/** The cards, in the order a deck keeps them by (its kept places point into this). */
const CARDS = fullDeck();
/** Set once someone has pulled a card on this phone: nobody needs showing again. */
const PULLED_KEY = "changle.rogue.pulled";
/** This phone's tables play with half a deck (快局), until somebody says otherwise. */
const QUICK_KEY = "changle.rogue.quick";
const quickKept = () => {
  try {
    return localStorage.getItem(QUICK_KEY) === "1";
  } catch {
    return false;
  }
};
/** How fast this phone's tables go, once somebody has said (慢慢来: data/rogue13.ts, PACE); by how many they are until then. */
const PACE_KEY = "changle.rogue.pace";
const paceKept = () => {
  try {
    const p = localStorage.getItem(PACE_KEY);
    return p === "slow" || p === "quick" ? p : null;
  } catch {
    return null;
  }
};
/** These people have counted off tonight (报数): nobody asks them again. */
const SEATED_KEY = "changle.rogue.seated";
const TONIGHT_MS = 12 * 60 * 60 * 1000;
const setOf = (people: Player[]) => people.map((p) => p.id).sort().join();
const seatedTonight = (people: Player[]) => {
  try {
    const s = JSON.parse(localStorage.getItem(SEATED_KEY) ?? "null") as { who?: string; at?: number } | null;
    return s?.who === setOf(people) && Date.now() - (s.at ?? 0) < TONIGHT_MS;
  } catch {
    return false;
  }
};
/** A deck shuffled: all of it, or the half a 快局 is played with. */
const deal = (deck: CardDeck<Card>, quick: boolean) => deck.restore(shuffle(cardsOf(quick)));

export function Rogue13({ onBack }: { onBack: () => void }) {
  return (
    <Resume<Kept> game="rogue" version={2}>
      {(saved) => <RogueGame onBack={onBack} saved={saved} />}
    </Resume>
  );
}

function RogueGame({ onBack, saved }: { onBack: () => void; saved: Kept | null }) {
  const { players, setPlayers, ui, tr, lang, sound, family } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const [quick, setQuick] = useState(() => (saved ? !!saved.quick : quickKept()));
  // 慢慢来: nothing goes on by itself, whoever holds the phone says when
  const [pace, setPace] = useState(paceKept);
  const slow = pace ? pace === "slow" : players.length >= MANY;
  const choosePace = (on: boolean) => {
    // (what it would do by itself is no choice: it goes by how many they are again)
    const now = on === players.length >= MANY ? null : on ? "slow" : "quick";
    setPace(now);
    try {
      if (now) localStorage.setItem(PACE_KEY, now);
      else localStorage.removeItem(PACE_KEY);
    } catch {
      /* this time only, then */
    }
  };
  const [firstDeck] = useState(() => {
    const deck = new CardDeck<Card>(CARDS);
    if (saved) deck.restore(saved.cards);
    else deal(deck, quick);
    // (left at the very end of a deck: it comes back there, at its recap, not to a fresh one)
    if (saved && !saved.cards.length) while (deck.remaining) deck.draw();
    return deck;
  });
  const deck = useRef(firstDeck);
  const [card, setCard] = useState<Card | null>(saved?.card ?? null);
  const [phase, setPhase] = useState<Phase>(saved?.phase ?? "idle");
  const [holders, setHolders] = useState<Partial<Record<Rank, Player>>>(saved?.holders ?? {});
  const [wcUsed, setWcUsed] = useState(saved?.wcUsed ?? false);
  const [tried, setTried] = useState<string[]>(saved?.tried ?? []);
  const [used, setUsed] = useState<{ camera?: boolean; nose?: boolean }>(saved?.used ?? {});
  const [remaining, setRemaining] = useState(deck.current.remaining);
  const [log, setLog] = useState<LogLine[]>(saved?.log ?? []);
  const [tally, setTally] = useState<Record<string, number>>(saved?.tally ?? {});
  const [decks, setDecks] = useState(saved?.decks ?? 1);
  const [kings, setKings] = useState<string[]>(saved?.kings ?? []);
  const [cup, setCup] = useState(saved?.cup ?? 0);
  const [colors] = useState<Record<string, number>>(() => saved?.colors ?? Object.fromEntries(players.map((p, i) => [p.id, personHue(i)])));
  const [logOpen, setLogOpen] = useState(false);
  // (the kept places change exactly when the count does)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stock = useMemo(() => stockOf(deck.current.keep().map((i) => CARDS[i].rank)), [remaining]);
  const turn = useTurnOrder(saved?.turn ?? 0);
  const penalty = usePenalty();
  // the stamp on screen ends the turn (a card's penalty), or not (a power's: whatever was up stays)
  const [turnStamp, setTurnStamp] = useState(false);
  const [played, setPlayed] = useState(!!saved);
  // a king has just poured: the table watches the cup rise before the next player is up
  const [pouring, setPouring] = useState(false);
  // A stamp that ends the turn has already counted: pick up at the next draw without paying twice.
  const ending = (!!penalty.call && turnStamp) || pouring;
  useKeepProgress<Kept>(
    { cards: deck.current.keep(), card: ending ? null : card, phase: ending ? "idle" : phase, holders, wcUsed, tried, used, turn: ending ? (turn.index + 1) % Math.max(1, players.length) : turn.index, log, tally, decks, kings, cup, quick, colors },
    played,
  );

  // 每张牌可换玩法: the table's house rules, kept on this phone between games
  const [house, setHouse] = useHouseStorage();
  const rule = card ? ruleFor(card.rank, house) : null;
  const words = rule ? ruleWords(rule, custom) : null;
  const me = turn.current;

  useWakeLock(true);
  // the pictures this deck can turn up, and 小姐's voice, before they are needed
  useEffect(() => {
    warmHi();
    warmCards(house);
  }, [house]);
  useEffect(() => {
    if (sound) warmLady(lang, "hi");
  }, [sound, lang]);
  // the host's voice, only with the sound on (rogueHost.ts); a table that has just sat down is welcomed
  const host = useHost();
  const table: Table = { lang, custom };
  useEffect(() => {
    if (sound && host) warmHost(table, house);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sound, host, lang, custom, house]);
  const untouched = useRef(!saved);
  useEffect(() => {
    if (untouched.current && sound) hostOpens(table, () => untouched.current);
    return hushHost;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const cupOut = hasCup(house);
  useEffect(() => Object.values(colors).forEach((c) => (["idle", "wow", "drink", "cheer", ...(cupOut ? ["cup"] : [])] as Mood[]).forEach((m) => warm(seatArt(c, m)))), [colors, cupOut]);

  // The bottom button changes what it does as the screen moves on without moving from under the thumb,
  // so the second half of a quick double tap lands on the new button. That tap is the same tap.
  const changedAt = useRef(0);
  const moveOn = () => {
    changedAt.current = performance.now();
  };
  const tooSoon = () => performance.now() - changedAt.current < SETTLE_MS;

  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);
  const later = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  /* ---------------- faces: for as long as something is happening to someone ---------------- */
  const [moods, setMoods] = useState<Record<string, Mood | undefined>>({});
  const feel = useCallback((ids: string[], mood: Mood, ms: number) => {
    setMoods((m) => ({ ...m, ...Object.fromEntries(ids.map((id) => [id, mood])) }));
    timers.current.push(window.setTimeout(() => setMoods((m) => Object.fromEntries(Object.entries(m).filter(([id, v]) => !(ids.includes(id) && v === mood)))), ms));
  }, []);

  /* ---------------- drawing ---------------- */
  const root = useRef<HTMLDivElement>(null);
  const hand = useRef<HTMLDivElement>(null);
  const top = useRef<DeckHandle>(null);
  const [from, setFrom] = useState<Spot | null>(null);
  const [goesTo, setGoesTo] = useState<"pile" | "hand">("pile");
  const [shuffling, setShuffling] = useState(false);
  const [coach, setCoach] = useState(() => {
    try {
      return !localStorage.getItem(PULLED_KEY);
    } catch {
      return false;
    }
  });

  /** A new deck: the kept cards are back in it, and whoever the last one landed on most is its king. */
  const freshDeck = () => {
    deal(deck.current, quick);
    const most = Math.max(0, ...players.map((p) => tally[p.name] ?? 0));
    setKings(most ? players.filter((p) => tally[p.name] === most).map((p) => p.name) : []);
    setHolders({});
    setWcUsed(false);
    setTried([]);
    setUsed({});
    setTally({});
    setLog([]);
    setCup(0);
    setDecks((d) => d + 1);
    setRemaining(deck.current.remaining);
  };

  /** 快局 or a whole deck, before its first card: this one is dealt again, and the phone remembers for next time. */
  const resize = (half: boolean) => {
    setQuick(half);
    deal(deck.current, half);
    setRemaining(deck.current.remaining);
    if (sound) sfx.cardSlide();
    try {
      if (half) localStorage.setItem(QUICK_KEY, "1");
      else localStorage.removeItem(QUICK_KEY);
    } catch {
      /* this time only, then */
    }
  };

  /** The next card: off the deck, turned over on its way up. */
  const turnOver = () => {
    const { card: c } = deck.current.draw();
    setRemaining(deck.current.remaining);
    setCard(c);
    setPhase("up");
    setGoesTo("pile");
    setLog((l) => [...l, { rank: c.rank, suit: c.suit, by: me?.name ?? "", hit: [] }]);
    const r = ruleFor(c.rank, house);
    // (a king pours, unless it is the deck's last)
    const more = deck.current.keep().filter((i) => CARDS[i].rank === "K").length;
    if (r.kind === "cup" && more) setCup((n) => n + 1);
    const sting = stingOf(r);
    if (sound) window.setTimeout(() => sfx.flip(), 120);
    // its moment, as it lands: a power's own cue, or its kind's sting and buzz
    window.setTimeout(() => {
      if (sting) playSting(sting);
      else {
        haptic([12, 30, 12]);
        if (sound && r.power && r.power !== "buddy") playPower(r.power);
      }
      // (she speaks for herself, and he waits until she has)
      if (sound) hostCalls(r, table, cupCall(more, cup), r.power === "buddy" ? ladyHello(table) : undefined);
    }, TURN_MS);
  };

  const draw = (spot: Spot | null) => {
    // one card at a time
    if (card || shuffling || pouring || round.round) return;
    moveOn();
    untouched.current = false;
    hushHost();
    hushLady();
    setPlayed(true);
    if (coach) {
      setCoach(false);
      try {
        localStorage.setItem(PULLED_KEY, "1");
      } catch {
        /* shown again next time, then */
      }
    }
    if (deck.current.remaining > 0) {
      setFrom(spot);
      turnOver();
      return;
    }
    // the deck has run out: the pile comes back and is shuffled; the first card of the next one is for whoever is up to pull
    setLogOpen(false);
    setShuffling(true);
    if (sound) sfx.shuffle();
    later(RIFFLE_MS, () => {
      setShuffling(false);
      freshDeck();
      if (sound) hostSays("fresh", table);
    });
  };

  const endTurn = () => {
    moveOn();
    setCard(null);
    setPhase("idle");
    turn.next();
    // (an iPhone can lose its sound to somebody's notification and not say so, and this table is never quiet for long)
    if (sound) void refreshIfQuiet();
  };

  const byId = (id: string) => players.find((p) => p.id === id);
  const colorOf = (id: string) => colors[id] ?? personHue(Math.max(0, players.findIndex((p) => p.id === id)));
  /** Someone's name in their 团子's colour. */
  const name = (p?: Player | null) => (p ? <b style={{ color: AV_COLORS[colorOf(p.id)] }}>{p.name}</b> : null);

  /* ---------------- the powers out on the table ---------------- */
  /** The card's rank, its keeper, the power. */
  const held = useMemo(
    () =>
      (Object.entries(holders) as [Rank, Player][])
        .filter(([rank, p]) => p && ruleFor(rank, house).power)
        .map(([rank, p]) => [rank, p, ruleFor(rank, house).power!] as [Rank, Player, Power]),
    [holders, house],
  );
  const holderOf = (power: Power) => held.find(([, , p]) => p === power)?.[1];
  const buddy = holderOf("buddy");
  const camera = holderOf("camera");
  const nose = holderOf("nose");
  const wcHolder = holderOf("wc");
  const trouble = holderOf("trouble");

  /**
   * 陪酒 is 小姐 (rogueLady.tsx): whoever drew the 2, and nobody else (Steve, 12-26: 只有抽到牌的玩家可以当小姐).
   * On a stamp of somebody else's there is a button to have them over: they come on as her, and drink along.
   */
  const hostess = family ? null : (buddy ?? null);
  // (everyone drinking already has them in it)
  const comesTo = (call: PenaltyCall | null) => !!call && !!buddy && call.kind !== "safe" && call.kind !== "everyone" && !call.who.includes(buddy.name);
  const lady = useLadyHere(penalty.call, custom, hostess?.name ?? null, comesTo(penalty.call));
  const came = useRef(false);
  useEffect(() => {
    if (lady.now) came.current = true;
  }, [lady.now]);
  /** the stamp's line as the card has it, before anything is said of the buddy */
  const [own, setOwn] = useState<string | undefined>(undefined);
  const noted = (first: string | undefined, then: string) => (first ? `${first} · ${then}` : then);
  /** What the stamp says of whoever drinks along: how to call them, and (`now`) that they have come. */
  const along = (who: string, now = false) => {
    const does = custom ? (zh ? "陪着受罚" : "takes it with you") : zh ? "陪着喝" : "drinks with you";
    if (now) return `${who} ${does}`;
    if (hostess) return zh ? `点“小姐”，${who} 来${does}` : `Tap Hostess and ${who} ${does}`;
    // (a family's table has no 小姐: it is said out loud)
    return zh ? `喊一声“${custom ? "陪罚" : "陪酒"}”，${who} ${does}` : `Shout “buddy!” and ${who} ${does}`;
  };
  const punish = (call: PenaltyCall, endsTurn: boolean) => {
    const withBuddy = comesTo(call) ? buddy : undefined;
    came.current = false;
    setOwn(call.note);
    setTurnStamp(endsTurn);
    // the card's own penalty goes on its line of the log (a power's lands during another card: it stays off); every one counts in the deck's tally
    const hit = call.kind === "everyone" && !call.who.length ? players.map((p) => p.name) : call.who;
    if (endsTurn && call.kind !== "safe") setLog((l) => (l.length ? [...l.slice(0, -1), { ...l[l.length - 1], hit: [...l[l.length - 1].hit, ...hit] }] : l));
    if (call.kind !== "safe")
      setTally((t) => {
        const n = { ...t };
        for (const w of hit) n[w] = (n[w] ?? 0) + (call.times ?? 1);
        return n;
      });
    const ids = players.filter((p) => hit.includes(p.name)).map((p) => p.id);
    feel(ids, "wow", 900);
    penalty.show(withBuddy ? { ...call, note: noted(call.note, along(withBuddy.name)) } : call, () => {
      if (!custom) feel(ids, call.kind === "full" && cupOut ? "cup" : "drink", 2600);
      if (!custom && withBuddy && came.current) feel([withBuddy.id], "drink", 2600);
      if (endsTurn) endTurn();
    });
  };

  /** Who a card with only one answer lands on. */
  const answer = (r: Rule | null): PenaltyCall | null => {
    if (!r || !me) return null;
    const note = tr(whyNote(r, me.name) ?? ruleWords(r, custom).title);
    switch (r.kind) {
      case "self-sip":
        return { who: [me.name], kind: "sip", note };
      case "self-full":
        return { who: [me.name], kind: "full", note };
      case "left":
        return { who: [turn.left.name], kind: "sip", note };
      case "right":
        return { who: [turn.right.name], kind: "sip", note };
      case "sides":
        return { who: [...new Set([turn.left.name, turn.right.name])], kind: "sip", note };
      case "all":
        return { who: [], kind: "everyone", note };
      // the deck's last king has the whole cup, or the table's own penalty as often as it was saved up; the ones before it only pour
      case "cup":
        return stock[KING] ? null : { who: [me.name], kind: "full", note: cup ? tr(custom ? ROGUE_NOTES.cupCustom : ROGUE_NOTES.cup) : note, times: custom && cup > 1 ? cup : undefined };
      default:
        return null;
    }
  };
  const told = answer(rule);
  const pours = rule?.kind === "cup" && !told;

  const round = useSoloRound(players, turn.index, name, (who, note) => punish({ who: who.map((p) => p.name), kind: "sip", note: tr(note) }, true), slow);

  /** The card's button (or its clock): what comes next. */
  const go = (byHand = true) => {
    if (!rule || !card || !words || phase !== "up" || penalty.call) return;
    moveOn();
    // (tapped through: they know this one. A card being kept is still explained to the others)
    if (byHand && rule.kind !== "hold") hushHost();
    if (told) {
      setCard(null);
      punish(told, true);
      return;
    }
    if (pours) {
      setCard(null);
      setPouring(true);
      feel([me.id], "cheer", 1500);
      later(POUR_MS, () => {
        setPouring(false);
        endTurn();
      });
      return;
    }
    if (rule.kind === "pick" || rule.kind === "judge") {
      setCard(null);
      setPhase(rule.kind === "pick" ? "pick" : "loser");
      return;
    }
    if (rule.kind === "hold") {
      setHolders((h) => ({ ...h, [card.rank]: me }));
      // a new pass is good for one more visit; a new camera or nose for one more call
      if (rule.power === "wc") {
        setWcUsed(false);
        setTried([]);
      }
      if (rule.power === "camera" || rule.power === "nose") setUsed((u) => ({ ...u, [rule.power!]: undefined }));
      setGoesTo("hand");
      feel([me.id], "cheer", 1500);
      endTurn();
    }
  };
  /** A round starts: the card goes to the pile, and the table is where it is played. */
  const play = (start: () => void) => {
    if (tooSoon()) return;
    moveOn();
    hushHost();
    setCard(null);
    start();
  };

  /** 随便点一个: the light runs round the table and stops on somebody. */
  const [lot, setLot] = useState<string | null>(null);
  const anyone = () => {
    if (lot || !me) return;
    const others = players.filter((p) => p.id !== me.id);
    const at = Math.floor(Math.random() * others.length);
    const steps = others.length * (others.length > 5 ? 1 : 2) + at + 1;
    moveOn();
    let t = 0;
    for (let i = 0; i < steps; i++) {
      // it slows down as it comes to a stop
      const left = steps - i;
      later(t, () => {
        setLot(others[i % others.length].id);
        haptic(6);
        if (sound) sfx.woodblock(left < 3 ? 1.35 : 1, 0.7);
      });
      t += left > 6 ? 70 : 70 + (7 - left) * 42;
    }
    later(t + 420, () => {
      setLot(null);
      picked(others[at].id);
    });
  };
  /** Somebody was touched (or the light stopped on them): the card's own penalty lands. */
  const picked = (id: string) => {
    const p = byId(id);
    const last = log[log.length - 1];
    if (!p || !last) return;
    const r = ruleFor(last.rank, house);
    punish({ who: [p.name], kind: "sip", note: tr(whyNote(r, me?.name ?? "") ?? ruleWords(r, custom).title) }, true);
  };

  // a card with one answer gives it, and one that asks for somebody asks, by themselves; a tap is sooner. Not while a sheet covers it,
  // and not at a table that takes its time: there it waits to be read out
  const auto = !slow && phase === "up" && !!card && !penalty.call && (told || pours ? TELL_MS : rule?.kind === "pick" ? ASK_MS : 0);
  const goRef = useRef(go);
  goRef.current = go;
  useEffect(() => {
    if (!auto) return;
    let id = window.setTimeout(function fire() {
      const words = told || pours ? hostLeft() : 0;
      if (document.querySelector('[role="dialog"]')) id = window.setTimeout(fire, 500);
      // (the host is on his last word: the stamp waits for it)
      else if (words > 80 && words < 1200) id = window.setTimeout(fire, words);
      else goRef.current(false);
    }, LANDED_MS + auto);
    return () => window.clearTimeout(id);
  }, [auto, card]);

  /* ---------------- the powers, used from the one phone ---------------- */
  const [using, setUsing] = useState<Using | null>(null);
  const [flash, setFlash] = useState(0);
  const [gone, setGone] = useState<string | null>(null);
  // the phone's back button puts a power away, like a sheet
  useBackCloses(!!using, () => setUsing(null));

  /* 抢票 (rogueSnatch.tsx): somebody without the bathroom pass takes on whoever has it, the phone between the two of them */
  const risky = canSnatch(house) && !!wcHolder && !wcUsed;
  /** everyone gets one try at each of its holders */
  const mayTake = (p: Player) => risky && p.id !== wcHolder!.id && !tried.includes(`${p.id}>${wcHolder!.id}`);
  const snatch = useSoloSnatch(colorOf, ({ taker, holder, winner, loser, why }) => {
    setTried((t) => [...t, `${taker.id}>${holder.id}`]);
    setHolders((h) => ({ ...h, [POWER_RANK.wc]: winner }));
    feel([winner.id], "cheer", 2400);
    if (why === "slow" || why === "early") powerPenalty(loser, why === "early" ? ROGUE_NOTES.snatchEarly : ROGUE_NOTES.snatchSlow);
  });
  useBackCloses(snatch.on, snatch.cancel);
  useEffect(() => {
    if (risky) warmSnatch(players.map((p) => colorOf(p.id)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [risky]);
  const busy = !!using || snatch.on || !!card || !!round.round || !!penalty.call || shuffling || pouring;

  // the camera card takes a real photo (rogueCamera.tsx): the phone's camera opens, the table freezes, the shutter goes at the end of it
  const filming = using?.power === "camera" && using.step !== "judge" && !using.blind;
  const vf = useViewfinder(filming);
  const eye = useEye(vf, filming && using.step === "freeze" && vf.status === "on");
  const opening = using?.power === "camera" && using.step === "open";
  useEffect(() => {
    // (it opens, it can't, or it needn't: now they freeze, and not while the phone is still asking)
    if (!opening || (filming && canShoot() && vf.status !== "on" && vf.status !== "failed")) return;
    setUsed((u) => ({ ...u, camera: true }));
    setUsing((u) => (u?.power === "camera" ? { ...u, step: "freeze" } : u));
    if (sound) hostSays("freeze", table);
    haptic(30);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opening, filming, vf.status]);
  const [shot, setShot] = useState<Shot | null>(null);
  const shotRef = useRef<Shot | null>(null);
  shotRef.current = shot;
  useEffect(() => () => releaseShot(shotRef.current), []);
  /** The freeze is over: the shutter (the still, if the camera is on), and the holder looks at the photo. */
  const shoot = async () => {
    const spots = eye();
    const taken = await vf.snap();
    setFlash(Date.now());
    if (sound) playPower("camera");
    haptic(30);
    setShot((old) => {
      releaseShot(old);
      return taken && { ...taken, spots };
    });
    setUsing((u) => (u?.power === "camera" ? { power: "camera", step: "judge" } : u));
  };
  /** A held card is tapped, by whoever holds the phone. */
  const use = (power: Power) => {
    if (busy) return;
    if (power === "camera" && !used.camera) {
      setUsing({ power: "camera", step: "open" });
      haptic(12);
    } else if (power === "nose" && !used.nose) {
      setUsed((u) => ({ ...u, nose: true }));
      setUsing({ power: "nose", step: "touch" });
      feel(players.map((p) => p.id), "nose", 2300);
      if (sound) {
        playPower("nose", 0.6);
        hostSays("noses", table);
      }
      haptic([20, 40, 20]);
      later(2000, () => setUsing((u) => (u?.power === "nose" ? { power: "nose", step: "ask" } : u)));
    } else if (power === "wc") setUsing({ power: "wc" });
    else if (power === "trouble") setUsing({ power: "trouble" });
  };
  /** Someone picked on a power's question: the question goes, the stamp lands. */
  const powerPenalty = (p: Player, note: T) => {
    setUsing(null);
    punish({ who: [p.name], kind: "sip", note: tr(note) }, false);
  };
  const asked = (p: Player) => {
    if (using?.power === "nose") powerPenalty(p, ROGUE_NOTES.noseSlow);
    else if (using?.power === "trouble") {
      if (sound) playPower("trouble");
      powerPenalty(p, ruleFor(POWER_RANK.trouble, house).note ?? ROGUE_NOTES.trouble);
    } else if (using?.power === "wc") {
      if (wcHolder && p.id === wcHolder.id && !wcUsed) {
        setWcUsed(true);
        setUsing(null);
        setGone(p.name);
        later(2600, () => setGone(null));
        if (sound) playPower("wc");
        feel([p.id], "cheer", 2400);
      } else if (mayTake(p)) {
        haptic(10);
        setUsing({ power: "wc", who: p });
      } else drinksFirst(p);
    }
  };
  /** No pass: a penalty, and then they may go. */
  const drinksFirst = (p: Player) => powerPenalty(p, custom ? ROGUE_NOTES.wcCustom : ROGUE_NOTES.wc);
  const goAfter = (p: Player) => {
    if (!mayTake(p)) return;
    setUsing(null);
    snatch.start(p, wcHolder!);
  };

  /* ---------------- what the table shows ---------------- */
  const powersKey = held.map(([r, p]) => `${r}${p.id}`).join() + wcUsed + used.camera + used.nose;
  const seats: TableSeat[] = useMemo(
    () =>
      players.map((p, i) => ({
        id: p.id,
        name: p.name,
        color: colors[p.id] ?? personHue(i),
        crown: kings.includes(p.name),
        drinks: tally[p.name] ?? 0,
        powers: held.filter(([, h]) => h.id === p.id).map(([rank, , power]) => ({ rank, power, used: power === "wc" ? wcUsed : power === "camera" || power === "nose" ? !!used[power] : false })),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [players, tally, powersKey, kings],
  );

  /* ---------------- before a deck's first card: who sits where (报数, countOff.tsx) ---------------- */
  // the phone goes round the room, and so does the turn: the order they were typed in gives way to the one they sit in
  const mayCount = !log.length && remaining > 0 && !card && players.length > 2 && !shuffling;
  const [counted, setCounted] = useState<string[] | null>(null);
  // (somebody who has come since is not in it: they are all asked again)
  const who = setOf(players);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const inSeats = useMemo(() => seatedTonight(players), [who, counted]);
  useCountSound(counted, sound, lang);
  const sit = (order: string[]) => {
    setCounted(null);
    if (sound) saySeated(lang);
    setPlayers((people) => [...order.map((id) => people.find((p) => p.id === id)).filter((p): p is Player => !!p), ...people.filter((p) => !order.includes(p.id))]);
    // (the very first card is the first one's; after it the game goes on with whoever was next, wherever they sit)
    const after = [...order, ...players.map((p) => p.id).filter((id) => !order.includes(id))];
    turn.setIndex((decks > 1 || log.length) && me ? Math.max(0, after.indexOf(me.id)) : 0);
    try {
      localStorage.setItem(SEATED_KEY, JSON.stringify({ who, at: Date.now() }));
    } catch {
      /* asked again next time, then */
    }
  };
  // (once the game is on, it starts from whoever's turn it is: it stays theirs)
  const startCount = () => setCounted((decks > 1 || log.length) && me ? [me.id] : []);
  const count = (id: string) => {
    const now = [...(counted ?? []), id];
    // (whoever is left at the end has only one place to sit)
    if (now.length >= players.length - 1) sit([...now, ...players.map((p) => p.id).filter((x) => !now.includes(x))]);
    else setCounted(now);
  };
  // the phone's back button calls it off
  useBackCloses(!!counted, () => setCounted(null));
  const everyone = players.map((p) => p.id);

  let pick: string[] | null = null;
  let onPick: ((id: string) => void) | undefined;
  let pickWord: string | undefined;
  let say: ReactNode;
  let actions: ReactNode = undefined;
  const pay = custom ? (zh ? "受罚" : "pays") : zh ? "喝" : "drinks";

  if (round.view) {
    pick = round.view.pick;
    onPick = round.view.onPick;
    say = round.view.say;
    actions = round.view.actions ?? undefined;
  } else if (using && using.power !== "camera") {
    if (using.power === "nose" && nose) {
      say = using.step === "touch" ? (zh ? <>摸鼻子！</> : <>Noses!</>) : zh ? <>谁最后摸到？</> : <>Who was last?</>;
      if (using.step === "ask") {
        pick = everyone.filter((id) => id !== nose.id);
        actions = quiet(zh ? "都挺快，算了" : "All quick enough", () => setUsing(null));
      } else actions = <p className="rg-tip">{zh ? `最后一个摸到的${pay}` : `The last one ${pay}`}</p>;
    } else if (using.power === "wc") {
      const { who } = using;
      pick = everyone;
      say = !who ? (zh ? <>谁要上厕所？</> : <>Who needs the bathroom?</>) : zh ? <>{name(who)} 没票，{custom ? "受罚" : "喝"}还是抢？</> : <>No pass, {name(who)}. {custom ? "Pay" : "Drink"} or fight?</>;
      actions = (
        <>
          {quiet(zh ? "不去了" : "Never mind", () => setUsing(null), !!who)}
          {who && (
            <>
              <button type="button" className="btn btn-lg btn-penalty rg-fault" onClick={() => drinksFirst(who)}>
                {custom ? (zh ? "先受罚" : "Pay first") : zh ? "先喝" : "Drink first"}
              </button>
              <button type="button" className="btn btn-lg btn-gold rg-fault" onClick={() => goAfter(who)}>
                {zh ? "抢票" : "Fight for it"}
              </button>
            </>
          )}
        </>
      );
    } else if (using.power === "trouble" && trouble) {
      const cousin = ruleFor(POWER_RANK.trouble, house).id;
      say = zh ? <>{cousin === "rulemaker" ? "谁犯规了？" : cousin === "question" ? "谁答了？" : "谁接话了？"}</> : <>{cousin === "rulemaker" ? "Who broke it?" : "Who answered?"}</>;
      pick = everyone.filter((id) => id !== trouble.id);
      actions = quiet(zh ? "没人" : "Nobody did", () => setUsing(null));
    }
    onPick = (id) => {
      const p = byId(id);
      if (p) asked(p);
    };
    pickWord = using.power === "wc" ? (zh ? "要上厕所" : "needs to go") : zh ? `他${pay}` : pay;
  } else if (phase === "pick" || phase === "loser") {
    pick = phase === "pick" ? everyone.filter((id) => id !== me?.id) : everyone;
    if (lot) pick = [lot];
    else onPick = picked;
    pickWord = zh ? `他${pay}` : pay;
    say = phase === "pick" ? zh ? <>{name(me)}，点谁{pay}？</> : <>{name(me)}, who {pay}?</> : zh ? <>点一下输的人</> : <>Tap whoever lost</>;
    actions =
      phase === "loser"
        ? quiet(zh ? "没人输，下一位" : "Nobody lost. Next", () => !tooSoon() && endTurn())
        : quiet(zh ? "拿不定？随便点一个" : "Can't decide? Pick for me", () => !tooSoon() && anyone());
  } else if (phase === "up" && card && rule) {
    say = zh ? <>{name(me)} 抽到</> : <>{name(me)} drew</>;
    if (rule.kind === "group" && rule.play === "garden")
      actions = <GardenPick onPick={(kind) => play(() => round.startGarden(kind))} />;
    else if (rule.kind === "group" && rule.play === "sevens") actions = <SevensStart onStart={(n) => play(() => round.startSevens(n))} />;
    else if (rule.kind === "group")
      actions = (
        <button type="button" className="btn btn-primary btn-lg" onClick={() => play(round.startGrab)}>
          {zh ? "手机放中间，开抢" : "Phone in the middle. Go"}
        </button>
      );
    else
      actions = (
        <button type="button" className={`btn btn-lg ${rule.kind === "hold" || rule.kind === "judge" || pours ? "btn-primary" : "btn-penalty"} ${auto ? "rg-auto" : ""}`} style={auto ? ({ "--auto": `${LANDED_MS + auto}ms` } as CSSProperties) : undefined} onClick={() => !tooSoon() && go()}>
          {told
            ? told.kind === "everyone"
              ? custom
                ? ui("everyone")
                : ui("everyoneDrinks")
              : zh
                ? `${told.who.join("、")} ${custom ? (told.times ? `受罚 ${told.times} 次` : "受罚") : told.kind === "full" ? (rule.kind === "cup" && cup ? "整杯喝掉" : "干一杯") : "喝一口"}`
                : `${told.who.join(" & ")} ${custom ? (told.times ? `takes all ${told.times}` : "pay up") : told.who.length > 1 ? "drink" : told.kind === "full" ? "finishes it" : "drinks"}`
            : pours
              ? custom
                ? zh
                  ? "攒好了"
                  : "It's in"
                : zh
                  ? "倒好了"
                  : "Poured"
              : rule.kind === "pick"
              ? ui("pickOne")
              : rule.kind === "judge"
                ? zh
                  ? "玩完了，点输的人"
                  : "Played it. Who lost?"
                : zh
                  ? "收下"
                  : "Keep it"}
        </button>
      );
  } else if (pouring) {
    const left = stock[KING];
    say = custom ? zh ? <>杯子里攒了 {cup} 次</> : <>{cup} saved up in the cup</> : zh ? <>{name(me)} 倒进去了</> : <>{name(me)} poured some in</>;
    actions = <p className="rg-tip">{zh ? (left > 1 ? `还有 ${left} 张 K` : custom ? "下一张 K 全包了" : "下一张 K 全喝掉") : left > 1 ? `${left} kings to go` : custom ? "The next king pays them all" : "The next king drinks it all"}</p>;
  } else {
    say = gone ? zh ? <>{gone} 用掉了 WC 票，去吧</> : <>{gone} used the pass. Go ahead</> : zh ? <>轮到 {name(me)}</> : <>{name(me)}&rsquo;s turn</>;
    actions = (
      <button type="button" className="btn btn-primary btn-lg" onClick={() => !tooSoon() && top.current?.take()} disabled={shuffling}>
        {shuffling ? (zh ? "洗牌中" : "Shuffling") : remaining === 0 ? (zh ? "洗牌，下一副" : "Shuffle, next deck") : zh ? "抽牌" : "Draw"}
      </button>
    );
  }

  // 上家, 下家: the card says who that is
  const line: ReactNode =
    rule && me && turn.left && turn.right && (rule.kind === "left" || rule.kind === "right" || rule.kind === "sides")
      ? <Trio trio={{ before: turn.left.id, drawer: me.id, after: turn.right.id, hit: rule.kind === "left" ? "before" : rule.kind === "right" ? "after" : "both" }} nameOf={(id) => byId(id)?.name ?? ""} colorOf={colorOf} />
      : rule?.kind === "cup" && me
        ? cupLine(zh, custom, stock[KING], told ? cup : cup - 1, me.name)
        : undefined;

  /* ---------------- the rules sheet, the log ---------------- */
  /** A rank switches its way of playing: a held card of its old power goes back in the deck (the classic way leaves no entry). */
  const pickWay = (rank: Rank, id: string) => {
    if (card?.rank === rank) return;
    const was = ruleFor(rank, house);
    const now = ruleFor(rank, { [rank]: id });
    if (was.power && was.power !== now.power) setHolders((h) => (h[rank] ? { ...h, [rank]: undefined } : h));
    // (the king's cup starts, and stops, empty)
    if (rank === "K") setCup(0);
    setHouse((h) => {
      const n = { ...h };
      if (now.id === VARIANTS[rank][0].id) delete n[rank];
      else n[rank] = id;
      return n;
    });
  };
  /** A way of the table's own for a rank (the same housekeeping as a pick). */
  const writeWay = (rank: Rank, way: CustomWay) => {
    const was = ruleFor(rank, house);
    if (was.power) setHolders((h) => (h[rank] ? { ...h, [rank]: undefined } : h));
    if (rank === "K") setCup(0);
    setHouse((h) => ({ ...h, [rank]: way }));
  };
  // (somebody came, or moved: they count off again, between two cards)
  const between = !card && phase === "idle" && !using && !penalty.call && !round.round && !shuffling && !counted && remaining > 0;
  const rules = (close?: () => void) => (
    <RogueRules
      house={house}
      onPick={pickWay}
      onWrite={writeWay}
      locked={card?.rank ?? null}
      how={howOnOnePhone}
      slow={slow}
      onPace={choosePace}
      onCount={
        close && players.length > 2
          ? between
            ? () => {
                close();
                startCount();
              }
            : null
          : undefined
      }
    />
  );

  // the cards lying on the pile: every one dealt from this deck but the one that is up and those being kept
  const keptAt = new Set(held.map(([rank]) => log.map((l) => l.rank).lastIndexOf(rank)));
  const pile = shuffling ? [] : (card ? log.slice(0, -1) : log).filter((_, i) => !keptAt.has(i));
  // the deck has run out: the sheet opens by itself as this deck's recap, and can deal the next
  const out = remaining === 0 && !card && phase === "idle" && !shuffling && !penalty.call && !round.round;
  useEffect(() => setLogOpen(out), [out]);
  // (the log's lines carry names)
  const people: Person[] = useMemo(() => players.map((p) => ({ id: p.name, name: p.name, color: colors[p.id] ?? 0, n: tally[p.name] ?? 0 })), [players, tally, colors]);
  const shake = useShakeToShuffle(out, () => draw(null));
  useEffect(() => {
    if (out && sound && !untouched.current) hostSays("out", table, 0.35);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [out]);

  const cards: Held[] = held.map(([rank, p, power]) => {
    const spent = power === "wc" ? wcUsed : power === "camera" || power === "nose" ? !!used[power] : false;
    const action =
      power === "camera" ? (zh ? "拍照" : "Shoot") : power === "nose" ? (zh ? "喊摸鼻子" : "Call it") : power === "wc" ? (zh ? "上厕所" : "WC") : power === "trouble" ? tr(ruleFor(rank, house).action ?? { zh: "谁接话了", en: "Got one" }) : undefined;
    const live = power !== "buddy" && !(spent && power !== "wc");
    return { power, rank, who: p.name, color: colorOf(p.id), used: spent, risky: power === "wc" && risky, action: live ? action : power === "buddy" ? (zh ? (custom ? "陪着罚" : "陪着喝") : "Buddy") : undefined, onTap: live ? () => use(power) : undefined, disabled: busy };
  });

  /** Whoever is to be picked stands in a grid (in the order they sit, from the next one on), once there are too many round the table. */
  const grid = players.length > RING_MAX && !!pick && (!!onPick || !!lot);
  const race = round.round?.play === "grab";
  const roundFrom = [...seats.slice(turn.index + 1), ...seats.slice(0, turn.index + 1)];
  const victims = penalty.call ? players.filter((p) => (penalty.call!.who.length ? penalty.call!.who.includes(p.name) : true)) : [];
  const big_ = card && phase === "up" ? { ...card, key: `${decks}-${remaining}` } : null;
  // before a deck's first card, how the kings play is one line above the button
  const fresh = !log.length && remaining > 0 && !card && !shuffling;

  return (
    <HouseContext.Provider value={house}>
      <GameShell
        title={UI.gameRogue}
        rules={rules}
        onBack={onBack}
        penalty={penalty.call}
        onPenaltyDone={penalty.done}
        roster={{ turn: me?.id, hidden: true }}
        actions={counted ? undefined : actions}
        figure={
          victims.length ? (
            <>
              <Drinkers colors={victims.map((p) => colorOf(p.id))} mood={lady.now?.talking ? "cheer" : custom ? "wow" : penalty.call?.kind === "full" && cupOut ? "cup" : "drink"} />
              {lady.now?.kissed && <KissMark />}
            </>
          ) : undefined
        }
        company={lady.company && { ...lady.company, note: lady.now && hostess ? noted(own, along(hostess.name, true)) : undefined }}
        setup={fresh && !counted ? { says: setupSays(house, zh, quick, slow), children: <RogueSetup house={house} onPick={pickWay} quick={quick} onQuick={resize} slow={slow} onPace={choosePace} rules={rules()} /> } : undefined}
        doneWord={slow && turnStamp && turn.right ? (zh ? `${custom ? "罚" : "喝"}完了，轮到 ${turn.right.name}` : `Done. ${turn.right.name} is up`) : undefined}
      >
        <div ref={root} className={`rgp ${big_ ? "is-up" : ""} ${round.round ? "is-round" : ""}`}>
          <div className="rgp-bar" inert={!!counted}>
            <p className="rgp-say" role="status" key={big_ ? "up" : `${phase}${me?.id}${using?.power ?? ""}${round.view?.turn ?? ""}`}>
              {say}
              {/* (with many of them, whoever is next wants to know) */}
              {slow && !out && turn.right && players.length > 2 && !round.round && !using && phase === "idle" && !card && <small>{zh ? `下一个 ${turn.right.name}` : `Next: ${turn.right.name}`}</small>}
            </p>
            {!round.round && (
              <button type="button" className="rgp-left tabular" onClick={() => setLogOpen(true)} aria-label={zh ? `牌谱，还剩 ${remaining} 张` : `Card log, ${remaining} left`}>
                <Layers size={16} strokeWidth={2.4} aria-hidden="true" />
                {remaining}
              </button>
            )}
            {round.round && (
              <button type="button" className="rgp-left" onClick={() => (round.cancel(), endTurn())}>
                {zh ? "跳过" : "Skip"}
              </button>
            )}
          </div>
          <div className="rgp-round" inert={!!counted}>
            <RoundTable
              seats={seats}
              front={turn.index}
              turn={round.view ? round.view.turn : (lot ?? me?.id)}
              pick={grid ? null : pick}
              onPick={grid ? undefined : onPick}
              pickWord={pickWord}
              quick={round.round?.play === "grab"}
              moods={round.view ? { ...moods, ...round.view.moods } : moods}
              marks={round.view?.marks}
              stock={stock}
              per={perRank(quick)}
              lit={big_?.rank ?? null}
              sober={custom}
              chosen={using?.power === "wc" ? (using.who?.id ?? null) : null}
              dim={!!big_}
            >
              {cupOut && <KingsCup {...cupNow(cup, stock[KING], big_?.rank === "K")} per={perRank(quick)} next={stock[KING] === 1} sound={sound} wait={!!penalty.call} />}
              {round.view ? (
                round.view.middle
              ) : (
                <Deck ref={top} remaining={remaining} played={pile} canDraw={!card && phase === "idle" && !shuffling && !using && !penalty.call} onDraw={draw} onPile={() => setLogOpen(true)} shuffling={shuffling} coach={coach} />
              )}
            </RoundTable>
            {/* (too many round it to hit the right one with a thumb) */}
            {grid && <PeopleGrid people={race || lot ? roundFrom : roundFrom.filter((p) => pick!.includes(p.id))} can={race ? pick! : undefined} quick={race} marks={race ? round.view?.marks : undefined} onPick={onPick} pickWord={pickWord} lit={lot ?? (using?.power === "wc" ? (using.who?.id ?? null) : null)} label={zh ? "点一个人" : "Pick somebody"} />}
          </div>
          <div ref={hand} className="rgp-hand" inert={!!big_ || !!round.round || !!counted}>
            {out ? (
              <ShakeHint shake={shake} />
            ) : mayCount ? (
              <SeatOffer big={players.length >= MANY} again={inSeats} onStart={startCount} loud={sound} />
            ) : (
              <Hand cards={cards} />
            )}
          </div>
          <BigCard
            card={big_}
            from={from}
            to={() => (goesTo === "hand" ? handSpot(hand.current) : (top.current?.pileSpot() ?? pileOf(root.current)))}
            say={line}
            act={rule?.kind === "cup" && told && cup ? CUP_ALL : undefined}
            onTap={() => told || rule?.kind === "pick" ? !tooSoon() && go() : undefined}
          />
          {counted && <CountOff people={seats} line={counted} way="one" onHere={count} onOops={() => setCounted((l) => (l ?? []).slice(0, -1))} onStop={() => setCounted(null)} onEnough={() => sit(counted)} />}
        </div>
        <RogueLog open={logOpen} onClose={() => setLogOpen(false)} stock={stock} per={perRank(quick)} log={log} people={people} recap={out} onShuffle={out ? () => draw(null) : undefined} recapExtra={<ShakeHint shake={shake} />} deck={decks} />

        <AnimatePresence>
          {flash > 0 && <motion.div key={flash} className="camera-flash" initial={{ opacity: 0.95 }} animate={{ opacity: 0 }} transition={{ duration: 0.7, ease: "easeOut" }} onAnimationComplete={() => setFlash(0)} />}
        </AnimatePresence>
        <AnimatePresence>{snatch.screen}</AnimatePresence>
        <AnimatePresence>
          {using?.power === "camera" && camera && (
            <motion.div key={using.step === "judge" ? "judge" : "freeze"} className="interrupt-layer" role="dialog" aria-modal="true" aria-label={zh ? "照相机" : "Camera"} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {using.step === "open" ? (
                <Opening vf={vf} onSkip={() => setUsing({ power: "camera", step: "open", blind: true })} onCancel={() => setUsing(null)} />
              ) : using.step === "freeze" ? (
                <div className="interrupt-stage">
                  {/* the camera's picture in the frame while the table holds still; the shutter goes when the seconds run out */}
                  <div className="rg-photo">
                    <div className="rg-photo-pic">
                      {vf.status !== "on" && <p className={`interrupt-big ${zh ? "zh-display" : "en-display"}`}>{zh ? "定格" : "Freeze"}</p>}
                      <Viewfinder vf={vf} />
                      <div className={vf.status === "on" ? "rg-pic-timer" : undefined}>
                        <TimerArc seconds={ROGUE_MS.freeze / 1000} running size={vf.status === "on" ? 48 : 64} ticking={false} onEnd={() => void shoot()} />
                      </div>
                    </div>
                    <p className="rg-photo-line">{zh ? `${camera.name} 要拍了，别动` : `${camera.name} is taking the photo. Don't move.`}</p>
                  </div>
                  {vf.status === "on" && <p className="hint">{zh ? "照片只留在这部手机上" : "The photo stays on this phone"}</p>}
                </div>
              ) : (
                <div className="interrupt-stage">
                  <div className="rg-photo">
                    <div className="rg-photo-pic">{shot ? <Snapshot shot={shot} /> : <img className="rg-photo-sub" src={seatArt(colorOf(camera.id), "wow")} alt="" />}</div>
                    <p className="rg-photo-line">{askOf(shot, zh)}</p>
                  </div>
                  <Faces people={players.filter((p) => p.id !== camera.id)} colorOf={colorOf} onPick={(p) => powerPenalty(p, ROGUE_NOTES.camera)} />
                  <div className="rg-photo-actions">
                    <button type="button" className={`btn ${shot?.spots?.length === 0 ? "btn-primary" : "btn-ghost"}`} onClick={() => setUsing(null)}>
                      {zh ? "没人动" : "Nobody moved"}
                    </button>
                    {shot && <SavePhoto shot={shot} name={`changle-rogue-${Date.now()}`} />}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </GameShell>
    </HouseContext.Provider>
  );
}

/** A quiet way out of a question (`tight`: with other buttons beside it). */
const quiet = (words: string, onClick: () => void, tight = false) => (
  <button type="button" className={`btn btn-lg btn-ghost ${tight ? "rg-fault" : ""}`} onClick={onClick}>
    {words}
  </button>
);

/** The pile's place before there is one: right of the middle of the table. */
function pileOf(el: HTMLElement | null): Spot | null {
  const t = el?.querySelector(".rgt-top")?.getBoundingClientRect();
  return t ? { x: t.left + t.width * 0.68, y: t.top + t.height * 0.45, w: t.width * 0.17, tip: 43, turn: 8 } : null;
}

const howOnOnePhone = (r: Rule) => ONE_PHONE_HOW_BY_ID[r.id] ?? (r.power ? ONE_PHONE_HOW[r.power] : r.play ? ROUND_HOW[r.play] : r.kind === "judge" ? JUDGE_HOW : undefined);

/** The rounds played off the screen: whoever holds the phone names the loser afterwards. */
const JUDGE_HOW = { zh: "玩完了，点一下输的人；没人输就跳过。", en: "Once it's played, tap whoever lost, or skip if nobody did." };
/** The rounds the phone runs. */
const ROUND_HOW: Record<NonNullable<Rule["play"]>, T> = {
  garden: { zh: "手机计时：灯到谁谁说，说完点中间那个大圆，越来越快。时间到了灯在谁身上，谁输。", en: "The phone keeps time: whoever the light is on names one, then taps the big circle. It gets faster. When time runs out, whoever it is on loses." },
  grab: { zh: "手机放中间。屏幕上喊“抢”，每人拍自己的小人，最后一个输；没喊就拍的也输。", en: "Phone in the middle. When it says GO, everyone slaps their own dumpling. The last one loses, and so does anyone who jumps the gun." },
  sevens: { zh: "手机计数：轮到谁，谁按那个数或者按“过”，按错了、慢了都算输。", en: "The phone keeps count: on your turn tap the number, or pass. Wrong or slow and you lose." },
};
/** The bathroom pass that can be fought for, and the troublemaker's cousins, in their own words (the rest go by their power). */
const ONE_PHONE_HOW_BY_ID: Record<string, T> = {
  snatch: { zh: "WC 票摆在下面。谁要去，点那张牌，点自己。没票的选“抢票”：手机放两个人中间，一人按一半。", en: "The pass sits below. Whoever needs to go taps it and touches themselves. No pass? Choose to fight for it: the phone goes between the two of you, half each." },
  question: { zh: "问题大师牌摆在下面。谁答了你的问题，点那张牌，点他。", en: "The question master's card sits below. Tap it and touch whoever answered you." },
  rulemaker: { zh: "规矩牌摆在下面。谁犯规了，点那张牌，点他。", en: "The rule's card sits below. Tap it and touch whoever broke it." },
  cup: CUP_HOW,
};
const ONE_PHONE_HOW: Partial<Record<Power, T>> = {
  buddy: { zh: "以后你就是小姐。别人被罚的时候，点罚单上的“小姐”，你就过去说句好听的，陪他一起。", en: "From now on you’re the hostess. When somebody else gets a penalty, tap Hostess on it: over you come, with something nice to say, and you take it with them." },
  camera: { zh: "照相机牌摆在下面，只能用一次。点那张牌，对准大家，镜头一开都定住。咔嚓一下，谁动了，照片上用红笔圈出来，你点他。", en: "The camera card sits below, good for one shot. Tap it and point the phone at everyone: they hold still, click, and whoever moved is ringed in red on the photo. Touch them." },
  nose: { zh: "摸鼻子牌摆在下面，只能用一次。点那张牌，大家都摸鼻子，再点最后一个摸到的。", en: "The nose card sits below, good for one call. Tap it, everyone touches their nose, then touch whoever was last." },
  wc: { zh: "WC 票摆在下面。谁要去厕所，点那张牌，点自己。", en: "The pass sits below. Whoever needs to go taps it and touches themselves." },
  trouble: { zh: "神经病牌摆在下面。谁接了你的话，点那张牌，点他。", en: "The troublemaker card sits below. Tap it and touch whoever answered you." },
};
