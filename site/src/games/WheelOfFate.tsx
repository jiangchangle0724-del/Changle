import { Shuffle } from "lucide-react";
import { AnimatePresence, useReducedMotion } from "motion/react";
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { usePenaltyText, useStore, type Player } from "../store";
import { Deck, shuffle } from "../lib/random";
import { personColor } from "../lib/people";
import { haptic, sfx } from "../lib/sfx";
import { eachOf, mostHit, NO_LUCK, putInBy, sliceLabel, stampNote, takenBut, wheelOf, widthOf, withLuck, type Slice } from "../data/wheel";
import { cameDown, fallsOn, hitsOf, lostAs, namesNext, wentRound } from "../data/wheelNight";
import { forfeitOf, howTo, payOn, playOf, without, withRule, type Pay, type Ruled } from "../data/wheelPlays";
import { copyOf, deal, PRESETS, readyOf, swap, wasReady, type ReadyId } from "../data/wheelReady";
import { DARES, promptText, TRUTHS, type Heat, type Prompt } from "../data/truthDare";
import { useGameRun } from "./GameRun";
import { GameShell, usePenalty, useTurnOrder } from "./GameShell";
import { NextUp } from "./NextUp";
import { Resume, useKeepProgress } from "./Resume";
import { clearSaved } from "./saved";
import { PlayerPicker } from "../components/PlayerPicker";
import { Guest } from "../online/table/Guest";
import { NameFace } from "../party/common";
import { SEAT_COLORS } from "../shared/looks";
import { UI } from "../i18n";
import { byId, countLanding, emptyStats, someDid, WheelPulse, WheelRecap, type WheelStats } from "./wheelUi";
import { HitCall, timesOver, type Hit, type Mate } from "./wheel/Crew";
import { Wheel, type Show } from "./wheel/engine";
import { colorsFor, facesOf, slicesOf, soundOf } from "./wheel/looks";
import { GoButton, spinWords, WheelAsk, WheelCard, WheelName, WheelToast } from "./wheel/parts";
import { caughtWords, Rules } from "./wheel/Plays";
import { readWheel } from "./wheel/code";
import { isSame, loadMine, refresh, storeMine } from "./wheel/presets";
import type { Tonight } from "./wheel/Send";
import { GiftSheet, WheelShop } from "./wheel/Shop";
import { wheelSfx } from "./wheel/sound";
import { PutIn, PutInHead, WhoseSlice } from "./wheel/Write";
import { near, ringOf, SHOW } from "../shared/wheelSpin";
import { useSideways, WheelStage } from "./wheel/Stage";
import { track } from "../lib/track";
import "./wheel.css";

// (the end of the night comes with the first landing, long before anybody asks for it)
const loadFinale = () => import("./wheel/finale/Finale");
const Finale = lazy(loadFinale);

const KEY = "lazysusan.wheel.v2";
/** (beside it: which ready-made wheel that is, if it is one) */
const READY_KEY = "lazysusan.wheel.ready";
const HEAT_KEY = "lazysusan.wheel.heat";
const WHO_KEY = "lazysusan.wheel.who";
const TAUGHT_KEY = "lazysusan.wheel.taught";

/** Who does what the wheel says: the one who spun, or someone a second spin picks. */
export type Doer = "self" | "fate";

/** Somebody's own words landed: a moment longer, for everyone to see whose they are. */
const SHOW_BY = 1000;

const kept = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const keep = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* fine */
  }
};

/** The wheel that is on: its slices; which ready-made one it is, what has been up on it (data/wheelReady.ts `swap`) and which slice is fresh. */
type Worn = { slices: Slice[]; ready: ReadyId | null; seen: string[]; news: number | null };
const wear = (slices: Slice[], ready: ReadyId | null = null): Worn => ({ slices, ready, seen: [], news: null });

function loadWheel(): Worn {
  try {
    const parsed = JSON.parse(kept(KEY) ?? "null") as Slice[] | null;
    if (Array.isArray(parsed) && parsed.length >= 2) {
      // (a ready-made one starts the night with other games on it; one from before they had sixteen slices is today's)
      const ready = readyOf(kept(READY_KEY))?.id ?? wasReady(parsed);
      return ready ? wear(deal(ready, Math.random), ready) : wear(refresh(parsed));
    }
  } catch {
    /* defaults */
  }
  return wear(copyOf(PRESETS[0].slices), "classic");
}

/** The wheel of a game picked up again. One left between two turns on an old ready-made wheel goes on with today's. */
function wornThen(saved: Kept): Worn {
  const old = saved.ready || saved.by || saved.result ? null : wasReady(saved.slices);
  return old ? wear(deal(old, Math.random), old) : { slices: refresh(saved.slices), ready: readyOf(saved.ready)?.id ?? null, seen: saved.seen ?? [], news: null };
}

/** The mild cards, or the spicy ones: a deck each for truths and dares. */
function decksFor(heat: Heat) {
  return { truths: new Deck(TRUTHS.filter((p) => p.heat === heat)), dares: new Deck(DARES.filter((p) => p.heat === heat)) };
}

/** A game or a rule on the card: whose spin it was, and what getting caught costs. */
type Playing = { id: string; who: string; pay: Pay };

type Kept = {
  slices: Slice[];
  ready?: ReadyId | null;
  seen?: string[];
  playing?: Playing | null;
  rules?: Ruled[];
  /** the table wrote this wheel: who each slice is from, in the wheel's order (null: ours) */
  by?: (string | null)[] | null;
  heat?: Heat;
  stats?: WheelStats;
  result: Slice | null;
  picking: boolean;
  prompt: Prompt | null;
  turn: number;
  front: number;
  truths: number[];
  dares: number[];
  /** where exactly the disc stopped; who a second spin picked for the card */
  turned?: number;
  doer?: string;
  /** the night's summary was up */
  over?: boolean;
};

/** `gift`: a wheel someone sent this phone, from the link's ?c=. */
export function WheelOfFate({ onBack, gift }: { onBack: () => void; gift?: string }) {
  return (
    <Resume<Kept> game="wheel" version={1}>
      {(saved) => <WheelGame onBack={onBack} saved={saved} sent={gift} />}
    </Resume>
  );
}

function WheelGame({ onBack, saved, sent }: { onBack: () => void; saved: Kept | null; sent?: string }) {
  const { players, fillSeats, ui, tr, lang, sound, family } = useStore();
  const zh = lang === "zh";
  const still = useReducedMotion() ?? false;
  const custom = usePenaltyText().isCustom;

  const [worn, setWorn] = useState<Worn>(() => (saved ? wornThen(saved) : loadWheel()));
  const { slices, ready, news } = worn;
  const [heatSet, setHeat] = useState<Heat>(() => saved?.heat ?? (kept(HEAT_KEY) === "2" ? 2 : 1));
  // a family table only ever gets the mild cards, whatever was set before
  const heat: Heat = family ? 1 : heatSet;
  const [doer, setDoer] = useState<Doer>(() => (kept(WHO_KEY) === "fate" ? "fate" : "self"));
  const [editing, setEditing] = useState(false);
  /** each new wheel put on turns the disc over to it */
  const [coat, setCoat] = useState(0);
  /** the table wrote this wheel: who each slice is from, by name; nobody is told before it lands */
  const [by, setBy] = useState<(string | null)[] | null>(saved?.by ?? null);
  /** 大家来写: the phone is going round. `at`: whose turn it is to write; `open`: they have it in their hand */
  const [writing, setWriting] = useState<{ at: number; open: boolean; got: Record<string, Slice[]> } | null>(null);
  const [gift, setGift] = useState(() => {
    const g = sent ? readWheel(sent) : null;
    return g && !(g.ready ? g.ready === ready : isSame(g.slices, slices)) ? g : null;
  });

  /** the slice it stopped on, until its turn is over */
  const [result, setResult] = useState<Slice | null>(saved?.result ?? null);
  const [picking, setPicking] = useState(saved?.picking ?? false);
  const [prompt, setPrompt] = useState<Prompt | null>(saved?.prompt ?? null);
  /** a game for the whole table, or a new rule, is on the card */
  const [playing, setPlaying] = useState<Playing | null>(saved?.playing ?? null);
  /** whom it caught, while somebody is saying so; or who has broken a rule */
  const [caught, setCaught] = useState<string[] | null>(null);
  const [broken, setBroken] = useState<string | null>(null);
  const [rules, setRules] = useState<Ruled[]>(saved?.rules ?? []);
  /** whose the card is, when a second spin picked someone else for it */
  const [cardFor, setCardFor] = useState<string | null>(saved?.doer ?? null);
  /** the disc's other side: the people on it, and what the one it stops on is for */
  const [names, setNames] = useState<{ list: Player[]; why: "pick" | "doer" } | null>(null);
  const [inFlight, setInFlight] = useState(false);
  /** 再转一次: the same person has another go */
  const [again, setAgain] = useState(false);
  const [drawn, setDrawn] = useState(0);
  const [front, setFront] = useState(saved?.front ?? 0);
  const [stats, setStats] = useState<WheelStats>(() => (saved?.stats ? byId(saved.stats, players) : emptyStats()));
  const [played, setPlayed] = useState(!!saved);
  const [taught, setTaught] = useState(() => !!saved || kept(TAUGHT_KEY) === "1");
  const [nudged, setNudged] = useState(0);
  const [decks, setDecks] = useState(() => {
    const d = decksFor(family ? 1 : (saved?.heat ?? (kept(HEAT_KEY) === "2" ? 2 : 1)));
    if (saved) {
      d.truths.restore(saved.truths);
      d.dares.restore(saved.dares);
    }
    return d;
  });
  const deckHeat = useRef(heat);
  if (deckHeat.current !== heat) {
    deckHeat.current = heat;
    setDecks(decksFor(heat));
  }

  const turn = useTurnOrder(saved?.turn ?? 0);
  const me = turn.current;
  const penalty = usePenalty();
  const stamped = !!penalty.call;

  // a built-in drinking slice reads as the penalty set in settings, when there is one
  const label = (s: Slice) => tr(sliceLabel(s, custom));
  const colors = useMemo(() => colorsFor(slices.length), [slices.length]);
  const tint = colors[front % colors.length];

  useEffect(() => {
    keep(KEY, JSON.stringify(slices));
    keep(READY_KEY, ready ?? "");
    keep(HEAT_KEY, String(heatSet));
    keep(WHO_KEY, doer);
  }, [slices, ready, heatSet, doer]);

  /* ---------- the wheel ---------- */
  const [wheel] = useState(() => new Wheel(ringOf(slices.map(widthOf))));
  const side = writing ? "write" : names ? "who" : `what${coat}`;
  const colorOf = (p: Player) => personColor(Math.max(0, players.findIndex((x) => x.id === p.id)));
  const faces = writing
    ? facesOf(players.map((p) => ({ name: p.name, color: colorOf(p), mood: writing.got[p.id]?.length ? "cheer" : "idle" })))
    : names
      ? facesOf(names.list.map((p) => ({ name: p.name, color: colorOf(p), plate: hitsOf(stats.by[p.id]) ? timesOver(hitsOf(stats.by[p.id]), lang) : undefined })))
      : slicesOf(slices, label, custom, news, lang);
  /** 结束: since when (on the page's clock); picked up again after a reload the show is long over */
  const [over, setOver] = useState<{ at: number } | null>(saved?.over ? { at: -1e9 } : null);
  const [ending, setEnding] = useState<{ show: Show; sum: boolean } | null>(null);
  const run = useGameRun();
  const spun = stats.spins > 0;
  useEffect(() => {
    if (!spun) return;
    const id = window.setTimeout(() => void loadFinale().catch(() => {}), 1500);
    return () => window.clearTimeout(id);
  }, [spun]);
  // the disc is on its way back to the hand: nothing decided, nothing open
  const free = !over && !inFlight && !result && !picking && !prompt && !playing && !broken && !names && !stamped && !writing;

  const settled = (i: number) => {
    // (a phone put away mid-spin comes back with its clicks still to play: it has landed, no more of them)
    wheelSfx.hush();
    setInFlight(false);
    const now = performance.now();
    wheel.light(i, now);
    if (names) {
      wheel.feel("cheer");
      wheel.burst(faces[i].color, 34, 1);
      if (sound) wheelSfx.land("who");
      haptic([12, 50, 24]);
      setChosen(names.list[i]);
      return;
    }
    const s = slices[i];
    setFront(i);
    setResult(s);
    setAgain(false);
    wheel.feel(s.kind === "safe" ? "cheer" : s.kind === "drink" ? "wow" : "cheer");
    wheel.burst(colors[i], s.kind === "safe" || s.id === "all" ? 46 : 26, s.id === "all" ? 1.3 : 1);
    if (sound) {
      wheelSfx.land(soundOf(s));
      window.setTimeout(() => wheelSfx.pop(), 110);
    }
    haptic(s.kind === "safe" ? [12, 40, 18, 40, 24] : s.id === "all" ? [20, 40, 20, 40, 40] : [14, 40, 22]);
  };
  // (the wheel calls these from its own clock: it always gets the newest ones)
  useLayoutEffect(() => {
    wheel.cue = {
      click: (i, v) => {
        if (!wheel.spinning && sound) wheelSfx.click(i);
        haptic(v > 500 ? 3 : 6);
      },
      spin: (t) => {
        setInFlight(true);
        setNudged(0);
        setPlayed(true);
        if (!taught) {
          setTaught(true);
          keep(TAUGHT_KEY, "1");
        }
        if (me && !names) setStats((st) => ({ ...st, by: wentRound(st.by, me.id, t.to - t.from) }));
        if (!sound) return;
        if (still) sfx.whoosh(0.5, true);
        else wheelSfx.spin(t, performance.now());
      },
      nudge: () => setNudged(Date.now()),
      land: settled,
      flipped: () => {
        // the names are up: it spins itself, after a breath
        if (names) window.setTimeout(() => names && wheel.fling(1150 + 500 * Math.random(), performance.now()), still ? 200 : 420);
      },
    };
  });
  useEffect(() => () => wheelSfx.hush(), []);

  // a game picked up again: the disc sits exactly where it had stopped, lit if its turn isn't over
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current || !saved) return;
    restored.current = true;
    if (saved.turned !== undefined) wheel.rest(saved.turned);
    if (saved.result) wheel.light(saved.front, performance.now(), false);
  }, [saved, wheel]);

  useEffect(() => {
    if (!nudged) return;
    const id = window.setTimeout(() => setNudged(0), 1800);
    return () => window.clearTimeout(id);
  }, [nudged]);

  // a friend's wheel opens straight into the game, on a phone where nobody has written a name: numbered seats, as 马上开始 gives
  useEffect(() => {
    if (!players.length) fillSeats(4);
  }, [players.length, fillSeats]);

  // it comes over turning (Stage.tsx), a few clicks, and it settles
  useEffect(() => {
    if (saved || still) return;
    const id = window.setTimeout(() => {
      if (wheel.state.k === "rest" && !wheel.flipping) wheel.fling(330, performance.now(), true);
    }, 90);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // the first time on this phone: the disc stirs by itself now and then, so the hand knows it turns
  useEffect(() => {
    if (taught || !free || still || editing || gift) return;
    const id = window.setInterval(() => {
      if (wheel.state.k === "rest") wheel.fling(150, performance.now(), true);
    }, 4200);
    return () => window.clearInterval(id);
  }, [taught, free, still, editing, gift, wheel]);

  const wearWheel = (list: Slice[], is: ReadyId | null = null) => {
    if (isSame(list, slices) && is === ready) return;
    // (once the sheet is out of the way, so the disc is seen turning over)
    window.setTimeout(() => {
      setWorn(wear(list, is));
      setBy(null);
      setFront(0);
      setAgain(false);
      setCoat((n) => n + 1);
      if (sound) wheelSfx.over();
    }, 240);
  };

  /* ---------- 大家来写: the phone goes round, and everyone puts something on ---------- */
  const each = eachOf(players.length, "one");
  const writer = writing ? players[writing.at] : undefined;
  const theirs = (writer && writing?.got[writer.id]) || [];
  // the disc comes round to whoever writes
  useEffect(() => {
    if (!writing) return;
    let raf = 0;
    let from = 0;
    let t0 = 0;
    const step = (now: number) => {
      // (the names' side is still on its way up)
      if (wheel.flipping || wheel.ring.wide.length !== players.length) return void (raf = requestAnimationFrame(step));
      if (!t0) {
        t0 = now;
        from = wheel.turned;
      }
      const k = still ? 1 : Math.min(1, (now - t0) / 520);
      wheel.rest(from + near(-wheel.ring.mid[writing.at] - from) * (1 - (1 - k) ** 3));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [writing?.at, !writing]);
  const startWriting = () => window.setTimeout(() => {
    setAgain(false);
    setWriting({ at: 0, open: false, got: {} });
    if (sound) wheelSfx.over();
  }, 240);
  const some = !!writing && Object.values(writing.got).some((x) => x.length);
  const handOn = () => {
    if (!writing) return;
    haptic(10);
    if (writing.at < players.length - 1) return setWriting({ ...writing, at: writing.at + 1, open: false });
    // that was the last one: over it goes
    const put = players.flatMap((p) => (writing.got[p.id] ?? []).map((slice) => ({ slice, by: p.name })));
    setWriting(null);
    if (sound) wheelSfx.over();
    if (!put.length) return;
    const made = wheelOf(put, shuffle);
    setWorn(wear(made.slices));
    setBy(made.by);
    // (a new wheel: the same words on the one before came up for somebody else's, and whose these are is a secret)
    setStats((st) => ({ ...st, hits: undefined }));
    setFront(0);
    setCoat((n) => n + 1);
  };
  const giftOver = () => {
    setGift(null);
    // the link has done its work: a reload doesn't ask again (the sheet's own step back in the history comes first)
    window.setTimeout(() => {
      if (location.search.includes("c=")) history.replaceState(history.state, "", location.pathname);
    }, 500);
  };

  /* ---------- what it means ---------- */
  /** the one the second spin stopped on, until the show is over */
  const [chosen, setChosen] = useState<Player | null>(null);

  const finish = () => {
    // what has come up on a ready-made wheel makes room for something fresh
    const spent = result && slices[front]?.id === result.id ? front : null;
    setWorn((w) => {
      const next = spent === null ? null : swap(w.ready, w.slices, spent, w.seen, Math.random);
      return next ? { ...w, ...next, news: spent } : w.news === null ? w : { ...w, news: null };
    });
    // (a rule holds until whoever laid it down spins again)
    const after = players[(turn.index + 1) % Math.max(1, players.length)];
    if (after) setRules((r) => without(r, after.id));
    setResult(null);
    setPicking(false);
    setPlaying(null);
    setCaught(null);
    setPrompt(null);
    setCardFor(null);
    setNames(null);
    setChosen(null);
    wheel.unlight();
    wheel.away();
    turn.next();
  };
  /** 指定一人喝: everyone but the spinner */
  const others = players.filter((p) => p.id !== me?.id);
  const ids = players.map((p) => p.id);
  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? "";
  /** They were picked for `s`, by the spinner or by a second spin: only now it comes down on somebody. */
  const drinkFor = (p: Player, s: Slice, note?: string) => {
    setStats((st) => ({ ...st, by: cameDown(st.by, [p.id], s) }));
    penalty.show({ who: [p.name], kind: "sip", note }, finish);
  };
  const askWheel = (list: Player[], why: "pick" | "doer") => {
    setPicking(false);
    setNames({ list, why });
    if (sound) wheelSfx.over();
  };

  /** What `s` does to `p`. */
  const settle = (s: Slice, p: Player) => {
    const say = label(s);
    const { luck, line } = withLuck(stats.luck ?? NO_LUCK, p.name, s, custom);
    // somebody at the table put it in: the stamp says who
    const from = by?.[front];
    const whose = from ? putInBy(from, from === p.name) : undefined;
    const more = whose ?? line ?? stampNote(s, custom);
    const note = more && tr(more);
    const n = players.length;
    // (nobody is left to be picked here: `go` asks who first)
    const on = fallsOn(s, p.id, ids) ?? [];
    setStats((st) => ({ ...countLanding(st, s, p.id, on, from && players.find((x) => x.name === from)?.id), luck }));
    if (s.kind === "game" || s.kind === "rule") {
      const pay = payOn(slices, custom, Math.random);
      setPlaying({ id: s.id, who: p.id, pay });
      if (s.kind === "rule") setRules((r) => withRule(r, { id: s.id, who: p.id, pay }));
      setDrawn((k) => k + 1);
      return;
    }
    if (s.kind === "truth" || s.kind === "dare") {
      // (the name a second spin stopped on stays up behind the card)
      setCardFor(p.name);
      setPrompt((s.kind === "truth" ? decks.truths : decks.dares).draw().card);
      setDrawn((k) => k + 1);
      return;
    }
    // (the wheel has just said what it is, in words as big as the screen: the stamp says it once more and no third time)
    if (s.kind === "safe") return penalty.show({ who: [p.name], kind: "safe", note: line && tr(line) }, finish);
    if (s.id === "all") return penalty.show({ who: n > 1 && n <= 8 ? players.map((x) => x.name) : [], kind: "everyone", note: line && tr(line) }, finish);
    if (s.id === "neighbors") return penalty.show({ who: on.map(nameOf), kind: "sip", note }, finish);
    if (s.kind === "drink") return penalty.show({ who: [p.name], kind: s.id === "full" ? "full" : s.id === "two" ? "two" : "sip", note }, finish);
    // a slice the table wrote itself is a thing to do: the stamp says it, in its own words
    penalty.show({ who: [p.name], kind: "sip", say, note: whose && tr(whose) }, finish);
  };

  /** The show is over: what the slice (or the name) means happens. */
  const go = () => {
    if (chosen && names && result) {
      if (names.why === "pick") drinkFor(chosen, result, zh ? "命运点的名" : "Fate picked");
      else settle(result, chosen);
      return;
    }
    if (!result || !me || names) return;
    if (result.kind === "again") {
      setStats((st) => countLanding(st, result, me.id, []));
      setResult(null);
      setAgain(true);
      wheel.unlight();
      wheel.away();
      return;
    }
    if ((result.id === "pick" || result.id === "fate") && result.kind === "drink") {
      // (alone at the table it's theirs, with one other it can only be them: `fallsOn`)
      const on = fallsOn(result, me.id, ids);
      setStats((st) => countLanding(st, result, me.id, [], from && players.find((x) => x.name === from)?.id));
      // (命运点名: the wheel says who, whoever that is)
      if (!on) return result.id === "fate" ? askWheel(players, "pick") : setPicking(true);
      return drinkFor(players.find((p) => p.id === on[0]) ?? me, result, label(result));
    }
    if (doer === "fate" && namesNext(result, players.length)) return askWheel(players, "doer");
    settle(result, me);
  };
  const latest = useRef(go);
  latest.current = go;

  /** A game has caught these, or somebody has broken a rule: what that costs them, and then. */
  const pays = (who: string[], what: string, pay: Pay, then?: () => void) => {
    const say = forfeitOf(pay);
    const note = playOf(what)?.label;
    setStats((st) => ({ ...st, by: cameDown(st.by, who, lostAs(pay)) }));
    penalty.show({ who: who.map(nameOf), kind: !say && who.length > 1 && who.length === players.length ? "everyone" : "sip", say: say && tr(say), note: note && tr(note) }, then);
  };
  /** 放弃，认罚: on a wheel with no drink on it that isn't one either */
  const pass = () => {
    const say = forfeitOf(payOn(slices, custom, Math.random));
    penalty.show({ who: [cardFor ?? me.name], kind: "sip", say: say && tr(say) }, finish);
  };
  const game = playing && playOf(playing.id);
  const lost = (who: string[]) => {
    if (!playing) return;
    if (!who.length) return finish();
    pays(who, playing.id, playing.pay, finish);
  };
  /** whose slice it stopped on */
  const from = result ? by?.[front] : null;
  const showing = !inFlight && !stamped && !prompt && !playing && !picking && !editing && (names ? !!chosen : !!result);
  useEffect(() => {
    if (!showing) return;
    const id = window.setTimeout(() => latest.current(), SHOW + (from && !names ? SHOW_BY : 0));
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showing, chosen]);

  // under the stamp the wheel goes back to how it stands for the next one
  useEffect(() => {
    if (!stamped) return;
    const id = window.setTimeout(() => {
      wheel.unlight();
      wheel.away();
      setNames(null);
      setChosen(null);
    }, 380);
    return () => window.clearTimeout(id);
  }, [stamped, wheel]);

  // A stamp has already counted its penalty. Resume after it, without counting it twice.
  useKeepProgress<Kept>(
    {
      slices,
      ready,
      seen: worn.seen,
      by,
      heat: heatSet,
      stats,
      playing: stamped ? null : playing,
      rules: stamped && !broken ? without(rules, players[(turn.index + 1) % Math.max(1, players.length)]?.id ?? "") : rules,
      result: inFlight && !names ? null : stamped ? null : result,
      picking: !stamped && (picking || names?.why === "pick"),
      prompt: stamped ? null : prompt,
      // (a broken rule's stamp is between two turns: whoever was to spin still is)
      turn: stamped && !broken ? (turn.index + 1) % Math.max(1, players.length) : turn.index,
      front: inFlight && !names ? 0 : front,
      truths: decks.truths.keep(),
      dares: decks.dares.keep(),
      ...(names || inFlight ? {} : { turned: wheel.turned }),
      ...(cardFor && cardFor !== me?.name ? { doer: cardFor } : {}),
      ...(over ? { over: true } : {}),
    },
    played,
  );

  /* ---------- 被抽中几次: by everybody's name in the row, and as it lands ---------- */
  const mates: Mate[] = players.map((p) => ({ id: p.id, name: p.name, n: hitsOf(stats.by[p.id]), color: colorOf(p), face: () => <NameFace name={p.name} size={34} /> }));
  const onto = !result || (!showing && !prompt) ? null : names ? (chosen && (names.why === "pick" ? [chosen.id] : fallsOn(result, chosen.id, ids))) : prompt ? [players.find((p) => p.name === cardFor)?.id ?? me.id] : doer === "fate" && namesNext(result, players.length) ? null : fallsOn(result, me.id, ids);
  // (counted once the look at it is over: by then the card is up)
  const hit: Hit | null = onto?.length ? { who: onto, n: (id) => hitsOf(stats.by[id]) + (prompt ? 0 : 1) } : null;

  /* ---------- the screen ---------- */
  const close = inFlight || showing || picking || !!prompt || !!playing || !!names;
  const sideways = useSideways();
  const beside = sideways && (picking || !!prompt || !!playing || !!broken);
  useEffect(() => wheel.makeRoom(beside), [wheel, beside]);
  // 转过的换新: a fresh one is on the wheel, and everybody sees it arrive
  useEffect(() => {
    if (worn.news === null) return;
    const i = worn.news;
    const id = window.setTimeout(() => {
      wheel.burst(colors[i], 18, 0.8);
      if (sound) wheelSfx.pop();
    }, 420);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [worn]);
  const say = caughtWords(zh);
  // (somebody taken off the list takes theirs along)
  const held = rules.filter((r) => players.some((p) => p.id === r.who));
  const words = spinWords(lang, me?.name, again);
  // for the picture of tonight's wheel: who is here, whether they wrote it, what came up most and whose that was
  const most = mostHit(slices, stats.hits);
  const seat = (name?: string | null) => (players.some((p) => p.name === name) ? players.findIndex((p) => p.name === name) : undefined);
  const tonight: Tonight = { people: players, wrote: !!by, ready, night: { spins: stats.spins, top: most && { ...most, by: seat(by?.[most.i]) } } };

  const full = theirs.length >= each;
  const last = !!writing && writing.at === players.length - 1;
  const nextUp = writing && players[writing.at + 1]?.name;
  const actions = over ? (
    ending?.sum && (
      <>
        <button type="button" className="btn btn-ghost btn-lg" onClick={() => setOver(null)}>
          {zh ? "接着转" : "Keep going"}
        </button>
        <button
          type="button"
          className="btn btn-primary btn-lg"
          onClick={() => {
            // the same wheel and the same people, everybody at none
            track("again", "wheel", "one");
            setStats(emptyStats());
            setOver(null);
          }}
        >
          {zh ? "再来一局" : "Play again"}
        </button>
      </>
    )
  ) : writing ? (
    !writing.open ? (
      <button type="button" className="btn btn-primary btn-lg" onClick={() => setWriting({ ...writing, open: true })}>
        {zh ? `我是 ${writer?.name}` : `I'm ${writer?.name}`}
      </button>
    ) : (
      <button type="button" className={`btn btn-lg ${full ? "btn-primary" : "btn-ghost"}`} disabled={last && !some && !full} onClick={handOn}>
        {last ? (zh ? "翻开转盘" : "Turn it over") : full || theirs.length ? (zh ? `好了，传给 ${nextUp}` : `Done. Pass it to ${nextUp}`) : zh ? `跳过，传给 ${nextUp}` : `Skip. Pass it to ${nextUp}`}
      </button>
    )
  ) : broken ? (
    <button type="button" className="btn btn-ghost btn-lg" onClick={() => setBroken(null)}>
      {say.nobody}
    </button>
  ) : playing && caught ? (
    <>
      <button type="button" className="btn btn-ghost btn-lg" onClick={() => setCaught(null)}>
        {say.back}
      </button>
      {!game?.one && (
        <button type="button" className="btn btn-primary btn-lg" disabled={!caught.length} onClick={() => lost(caught)}>
          {say.these(caught.length)}
        </button>
      )}
    </>
  ) : playing && game?.kind === "rule" ? (
    <button type="button" className="btn btn-primary btn-lg" onClick={finish}>
      {say.got}
    </button>
  ) : playing ? (
    <>
      <button type="button" className="btn btn-ghost btn-lg" style={{ color: "var(--haze)" }} onClick={() => lost([])}>
        {say.none}
      </button>
      <button type="button" className="btn btn-primary btn-lg" onClick={() => setCaught([])}>
        {say.who}
      </button>
    </>
  ) : prompt ? (
    <>
      <button type="button" className="btn btn-ghost btn-lg" style={{ color: "var(--haze)" }} onClick={pass}>
        {ui("pass")}
      </button>
      <button
        type="button"
        className="btn btn-jade btn-lg"
        onClick={() => {
          if (sound) sfx.applause(1.1, 0.4);
          haptic([10, 30, 10]);
          finish();
        }}
      >
        {zh ? "做完了" : "Done"}
      </button>
    </>
  ) : (
    <GoButton wheel={wheel} sound={sound} disabled={!free} onGo={(v) => wheel.fling(v, performance.now())}>
      {words.who && <span className="wheel-go-who">{words.who}</span>}
      <span className="wheel-go-say">{words.say}</span>
    </GoButton>
  );

  const help = (
    <>
      <p>
        {zh
          ? "轮到谁谁转：用手指把转盘甩起来，或者点一下按钮；按住按钮能蓄力。指针停在哪一格，就照那一格做。轻轻一碰、慢慢拨，都不算。"
          : "Whoever's turn it is spins: fling the wheel with a finger, or tap the button; hold it to wind up. Do what the slice under the pointer says. A tap or a slow turn on the wheel doesn't count."}
      </p>
      <p>
        {zh
          ? "停在小游戏上，全桌一起玩，谁中招就点谁。停在规矩上，这条规矩管到 TA 下次转；有人犯规，点一下转盘下面的那条。现成的转盘，玩过的格子会换成新的。"
          : "On a game, the whole table plays; then tap whoever it caught. A rule holds until whoever spun it spins again: when somebody breaks it, tap it under the wheel. On a ready-made wheel, what you've played makes room for something new."}
      </p>
      <p>
        {zh
          ? "点按钮上面那一行，可以换一套转盘、自己写每一格，或者选「大家来写」：手机传一圈，每人偷偷塞一格，转到了才知道是谁塞的。也可以让转盘再转一次，点名谁来做。头像上的数字是被抽中了几次；玩够了，点「结束」，看今晚的总结。"
          : "Tap the line above the button to swap wheels, write your own slices, or pass the phone round so that everyone puts a secret one in: whose it was comes out when the wheel stops on it. A second spin can also pick who does it. The number on a face is how often the wheel has picked them; when you've had enough, tap End and it sums up the night."}
      </p>
    </>
  );

  return (
    <GameShell
      title={UI.gameWheel}
      rules={help}
      onBack={onBack}
      penalty={penalty.call}
      onPenaltyDone={penalty.done}
      // (nobody's turn yet until the first spin: whoever only came to look leaves without a tally; the button has the name)
      roster={{ turn: writing ? writer?.id : played ? me?.id : undefined, hidden: !!over }}
      actions={actions}
      counts={Object.fromEntries(players.map((p) => [p.name, hitsOf(stats.by[p.id])]))}
      acts={someDid(stats)}
      recap={<WheelRecap stats={stats} lang={lang} slices={slices} tonight={tonight} players={players} />}
    >
      <WheelPulse color={tint} on={showing && result?.id === "all" && !names && !still} />
      <WheelStage
        wheel={wheel}
        slices={faces}
        sizes={names || writing ? undefined : slices.map(widthOf)}
        side={side}
        front={writing ? writing.at : names ? 0 : front}
        hand={free && !editing && !gift}
        covered={stamped}
        show={over ? (ending?.show ?? null) : null}
        className={over ? (ending?.sum ? "is-sum" : "is-show") : close ? "is-close" : ""}
        label={zh ? `转盘，${slices.length} 格：${slices.map(label).join("、")}` : `A wheel of ${slices.length}: ${slices.map(label).join(", ")}`}
        onPoke={() => {
          if (inFlight) return;
          wheel.poke(performance.now());
          if (sound) wheelSfx.poke();
          haptic(8);
        }}
      >
        <p className={`wheel-result ${still ? "" : "ui-visually-hidden"}`} style={{ color: names && chosen ? faces[names.list.indexOf(chosen)]?.color : tint }} role="status">
          {chosen ? chosen.name : showing && result ? label(result) : ""}
        </p>
        <AnimatePresence>
          {nudged > 0 && free ? (
            <WheelToast key="nudge">{zh ? "再用力一点" : "Harder than that"}</WheelToast>
          ) : !taught && free ? (
            <WheelToast key="teach">{zh ? "用手指甩转盘，或按住按钮蓄力" : "Fling the wheel, or hold the button to wind up"}</WheelToast>
          ) : null}
        </AnimatePresence>
        {/* nobody has to wait for the show: a tap anywhere and what it means comes at once */}
        {showing && <div className="wheel-skip" aria-hidden="true" onClick={() => latest.current()} />}
      </WheelStage>
      {held.length > 0 && !over && !writing && <Rules rules={held} name={nameOf} away={close || stamped || !!broken} disabled={!free || editing} onTap={setBroken} />}

      {over && (
        <Suspense fallback={null}>
          <Finale
            key={over.at}
            guests={players.map((p, i) => {
              const c = p.c ?? i % SEAT_COLORS.length;
              return { id: p.id, name: p.name, color: SEAT_COLORS[c], had: stats.by[p.id] ?? {}, c, h: p.h };
            })}
            dry={custom}
            spins={stats.spins}
            ms={stats.began && over.at > 0 ? performance.timeOrigin + over.at - stats.began : undefined}
            most={most ? { slice: slices[most.i], n: most.n, by: by?.[most.i] ?? undefined } : null}
            clock={() => (performance.now() - over.at) / 1000}
            from={wheel.turned}
            loud={sound ? 1 : 0}
            onStage={setEnding}
            face={(id, mood) => {
              const i = players.findIndex((p) => p.id === id);
              return i < 0 ? null : <Guest c={players[i].c ?? i % SEAT_COLORS.length} hat={players[i].h} mood={mood} later />;
            }}
          >
            {run && (
              <NextUp
                after="wheel"
                onStart={(id) => {
                  clearSaved("wheel");
                  run.next(id);
                }}
                onAll={() => {
                  clearSaved("wheel");
                  onBack();
                }}
              />
            )}
          </Finale>
        </Suspense>
      )}
      <HitCall hit={hit} people={mates} lang={lang} top />
      <AnimatePresence>
        {from && showing && !names && (
          <WhoseSlice key="by" face={<NameFace name={from} size={34} />}>
            {from === me?.name ? (zh ? `${from} 自己塞的！` : `${from}'s own idea!`) : zh ? `${from} 塞的` : `${from} put this in`}
          </WhoseSlice>
        )}
      </AnimatePresence>
      {over ? null : writing && writer ? (
        <div className="wheel-writing">
          {writing.open ? (
            <>
              <PutInHead small title={full ? (zh ? "塞好了" : "All in") : zh ? `${writer.name}，塞 ${each} 格` : `${writer.name}: ${each === 1 ? "one slice" : `${each} slices`}`} line={full ? (zh ? "点一下还能改，传出去就没人看得到了" : "Tap one to change it") : zh ? "别让别人看到" : "Don't let anyone see"} />
              <PutIn key={writer.id} mine={theirs} taken={takenBut(writer.id, writing.got)} each={each} dry={custom} sound={sound} onPut={(list) => setWriting((x) => x && { ...x, got: { ...x.got, [writer.id]: list } })} />
            </>
          ) : (
            <>
              <PutInHead title={zh ? `把手机给 ${writer.name}` : `Pass the phone to ${writer.name}`} line={zh ? `每人往转盘里塞 ${each} 格，转到了才知道是谁塞的` : `${each === 1 ? "A slice" : `${each} slices`} each. Whose is whose comes out when the wheel stops`} />
              <button type="button" className="link-btn wheel-writing-off" onClick={() => setWriting(null)}>
                {zh ? "不写了" : "Never mind"}
              </button>
            </>
          )}
        </div>
      ) : (
        <WheelName slices={slices} ready={ready} heat={heat} fate={doer === "fate"} wrote={!!by} away={close || stamped || !!broken} disabled={!free} onOpen={() => setEditing(true)} onEnd={spun ? () => setOver({ at: performance.now() }) : undefined} />
      )}

      <AnimatePresence>
        {prompt && result ? (
          <WheelCard key="card" kind={result.kind === "dare" ? "dare" : "truth"} who={cardFor ?? me.name} face={<NameFace name={cardFor ?? me.name} size={34} />} title={label(result)} text={promptText(prompt, custom)} color={tint} deal={drawn} />
        ) : playing && game && caught ? (
          <WheelAsk key="caught" title={say.ask} color={tint}>
            <PlayerPicker players={players} selected={game.one ? undefined : caught} onPick={(p) => (game.one ? lost([p.id]) : setCaught((x) => (x?.includes(p.id) ? x.filter((id) => id !== p.id) : [...(x ?? []), p.id])))} />
          </WheelAsk>
        ) : playing && game ? (
          <WheelCard
            key={`play-${drawn}`}
            kind={game.kind}
            who={nameOf(playing.who)}
            face={<NameFace name={nameOf(playing.who)} size={34} />}
            title={tr(game.label)}
            text={howTo(game, nameOf(playing.who), playing.pay)}
            color={tint}
            deal={drawn}
            foot={game.kind === "rule" && players.length > 1 && <p className="wheel-card-no">{game.tap ? tr(game.tap) : say.tap}</p>}
          />
        ) : broken && !stamped ? (
          <WheelAsk key="broke" title={tr(playOf(broken)?.ask ?? { zh: say.broke, en: say.broke })} color={tint}>
            <p className="wheel-ask-line">{tr(playOf(broken)?.label ?? { zh: "", en: "" })}</p>
            <PlayerPicker players={players} onPick={(p) => pays([p.id], broken, rules.find((r) => r.id === broken)?.pay ?? "sip", () => setBroken(null))} />
          </WheelAsk>
        ) : picking && result ? (
          <WheelAsk key="ask" title={custom ? (zh ? `${me.name}，你说罚谁？` : `${me.name}, who takes the penalty?`) : zh ? `${me.name}，你说谁喝？` : `${me.name}, who drinks?`} color={tint}>
            <PlayerPicker
              players={others}
              onPick={(p) => {
                drinkFor(p, result, zh ? `${me.name} 点的名` : `${me.name}'s pick`);
              }}
            />
            <button type="button" className="btn btn-ghost btn-lg wheel-fate" onClick={() => askWheel(others, "pick")}>
              <Shuffle size={18} aria-hidden="true" /> {zh ? "让命运来挑" : "Let fate pick"}
            </button>
          </WheelAsk>
        ) : null}
      </AnimatePresence>

      <WheelShop open={editing} onClose={() => setEditing(false)} slices={slices} ready={ready} onUse={wearWheel} onWrite={players.length > 1 ? startWriting : undefined} phones="one" heat={heatSet} onHeat={setHeat} doer={doer} onDoer={setDoer} tonight={tonight} />
      <GiftSheet
        gift={gift}
        onClose={giftOver}
        onUse={({ slices: list, name, ready: is }) => {
          if (name && !loadMine().some((w) => isSame(w.slices, list))) storeMine([{ id: `w${Date.now()}`, name, slices: list, heat: heatSet }, ...loadMine()]);
          wearWheel(list, is);
          giftOver();
        }}
      />
    </GameShell>
  );
}
