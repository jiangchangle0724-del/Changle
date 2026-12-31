/**
 * 抢票 (Steve, 12-31: 厕所牌可以被别的玩家抢): two people, one bathroom pass. Both have a finger ready; on the word
 * 抢 the faster hand has the pass and the other one pays, and whoever can't wait for the word has lost.
 *
 * It looks the same everywhere: a half each, lit in their own colour, and the pass on the line between them.
 * On one phone it lies between the two, so the far half is upside down, and this file keeps the time
 * (`useSoloSnatch`). Online the room does (shared/engine/games/rogue.ts): the two have their own phones,
 * their own half the near and larger one, everybody else looks on, and the big screen has them side by
 * side (online/games/rogueSnatchNet.tsx).
 */
import { X } from "lucide-react";
import { motion } from "motion/react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AV_COLORS } from "../account/Avatar";
import { SNATCH_MS, tenseFor } from "../data/rogue13";
import type { Lang } from "../i18n";
import { haptic, sfx } from "../lib/sfx";
import type { SnatchEnd } from "../shared/protocol";
import { usePenaltyText, useStore, type Player } from "../store";
import { ROGUE_ART, seatArt, warm, type Mood } from "./rogueArt";
import { hostSays } from "./rogueHost";
import "../styles/rogue-snatch.css";

export type Fighter = { id: string; name: string; color: number };
/**
 * "dare": will its holder take them on (online)? "ready": each says so with a tap (one phone); "wait": for the
 * word; "go": the word; "done": whose it is.
 */
export type SnatchStep = "dare" | "ready" | "wait" | "go" | "done";
export type SnatchNow = {
  /** who has the pass, and who is after it */
  holder: Fighter;
  taker: Fighter;
  step: SnatchStep;
  /** who has said they are ready */
  ready?: string[];
  /** ms after the word, for whoever has slapped */
  slaps: Record<string, number>;
  won?: string;
  why?: SnatchEnd;
};

/** The pictures it needs, before it needs them. */
export function warmSnatch(colors: number[]) {
  warm(PASS);
  for (const c of colors) for (const m of ["idle", "wow", "cheer", "tipsy"] as Mood[]) warm(seatArt(c, m));
}
const PASS = `${ROGUE_ART}/pass.webp`;

/** ms as seconds, to the thousandth: a hand is that close to another. */
const secs = (ms: number) => (ms / 1000).toFixed(3);
/** About how many times its own height a word is wide: it is set as large as its half allows. (The Latin letters are Unbounded's, and those are broad.) */
const wide = (s: string) => [...s].reduce((n, ch) => n + (ch.codePointAt(0)! > 0x2e7f ? 1 : /[A-Z]/.test(ch) ? 0.98 : /[ .!'’:ilj]/.test(ch) ? 0.38 : /[mw]/.test(ch) ? 1.05 : 0.74), 0);

/** What a half says: a word to be read at arm's length, and a line under it. `you`: to the person whose half it is; else about them. */
function wordsOf(now: SnatchNow, who: Fighter, you: boolean, zh: boolean, custom: boolean): { word: string; line?: string } {
  const { holder, taker, step, slaps, won, why } = now;
  const has = who.id === holder.id;
  const other = has ? taker : holder;
  const t = (a: string, b: string) => (zh ? a : b);
  if (step === "dare") {
    if (has) return you ? { word: t("有人抢票！", "Pass fight!"), line: t(`${taker.name} 要抢你的 WC 票`, `${taker.name} is after your bathroom pass`) } : { word: t("接不接？", "Well?"), line: t("不接，票就归对面", "No answer and the pass is gone") };
    return you ? { word: t("等他接招", "Waiting"), line: t(`${holder.name} 不接，票就归你`, `No answer from ${holder.name} and it's yours`) } : { word: t("抢票！", "Hand it over!"), line: t(`要抢 ${holder.name} 的 WC 票`, `is after ${holder.name}'s bathroom pass`) };
  }
  if (step === "ready") {
    if (now.ready?.includes(who.id)) return { word: t("好了", "Ready"), line: t(`等 ${other.name} 也按一下`, `Waiting for ${other.name}`) };
    return { word: t("准备好就按", "Tap when ready"), line: has ? t("守住你的 WC 票", "Keep your bathroom pass") : t(`抢 ${holder.name} 的 WC 票`, `Take ${holder.name}'s bathroom pass`) };
  }
  if (step === "done") {
    const pays = you ? (custom ? t("你受罚", "You pay") : t("你喝一口", "You drink")) : custom ? t("受罚", "pays") : t("喝一口", "drinks");
    const ms = slaps[who.id];
    if (why === "nobody") return has ? { word: you ? t("票还是你的", "Still yours") : t("票还在", "Still theirs"), line: t("谁都没按", "Nobody slapped") } : { word: t("没抢成", "No fight"), line: t("谁都没按", "Nobody slapped") };
    if (won === who.id) return { word: has ? t("守住了！", "Kept it!") : t("抢到了！", "Got it!"), line: ms !== undefined ? t(`${secs(ms)} 秒`, `${secs(ms)} seconds`) : why === "given" ? t("对面没接招", "No fight") : undefined };
    if (why === "given") return { word: t("票没了", "It's gone"), line: t("没接招，不用罚", "No fight, no penalty") };
    if (why === "early") return { word: t("抢跑了", "Too early"), line: pays };
    const late = ms !== undefined && slaps[other.id] !== undefined ? ms - slaps[other.id] : null;
    return { word: late === null ? t("没按到", "Too slow") : t(`慢了 ${secs(late)} 秒`, `${secs(late)}s late`), line: pays };
  }
  if (slaps[who.id] !== undefined) return { word: secs(slaps[who.id]), line: t("秒", "seconds") };
  if (step === "wait") return { word: t("等", "Wait"), line: you ? t("喊“抢”再按，早了算输", "Too early and you lose") : undefined };
  return { word: t("抢！", "GO!") };
}

/** On its side (a phone turned over, a computer) there is more room beside than above: the two are side by side. */
const SIDEWAYS = "(orientation: landscape)";
const useSideways = () =>
  useSyncExternalStore(
    (f) => {
      const m = window.matchMedia(SIDEWAYS);
      m.addEventListener("change", f);
      return () => m.removeEventListener("change", f);
    },
    () => window.matchMedia(SIDEWAYS).matches,
    () => false,
  );

const moodOf = (now: SnatchNow, id: string, sober: boolean): Mood => {
  if (now.step === "done") return now.why === "nobody" ? "idle" : now.won === id ? "cheer" : now.why === "given" || sober ? "wow" : "tipsy";
  if (now.slaps[id] !== undefined || now.ready?.includes(id)) return "cheer";
  return now.step === "go" || now.step === "dare" ? "wow" : "idle";
};

export function Snatch({
  now,
  way,
  me,
  hands = [],
  onHand,
  buttons,
  clock,
  tip,
  onClose,
  closeWord,
}: {
  now: SnatchNow;
  /** one phone between the two; one of the two's own phone; somebody looking on; the big screen */
  way: "between" | "mine" | "watch" | "tv";
  /** whose phone this is ("mine") */
  me?: string;
  /** whose half is there to be slapped on this screen */
  hands?: string[];
  onHand?: (id: string) => void;
  /** what the near half can press besides itself (take them on, or let them have it) */
  buttons?: ReactNode;
  /** how long there is to answer, on the line between the two */
  clock?: ReactNode;
  /** how to hold the phone, before they begin */
  tip?: ReactNode;
  onClose?: () => void;
  closeWord?: string;
}) {
  const { lang } = useStore();
  const custom = usePenaltyText().isCustom;
  const zh = lang === "zh";
  const sideways = useSideways() || way === "tv";
  // where a hand has just come down
  const [hits, setHits] = useState<{ k: number; x: number; y: number }[]>([]);
  // (the one who came for it is at the near end, unless this is its holder's own phone; on the big screen they come from the left)
  const near = way === "mine" && me === now.holder.id ? now.holder : now.taker;
  const far = near === now.taker ? now.holder : now.taker;
  const half = (who: Fighter, end: "near" | "far") => {
    const you = way === "between" || (way === "mine" && end === "near");
    const { word, line } = wordsOf(now, who, you, zh, custom);
    // (the smaller half of the two has no room for a line while the pass lies over its edge)
    const small = way === "mine" && end === "far" && now.step !== "done";
    const can = hands.includes(who.id);
    const state = now.step === "done" ? (now.why === "nobody" ? "" : now.won === who.id ? "is-won" : "is-lost") : now.slaps[who.id] !== undefined || now.ready?.includes(who.id) ? "is-in" : "";
    const inner = (
      <span className="rgf-in">
        <span className="rgf-say" key={word}>
          {/* (a wide ！ would push the word off its middle) */}
          <strong style={{ "--wide": wide(word.replace("！", "!")).toFixed(2) } as CSSProperties}>{word.replace("！", "!")}</strong>
          {line && !small && <span>{line}</span>}
        </span>
        <span className="rgf-who">
          <img key={moodOf(now, who.id, custom)} className="rgf-body" src={seatArt(who.color, moodOf(now, who.id, custom))} alt="" draggable={false} />
          {now.step === "done" && now.won === who.id && <img className="rgf-prize" src={PASS} alt="" draggable={false} />}
          <b>{way === "mine" && end === "near" ? (zh ? "你" : "You") : who.name}</b>
        </span>
        {end === "near" && buttons && <span className="rgf-ask">{buttons}</span>}
      </span>
    );
    return (
      <div className={`rgf-half is-${end} ${state}`} style={{ "--tc": AV_COLORS[who.color] } as CSSProperties}>
        {inner}
        {/* (a race: it counts the moment the finger lands; a click with no finger behind it is a keyboard's) */}
        {can && (
          <button
            type="button"
            className="rgf-hand"
            aria-label={`${who.name}: ${word}`}
            onPointerDown={(e) => {
              setHits((h) => [...h.slice(-3), { k: e.timeStamp + e.pointerId, x: e.clientX, y: e.clientY }]);
              onHand?.(who.id);
            }}
            onClick={(e) => e.detail === 0 && onHand?.(who.id)}
          />
        )}
      </div>
    );
  };
  const screen = (
    <motion.div exit={{ opacity: 0, transition: { duration: 0.18 } }} className={`rgf is-${way} is-${now.step} ${sideways ? "is-side" : ""}`} data-to={now.step === "done" && now.won ? (now.won === near.id ? "near" : "far") : undefined} role="dialog" aria-modal="true" aria-label={zh ? "抢 WC 票" : "Pass fight"} lang={lang}>
      {half(far, "far")}
      {half(near, "near")}
      <span className="rgf-line" aria-hidden="true">
        <img className="rgf-pass" src={PASS} alt="" draggable={false} />
        {clock}
      </span>
      {hits.map((h) => (
        <i key={h.k} className="rgf-hit" style={{ left: h.x, top: h.y }} onAnimationEnd={() => setHits((all) => all.filter((x) => x.k !== h.k))} aria-hidden="true" />
      ))}
      {tip && <p className="rgf-tip">{tip}</p>}
      {onClose && (
        <button type="button" className="rgf-close" onClick={onClose} aria-label={closeWord}>
          <X size={22} strokeWidth={2.6} aria-hidden="true" />
        </button>
      )}
    </motion.div>
  );
  // (a phone on its side holds a game to a column: this is over all of it, like the stamp. The big screen has a stage of its own)
  return way === "tv" ? screen : createPortal(screen, document.body);
}

/* ---------------- how it sounds ---------------- */

/**
 * The fight, out loud, on a screen that is to be heard: `hits` for the drums and the hands (both duellists' phones,
 * or the big screen), `voice` for the host (one of them).
 */
export function useSnatchSound(now: SnatchNow | null, { hits, voice, lang, custom }: { hits: boolean; voice: boolean; lang: Lang; custom: boolean }) {
  const step = now?.step ?? null;
  const on = useRef({ hits, voice });
  on.current = { hits, voice };
  const table = { lang, custom };
  // somebody is after it
  const began = !!now;
  useEffect(() => {
    if (!began) return;
    if (on.current.hits) sfx.versus(0.9);
    if (on.current.voice) hostSays("duel", table, 0.3);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [began]);
  useEffect(() => {
    if (step === "wait") {
      // (a heart that never changes its beat gives nothing away; a phone's own loudspeaker has no use for so low a sound, so a clock goes with it)
      let n = 0;
      const beat = () => {
        if (!on.current.hits) return;
        sfx.heartbeat(0.9);
        sfx.clock(n++ % 2 === 1);
      };
      beat();
      const id = window.setInterval(beat, 820);
      return () => window.clearInterval(id);
    }
    if (step === "go") {
      if (on.current.hits) sfx.gong("small", 1.2);
      if (on.current.voice) hostSays("go", table);
    }
    if (step === "done" && now) {
      const taken = now.won === now.taker.id;
      if (on.current.hits) {
        if (now.why === "early") sfx.wrong();
        else if (now.why === "nobody") sfx.sadTrombone(0.6);
        else window.setTimeout(() => sfx.cheer(1.2, 0.8), 160);
      }
      if (on.current.voice) hostSays(now.why === "early" ? "early" : taken ? "stolen" : "kept", table, now.why === "early" ? 0.1 : 0.3);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);
}

/* ---------------- one phone between the two of them ---------------- */

/** Taps that come right behind the one that said "ready" are the same finger's. */
const SETTLE_MS = 450;
/** For this long after the first hand the other one still counts: how much slower was it? */
const LATE_MS = 1100;
/** The end waits for hands that are still slapping to stop, or the penalty that comes next would be tapped away unseen. */
const STILL_MS = 600;

export type SnatchResult = { taker: Player; holder: Player; winner: Player; loser: Player; why: SnatchEnd };
type Solo = SnatchNow & { who: { taker: Player; holder: Player } };

/** 抢票 kept by the one phone: `start` puts it on the table, `screen` is what to show, `onEnd` comes once everyone has seen whose the pass is. */
export function useSoloSnatch(colorOf: (id: string) => number, onEnd: (r: SnatchResult) => void) {
  const { lang, sound } = useStore();
  const custom = usePenaltyText().isCustom;
  const zh = lang === "zh";
  const [now, setNow] = useState<Solo | null>(null);
  // (two fingers can land in the same frame: the second has to find what the first one did)
  const at = useRef<{ now: Solo | null; since: number; tap: number }>({ now: null, since: 0, tap: 0 }).current;
  const put = useCallback(
    (next: Solo | null) => {
      if (next?.step !== at.now?.step) at.since = performance.now();
      at.now = next;
      setNow(next);
    },
    [at],
  );
  const end = useRef(onEnd);
  end.current = onEnd;
  useSnatchSound(now, { hits: sound, voice: sound, lang, custom });

  const start = (taker: Player, holder: Player) => {
    const f = (p: Player): Fighter => ({ id: p.id, name: p.name, color: colorOf(p.id) });
    haptic([20, 30, 40]);
    put({ who: { taker, holder }, taker: f(taker), holder: f(holder), step: "ready", ready: [], slaps: {} });
  };
  const cancel = useCallback(() => put(null), [put]);
  const over = useCallback(() => {
    const n = at.now;
    if (n?.step !== "done") return;
    put(null);
    const { taker, holder } = n.who;
    const taken = n.won === taker.id;
    end.current({ taker, holder, winner: taken ? taker : holder, loser: taken ? holder : taker, why: n.why! });
  }, [at, put]);

  // the word comes when it comes, nobody is waited for for ever, and the end is there for everyone to see
  const step = now?.step;
  useEffect(() => {
    if (step !== "wait" && step !== "go" && step !== "done") return;
    let id = window.setTimeout(
      function next() {
        const n = at.now;
        if (n?.step !== step) return;
        if (step === "wait") {
          haptic([40]);
          put({ ...n, step: "go" });
        } else if (step === "go") put({ ...n, step: "done", won: n.holder.id, why: "nobody" });
        else if (performance.now() - at.tap < STILL_MS) id = window.setTimeout(next, STILL_MS);
        else over();
      },
      step === "wait" ? tenseFor(Math.random()) : step === "go" ? SNATCH_MS.slap : SNATCH_MS.won,
    );
    return () => window.clearTimeout(id);
  }, [step, at, put, over]);

  const press = (id: string) => {
    const n = at.now;
    if (!n) return;
    const gone = performance.now() - at.since;
    at.tap = performance.now();
    if (n.step === "ready") {
      if (n.ready!.includes(id)) return;
      haptic(12);
      if (sound) sfx.pop();
      const ready = [...n.ready!, id];
      put(ready.length < 2 ? { ...n, ready } : { ...n, ready: undefined, step: "wait" });
    } else if (n.step === "wait") {
      if (gone < SETTLE_MS) return;
      haptic(120);
      put({ ...n, step: "done", won: id === n.taker.id ? n.holder.id : n.taker.id, why: "early" });
    } else if (n.step === "go") {
      // (one clock for both hands here: the first to land has it)
      haptic([14, 20, 30]);
      if (sound) sfx.slam(1.1);
      put({ ...n, slaps: { [id]: gone }, step: "done", won: id, why: "slow" });
    } else if (n.step === "done" && n.why === "slow" && n.slaps[id] === undefined && gone < LATE_MS) put({ ...n, slaps: { ...n.slaps, [id]: n.slaps[n.won!] + gone } });
  };

  const screen = now && (
    <Snatch
      now={now}
      way="between"
      hands={[now.taker.id, now.holder.id]}
      onHand={press}
      tip={now.step === "ready" ? (zh ? "手机放两个人中间，一人一半" : "Phone between the two of you, half each") : undefined}
      onClose={now.step === "ready" ? cancel : undefined}
      closeWord={zh ? "不抢了" : "Never mind"}
    />
  );
  return { on: !!now, start, cancel, screen };
}
