import { AnimatePresence } from "motion/react";
import { Armchair, Dices, Ear, Flag, Flame, Music2, PenLine, Play, Plus, RefreshCw, Sparkles, UsersRound } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { usePenaltyText, useStore } from "../store";
import { pick, shuffle } from "../lib/random";
import { haptic, sfx } from "../lib/sfx";
import { track } from "../lib/track";
import { useSpinSound } from "../lib/useSpinSound";
import { useTurntable } from "../lib/useTurntable";
import { useWakeLock } from "../party/sensors";
import { useBackCloses } from "../router";
import { heldCounts } from "../split/held";
import { heatFor, limitsOf, lookOf, promptText, sayNo, saysNo, type Heat, type Limit } from "../data/truthDare";
import { type Card, cardAt, dealsNow, deckSizes, grown, placesOf, warmAgain } from "../data/truthFestive";
import { GUESTS, racedSays, type Guest } from "../data/truthGuests";
import { fromOf } from "../data/truthWorld";
import { inBoth, tongueOf } from "../shared/tongue";
import { TRUTH_FLIP_MS, type TruthShow, type TruthShown, type TruthTally } from "../shared/protocol";
import { fairSeats, headStart } from "../shared/truthFair";
import { GameShell, usePenalty } from "./GameShell";
import { Resume, useKeepProgress } from "./Resume";
import { seatArt, warm as fetchArt } from "./rogueArt";
import { Drinkers } from "./rogueDrinkers";
import { More } from "./Setup";
import { durationOf } from "../lib/duration";
import { reduced } from "../lib/motion";
import { AV_COLORS } from "../lib/people";
import { joined, renamed } from "../lib/roster";
import { UI } from "../i18n";
import { Button, Pill } from "../ui";
import { GuestList } from "./guest/GuestList";
import { GuestStage, type GuestHandle } from "./guest/GuestStage";
import { dareOf, GuestFoot } from "./guest/TruthGuest";
import { useTruthAi, type AiCard } from "./truthAi";
import { CardWords, kindName, TruthCard, TruthFuse, TruthPicks, type CardHandle, type CardKind, type Slots } from "./TruthCard";
import { Dumpling, type Face } from "./TruthDumpling";
import { amongThem, FeastPill, tonight, useFeast } from "./TruthFest";
import { worldSays } from "./TruthFrom";
import { TruthFinale } from "./TruthFinale";
import { readLimits, writeLimits } from "./TruthLimits";
import { TruthOwn } from "./TruthOwn";
import { TruthPeople } from "./TruthPeople";
import { TruthRecap } from "./TruthRecap";
import { carryFrom, OwnPill, useCarry, useKeyFocus, useNoDoubleTap, WarmPill, WhoUp } from "./TruthReveal";
import { TruthRules } from "./TruthRules";
import { EndButton, EndChoice, HeatBar, heatName, heatNote, isLate, LateHint, TruthSetup, useGrownUps, useTurned } from "./TruthSetup";
import { useShot, type Kept as ShotCard } from "./TruthShot";
import { hop, seatUnder, TruthTable, type SeatMoves } from "./TruthTable";
import { WhisperCoin, WhisperNamed, WhisperNames, WhisperRead } from "./TruthWhisper";
import { TruthRoom, useSpinMood, useTruthBed, type RoomMood } from "./TruthRoom";
import { truthSfx } from "./truthSound";
import { useOtherHalves } from "./truthHalves";
import { asideOf, freshFirst, markMet, meant, meantSays, ownLang, readOwn, readSeating, seatedTonight, writeOwn, writeSeating, type OwnCard, type Seating } from "./truthRules";
import "./TruthDare.css";

type Phase = "spin" | "choose" | "card";
/** secret: 悄悄话, a question only the one picked reads, answered out loud with a name */
type Kind = CardKind;

/** Less than this and it was a nudge, not a spin: nobody gets picked by a nudge (as online). */
const MIN_TRAVEL = 270;
/** The cork's way up and down (TruthTable), after which the two cards come up. */
const CORK_MS = 430;
/** this phone has spun the bottle before: no more finger showing how */
const SPUN_KEY = "changle.truth.spun.v1";
/** after this many rounds at one heat, a word about the next one up, for two rounds */
const WARM = 6;

/**
 * What a game under way keeps on the phone, to pick up after a reload: the heat (and 只玩走心), the card on the
 * table, the cards still to come, who the bottle has picked, who has used their swap, the whisper
 * in play and this game's tally.
 */
type Kept = {
  heat: Heat;
  heart?: boolean;
  phase: Phase;
  kind: Kind;
  prompt: Card | null;
  chosen: number | null;
  /** before piles (a game kept by an older version): the truths and dares to come, as places among the cards of its heat */
  truths?: number[];
  dares?: number[];
  /** the card on the table is one the table wrote */
  own?: OwnCard | null;
  rand?: boolean;
  picked?: Record<string, number>;
  /** what those who came later start level with (shared/truthFair.ts) */
  head?: Record<string, number>;
  /** who the bottle picked last: they spin next */
  last?: string | null;
  swapped?: string[];
  /** the table's own cards not yet dealt this game */
  ownLeft?: string[];
  /** cards still to come by kind and heat ("truth1"…), as places in their kind's list, dealt from the end */
  piles?: Record<string, number[]>;
  /** ...and how many cards there were when they were shuffled (truthFestive.ts: grown) */
  sizes?: ReturnType<typeof deckSizes>;
  /** 悄悄话: read and covered, whom they named, how the coin landed */
  asked?: boolean;
  named?: string | null;
  coin?: "open" | "hidden" | null;
  tally?: Record<string, TruthTally>;
  /** the countries its cards have come from so far, by flag */
  been?: string[];
};

/** A fresh pile of a kind and heat, the feast's own among them (truthFestive.ts): the cards this phone hasn't met in earlier games come first. */
const freshPile = (k: Kind, h: Heat) => freshFirst(k, placesOf(k, h, tonight()));

/** A game kept before the piles: its truths and dares were places among the cards of its heat. */
const pilesFrom = (saved: Kept | null): Record<string, number[]> => {
  if (!saved) return {};
  if (saved.piles) return grown(saved.piles, saved.sizes, shuffle);
  const out: Record<string, number[]> = {};
  for (const [k, kept] of [
    ["truth", saved.truths],
    ["dare", saved.dares],
  ] as const) {
    const places = placesOf(k, saved.heat, undefined);
    if (kept?.length) out[`${k}${saved.heat}`] = kept.map((at) => places[at]).filter((i) => i !== undefined);
  }
  return out;
};

export function TruthDare({ onBack }: { onBack: () => void }) {
  return (
    <Resume<Kept> game="truth" version={1}>
      {(saved) => <TruthDareGame onBack={onBack} saved={saved} />}
    </Resume>
  );
}

function TruthDareGame({ onBack, saved }: { onBack: () => void; saved: Kept | null }) {
  // (in the order they sit: the whole site's, lib/crowd.ts)
  const { players, setPlayers, swapPlayers, ui, tr, lang, sound, music, family } = useStore();
  const zh = lang === "zh";
  /** somebody has said on this phone how they really sit */
  const [seating, setSeating] = useState<Seating | null>(() => readSeating());
  // everyone's color, theirs all evening, by number; whoever has just left keeps theirs here
  const hues = useRef<Record<string, number>>({});
  const hue = useMemo(() => (hues.current = { ...hues.current, ...Object.fromEntries(players.map((p) => [p.id, p.c ?? 0])) }), [players]);
  const bodyOf = (id: string) => hue[id] ?? 0;
  const colorOf = (id: string | undefined) => AV_COLORS[(id && hue[id]) || 0];
  const wearOf = (id: string) => ({ hat: players.find((p) => p.id === id)?.h });
  // family mode keeps it mild, a game picked up from before included (its buttons for 辣 and 特辣 are hidden)
  const [heat, setHeatTo] = useState<Heat>(family ? 1 : (saved?.heat ?? 1));
  /** rounds played at this heat */
  const [warm, setWarm] = useState(0);
  const setHeat = (h: Heat) => {
    setHeatTo(h);
    setWarm(0);
    if (sound) truthSfx.beat(h);
  };
  const { pick: pickHeat, gate } = useGrownUps(setHeat);
  /** 只玩走心: of that heat, only the cards that bring them closer; the room goes candlelit with it */
  const [heart, setHeartTo] = useState(saved?.heart ?? false);
  const [hadHeart, setHadHeart] = useState(heart);
  const look = lookOf(heat, heart);
  const setHeart = (on: boolean) => {
    setHeartTo(on);
    setHadHeart(true);
    setWarm(0);
    haptic(on ? [12, 90, 12] : 8);
    if (sound) truthSfx.hearts(on);
  };
  const newHeat = useTurned(heat, heart);
  useEffect(() => {
    if (family) setHeatTo(1);
  }, [family]);
  const [phase, setPhase] = useState<Phase>(saved?.phase ?? "spin");
  /** 结算 (TruthFinale): the film, then the scoreboard in the table's place. Nothing of it is kept: after a reload the table is back */
  const [over, setOver] = useState(false);
  const [board, setBoard] = useState(false);
  const [kind, setKind] = useState<Kind>(saved?.kind ?? "truth");
  const ai = useTruthAi(family);
  const [prompt, setPrompt] = useState<Card | AiCard | null>(saved?.prompt ?? null);
  const aiCard = prompt && "kind" in prompt ? prompt : null;
  /** the card on the table is one of a feast's: which */
  const feastCard = phase === "card" && prompt && "season" in prompt ? prompt.season : undefined;
  const custom = usePenaltyText().isCustom;
  /** ...or comes from another country: from where (TruthFrom.tsx) */
  const world = phase === "card" && prompt && "from" in prompt ? fromOf(prompt, custom) : undefined;
  /** ...or is one that brings them closer (走心) */
  const heartfelt = phase === "card" && !!prompt && "warm" in prompt && !!prompt.warm;
  /** 串场: ...or is played with a piece of another game (guest/): which, whether it's on now, and how it went */
  const cardGuest = phase === "card" && prompt && "guest" in prompt ? prompt.guest : undefined;
  const [show, setShow] = useState<Pick<TruthShow, "guest" | "at"> | null>(null);
  const [shown, setShown] = useState<TruthShown | undefined>();
  /** ...and who won it, by name (猜歌名) */
  const [raced, setRaced] = useState<{ win: string[]; lose: string[] } | undefined>();
  const guestStage = useRef<GuestHandle>(null);
  /** 来一段, between two spins: the list, and which one (it waits behind the list) */
  const [listing, setListing] = useState(false);
  const [want, setWant] = useState<Guest | null>(null);
  const stageGuest = show?.guest ?? cardGuest ?? want;
  const [own, setOwn] = useState<OwnCard | null>(saved?.own ?? null);
  const [rand, setRand] = useState(saved?.rand ?? false);
  const [picked, setPicked] = useState<Record<string, number>>(saved?.picked ?? {});
  /** what whoever came in the middle of it starts level with (shared/truthFair.ts) */
  const [head, setHead] = useState<Record<string, number>>(() => saved?.head ?? Object.fromEntries(players.map((p) => [p.id, 0])));
  /** whoever the bottle picked last: the one who is up until the round is over, and who spins next */
  const [last, setLast] = useState<string | null>(saved?.last ?? null);
  const [swapped, setSwapped] = useState<string[]>(saved?.swapped ?? []);
  const [ownList, setOwnList] = useState<OwnCard[]>(readOwn);
  const [ownLeft, setOwnLeft] = useState<string[]>(() => saved?.ownLeft ?? ownList.map((c) => c.id));
  const [limits, setLimits] = useState<Record<string, Limit[]>>(readLimits);
  const [peopleOpen, setPeopleOpen] = useState(false);
  /** people are being put where they really sit */
  const [arranging, setArranging] = useState(false);
  /** ...and that was tonight: another evening the same people sit somewhere else */
  const [seatedNow, setSeatedNow] = useState(() => seatedTonight());
  /** ...as soon as this round is over */
  const [wantSeats, setWantSeats] = useState(false);
  /** 悄悄话: they've had a look at it, then covered it and said a name */
  const [seen, setSeen] = useState(false);
  const [asked, setAsked] = useState(saved?.asked ?? false);
  const [named, setNamed] = useState<string | null>(saved?.named ?? null);
  const [coin, setCoin] = useState<"open" | "hidden" | null>(saved?.coin ?? null);
  const [flipping, setFlipping] = useState(false);
  const [tally, setTally] = useState<Record<string, TruthTally>>(saved?.tally ?? {});
  const [been, setBeen] = useState<string[]>(saved?.been ?? []);
  const [nudged, setNudged] = useState(0);
  /** the bottle's landings this sitting: each pops the cork and lights the room */
  const [pop, setPop] = useState(0);
  /** the cork has come down and the two cards are up */
  const [up, setUp] = useState(phase !== "spin");
  /** 听天由命: which it will be, while the light still jumps between the two */
  const [fate, setFate] = useState<"truth" | "dare" | null>(null);
  /** each card drawn is a fresh one: it flies in and starts its own countdown */
  const [drawn, setDrawn] = useState(0);
  const feast = useFeast();
  const [novice, setNovice] = useState(() => {
    try {
      return !localStorage.getItem(SPUN_KEY);
    } catch {
      return false;
    }
  });
  /** whoever just answered or did it */
  const [cheer, setCheer] = useState<{ id: string; n: number; warm?: boolean } | null>(null);
  const penalty = usePenalty();
  /** whoever is paying: on the stamp they're the ones drinking */
  const [payer, setPayer] = useState<string | null>(null);
  // the phone lies on the table through a whole evening of this: it mustn't go dark between spins
  useWakeLock(true);
  // (a card held a while and let go is taken: some phones say nothing of a long press)
  useEffect(() => heldCounts(), []);

  const [firstPiles] = useState(() => pilesFrom(saved));
  const piles = useRef(firstPiles);
  // kept from the first spin on (the game has no end: leaving from the tally drops it)
  const [played, setPlayed] = useState(!!saved);
  // Keep the same player's turn on reload, without writing an AI card to the phone.
  useKeepProgress<Kept>({
    heat, heart, phase: aiCard ? "choose" : phase, kind, prompt: aiCard ? null : prompt, chosen: phase === "spin" ? null : players.findIndex((p) => p.id === last), own, rand,
    picked, head, last, swapped, ownLeft, piles: piles.current, sizes: deckSizes(), asked, named, coin, tally, been,
  }, played);

  const count = (id: string | undefined, key: keyof TruthTally) => {
    if (id) setTally((t) => ({ ...t, [id]: { ...t[id], [key]: (t[id]?.[key] ?? 0) + 1 } }));
  };

  useEffect(() => {
    if (!nudged) return;
    const id = window.setTimeout(() => setNudged(0), 1800);
    return () => window.clearTimeout(id);
  }, [nudged]);

  // the coin in the air, then how it landed
  useEffect(() => {
    if (!flipping) return;
    if (sound) truthSfx.coinUp();
    const id = window.setTimeout(
      () => {
        setFlipping(false);
        if (sound) truthSfx.coinDown();
      },
      reduced() ? 300 : TRUTH_FLIP_MS,
    );
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flipping]);

  // a fair bottle: never back to whoever spins, nobody picked far more often than the rest, and
  // whoever has just come starts level with them
  useEffect(() => {
    setHead((h) =>
      headStart(
        h,
        players.map((p) => p.id),
        picked,
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [players]);
  const fair = useMemo(
    () =>
      new Set(
        fairSeats(
          players.map((p) => p.id),
          { spinner: last, picked, head },
        ),
      ),
    [players, last, picked, head],
  );

  /* ---------- the bottle ---------- */
  const land = (i: number) => {
    const id = players[i]?.id;
    setPlayed(true);
    setPhase("choose");
    setUp(false);
    if (id) {
      setPicked((p) => ({ ...p, [id]: (p[id] ?? 0) + 1 }));
      setLast(id);
    }
    if (sound) {
      truthSfx.landed(look);
      truthSfx.cork();
    }
    haptic(look === 3 ? [24, 50, 40] : [12, 40, 18]);
    setPop((n) => n + 1);
    if (novice) {
      setNovice(false);
      try {
        localStorage.setItem(SPUN_KEY, "1");
      } catch {
        /* private mode: the finger shows again next time */
      }
    }
  };
  /** how far this phone's last push sent the bottle (a nudge doesn't pick anyone) */
  const travel = useRef(0);
  /** a tap, not a push: it neither picks nor complains */
  const tapped = useRef(false);
  const table = useTurntable({
    count: players.length,
    friction: 1.1,
    pointer: true,
    disabled: phase !== "spin" || arranging || over,
    allow: (i) => fair.has(players[i]?.id ?? ""),
    onPlan: (p) => {
      travel.current = Math.abs(p.delta);
      // with less motion asked for, it is simply there
      if (reduced() && travel.current >= MIN_TRAVEL)
        window.setTimeout(() => {
          travel.current = 0;
          table.jump(p.index);
          land(p.index);
        }, 0);
    },
    onTick: () => {
      if (arranging) return;
      if (sound) sfx.tick(0.55);
      haptic(5);
    },
    onSettle: (i) => {
      const travelled = travel.current;
      travel.current = 0;
      if (arranging) return;
      if (travelled < MIN_TRAVEL) {
        if (!tapped.current) setNudged(Date.now());
        return;
      }
      land(i);
    },
  });
  // it points at whoever it last picked: in a game picked up again, and wherever they move to
  const sits = players.map((p) => p.id).join(" ");
  useLayoutEffect(() => {
    // someone came or went while it turned: it was on its way to a place that means somebody else now.
    // Back to whoever spins, to be spun again
    if (table.spinning && !arranging) travel.current = 0;
    const at = Math.max(0, players.findIndex((p) => p.id === last));
    if (arranging && !reduced()) table.spinTo(at);
    else table.jump(at);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sits]);
  useSpinSound(table.rotation);
  // while it crawls toward its last seat, a heartbeat; the soundtrack sits back while it spins
  const spinMood = useSpinMood(table.rotation, () => sound && truthSfx.beat(look));
  useTruthBed(music && sound && !show, look, (phase === "spin" && spinMood !== "still") || (over && !board));
  const canSpin = phase === "spin" && !arranging && !over && !show && !table.spinning && players.length > 1;
  useEffect(() => {
    if (!wantSeats || phase !== "spin" || table.spinning) return;
    setWantSeats(false);
    setArranging(true);
  }, [wantSeats, phase, table.spinning]);
  const seated = () => {
    // (looked at and left as it was counts too: no more asking)
    const now = players.map((p) => p.id);
    setSeating(now);
    writeSeating(now);
    setSeatedNow(true);
    setArranging(false);
  };
  // the phone's back: done arranging, not out of the game
  useBackCloses(arranging, seated);
  const moves: SeatMoves = {
    on: arranging,
    onHold: () => setArranging(true),
    onSwap: (a, b) => {
      const order = players.map((p) => p.id);
      [order[a], order[b]] = [order[b], order[a]];
      swapPlayers(order[a], order[b]);
      setSeating(order);
      writeSeating(order);
      setSeatedNow(true);
      if (sound) truthSfx.poke(b);
    },
  };

  const stage = useRef<HTMLDivElement>(null);
  const seatEl = (id: string) => stage.current?.querySelectorAll<HTMLElement>(".td-seat")[players.findIndex((p) => p.id === id)];
  // the second tap of a double tap does nothing (答完了 twice would spin the bottle)
  const { early, guard } = useNoDoubleTap(`${phase}-${drawn}-${asked}-${named}-${flipping}-${arranging}-${board}-${!!show}`);
  // a tap on the bottle spins it, a tap on someone pokes them
  const start = useRef({ x: 0, y: 0, early: false });
  const hands = {
    ...table.handlers,
    onPointerDown: (e: ReactPointerEvent<Element>) => {
      start.current = { x: e.clientX, y: e.clientY, early: early() };
      if (!start.current.early) table.handlers.onPointerDown(e);
    },
    onPointerUp: (e: ReactPointerEvent<Element>) => {
      if (start.current.early) return;
      const still = Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) < 8 && !table.wasDragged();
      tapped.current = still;
      table.handlers.onPointerUp(e);
      tapped.current = false;
      if (!still || !canSpin) return;
      const hit = seatUnder(stage.current, e.clientX, e.clientY);
      if (hit < 0) return table.flick();
      if (sound) truthSfx.poke(hit);
      haptic(8);
      hop(stage.current, hit, "phew");
    },
  };
  // the cork lands on their head, and the cards come up (or at once: a game picked up again, less motion)
  const risen = useRef(up);
  risen.current = up;
  const rise = useCallback(() => {
    if (risen.current) return;
    risen.current = true;
    truthSfx.dealt();
    setUp(true);
  }, []);
  useEffect(() => {
    if (phase !== "choose" || up) return;
    const id = window.setTimeout(rise, reduced() ? 0 : CORK_MS + 80);
    return () => window.clearTimeout(id);
  }, [phase, up, rise]);

  const who = phase === "spin" ? null : (players.find((p) => p.id === last) ?? null);
  // whoever was up (or whoever their whisper named) has just left the table: on to the next spin
  const gone = phase !== "spin" && (!who || (!!named && !players.some((p) => p.id === named)));
  useEffect(() => {
    if (gone) nextRound();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gone]);

  // (their picture for the stamp, in case they'd rather pay)
  const upNow = who?.id;
  useEffect(() => {
    if (upNow) fetchArt(seatArt(bodyOf(upNow), custom ? "wow" : "drink"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [upNow, custom]);

  /* ---------- the card ---------- */
  /** where the next card flies from: the one they tapped, or the pile under the table */
  const from = useRef<DOMRect | null>(null);
  const slots = useRef<Slots>({});
  const scene = useRef<HTMLDivElement>(null);
  const card = useRef<CardHandle>(null);
  const pileRect = () => {
    const r = scene.current?.getBoundingClientRect();
    return r ? new DOMRect(r.left + r.width / 2 - 45, r.bottom - 20, 90, 120) : null;
  };

  /**
   * The next card for whoever the bottle picked: the table's own, then fresh AI cards, then the deck. Their
   * limits skip what they'd rather not get, and 只要温和 deals them mild cards at a spicy table; when
   * nothing at all fits, the limits give way rather than the game stopping. 只玩走心 takes the warm ones
   * out of the same piles (as online: engine/games/truth.ts); cards of their own, and the AI's, from
   * before it was turned on wait till it's off.
   */
  const deal = (k: Kind, at: DOMRect | null) => {
    from.current = at;
    const mine = (who && limits[who.id]) || [];
    const clear = (text: string, love?: boolean) => !limitsOf(text, k, love).some((l) => mine.includes(l));
    const owned = k === "secret" ? [] : ownList.filter((c) => c.k === k && ownLeft.includes(c.id) && (!heart || c.heart) && clear(`${c.text} ${c.too ?? ""}`));
    const h = heatFor(heat, mine);
    const fresh = owned.length || k === "secret" ? null : ai.take(k, h, clear, heart);
    if (owned.length) {
      const next = pick(owned);
      setOwnLeft((left) => left.filter((id) => id !== next.id));
      setOwn(next);
      setPrompt(null);
    } else if (fresh) {
      setOwn(null);
      setPrompt(fresh);
    } else {
      const feast = tonight();
      const take = (h: Heat, fresh: boolean, any = false): number | null => {
        const key = `${k}${h}`;
        if (!piles.current[key]?.length) piles.current[key] = freshPile(k, h);
        else if (fresh) piles.current[key] = heart ? warmAgain(k, piles.current[key], h, feast, shuffle) : freshPile(k, h);
        const pile = piles.current[key];
        for (let at = pile.length - 1; at >= 0; at--) {
          const card = cardAt(k, pile[at]);
          if (dealsNow(card, h, feast) && (!heart || card.warm) && (any || clear(card.zh, card.love))) return pile.splice(at, 1)[0];
        }
        return null;
      };
      // their heat's pile, then the same reshuffled, then each milder heat (只玩走心 has a dozen or two at each: the milder ones before
      // any comes up again); at worst the limits give way
      let next: number | null = null;
      for (let at = h; at >= 1 && next === null; at--) next = take(at as Heat, false) ?? (heart ? null : take(at as Heat, true));
      for (let at = h; heart && at >= 1 && next === null; at--) next = take(at as Heat, true);
      next ??= take(h, true, true)!;
      markMet(k, next);
      setOwn(null);
      setPrompt(cardAt(k, next)!);
    }
    setKind(k);
    setShow(null);
    setShown(undefined);
    setRaced(undefined);
    setDrawn((n) => n + 1);
    setSeen(false);
    setAsked(false);
    setNamed(null);
    setCoin(null);
    setPhase("card");
  };

  const choose = (k: Kind, at?: DOMRect | null) => {
    if (fate) return;
    setRand(false);
    if (sound) truthSfx.picked(k);
    deal(k, at ?? slots.current[k] ?? null);
  };
  const leaveToChance = () => {
    setUp(true);
    setFate(Math.random() < 0.5 ? "truth" : "dare");
  };
  const fated = () => {
    if (!fate) return;
    setFate(null);
    setRand(true);
    deal(fate, slots.current[fate] ?? null);
  };

  /** from the scoreboard: on with this game, or everyone at nought again (the cards to come, the heat and the seats stay) */
  const goOn = (again = false) => {
    setOver(false);
    setBoard(false);
    if (!again) return;
    track("again", "truth", "one");
    setPicked({});
    setHead(Object.fromEntries(players.map((p) => [p.id, 0])));
    setTally({});
    setBeen([]);
    setSwapped([]);
    setWarm(0);
    setCheer(null);
    setPlayed(false);
    shot.over(null);
  };

  /** the card as a picture, now or once its round is over (TruthShot.tsx); a whisper is nobody else's business */
  const shot = useShot();
  const cardNow = (how?: "done" | "paid"): ShotCard | null =>
    kind === "secret" || !words || !who ? null : { kind, heat, words, color: colorOf(who.id), wear: wearOf(who.id), name: who.name, how, dry: family || custom, feast: feastCard, world };

  /** how the one who was up feels about it, back in their seat */
  const mood = useRef<Face>("phew");
  const nextRound = (face: Face = "phew", how?: "done" | "paid") => {
    mood.current = face;
    shot.over(how ? cardNow(how) : null);
    if (world && readOut) setBeen((b) => (b.includes(world.flag) ? b : [...b, world.flag]));
    setPhase("spin");
    setUp(false);
    setPrompt(null);
    setOwn(null);
    setRand(false);
    setSeen(false);
    setAsked(false);
    setNamed(null);
    setCoin(null);
    setWarm((n) => n + 1);
  };

  const names = players.map((p) => p.name);
  const keepOwn = (list: OwnCard[]) => {
    setOwnList(list);
    writeOwn(list);
  };
  const addOwn = (k: "truth" | "dare", text: string) => {
    if (ownList.some((c) => c.k === k && c.text === text)) return;
    const next: OwnCard = { id: Math.random().toString(36).slice(2, 9), k, text, lang: tongueOf(text, names), ...(heart ? { heart: true as const } : {}) };
    keepOwn([...ownList, next]);
    setOwnLeft((left) => [...left, next.id]);
  };
  useOtherHalves(ownList, lang, names, keepOwn);
  const removeOwn = (id: string) => {
    keepOwn(ownList.filter((c) => c.id !== id));
    setOwnLeft((left) => left.filter((x) => x !== id));
  };
  const setLimitsOf = (id: string, list: Limit[]) => {
    const next = { ...limits, [id]: list };
    setLimits(next);
    writeLimits(next);
  };

  const canSwap = !!who && !swapped.includes(who.id) && !asked;
  /** (its other half may have come since it was dealt) */
  const mine = own && (ownList.find((c) => c.id === own.id) ?? own);
  const words = mine ? inBoth(mine.text, ownLang(mine, names), mine.too) : prompt ? promptText(prompt, custom) : null;
  // a dare that names a time ("对视 20 秒") gets a countdown on the card
  const seconds = words && kind !== "secret" ? durationOf(words) : null;
  /** the card is there for everyone to read: a whisper only once the coin has opened it */
  const readOut = kind !== "secret" || (coin === "open" && !flipping);
  const namedAt = named ? players.findIndex((p) => p.id === named) : -1;
  const namedName = players[namedAt]?.name ?? "";
  /** tails: whoever was named may take the penalty to see it (not someone who named themselves: they've read it) */
  const mayPay = coin === "hidden" && !flipping && named !== who?.id;
  const swap = () => {
    if (!who) return;
    if (sound) sfx.shuffle();
    setSwapped((s) => [...s, who.id]);
    deal(kind, pileRect());
  };
  const pass = () => {
    if (!who) return;
    count(who.id, "p");
    setPayer(who.id);
    penalty.show({ who: [who.name], kind: "sip" }, () => nextRound("hit", "paid"));
  };
  /** 串场: in the tap itself, for the sound */
  const lend = (guest = cardGuest) => {
    if (!guest) return;
    guestStage.current?.tap();
    haptic(12);
    setListing(false);
    setShow({ guest, at: Date.now() });
  };
  const done = () => {
    if (!who) return;
    count(who.id, kind === "truth" ? "t" : "d");
    if (sound) truthSfx.done();
    setCheer((c) => ({ id: who.id, n: (c?.n ?? 0) + 1, warm: heartfelt }));
    nextRound("phew", "done");
  };

  // the room: dark at the edges while the bottle spins, a flash when it lands, dimmer for a whisper
  const roomMood: RoomMood = phase === "spin" ? spinMood : phase === "choose" ? "picked" : kind === "secret" && !named ? "secret" : "card";
  const landings = Object.values(picked).reduce((n, x) => n + x, 0);
  const spinner = players.find((p) => p.id === last);
  const extra = ownLeft.length + ai.waiting;
  /** they know how to spin now: once an evening, a word about the seats (nobody has arranged them tonight) */
  const askSeats = phase === "spin" && !table.spinning && landings > 0 && landings < 5 && !(seating && seatedNow) && players.length > 2;
  /** everyone has a seat they were put in tonight (with two there's nothing to put right) */
  const realSeats = players.length === 2 || (seatedNow && players.every((p) => seating?.includes(p.id)));
  const hotter = phase === "spin" && !table.spinning && !family && !heart && heat < 3 && warm >= WARM && warm < WARM + 2 ? ((heat + 1) as Heat) : null;
  // (the seat's count goes up as the cork lands on them)
  const flying = phase === "choose" && !up ? last : null;
  const seats = useMemo(
    () => players.map((p) => ({ id: p.id, name: p.name, color: AV_COLORS[hue[p.id]], wear: { hat: p.h }, dots: tally[p.id]?.p, times: (picked[p.id] ?? 0) - (p.id === flying ? 1 : 0) })),
    [players, hue, tally, picked, flying],
  );
  const showing = phase !== "spin" && up && !!who;
  const faceOf = (id: string | null | undefined) => (id ? seatEl(id)?.querySelector<HTMLElement>(".td-seat-face") : null);
  const carry = useCarry(
    showing ? `${phase}-${who?.id}` : "",
    () => faceOf(who?.id)?.getBoundingClientRect(),
    (from) => {
      carryFrom(faceOf(last), from);
      hop(
        stage.current,
        players.findIndex((p) => p.id === last),
        mood.current,
      );
    },
  );
  const whole = useRef<HTMLDivElement>(null);
  useKeyFocus(whole, `${phase}-${showing}-${drawn}-${asked}-${flipping}-${table.spinning}-${board}`);
  const doneWord = kind === "truth" ? (zh ? "答完了" : "I answered") : zh ? "做到了" : "I did it";
  const picture = phase === "card" ? cardNow() : null;
  /** 左边的人, 对面的人…: who that is */
  const whom = phase === "card" && kind !== "secret" && words && realSeats ? meant(words.zh, players, who?.id) : null;
  const personOf = (p: (typeof players)[number]) => ({ id: p.id, name: p.name, color: colorOf(p.id), hat: p.h });

  // each moment's buttons, always at the bottom by the thumb (the main one on the right)
  const buttons =
    over ? (
      board && <EndChoice onBack={() => goOn()} onAgain={() => goOn(true)} />
    ) : arranging ? (
      <>
        <Button tone="quiet" size="lg" icon={Plus} onClick={() => setPeopleOpen(true)}>
          {zh ? "加人" : "Add"}
        </Button>
        <Button size="lg" onClick={seated}>
          {zh ? "坐好了" : "Done"}
        </Button>
      </>
    ) : phase === "spin" ? (
      <Button size="lg" onClick={() => table.flick()} disabled={!canSpin}>
        {table.spinning ? ui("spinning") : spinner ? (zh ? `${spinner.name} 来转` : `${spinner.name} spins`) : zh ? "转瓶子" : "Spin the bottle"}
      </Button>
    ) : phase === "choose" ? (
      <>
        <Button tone="quiet" size="lg" icon={Ear} disabled={!!fate} onClick={() => choose("secret", pileRect())}>
          {kindName("secret", lang)}
        </Button>
        <Button tone="quiet" size="lg" icon={Dices} disabled={!!fate} onClick={leaveToChance}>
          {zh ? "听天由命" : "Surprise me"}
        </Button>
      </>
    ) : kind === "secret" ? (
      named ? (
        flipping ? (
          <p className="td-says">{zh ? "看好了……" : "Watch the coin…"}</p>
        ) : (
          <>
            {mayPay && (
              <Button
                tone="danger"
                size="lg"
                onClick={() => {
                  count(named, "p");
                  setPayer(named);
                  penalty.show({ who: [namedName], kind: "sip" }, () => setCoin("open"));
                }}
              >
                {zh ? "认罚看题" : "Penalty to see it"}
              </Button>
            )}
            <Button tone={mayPay ? "quiet" : "primary"} size="lg" onClick={() => nextRound()}>
              {zh ? "下一轮" : "Next round"}
            </Button>
          </>
        )
      ) : asked ? (
        <p className="td-says">{zh ? `${who?.name} 大声说出一个名字，再点一下是谁` : `${who?.name}, say a name out loud, then tap that person`}</p>
      ) : (
        <>
          <Button tone="danger" size="lg" onClick={pass}>
            {zh ? "放弃，认罚" : "Take the penalty"}
          </Button>
          <Button size="lg" disabled={!seen} onClick={() => setAsked(true)}>
            {zh ? "看完了" : "I've read it"}
          </Button>
        </>
      )
    ) : (
      <>
        <Button
          tone="danger"
          size="lg"
          onClick={() => {
            card.current?.fling(-1);
            pass();
          }}
        >
          {zh ? "放弃，认罚" : "Take the penalty"}
        </Button>
        {cardGuest && !shown ? (
          <Button size="lg" icon={Play} onClick={() => lend()}>
            {tr(GUESTS[cardGuest.game].go)}
          </Button>
        ) : (
          <Button
            size="lg"
            onClick={() => {
              card.current?.fling(1);
              done();
            }}
          >
            {doneWord}
          </Button>
        )}
      </>
    );

  return (
    <GameShell
      title={UI.gameTruth}
      rules={<TruthRules lang={lang} />}
      onBack={onBack}
      penalty={penalty.call}
      onPenaltyDone={penalty.done}
      figure={payer ? <Drinkers colors={[bodyOf(payer)]} mood={custom ? "wow" : "drink"} /> : undefined}
      status={landings > 0 && !board ? { kind: "round", current: phase === "spin" ? landings + 1 : landings } : undefined}
      right={{ icon: UsersRound, label: zh ? "这桌的人" : "People", onClick: () => setPeopleOpen(true) }}
      counts={Object.fromEntries(players.filter((p) => tally[p.id]?.p).map((p) => [p.name, tally[p.id].p!]))}
      recap={<TruthRecap lang={lang} people={players.map((p) => ({ ...p, face: <Dumpling color={colorOf(p.id)} wear={{ hat: p.h }} face="phew" /> }))} picked={picked} tally={tally} />}
    >
      <TruthRoom heat={look} mood={roomMood} flash={pop} />
      <div ref={whole} onClickCapture={guard} className="td" data-phase={phase} data-up={showing ? "" : undefined} data-heat={heat}>
        {!board && <HeatBar heat={heat} heart={heart} family={family} away={phase !== "spin" || over || table.spinning} onPick={pickHeat} onHeart={setHeart} />}
        {!board && (
          <div ref={stage} className="td-stage" inert={phase !== "spin" || over || undefined}>
            <TruthTable
              seats={seats}
              slots={players.length}
              rotation={table.rotation}
              heat={look}
              dry={family || custom}
              lang={lang}
              picked={phase !== "spin" ? (who?.id ?? null) : null}
              pop={pop}
              onBonk={() => {
                if (sound) truthSfx.bonk();
                haptic(18);
                rise();
              }}
              behind={showing}
              grab={canSpin}
              handlers={hands}
              finger={novice && canSpin}
              cheer={cheer}
              moves={moves}
            />
          </div>
        )}
        <div className="td-hint" aria-live="polite">
          {phase !== "spin" || over ? null : arranging ? (
            zh ? "手机放中间，瓶子就真的指着那个人" : "Put the phone in the middle. The bottle points at the real person"
          ) : newHeat ? (
            heatNote(heat, zh, heart)
          ) : hotter ? (
            <button type="button" className="td-hotter" onClick={() => pickHeat(hotter)}>
              <Flame aria-hidden="true" />
              {hotter === 2 ? (zh ? "热身够了？升到辣" : "Ready for more? Try Spicy") : zh ? "还不过瘾？升到特辣" : "Want more? Try Extreme"}
            </button>
          ) : nudged ? (
            zh ? "再用力一点" : "A little harder"
          ) : askSeats ? (
            <button type="button" className="td-hotter td-ask-seats" onClick={() => setArranging(true)}>
              <Armchair aria-hidden="true" />
              {zh ? "让小人坐到真实的位置" : "Put everyone in their real seat"}
            </button>
          ) : isLate(landings) && !hadHeart && !table.spinning ? (
            <LateHint onHeart={() => setHeart(true)} />
          ) : landings < 3 && !table.spinning ? (
            zh ? "拨一下瓶子，或点一下" : "Flick the bottle, or tap it"
          ) : null}
        </div>
        {arranging ? (
          <p className="td-seat-says" role="status">
            {zh ? "按住小人，拖到 TA 真实坐的位置" : "Drag everyone to their real seat"}
          </p>
        ) : board ? null : (
          <TruthSetup
            away={phase !== "spin" || over || table.spinning || !!show}
            says={[family && heatName(1, zh), zh ? `${players.length} 个人` : `${players.length} people`, heart ? (zh ? "只玩走心" : "from the heart") : (amongThem(feast, lang) ?? worldSays(lang)), extra > 0 ? (zh ? `加了 ${extra} 题` : `${extra} of your own`) : feast && !heart ? worldSays(lang) : zh ? "能自己加题" : "add cards"]}
          >
            <div className="set-list">
              <More icon={<UsersRound aria-hidden="true" />} label={zh ? "这桌的人" : "People"} note={zh ? "加人、先走了、换座位、每人底线" : "Add people, remove people, seats and limits"} count={players.length} onOpen={() => setPeopleOpen(true)} />
              {players.length > 1 && <More icon={<Music2 aria-hidden="true" />} label={zh ? "全桌来一段" : "Dance break"} note={zh ? "跳江南 Style、玩木头人，不用等抽到" : "Gangnam Style, freeze dance and more, any time"} onOpen={() => setListing(true)} />}
              <More icon={<PenLine aria-hidden="true" />} label={zh ? "加题" : "Add cards"} note={ai.status?.on && ai.status.left !== 0 ? (zh ? "说个主题让 AI 出，或者自己写" : "Give the AI a topic, or write your own") : zh ? "你们写的先抽到" : "Your own cards come up first"} count={extra} onOpen={ai.show} />
            </div>
          </TruthSetup>
        )}
        {!arranging && !over && landings > 0 && <EndButton away={phase !== "spin" || table.spinning} onEnd={() => setOver(true)} />}
        {!arranging && !over && shot.onTable}
        {over && (
          <TruthFinale
            guests={players.map((p) => ({ id: p.id, name: p.name, color: colorOf(p.id), face: <Dumpling color={colorOf(p.id)} wear={{ hat: p.h }} face="idle" /> }))}
            picked={picked}
            tally={tally}
            been={been}
            heat={look}
            dry={family || custom}
            lang={lang}
            since={0}
            sound={sound}
            table={stage}
            onBoard={() => setBoard(true)}
          />
        )}

        <div ref={scene} className="td-scene" aria-live="polite" data-kind={phase === "card" ? kind : undefined}>
          {showing && who && (
            <WhoUp
              ref={carry}
              place={phase}
              name={who.name}
              face={<Dumpling color={colorOf(who.id)} wear={wearOf(who.id)} face={fate ? "near" : phase === "choose" || kind === "truth" ? "picked" : kind === "dare" ? "phew" : "idle"} />}
            >
              {rand && !feastCard && !heartfelt && (
                <Pill icon={Dices} tone="neutral">
                  {zh ? "听天由命" : "Random pick"}
                </Pill>
              )}
              {own && <OwnPill lang={lang} here />}
              {heartfelt && readOut && <WarmPill lang={lang} />}
              {feastCard && <FeastPill season={feastCard} lang={lang} />}
              {aiCard && (
                <Pill tone="accent" icon={Sparkles}>
                  AI
                </Pill>
              )}
            </WhoUp>
          )}
          {showing && phase === "choose" && <TruthPicks lang={lang} slots={slots} onPick={(k) => choose(k)} fate={fate} onFate={fated} />}
          <AnimatePresence>
            {phase === "card" && words && who && (
              <TruthCard
                key={`card-${drawn}`}
                ref={card}
                kind={kind}
                heat={heat}
                heart={heart}
                lang={lang}
                from={from.current}
                text={tr(words)}
                yes={doneWord}
                no={zh ? "认罚" : "Penalty"}
                onSwipe={kind === "secret" ? undefined : (dir) => (dir > 0 ? done() : pass())}
                feast={feastCard}
                world={readOut ? world : undefined}
                guest={cardGuest}
                corner={
                  <span className="td-corner">
                    {aiCard && (
                      <button
                        type="button"
                        className="td-swap"
                        aria-label={zh ? "举报，换一张" : "Report it and get another"}
                        onClick={() => {
                          ai.report(aiCard);
                          deal(kind, pileRect());
                        }}
                      >
                        <Flag aria-hidden="true" />
                        <span>{zh ? "举报" : "Report"}</span>
                      </button>
                    )}
                    {canSwap && (
                      <button type="button" className="td-swap" onClick={swap} aria-label={zh ? "换一张（每局一次）" : "Swap it (once a game)"}>
                        <RefreshCw aria-hidden="true" />
                        <span>{zh ? "换一张" : "Swap"}</span>
                      </button>
                    )}
                    {picture && shot.onCard(picture)}
                  </span>
                }
                who={whom && { faces: whom.who.map((p) => <Dumpling color={colorOf(p.id)} wear={{ hat: p.h }} />), says: meantSays(whom, zh) }}
                note={kind === "dare" && saysNo(words.zh) ? tr(sayNo(words.zh)) : undefined}
                foot={cardGuest ? <GuestFoot guest={cardGuest} shown={shown} out={raced && cardGuest.game === "tune" ? racedSays(cardGuest.how, raced, lang) : undefined} lang={lang} onAgain={() => lend()} /> : seconds !== null ? <TruthFuse key={drawn} seconds={seconds} lang={lang} /> : undefined}
              >
                {kind === "secret" ? (
                  named ? (
                    <div className="td-coin">
                      <WhisperNamed by={who.name} name={namedName} face={<Dumpling color={colorOf(named)} wear={wearOf(named)} face={flipping ? "near" : "picked"} />} lang={lang} />
                      {coin === "open" && !flipping ? <CardWords text={tr(words)} /> : <WhisperCoin landed={flipping ? null : coin} lang={lang} named={mayPay ? namedName : undefined} />}
                      {coin === "open" && !flipping && <p className="td-note">{zh ? "问题公开了，大家都能看" : "Now everyone can see the question"}</p>}
                    </div>
                  ) : asked ? (
                    <WhisperNames
                      people={players.map((p) => ({ id: p.id, name: p.name, face: <Dumpling color={colorOf(p.id)} wear={{ hat: p.h }} /> }))}
                      lang={lang}
                      ask={zh ? `${who.name} 说的是谁？` : `Who did ${who.name} name?`}
                      onPick={(id) => {
                        setNamed(id);
                        setCoin(Math.random() < 0.5 ? "open" : "hidden");
                        setFlipping(true);
                        count(who.id, "s");
                        count(id, "n");
                      }}
                    />
                  ) : (
                    <WhisperRead text={tr(words)} says={zh ? `把手机给 ${who.name}，只让 TA 看` : `Give the phone to ${who.name}. Only they can look.`} lang={lang} onRead={() => setSeen(true)} world={world} />
                  )
                ) : undefined}
              </TruthCard>
            )}
          </AnimatePresence>
        </div>

        {/* (on a card, the main button takes the card's color) */}
        <div className="td-dock" data-kind={phase === "card" ? kind : undefined}>
          {buttons}
        </div>
      </div>

      {stageGuest && (
        <GuestStage
          key={cardGuest ? drawn : stageGuest.game === "dance" ? stageGuest.song : stageGuest.game}
          ref={guestStage}
          guest={stageGuest}
          by={cardGuest && who ? dareOf(who.name, lang) : undefined}
          playing={!!show}
          lang={lang}
          heat={heat}
          who={who?.name ?? ""}
          // (whoever is up comes on first, beside the teacher)
          people={[...players].sort((a, b) => Number(b.id === who?.id) - Number(a.id === who?.id)).map(personOf)}
          partner={whom?.who.length === 1 ? personOf(whom.who[0]) : undefined}
          aside={words ? asideOf(words.zh) : undefined}
          sound={sound}
          seed={show?.at ?? 0}
          onOver={(how, by) => {
            setShow(null);
            setWant(null);
            setShown(how);
            setRaced(by);
          }}
        />
      )}
      <GuestList
        open={listing}
        onClose={() => {
          setListing(false);
          setWant(null);
        }}
        lang={lang}
        season={feast}
        want={want}
        onWant={setWant}
        onStart={lend}
      />
      {gate}
      <TruthOwn
        open={ai.open}
        onClose={ai.close}
        lang={lang}
        list={ownList}
        heart={heart}
        onAdd={addOwn}
        onRemove={removeOwn}
        ai={
          ai.status && (ai.status.on || ai.off)
            ? { left: ai.status.left, off: ai.off ?? (ai.status.on ? null : "key"), busy: ai.busy, onDeal: (theme) => void ai.deal(heat, theme, players.length, heart) }
            : undefined
        }
      />
      <TruthPeople
        open={peopleOpen}
        onClose={() => setPeopleOpen(false)}
        lang={lang}
        people={seats}
        limits={limits}
        onLimits={setLimitsOf}
        onAdd={(name) => setPlayers((list) => joined(list, name, lang))}
        onRemove={(ids) => setPlayers((list) => list.filter((p) => !ids.includes(p.id)))}
        onRename={(id, name) => setPlayers((list) => renamed(list, id, name))}
        onArrange={() => {
          setPeopleOpen(false);
          setWantSeats(true);
        }}
        later={phase !== "spin"}
      />
      {shot.sheet}
    </GameShell>
  );
}
