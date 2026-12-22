import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { haptic, sfx } from "../../lib/sfx";
import { afterTap, Tick } from "../../lib/tick";
import { team, trickWinner, type EMove } from "../../shared/euchre";
import type { ECard, ESuit, EuchreView } from "../../shared/protocol";
import { afterTable, cardPics, warm, type Mood } from "./art";
import { cardName, Face } from "./Cards";
import { useWhisper } from "./coach";
import { Ask, askOf, Bids, ledSuit, Row } from "./Dock";
import { Engine, type How, type Pose } from "./engine";
import { Hand, type Thrown } from "./Hand";
import { Markers, Score, Sockets, TablePic } from "./Hud";
import { flyPoints, HandEnd, Named, slam } from "./Moments";
import { Ranks } from "./Ranks";
import { awayPose, DEAL_MS, dealTime, deckPose, KITTY_AT, orderOf, poseOf, relOf, sceneOf, seatOf, socketOf, TURN_AT, wonPose, type Sprite } from "./scene";
import { Figure, Tag, type Bubble, type Who } from "./Seat";
import { eu } from "./sounds";
import { beside, besideRail, EYE, layoutOf, scoreAt, TRICK, type Layout, type Rel } from "./space";
import { callOut, chatter, handEnd, namedTitle, outcomeOf, suitWord, whisper, type Chat, type Lang } from "./words";
import "../../ui/base.css";
import "./euchre.css";

export type { Who } from "./Seat";
export type Shout = { id: number; seat: number; text: string; feel?: Bubble["feel"] };

const RELS: Rel[] = [2, 1, 3, 0];
type Shown = Sprite & { leaving?: boolean };

/** This render's cards, and the ones still on their way off the table. */
function merge(list: Shown[], scene: Sprite[]): Shown[] {
  const here = new Set(scene.map((s) => s.key));
  return [...scene, ...list.filter((s) => !here.has(s.key)).map((s) => (s.leaving ? s : { ...s, leaving: true }))];
}

/**
 * 尤克牌's table: your own chair at it on a phone, all four chairs on a TV. It is given the game as this
 * screen may see it (`v`) and works out what just happened by itself: it deals, turns over, throws,
 * sweeps up, lights the lamps, and says who won what. Everything stands in one place for the whole
 * game; only cards, faces and lights move.
 */
export function Table({
  v,
  who,
  lang,
  tv = false,
  sound = true,
  sides,
  coach = false,
  onCoach,
  onMove,
  onHurry,
  next,
  waiting,
  note,
  corner,
  shout,
  chairs = null,
  deals = false,
  children,
}: {
  v: EuchreView;
  who: (seat: number) => Who;
  lang: Lang;
  tv?: boolean;
  /** whether this screen makes the table's sounds */
  sound?: boolean;
  /** what the two sides are called: the reader's own first */
  sides: [string, string];
  coach?: boolean;
  onCoach?: (on: boolean) => void;
  onMove?: (mv: EMove) => void;
  /** a tap on the table: get on with it */
  onHurry?: () => void;
  /** under a finished hand */
  next?: { label: string; onPress: () => void } | null;
  /** ...or what everyone is waiting for */
  waiting?: string;
  /** a line at the foot of the screen, for someone who didn't get a chair */
  note?: string;
  corner?: ReactNode;
  /** something a person has just called out: said from their chair */
  shout?: Shout | null;
  /** before the first deal: a button stands at the empty chairs (the nearest one's too: "all"), and what lies on the cloth makes room */
  chairs?: "far" | "all" | null;
  /** nobody sits here, but the buttons that deal do: the host only watches */
  deals?: boolean;
  /** the setup's own buttons, or the end of the game, over the table */
  children?: (L: Layout) => ReactNode;
}) {
  const zh = lang === "zh";
  const me = v.mySeat;
  const base = me ?? 0;
  const us = team(base);
  const live = v.phase !== "setup";
  const over = v.phase === "hand" || v.phase === "end";

  /* ---------------- the room */
  const anchor = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLDivElement>(null);
  const front = useRef<HTMLDivElement>(null);
  const [L, setL] = useState<Layout | null>(null);
  const holds = me !== null;
  useLayoutEffect(() => {
    const layer = front.current;
    const spot = anchor.current;
    if (!layer || !spot) return;
    let last = "";
    const fit = () => {
      const w = layer.offsetWidth;
      const h = layer.offsetHeight;
      // (under the bar, and the line a host who only watches gets; not under "no sound yet", which comes and goes)
      const bars = tv ? [] : [...(spot.closest(".screen")?.querySelectorAll(":scope > header, :scope > .watch-strip") ?? [])];
      const top = tv ? 26 : Math.round(Math.max(0, ...bars.map((b) => b.getBoundingClientRect().bottom)) + 4);
      const keeps = getComputedStyle(spot);
      const safe = parseFloat(keeps.paddingBottom) || 0;
      const ends = Math.max(parseFloat(keeps.paddingLeft) || 0, parseFloat(keeps.paddingRight) || 0);
      const sig = [w, h, top, safe, ends, holds, deals].join();
      if (!w || !h || sig === last) return;
      last = sig;
      setL(layoutOf({ w, h, top, safe, ends }, { hand: holds, tv, deals }));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(layer);
    ro.observe(spot.parentElement!);
    return () => ro.disconnect();
  }, [tv, holds, deals]);
  useEffect(() => afterTable(() => warm(cardPics())), []);
  // held upright the table is at its biggest: no hint to turn the phone (ui/ScreenHints.tsx); held sideways, the one about the toolbar may come
  useEffect(() => {
    if (tv) return;
    const upright = window.matchMedia("(orientation: portrait)");
    const say = () => {
      if (upright.matches) document.documentElement.dataset.portrait = "";
      else delete document.documentElement.dataset.portrait;
    };
    say();
    upright.addEventListener("change", say);
    return () => {
      upright.removeEventListener("change", say);
      delete document.documentElement.dataset.portrait;
    };
  }, [tv]);

  /* ---------------- what this phone has just thrown, before the table has answered */
  const [sent, setSent] = useState<{ card: ECard; at: string } | null>(null);
  const launch = useRef<{ card: ECard; t: Thrown | null } | null>(null);
  // (only as long as nothing else has happened: if a computer has played for me meanwhile, the card is still mine)
  const beat = `${v.handNo}-${v.phase}-${v.turn}-${v.tricks.join()}-${v.trick.length}`;
  const pending = sent && sent.at === beat && v.hand.includes(sent.card) ? sent.card : null;
  useEffect(() => {
    if (!sent) return;
    // no answer (the line is down, or it was refused): the card comes back to the hand
    const id = window.setTimeout(() => setSent(null), 5000);
    return () => window.clearTimeout(id);
  }, [sent]);

  /* ---------------- the cards */
  const [crown, setCrown] = useState("");
  const trickId = `${v.handNo}-${v.tricks[0] + v.tricks[1]}`;
  const full = v.phase === "trick" && !!v.trump && v.trick.length > 0;
  const winSeat = full && crown === trickId ? trickWinner(v.trick, v.trump!) : null;
  useEffect(() => {
    if (!full) return;
    // once the last card is down
    const id = window.setTimeout(() => setCrown(trickId), 430);
    return () => window.clearTimeout(id);
  }, [full, trickId]);

  const scene = useMemo(() => sceneOf(v, pending, winSeat, !!chairs), [v, pending, winSeat, chairs]);
  const [src, setSrc] = useState(scene);
  const [list, setList] = useState<Shown[]>(scene);
  if (src !== scene) {
    setSrc(scene);
    setList(merge(list, scene));
  }
  const [engine] = useState(() => new Engine());
  useEffect(() => () => engine.clear(), [engine]);
  const els = useRef(new Map<string, [HTMLElement | null, HTMLElement | null]>());
  const bind = useCallback(
    (key: string, el: HTMLElement | null, shade: HTMLElement | null) => {
      if (el) els.current.set(key, [el, shade]);
      else els.current.delete(key);
      engine.bind(key, el, shade);
    },
    [engine],
  );
  const aims = useRef(new Map<string, { place: Sprite["place"]; sig: string }>());
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  /** the hand whose deal is done: from then on the table speaks */
  const [ready, setReady] = useState(-1);
  const up = ready === v.handNo;
  const dealt = useRef(-1);
  const heard = useRef({ sound, tv });
  heard.current = { sound, tv };
  const play = (fn: () => void) => heard.current.sound && fn();

  const acting = v.phase === "bid1" || v.phase === "bid2" || v.phase === "discard" || v.phase === "play";
  const myTurn = me !== null && v.turn === me && acting && up && !pending;
  const bidding = v.phase === "bid1" || v.phase === "bid2";
  const act = myTurn && !bidding ? (v.phase === "discard" ? "discard" : "play") : null;
  const advice = useWhisper(v, coach && myTurn && !!onMove);
  const tip = advice && (advice.move.t === "play" || advice.move.t === "discard") ? advice.move.card : null;
  const sitting = me !== null && v.sitter === me;

  /** where a card stands in my hand: the ones I may play stand up a little, the one whispered a little more */
  const raise = (c: ECard) => (sitting ? 0.3 : act === "play" ? (c === tip ? -0.15 : v.legal.includes(c) ? -0.085 : 0.03) : act === "discard" && c === tip ? -0.12 : 0);
  const handPose = (s: Sprite, l: Layout): Pose => {
    const p = poseOf(s.place, l, tv);
    return s.place.at === "hand" ? { ...p, y: p.y + raise(s.card!) * l.ch * (l.wide ? 0.6 : 1) } : p;
  };

  useLayoutEffect(() => {
    if (!L) return;
    engine.P = EYE * L.R;
    const was = aims.current;
    const now = new Map<string, { place: Sprite["place"]; sig: string }>();
    const dealer = relOf(v.dealer, base);
    const opening = was.size === 0;
    const dealing = v.phase === "bid1" && !v.bids.length && dealt.current !== v.handNo;
    const gone: string[] = [];
    const inScene = new Set(scene.map((s) => s.key));

    if (dealing) {
      dealt.current = v.handNo;
      const hand = v.handNo;
      const heardPackets = new Set<number>();
      play(() => sfx.shuffle());
      later(() => setReady(hand), DEAL_MS);
      for (const s of scene) {
        const p = s.place;
        const pose = handPose(s, L);
        now.set(s.key, { place: p, sig: sigOf(pose) });
        const order = orderOf(p);
        engine.add(s.key, { ...deckPose(L, dealer, p.at === "kitty" ? p.i : 4), o: 0 }, order);
        engine.bind(s.key, ...(els.current.get(s.key) ?? [null, null]));
        if (p.at === "hand" || p.at === "held") {
          const t = dealTime(p.at === "hand" ? 0 : p.rel, p.i, dealer);
          const go = () => {
            if (heardPackets.has(t.packet)) return;
            heardPackets.add(t.packet);
            play(() => eu.deal(p.at === "hand" ? 1 : 0.7));
          };
          engine.aim(s.key, pose, { by: "fly", ms: 340, hop: L.R * 0.24, wait: 220 + t.at, go });
        } else {
          // the rest of the deck stays by the dealer till everyone has five, then goes to the middle, and its top card is turned
          const faceDown = { ...pose, flip: 180 };
          engine.aim(s.key, { ...deckPose(L, dealer, p.at === "kitty" ? p.i : 4), o: 1 }, { by: "spring" });
          const still = () => aims.current.get(s.key)?.place.at === p.at && aims.current.get(s.key)?.sig === sigOf(pose);
          later(() => still() && engine.aim(s.key, faceDown, { by: "fly", ms: 300, hop: L.R * 0.1 }), KITTY_AT + 200);
          if (p.at === "up")
            later(() => {
              if (!still()) return;
              play(() => eu.turn());
              engine.aim(s.key, pose, { by: "fly", ms: 340, hop: L.R * 0.3 });
            }, TURN_AT + 200);
        }
      }
    } else {
      if (ready !== v.handNo && dealt.current !== v.handNo) setReady(v.handNo);
      for (const s of scene) {
        const p = s.place;
        const pose = handPose(s, L);
        const sig = sigOf(pose);
        const old = was.get(s.key);
        now.set(s.key, { place: p, sig });
        const order = orderOf(p);
        if (!engine.has(s.key)) {
          // a card out of someone's hand is the back that has just left their fan
          let from: Pose | null = null;
          if (p.at === "trick" && !opening) {
            let key = "";
            let top = -1;
            for (const [k, a] of was) if (!inScene.has(k) && a.place.at === "held" && a.place.rel === p.rel && a.place.i > top && !gone.includes(k)) (key = k), (top = a.place.i);
            if (key) {
              from = engine.at(key);
              engine.drop(key);
              gone.push(key);
            }
          }
          engine.add(s.key, from ?? (opening ? pose : { ...pose, o: 0 }), order);
          engine.bind(s.key, ...(els.current.get(s.key) ?? [null, null]));
          if (from) engine.aim(s.key, pose, flight(s, "held", L), order);
          else engine.aim(s.key, pose, { by: "spring" }, order);
        } else if (old?.sig !== sig) {
          const from = old?.place.at;
          engine.aim(s.key, pose, from && (from !== p.at || (p.at === "up" && old!.place.at === "up")) ? flight(s, from, L) : { by: "spring", k: 260, c: 27 }, order);
        }
      }
    }

    // what is no longer on the table goes where it belongs: a trick to its place in the row, the rest off by the dealer
    for (const [key, a] of was) {
      if (inScene.has(key) || gone.includes(key)) continue;
      const end = () => setList((l) => l.filter((x) => x.key !== key || !x.leaving));
      const p = a.place;
      if (p.at === "trick" && v.lastTrick) {
        const side = team(v.lastTrick.winner);
        const nth = v.tricks[side] - 1;
        engine.aim(key, wonPose(L, socketOf(side === us, Math.max(0, nth))), { by: "fly", ms: 380, hop: L.R * 0.12, wait: p.k * 34, land: end });
      } else if (p.at === "show") {
        engine.aim(key, { ...deckPose(L, dealer, p.i), o: 0 }, { by: "fly", ms: 300, hop: L.R * 0.1, wait: p.i * 18, land: end });
      } else if (p.at === "hand" || p.at === "up" || p.at === "kitty" || p.at === "held" || p.at === "out") {
        engine.aim(key, awayPose(L, dealer), { by: "fly", ms: 420, hop: L.R * 0.16, land: end });
      }
    }
    if (gone.length) setList((l) => l.filter((x) => !gone.includes(x.key)));
    aims.current = now;
    // (what a card does next depends on the scene, the room, and how the hand stands; nothing else moves one)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, L, act, tip, sitting]);

  /** How a card gets from where it was to where it goes. */
  function flight(s: Sprite, from: Sprite["place"]["at"], l: Layout): How {
    const p = s.place;
    if (p.at === "trick" && (from === "hand" || from === "held")) {
      const mine = from === "hand";
      const l0 = mine && launch.current?.card === s.card ? launch.current : null;
      const hit = l0 ? (l0.t?.hit ?? 0) : (v.trick.find((x) => x.card === s.card)?.hit ?? 0);
      const land = () => landed(p.rel, hit, mine);
      if (l0) launch.current = null;
      if (l0?.t && Math.hypot(l0.t.v.x, l0.t.v.y) > 300) return { by: "fly", ms: 300 - hit * 90, hop: l.R * (0.1 + hit * 0.16), v: { x: l0.t.v.x * 0.8, y: l0.t.v.y * 0.8 }, slam: hit > 0.25, land };
      if (mine) return { by: "fly", ms: 290, hop: l.R * 0.2, land };
      return hit > 0.25 ? { by: "fly", ms: 320, hop: l.R * (0.3 + hit * 0.25), slam: true, land } : { by: "fly", ms: 380, hop: l.R * 0.26, land };
    }
    if (from === "up" && p.at === "up") return { by: "fly", ms: 340, hop: l.R * 0.22, go: () => play(() => eu.turn(0.8)) };
    if (from === "up") return { by: "fly", ms: 440, hop: l.R * 0.3 };
    return { by: "spring", k: 260, c: 27 };
  }

  const [slammed, setSlammed] = useState<{ rel: Rel; id: number } | null>(null);
  function landed(rel: Rel, hit: number, mine: boolean) {
    play(() => eu.slap(hit, mine ? 1 : 0.8));
    if (mine) haptic(hit > 0.25 ? [Math.round(12 + hit * 26)] : 8);
    const lying = [...aims.current].filter(([, a]) => a.place.at === "trick" && a.place.rel !== rel).map(([k]) => k);
    if (hit > 0.1) engine.jolt(lying, hit);
    if (hit > 0.25 && L && front.current) {
      slam(front.current, [back.current, front.current], L, TRICK[rel], hit);
      const id = Date.now();
      setSlammed({ rel, id });
      later(() => setSlammed((s) => (s?.id === id ? null : s)), 1000);
    }
  }

  /* ---------------- what is being said */
  const [says, setSays] = useState<Partial<Record<number, Bubble>>>({});
  const bids = useRef({ hand: v.handNo, n: v.bids.length });
  useEffect(() => {
    const seen = bids.current.hand === v.handNo ? bids.current.n : 0;
    bids.current = { hand: v.handNo, n: v.bids.length };
    for (let i = seen; i < v.bids.length; i++) {
      const b = v.bids[i];
      const id = `${v.handNo}-${i}`;
      if (b.act === "pass") play(() => eu.knock(b.seat === me ? 1 : 0.8));
      if (b.seat === me) continue;
      setSays((s) => ({ ...s, [b.seat]: { id, text: callOut(b.act, b.suit, b.alone, lang), suit: b.act === "pass" ? undefined : b.suit, tone: b.act === "pass" ? "pass" : "call" } }));
      later(() => setSays((s) => (s[b.seat]?.id === id ? { ...s, [b.seat]: undefined } : s)), b.act === "pass" ? 1500 : 2100);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.handNo, v.bids.length]);
  /** a computer player says something in passing (never a person: they have a mouth of their own) */
  const chat = (kind: Chat, seat: number, wait = 0) => {
    const id = `c${v.handNo}-${v.tricks.join("")}-${kind}-${seat}`;
    const text = who(seat).bot ? chatter(kind, id, lang) : null;
    if (!text) return false;
    later(() => {
      setSays((s) => (s[seat]?.tone === "call" ? s : { ...s, [seat]: { id, text, tone: "chat" } }));
      later(() => setSays((s) => (s[seat]?.id === id ? { ...s, [seat]: undefined } : s)), 1900);
    }, wait);
    return true;
  };
  useEffect(() => {
    if (!shout) return;
    const id = `s${shout.id}`;
    setSays((s) => ({ ...s, [shout.seat]: { id, text: shout.text, tone: "chat", feel: shout.feel } }));
    later(() => setSays((s) => (s[shout.seat]?.id === id ? { ...s, [shout.seat]: undefined } : s)), 2200);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shout?.id]);
  const thinking = acting && up && v.turn !== me ? v.turn : null;
  const [dots, setDots] = useState<number | null>(null);
  useEffect(() => {
    setDots(null);
    if (thinking === null) return;
    const id = window.setTimeout(() => setDots(thinking), 420);
    return () => window.clearTimeout(id);
  }, [thinking, v.trick.length, v.bids.length, v.phase]);

  /* ---------------- trump is named */
  const [named, setNamed] = useState<{ id: string; suit: ESuit; seat: number; alone: boolean } | null>(null);
  const trumpWas = useRef<{ hand: number; trump: ESuit | null }>({ hand: v.handNo, trump: v.trump });
  useEffect(() => {
    const before = trumpWas.current;
    trumpWas.current = { hand: v.handNo, trump: v.trump };
    if (!v.trump || v.maker === null || (before.hand === v.handNo && before.trump)) return;
    // (arriving in the middle of a hand: it was named a while ago)
    if (before.hand !== v.handNo && v.tricks[0] + v.tricks[1] + v.trick.length > 0) return;
    const id = `${v.handNo}`;
    setNamed({ id, suit: v.trump, seat: v.maker, alone: v.alone });
    // (the turned card is out of the way first)
    later(() => {
      play(() => (v.alone ? eu.alone() : eu.named()));
      haptic(v.alone ? [12, 40, 12, 40, 26] : [10, 40, 18]);
    }, 260);
    later(() => setNamed((n) => (n?.id === id ? null : n)), v.alone ? 2250 : 1800);
    if (v.alone) {
      chat("alone", (v.maker + 2) % 4, 2350);
      chat("aloneThem", (v.maker + 1) % 4, 3000);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.handNo, v.trump]);

  /* ---------------- the tricks and the hand's end */
  const took = useRef(trickId);
  const took2 = v.tricks[0] + v.tricks[1];
  useEffect(() => {
    if (took.current === trickId) return;
    took.current = trickId;
    if (!v.lastTrick || !took2) return;
    const side = team(v.lastTrick.winner);
    const ours = side === us;
    play(() => eu.chip(ours, v.tricks[side] - 1, me === null ? 0.9 : 1));
    if (v.lastTrick.winner === me) haptic([8, 30, 8]);
    // (the last one of a hand is talked about when the hand is counted)
    const { winner, plays } = v.lastTrick;
    if (took2 < 5 && team(plays[0].seat) !== team(winner)) chat("praise", (winner + 2) % 4, 260) || chat("ouch", plays[0].seat, 260);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trickId]);

  const endId = over && v.result ? `${v.handNo}` : "";
  const [endUp, setEndUp] = useState(endId);
  const [lit, setLit] = useState<[number, number]>([v.score[0], v.score[1]]);
  const boards = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!endId) {
      setLit([v.score[0], v.score[1]]);
      return;
    }
    if (endUp === endId) return;
    const r = v.result!;
    const from: [number, number] = [v.score[0], v.score[1]];
    from[r.team] -= r.points;
    setLit(from);
    let stop = () => {};
    const good = r.team === us;
    const ids = [
      window.setTimeout(() => {
        setEndUp(endId);
        const o = outcomeOf(r);
        play(() => (o === "euchre" ? eu.euchred(me === null || good) : o === "made" ? eu.point(me === null || good) : eu.march()));
        if (me !== null) haptic(good ? [14, 40, 14, 40, 30] : [60]);
        const m = v.maker ?? 0;
        if (o === "euchre") {
          chat("euchred", m, 500);
          if (v.phase === "hand") chat("gotEuchred", (m + 2) % 4, 1300);
          chat("euchredThem", (m + 1) % 4, 900) || chat("euchredThem", (m + 3) % 4, 900);
        } else if (o !== "made") {
          chat("five", (m + 2) % 4, 600) || chat("five", m, 600);
          chat("lostFive", (m + 1) % 4, 1300);
        } else if (v.phase === "hand" && v.score[r.team] === v.target - 1) {
          const kind = r.team === us ? "near" : "nearThem";
          chat(kind, r.team === us ? (base + 2) % 4 : (base + 1) % 4, 2400) || chat(kind, (base + 3) % 4, 2400);
        }
      }, 640),
      window.setTimeout(() => {
        if (!L || !front.current) return;
        const board = boards.current?.querySelector(r.team === us ? ".eu-score.is-us" : ".eu-score.is-them");
        const all = board ? [...board.querySelectorAll(".eu-score-lamps i")] : [];
        const to = Array.from({ length: r.points }, (_, k) => all[Math.min(from[r.team] + k, all.length - 1)] ?? null);
        stop = flyPoints(front.current, { x: L.cx, y: L.cy + L.R * 0.06 }, to, r.team === us ? "us" : "them", (k) => {
          play(() => eu.lamp(k + (good ? 2 : 0), 0.9));
          setLit((s) => {
            const n: [number, number] = [s[0], s[1]];
            n[r.team] = from[r.team] + k + 1;
            return n;
          });
        });
      }, 1500),
    ];
    return () => {
      ids.forEach((t) => window.clearTimeout(t));
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endId, !!L]);
  const ended = !!endId && endUp === endId;

  /* ---------------- my move */
  const [alone, setAlone] = useState(false);
  useEffect(() => setAlone(false), [v.handNo, v.phase]);
  const [flick, learned] = useFlickHint(act === "play");
  const [no, setNo] = useState<{ text: string; id: number } | null>(null);
  useEffect(() => {
    if (!no) return;
    const id = window.setTimeout(() => setNo(null), 1700);
    return () => window.clearTimeout(id);
  }, [no]);
  useEffect(() => setNo(null), [v.trick.length, v.phase, v.handNo]);
  const keyOf = (c: ECard) => `${v.handNo}:${c}`;
  const send = (mv: EMove) => {
    haptic(8);
    onMove?.(mv);
  };
  const playCard = (card: ECard, t: Thrown | null) => {
    if (act === "discard") {
      play(() => sfx.cardSlide());
      return send({ t: "discard", card });
    }
    launch.current = { card, t };
    if (t) learned();
    setSent({ card, at: beat });
    onMove?.(t && t.hit > 0.05 ? { t: "play", card, hit: t.hit } : { t: "play", card });
  };
  // (it stays on top till it has come down)
  const carried = useRef(0);
  const carry = (on: boolean) => {
    window.clearTimeout(carried.current);
    if (on) front.current?.classList.add("is-carrying");
    else carried.current = window.setTimeout(() => front.current?.classList.remove("is-carrying"), 240);
  };
  const refuse = (card: ECard) => {
    const led = ledSuit(v);
    const el = els.current.get(keyOf(card))?.[0]?.firstElementChild;
    el?.animate([{ transform: "translateX(0)" }, { transform: "translateX(-7px)" }, { transform: "translateX(6px)" }, { transform: "translateX(-4px)" }, { transform: "translateX(0)" }], { duration: 260, easing: "ease-out" });
    // the ones that would do hop up to say so
    for (const c of v.legal) els.current.get(keyOf(c))?.[0]?.firstElementChild?.animate([{ transform: "translateY(0)" }, { transform: "translateY(-14px)" }, { transform: "translateY(0)" }], { duration: 340, easing: "cubic-bezier(0.3, 0, 0.3, 1)" });
    play(() => eu.no());
    haptic([10, 30, 10]);
    if (led) setNo({ text: zh ? `有${suitWord(led, lang)}，要先跟${suitWord(led, lang)}` : `You have ${suitWord(led, lang)}, so follow with one`, id: Date.now() });
  };

  /* ---------------- faces */
  const moodOf = (seat: number): Mood => {
    if (ended && v.result) return team(seat) === (v.phase === "end" && v.winner !== null ? v.winner : v.result.team) ? "happy" : "sad";
    if (named) return seat === named.seat ? "call" : team(seat) === team(named.seat) ? "happy" : "wow";
    if (v.sitter === seat) return "blink";
    if (slammed && relOf(seat, base) !== slammed.rel) return "wow";
    if (winSeat !== null) return seat === winSeat ? "smug" : team(seat) === team(winSeat) ? "happy" : "idle";
    return acting && up && v.turn === seat ? "think" : "idle";
  };

  const cards = v.hand.filter((c) => c !== pending);
  const trumpShown = v.trump;
  // while hearts are only on offer, the hand shows what they'd be worth; later, what the suit my partner would name is
  const wouldBe = v.trump ?? (v.phase === "bid1" && v.upcard && up ? (v.upcard.slice(-1) as ESuit) : v.phase === "setup" ? "H" : advice?.move.t === "call" ? advice.move.suit : null);
  const solo = bidding && alone ? (zh ? "单干：队友歇着，五墩全拿得 4 分" : "Alone: your partner sits out. All five tricks score 4.") : null;
  const ask = myTurn ? `${solo ?? askOf(v, lang, who(v.dealer).name)}${flick ? (zh ? "。点一下，或往上一甩" : ". Tap it, or flick it up") : ""}` : sitting && (v.phase === "play" || v.phase === "trick") ? (zh ? "队友单干，你歇一手" : "Your partner goes alone. Sit back.") : over && ended && !next && waiting ? waiting : "";
  // (what it said stays on it while it fades)
  const asked = useRef<Omit<Parameters<typeof Ask>[0], "L" | "lang" | "no" | "coach"> | null>(null);
  if (ask) asked.current = { ask, advice: myTurn && advice ? whisper(advice, lang) : null, go: advice?.move.t !== "pass" && advice?.why.k !== "cant-win", onCoach: myTurn ? onCoach : undefined, up: bidding };
  const news = useNews(v, who, lang, up);
  const end = ended && v.result ? { ...handEnd(v.result, us, (t) => sides[t === us ? 0 : 1], v.maker === null ? "" : who(v.maker).name, me === null, lang), points: `${sides[v.result.team === us ? 0 : 1]} +${v.result.points}`, tone: (me === null ? "plain" : v.result.team === us ? "good" : "bad") as "good" | "bad" | "plain", big: v.result.points > 1 } : null;
  const cls = `${tv ? "is-tv" : ""} ${L?.wide ? "is-wide" : ""}`;
  const score = L && scoreAt(L);

  return (
    <div className={`eu ${cls}`} ref={anchor} data-phase={v.phase}>
      <div className={`eu-back ${cls} ${named?.alone || (v.alone && !over && live) ? "is-alone" : ""} ${ended && v.phase === "end" ? "is-over" : ""} ${children ? "is-done" : ""}`}>
        <i className="eu-room" />
        <div className="eu-scene" ref={back}>
        {L && (
          <>
            {RELS.filter((r) => r !== 0).map((rel) => {
              const seat = seatOf(rel, base);
              return <Figure key={rel} rel={rel} who={who(seat)} mood={moodOf(seat)} feel={says[seat]?.feel} turn={acting && up && v.turn === seat} dim={v.sitter === seat && !over} L={L} />;
            })}
            <TablePic L={L} trump={trumpShown} lamps={named ? "chase" : ended && v.result && (v.phase === "end" || v.result.points > 1) && (me === null || v.result.team === us) ? "party" : ""} />
            <Sockets L={L} ours={v.tricks[us]} theirs={v.tricks[1 - us]} show={!!v.trump && !named} called={v.maker === null ? null : team(v.maker) === us ? "us" : "them"} />
            <Markers L={L} maker={v.maker === null ? null : relOf(v.maker, base)} trump={v.trump} dealer={live ? relOf(v.dealer, base) : null} zh={zh} show={!named} />
          </>
        )}
        </div>
      </div>
      <div className={`eu-front ${cls}`} ref={front} onScroll={(e) => (e.currentTarget.scrollTop = 0)} style={{ ["--eu-top" as string]: `${L?.top ?? 0}px`, ["--eu-edge" as string]: `${score?.edge ?? 16}px` } as CSSProperties}>
        {onHurry && <button type="button" className="eu-hurry" tabIndex={-1} aria-label={zh ? "快一点" : "Hurry up"} onClick={() => (over ? ended : up && !named) && onHurry()} />}
        {L && (
          <>
            <div className="eu-cards" style={{ left: L.cx, top: L.cy, ["--cw" as string]: `${L.cw}px` } as CSSProperties} aria-hidden="true">
              {list.map((s) => (
                <CardView
                  key={s.key}
                  id={s.key}
                  card={s.card}
                  trump={wouldBe}
                  zh={zh}
                  bind={bind}
                  look={s.leaving ? "" : s.place.at === "trick" && winSeat !== null ? (s.place.won ? "is-won" : "is-lost") : s.place.at === "hand" ? (sitting ? "is-dim" : act === "play" && !v.legal.includes(s.card!) ? "is-dim" : s.card === tip ? "is-tip" : "") : ""}
                />
              ))}
            </div>
            {/* (whoever sits nearest is seen from behind: in front of the cards they hold) */}
            {me === null && <Figure rel={0} who={who(0)} mood={moodOf(0)} feel={says[0]?.feel} turn={acting && up && v.turn === 0} dim={v.sitter === 0 && !over} L={L} />}
            {RELS.filter((r) => r !== 0 || me === null).map((rel) => {
              const seat = seatOf(rel, base);
              return (
                <Tag
                  key={rel}
                  rel={rel}
                  who={who(seat)}
                  L={L}
                  side={team(seat) === us ? "us" : "them"}
                  turn={acting && up && v.turn === seat}
                  note={v.sitter === seat && !over ? (zh ? "歇一手" : "sits out") : !live && rel === 2 && me !== null ? (zh ? "你的队友" : "your partner") : undefined}
                  bubble={says[seat] ?? (dots === seat ? { id: `t${v.handNo}-${v.bids.length}-${v.trick.length}`, text: "", tone: "think" } : null)}
                />
              );
            })}
            {live && (
              <div ref={boards} className={score?.low ? "is-low" : undefined}>
                <Score side="us" label={sides[0]} n={v.score[us]} target={v.target} lit={lit[us]} />
                <Score side="them" label={sides[1]} n={v.score[1 - us]} target={v.target} lit={lit[1 - us]} />
              </div>
            )}
            {!live && chairs !== "all" && <Order L={L} zh={zh} low={!!chairs} />}
            {named && <Named key={named.id} L={L} suit={named.suit} title={namedTitle(named.suit, lang)} who={named.seat === me ? (zh ? "你叫的，要拿 3 墩" : "You called it: take 3 tricks") : zh ? `${who(named.seat).name}叫的，要拿 3 墩` : `${who(named.seat).name} needs 3 tricks`} alone={named.alone ? (zh ? "单干！" : "Alone!") : null} />}
            {end && !children && <HandEnd L={L} end={end} />}
            {me !== null && live && !over && (
              <Hand L={L} cards={cards} keyOf={keyOf} engine={engine} rest={(c) => handPose({ key: keyOf(c), card: c, place: { at: "hand", i: cards.indexOf(c), n: cards.length } }, L)} legal={v.legal} act={act} trump={wouldBe} zh={zh} onPlay={playCard} onNo={refuse} onCarry={carry} />
            )}
            {me !== null && <div className={`eu-asks ${ask && !named ? "is-on" : ""}`}>{asked.current && <Ask L={L} {...asked.current} coach={coach} no={no?.text ?? null} lang={lang} />}</div>}
            {myTurn && bidding && <Bids v={v} lang={lang} alone={alone} setAlone={setAlone} onMove={send} advice={advice} L={L} />}
            {ended && next && !children && (
              <Row L={L} next>
                <button type="button" className="eu-btn is-main" onClick={() => afterTap(next.onPress)}>
                  <Tick />
                  {next.label}
                </button>
              </Row>
            )}
            {me !== null && v.trump && !named && !over && <Ranks v={v} L={L} lang={lang} who={who} us={us} />}
            {/* (held sideways a bid's buttons stand in two rows: over both) */}
            {corner && (
              <div className="eu-corner" style={L.wide ? { right: L.side, bottom: L.h - L.dock.top + 66 } : { right: besideRail(L), bottom: L.h - L.dock.top + 8 }}>
                {corner}
              </div>
            )}
            {note && (
              <p className="eu-note" style={L.wide ? beside(L) : undefined}>
                {note}
              </p>
            )}
            {children?.(L)}
          </>
        )}
      </div>
      <p className="ui-visually-hidden" role="status" aria-live="polite">
        {news}
      </p>
    </div>
  );
}

const FLICK = "changle.euchre.flick";
/** The first few times a card is to be played, how to: until someone has thrown one, or five turns have gone by. */
function useFlickHint(turn: boolean): [boolean, () => void] {
  const [left, setLeft] = useState(() => {
    try {
      return 5 - Number(localStorage.getItem(FLICK) ?? 0);
    } catch {
      return 0;
    }
  });
  const keep = (used: number) => {
    setLeft(5 - used);
    try {
      localStorage.setItem(FLICK, String(used));
    } catch {
      /* a private window: it says so again next time */
    }
  };
  const was = useRef(turn);
  useEffect(() => {
    if (was.current && !turn && left > 0) keep(6 - left);
    was.current = turn;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn]);
  return [turn && left > 0, () => left > 0 && keep(5)];
}

const sigOf = (p: Pose) => [p.x, p.y, p.z, p.tilt, p.spin, p.flip, p.s, p.o].map((n) => n.toFixed(2)).join();

/** One card: its face, its back and its shadow. The engine moves it; this only draws it. */
const CardView = memo(function CardView({ id, card, trump, zh, look, bind }: { id: string; card: ECard | null; trump: ESuit | null; zh: boolean; look: string; bind: (key: string, el: HTMLElement | null, shade: HTMLElement | null) => void }) {
  const el = useRef<HTMLSpanElement>(null);
  const shade = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    bind(id, el.current, shade.current);
    return () => bind(id, null, null);
  }, [id, bind]);
  return (
    <>
      <i className="ec-shade" ref={shade} />
      <span className={`ec ${look}`} ref={el} data-face={card ?? undefined}>
        <span className="ec-in">
          {card && <Face card={card} trump={trump} zh={zh} />}
          <span className="ec-back" />
        </span>
      </span>
    </>
  );
});

/** Before the first deal: which card beats which, on the cloth. */
function Order({ L, zh, low }: { L: Layout; zh: boolean; low: boolean }) {
  return (
    <p className="eu-order" style={{ left: L.cx, top: L.cy + L.R * (low ? 0.42 : 0.3), width: L.R * 1.5 }}>
      <b>{zh ? "红心做主时，这样比大小" : "With hearts as trump"}</b>
      <span>
        <i>{zh ? "大" : "high"}</i>
        <i>{zh ? "小" : "low"}</i>
      </span>
    </p>
  );
}

/** The game in words, for whoever listens to it instead of looking. */
function useNews(v: EuchreView, who: (seat: number) => Who, lang: Lang, up: boolean): string {
  const zh = lang === "zh";
  if (v.phase === "setup" || !up) return "";
  const parts: string[] = [];
  const last = v.trick[v.trick.length - 1];
  const name = (seat: number) => (seat === v.mySeat ? (zh ? "你" : "You") : who(seat).name);
  if (v.phase === "bid1" && v.upcard && !v.bids.length) parts.push(zh ? `翻开的是${cardName(v.upcard, null, zh)}。` : `Turned up: ${cardName(v.upcard, null, zh)}.`);
  const bid = v.bids[v.bids.length - 1];
  if (bid && (v.phase === "bid1" || v.phase === "bid2" || (v.phase === "discard" && v.trump) || (v.phase === "play" && !v.trick.length && !v.lastTrick))) parts.push(`${name(bid.seat)}${zh ? "：" : ": "}${callOut(bid.act, bid.suit, bid.alone, lang)}`);
  if (last && last.seat !== v.mySeat) parts.push(zh ? `${name(last.seat)}出${cardName(last.card, v.trump, zh)}。` : `${name(last.seat)} played ${cardName(last.card, v.trump, zh)}.`);
  if (v.phase === "play" && !v.trick.length && v.lastTrick) parts.push(zh ? `${name(v.lastTrick.winner)}拿下这墩。` : `${name(v.lastTrick.winner)} took the trick.`);
  if ((v.phase === "hand" || v.phase === "end") && v.result) parts.push(zh ? `这手结束，比分 ${v.score[0]} 比 ${v.score[1]}。` : `Hand over. Score ${v.score[0]} to ${v.score[1]}.`);
  if (v.mySeat !== null && v.turn === v.mySeat && (v.phase === "bid1" || v.phase === "bid2" || v.phase === "discard" || v.phase === "play")) parts.push(askOf(v, lang, who(v.dealer).name));
  return parts.join(" ");
}
