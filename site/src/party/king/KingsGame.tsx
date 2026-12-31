import { ArrowRight, Drum, Eye, Flag, GlassWater, Minus, Music, Palette, Plus, RefreshCw, ThumbsDown, Zap } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { COMMANDS, commandText, fateText, offerThree, ownText, seasonOf, type Heat } from "../../data/king";
import { danceById, danceText } from "../../data/kingDance";
import { showPlay, showText, type Show as Put } from "../../data/kingShow";
import { isList } from "../../data/records";
import { GameShell, usePenalty } from "../../games/GameShell";
import { GAME_BY_ID } from "../../games/registry";
import { seatArt, warm } from "../../games/rogueArt";
import { Drinkers } from "../../games/rogueDrinkers";
import { Resume, useKeepProgress } from "../../games/Resume";
import { UI, type T } from "../../i18n";
import { reduced } from "../../lib/anim";
import { durationOf } from "../../lib/duration";
import { haptic } from "../../lib/sfx";
import { Tick } from "../../lib/tick";
import { crew, drawn, due, raced, recordFor } from "../../shared/kingPlay";
import type { KingPlayed } from "../../shared/protocol";
import { PlayersAs, usePenaltyText, useStore } from "../../store";
import { pack, unpack } from "../draw/pack";
import { Choose, type Given } from "./Choose";
import { Court, type CourtRef, type Show } from "./Court";
import { castOf, DanceAct, NO_STAGE } from "./DanceAct";
import { DanceAgain, DanceMark } from "./DanceSheet";
import { Edict, OrderClock, OrderWords, plainWords, type Named } from "./Edict";
import { HoldButton } from "./HoldButton";
import { useKeep } from "./Keep";
import { Rules } from "./Rules";
import { Say } from "./Say";
import { FateMark, FateWords, useTold } from "./Fate";
import { Curtain } from "./play/Curtain";
import { useOne } from "./play/one";
import { outcome } from "./play/outcome";
import { castLine, Played, PlayMark } from "./play/Played";
import { useSwap } from "./play/useSwap";
import { bodyOf, colorsHere } from "./colors";
import { dealHand, holderOf, kingOf, most, type Hand } from "./table";
import { meet, metBefore } from "./met";
import { useDrumming } from "./useDrumming";
import { useWakeLock } from "../sensors";
import { byHat, dress, letters, unnamed } from "./who";
import "./king.css";

type Phase = "draw" | "drum" | "crown" | "order" | "call" | "judge" | "toss" | "cheer";
type Kept = {
  phase: Phase;
  round: number;
  /** bumps when the same round is dealt again */
  deal: number;
  hand: Hand;
  /** who pulls, in order: from whoever has the phone */
  queue: string[];
  /** which slip each one took */
  slots: Record<string, number>;
  heat: Heat;
  offer: string[];
  used: string[];
  seen: string[];
  /** `fate`: where the reels stop, for an order left to them; `dance`: they dance it, `show`: a turn of another game he picked (`all`: everyone) */
  order: { id?: string; own?: string; dance?: string; show?: Put; all?: true; nums: number[]; fate?: number[] } | null;
  /** they've danced this one */
  danced?: boolean;
  /** how the turn of another game came out, with what was drawn (draw/pack.ts); and whoever pays for it has been told */
  played?: (KingPlayed & { art?: string }) | null;
  paid?: boolean;
  /** what has been drawn tonight: not again */
  words?: string[];
  /** who's done with this order without doing it */
  settled: string[];
  revolt: { id: string; wins: boolean } | null;
  last: string | null;
  crowns: Record<string, number>;
  calls: Record<string, number>;
  revolts: { won: number; lost: number };
  /** a penalty stamp was up when this was kept: it isn't given twice */
  owed: boolean;
};

const byId = new Map(COMMANDS.map((c) => [c.id, c]));

/** 国王游戏 on one phone: it goes round for the slips, lies in the middle for the crown, and the king gets it for the order. */
export function KingsGame({ onBack }: { onBack: () => void }) {
  return (
    <Resume<Kept> game="king" version={2}>
      {(saved) => (
        <AtCourt>{(heads) => <KingGame onBack={onBack} saved={saved} heads={heads} />}</AtCourt>
      )}
    </Resume>
  );
}

/** How many are playing, at a table that started without names: it can take one more, or one less. */
type Heads = { more?: () => void; fewer?: () => void };

/** Nobody's a number at court: 1号, 2号… go by what they wear, here and in the tally (in the language it was started in: the tally counts by name). */
function AtCourt({ children }: { children: (heads: Heads | null) => ReactNode }) {
  const store = useStore();
  const { players, lang, fillSeats } = store;
  const [said] = useState(lang);
  const named = useMemo(() => byHat(players, said), [players, said]);
  const last = players.filter(unnamed).at(-1);
  const { minPlayers, maxPlayers } = GAME_BY_ID.king;
  // (谁来了, #1986, gives the site's list `setCount` in place of `removePlayer`: whichever is there, so neither has to wait for the other)
  const list = store as unknown as { setCount?: (n: number) => void; removePlayer?: (id: string) => void };
  const oneLess = () => last && (list.setCount ? list.setCount(players.length - 1) : list.removePlayer?.(last.id));
  const heads = last ? { more: players.length < maxPlayers ? () => fillSeats(players.length + 1) : undefined, fewer: players.length > minPlayers ? oneLess : undefined } : null;
  return <PlayersAs players={named}>{children(heads)}</PlayersAs>;
}

function KingGame({ onBack, saved, heads }: { onBack: () => void; saved: Kept | null; heads: Heads | null }) {
  const { players, lang, sound, family } = useStore();
  const pen = usePenaltyText();
  const penalty = usePenalty();
  const zh = lang === "zh";
  // it lies on the table while they drum and while an order's carried out: it stays lit
  useWakeLock(true);
  const ids = useMemo(() => players.map((p) => p.id), [players]);
  const n = ids.length;
  const nameOf = (id: string | null | undefined) => players.find((p) => p.id === id)?.name ?? "";
  const colors = useMemo(() => colorsHere(players), [players]);
  const guests = useMemo(() => {
    const wears = dress(players);
    const marks = letters(players);
    return players.map((p) => ({ id: p.id, name: p.name, color: colors[p.id], wear: wears[p.id], letter: marks[p.id] }));
  }, [players, colors]);

  const [g, setG] = useState<Kept>(() => {
    if (saved) {
      // whatever was in the air when it was left comes to rest
      const phase: Phase = saved.phase === "crown" ? "order" : saved.phase === "cheer" || saved.phase === "toss" || saved.phase === "judge" ? "call" : saved.phase;
      const s = { ...saved, phase };
      if (phase === "order" && !s.offer.length) Object.assign(s, offers(s, n));
      return s;
    }
    return {
      phase: "draw",
      round: 1,
      deal: 0,
      hand: dealHand(ids, {}),
      queue: ids,
      slots: {},
      heat: 2,
      offer: [],
      used: [],
      seen: [],
      order: null,
      settled: [],
      revolt: null,
      last: null,
      crowns: {},
      calls: {},
      revolts: { won: 0, lost: 0 },
      owed: false,
    };
  });
  const patch = useCallback((p: Partial<Kept> | ((g: Kept) => Partial<Kept>)) => setG((g) => ({ ...g, ...(typeof p === "function" ? p(g) : p) })), []);
  // someone sat down, or got up, before the first slip was pulled: dealt again for whoever's here
  const here = ids.join(" ");
  const [dealt, setDealt] = useState(here);
  if (dealt !== here) {
    setDealt(here);
    const still = (t: Record<string, number>) => Object.fromEntries(Object.entries(t).filter(([id]) => ids.includes(id)));
    patch((g) => {
      const from = Math.max(0, ids.indexOf(g.queue[0]));
      const crowns = still(g.crowns);
      return { hand: dealHand(ids, crowns), queue: ids.map((_, i) => ids[(from + i) % n]), slots: {}, crowns, calls: still(g.calls) };
    });
  }
  const [played, setPlayed] = useState(!!saved);
  useKeepProgress<Kept>({ ...g, owed: !!penalty.call }, played);

  const king = kingOf(g.hand);
  const heat: Heat = family ? 1 : g.heat;
  const court = useRef<CourtRef>(null);
  const [dock, setDock] = useState<HTMLDivElement | null>(null);
  const inDock = (buttons: ReactNode) => (dock ? createPortal(buttons, dock) : null);

  /* ——— pulling a slip ——— */
  const turn = Object.keys(g.slots).length;
  const current = g.queue[Math.min(turn, n - 1)];
  const next = g.queue[turn + 1];
  const [out, setOut] = useState<number | null>(null);
  const [up, setUp] = useState(false);
  const [seen, setSeen] = useState(false);
  const passing = useRef(false);
  // looked at: its face was up long enough to read
  useEffect(() => {
    if (!up) return;
    const id = window.setTimeout(() => setSeen(true), 420);
    return () => window.clearTimeout(id);
  }, [up]);
  const pass = () => {
    if (out === null || passing.current) return;
    passing.current = true;
    const slot = out;
    const id = current;
    court.current?.handOver(id, () => {
      passing.current = false;
      setOut(null);
      setSeen(false);
      setUp(false);
      patch((g) => {
        const slots = { ...g.slots, [id]: slot };
        return { slots, phase: Object.keys(slots).length >= n ? "drum" : "draw" };
      });
    });
  };

  /* ——— the crown ——— */
  const drumming = useDrumming(g.phase === "drum", () => patch({ phase: "crown" }));
  const crowned = () =>
    patch((g) => {
      if (g.phase !== "crown") return {};
      const k = kingOf(g.hand)!;
      return { phase: "order", crowns: { ...g.crowns, [k]: (g.crowns[k] ?? 0) + 1 }, ...offers({ ...g, heat }, n) };
    });

  /* ——— the order ——— */
  const give = (o: Given) => {
    const id = "id" in o ? o.id : "dance" in o ? `dn-${o.dance}` : undefined;
    if (id) meet(id);
    const everyone = "id" in o ? !!byId.get(o.id)?.all : "own" in o ? false : !!o.all;
    const nums = everyone ? ids.map((_, i) => i + 1) : o.nums;
    const reels = "id" in o ? byId.get(o.id)?.fate?.reels : undefined;
    const fate = reels?.map((reel) => Math.floor(Math.random() * reel.length));
    patch((g) => {
      const calls = { ...g.calls };
      for (const x of everyone ? [] : nums) {
        const id = holderOf(g.hand, x);
        if (id) calls[id] = (calls[id] ?? 0) + 1;
      }
      return { phase: "call", order: { ...o, nums, ...(everyone ? { all: true as const } : {}), ...(fate ? { fate } : {}) }, danced: false, played: null, paid: false, calls, settled: [], revolt: null, used: id ? [...g.used, id].slice(-120) : g.used };
    });
  };
  const cmd = g.order?.id ? byId.get(g.order.id) : undefined;
  const dance = danceById(g.order?.dance);
  const all = !!g.order?.all;
  const words: T | null = g.order ? (dance ? danceText(dance, all ? "all" : g.order.nums.length) : g.order.show ? showText(g.order.show, all ? "all" : g.order.nums.length, pen.isCustom) : cmd ? (cmd.fate ? fateText(cmd.fate, g.order.fate ?? []) : commandText(cmd, pen.isCustom)) : ownText(g.order.own ?? "", g.order.nums.length)) : null;
  const seconds = words ? durationOf(words) : null;
  const called = (g.order?.nums ?? []).map((x) => ({ n: x, id: holderOf(g.hand, x)! })).filter((c) => c.id);
  const people: Named[] = all ? [] : called.map((c) => ({ n: c.n, name: nameOf(c.id), color: colors[c.id] }));
  const [found, setFound] = useState(false);
  const [camera, keepsake] = useKeep(court);
  const fate = useMemo(() => (cmd?.fate ? { tease: { zh: cmd.zh, en: cmd.en }, reels: cmd.fate.reels, at: cmd.fate.reels.map((_, i) => g.order?.fate?.[i] ?? 0) } : undefined), [cmd, g.order]);
  const [told, tell] = useTold(`${g.deal}`, fate, found, false);
  useEffect(() => {
    if (g.phase === "order" || g.phase === "draw") setFound(false);
  }, [g.phase]);
  const still = called.filter((c, i) => !g.settled.includes(c.id) && called.findIndex((x) => x.id === c.id) === i);

  // a turn of 你画我猜 or 猜歌名: its own screen is up instead of the court, behind the curtain and back (play/)
  const play = g.order?.show ? showPlay(g.order.show, all ? "all" : g.order.nums.length) : cmd?.play;
  const [lent, setLent] = useState<{ called: string[]; who: string[]; rec?: string } | null>(null);
  const lastLent = useRef(lent);
  if (lent) lastLent.current = lent;
  const one = useOne(play?.game);
  const swap = useSwap(!!lent, one.ready);
  const upFor = called.map((c) => c.id).filter((id) => !g.settled.includes(id));
  const who = play && !one.lost ? crew(play, upFor, ids, all ? "all" : called.length) : null;
  const goPlay = () => {
    if (!play || !who) return;
    setLent({ called: upFor, who, rec: play.game === "tune" ? (play.rec ?? recordFor(zh ? "zh" : "en", new Date(), Math.random)) : undefined });
    patch({ played: null, paid: false });
  };
  const playOff = (r: NonNullable<Kept["played"]>) => {
    patch((g) => ({ played: r, words: r.word ? [...(g.words ?? []), r.word.zh].slice(-200) : g.words }));
    setLent(null);
  };
  const over = play && swap.back ? (g.played ?? null) : null;
  const ink = useMemo(() => unpack(g.played?.art ?? ""), [g.played?.art]);
  const Names = (x: readonly string[]) => x.map((id, i) => <span key={id}>{i > 0 && (zh ? "、" : " & ")}<b style={{ color: colors[id] }}>{nameOf(id)}</b></span>);
  const ended = over && play ? outcome({ play, over, called: called.map((c) => c.id), king, all, lang, custom: pen.isCustom, name: Names }) : null;
  // (once a game has settled it, only whoever the order now has something for is still on the hook)
  const left = ended ? still.filter((c) => ended.owes.includes(c.id)) : still;
  // 一起跳: its stage is over the court (`up`), or getting ready behind it
  const [showing, setShowing] = useState(false);
  const [take, setTake] = useState(0);
  // (the moves have been taught: once more is straight to the music)
  const [taught, setTaught] = useState("");
  const dancing = showing && g.phase === "call" && !!dance;
  const [lost, setLost] = useState(false);
  const danceOff = (how: "done" | "lost") => {
    setLost(how === "lost");
    setShowing(false);
    setTake((n) => n + 1);
    patch({ danced: true });
  };

  const nextRound = () => {
    setOut(null);
    setSeen(false);
    setUp(false);
    setPlayed(true);
    patch((g) => {
      const k = kingOf(g.hand);
      const from = Math.max(0, ids.indexOf(k ?? ids[0]));
      return { phase: "draw", round: g.round + 1, deal: g.deal + 1, hand: dealHand(ids, g.crowns), queue: ids.map((_, i) => ids[(from + i) % n]), slots: {}, order: null, offer: [], settled: [], revolt: null, last: k };
    });
  };
  const again = () => {
    setOut(null);
    setSeen(false);
    setUp(false);
    passing.current = false;
    patch((g) => ({ phase: "draw", deal: g.deal + 1, hand: dealHand(ids, g.crowns), slots: {}, order: null, offer: [], settled: [], revolt: null }));
  };

  /* ——— someone won't ——— */
  const settle = (id: string) => patch((g) => ({ phase: "call", settled: [...g.settled, id] }));
  const pay = (id: string) => penalty.show({ who: [nameOf(id)], kind: "sip", note: zh ? "抗旨不遵" : "Defied the king" }, () => settle(id));
  const revolt = (id: string) => patch({ phase: "toss", revolt: { id, wins: Math.random() < 0.5 } });
  // whoever it lands on drinks up on the stamp, in their own colour
  const paying = penalty.call ? players.filter((p) => penalty.call!.who.includes(p.name)) : [];
  const gulp = pen.isCustom ? "wow" : "drink";
  useEffect(() => {
    if (g.phase === "judge") for (const id of [king, ...called.map((c) => c.id)]) warm(seatArt(bodyOf(colors[id!]), gulp));
    // (once, as it's asked who won't)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g.phase]);
  // how it came out is read first; then whoever pays for it is told
  useEffect(() => {
    if (!over || !play || g.paid) return;
    const { pays, king: kings } = due(play, over);
    const bill = pays.length ? pays : kings && king ? [king] : [];
    if (!bill.length) return;
    for (const id of bill) warm(seatArt(bodyOf(colors[id]), gulp));
    const id = window.setTimeout(() => {
      patch({ paid: true });
      penalty.show({ who: bill.map(nameOf), kind: (pays.length ? play.pay : play.king) === 2 ? "two" : "sip", note: !pays.length ? (zh ? "国王输了" : "The king lost his bet") : play.game === "draw" ? (zh ? "没人猜中" : "Nobody guessed it") : zh ? "抢歌名输了" : "Lost the race" });
    }, 1700);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!over, g.paid]);
  const tossed = () => {
    const r = g.revolt;
    if (!r || g.phase !== "toss") return;
    penalty.show({ who: [nameOf(r.wins ? king : r.id)], kind: "two", note: r.wins ? (zh ? "造反成功" : "Overthrown") : zh ? "造反失败" : "The revolt failed" }, () => {
      patch((g) => ({ revolts: { won: g.revolts.won + (r.wins ? 1 : 0), lost: g.revolts.lost + (r.wins ? 0 : 1) } }));
      settle(r.id);
    });
  };

  const show: Show =
    g.phase === "draw"
      ? { at: "cup", turn: current, has: Object.keys(g.slots), total: n + 1, gone: Object.values(g.slots), key: `${g.deal}` }
      : g.phase === "drum"
        ? { at: "guess" }
        : g.phase === "crown"
          ? { at: "crown", king: king! }
          : g.phase === "order"
            ? { at: "order", king: king! }
            : g.phase === "toss" && g.revolt
              ? { at: "toss", king: king!, rebel: g.revolt.id, wins: g.revolt.wins }
              : g.phase === "cheer"
                ? { at: "cheer", king: king! }
                : { at: "call", king: king!, called, ...(all ? { all } : {}), ...(dance && g.danced ? { danced: true } : {}), ...(ended && !over!.off ? { won: ended.glad } : {}) };
  const onDone = (at: Show["at"]) => {
    const next = { crown: crowned, call: () => setFound(true), toss: tossed, cheer: nextRound }[at as "crown"];
    // (with motion reduced the stage jumps to the end: still time to read who it is)
    const still = reduced() ? { crown: 1600, toss: 1600, cheer: 700 }[at as "crown"] : 0;
    if (still) window.setTimeout(next, still);
    else next?.();
  };

  /* ——— what's said at the top ——— */
  const Name = ({ id }: { id: string | null | undefined }) => <b style={{ color: colors[id ?? ""] }}>{nameOf(id)}</b>;
  const self = !!king && called.some((c) => c.id === king);
  // the words wait for the crown: it says when it has come down, on whom or for whom
  const [landed, setLanded] = useState(false);
  useEffect(() => setLanded(false), [g.phase]);
  let say: ReactNode;
  let hint: ReactNode = null;
  let sayKey: string = g.phase;
  if (g.phase === "draw") {
    sayKey = `draw-${turn}-${out === null ? "in" : "out"}`;
    if (out === null) {
      say = zh ? <><Name id={current} />，拔一支签</> : <><Name id={current} />, pull a stick</>;
      hint = zh ? "捏住一支往上拔，只有你能看" : "Pinch one and pull up. Your eyes only.";
    } else {
      say = up ? (zh ? "记住它" : "Remember it") : zh ? "别让人看见" : "Show nobody";
      hint = up ? (zh ? "松手就藏起来" : "Let go to hide it") : zh ? "按住签可以再看" : "Hold the stick to look again";
    }
  } else if (g.phase === "drum") {
    say = zh ? "谁是国王？" : "Who's the king?";
    hint = zh ? "手机放桌子中间，大家一起敲屏幕" : "Phone in the middle. Everyone, drum on the screen";
  } else if (g.phase === "crown") {
    sayKey = landed ? "king" : "wait";
    if (landed) say = zh ? (g.last === king ? <><Name id={king} /> 连任国王！</> : <><Name id={king} /> 是国王！</>) : g.last === king ? <><Name id={king} /> is king again!</> : <><Name id={king} /> is king!</>;
    else say = zh ? "谁是国王？" : "Who's the king?";
  } else if (g.phase === "order") {
    say = zh ? <><Name id={king} />，下旨吧</> : <>Your order, <Name id={king} />?</>;
    hint = zh ? "手机给国王，挑一道，点号，盖章" : "Hand the king the phone: pick, call numbers, seal";
  } else if (g.phase === "call") {
    sayKey = found ? (dance && g.danced ? "danced" : "found") : "hunt";
    if (dance && g.danced && found) {
      say = lost ? NO_STAGE.say[lang] : zh ? "跳得怎么样？" : "How was that?";
      hint = lost ? NO_STAGE.hint[lang] : zh ? "算不算数，国王说了算" : "The king says if it counts";
    } else if (ended && found) {
      sayKey = "played";
      say = ended.say;
      hint = ended.hint;
    } else if (all && play) say = found ? (zh ? "人人有份！" : "Everyone's in!") : zh ? "全体竖起耳朵！" : "Everyone, ears up!";
    else if (all) say = found ? (zh ? "跟着国王跳！" : "Follow the king!") : zh ? "全体起立！" : "Everyone up!";
    else if (!found) say = zh ? `谁是 ${called.map((c) => c.n).join("、")} 号？` : called.length > 1 ? `Who are ${called.map((c) => c.n).join(" and ")}?` : `Who's No. ${called[0]?.n}?`;
    else if (self) say = zh ? "国王点到了自己！" : "The king's own number!";
    else say = <>{[...new Set(called.map((c) => c.id))].map((id, i) => <span key={id}>{i > 0 && (zh ? "、" : " & ")}<Name id={id} /></span>)}{zh ? "，接旨！" : ", you're up!"}</>;
    if (dance && found && !g.danced && left.length) hint = zh ? "手机立起来，让大家都看得见" : "Prop me up where everyone can see";
    if (play && found && !ended && one.lost) hint = zh ? "没网，这一出打不开，换个玩法吧" : "No connection, so this one won't open";
    else if (play && found && !ended && who) hint = play.game === "tune" ? (zh ? "手机放中间，听出来就拍" : "Phone in the middle. Know it? Slap!") : zh ? <>手机准备给 <Name id={upFor[0]} /></> : <>Get ready to pass me to <Name id={upFor[0]} /></>;
  } else if (g.phase === "judge") {
    say = zh ? "谁不做？" : "Who won't?";
  } else if (g.phase === "toss" && landed) {
    sayKey = "won";
    say = g.revolt?.wins ? (zh ? "造反成功！" : "Overthrown!") : zh ? "造反失败！" : "The revolt failed!";
    hint = zh ? <><Name id={g.revolt?.wins ? king : g.revolt?.id} />{pen.isCustom ? " 受罚两次" : " 喝两口"}</> : <><Name id={g.revolt?.wins ? king : g.revolt?.id} />{pen.isCustom ? " takes it twice" : " takes two sips"}</>;
  } else if (g.phase === "toss") {
    say = zh ? <><Name id={g.revolt?.id} /> 造反！</> : <><Name id={g.revolt?.id} /> revolts!</>;
    hint = zh ? "皇冠落在谁头上，谁就赢" : "Whoever the crown lands on wins";
  } else say = zh ? "遵旨！" : "As you wish!";

  // each moment starts at its top (a small phone may have scrolled down to the last one's buttons)
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    page.current?.closest(".game-body")?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }, [g.phase, swap.away]);
  // (another game has the screen: this one's page steps aside, and is as it was when it's back)
  useLayoutEffect(() => {
    page.current?.closest(".game-screen")?.toggleAttribute("data-away", swap.away);
  }, [swap.away]);

  /* ——— at the foot of the edict: a clock, or once more ——— */
  const clock = seconds !== null && told ? <OrderClock seconds={seconds} lang={lang} /> : undefined;
  const foot = dance ? (
    g.danced && g.phase === "call" && left.length > 0 && <DanceAgain lang={lang} onClick={() => setShowing(true)} />
  ) : !play ? (
    clock
  ) : ended ? (
    <Played lang={lang} word={over!.word} ink={ink} off={over!.off} onAgain={g.phase === "call" && who ? goPlay : undefined}>
      {left.length > 0 && clock}
    </Played>
  ) : undefined;
  const on = lastLent.current;
  const person = (id: string) => players.find((p) => p.id === id)!;

  const calm = reduced();
  const top = most(g.crowns);
  const hit = most(g.calls);
  const join = (x: string[]) => x.map(nameOf).join(zh ? "、" : ", ");

  return (
    <>
    <GameShell
      title={UI.gameKing}
      rules={<Rules custom={pen.isCustom} zh={zh} phone />}
      onBack={onBack}
      penalty={penalty.call}
      onPenaltyDone={penalty.done}
      figure={paying.length ? <Drinkers colors={paying.map((p) => bodyOf(colors[p.id]))} mood={gulp} /> : undefined}
      status={{ kind: "round", current: g.round }}
      right={g.phase !== "crown" && g.phase !== "toss" && g.phase !== "cheer" ? { icon: RefreshCw, label: zh ? "重新发签" : "Deal again", onClick: again } : undefined}
      recap={
        top.n > 0 && (
          <ul className="kg-recap">
            <li>{zh ? `戴皇冠最多：${join(top.ids)}，${top.n} 次` : `Most crowned: ${join(top.ids)}, ${top.n}×`}</li>
            {hit.n > 0 && <li>{zh ? `被点名最多：${join(hit.ids)}，${hit.n} 次` : `Called the most: ${join(hit.ids)}, ${hit.n}×`}</li>}
            {g.revolts.won + g.revolts.lost > 0 && <li>{zh ? `造反 ${g.revolts.won + g.revolts.lost} 次，成功 ${g.revolts.won} 次` : `Revolts: ${g.revolts.won + g.revolts.lost}, ${g.revolts.won} successful`}</li>}
          </ul>
        )
      }
      actions={<div className="kg-dock" ref={setDock} />}
    >
      <div className={`kg is-${g.phase}`} ref={page}>
        <div className="kg-says" aria-live="polite">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div key={sayKey} initial={calm ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={calm ? { opacity: 0 } : { opacity: 0, y: -12 }} transition={{ type: "spring", duration: 0.42, bounce: sayKey === "king" ? 0.42 : 0.12 }}>
              <Say className={`kg-say${sayKey === "king" || sayKey === "won" || sayKey === "played" ? " is-big" : ""}`}>{say}</Say>
              {hint && <p className={dance || play ? "kg-hint is-dance" : "kg-hint"}>{hint}</p>}
            </motion.div>
          </AnimatePresence>
          {g.phase === "draw" && out === null && (
            <p className="kg-count" role="img" aria-label={zh ? `第 ${turn + 1} 个，共 ${n} 个人` : `${turn + 1} of ${n}`}>
              {g.queue.map((id, i) => (
                <i key={id} className={i < turn ? "is-done" : i === turn ? "is-now" : ""} style={{ "--who": colors[id] } as CSSProperties} />
              ))}
            </p>
          )}
          {camera(g.phase === "call" && told && words && king ? { words, from: cmd?.from, people, king: { id: king, name: nameOf(king) }, guests, called, all, glad: ended && !over!.off ? ended.glad : undefined, drawing: over?.word && ink?.length ? { ink, word: over.word } : undefined } : null)}
        </div>

        <Court
          ref={court}
          guests={guests}
          show={show}
          open={g.phase === "draw" && out === null}
          mark={g.phase === "draw" ? (g.hand.holds[current] ?? null) : null}
          drums={g.phase === "drum"}
          sound={sound}
          asleep={dancing}
          away={swap.away}
          onOut={(slot) => {
            setPlayed(true);
            setSeen(false);
            setOut(slot);
          }}
          onFace={setUp}
          onDone={onDone}
          onDrum={drumming.hit}
          onCue={(c) => (c === "land" || c === "catch") && setLanded(true)}
          label={zh ? "国王的大殿" : "The king's court"}
        />

        {g.phase === "order" && (
          <Choose
            offer={g.offer.map((id) => byId.get(id)!).filter(Boolean).map((c) => ({ id: c.id, text: commandText(c, pen.isCustom), people: c.people, heat: c.heat, toy: c.toy, from: c.from, fate: !!c.fate, dance: c.dance, play: c.play, all: c.all }))}
            count={n}
            heat={heat}
            lang={lang}
            hotter={!family}
            onHeat={(h) => patch((g) => ({ heat: h, ...offers({ ...g, heat: h }, n) }))}
            onMore={() => patch((g) => offers({ ...g, heat }, n))}
            onGive={give}
            dock={inDock}
          />
        )}
        {(g.phase === "call" || g.phase === "cheer") && words && (
          <Edict lang={lang} sealed slam={!found} still={!found} say={plainWords(fate && !told ? fate.tease : words, lang, g.order!.nums, found ? people : [])} foot={foot} from={cmd?.from} over={fate ? <FateMark lang={lang} /> : dance ? <DanceMark lang={lang} /> : play && <PlayMark game={play.game} lang={lang} />} size={fate && plainWords(words, lang, g.order!.nums)}>
            {fate ? <FateWords fate={fate} words={words} lang={lang} nums={g.order!.nums} who={found ? people : []} found={found} told={told} quiet={!sound} onTold={tell} /> : <OrderWords text={words} lang={lang} nums={g.order!.nums} who={found ? people : []} />}
          </Edict>
        )}
        {g.phase === "judge" && (
          <motion.div className="kg-panel" initial={calm ? { opacity: 0 } : { opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", duration: 0.45, bounce: 0.12 }}>
            <ul className="kg-judge">
              {left.map((c) => (
                <li key={c.id}>
                  <Name id={c.id} />
                  <button type="button" className="btn btn-quiet" onClick={() => pay(c.id)}>
                    <GlassWater size={18} aria-hidden="true" />
                    {zh ? "认罚" : "Pay up"}
                  </button>
                  {c.id !== king && (
                    <button type="button" className="btn kg-revolt" onClick={() => revolt(c.id)}>
                      <Flag size={18} aria-hidden="true" />
                      {zh ? "造反" : "Revolt"}
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <p className="kg-tip">{pen.line({ zh: "造反就抛皇冠：赢了国王喝两口，输了自己喝两口。", en: "Revolt and the crown is tossed: win and the king takes two sips, lose and it's two for you." }, { zh: "造反就抛皇冠：赢了国王受罚两次，输了自己受罚两次。", en: "Revolt and the crown is tossed: win and the king takes the penalty twice, lose and it's twice for you." })}</p>
          </motion.div>
        )}
      </div>

      {g.phase === "draw" &&
        inDock(
          out === null ? (
            <>
              {heads && turn === 0 && <Headcount key="heads" n={n} zh={zh} {...heads} />}
              <button key="pull" type="button" className="btn btn-quiet btn-lg" onClick={() => court.current?.pull()}>
                {zh ? "帮我拔一支" : "Pull one for me"}
              </button>
            </>
          ) : (
            <>
              <HoldButton key="look" primary={!seen} label={seen ? (zh ? "按住再看一眼" : "Hold to look again") : zh ? "按住看签" : "Hold to look"} onHold={(on) => court.current?.peek(on)}>
                <Eye size={20} aria-hidden="true" />
                {seen ? (zh ? "再看" : "Look") : zh ? "按住看签" : "Hold to look"}
              </HoldButton>
              {seen && (
                <button key="pass" type="button" className="btn btn-primary btn-lg kg-wide" onClick={pass}>
                  {next ? (zh ? `记住了，传给${/^[\x20-\x7e]/.test(nameOf(next)) ? " " : ""}${nameOf(next)}` : `Got it. Pass to ${nameOf(next)}`) : zh ? "记住了，放桌子中间" : "Got it. Put me in the middle"}
                  <ArrowRight size={20} aria-hidden="true" />
                  <Tick />
                </button>
              )}
            </>
          ),
        )}
      {g.phase === "drum" &&
        inDock(
          <button key="drum" type="button" className="btn btn-primary btn-lg kg-drumbtn" onPointerDown={(e) => { e.preventDefault(); court.current?.drum(); }} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && !e.repeat && court.current?.drum()}>
            <Drum size={22} aria-hidden="true" />
            {zh ? "敲！" : "Drum!"}
            <Tick />
          </button>,
        )}
      {(g.phase === "call" || g.phase === "cheer") &&
        inDock(
          <>
            {left.length > 0 && (
              <button key="no" type="button" className="btn btn-quiet btn-lg" onClick={() => patch({ phase: "judge" })} disabled={!told || g.phase === "cheer"}>
                <ThumbsDown size={19} aria-hidden="true" />
                {zh ? "有人不做" : "Refused"}
              </button>
            )}
            {dance && !g.danced && left.length > 0 ? (
              <button key="go" type="button" className="btn btn-primary btn-lg kg-wide" onClick={() => setShowing(true)} disabled={!told}>
                <Music size={21} aria-hidden="true" />
                {zh ? "开跳！" : "Dance!"}
                <Tick />
              </button>
            ) : play && !g.played && who ? (
              <button key="go" type="button" className="btn btn-primary btn-lg kg-wide" onClick={goPlay} disabled={!told || !one.ready}>
                {play.game === "draw" ? <Palette size={21} aria-hidden="true" /> : <Zap size={21} aria-hidden="true" />}
                {play.game === "draw" ? (zh ? "开画！" : "Draw!") : zh ? "开抢！" : "Go!"}
                <Tick />
              </button>
            ) : (
              <button key="yes" type="button" className="btn btn-primary btn-lg kg-wide" onClick={() => (left.length ? patch({ phase: "cheer" }) : nextRound())} disabled={!told || g.phase === "cheer"}>
                {left.length ? (zh ? "做到了，下一轮" : "Done. Next round") : zh ? "下一轮" : "Next round"}
              </button>
            )}
          </>,
        )}
      {g.phase === "judge" &&
        inDock(
          <button key="back" type="button" className="btn btn-quiet btn-lg" onClick={() => patch({ phase: "call" })}>
            {zh ? "都做，返回" : "They'll do it. Back"}
          </button>,
        )}
      {keepsake}
      {dance && g.phase === "call" && (dancing || (found && !g.danced && left.length > 0)) && (
        <DanceAct key={`${g.deal}:${take}`} dance={dance.id} who={castOf(left, { all, king, guests, name: nameOf })} lang={lang} sound by={zh ? `国王 ${nameOf(king)} 有旨` : `By order of King ${nameOf(king)}`} open={dancing} quick={taught === `${g.deal}`} onStep={(step) => step === "dance" && setTaught(`${g.deal}`)} onClose={danceOff} />
      )}
    </GameShell>
    {play && swap.away && on && play.game === "draw" && one.draw && (
      <one.draw
        painter={person(on.called[0])}
        guessers={on.who.filter((id) => id !== on.called[0]).map(person)}
        had={g.words ?? []}
        onDone={(r) => playOff({ ...drawn(play, on.called, r.got ? [r.got] : []), word: { zh: r.word.zh, en: r.word.en }, art: pack(r.ink) })}
        onStop={() => playOff({ win: [], lose: [], off: true })}
      />
    )}
    {play && swap.away && on?.rec && isList(on.rec) && play.game === "tune" && one.tune && (
      <one.tune
        people={on.who.map(person)}
        rec={on.rec}
        onWrong={(name, then) => penalty.show({ who: [name], kind: "sip", note: zh ? "猜歌名：抢答错了" : "Name That Tune: wrong answer" }, then)}
        onDone={(r) => playOff(raced(on.who, r.scores, { all, named: r.named }))}
        onStop={() => playOff({ win: [], lose: [], off: true })}
      />
    )}
    {play && <Curtain at={swap.cloth} game={play.game} going={swap.going} lang={lang} who={on && castLine({ game: play.game, who: on.who, lead: on.called[0], only: play.only, all, lang, name: nameOf })} />}
    </>
  );
}

/** 几个人: one more little character walks in, or one goes. */
function Headcount({ n, zh, more, fewer }: Heads & { n: number; zh: boolean }) {
  const tap = (go?: () => void) => () => {
    haptic(6);
    go?.();
  };
  return (
    <div className="kg-heads" role="group" aria-label={zh ? "几个人玩" : "How many are playing"}>
      <button type="button" onClick={tap(fewer)} disabled={!fewer} aria-label={zh ? "少一个人" : "One less"}>
        <Minus size={20} aria-hidden="true" />
        <Tick />
      </button>
      <span aria-live="polite">{zh ? `${n} 个人` : `${n} people`}</span>
      <button type="button" onClick={tap(more)} disabled={!more} aria-label={zh ? "多一个人" : "One more"}>
        <Plus size={20} aria-hidden="true" />
        <Tick />
      </button>
    </div>
  );
}

/** Three new orders for this table, and the ones just seen remembered. */
function offers(g: Pick<Kept, "heat" | "used" | "seen">, n: number) {
  const offer = offerThree(g.heat, Math.min(3, n), [...g.used, ...g.seen], Math.random, seasonOf(Date.now()), metBefore()).map((c) => c.id);
  // (a night's worth: what a king passed over doesn't come back a few rounds later)
  return { offer, seen: [...g.seen, ...offer].slice(-240) };
}
