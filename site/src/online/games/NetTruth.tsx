import { AnimatePresence } from "motion/react";
import { Armchair, Dices, Ear, Music2, PenLine, Play, Plus, RefreshCw, ShieldCheck, Trophy } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { seatColor } from "../../account/Avatar";
import { lookOf, sayNo, saysNo, type Limit } from "../../data/truthDare";
import { asKnown, followed, forAll, GUESTS, racedSays, type Guest } from "../../data/truthGuests";
import { durationOf } from "../../lib/duration";
import { reduced } from "../../lib/motion";
import { refreshAudio, unlockAudio } from "../../lib/audio/core";
import { haptic } from "../../lib/sfx";
import { otherHalves } from "../../lib/tongues";
import { tongueOf, type Tongue } from "../../shared/tongue";
import { UI } from "../../i18n";
import { useWakeLock } from "../../party/sensors";
import { useBackCloses } from "../../router";
import { heldCounts } from "../../split/held";
import type { TruthShown, TruthTally, TruthView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { Button, Pill, Sheet } from "../../ui";
import { seatArt, warm } from "../../games/rogueArt";
import { fetchFollow, GuestFollow } from "../../games/guest/GuestFollow";
import { GuestList } from "../../games/guest/GuestList";
import { GuestStage, startsHere, type GuestHandle } from "../../games/guest/GuestStage";
import { dareOf, GuestFoot, watchSays } from "../../games/guest/TruthGuest";
import { recordFor } from "../../shared/kingPlay";
import { CardWords, kindName, TruthCard, TruthFuse, TruthPicks, type CardHandle, type CardKind, type Slots } from "../../games/TruthCard";
import type { Face } from "../../games/TruthDumpling";
import { amongThem, FeastPill, useFeast } from "../../games/TruthFest";
import { worldSays } from "../../games/TruthFrom";
import { TruthFinale } from "../../games/TruthFinale";
import { TruthLimits, readLimits, writeLimits } from "../../games/TruthLimits";
import { TruthOwn } from "../../games/TruthOwn";
import { TruthRecap } from "../../games/TruthRecap";
import { carryFrom, OwnPill, useCarry, useKeyFocus, useNoDoubleTap, WarmPill, WhoUp } from "../../games/TruthReveal";
import { More } from "../../games/Setup";
import { TruthRules } from "../../games/TruthRules";
import { EndButton, EndChoice, HeatBar, heatNote, isLate, LateHint, TruthSetup, useGrownUps, useTurned } from "../../games/TruthSetup";
import { useShot, type Kept } from "../../games/TruthShot";
import { hop, seatUnder, TruthTable, type SeatMoves } from "../../games/TruthTable";
import { WhisperCoin, WhisperNamed, WhisperNames, WhisperRead } from "../../games/TruthWhisper";
import { fairSeats } from "../../shared/truthFair";
import { TruthRoom, useSpinMood, type RoomMood } from "../../games/TruthRoom";
import { asideOf, cardSays, markMet, meant, meantSays, readMet } from "../../games/truthRules";
import { truthSfx } from "../../games/truthSound";
import { NetFrame } from "../NetFrame";
import { onTv } from "../onTv";
import { useReached, useRoom } from "../RoomContext";
import { useNetSpin } from "../useNetSpin";
import { HostButton, useYourTurn, Waiting } from "./common";
import { hueOf, Sits, sitting, timesOf, toyOf, useBottleAt, useRested, useRing, useRises, useSway, wearOf } from "./truthSeat";
import "../../games/TruthDare.css";

/** The cork's way up and down (TruthTable), after which the two cards come up. */
const CORK_MS = 430;
/** Whoever was picked has pressed nothing for this long: the host can pick for them (their phone may be dark, flat or lost). */
const FOR_THEM_MS = 8000;

/**
 * 真心话大冒险 online: the same table, cards and whisper as on one phone (games/TruthDare.tsx), on
 * every phone at once. The one whose turn it is spins; whoever the bottle picks chooses on their own
 * phone, and the card turns over on all of them together.
 */
/** 猜歌名 for a dare: its own file, when a card wants it */
const RaceTable = lazy(() => import("../../games/guest/RaceTable"));

/** Up to this many the host moves about by hand; with more, they count off. */
const COUNTS = 4;

export function NetTruth({ v: view, onLeave }: { v: TruthView; onLeave: () => void }) {
  const v = useMemo(() => asKnown(view), [view]);
  const { room, me, isHost, act, g, nameOf, now } = useRoom();
  const { ui, tr, lang, sound, tvSound } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const feast = useFeast();
  useWakeLock(true);
  useEffect(() => heldCounts(), []);
  // the ring is the players, slot for slot as the server counts them (someone just watching isn't on it).
  // Whoever holds this phone is at the bottom of it, as at the real table: the others are where they are
  const { seats, placed, sit } = useRing();
  const count = Math.max(2, seats.length);
  const mySeat = seats.findIndex((s) => s.id === me);
  const turn = mySeat < 0 ? 0 : 180 - (mySeat * 360) / count;

  // the bottle rests where it last pointed. A phone that comes back in the middle of a spin hasn't
  // seen it turn: there it waits at whoever spins it, or it would know before everyone else
  const stopped = useRested(v.revealAt);
  const watched = useRef(false);
  const chosenAt = v.chosen ? seats.findIndex((s) => s.id === v.chosen) : -1;
  const rest = useBottleAt(seats, v.phase === "choose" && !stopped && !watched.current && !reduced() ? v.spinner : v.chosen, v.spinner);

  // a fair bottle: never the one spinning, nobody away, nobody picked far more often than the rest
  const fair = useMemo(
    () =>
      new Set(
        fairSeats(
          seats.map((s) => s.id),
          { spinner: v.spinner, picked: v.picked, head: v.head, away: (id) => !seats.find((s) => s.id === id)?.on },
        ),
      ),
    [seats, v.spinner, v.picked, v.head],
  );
  /** the host is putting everyone where they really sit */
  const [arranging, setArranging] = useState(false);
  const mySpin = v.phase === "spin" && v.spinner === me && !v.show;
  const { table, weak, sent: onItsWay } = useNetSpin({ scope: "truth", count, canSpin: mySpin && !arranging, rest, friction: 1.1, tick: 0.55, pointer: true, still: reduced(), allow: (i) => fair.has(seats[i]?.id ?? "") });
  watched.current = table.spinning || (watched.current && v.phase !== "spin");
  const sway = useSway(table, seats.map((s) => s.id).join(), turn, rest);
  const landed = stopped && !table.spinning;
  const chosenMe = v.chosen === me;
  const choosing = v.phase === "choose" && landed;
  useYourTurn(mySpin);
  useYourTurn(choosing && chosenMe);

  /** the host may pick for whoever the bottle picked: their own phone hasn't, for a good while */
  const [forThem, setForThem] = useState(false);
  const waitsOn = choosing && isHost && !chosenMe ? v.chosen : null;
  useEffect(() => {
    setForThem(false);
    if (!waitsOn) return;
    const id = window.setTimeout(() => setForThem(true), FOR_THEM_MS);
    return () => window.clearTimeout(id);
  }, [waitsOn]);

  /* ---------- everyone where they really sit (the host puts them there, for the whole table) ---------- */
  const mayArrange = isHost && mySeat >= 0 && seats.length > 2 && v.phase === "spin" && !table.spinning;
  // (somebody spun it meanwhile, or the crown went to another phone)
  useEffect(() => {
    if (arranging && !mayArrange) setArranging(false);
  }, [arranging, mayArrange]);
  const seated = () => {
    // (looked at and left as it was counts too)
    if (!placed) sit(seats.map((s) => s.id));
    setArranging(false);
  };
  // the phone's back: done arranging, not out of the game
  useBackCloses(arranging, seated);
  const moves: SeatMoves | undefined = mayArrange
    ? {
        on: arranging,
        own: mySeat,
        ready: true,
        onHold: () => setArranging(true),
        onSwap: (a, b) => {
          const order = seats.map((s) => s.id);
          [order[a], order[b]] = [order[b], order[a]];
          sit(order);
          if (sound) truthSfx.poke(b);
        },
      }
    : undefined;
  const landings = Object.values(v.picked ?? {}).reduce((n, x) => n + x, 0);
  /** 结算: the host has ended it; and, when the film is over, the scoreboard has taken the table's place */
  const over = v.phase === "end";
  const [board, setBoard] = useState(false);
  useEffect(() => {
    if (!over) setBoard(false);
  }, [over]);
  // (once they know how to spin, a word about the seats; whoever sits down after that is asked on their own phone, table/Count.tsx)
  const askSeats = mayArrange && !arranging && !placed && !room?.late?.length && landings > 0 && landings < 5;
  /** more than a few of them: each says where they are, on their own phone (one of them can still be held, and put somewhere else) */
  const counts = seats.length > COUNTS;
  const seatThem = () => (counts ? act({ a: "line" }) : setArranging(true));
  /** the others hear that the seats are right now */
  const [seatsSaid, setSeatsSaid] = useState(false);
  const placedWas = useRef(placed);
  useEffect(() => {
    const was = placedWas.current;
    placedWas.current = placed;
    if (!placed || was || isHost) return;
    setSeatsSaid(true);
    const id = window.setTimeout(() => setSeatsSaid(false), 5000);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placed]);

  // 悄悄话: the one picked reads it alone; a name, then the coin (every phone sees it land at flipAt)
  const kind: CardKind = v.kind ?? "truth";
  const secret = v.kind === "secret";
  const coinDown = useReached(v.flipAt ?? 0);
  const coin = v.named && coinDown ? (v.coin ?? null) : null;
  /** tails: whoever was named may take the penalty to see it (not someone who named themselves: they've read it) */
  const mayPay = secret && coin === "hidden" && v.named !== v.chosen;
  useYourTurn(mayPay && v.named === me);
  /** they've had a look, then covered it and said a name */
  const [seen, setSeen] = useState(false);
  const [asked, setAsked] = useState(false);
  const cardKey = `${v.chosen}-${v.kind}-${secret && !chosenMe ? "" : cardSays(v)}`;
  useEffect(() => {
    setSeen(false);
    setAsked(false);
  }, [cardKey, v.phase]);

  const { pick: pickHeat, gate } = useGrownUps((h) => {
    g("heat", { heat: h });
    if (sound) truthSfx.beat(h);
  });
  /** 只玩走心, the host's to turn on: every phone goes candlelit with it */
  const heart = !!v.heart;
  const hadHeart = useRef(heart);
  if (heart) hadHeart.current = true;
  const look = lookOf(v.heat, heart);
  const setHeart = (on: boolean) => {
    g("heart", { on });
    haptic(on ? [12, 90, 12] : 8);
    if (sound) truthSfx.hearts(on);
  };
  const newHeat = useTurned(v.heat, heart);

  /* ---------- the table ---------- */
  const stage = useRef<HTMLDivElement>(null);
  const seatEl = (id: string | null | undefined) => stage.current?.querySelectorAll<HTMLElement>(".td-seat")[seats.findIndex((s) => s.id === id)];
  const faceOf = (id: string | null | undefined) => seatEl(id)?.querySelector<HTMLElement>(".td-seat-face");
  const start = useRef({ x: 0, y: 0, early: false });
  const [nudged, setNudged] = useState(false);
  const tapped = useRef(false);
  const told = useRef(weak);
  useEffect(() => {
    // (once it has rolled to a stop: until then the hint's place says it's spinning)
    if (table.spinning || weak === told.current) return;
    told.current = weak;
    if (tapped.current) return;
    setNudged(true);
    const id = window.setTimeout(() => setNudged(false), 1800);
    return () => {
      window.clearTimeout(id);
      setNudged(false);
    };
  }, [weak, table.spinning]);
  const hands = {
    ...table.handlers,
    onPointerDown: (e: ReactPointerEvent<Element>) => {
      start.current = { x: e.clientX, y: e.clientY, early: early() };
      tapped.current = false;
      if (!onItsWay.current && !start.current.early) table.handlers.onPointerDown(e);
    },
    // a tap on the table spins it too
    onPointerUp: (e: ReactPointerEvent<Element>) => {
      if (start.current.early) return;
      const still = Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) < 8 && !table.wasDragged();
      tapped.current = still;
      table.handlers.onPointerUp(e);
      if (!still || v.phase !== "spin" || table.spinning) return;
      // (someone to poke while you wait)
      const hit = seatUnder(stage.current, e.clientX, e.clientY);
      if (hit >= 0) {
        if (sound) truthSfx.poke(hit);
        haptic(8);
        hop(stage.current, hit, "phew");
      } else if (mySpin) table.flick();
    },
  };

  /** the bottle's landings this phone has seen: each pops the cork and lights the room */
  const [pop, setPop] = useState(0);
  /** the cork has come down and the two cards are up */
  const [up, setUp] = useState(v.phase === "card" || choosing);
  const landedWas = useRef(choosing);
  useEffect(() => {
    const was = landedWas.current;
    landedWas.current = choosing;
    if (!choosing || was) return;
    // (who came back halfway: it stands at the one it picked as everyone else's stops)
    if (table.frontIndex !== rest) table.jump(rest);
    setPop((n) => n + 1);
    if (!sound) return;
    truthSfx.landed(look, true);
    truthSfx.cork();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choosing]);
  const risen = useRef(up);
  risen.current = up;
  const rise = useCallback(() => {
    if (risen.current) return;
    risen.current = true;
    truthSfx.dealt();
    setUp(true);
  }, []);
  useEffect(() => {
    if (v.phase === "spin") setUp(false);
    else if (v.phase === "card") setUp(true);
    else if (choosing) {
      const id = window.setTimeout(rise, reduced() ? 0 : CORK_MS + 80);
      return () => window.clearTimeout(id);
    }
  }, [v.phase, choosing, rise]);

  /* ---------- sounds, for the whole table to hear ---------- */
  // a heartbeat as the bottle crawls; the choice; applause when a truth is told or a dare done; the coin
  const spinMood = useSpinMood(table.rotation, () => sound && truthSfx.beat(look));
  const phaseWas = useRef(v.phase);
  useEffect(() => {
    const was = phaseWas.current;
    phaseWas.current = v.phase;
    if (v.phase !== "card" || was === "card" || !sound || !v.kind || v.rand) return;
    truthSfx.picked(v.kind);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.phase]);
  const [cheer, setCheer] = useState<{ id: string; n: number; warm?: boolean } | null>(null);
  /** the card that is up, or was last, is one of 走心 */
  const heartfelt = useRef(false);
  if (v.phase === "card") heartfelt.current = !!v.warm;
  const mood = useRef<Face>("phew");
  const did = useRef(v.tally);
  useEffect(() => {
    const was = did.current ?? {};
    did.current = v.tally;
    const made = (t: { t?: number; d?: number } | undefined) => (t?.t ?? 0) + (t?.d ?? 0);
    const who = Object.keys(v.tally ?? {}).find((id) => made(v.tally?.[id]) > made(was[id]));
    if (!who) return;
    if (sound) truthSfx.done();
    setCheer((c) => ({ id: who, n: (c?.n ?? 0) + 1, warm: heartfelt.current }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.tally]);
  useEffect(() => {
    if (v.named && !coinDown && sound) truthSfx.coinUp();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.named]);
  useEffect(() => {
    if (coin && sound) truthSfx.coinDown();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coin]);

  /* ---------- the card ---------- */
  const slots = useRef<Slots>({});
  const scene = useRef<HTMLDivElement>(null);
  const card = useRef<CardHandle>(null);
  /** 听天由命: the light jumps between the two on every phone before the card turns over */
  const [fated, setFated] = useState(v.phase === "card");
  useEffect(() => {
    if (v.phase !== "card") setFated(false);
  }, [v.phase]);
  const fating = v.phase === "card" && !!v.rand && !fated && !secret;
  const open = v.phase === "card" && !fating;
  /** a card that was already on the table when this phone came back doesn't fly in again */
  const arrived = useRef(v.phase === "card" ? cardKey : "");
  const from = () => {
    if (arrived.current === cardKey) return null;
    const lay = slots.current[kind];
    if (lay && !turned.current) return lay;
    // a swap, or a whisper: up from the pile under the table
    const r = scene.current?.getBoundingClientRect();
    return r ? new DOMRect(r.left + r.width / 2 - 45, r.bottom - 20, 90, 120) : null;
  };
  /** a card has turned over this round already: the next one is a swap */
  const turned = useRef(false);
  const flown = useRef<{ key: string; from: DOMRect | null }>({ key: "", from: null });
  if (open && flown.current.key !== cardKey) {
    flown.current = { key: cardKey, from: from() };
    turned.current = true;
  }
  useEffect(() => {
    if (v.phase !== "card") {
      turned.current = false;
      arrived.current = "";
      flown.current = { key: "", from: null };
    }
  }, [v.phase]);

  const chosenSeat = chosenAt >= 0 ? seats[chosenAt] : undefined;

  /* ---------- 串场: a dare played with a piece of another game (games/guest/) ---------- */
  const cardGuest = open ? v.guest : undefined;
  const show = v.show;
  /** a big screen shows what everybody plays; what's for the one picked is on their own phone */
  const showsOn = (guest: Guest) => (forAll(guest) && onTv(room) ? "tv" : "phone");
  const guestStage = useRef<GuestHandle>(null);
  /** it plays on this phone: from the tap itself on (an iPhone gives the sound to a tap only), whatever the line says meanwhile */
  const [lent, setLent] = useState<{ guest: Guest; at: number } | null>(null);
  // (猜歌名 isn't on anybody's phone: it's on all of them)
  const onMine = show?.on === "phone" && show.by === me && show.guest.game !== "tune";
  /** 猜歌名, for this card: that game itself comes up on every screen (games/guest/RaceTable.tsx), and this table is out of sight meanwhile */
  const race = [show?.guest, cardGuest].find((x) => x?.game === "tune") as Extract<Guest, { game: "tune" }> | undefined;
  const [away, setAway] = useState(false);
  /** whom they race, when the table hasn't said how it sits */
  const [rival, setRival] = useState(false);
  const goRace = (to?: string) => {
    setRival(false);
    g("show", { on: "phone", with: to, rec: recordFor(zh ? "zh" : "en", new Date(), Math.random) });
  };
  const heard = useRef(false);
  const begunHere = useRef(false);
  useEffect(() => {
    if (!lent) {
      heard.current = false;
      // (the page was opened again in the middle of it: back to the card, which can have it once more)
      if (onMine && !begunHere.current) g("showOver", { at: show?.at });
    } else if (onMine) heard.current = true;
    // (stopped from another phone)
    else if (heard.current) setLent(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lent, onMine]);
  /** 来一段, between two spins, for the host: the list, and which one */
  const [listing, setListing] = useState(false);
  const [want, setWant] = useState<Guest | null>(null);
  const lend = (guest: Guest, on = showsOn(guest)) => {
    const at = Date.now();
    haptic(12);
    if (guest.game === "tune") {
      unlockAudio();
      const to = whom?.who.length === 1 ? whom.who[0].id : seats.length === 2 ? seats.find((s) => s.id !== me)?.id : undefined;
      if (guest.how === "duel" && !to) setRival(true);
      else goRace(to);
      return;
    }
    if (on === "phone") {
      // (off the TV and onto this phone: its stage isn't here yet)
      if (guestStage.current) guestStage.current.tap();
      else startsHere(guest, tvSound);
      begunHere.current = true;
      setLent({ guest, at });
    } else setWant(null);
    g("show", { on, guest, seed: at });
  };
  /** 你画我猜, 戏精大赏: this phone (or the one with the other part) says how far along it is, and the other screens follow */
  const tell = (to: Record<string, unknown>) => g("showAt", { ...to, at: show?.at });
  const lentOver = (how: TruthShown) => {
    setLent(null);
    setWant(null);
    g("showOver", { how });
  };
  // (their files, while the card is read: whoever draws or acts, the others' screens go along)
  useEffect(() => {
    if (cardGuest && !chosenMe && (cardGuest.game === "act" || !onTv(room))) fetchFollow(cardGuest, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardGuest, chosenMe]);
  /** may stop it, or have it get on with the dance */
  const runsIt = !!show && (chosenMe || isHost || show.by === me);
  const showSays = show && (show.on === "tv" && room?.mute ? (zh ? "电视还没有声音，去点一下它" : "The TV is silent. Go and tap it once") : watchSays(show, show.by === me ? (zh ? "你" : "you") : nameOf(show.by), zh, onTv(room)));
  /** what waits behind the card, or plays, on this phone (a big screen has its own) */
  const waits = cardGuest && chosenMe ? cardGuest : want;
  const stageGuest = lent?.guest ?? (waits && waits.game !== "tune" && showsOn(waits) === "phone" ? waits : undefined);
  /* the card as a picture, now or once its round is over (games/TruthShot.tsx), on any phone at the table;
     a whisper is nobody else's business */
  const shot = useShot();
  const picture: Kept | null =
    open && !secret && v.prompt && chosenSeat ? { kind: kind as "truth" | "dare", heat: v.heat, words: v.prompt, color: hueOf(chosenSeat), wear: wearOf(chosenSeat, room?.host), toy: toyOf(chosenSeat), name: chosenSeat.name, dry: custom, feast: v.season, world: v.from } : null;
  const lying = useRef<{ card: Kept | null; id: string; was: TruthTally | undefined } | null>(null);
  if (v.phase === "card" && v.chosen && (picture || secret)) lying.current = { card: picture, id: v.chosen, was: v.tally?.[v.chosen] };
  useEffect(() => {
    const it = lying.current;
    if (v.phase === "card" || !it) return;
    lying.current = null;
    // how it went is in the tally the round ended with (a card the host skipped went neither way)
    const now = v.tally?.[it.id];
    const more = (key: keyof TruthTally) => (now?.[key] ?? 0) > (it.was?.[key] ?? 0);
    shot.over(it.card && { ...it.card, how: more("p") ? "paid" : more("t") || more("d") ? "done" : undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.phase]);
  // (their picture for the stamp, in case they'd rather pay: Overlays)
  const upNow = chosenSeat && landed ? seatColor(chosenSeat) : -1;
  useEffect(() => {
    if (upNow >= 0) warm(seatArt(upNow, custom ? "wow" : "drink"));
  }, [upNow, custom]);
  const name = chosenMe ? ui("yourTurnNow") : nameOf(v.chosen);
  const showing = up && !!v.chosen && (v.phase === "card" || choosing);
  const place = open ? "card" : "choose";
  const lastUp = useRef(v.chosen);
  if (v.chosen) lastUp.current = v.chosen;
  const carry = useCarry(
    showing ? `${place}-${v.chosen}` : "",
    () => faceOf(v.chosen)?.getBoundingClientRect(),
    (at) => {
      carryFrom(faceOf(lastUp.current), at);
      hop(
        stage.current,
        seats.findIndex((x) => x.id === lastUp.current),
        mood.current,
      );
      mood.current = "phew";
    },
  );
  const whole = useRef<HTMLDivElement>(null);
  useKeyFocus(whole, `${v.phase}-${showing}-${open}-${asked}-${!!coin}-${board}`);
  const { early, guard } = useNoDoubleTap(`${v.phase}-${open}-${cardKey}-${asked}-${v.named}-${!!coin}-${arranging}-${forThem}-${board}`);
  const seconds = v.prompt && !secret ? durationOf(v.prompt) : null;
  const doneWord = v.kind === "truth" ? (zh ? "答完了" : "I answered") : zh ? "做到了" : "I did it";
  const pass = () => {
    mood.current = "hit";
    g("pass");
  };
  const done = () => g("done");

  /* ---------- the sheets ---------- */
  const [ownOpen, setOwnOpen] = useState(false);
  /** how the last card this phone wrote reads in the other language, once that has come */
  const [wrote, setWrote] = useState<{ too: string; lang: Tongue } | null>(null);
  const latest = useRef("");
  const everybody = useRef<string[]>([]);
  everybody.current = (room?.seats ?? []).map((s) => s.name);
  const addOwn = (k: "truth" | "dare", text: string) => {
    g("add", { kind: k, text });
    setWrote(null);
    latest.current = text;
    const names = everybody.current;
    void otherHalves([{ kind: k, text }], names).then(([too]) => {
      if (!too) return;
      g("too", { kind: k, text, too });
      if (latest.current === text) setWrote({ too, lang: tongueOf(text, names) === "zh" ? "en" : "zh" });
    });
  };
  // (the phone that wrote it is still at it, or couldn't, or has gone: now that everybody can read the card, the one it is for asks)
  const bare = v.bare && (chosenMe || (isHost && !chosenSeat?.on)) ? cardSays(v) : undefined;
  useEffect(() => {
    if (!bare) return;
    const id = window.setTimeout(() => {
      void otherHalves([{ kind: v.kind === "dare" ? "dare" : "truth", text: bare }], everybody.current).then(([too]) => too && g("too", { kind: v.kind, text: bare, too }));
    }, 1500);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bare]);
  const slips = v.slips ?? { truth: 0, dare: 0, mine: 0 };
  const waiting = slips.truth + slips.dare;
  // my limits: kept on this phone, sent to the table whenever a game starts without them
  const [limitsOpen, setLimitsOpen] = useState(false);
  const [recapOpen, setRecapOpen] = useState(false);
  const [mine, setMine] = useState<Limit[]>(() => readLimits().me ?? []);
  // (an iPhone may have lost the sound since the last game, lib/audio/core.ts: as GameShell does on one phone)
  useEffect(() => void refreshAudio(), []);
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current || !v.limits) return;
    sent.current = true;
    if (!v.limits.length && mine.length) g("limits", { list: mine });
    // ...and the cards this phone has met, on any evening: the table deals the others first
    g("met", { list: readMet() });
  }, [v.limits, mine, g]);
  // (whatever it shows it has met now, somebody else's too)
  useEffect(() => {
    if (v.kind && v.card !== undefined) markMet(v.kind, v.card);
  }, [v.kind, v.card]);
  const setMyLimits = (list: Limit[]) => {
    setMine(list);
    writeLimits({ ...readLimits(), me: list });
    g("limits", { list });
  };

  const roomMood: RoomMood = v.phase === "spin" || over || (v.phase === "choose" && !landed) ? spinMood : v.phase === "choose" ? "picked" : secret && !v.named ? "secret" : "card";
  const host = room?.host;
  const rises = useRises(seats, host);
  const ring = useMemo(
    () => seats.map((s, i) => ({ id: s.id, name: s.name, color: hueOf(s), ...sitting(s, host), rise: rises[i], dots: v.tally?.[s.id]?.p, times: timesOf(v, s.id, up), away: !s.on, me: s.id === me })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [seats, v.tally, v.picked, v.phase, up, me, host, rises.join()],
  );
  const people = seats.map((s) => ({ id: s.id, name: s.name, face: <Sits seat={s} host={host} /> }));
  const personOf = (s: (typeof seats)[number]) => ({ id: s.id, name: s.name, color: hueOf(s), hat: s.h });
  /** everybody, whoever it is about first */
  const onStage = (first: string | null) => [...seats].sort((a, b) => Number(b.id === first) - Number(a.id === first)).map(personOf);
  const namedAt = v.named ? seats.findIndex((s) => s.id === v.named) : -1;
  /** 左边的人, 对面的人…: who that is, once the table knows how they really sit (with two there's only the other one) */
  const whom = open && !secret && v.prompt && (placed || seats.length === 2) ? meant(v.prompt.zh, seats, v.chosen) : null;
  const meansMe = !!whom?.who.some((s) => s.id === me);
  useYourTurn(meansMe);
  const addCards = v.slips && (
    <button type="button" className="btn btn-quiet btn-sm own-open" onClick={() => setOwnOpen(true)} aria-label={(zh ? "加题" : "Add cards") + (waiting > 0 ? ` (${waiting})` : "")}>
      <Plus aria-hidden="true" />
      <span>{zh ? "加题" : "Cards"}</span>
      {waiting > 0 && (
        <span key={waiting} className="own-badge">
          {waiting}
        </span>
      )}
    </button>
  );

  // each moment's buttons, or what everyone else is waiting for (with the host's way past it, and a
  // way to slip a card into the pile while someone else is up)
  const skip = (x: string, at: string) => <HostButton onClick={() => g(x, { at })}>{ui("skip")}</HostButton>;
  const buttons =
    over ? (
      !board ? null : isHost ? (
        <EndChoice onBack={() => g("back")} onAgain={() => g("again")} />
      ) : (
        <Waiting>{zh ? "等桌主：接着玩，还是再来一局" : "Waiting for the host: keep playing or start again"}</Waiting>
      )
    ) : arranging ? (
      <Button size="lg" onClick={seated}>
        {zh ? "坐好了" : "Done"}
      </Button>
    ) : show ? (
      runsIt ? (
        <>
          <Button tone="quiet" size="lg" onClick={() => g("showOver", { at: show.at })}>
            {show.guest.game === "dance" ? (zh ? "不跳了" : "Stop dancing") : zh ? "不玩了" : "Stop"}
          </Button>
          {show.guest.game === "dance" && !show.go && (
            <Button size="lg" onClick={() => g("showGo", { at: show.at })}>
              {zh ? "会了，直接跳" : "Skip to the dance"}
            </Button>
          )}
        </>
      ) : (
        <Waiting>{showSays}</Waiting>
      )
    ) : v.phase === "spin" ? (
      mySpin ? (
        <Button size="lg" onClick={() => table.flick()} disabled={table.spinning}>
          {table.spinning ? ui("spinning") : zh ? "轮到你转瓶子" : "Your turn to spin"}
        </Button>
      ) : (
        <>
          <Waiting>{zh ? `等 ${nameOf(v.spinner)} 转瓶子` : `Waiting for ${nameOf(v.spinner)} to spin`}</Waiting>
          {skip("skip", `spin:${v.spinner}`)}
        </>
      )
    ) : v.phase === "choose" && !landed ? (
      <Waiting>{ui("spinning")}</Waiting>
    ) : v.phase === "choose" && chosenMe ? (
      <>
        {v.tally && (
          <Button tone="quiet" size="lg" icon={Ear} onClick={() => g("pick", { kind: "secret" })}>
            {kindName("secret", lang)}
          </Button>
        )}
        {v.rand !== undefined && (
          <Button tone="quiet" size="lg" icon={Dices} onClick={() => g("pick", { kind: "random" })}>
            {zh ? "听天由命" : "Surprise me"}
          </Button>
        )}
      </>
    ) : v.phase === "choose" ? (
      <>
        <Waiting>
          {forThem ? (
            <span>
              <span className="td-bit">{zh ? `${nameOf(v.chosen)} 的手机没反应？` : `${nameOf(v.chosen)}'s phone isn't working?`}</span> <span className="td-bit">{zh ? "你替 TA 点一张" : "Tap a card for them"}</span>
            </span>
          ) : zh ? (
            `等 ${nameOf(v.chosen)} 选一张`
          ) : (
            `Waiting for ${nameOf(v.chosen)} to pick a card`
          )}
        </Waiting>
        {!forThem && addCards}
        {skip("skip", `choose:${v.chosen}`)}
      </>
    ) : fating ? (
      <Waiting>{zh ? "听天由命……" : "Random pick…"}</Waiting>
    ) : secret && v.named ? (
      !coin ? (
        <Waiting>{zh ? "看好了……" : "Watch the coin…"}</Waiting>
      ) : (
        <>
          {mayPay && v.named === me && (
            <Button tone="danger" size="lg" onClick={() => g("peek")}>
              {zh ? "认罚看题" : "Penalty to see it"}
            </Button>
          )}
          {chosenMe ? (
            <Button size="lg" tone={mayPay && v.named === me ? "quiet" : "primary"} onClick={done}>
              {zh ? "下一轮" : "Next round"}
            </Button>
          ) : (
            !(mayPay && v.named === me) && (
              <>
                <Waiting>
                  {mayPay
                    ? zh
                      ? `${nameOf(v.named)} 认罚就能看到问题`
                      : `${nameOf(v.named)} can take the penalty to see it`
                    : zh
                      ? `等 ${nameOf(v.chosen)} 开始下一轮`
                      : `Waiting for ${nameOf(v.chosen)} to start the next round`}
                </Waiting>
                {skip("done", `card:${v.chosen}`)}
              </>
            )
          )}
        </>
      )
    ) : chosenMe ? (
      secret ? (
        asked ? (
          <p className="td-says">{zh ? "大声说出一个名字，再点一下是谁" : "Say a name out loud, then tap that person"}</p>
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
          {cardGuest && !v.shown ? (
            <Button size="lg" icon={Play} onClick={() => lend(cardGuest)}>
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
      )
    ) : (
      <>
        <Waiting>
          {secret
            ? zh
              ? `等 ${nameOf(v.chosen)} 说出一个名字`
              : `Waiting for ${nameOf(v.chosen)} to say a name`
            : v.kind === "truth"
              ? zh
                ? `听 ${nameOf(v.chosen)} 说`
                : `Listen to ${nameOf(v.chosen)}`
              : zh
                ? `看 ${nameOf(v.chosen)} 做`
                : `Watch ${nameOf(v.chosen)}`}
        </Waiting>
        {addCards}
        {skip("done", `card:${v.chosen}`)}
      </>
    );

  /* what's on a whisper's card, for the one reading it and for everyone else */
  const whisper = v.named ? (
    <div className="td-coin">
      <WhisperNamed
        by={nameOf(v.chosen)}
        name={nameOf(v.named)}
        face={namedAt >= 0 && <Sits seat={seats[namedAt]} host={host} face={coin ? "picked" : "near"} size={44} />}
        lang={lang}
        mine={chosenMe}
      />
      {coin === "open" && v.prompt ? <CardWords text={tr(v.prompt)} /> : <WhisperCoin landed={coin} lang={lang} named={mayPay && v.named !== me ? nameOf(v.named) : undefined} />}
      {coin === "open" && v.prompt && <p className="td-note">{zh ? "问题公开了，大家都能看" : "Now everyone can see the question"}</p>}
    </div>
  ) : chosenMe && v.prompt ? (
    asked ? (
      <WhisperNames people={people} lang={lang} ask={zh ? "你说的是谁？" : "Who did you name?"} onPick={(who) => g("name", { who })} />
    ) : (
      <WhisperRead text={tr(v.prompt)} says={zh ? "一个关于在座的人的问题，只有你看得到" : "A question about the people here. Only you will see it."} lang={lang} onRead={() => setSeen(true)} world={v.from} />
    )
  ) : (
    <div className="td-hush">
      <div className="td-hush-cover is-shut">
        <Ear aria-hidden="true" />
        <p>{zh ? `${nameOf(v.chosen)} 在看一个只有 TA 看得到的问题` : `${nameOf(v.chosen)} is reading a question only they can see`}</p>
      </div>
    </div>
  );

  return (
    <>
    <NetFrame title={UI.gameTruth} rules={<TruthRules lang={lang} net />} onLeave={onLeave} className={away ? "is-truth is-away" : undefined}>
      <TruthRoom heat={look} mood={roomMood} flash={pop} />
      <div ref={whole} onClickCapture={guard} className="td is-net" data-phase={v.phase} data-up={showing ? "" : undefined} data-heat={v.heat}>
        {!board && <HeatBar heat={v.heat} heart={heart} away={v.phase !== "spin" || table.spinning} onPick={isHost ? pickHeat : undefined} onHeart={setHeart} />}
        {!board && (
          <div ref={stage} className="td-stage" inert={showing || over || undefined}>
            <TruthTable
              seats={ring}
              slots={count}
              rotation={table.rotation}
              turn={turn}
              sway={sway}
              heat={look}
              dry={custom}
              lang={lang}
              picked={v.phase === "card" || choosing ? v.chosen : null}
              pop={pop}
              onBonk={() => {
                if (sound) truthSfx.bonk();
                haptic(chosenMe ? [18, 40, 18] : 12);
                rise();
              }}
              behind={showing}
              grab={mySpin && !table.spinning}
              handlers={hands}
              cheer={cheer}
              moves={moves}
            />
          </div>
        )}
        <div className="td-hint" aria-live="polite">
          {v.phase !== "spin" || table.spinning ? null : arranging ? (
            zh ? "瓶子就真的指着那个人，每部手机上都是" : "Then the bottle points at the real person, on every phone"
          ) : show ? (
            showSays
          ) : newHeat ? (
            heatNote(v.heat, zh, heart)
          ) : nudged ? (
            zh ? "再用力一点" : "A little harder"
          ) : askSeats ? (
            <button type="button" className="td-hotter td-ask-seats" onClick={seatThem}>
              <Armchair aria-hidden="true" />
              {counts ? (zh ? "报数，让小人坐到真实的位置" : "Count off for your real seats") : zh ? "让小人坐到真实的位置" : "Put everyone in their real seat"}
            </button>
          ) : isHost && isLate(landings) && !hadHeart.current ? (
            <LateHint onHeart={() => setHeart(true)} />
          ) : seatsSaid ? (
            zh ? "座位对上了，瓶子真的指着那个人" : "Real seats: the bottle now points at the real person"
          ) : mySpin ? (
            zh ? "拨一下瓶子，或点一下" : "Flick the bottle, or tap it"
          ) : null}
        </div>
        {arranging ? (
          <p className="td-seat-says" role="status">
            {zh ? "你在最下面，把别人拖到 TA 真实坐的位置" : "You are at the bottom. Drag the others to where they really sit"}
          </p>
        ) : (
          !board && (
            <TruthSetup
              away={v.phase !== "spin" || table.spinning || !!show || !!room?.line}
              says={[zh ? `${seats.length} 个人` : `${seats.length} people`, heart ? (zh ? "只玩走心" : "from the heart") : (amongThem(feast, lang) ?? worldSays(lang)), waiting > 0 ? (zh ? `加了 ${waiting} 题` : `${waiting} ${waiting === 1 ? "card" : "cards"} added`) : feast && !heart ? worldSays(lang) : !!v.slips && (zh ? "能自己加题" : "add cards")]}
            >
              <div className="set-list">
                {isHost && <More icon={<Music2 aria-hidden="true" />} label={zh ? "全桌来一段" : "Dance break"} note={zh ? "跳江南 Style、玩木头人，不用等抽到" : "Gangnam Style, freeze dance and more, any time"} onOpen={() => setListing(true)} />}
                {v.slips && <More icon={<PenLine aria-hidden="true" />} label={zh ? "加题" : "Add cards"} note={zh ? "没人知道是谁写的，加的先抽到" : "Nobody knows who wrote them. They come up first"} count={waiting} onOpen={() => setOwnOpen(true)} />}
                {v.limits && <More icon={<ShieldCheck aria-hidden="true" />} label={zh ? "我的底线" : "My limits"} note={zh ? "不想碰的，轮到你就跳过" : "You never get the cards you turn off"} count={mine.length} onOpen={() => setLimitsOpen(true)} />}
                {v.limits && <More icon={<Trophy aria-hidden="true" />} label={zh ? "这局小结" : "This game so far"} note={zh ? "谁被转到最多，谁认罚最多" : "Who got picked the most, who took the most penalties"} onOpen={() => setRecapOpen(true)} />}
                {mayArrange && (
                  <More
                    icon={<Armchair aria-hidden="true" />}
                    label={counts ? (zh ? "报数排座位" : "Count off for seats") : zh ? "排座位" : "Real seats"}
                    note={counts ? (zh ? "每人按一下手机，瓶子就真的指着人" : "Everyone taps once. Then the bottle points at the real person") : zh ? "照真实的位置坐，瓶子就真的指着人" : "Put everyone where they really sit. Then the bottle points at them"}
                    onOpen={seatThem}
                  />
                )}
              </div>
            </TruthSetup>
          )
        )}
        {!arranging && !over && isHost && landings > 0 && <EndButton away={v.phase !== "spin" || table.spinning} onEnd={() => g("end")} />}
        {!arranging && !over && shot.onTable}
        {over && (
          <TruthFinale
            key={v.endAt}
            guests={ring.map((p, i) => ({ id: p.id, name: p.name, color: p.color, me: p.me, face: <Sits seat={seats[i]} host={host} /> }))}
            picked={v.picked ?? {}}
            tally={v.tally ?? {}}
            been={v.been}
            heat={look}
            dry={custom}
            lang={lang}
            since={now() - (v.endAt ?? 0)}
            sound={sound}
            table={stage}
            onBoard={() => setBoard(true)}
          />
        )}

        <div ref={scene} className="td-scene" aria-live="polite" data-kind={open ? kind : undefined}>
          {showing && (
            <WhoUp
              ref={carry}
              place={place}
              name={name}
              face={<Sits seat={chosenSeat} host={host} face={fating ? "near" : !open || kind === "truth" ? "picked" : kind === "dare" ? "phew" : "idle"} size={104} />}
            >
              {v.rand && !v.season && !v.warm && (
                <Pill icon={Dices} tone="neutral">
                  {zh ? "听天由命" : "Random pick"}
                </Pill>
              )}
              {v.own && <OwnPill lang={lang} />}
              {v.season && open && <FeastPill season={v.season} lang={lang} />}
              {v.warm && open && (!secret || coin === "open") && <WarmPill lang={lang} />}
            </WhoUp>
          )}
          {showing && !open && (
            <TruthPicks lang={lang} slots={slots} onPick={(chosenMe || forThem) && v.phase === "choose" ? (k) => g("pick", { kind: k }) : undefined} fate={fating ? (kind as "truth" | "dare") : null} onFate={() => setFated(true)} />
          )}
          <AnimatePresence>
            {open && (v.prompt || secret) && (
              <TruthCard
                key={cardKey}
                ref={card}
                kind={kind}
                heat={v.heat}
                heart={heart}
                lang={lang}
                from={flown.current.from}
                text={v.prompt ? tr(v.prompt) : ""}
                yes={doneWord}
                no={zh ? "认罚" : "Penalty"}
                onSwipe={secret || !chosenMe ? undefined : (dir) => (dir > 0 ? done() : pass())}
                waits
                feast={v.season}
                world={!secret || coin === "open" ? v.from : undefined}
                guest={cardGuest}
                corner={
                  <span className="td-corner">
                    {chosenMe && v.swapLeft && !v.named && !asked && (
                      <button type="button" className="td-swap" onClick={() => g("swap")} aria-label={zh ? "换一张（每局一次）" : "Swap it (once a game)"}>
                        <RefreshCw aria-hidden="true" />
                        {zh ? "换一张" : "Swap"}
                      </button>
                    )}
                    {picture && shot.onCard(picture)}
                  </span>
                }
                who={whom && { faces: whom.who.map((s) => <Sits seat={s} host={host} />), says: meantSays(whom, zh, me), me: meansMe }}
                note={v.kind === "dare" && v.prompt && saysNo(v.prompt.zh) ? tr(sayNo(v.prompt.zh)) : undefined}
                foot={
                  cardGuest ? (
                    <GuestFoot
                      guest={cardGuest}
                      shown={v.shown}
                      out={v.raced && cardGuest.game === "tune" ? racedSays(cardGuest.how, { win: v.raced.win.map(nameOf), lose: v.raced.lose.map(nameOf) }, lang) : undefined}
                      watch={show ? showSays : undefined}
                      lang={lang}
                      onAgain={chosenMe ? () => lend(cardGuest) : undefined}
                      onPhone={show?.on === "tv" && chosenMe ? () => lend(cardGuest, "phone") : undefined}
                    />
                  ) : seconds !== null && v.prompt ? (
                    <TruthFuse key={cardSays(v)} seconds={seconds} lang={lang} />
                  ) : undefined
                }
              >
                {secret ? whisper : undefined}
              </TruthCard>
            )}
          </AnimatePresence>
        </div>

        <div className="td-dock" data-kind={open ? kind : undefined}>
          {buttons}
        </div>
      </div>

      {stageGuest && (
        <GuestStage
          key={stageGuest.game === "dance" ? stageGuest.song : stageGuest.game}
          ref={guestStage}
          guest={stageGuest}
          by={cardGuest ? dareOf(nameOf(v.chosen), lang) : undefined}
          playing={!!lent}
          go={onMine && show?.go}
          onGo={() => onMine && g("showGo")}
          lang={lang}
          heat={v.heat}
          who={nameOf(v.chosen)}
          people={onStage(v.chosen)}
          partner={whom?.who.length === 1 ? personOf(whom.who[0]) : undefined}
          aside={v.prompt ? asideOf(v.prompt.zh) : undefined}
          tell={tell}
          live={onMine ? show?.live : undefined}
          sound={sound}
          seed={lent?.at ?? 0}
          onOver={lentOver}
        />
      )}
      {show && !lent && followed(show.guest) && (
        <GuestFollow
          key={show.at}
          me={me ?? ""}
          show={show}
          lang={lang}
          heat={v.heat}
          by={nameOf(show.by)}
          face={<Sits seat={seats.find((s) => s.id === show.by)} host={room?.host} size={36} />}
          people={onStage(show.by)}
          aside={v.prompt ? asideOf(v.prompt.zh) : undefined}
          tell={tell}
          // (with a big screen the drawing is there, for everybody to look at together)
          here={!onTv(room)}
          tv={false}
          sound={sound}
          second={false}
          onQuit={isHost ? () => g("showOver", { at: show.at }) : undefined}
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
        onStart={(guest) => {
          setListing(false);
          lend(guest);
        }}
      />
      {gate}
      <TruthOwn
        open={ownOpen}
        onClose={() => setOwnOpen(false)}
        lang={lang}
        counts={slips}
        heart={heart}
        last={wrote}
        onAdd={addOwn}
        onClear={isHost ? () => g("clearOwn") : undefined}
      />
      <TruthLimits open={limitsOpen} onClose={() => setLimitsOpen(false)} lang={lang} limits={mine} onChange={setMyLimits} />
      <Sheet open={recapOpen} onClose={() => setRecapOpen(false)} lang={lang} title={zh ? "这局小结" : "This game so far"}>
        <TruthRecap lang={lang} people={people} picked={v.picked ?? {}} tally={v.tally ?? {}} penalties />
      </Sheet>
      {shot.sheet}
    </NetFrame>
    {race?.how === "duel" && (
      <Sheet open={rival} onClose={() => setRival(false)} lang={lang} title={zh ? "跟谁抢？" : "Who are you racing?"}>
        <div className="tg-act-mates">
          <div>
            {seats
              .filter((s) => s.id !== me)
              .map((s) => (
                <button key={s.id} type="button" onClick={() => goRace(s.id)}>
                  <Sits seat={s} host={host} size={56} />
                  <span>{s.name}</span>
                </button>
              ))}
          </div>
        </div>
      </Sheet>
    )}
    {race && (
      <Suspense fallback={null}>
        <RaceTable play={v.play} how={race.how} lang={lang} me={me ?? ""} nameOf={nameOf} runs={chosenMe || isHost} onAway={setAway} onLeave={onLeave} />
      </Suspense>
    )}
    </>
  );
}
