import { Dices, Flag, Share2, Undo2 } from "lucide-react";
import { animate, AnimatePresence, motion, motionValue, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionStyle, type MotionValue } from "motion/react";
import { createContext, memo, useCallback, useContext, useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { usePenaltyText, useStore } from "../store";
import { art } from "../lib/art";
import { confetti } from "../lib/confetti";
import { shuffle } from "../lib/random";
import { personHue } from "../lib/people";
import { haptic, sfx } from "../lib/sfx";
import { track } from "../lib/track";
import { speedOf, step, type Speed, type Trail } from "../lib/trail";
import { CARDS, CATS, FAMILY, FAMILY_ALL, MILD, SHOWS, type Cat, type Mode } from "../data/prompts";
import { UI, type T } from "../i18n";
import { Guest } from "../online/table/Guest";
import { awardsOf, FAMILY_FINGERS, familyFingers, FINGERS, type Fingers } from "../shared/prompts";
import { GameShell, usePenalty } from "./GameShell";
import { Resume, useKeepProgress } from "./Resume";
import { Choice, More, Toggle } from "./Setup";
import { CatTiles, CoverCard, PromptCard, PromptDeck, PromptsRecap, sayOf, ShowCard, Stamp, TitlesCard, toggled, TOY } from "./PromptCard";
import { PromptAi, PromptAiNote, usePromptsAi } from "./PromptAi";
import { PromptOwn } from "./PromptOwn";
import { PromptPeople } from "./PromptPeople";
import { freshFirst, markSeen, ownCard, readOwn, writeOwn, type OwnPrompt } from "./promptsRules";
import { again, crown, fit, lay, pay, slip, stage, swap, tap, tear, turn, type Dealt, type House, type Paid, type Table } from "./promptsTable";
import "./PromptDecks.css";

/**
 * 我从来没有 on one phone. One screen all night: the card, and everyone's face under it. Read it out;
 * whoever has done it taps their face; the card is thrown off either side, they drink, and the next
 * one is already there. What a card comes to and what's dealt next is in promptsTable.ts.
 */
type Kept = { t: Table; packs: Cat[]; fingers: Fingers; twists: boolean };

/** (a game kept from one kind of table isn't picked up at the other: 全家版 keeps under a number of its own) */
const KEPT = { friends: 4, family: 1004 };

export function PromptDecks({ onBack }: { onBack: () => void }) {
  const { family } = useStore();
  return (
    <Resume<Kept> game="prompts" version={family ? KEPT.family : KEPT.friends}>
      {(saved) => <PromptGame onBack={onBack} saved={saved} />}
    </Resume>
  );
}

/* ---------- a card in the hand ---------- */

/** Where a card is: moved by the finger, a throw or the way home. The card under it watches its `x`. */
type Place = { x: MotionValue<number>; y: MotionValue<number>; o: MotionValue<number> };
/** How far (px), or how fast (px/s), a card has to go sideways to leave. */
const FAR = 100;
const FAST = 450;
/** What a button throws with, as a thumb would. */
const FLICK: Speed = { x: 1500, y: -320 };

const home = (p: Place, v: Speed = { x: 0, y: 0 }) => {
  animate(p.x, 0, { type: "spring", stiffness: 480, damping: 32, velocity: v.x });
  animate(p.y, 0, { type: "spring", stiffness: 480, damping: 32, velocity: v.y });
};

/**
 * One card of the stack. The top one follows the finger both ways, tips toward where it's held and
 * catches the light; as it goes, the one under it comes up, its toy popping out last. Nothing here
 * waits for an animation: a card on its way back can be caught, and the next one thrown while the
 * last is still in the air. A face tapped under it doesn't draw it again: only what's on it does
 * (`what`, and `says` for the rest).
 */
const Layer = memo(function Layer({
  role,
  place,
  above,
  width,
  fresh,
  can,
  still,
  onThrow,
  onTouch,
  children,
}: {
  role: "up" | "next" | "gone";
  place: Place;
  /** where the card on top of this one is, or was */
  above: Place;
  width: number;
  /** dealt while the game is on: it comes up from below */
  fresh: boolean;
  can: boolean;
  still: boolean;
  /** these two stay the same all game */
  onThrow: (dir: number, v: Speed) => void;
  /** tapped, not thrown */
  onTouch: () => void;
  what: Dealt;
  says: string;
  children: (toy: MotionStyle) => ReactNode;
}) {
  // 0 on top, 1 under it, 2 not dealt yet; and what's left of that as the card above is pulled away
  const depth = useMotionValue(role !== "next" ? 0 : fresh && !still ? 2 : 1);
  useEffect(() => {
    if (role === "gone") return;
    const to = role === "next" ? 1 : 0;
    if (still) return depth.set(to);
    const run = animate(depth, to, role === "next" ? { type: "spring", stiffness: 260, damping: 30 } : { type: "spring", stiffness: 380, damping: 21 });
    return () => run.stop();
  }, [role, still, depth]);
  const low = useTransform([depth, above.x], ([d, x]: number[]) => d * (1 - 0.85 * Math.min(1, Math.abs(x) / (width * 0.7))));

  // held by its top half it swings one way, by its bottom half the other, as a real card does
  const grip = useRef(1);
  const rotate = useTransform([place.x, low], ([x, d]: number[]) => (x / width) * 14 * grip.current + Math.min(1, d) * 2.2 - 0.6);
  const y = useTransform([place.y, low], ([v, d]: number[]) => v + d * 10);
  const scale = useTransform(low, (d) => 1 - d * 0.035);
  const opacity = useTransform([place.o, low], ([o, d]: number[]) => o * Math.min(1, Math.max(0, 2 - d)));
  const shade = useTransform(low, (d) => Math.max(0, Math.min(1, d)) * 0.34);
  // the toy: flat in the deck, out as the card comes up, a little behind the card as it moves
  const toy: MotionStyle = {
    x: useTransform(place.x, (x) => x * -0.07),
    rotate: useTransform(place.x, (x) => x * 0.03),
    scale: useTransform(low, (d) => 1 - d * 0.5),
    opacity: useTransform(low, (d) => Math.min(1, Math.max(0, (0.75 - d) / 0.5))),
    transformOrigin: "50% 80%",
  };

  const tipX = useSpring(0, { stiffness: 320, damping: 24 });
  const tipY = useSpring(0, { stiffness: 320, damping: 24 });
  const glare = useSpring(0, { stiffness: 260, damping: 30 });
  const glareX = useMotionValue(0);
  const glareY = useMotionValue(0);
  const dragging = useRef(false);
  const from = useRef(0);
  // where the finger came down and went from there, and where the card was then: for a tap (motion's own
  // would make every card a stop for the Tab key, and calls a drag that ends on the card a tap) and a throw
  const trail = useRef<Trail>([]);
  const start = useRef(0);
  const hold = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - box.left) / box.width - 0.5;
    const py = (e.clientY - box.top) / box.height - 0.5;
    glareX.set(px * box.width);
    glareY.set(py * box.height);
    if (still) return;
    tipX.set(py * -9);
    tipY.set(px * 9);
    glare.set(1);
  };
  const letGo = () => {
    tipX.set(0);
    tipY.set(0);
    glare.set(0);
  };
  /** Let go here, this fast: gone, if that's far or fast enough, or back home. */
  const land = (x: number, v: Speed) => {
    const back = Math.sign(v.x) !== Math.sign(x) && Math.abs(v.x) > 250;
    if (!back && (Math.abs(x) > Math.min(FAR, width * 0.3) || (Math.abs(v.x) > FAST && Math.abs(x) > 10))) onThrow(Math.sign(x), v);
    else home(place, v);
  };

  return (
    <motion.div
      className={`pd-layer is-${role}`}
      aria-hidden={role === "up" ? undefined : true}
      style={{ x: place.x, y, rotate, scale, opacity, rotateX: tipX, rotateY: tipY }}
      drag={can ? "x" : false}
      dragMomentum={false}
      onPointerDown={(e) => {
        trail.current = can ? [step(e)] : [];
        start.current = place.x.get();
        if (!can) return;
        const box = e.currentTarget.getBoundingClientRect();
        if (Math.abs(place.x.get()) < 4) grip.current = e.clientY - box.top > box.height * 0.6 ? -1 : 1;
        hold(e);
      }}
      onPointerMove={(e) => {
        if (!can || !(e.buttons || e.pointerType === "touch")) return;
        hold(e);
        if (trail.current.length) trail.current.push(step(e));
      }}
      onPointerUp={(e) => {
        letGo();
        const [at] = trail.current;
        // (a drag that motion saw ends below)
        if (!can || dragging.current || !at) return;
        trail.current.push(step(e));
        const dx = e.clientX - at.x;
        const dy = e.clientY - at.y;
        const v = speedOf(trail.current);
        trail.current = [];
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
          // over before the page drew a single frame of it
          place.x.set(start.current + dx);
          land(start.current + dx, v);
        }
        // caught on its way home and let go again without a drag, or just tapped
        else if (Math.abs(place.x.get()) > 0.5) home(place);
        else if (Math.hypot(dx, dy) < 8) onTouch();
      }}
      onPointerCancel={() => {
        trail.current = [];
        letGo();
      }}
      onPointerLeave={letGo}
      onDragStart={() => {
        dragging.current = true;
        place.y.stop();
        from.current = place.y.get();
      }}
      onDrag={(_, info) => place.y.set(from.current + info.offset.y * 0.55)}
      onDragEnd={(e, { velocity }) => {
        dragging.current = false;
        letGo();
        const [at] = trail.current;
        if (at && e.type === "pointerup") {
          // (where the finger is, not where the last frame drew the card)
          const up = step(e as globalThis.PointerEvent);
          const v = speedOf([...trail.current, up]);
          trail.current = [];
          const x = start.current + up.x - at.x;
          place.x.set(x);
          land(x, v);
        } else land(place.x.get(), velocity);
      }}
    >
      {children(toy)}
      <motion.span className="pd-shade" style={{ opacity: shade }} aria-hidden="true" />
      {role === "up" && (
        <span className="pd-glare" aria-hidden="true">
          <motion.i style={{ x: glareX, y: glareY, opacity: glare }} />
        </span>
      )}
    </motion.div>
  );
}, (was, now) => (Object.keys(now) as (keyof typeof now)[]).every((k) => k === "children" || was[k] === now[k]));

/** The stamp on the card that's up. It lands without the card itself being drawn, or measured, again. */
const Stamped = createContext<{ key: number; says: string | null }>({ key: 0, says: null });
function StampOn({ card, kept, still }: { card: number; /** what a card in the air left with */ kept: string | null; still: boolean }) {
  const up = useContext(Stamped);
  const says = up.key === card ? up.says : kept;
  return (
    says && (
      <Stamp key={says} still={still}>
        {says}
      </Stamp>
    )
  );
}

/* ---------- 3·2·1 ---------- */

/** Each beat, and the last word held a little longer (game choreography, not a token). */
const COUNT_BEAT = 620;
const COUNT_GO = 760;

/**
 * 数到三: the glove counts it down for the whole table, and on the last beat everyone drinks (or
 * points) at once, so nobody can wait to see the others first. A tap anywhere skips it.
 */
function Countdown({ go, toy, sound, still, onDone }: { go: string; toy: string; sound: boolean; still: boolean; onDone: () => void }) {
  const [beat, setBeat] = useState(3);
  const done = useRef(onDone);
  done.current = onDone;
  const finished = useRef(false);
  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    done.current();
  };
  useEffect(() => {
    if (beat < 0) return finish();
    if (sound) {
      if (beat > 0) sfx.countdown(beat);
      else sfx.gong("small");
    }
    haptic(beat > 0 ? 12 : 40);
    const t = window.setTimeout(() => setBeat((b) => b - 1), beat > 0 ? COUNT_BEAT : COUNT_GO);
    return () => window.clearTimeout(t);
    // finish only reads refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beat, sound]);
  return (
    <motion.button type="button" className="pd-count" onClick={finish} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
      <span className="ui-visually-hidden">{go}</span>
      <AnimatePresence initial={false}>
        {beat >= 0 && (
          <motion.span
            key={beat}
            className={`pd-count-beat${beat === 0 ? " is-go" : ""}`}
            aria-hidden="true"
            initial={still ? { opacity: 0 } : { opacity: 0, scale: 0.5, rotate: beat % 2 ? 14 : -14, y: 60 }}
            animate={{ opacity: 1, scale: 1, rotate: 0, y: 0 }}
            exit={still ? { opacity: 0 } : { opacity: 0, scale: 1.35, transition: { duration: 0.16 } }}
            transition={{ type: "spring", stiffness: 560, damping: 24 }}
          >
            <img src={art("hero", beat > 0 ? `count-${beat}` : toy)} alt="" width={640} height={640} draggable={false} />
            <b>{beat > 0 ? beat : go}</b>
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

/* ---------- the game ---------- */

/** Taps on the main button closer together than this are one press (a quick double tap). */
const TAP_GAP = 320;
/** How many cards back a thrown one can be fetched. */
const PAST = 12;
/** How long after a card is thrown the one under the new one is laid (ms). */
const LAY_AFTER = 420;
/** A card in the air: what it looked like when it left. */
type Gone = Pick<Table, "paid" | "mode" | "tally" | "n" | "out"> & { d: Dealt };

function PromptGame({ onBack, saved }: { onBack: () => void; saved: Kept | null }) {
  const { players, lang, sound, family, customPenalty } = useStore();
  const zh = lang === "zh";
  const still = useReducedMotion() ?? false;
  const pen = usePenaltyText();
  const penalty = usePenalty();
  /**
   * What a card costs, in a line: a drink; at a table with a penalty of its own, that; at a family one (全家模式:
   * its own 分类, and it always counts fingers) a finger, and a little act for whoever has none left.
   */
  const line = (drink: T, custom: T, fold: T) => (family ? fold[lang] : pen.line(drink, custom));

  const [packs, setPacks] = useState<Cat[]>(saved?.packs.length ? saved.packs : [...(family ? FAMILY_ALL : MILD)]);
  const [fingers, setFingers] = useState<Fingers>(saved?.fingers ?? (family ? FAMILY_FINGERS : 0));
  const [twists, setTwists] = useState(saved?.twists ?? true);
  const ids = useMemo(() => players.map((p) => p.id), [players]);
  const house: House = { packs, fingers, twists, players: ids };

  const [own, setOwn] = useState<OwnPrompt[]>(() => readOwn(family));
  const [ownOpen, setOwnOpen] = useState(false);
  const ai = usePromptsAi();
  const [aiOpen, setAiOpen] = useState(false);

  /** The little act for whoever has no fingers left, none twice till all have been; or the penalty this phone was given. */
  const acts = useRef<T[]>([]);
  const nextAct = (): T => {
    const theirs = customPenalty.trim();
    if (theirs) return { zh: theirs, en: theirs };
    if (!acts.current.length) acts.current = shuffle(SHOWS);
    return acts.current.pop()!;
  };

  const [t, setT] = useState<Table>(() => {
    if (saved) return !saved.t.out.length || saved.t.up.kind !== "card" ? saved.t : family ? stage(saved.t, nextAct()) : crown(saved.t);
    const mine = (m: Mode) => own.filter((c) => c.mode === m).map(ownCard).sort(() => Math.random() - 0.5);
    return lay("never", house, { never: freshFirst("never", CARDS.never), likely: freshFirst("likely", CARDS.likely) }, { never: mine("never"), likely: mine("likely") });
  });
  // what the sounds, the stamp and the throws that come a moment later act on
  const live = useRef(t);
  live.current = t;
  useKeepProgress<Kept>({ t, packs, fingers, twists }, t.n > 0);

  // the tables before this one, newest last: a card thrown by mistake comes back as it was
  const past = useRef<Table[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const remember = (was: Table) => {
    past.current = [...past.current.slice(1 - PAST), was];
    setCanUndo(true);
  };
  const forget = () => {
    past.current = [];
    setCanUndo(false);
  };

  const [gone, setGone] = useState<Gone[]>([]);
  const [counting, setCounting] = useState(false);
  const [calling, setCalling] = useState(false);
  const [sharing, setSharing] = useState(false);
  const deck = useRef<HTMLDivElement>(null);
  const burst = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(340);
  useEffect(() => {
    const el = deck.current;
    if (!el) return;
    const see = new ResizeObserver(() => setWidth(el.offsetWidth || 340));
    see.observe(el);
    return () => see.disconnect();
  }, []);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);
  const later = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  // the counting gloves are big: ask for them before the first count; and for the little toys on 分类
  useEffect(() => {
    const id = window.setTimeout(() => {
      for (const n of ["count-3", "count-2", "count-1", "cheers"]) new Image().src = art("hero", n);
      for (const n of [...(family ? FAMILY : CATS).map((k) => TOY[k.id]), TOY.own]) new Image().src = art("thumb", n);
    }, 1200);
    return () => window.clearTimeout(id);
  }, [family]);

  const places = useRef(new Map<number, Place>());
  const place = (key: number): Place => {
    let p = places.current.get(key);
    if (!p) {
      p = { x: motionValue(0), y: motionValue(0), o: motionValue(1) };
      places.current.set(key, p);
      for (const k of places.current.keys()) if (k < t.up.key - PAST - 4) places.current.delete(k);
    }
    return p;
  };

  const { up } = t;
  const never = t.mode === "never";
  const onCard = up.kind === "card";
  const over = t.out.length > 0;
  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? "";
  const names = (list: readonly string[]) => list.map(nameOf).join(zh ? "、" : ", ");
  /** Names inside a Chinese sentence: a Latin one gets a space each side. */
  const inZh = (list: readonly string[]) => names(list).replace(/^(?=[\x21-\x7e])/, " ").replace(/(?<=[\x21-\x7e])$/, " ");
  const people = players.map((p, i) => ({ id: p.id, name: p.name, hue: personHue(i) }));
  /** The gold card: whoever got a title; at the end of 数手指, everyone still in it. */
  const glad = up.kind !== "titles" ? [] : over ? players.map((p) => p.id).filter((id) => !t.out.includes(id)) : awardsOf(players.map((p) => p.id), t.tally).flatMap((a) => a.who);

  /* ---------- what happens ---------- */

  /** The card that's up leaves by one side; what's under it is up at once. */
  const fly = (was: Table, dir: number, v: Speed) => {
    const p = place(was.up.key);
    const { key } = was.up;
    const end = () => setGone((g) => g.filter((x) => x.d.key !== key));
    setGone((g) => [{ ...was, d: was.up }, ...g.filter((x) => x.d.key !== key)]);
    if (still) return void animate(p.o, 0, { duration: 0.15 }).then(end);
    const speed = dir * Math.min(4200, Math.max(700, Math.abs(v.x)));
    animate(p.y, p.y.get() + Math.max(-240, Math.min(240, v.y * 0.2)) + 30, { duration: 0.6, ease: [0.2, 0.7, 0.3, 1] });
    animate(p.x, dir * (window.innerWidth / 2 + width * 0.8), { type: "spring", stiffness: 110, damping: 19, velocity: speed, restDelta: 30, restSpeed: 60 }).then(end);
  };
  const show = (now: Table) => {
    setT(now);
    if (now.up.kind === "card" && now.up.at !== null && now.up.card) markSeen(now.mode, now.up.card);
    if (sound) {
      sfx.cardSlide();
      if (now.up.kind === "titles") later(140, () => sfx.crown());
      else if (now.up.kind === "show") later(140, () => sfx.showtime());
      else if (now.up.twist) later(160, () => sfx.rimshot(0.7));
      else later(110, () => sfx.flip());
    }
    haptic(now.up.twist ? [10, 40, 14] : 8);
    if (now.up.kind === "titles" && !still) later(260, () => confetti(burst.current, { x: 0.72, y: 0.24, count: 110, spread: 110, power: 13 }));
  };

  /** Whoever was tapped has it stamped on the card, and in their hand. */
  const stamp = (now: Table) => {
    const paid = now.paid;
    if (!paid) return;
    const big = paid.kind !== "some";
    haptic(big ? [24, 40, 24, 40, 50] : [16, 30, 26]);
    if (sound) {
      sfx.stamp(big ? 1 : 0.8);
      if (!pen.isCustom) later(170, () => sfx.gulps(Math.min(5, paid.who.length * paid.times + 1), 0.8));
      if (paid.kind === "all") later(280, () => sfx.cheer(1.8));
      if (paid.kind === "only") later(420, () => sfx.reveal());
    }
    if (paid.kind === "all" && !still) confetti(burst.current, { x: 0.5, y: 0.32, count: 190, spread: 120, power: 18 });
    if (!still) animate(place(now.up.key).y, 0, { type: "spring", stiffness: 620, damping: 13, velocity: big ? 900 : 560 });
  };

  /** 喝: they drink, and the card stays up while they tell it. */
  const drink = () => {
    const was = live.current;
    const now = pay(was, house);
    if (now === was) return;
    remember(was);
    setT(now);
    stamp(now);
    const note = was.up.card ? sayOf(was.mode, was.up.card, lang, was.up.who ? nameOf(was.up.who) : "") : undefined;
    const end = () => {
      if (!now.out.length) return;
      forget();
      const last = live.current;
      fly(last, -1, { x: -FLICK.x, y: FLICK.y });
      show(crown(last));
    };
    // the last finger: the whole screen says so, then the gold card; at a family table they're called on stage
    const last = () => {
      const was = live.current;
      // (the stamp came off again in the meantime)
      if (!was.out.length || was.up.kind !== "card") return;
      if (family) {
        forget();
        fly(was, -1, { x: -FLICK.x, y: FLICK.y });
        return show(stage(was, nextAct()));
      }
      penalty.show({ who: now.out.map(nameOf), kind: "full", note: zh ? `${fingers} 根手指都弯下去了，这局结束` : `All ${fingers} fingers down. Game over.` }, end);
    };
    const rest = now.paid!.who.filter((id) => !now.out.includes(id));
    // a table with a penalty of its own has to read what it is (a family pays with a finger)
    if (pen.isCustom && !family && rest.length)
      penalty.show({ who: now.paid!.kind === "all" && !was.up.who ? [] : rest.map(nameOf), kind: now.paid!.times > 1 ? "two" : now.paid!.kind === "all" && !was.up.who ? "everyone" : "sip", note }, now.out.length ? () => later(400, last) : undefined);
    else if (now.out.length) {
      if (family && sound) later(420, () => sfx.drumroll(0.9));
      later(family ? 1500 : 900, last);
    }
  };

  /** The next card, thrown or by the button. Whoever was tapped drinks to this one on the way. */
  const toss = (dir = -1, v: Speed = { x: dir * FLICK.x, y: FLICK.y }) => {
    const was = live.current;
    // (the last finger is down: this card stays till the whole screen has said so)
    if (was.up.kind === "show") {
      fly(was, dir, v);
      if (sound) sfx.applause(1.6);
      return show(crown(was));
    }
    if (was.out.length) return was.up.kind === "card" ? home(place(was.up.key), v) : restart(dir, v);
    let now = was;
    if (was.picked.length && !was.paid) {
      now = pay(was, house);
      // the only one, or everyone: worth stopping for. So is the end of the game, and a penalty to read
      if (now.paid && (now.paid.kind !== "some" || now.out.length || (pen.isCustom && !family))) {
        home(place(was.up.key), v);
        return drink();
      }
      stamp(now);
    }
    if (!was.paid && was.up.kind !== "cover") remember(was);
    fly(now, dir, v);
    show(turn(now, house));
  };
  /** 换一个: another little act for whoever is on stage. */
  const another = () => {
    const was = live.current;
    fly(was, -1, { x: -FLICK.x, y: FLICK.y });
    show(stage(was, nextAct()));
  };
  const restart = (dir = -1, v: Speed = { x: dir * FLICK.x, y: FLICK.y }) => {
    forget();
    track("again", "prompts", "one");
    fly(live.current, dir, v);
    show(again(live.current, house));
  };

  /** The stamp comes off, or the last card comes back from the side it left by. */
  const undo = () => {
    const was = past.current.at(-1);
    if (!was) return;
    past.current = past.current.slice(0, -1);
    setCanUndo(past.current.length > 0);
    if (was.up.key !== live.current.up.key) {
      const { key } = was.up;
      const p = place(key);
      setGone((g) => g.filter((x) => x.d.key !== key));
      // whatever goes back under it lies straight, however it left
      const under = place(was.next.key);
      if (was.next.key === live.current.up.key) home(under);
      else {
        under.x.jump(0);
        under.y.jump(0);
        under.o.jump(1);
        setGone((g) => g.filter((x) => x.d.key !== was.next.key));
      }
      if (still) {
        p.x.jump(0);
        p.y.jump(0);
        animate(p.o, 1, { duration: 0.15 });
      } else {
        p.o.jump(1);
        if (Math.abs(p.x.get()) < 1) p.x.jump(-window.innerWidth / 2 - width * 0.8);
        animate(p.x, 0, { type: "spring", stiffness: 190, damping: 23 });
        animate(p.y, 0, { type: "spring", stiffness: 190, damping: 23 });
      }
    }
    setT(was);
    if (sound) sfx.lift();
    haptic(10);
  };

  const onTap = (id: string) => {
    const was = live.current;
    // after the stamp a face can still go in or out: the card is counted again from before it
    if (was.paid) {
      const before = past.current.at(-1);
      if (!before || before.up.key !== was.up.key || was.out.length) return;
      const picked = tap({ ...before, picked: was.paid.who }, id);
      const now = pay(picked, house);
      setT(now);
      if (now.paid) stamp(now);
      else {
        past.current = past.current.slice(0, -1);
        setCanUndo(past.current.length > 0);
        haptic(8);
      }
      return;
    }
    const now = tap(was, id);
    if (now === was) return;
    setT(now);
    const more = now.picked.length > was.picked.length;
    if (sound) {
      if (more) sfx.pluck(4 + now.picked.length, 0.9);
      else sfx.woodblock(0.8, 0.5);
    }
    haptic(more ? 12 : 6);
  };
  /** A tap on the card itself: the cover and the gold one go; one to read, or to do, leans over to show it can. */
  const touch = () => {
    if (!onCard && up.kind !== "show") return toss();
    if (!still) animate(place(up.key).x, 0, { type: "spring", stiffness: 260, damping: 13, velocity: -420 });
  };
  // (the cards keep one of each all game, and it does whatever is right by then)
  const doing = useRef({ toss, touch });
  doing.current = { toss, touch };
  const onThrow = useCallback((dir: number, v: Speed) => doing.current.toss(dir, v), []);
  const onTouch = useCallback(() => doing.current.touch(), []);

  /* ---------- how it's played ---------- */

  const change = (next: Partial<House>, base = t) => setT(fit(base, { ...house, ...next }));
  const switchMode = (m: Mode) => {
    if (m === t.mode) return;
    forget();
    fly(t, -1, { x: -FLICK.x, y: FLICK.y });
    setT(swap(t, m, house));
  };
  // the card that's up stays; the next one comes from the new 分类
  const togglePack = (c: Cat) => {
    const p = toggled(packs, c);
    setPacks(p);
    change({ packs: p });
  };
  // a new count starts a new game: everyone's fingers come back up
  const switchFingers = (f: Fingers) => {
    if (f === fingers) return;
    setFingers(f);
    forget();
    if (over) {
      fly(t, -1, { x: -FLICK.x, y: FLICK.y });
      show(again(t, { ...house, fingers: f }));
    } else change({ fingers: f }, { ...t, lost: {}, out: [] });
  };
  const switchTwists = (on: boolean) => {
    setTwists(on);
    change({ twists: on });
  };

  // 自己出题: on this phone for good, and in tonight's deck right away
  const keepOwn = (list: OwnPrompt[]) => {
    setOwn(list);
    writeOwn(list, family);
  };
  const addOwn = (mode: Mode, text: string) => {
    if (own.some((c) => c.mode === mode && c.text === text)) return;
    const c: OwnPrompt = { id: `${Date.now().toString(36)}${own.length}`, mode, text };
    keepOwn([...own, c]);
    setT(slip(live.current, "own", mode, [ownCard(c)], house));
  };
  const removeOwn = (id: string) => {
    const c = own.find((x) => x.id === id);
    if (!c) return;
    keepOwn(own.filter((x) => x.id !== id));
    setT(tear(live.current, c.mode, c.text, house));
  };
  // AI 出题: for the game that's on, and next up
  const askAi = async (theme: string) => {
    const { mode } = live.current;
    const cards = await ai.deal({ game: mode, spicy: packs.includes("spicy"), family, theme, players: Math.min(15, Math.max(1, players.length)) });
    if (!cards) return;
    setT(slip(live.current, "ai", mode, cards, house));
    if (sound) sfx.shuffle();
    haptic([10, 40, 14]);
    setAiOpen(false);
  };
  const waiting = t.ai[t.mode].length + (t.next.from === "ai" ? 1 : 0);
  /** Not one to play: it goes, nobody drinks, and we hear about it. */
  const flag = () => {
    if (!up.card || up.from !== "ai") return;
    ai.report(up.card);
    const was = { ...live.current, picked: [] };
    fly(was, -1, { x: -FLICK.x, y: FLICK.y });
    show(turn(was, house));
  };

  const share = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      const { shareRecap } = await import("./recapPoster");
      const scores = players.map((p) => ({ name: p.name, count: t.drinks[p.id] ?? 0, c: p.c, h: p.h }));
      if (await shareRecap("prompts", lang, scores, family ? "stories" : pen.isCustom)) track("share", "prompts", "one");
    } catch {
      /* closed, or no way to share here: nothing lost */
    } finally {
      setSharing(false);
    }
  };

  /* ---------- what it says ---------- */

  const { paid } = t;
  const sip = paid && paid.times > 1 ? pen.line({ zh: "喝两口", en: "two sips" }, { zh: "罚两次", en: "the penalty twice" }) : line({ zh: "喝一口", en: "a sip" }, { zh: "受罚", en: "the penalty" }, { zh: "弯一根手指", en: "a finger down" });
  const ask = (): string => {
    if (up.kind === "cover") return zh ? "左右滑，或者点开始" : "Swipe it away, or tap Start";
    if (up.kind === "show") return zh ? `${inZh(t.out)}的手指先弯完，上台！`.trim() : `${names(t.out)} ran out of fingers. On stage!`;
    if (up.kind === "titles") return over ? (zh ? `${inZh(t.out)}的手指先弯完，这局结束`.trim() : `${names(t.out)} ran out of fingers. Game over.`) : zh ? "滑走，接着玩" : "Swipe it away to play on";
    if (paid) {
      const who = paid.who;
      if (paid.kind === "all") return up.twist === "flip" ? (zh ? "没有一个人做过，一起来" : "Not one of you. All together now") : line({ zh: "全员沦陷，一起举杯", en: "Every one of you. Raise your glasses" }, { zh: "全员沦陷，一起受罚", en: "Every one of you. Everyone pays" }, { zh: "全员沦陷，一起弯一根", en: "Every one of you. A finger down each" });
      if (paid.kind === "only") return up.twist === "flip" ? (zh ? `只有${inZh(who)}没做过？` : `Only ${names(who)} hasn't?`) : zh ? `只有${inZh(who)}做过，讲讲吧` : `Only ${names(who)} has. Story time`;
      const list = who.length <= 3 ? names(who) : zh ? `${who.length} 个人` : `${who.length} of you`;
      if (!never && who.length === 1) return zh ? `就是${inZh(who)}了，${sip}` : `It's ${list}: ${sip}`;
      return zh ? (who.length <= 3 ? `${inZh(who)}${sip}`.trim() : `${list}${sip}`) : `${list}: ${sip}${who.length > 1 ? " each" : ""}`;
    }
    if (!never) return up.twist === "flip" ? (zh ? "数到三，指最不可能的，再点 TA" : "On three, point at the least likely, then tap them") : zh ? "数到三一起指，再点被指最多的" : "Point on three, then tap whoever got the most";
    if (up.twist === "flip") return zh ? "没做过的，点自己的脸" : "If you haven't, tap your face";
    if (up.twist === "pair") return zh ? "做过的点自己，再拉一个人" : "If you have, tap your face and one more";
    return zh ? "做过的，点自己的脸" : "If you have, tap your face";
  };

  // the main button: a quick double tap is one press, or its second half would skip a card nobody has read
  const lastTap = useRef(Number.NEGATIVE_INFINITY);
  const once = (fn: () => void) => () => {
    const now = performance.now();
    if (now - lastTap.current < TAP_GAP) return;
    lastTap.current = now;
    fn();
  };
  const chosen = t.picked;
  const double = up.twist === "double";
  const main =
    onCard && chosen.length && !paid ? (
      <button key="main" type="button" className="btn btn-lg btn-penalty pd-main" onClick={once(drink)}>
        <span className="pd-main-do">{line({ zh: double ? "喝两口" : "喝", en: double ? "Two sips" : "Drink" }, { zh: double ? "罚两次" : "受罚", en: "Penalty" }, { zh: "弯手指", en: "Finger down" })}</span>
        <span className="pd-main-who">{chosen.length === 1 ? nameOf(chosen[0]) : zh ? `${chosen.length} 个人` : chosen.length}</span>
      </button>
    ) : (
      <button key="main" type="button" className={`btn btn-lg pd-main ${!never && onCard && !paid ? "btn-ghost" : "btn-primary"}`} onClick={once(() => toss())}>
        {up.kind === "cover" ? (zh ? "开始" : "Start") : up.kind === "show" ? (zh ? "演完了" : "Take a bow") : up.kind === "titles" ? (over ? (zh ? "再来一局" : "Play again") : zh ? "接着玩" : "Play on") : zh ? "下一张" : "Next card"}
      </button>
    );
  const side = up.kind === "titles" ? "share" : up.kind === "show" ? (customPenalty.trim() ? null : "another") : onCard && !paid ? "count" : null;
  const actions = (
    <>
      <span className={`pd-aside${side ? "" : " is-away"}`} inert={!side}>
        {side === "share" ? (
          <button type="button" className="btn btn-lg btn-ghost" onClick={share} disabled={sharing}>
            <Share2 size={20} aria-hidden="true" />
            {zh ? "分享" : "Share"}
          </button>
        ) : side === "another" ? (
          <button type="button" className="btn btn-lg btn-ghost" onClick={once(another)}>
            <Dices size={20} aria-hidden="true" />
            {zh ? "换一个" : "Another"}
          </button>
        ) : (
          <button type="button" className={`btn btn-lg ${never || chosen.length ? "btn-ghost" : "btn-primary"}`} onClick={() => setCounting(true)}>
            <img src={art("thumb", "count-3")} alt="" width={288} height={288} draggable={false} />
            {zh ? "数到三" : "Count to 3"}
          </button>
        )}
      </span>
      {main}
    </>
  );

  const setup = {
    says: [
      never ? (zh ? "我从来没有" : "Never have I ever") : zh ? "谁最有可能" : "Most likely to",
      family ? (zh ? "全家版" : "Family") : packs.includes("spicy") ? (zh ? "带辣" : "Spicy included") : packs.length === MILD.length && (zh ? "不带辣" : "Nothing spicy"),
      packs.length < (family ? FAMILY_ALL : MILD).length && !packs.includes("spicy") && (zh ? `${packs.length} 类题` : `${packs.length} categor${packs.length > 1 ? "ies" : "y"}`),
      fingers > 0 && (zh ? `${family ? "" : "数 "}${fingers} 根手指` : `${fingers} fingers`),
    ],
    children: (
      <>
        <Choice
          label={zh ? "玩法" : "Way to play"}
          value={t.mode}
          onPick={switchMode}
          note={
            never
              ? line({ zh: "念出来，做过的人喝", en: "Read it out. Anyone who has, drinks" }, { zh: "念出来，做过的人受罚", en: "Read it out. Anyone who has takes the penalty" }, { zh: "念出来，做过的人弯一根手指", en: "Read it out. Anyone who has folds a finger" })
              : line({ zh: "念出来，数到三一起指人，被指最多的喝", en: "Read it out, point on three. The most pointed-at drinks" }, { zh: "念出来，数到三一起指人，被指最多的受罚", en: "Read it out, point on three. The most pointed-at takes the penalty" }, { zh: "念出来，数到三一起指人，被指最多的弯一根", en: "Read it out, point on three. The most pointed-at folds a finger" })
          }
          options={[
            { value: "never", label: zh ? "我从来没有" : "Never have I ever" },
            { value: "likely", label: zh ? "谁最有可能" : "Most likely to" },
          ]}
        />
        <section className="set-item">
          <h3 className="set-label">{zh ? "抽哪些题" : "Which cards"}</h3>
          <CatTiles packs={packs} onToggle={togglePack} own={own.length} onWrite={() => setOwnOpen(true)} />
          {packs.includes("spicy") && <p className="set-note">{zh ? "辣是大胆的成人题" : "Spicy cards are bold, for adults only"}</p>}
          {family && <p className="set-note">{zh ? "全家模式开着：不喝酒，也没有大人的题" : "Family mode is on: no drinks, nothing for adults only"}</p>}
        </section>
        {ai.status?.on && (
          <div className="set-list">
            <More
              icon={<img className="pd-more-toy" src={art("thumb", "oracle")} alt="" width={288} height={288} draggable={false} />}
              label={zh ? "AI 出题" : "AI cards"}
              note={<PromptAiNote lang={lang} left={ai.status.left} />}
              count={waiting}
              onOpen={() => {
                ai.clear();
                ai.refresh();
                setAiOpen(true);
              }}
            />
          </div>
        )}
        <Choice
          label={family ? (zh ? "每人几根手指" : "Fingers each") : zh ? "数手指" : "Fingers"}
          value={fingers}
          onPick={switchFingers}
          note={line(
            { zh: "喝一次弯一根，谁先弯完谁喝一杯，这局结束", en: "Fold one each time you drink. The first to run out finishes their drink and the game is over" },
            { zh: "罚一次弯一根，谁先弯完谁受大罚，这局结束", en: "Fold one for each penalty. The first to run out takes the big one and the game is over" },
            customPenalty.trim() ? { zh: `谁先弯完，谁来：${pen.text}`, en: `The first to run out: ${pen.text}` } : { zh: "谁先弯完，谁抽一个小节目来演", en: "The first to run out draws a little act to do" },
          )}
          options={(family ? familyFingers : FINGERS).map((f) => ({ value: f, label: f === 0 ? (zh ? "不数" : "Off") : zh ? `${f} 根` : f }))}
        />
        {!family && (
          <Toggle
            label={zh ? "加料卡" : "Twists"}
            note={fingers ? (zh ? "数手指的时候不出" : "Not while counting fingers") : zh ? "偶尔来一张双倍、反转或者连坐" : "Now and then a card comes doubled, flipped, or takes someone with you"}
            on={twists && !fingers}
            disabled={!!fingers}
            onChange={switchTwists}
          />
        )}
      </>
    ),
  };

  const rules = (
    <p>
      {line(
        {
          zh: "我从来没有：念出卡片，做过这件事的人点一下自己的脸，喝一口；只有一个人做过，就请 TA 讲讲。谁最有可能：念出卡片，数到三大家一起指人，点一下被指最多的，TA 喝，平手就一起喝。点「喝」盖章，或者直接把卡甩走，点了脸的人照样算喝。甩错了、点错了，点左边的返回箭头。有的卡会点到在座某人的名字，被点到的人这张不用答。加料卡会改喝法：双倍喝两口，反转是没做过的喝，连坐是做过的再拉一个人陪喝。最下面那一行里可以换玩法和分类，辣是大胆的成人题，选上才会出。那里还能数手指：每人五根或十根，喝一次弯一根，谁先弯完谁喝一杯，这局结束。",
          en: "Never Have I Ever: read the card. Anyone who has done it taps their face and drinks; if only one person has, they tell the story. Most Likely To: read the card, point on three, and tap whoever got the most fingers. They drink; on a tie, they all do. Tap Drink to stamp it, or just throw the card away: whoever is tapped drinks either way. Thrown by mistake? The arrow on the left brings it back. Some cards name someone at the table; they sit that one out. Now and then a card has a twist: double is two sips, flipped means whoever hasn't drinks, and take one with you means whoever has picks someone to drink too. The line at the bottom changes the game and its categories; Spicy is the bold, adults-only one, dealt only when it's on. Fingers, in the same place: everyone starts with five or ten and folds one each time they drink. The first to run out finishes their drink and the game is over.",
        },
        {
          zh: "我从来没有：念出卡片，做过这件事的人点一下自己的脸，受罚；只有一个人做过，就请 TA 讲讲。谁最有可能：念出卡片，数到三大家一起指人，点一下被指最多的，TA 受罚，平手就一起罚。点「受罚」盖章，或者直接把卡甩走，点了脸的人照样算。甩错了、点错了，点左边的返回箭头。有的卡会点到在座某人的名字，被点到的人这张不用答。加料卡会改罚法：双倍罚两次，反转是没做过的受罚，连坐是做过的再拉一个人陪罚。最下面那一行里可以换玩法和分类，辣是大胆的成人题，选上才会出。那里还能数手指：每人五根或十根，罚一次弯一根，谁先弯完谁受大罚，这局结束。",
          en: "Never Have I Ever: read the card. Anyone who has done it taps their face and takes the penalty; if only one person has, they tell the story. Most Likely To: read the card, point on three, and tap whoever got the most fingers. They take the penalty; on a tie, they all do. Tap Penalty to stamp it, or just throw the card away: whoever is tapped pays either way. Thrown by mistake? The arrow on the left brings it back. Some cards name someone at the table; they sit that one out. Now and then a card has a twist: double is twice the penalty, flipped means whoever hasn't pays, and take one with you means whoever has picks someone to pay too. The line at the bottom changes the game and its categories; Spicy is the bold, adults-only one, dealt only when it's on. Fingers, in the same place: everyone starts with five or ten and folds one for each penalty. The first to run out takes the big one and the game is over.",
        },
        {
          zh: "每人伸出五根手指。我从来没有：念出卡片，做过这件事的人点一下自己的脸，弯一根手指；只有一个人做过，就请 TA 讲讲。谁最有可能：念出卡片，数到三大家一起指人，点一下被指最多的，TA 弯一根，平手就一起弯。点「弯手指」盖章，或者直接把卡甩走，点了脸的人照样算。甩错了、点错了，点左边的返回箭头。有的卡会点到在座某人的名字，被点到的人这张不用答。谁的手指先弯完，谁演一个小节目，这局结束，再来一局。最下面那一行里可以换玩法、分类和手指的数目。",
          en: "Everyone holds up five fingers. Never Have I Ever: read the card. Anyone who has done it taps their face and folds a finger; if only one person has, they tell the story. Most Likely To: read the card, point on three, and tap whoever got the most fingers. They fold one; on a tie, they all do. Tap Finger down to stamp it, or just throw the card away: whoever is tapped folds one either way. Thrown by mistake? The arrow on the left brings it back. Some cards name someone at the table; they sit that one out. Whoever runs out of fingers first does a little act, and the game is over. Play again! The line at the bottom changes the game, its categories and how many fingers.",
        },
      )}
    </p>
  );

  /* ---------- the stack: the next card, the one that's up, and whatever is still in the air ---------- */

  const words = (p: Paid, mode: Mode) =>
    p.kind === "all" ? (zh ? "全员沦陷" : "Everyone!") : p.kind === "only" ? (zh ? "就你！" : "Just you!") : mode === "likely" && p.who.length === 1 ? (zh ? "就是你！" : "It's you!") : line({ zh: p.times > 1 ? "两口！" : "喝！", en: p.times > 1 ? "Two sips!" : "Drink!" }, { zh: "罚！", en: "Pay up!" }, { zh: "弯一根！", en: "One down!" });
  const face = (g: Gone, toy: MotionStyle) => {
    if (g.d.kind === "cover")
      return (
        <CoverCard
          mode={g.mode}
          lang={lang}
          family={family}
          toyStyle={toy}
          how={
            g.mode === "never"
              ? line({ zh: "念出来，做过的人点自己的脸，喝一口", en: "Read it out. Done it? Tap your face and drink." }, { zh: "念出来，做过的人点自己的脸，受罚", en: "Read it out. Done it? Tap your face and pay." }, { zh: "念出来，做过的人点自己的脸，弯一根手指", en: "Read it out. Done it? Tap your face: a finger down." })
              : line({ zh: "念出来，数到三一起指，被指最多的喝一口", en: "Read it out, point on three. The most pointed-at drinks." }, { zh: "念出来，数到三一起指，被指最多的受罚", en: "Read it out, point on three. The most pointed-at pays." }, { zh: "念出来，数到三一起指，被指最多的弯一根", en: "Read it out, point on three. The most pointed-at folds a finger." })
          }
        />
      );
    if (g.d.kind === "titles") return <TitlesCard lang={lang} toyStyle={toy} people={people} tally={g.tally} head={g.out.length ? (family ? (zh ? `掌声送给${inZh(g.out)}`.trim() : `A hand for ${names(g.out)}`) : zh ? `${inZh(g.out)}输了`.trim() : `${names(g.out)} lost`) : zh ? `玩了 ${g.n} 张` : `${g.n} cards in`} />;
    if (!g.d.card) return null;
    if (g.d.kind === "show") return <ShowCard lang={lang} toyStyle={toy} who={names(g.out)} act={g.d.card} />;
    return (
      <PromptCard mode={g.mode} card={g.d.card} lang={lang} name={g.d.who ? nameOf(g.d.who) : ""} from={g.d.from} twist={g.d.twist} toyStyle={toy}>
        <StampOn card={g.d.key} kept={g.paid && words(g.paid, g.mode)} still={still} />
      </PromptCard>
    );
  };
  const upSays = paid && words(paid, t.mode);
  const stamped = useMemo(() => ({ key: up.key, says: upSays }), [up.key, upSays]);
  // the one under a new card is laid a moment later: a card leaves the hand without waiting for the
  // drawing of one nobody sees yet (older keys: a card that came back, whose next one is here already)
  const [laid, setLaid] = useState(t.next.key);
  useEffect(() => {
    if (t.next.key <= laid) return;
    const id = window.setTimeout(() => setLaid(t.next.key), LAY_AFTER);
    return () => window.clearTimeout(id);
  }, [t.next.key, laid]);
  const stack: { role: "up" | "next" | "gone"; g: Gone }[] = [
    ...(t.next.key <= laid ? [{ role: "next" as const, g: { ...t, d: t.next, paid: null } }] : []),
    { role: "up", g: { ...t, d: up } },
    ...gone.filter((g) => g.d.key !== up.key && g.d.key !== t.next.key).map((g) => ({ role: "gone" as const, g })),
  ];

  return (
    <GameShell
      title={UI.gamePrompts}
      rules={rules}
      onBack={onBack}
      penalty={penalty.call}
      onPenaltyDone={penalty.done}
      counts={Object.fromEntries(players.filter((p) => t.drinks[p.id]).map((p) => [p.name, t.drinks[p.id]]))}
      status={t.n > 0 ? { kind: "round", current: t.n, label: { zh: "第 {n} 张", en: "Card {n}" } } : undefined}
      actions={actions}
      setup={setup}
      recap={<PromptsRecap lang={lang} people={people} tally={t.tally} />}
    >
      <div className="pd-table">
        <Stamped.Provider value={stamped}>
          <PromptDeck ref={deck}>
            {stack.map(({ role, g }) => (
              <Layer
                key={g.d.key}
                role={role}
                place={place(g.d.key)}
                above={place(g.d.key - 1)}
                width={width}
                fresh={t.n > 0 || g.d.key > 1}
                can={role === "up" && !penalty.call && !counting}
                still={still}
                onThrow={onThrow}
                onTouch={onTouch}
                what={g.d}
                says={[lang, pen.isCustom, g.mode].join()}
              >
                {(toy) => face(g, toy)}
              </Layer>
            ))}
          </PromptDeck>
        </Stamped.Provider>
        <div className="pd-side">
          <div className="pd-ask">
            <button type="button" className="pd-undo" onClick={undo} disabled={!canUndo} aria-label={paid ? (zh ? "点错了，收回这个章" : "Take the stamp back") : zh ? "拿回上一张" : "Bring the last card back"}>
              <Undo2 size={22} aria-hidden="true" />
            </button>
            <p role="status" className={paid ? "is-said" : undefined}>
              {ask()}
            </p>
            {onCard && up.from === "ai" && !paid && (
              <button type="button" className="pd-undo" onClick={flag} aria-label={zh ? "这张不合适，换一张" : "Not this one: report it and move on"}>
                <Flag size={20} aria-hidden="true" />
              </button>
            )}
          </div>
          <PromptPeople
            people={people}
            stand={(id, mood) => {
              const i = players.findIndex((p) => p.id === id);
              return <Guest c={people[i].hue} hat={players[i].h} mood={mood} />;
            }}
            picked={paid ? paid.who : chosen}
            named={up.who}
            star={paid?.kind === "only" ? paid.who[0] : null}
            drinks={t.drinks}
            gain={paid?.times ?? 0}
            fingers={fingers}
            lost={t.lost}
            custom={pen.isCustom}
            family={family}
            calling={calling}
            glad={glad}
            stage={up.kind === "show" ? t.out : undefined}
            lang={lang}
            onTap={onCard && !counting ? onTap : undefined}
          />
        </div>
        {/* a new card, for anyone who can't see it */}
        <p className="ui-visually-hidden" aria-live="polite">
          {onCard && up.card ? sayOf(t.mode, up.card, lang, up.who ? nameOf(up.who) : "") : ""}
        </p>
        <canvas ref={burst} className="pd-confetti" aria-hidden="true" />
        <AnimatePresence>
          {counting && (
            <Countdown
              go={!never ? (zh ? "指！" : "Point!") : pen.line({ zh: "做过的喝！", en: "Drink if you have!" }, { zh: "做过的举手！", en: "Hands up if you have!" })}
              toy={!never ? "count-1" : pen.isCustom ? "prompts" : "cheers"}
              sound={sound}
              still={still}
              onDone={() => {
                setCounting(false);
                setCalling(true);
                later(1100, () => setCalling(false));
              }}
            />
          )}
        </AnimatePresence>
      </div>
      <PromptOwn open={ownOpen} onClose={() => setOwnOpen(false)} lang={lang} sound={sound} mode={t.mode} list={own} onAdd={addOwn} onRemove={removeOwn} />
      <PromptAi open={aiOpen} onClose={() => setAiOpen(false)} lang={lang} family={family} left={ai.status?.left ?? null} off={ai.off} busy={ai.busy} onDeal={askAi} onOwn={() => (setAiOpen(false), setOwnOpen(true))} />
    </GameShell>
  );
}
