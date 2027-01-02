import { Ear, Flame, MessageCircleQuestionMark, Pause, Play, RotateCcw, Zap } from "lucide-react";
import { animate, motion, useIsPresent, useMotionValue, useTransform } from "motion/react";
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode, type Ref } from "react";
import { lookOf, type Heat } from "../data/truthDare";
import type { Guest } from "../data/truthGuests";
import type { From } from "../data/truthWorld";
import type { Lang } from "../i18n";
import { durationLabel } from "../lib/duration";
import { reduced } from "../lib/motion";
import { haptic, sfx } from "../lib/sfx";
import type { Season } from "../shared/season";
import { Dumpling } from "./TruthDumpling";
import { Garland } from "./TruthFest";
import { Airmail, TruthFrom, TruthFromLine, useFolded } from "./TruthFrom";
import { Bulbs, TruthGuest, TruthGuestLine } from "./guest/TruthGuest";
import { fitLines, glued, marked, phrasesOf, unmarked } from "./truthRules";
import { truthSfx } from "./truthSound";
import "./TruthDare.css";

export type CardKind = "truth" | "dare" | "secret";

const ICONS = { truth: MessageCircleQuestionMark, dare: Zap, secret: Ear };
const NAMES = {
  truth: { zh: "真心话", en: "Truth" },
  dare: { zh: "大冒险", en: "Dare" },
  secret: { zh: "悄悄话", en: "Whisper" },
};
/** what each one asks of you, in a few words on the card itself */
const ASKS = {
  truth: { zh: "老实回答一个问题", en: "Answer one question honestly" },
  dare: { zh: "做一件小挑战", en: "Do one small challenge" },
  secret: { zh: "只有你看得到问题", en: "Only you see the question" },
};
export const kindName = (k: CardKind, lang: Lang) => NAMES[k][lang];
export function KindIcon({ kind }: { kind: CardKind }) {
  const Icon = ICONS[kind];
  return <Icon aria-hidden="true" />;
}

/** A card's own side: its color, the dumpling in a pose for it, its name and what it asks. Sized by the card, so it is the same card at any size. */
export function CardArt({ kind, lang }: { kind: CardKind; lang: Lang }) {
  return (
    <span className="td-art" data-kind={kind}>
      <span className="td-art-pic" aria-hidden="true">
        <svg viewBox="0 0 100 84" className="td-art-back">
          {kind === "dare" ? (
            // a burst behind someone leaping
            <path d="M50 2l7 17 15-11-2 19 19-3-11 15 18 6-18 7 10 16-19-4 1 19-14-13-6 18-7-18-14 13 1-19-19 4 11-16-18-7 18-6L11 24l19 3-2-19 15 11Z" />
          ) : kind === "truth" ? (
            <path d="M24 4h52a16 16 0 0 1 16 16v26a16 16 0 0 1-16 16H60L44 80l1-18H24A16 16 0 0 1 8 46V20A16 16 0 0 1 24 4Z" />
          ) : (
            <path d="M50 6a36 36 0 1 0 0 72 36 36 0 0 0 0-72Zm0 9a27 27 0 1 1 0 54 27 27 0 0 1 0-54Z" fillRule="evenodd" />
          )}
        </svg>
        <Dumpling className="td-art-me" face={kind === "dare" ? "laugh" : kind === "truth" ? "picked" : "idle"} />
      </span>
      <strong className="td-art-name">{NAMES[kind][lang]}</strong>
      <span className="td-art-ask">{ASKS[kind][lang]}</span>
    </span>
  );
}

/* ---------- the choice ---------- */

export type Slots = Partial<Record<CardKind, DOMRect>>;

/**
 * Truth or dare as two real cards. A tap picks one; `fate` (听天由命) has the light jump between them,
 * slower and slower, before it stops on the one it chose. `slots` keeps where each card lies, so the
 * card turned over next starts from there. Without `onPick` they only show what someone else is choosing.
 */
export function TruthPicks({
  lang,
  onPick,
  fate,
  onFate,
  slots,
  quiet = false,
}: {
  lang: Lang;
  onPick?: (kind: "truth" | "dare") => void;
  fate?: "truth" | "dare" | null;
  onFate?: () => void;
  slots: { current: Slots };
  /** a screen that makes no sound of its own */
  quiet?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [lit, setLit] = useState<"truth" | "dare" | null>(null);
  /** the one just tapped (online the card turns over a moment later, when the table has heard) */
  const [took, setTook] = useState<"truth" | "dare" | null>(null);
  useEffect(() => {
    if (!took) return;
    // (nothing came back: the choice is theirs again)
    const id = window.setTimeout(() => setTook(null), 4000);
    return () => window.clearTimeout(id);
  }, [took]);
  const done = useRef(onFate);
  done.current = onFate;
  const still = useRef(quiet);
  still.current = quiet;

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      for (const slot of el.querySelectorAll<HTMLElement>(".td-slot")) slots.current[slot.dataset.kind as CardKind] = slot.getBoundingClientRect();
    };
    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(el);
    return () => sizes.disconnect();
  }, [slots]);

  useEffect(() => {
    if (!fate) {
      setLit(null);
      return;
    }
    if (reduced()) {
      setLit(fate);
      const id = window.setTimeout(() => done.current?.(), 350);
      return () => window.clearTimeout(id);
    }
    // an even number of jumps, so it ends where it was always going to
    const gaps = [60, 75, 85, 95, 110, 130, 155, 190, 240, 310];
    const timers: number[] = [];
    let at = 0;
    gaps.forEach((gap, step) => {
      at += gap;
      timers.push(
        window.setTimeout(() => {
          setLit((gaps.length - 1 - step) % 2 === 0 ? fate : fate === "truth" ? "dare" : "truth");
          if (still.current) return;
          truthSfx.fate(step);
          haptic(6);
        }, at),
      );
    });
    timers.push(window.setTimeout(() => done.current?.(), at + 380));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [fate]);

  // under a finger the card leans the way it is pressed, like a card held at one corner
  const lean = (e: ReactPointerEvent<HTMLElement>) => {
    if (reduced()) return;
    const card = e.currentTarget;
    const r = card.parentElement!.getBoundingClientRect();
    card.style.setProperty("--lean-x", `${(((e.clientX - r.left) / r.width - 0.5) * 16).toFixed(1)}deg`);
    card.style.setProperty("--lean-y", `${((0.5 - (e.clientY - r.top) / r.height) * 14).toFixed(1)}deg`);
  };
  const upright = (e: ReactPointerEvent<HTMLElement>) => {
    e.currentTarget.style.removeProperty("--lean-x");
    e.currentTarget.style.removeProperty("--lean-y");
  };

  return (
    <div ref={box} className="td-picks" data-fate={fate || took ? "" : undefined} data-watch={onPick || fate ? undefined : ""}>
      {(["truth", "dare"] as const).map((k) => (
        <div key={k} className="td-slot" data-kind={k}>
          {onPick ? (
            <button
              type="button"
              className="td-card td-pick"
              data-kind={k}
              data-lit={lit === k || took === k ? "" : undefined}
              disabled={!!fate || !!took}
              onPointerDown={lean}
              onPointerMove={(e) => e.buttons && lean(e)}
              onPointerUp={upright}
              onPointerCancel={upright}
              onPointerLeave={upright}
              onClick={() => {
                setTook(k);
                haptic(12);
                onPick(k);
              }}
            >
              <CardArt kind={k} lang={lang} />
            </button>
          ) : (
            <div className="td-card td-pick" data-kind={k} data-lit={lit === k ? "" : undefined}>
              <CardArt kind={k} lang={lang} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* ---------- the card turned over ---------- */

/**
 * The words on a card, as large as the room they've got allows: read across a table. The words stay one
 * piece of text (the owner can long-press and change them, lib/copyPatch.ts), with the places a line may
 * end marked in it (truthRules.ts).
 */
export function CardWords({ text }: { text: string }) {
  return (
    <div ref={useFit(text)} className="td-words">
      <p className="prompt-text">{text}</p>
    </div>
  );
}

function useFit(text: string) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    const words = el?.firstElementChild as HTMLElement | null;
    if (!el || !words) return;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    let seen = "";
    const fit = () => {
      const room = getComputedStyle(el);
      const w = el.clientWidth - parseFloat(room.paddingLeft) - parseFloat(room.paddingRight);
      const h = el.clientHeight;
      const says = unmarked(words.textContent ?? "");
      const state = `${w}x${h} ${says}`;
      if (state === seen || !h) return;
      seen = state;
      // (the longest card on a phone on its side has a strip to stand on: a little smaller there, not over its note)
      const least = Math.round(rem * (h < 100 ? 0.75 : 0.875));
      // about eight characters to a line at the largest, so a sentence still reads as one
      let hi = Math.max(least, Math.floor(Math.min(rem * 4, w / 8)));
      words.style.maxWidth = "";
      const set = (size: number) => (words.style.fontSize = `${size}px`);
      const fits = () => words.offsetHeight <= h + 1 && words.scrollWidth <= w + 1;
      const chinese = !!phrasesOf(says);
      // (a text with spaces needs no rule of its own, and Safari with that one parts a quote from its marks: truthRules.ts QUOTED)
      words.style.wordBreak = chinese ? "" : "normal";
      if (chinese) {
        set(hi);
        const leading = (parseFloat(getComputedStyle(words).lineHeight) || hi * 1.36) / hi;
        const { size, wide } = fitLines(says, w, h, { max: hi, min: least, leading });
        words.style.maxWidth = `min(100%, ${(wide + 0.15).toFixed(2)}em)`;
        const node = words.firstChild;
        if (node && words.childNodes.length === 1) {
          node.nodeValue = marked(says, wide);
          if (glued(node.nodeValue)) words.style.wordBreak = "normal";
        }
        set(size);
        // (as good as the guess is, the browser has the last word)
        for (let s = size; !fits() && s > least; s--) set(s - 1);
        if (fits()) return;
        words.style.maxWidth = "";
        hi = size;
      }
      let lo = least;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        set(mid);
        // a long one gets smaller type before it gets a seventh line
        const lines = words.offsetHeight / (parseFloat(getComputedStyle(words).lineHeight) || mid * 1.3);
        if (fits() && (lines < 6.5 || mid <= rem * 1.5)) lo = mid;
        else hi = mid - 1;
      }
      set(lo);
      // (longer than any card of ours: one the table wrote, in its other language, on the smallest phone on its side)
      for (let s = lo; !fits() && s > rem * 0.75; s--) set(s - 1);
    };
    fit();
    const sizes = new ResizeObserver(fit);
    sizes.observe(el);
    // the owner's own words for this card may be swapped in a moment later (lib/copyPatch.ts)
    const says = new MutationObserver(fit);
    says.observe(words, { characterData: true, childList: true, subtree: true });
    void document.fonts?.ready.then(() => {
      seen = "";
      fit();
    });
    return () => {
      sizes.disconnect();
      says.disconnect();
    };
  }, [text]);
  return box;
}

/** What the buttons under the card can do to it: throw it right (done) or left (the penalty), as a finger would. */
export type CardHandle = { fling: (dir: 1 | -1) => void };

/**
 * The card, turned over: from where it lay on the table (`from`) it flies up, turns and lands filling
 * the screen, words as large as they fit. A finger can throw it: right, done; left, the penalty
 * (`onSwipe`). It follows the finger exactly, says what letting go would do, and leaves at the speed
 * it was thrown, or springs back.
 */
export function TruthCard({
  kind,
  heat,
  lang,
  from,
  text,
  who,
  note,
  tags,
  corner,
  foot,
  onSwipe,
  waits = false,
  feast,
  world,
  guest,
  heart = false,
  also,
  yes,
  no,
  ref,
  children,
}: {
  kind: CardKind;
  heat: Heat;
  /** only 走心 is being dealt: it opens softly, whatever the heat */
  heart?: boolean;
  lang: Lang;
  /** where it lay before it was turned (null: it is simply there, a game picked up again) */
  from: DOMRect | null;
  text?: string;
  /** whom it means by 左边的人 (truthRules.ts meant): their faces, and who they are */
  who?: { faces: ReactNode[]; says: string; /** (one of them holds this phone) */ me?: boolean } | null;
  note?: string;
  tags?: ReactNode;
  corner?: ReactNode;
  foot?: ReactNode;
  onSwipe?: (dir: 1 | -1) => void;
  /** online: whether it is over comes back from the table; until then a thrown card is only on its way */
  waits?: boolean;
  /** it only comes up on this feast (TruthFest.tsx) */
  feast?: Season;
  /** it comes from another country (TruthFrom.tsx): from where, over the words */
  world?: From;
  /** it's played with a piece of another game (guest/TruthGuest.tsx): which, on a stage over the words */
  guest?: Guest;
  /** (on the big screen: its name in the other language too) */
  also?: boolean;
  /** what letting go to the right and to the left would do */
  yes?: string;
  no?: string;
  ref?: Ref<CardHandle>;
  /** in place of the words (a whisper) */
  children?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const flip = useRef<HTMLDivElement>(null);
  /** on its way out it still lies over the next one for a moment: nothing on it may be pressed or thrown any more */
  const here = useIsPresent();
  const [turning, setTurning] = useState(!!from && !reduced());
  const { face, folded } = useFolded((!!world || !!guest) && !also, `${lang} ${text}`);
  const x = useMotionValue(0);
  const rotate = useTransform(x, (v) => v * 0.045);
  const y = useTransform(x, (v) => Math.abs(v) * 0.06);
  const yesOn = useTransform(x, [18, 96], [0, 1]);
  const noOn = useTransform(x, [-96, -18], [1, 0]);

  useLayoutEffect(() => {
    const el = flip.current;
    const home = box.current?.getBoundingClientRect();
    if (!turning || !from || !el || !home || !home.width) {
      setTurning(false);
      return;
    }
    const dx = from.left + from.width / 2 - (home.left + home.width / 2);
    const dy = from.top + from.height / 2 - (home.top + home.height / 2);
    const s = Math.max(0.2, from.width / home.width);
    const turn = el.animate(
      [
        { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${s}) rotateY(180deg)`, easing: "cubic-bezier(0.4, 0, 0.7, 0.6)" },
        { transform: `translate3d(${dx * 0.34}px, ${dy * 0.34 - 26}px, 0) scale(${s + (1 - s) * 0.72}) rotateY(84deg)`, offset: 0.4, easing: "cubic-bezier(0.16, 0.9, 0.3, 1)" },
        { transform: "translate3d(0, 0, 0) scale(1) rotateY(0deg)" },
      ],
      { duration: 560 },
    );
    truthSfx.turned();
    turn.onfinish = () => setTurning(false);
    return () => {
      turn.onfinish = null;
      turn.cancel();
    };
    // once, when the card arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // the moment the words can be read: the kind's own sting, and at 特辣 a jolt
  const landed = useRef(false);
  useEffect(() => {
    if (turning || landed.current) return;
    landed.current = true;
    if (!from) return;
    truthSfx.revealed(kind, lookOf(heat, heart));
    if (feast) truthSfx.feast(feast);
    if (world) truthSfx.stamped();
    const jolt = heat === 3 && !heart;
    haptic([...(jolt ? [30, 60, 30, 60, 30] : [14]), ...(world ? [jolt ? 120 : 300, 24] : [])]);
  }, [turning, from, kind, heat, heart, feast, world]);

  /* ----- a finger on it ----- */
  const touch = useRef<{ id: number; x0: number; y0: number; at: number; on: boolean; seen: { t: number; x: number }[] } | null>(null);
  const dragged = useRef(false);
  const free = useRef(true);
  const spring = useRef<ReturnType<typeof animate> | null>(null);
  // thrown, and nobody heard (the line is down online): it comes back, to be thrown again
  const [thrown, setThrown] = useState(false);
  useEffect(() => {
    if (!waits || !thrown || !here) return;
    const id = window.setTimeout(() => {
      setThrown(false);
      free.current = true;
      spring.current = animate(x, 0, { type: "spring", stiffness: 300, damping: 30 });
    }, 4000);
    return () => window.clearTimeout(id);
  }, [waits, thrown, here, x]);
  const reach = () => box.current?.clientWidth ?? 320;
  const fling = (dir: 1 | -1, velocity = 0) => {
    if (!free.current) return;
    free.current = false;
    setThrown(true);
    spring.current?.stop();
    if (reduced()) return;
    spring.current = animate(x, dir * (reach() * 1.25 + 60), { type: "spring", stiffness: 190, damping: 30, velocity: dir * Math.max(700, Math.abs(velocity)) });
    truthSfx.thrown(dir);
  };
  useImperativeHandle(ref, () => ({ fling: (dir) => fling(dir) }));
  const down = (e: ReactPointerEvent<HTMLElement>) => {
    if (!onSwipe || !here || turning || !free.current || !e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
    spring.current?.stop();
    dragged.current = false;
    touch.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, at: x.get(), on: Math.abs(x.get()) > 2, seen: [{ t: e.timeStamp, x: e.clientX }] };
  };
  const move = (e: ReactPointerEvent<HTMLElement>) => {
    const f = touch.current;
    if (!f || e.pointerId !== f.id) return;
    const dx = e.clientX - f.x0;
    if (!f.on) {
      if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(e.clientY - f.y0)) return;
      f.on = true;
      f.x0 = e.clientX;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* it still follows while the finger stays on the card */
      }
    }
    dragged.current = true;
    x.set(f.at + e.clientX - f.x0);
    f.seen.push({ t: e.timeStamp, x: e.clientX });
    while (f.seen.length > 2 && e.timeStamp - f.seen[0].t > 90) f.seen.shift();
  };
  const up = (e: ReactPointerEvent<HTMLElement>) => {
    const f = touch.current;
    if (!f || e.pointerId !== f.id) return;
    touch.current = null;
    if (!f.on || !here) return;
    const a = f.seen[0];
    const z = f.seen[f.seen.length - 1];
    // a finger that paused before lifting isn't throwing
    const v = e.type === "pointercancel" || e.timeStamp - z.t > 80 ? 0 : ((z.x - a.x) / Math.max(1, z.t - a.t)) * 1000;
    const at = x.get();
    const heading = at + v * 0.16;
    const far = Math.min(150, reach() * 0.36);
    if (e.type !== "pointercancel" && Math.abs(heading) > far && Math.sign(heading) === Math.sign(at)) {
      const dir = heading > 0 ? 1 : -1;
      fling(dir, v);
      haptic(dir > 0 ? [10, 30, 16] : 24);
      onSwipe?.(dir);
      return;
    }
    spring.current = animate(x, 0, reduced() ? { duration: 0.15 } : { type: "spring", stiffness: 420, damping: 32, velocity: v });
  };

  return (
    <motion.div ref={box} className="td-cardbox" exit={{ opacity: 0, transition: { duration: 0.12, delay: reduced() ? 0 : 0.34 } }}>
      <motion.div
        className="td-drag"
        style={{ x, y, rotate }}
        data-swipe={onSwipe ? "" : undefined}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onClickCapture={(e) => {
          if (here && !dragged.current) return;
          dragged.current = false;
          e.stopPropagation();
          e.preventDefault();
        }}
      >
        <div ref={flip} className="td-flip" data-turning={turning ? "" : undefined}>
          <article ref={face} className="td-card td-face" data-kind={kind} data-heat={heat} data-fest={feast} data-world={world ? "" : undefined} data-guest={guest?.game}>
            {feast && <Garland season={feast} />}
            {world && <Airmail />}
            {guest && <Bulbs />}
            <header className="td-face-top">
              {world && folded ? (
                <TruthFromLine from={world} lang={lang} kind={NAMES[kind][lang]} />
              ) : guest && folded ? (
                <TruthGuestLine guest={guest} lang={lang} kind={NAMES[kind][lang]} />
              ) : (
                <span className={`kind-tag ${kind}`}>
                  <KindIcon kind={kind} />
                  {NAMES[kind][lang]}
                  {heat > 1 && kind !== "secret" && (
                    <span className="td-flames" role="img" aria-label={heat === 3 ? (lang === "zh" ? "特辣" : "Extreme") : lang === "zh" ? "辣" : "Spicy"}>
                      {Array.from({ length: heat }, (_, i) => (
                        <Flame key={i} aria-hidden="true" />
                      ))}
                    </span>
                  )}
                </span>
              )}
              {tags}
              {corner}
            </header>
            {world && !folded && <TruthFrom from={world} lang={lang} also={also} />}
            {guest && !folded && <TruthGuest guest={guest} lang={lang} also={also} />}
            {children ?? <CardWords text={text ?? ""} />}
            {who && (
              <p className="td-whom" data-me={who.me ? "" : undefined}>
                <span className="td-whom-faces">
                  {who.faces.map((face, i) => (
                    <span key={i}>{face}</span>
                  ))}
                </span>
                {who.says}
              </p>
            )}
            {note && <p className="td-note">{note}</p>}
            {foot}
          </article>
          {turning && (
            <div className="td-card td-face-back" data-kind={kind} aria-hidden="true">
              <CardArt kind={kind} lang={lang} />
            </div>
          )}
        </div>
        {onSwipe && (
          <>
            <motion.span className="td-stamp is-yes" style={{ opacity: yesOn }} aria-hidden="true">
              {yes}
            </motion.span>
            <motion.span className="td-stamp is-no" style={{ opacity: noOn }} aria-hidden="true">
              {no}
            </motion.span>
          </>
        )}
      </motion.div>
    </motion.div>
  );
}

/* ---------- the countdown on the card ---------- */

/**
 * A dare that names a time ("对视 20 秒", lib/duration.ts): a fuse along the bottom of the card. It
 * waits for a tap, so they can get into position first, burns down evenly, and a tap holds it. The
 * last ten seconds tick. It counts on this phone only.
 */
export function TruthFuse({ seconds, lang }: { seconds: number; lang: Lang }) {
  const zh = lang === "zh";
  const [state, setState] = useState<"ready" | "running" | "paused" | "done">("ready");
  const [left, setLeft] = useState(seconds);
  const fill = useRef<HTMLElement>(null);
  const burn = useRef<Animation | null>(null);
  const ends = useRef(0);
  const kept = useRef(seconds);

  useEffect(() => {
    if (state !== "running") return;
    ends.current = performance.now() + kept.current * 1000;
    burn.current?.cancel();
    burn.current =
      fill.current?.animate([{ transform: `scaleX(${kept.current / seconds})` }, { transform: "scaleX(0)" }], { duration: kept.current * 1000, easing: "linear", fill: "forwards" }) ?? null;
    let said = Math.ceil(kept.current);
    const tick = () => {
      const now = Math.max(0, (ends.current - performance.now()) / 1000);
      const whole = Math.ceil(now - 0.02);
      kept.current = now;
      if (whole !== said) {
        said = whole;
        setLeft(whole);
        if (whole > 0 && whole <= 10) sfx.countdown(whole);
        if (whole <= 0) {
          sfx.timeUp();
          haptic([40, 60, 40]);
          setState("done");
        }
      }
    };
    const id = window.setInterval(tick, 100);
    return () => {
      window.clearInterval(id);
      kept.current = Math.max(0, (ends.current - performance.now()) / 1000);
      const at = kept.current / seconds;
      burn.current?.cancel();
      if (fill.current) fill.current.style.transform = `scaleX(${at})`;
    };
  }, [state, seconds]);

  const again = () => {
    kept.current = seconds;
    setLeft(seconds);
    setState("ready");
    if (fill.current) fill.current.style.transform = "";
  };
  const clock = seconds >= 60 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : String(left);
  return (
    <div className="td-fuse" data-state={state} data-late={state === "running" && left <= 10 ? "" : undefined} role="group" aria-label={zh ? "倒计时" : "Countdown"}>
      <button type="button" className="td-fuse-bar" onClick={() => (state === "done" ? again() : setState(state === "running" ? "paused" : "running"))}>
        <i ref={fill} className="td-fuse-fill" aria-hidden="true" />
        <span className="td-fuse-says">
          {state === "running" ? <Pause aria-hidden="true" /> : state === "done" ? <RotateCcw aria-hidden="true" /> : <Play aria-hidden="true" />}
          <span aria-live="polite">
            {state === "ready"
              ? zh
                ? `开始计时 ${durationLabel(seconds, "zh")}`
                : `Start ${durationLabel(seconds, "en")}`
              : state === "running"
                ? zh
                  ? "暂停"
                  : "Pause"
                : state === "paused"
                  ? zh
                    ? "继续"
                    : "Carry on"
                  : zh
                    ? "时间到！再来一次"
                    : "Time's up! Again?"}
          </span>
        </span>
        {(state === "running" || state === "paused") && <b className="tabular" aria-live="off">{clock}</b>}
      </button>
    </div>
  );
}
