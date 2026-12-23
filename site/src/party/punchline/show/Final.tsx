import { Check, Minus } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { confetti } from "../../../lib/confetti";
import { gsap } from "../../../lib/anim";
import { art } from "../../../lib/art";
import { haptic, sfx } from "../../../lib/sfx";
import { afterTap, Tick } from "../../../lib/tick";
import type { PunchMatch } from "../../../shared/protocol";
import { FINAL_BEATS, finalSortAt, presentBeats, readMs } from "../../../shared/punchline";
import { countUp, cue, usePhaseTimeline, type Timeline } from "./clock";
import { Call, PopIn } from "./Duel";
import { fitBoth, roomy, TRY, underGap, underSize, type Box } from "./fit";
import { plain } from "./words";
import { lower, raise } from "./hands";
import { Bubble, Gloss, Glove, joined, Letters, pic, ROWS, called, type StageProps, type Tx } from "./pieces";
import { onlyName, TurnCall, TurnClock, turnAt } from "./Turn";
import { say } from "./voice";

/**
 * The last word: one prompt, everybody's answer, all on the screen at once as stripes of color. Each one
 * is large while it is read, then they stand level. As the votes come in a stripe grows with every
 * hand; then they line up by them, and the three best show who wrote them.
 */
type FinalProps = StageProps & { m: PunchMatch; tx: Tx; box: Box; canvas: RefObject<HTMLCanvasElement | null> };

/**
 * One stripe: where it is, how tall, how much of its height is kept for the name under the words (`by`), or how
 * far that name has moved in beside them (`side`, 0 to 1: across a TV there is the width for it),
 * whether it is down to a single line (`mini`, 0 to 1), and whether its words are set for the place it
 * came in (`set`, 0 to 1: five short lines that were large on their own are two long ones in a thin stripe).
 */
type Stripe = { y: number; h: number; by: number; side: number; mini: number; set: number };
/** An answer as it is set: the room it takes, and how to set it so. `under`: what it says in the other language, how much taller that makes it, how wide it is, and where each of the two stands. */
type Block = { w: number; h: number; lines: number; css: Partial<CSSStyleDeclaration>; under?: { h: number; w: number; up: number; down: number; type: number; max: number } };
/** (`end`: kept free at the right, for the votes) */
type Plan = { w: number; h: number; top: number; bottom: number; lean: number; pad: number; /** kept free above and below the words of a stripe */ air: number; left: number; end: number; votes: number; byH: number; tv: boolean; blocks: Block[]; placed: (Block | null)[]; level: number[] };

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
/** The words are set at the largest they are ever shown, and scaled down from there (Duel.tsx). */
const GROW = 1.7;
/** The width a name takes beside the words: across a TV (the best one's is set larger), on a phone on its side. */
const BESIDE = { tv: 480, best: 620, phone: 250 };

export function Final({ v, m, who, now, sound, voice = false, tx, mode, me, lang, onVote, tally, box, canvas }: FinalProps) {
  const root = useRef<HTMLDivElement>(null);
  const plan = useRef<Plan | null>(null);
  const tv = mode === "tv";
  /** a phone on its side: every stripe is a line, the best one too */
  const desk = !tv && roomy(box);
  const low = !tv && !desk && box.w > box.h * 1.15;
  const n = m.answers.length;
  const shown = v.phase === "result";
  const counts = m.answers.map((a) => a.votes ?? 0);
  const most = Math.max(0, ...counts);
  /** the stripes from the top once the votes are in: most first, the first one shown first on a tie */
  const rank = range(n).sort((a, b) => counts[b] - counts[a] || a - b);
  /** how many share the most votes: each of them is the best one, with a crown and as much of the screen */
  const tied = most ? counts.filter((c) => c === most).length : 1;
  /** how many of the best show their writer's face; the rest are a line each (everybody is, when more tie for first than there is room for) */
  const named = tied > (low ? 1 : tv ? n : 4) ? 0 : Math.max(low ? 1 : 3, tied);

  /** How tall each stands once they have lined up: the best has half the screen, two come after it, the rest are a line each. */
  const lineup = (area: number) => {
    if (!named) return range(n).map(() => area / n);
    const rest = Math.max(0, n - named);
    const small = low ? Math.min(27, (area * 0.6) / Math.max(1, rest)) : tv ? 50 : 27;
    const up = Math.min(named, n);
    const best = Math.min(tied, up);
    const other = tied > 1 ? 0.62 : 0.54;
    const share = (area - rest * small) / (best + (up - best) * other);
    return range(n).map((i) => {
      const pos = rank.indexOf(i);
      return pos >= named ? small : pos < best ? share : share * other;
    });
  };
  /** Whose name is set larger: the best one's (both, when a phone has two; more of them haven't the room). */
  const grand = (i: number) => !low && rank.indexOf(i) < tied && (tied === 1 || (tied === 2 && !tv));
  /** Whether a writer's name comes in beside their words (there is the width for it), or under them. (With the other language there too, nothing goes under on a TV: the words would have to be small.) */
  const besideWords = (i: number) => low || (tv && (!grand(i) || !!m.answers[i].gloss));
  const beside = (i: number) => (tv ? (grand(i) ? BESIDE.best : BESIDE.tv) : BESIDE.phone);
  const underWords = (i: number, byH: number) => (besideWords(i) ? 0 : byH * (grand(i) ? 1.6 : rank.indexOf(i) < tied ? 1.2 : 1));

  /** Put stripe `i` where its numbers say. */
  const draw = (i: number) => {
    const el = root.current?.querySelector<HTMLElement>(`.pn-row[data-slot="${i}"]`);
    const p = plan.current;
    const s = stripes.current[i];
    if (!el || !p) return;
    el.style.transform = `translate3d(0, ${(s.y - p.lean).toFixed(2)}px, 0)`;
    el.style.height = `${Math.max(0, s.h + 2 * p.lean).toFixed(2)}px`;
    const text = el.querySelector<HTMLElement>(".pn-row-text");
    const by = el.querySelector<HTMLElement>(".pn-row-by");
    const placed = p.placed[i];
    const b = placed && s.set > 0.5 ? placed : p.blocks[i];
    const words = text?.firstElementChild as HTMLElement | null;
    const line = words?.nextElementSibling as HTMLElement | null | undefined;
    const as = b === placed ? "placed" : "level";
    if (words && words.dataset.set !== as) {
      words.dataset.set = as;
      Object.assign(words.style, b.css);
      if (line) Object.assign(line.style, b.under ? { fontSize: `${b.under.type}px`, maxWidth: `${b.under.max}px` } : { fontSize: "", maxWidth: "" });
    }
    const room = Math.max(1, s.h - s.by - p.air);
    const wide = p.w - p.left - p.pad - p.end - s.side * beside(i);
    // (the line in the other language is there while the two of them are about as large as they were set, and goes in a stripe too thin for both)
    const alone = Math.min(1, wide / b.w, room / b.h);
    const both = b.under ? Math.min(1, wide / Math.max(b.w, b.under.w), room / (b.h + b.under.h)) : alone;
    const share = b.under ? Math.min(1, Math.max(0, (both * (b === placed ? 1 : GROW) - 0.8) / 0.08)) : 0;
    const k = Math.max(0.2 / GROW, alone + (both - alone) * share);
    const tall = b.h + (b.under?.h ?? 0) * share;
    if (words) words.style.top = b.under ? `${(-b.under.up * share).toFixed(2)}px` : "";
    if (line) {
      line.style.top = `${(b.under?.down ?? 0).toFixed(2)}px`;
      line.style.setProperty("--here", share.toFixed(3));
    }
    // the words and the name under them, together in the middle of the stripe
    const mid = p.left + wide / 2;
    const cy = p.lean + (s.h - s.by) / 2;
    if (text) {
      text.style.transform = `translate3d(${mid.toFixed(2)}px, ${cy.toFixed(2)}px, 0) scale(${k.toFixed(4)})`;
      // (the words blink while their lines are broken anew)
      text.style.opacity = String((1 - s.mini) * (placed && placed.lines !== p.blocks[i].lines ? Math.abs(1 - 2 * s.set) : 1));
    }
    const mini = el.querySelector<HTMLElement>(".pn-mini");
    if (mini) {
      mini.style.opacity = String(s.mini);
      mini.style.transform = `translate3d(0, ${(p.lean + s.h / 2).toFixed(2)}px, 0)`;
    }
    if (by) by.style.transform = s.side ? `translate3d(${(p.left + wide + beside(i) / 2).toFixed(2)}px, ${(p.lean + s.h / 2).toFixed(2)}px, 0)` : `translate3d(${mid.toFixed(2)}px, ${(cy + (tall * k) / 2 + s.by * 0.56).toFixed(2)}px, 0)`;
    const end = el.querySelector<HTMLElement>(".pn-row-end");
    if (end) {
      const kn = Math.min(1, s.h / (tv ? 74 : 40));
      end.style.transform = `translate3d(${(p.w - p.pad * 0.8).toFixed(2)}px, ${(p.lean + s.h / 2).toFixed(2)}px, 0) scale(${Math.max(0.4, kn).toFixed(3)})`;
      end.style.opacity = String(1 - s.mini);
    }
  };
  const stripes = useRef<Stripe[]>([]);
  if (stripes.current.length !== n) stripes.current = range(n).map((i) => stripe(() => draw(i)));
  const drawAll = () => range(n).forEach(draw);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || !box.ready) return;
    const { w, h } = box;
    const bubble = el.querySelector<HTMLElement>(".pn-bubble");
    const ask = el.querySelector<HTMLElement>(".pn-ask");
    const wide = w > h * 1.15;
    const pad = tv ? 70 : 16;
    const lean = tv ? 13 : low ? 2 : 6;
    // (the big screen's votes are faces, and only come in at the end: till then the words have the whole width)
    // (开口说: but for the clock of whoever is on)
    const votes = tv ? 330 : 62;
    const clock = tv && m.turn !== undefined && v.phase === "present" ? 190 : 0;
    const end = tv && !shown ? clock : votes;
    if (ask) {
      ask.style.fontSize = "";
      ask.style.width = "auto";
      ask.style.whiteSpace = "";
      ask.style.maxWidth = `${tv ? 1080 : w - 64}px`;
      const main = plain(ask.textContent ?? "");
      ask.style.fontSize = `${tv ? (main.length > 40 ? 40 : 54) : desk ? 34 : wide ? 20 : main.length > 34 ? 17 : 21}px`;
    }
    const bubbleTop = tv ? 22 : box.top + (wide ? 0 : 2);
    if (bubble) bubble.style.top = `${bubbleTop}px`;
    const top = bubbleTop + (bubble?.offsetHeight ?? 0) + (tv ? 30 : 22);
    const bottom = tv ? h : box.bottom;
    const area = bottom - top;
    const texts = range(n).map((i) => el.querySelector<HTMLElement>(`.pn-row[data-slot="${i}"] .pn-row-text > span`)!);
    const glosses = range(n).map((i) => el.querySelector<HTMLElement>(`.pn-row[data-slot="${i}"] .pn-gloss`));
    // (the shared phone's minus buttons stand at the left edge)
    const left = tally && !shown ? 42 : pad;
    const roomW = w - left - pad - (tv ? clock : votes);
    /** whether what they say in the other language has its place under each (many long answers on a small phone leave none) */
    let both = glosses.some(Boolean);
    // (two lines of type in a stripe need less air around them: across a TV that is all the difference)
    const gap = tv ? (both ? 14 : 22) : 11;
    const air = tv && both ? 8 : pad * 0.3;
    const under = (i: number, size: number) => (both && glosses[i] ? glosses[i].offsetHeight + underGap(size, tv) : 0);
    /** How tall they all are together at `size`, tried at one size in a box to match (fit.ts). */
    const tall = (size: number) => {
      const k = size / TRY;
      // (all written, then all read: one layout a try, not one an answer)
      for (const t of texts) t.style.maxWidth = `${roomW / k}px`;
      if (both) for (const l of glosses) if (l) l.style.fontSize = `${underSize(size, tv)}px`;
      return texts.reduce((sum, t, i) => sum + t.offsetHeight * k + under(i, size) + gap, 0);
    };
    for (const l of glosses) if (l) l.style.maxWidth = `${roomW}px`;
    // the same size of type for everybody: as large as lets them all in
    const min = tv ? 26 : 14;
    texts.forEach((t) => {
      Object.assign(t.style, { width: "max-content", whiteSpace: "", overflowWrap: "", display: "", webkitLineClamp: "", fontSize: `${TRY}px` });
      t.style.setProperty("text-wrap", "wrap");
    });
    const largest = () => {
      let lo = min;
      let hi = tv ? 92 : desk ? 72 : 44;
      for (let i = 0; i < 9 && hi - lo > 0.5; i++) {
        const mid = (lo + hi) / 2;
        if (tall(mid) <= area) lo = mid;
        else hi = mid;
      }
      return Math.floor(lo * 2) / 2;
    };
    let size = largest();
    if (both && size < (tv ? 34 : 15)) {
      both = false;
      size = largest();
    }
    // (eight long ones on a small phone: each is cut to its share; the host has read them out whole)
    const lines = tall(size) > area ? Math.max(1, Math.floor((area / n - gap) / (size * 1.24))) : 0;
    texts.forEach((t) => {
      Object.assign(t.style, { maxWidth: `${roomW}px`, fontSize: `${size}px`, ...(lines ? { display: "-webkit-box", webkitLineClamp: String(lines) } : {}) });
      t.style.removeProperty("text-wrap");
    });
    if (both) for (const l of glosses) if (l) l.style.fontSize = `${underSize(size, tv)}px`;
    const set = texts.map((t, i) => ({ w: Math.max(1, t.offsetWidth), h: Math.max(1, t.offsetHeight), under: under(i, size), gw: glosses[i]?.offsetWidth ?? 0 }));
    const used = set.reduce((a, b) => a + b.h + b.under + gap, 0);
    const level = set.map((b) => b.h + b.under + gap + Math.max(0, area - used) / n);
    const byH = tv ? 74 : 34;
    const blocks = set.map((b, i): Block => {
      const { display, webkitLineClamp } = texts[i].style;
      return { w: b.w * GROW, h: b.h * GROW, lines: linesOf(b.h, size), css: { maxWidth: "none", width: `${Math.ceil((b.w + 1) * GROW)}px`, fontSize: `${size * GROW}px`, whiteSpace: "", overflowWrap: "", display, webkitLineClamp }, under: b.under ? { h: b.under * GROW, w: b.gw * GROW, up: (b.under / 2) * GROW, down: ((b.h + underGap(size, tv)) / 2) * GROW, type: underSize(size, tv) * GROW, max: Math.ceil((roomW + 1) * GROW) } : undefined };
    });
    // the three best, set for the stripes they end up in
    const heights = shown ? lineup(area) : [];
    const placed = texts.map((t, i): Block | null => {
      if (!shown || rank.indexOf(i) >= named) return null;
      Object.assign(t.style, { maxWidth: "none", display: "", webkitLineClamp: "" });
      const wide = w - left - pad - votes - (besideWords(i) ? beside(i) : 0);
      const b = fitBoth(t, low ? null : glosses[i], wide, Math.max(12, heights[i] - underWords(i, byH) - air - (tv ? 12 : 6)), tv ? 22 : 11, tv ? 132 : desk ? 100 : 64, 0.7, tv);
      const { width, fontSize, whiteSpace, overflowWrap } = t.style;
      return { w: b.w, h: b.h, lines: linesOf(b.h, b.size), css: { maxWidth: "none", width, fontSize, whiteSpace, overflowWrap, display: "", webkitLineClamp: "" }, under: b.under ? { h: b.under, w: b.gw, up: b.up, down: b.down, type: b.type, max: Math.ceil(wide + 1) } : undefined };
    });
    texts.forEach((t, i) => {
      t.dataset.set = "level";
      Object.assign(t.style, blocks[i].css);
      const u = blocks[i].under;
      if (u) Object.assign(glosses[i]!.style, { fontSize: `${u.type}px`, maxWidth: `${u.max}px` });
    });
    plan.current = { w, h, top, bottom, lean, pad, air, left, end, votes, byH, tv, blocks, placed, level };
    el.style.setProperty("--lean", `${lean}px`);
    el.style.setProperty("--floor", `${h - bottom}px`);
    el.style.setProperty("--top", `${top}px`);
    // (how tall a stripe down to one line is: its type goes by it)
    const line = Math.min(...lineup(area));
    el.style.setProperty("--mini", `${line}px`);
    el.style.setProperty("--mini-lines", String(Math.max(1, Math.floor(line / 24))));
    // (a name swapped for the line the die gave: the stripes are where they were, with the new words in them)
    drawAll();
  }, [box, tv, n, m.prompt.zh, m.answers.map((a) => a.text).join("\n"), m.answers.map((a) => a.gloss ?? "").join("\n"), lang, v.phase, shown, !!tally]);

  /** Heights for these weights, top to bottom in this order. */
  const stack = (order: number[], heights: number[]): Partial<Stripe>[] => {
    const p = plan.current!;
    const sum = order.reduce((a, i) => a + heights[i], 0);
    const area = p.bottom - p.top;
    const out: Partial<Stripe>[] = range(n).map(() => ({}));
    let y = p.top;
    for (const i of order) {
      const h = (heights[i] / sum) * area;
      out[i] = { y, h };
      y += h;
    }
    // (the last one goes on to the bottom of the screen, under the buttons)
    return out;
  };

  usePhaseTimeline(
    (tl, q) => {
      const p = plan.current;
      if (!p) return;
      const s = stripes.current;
      const to = (at: number, dur: number, goal: Partial<Stripe>[], ease = "power3.inOut") => goal.forEach((g, i) => tl.to(s[i], { ...g, duration: dur, ease }, at));
      const put = (goal: Partial<Stripe>[]) => goal.forEach((g, i) => Object.assign(s[i], g));
      const stage = root.current!.closest(".pn-stage");
      const lit = (on: boolean, at = 0) => stage && tl.set(stage, { attr: { "data-lit": on ? "1" : "0" } }, at);
      gsap.set(q(".pn-row, .pn-top"), { clearProps: "opacity,visibility,backgroundColor" });
      range(n).forEach((i) => gsap.set(q(`.pn-row[data-slot="${i}"]`), { zIndex: i + 2 }));
      gsap.set(q(".pn-bubble, .pn-host, .pn-row-by-in, .pn-token, .pn-row-n, .pn-bit, .pn-crown, .pn-mini-crown"), { clearProps: "transform,opacity,visibility" });
      const all = range(n);
      const level = stack(all, p.level).map((g) => ({ ...g, by: 0, side: 0, mini: 0, set: 0 }));

      // the newest is the largest, the ones before make room above it
      const upTo = (i: number) =>
        stack(
          range(i + 1),
          p.level.map((h, j) => (j === i ? Math.max(h * 2.4, (p.bottom - p.top) * 0.3) : h)),
        );
      const away = all.map(() => ({ y: p.h + 60, h: 0, by: 0, side: 0, mini: 0, set: 0 }));
      /** Whether an answer is out, and what it says in the other language with it (show.css). */
      const out = (on: "0" | "1", at = 0, i?: number) => tl.set(q(i === undefined ? ".pn-row-text" : `.pn-row[data-slot="${i}"] .pn-row-text`), { attr: { "data-out": on } }, at);
      /** The prompt, in the middle of the dark room, read out; at `first` it goes up. */
      const ask = (first: number) => {
        lit(false);
        out("0");
        put(away);
        const bubble = q(".pn-bubble")[0];
        const down = p.h * 0.4 - (bubble.offsetTop + bubble.offsetHeight / 2);
        const large = Math.min(tv ? 1.4 : 1.12, (p.w - (tv ? 120 : 16)) / bubble.offsetWidth);
        tl.set(q(".pn-row, .pn-top"), { autoAlpha: 0 }, 0);
        tl.fromTo(bubble, { y: down + p.h * 0.5, scale: 0.6, rotate: -7 }, { y: down, scale: large, rotate: -1.5, duration: 0.6, ease: "back.out(1.5)" }, 0.05);
        const host = q(".pn-host");
        tl.fromTo(host, { yPercent: 120, rotate: 12 }, { yPercent: 0, rotate: 0, duration: 0.55, ease: "back.out(1.7)" }, 0.2);
        cue(tl, sound, 0.34, () => sfx.slam(0.8));
        cue(tl, voice, 0.5, () => say(lang === "zh" ? m.prompt.zh : m.prompt.en, lang));
        tl.to(host, { yPercent: 130, duration: 0.35, ease: "back.in(1.6)" }, first - 0.45);
        tl.to(bubble, { y: 0, scale: 1, rotate: 0, duration: 0.5, ease: "power4.inOut" }, first - 0.42);
        lit(true, first);
        tl.set(q(".pn-top"), { autoAlpha: 1 }, first - 0.1);
      };
      /** Answer `i` comes in under the ones before it, let out over `over` seconds. */
      const enter = (i: number, at: number, over: number) => {
        const goal = upTo(i);
        tl.set(q(`.pn-row[data-slot="${i}"]`), { autoAlpha: 1 }, at - 0.2);
        range(i + 1).forEach((j) => tl.to(s[j], { ...goal[j], duration: 0.45, ease: j === i ? "back.out(1.2)" : "power3.out" }, at - 0.2));
        tl.fromTo(q(`.pn-row[data-slot="${i}"] .pn-bit`), { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.2, ease: "back.out(2)", stagger: { amount: over } }, at);
        out("1", at + over + 0.1, i);
        cue(tl, sound, at - 0.05, () => sfx.slam(0.55));
      };

      if (v.phase === "present" && m.turn !== undefined) {
        // 开口说: one at a time, and the table says when the next one is up
        const at = m.turn ? 0.25 : turnAt(m) / 1000;
        const by = m.answers[m.turn].by;
        if (!m.turn) ask(at);
        else {
          lit(true);
          put(away);
          const before = upTo(m.turn - 1);
          range(m.turn).forEach((j) => Object.assign(s[j], before[j]));
          tl.set(q(range(n - m.turn).map((j) => `.pn-row[data-slot="${j + m.turn!}"]`).join(", ")), { autoAlpha: 0 }, 0);
        }
        enter(m.turn, at, 0.4);
        if (by) cue(tl, voice, at + 0.1, () => say(m.turn ? tx(`${who(by).name}，到你了`, `${who(by).name}, your turn`) : tx(`${who(by).name}，你先说`, `${who(by).name}, you're first`), lang));
      } else if (v.phase === "present") {
        const beats = presentBeats(
          m.prompt,
          m.answers.map((a) => a.text),
          true,
        );
        ask(beats.answersAt[0] / 1000);
        m.answers.forEach((a, i) => {
          const at = beats.answersAt[i] / 1000;
          enter(i, at, Math.min(1.3, (readMs(a.text) / 1000) * 0.7));
          cue(tl, voice, at, () => say(a.text, lang));
        });
        to(beats.end / 1000 - 0.55, 0.5, level);
      } else if (v.phase === "vote") {
        lit(true);
        out("1");
        if (m.turn === undefined) put(level);
        else {
          put(upTo(n - 1).map((g) => ({ ...g, by: 0, side: 0, mini: 0, set: 0 })));
          to(0, 0.5, level);
        }
        tl.fromTo(q(".pn-call"), { scale: 0.3, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.45, ease: "back.out(2.2)" }, 0.05);
        cue(tl, sound, 0.05, () => sfx.woodblock(1.3, 0.9));
      } else if (shown) {
        lit(true);
        out("1");
        put(level);
        reveal(tl, q, to);
      }
      drawAll();
    },
    root,
    v.phaseAt,
    now,
    [v.phase, v.phaseAt, box],
  );

  function reveal(tl: Timeline, q: (sel: string) => HTMLElement[], to: (at: number, dur: number, goal: Partial<Stripe>[], ease?: string) => void) {
    const p = plan.current!;
    const start = FINAL_BEATS.votes / 1000;
    const step = FINAL_BEATS.gap / 1000;
    if (tv) tl.fromTo(p, { end: 0 }, { end: p.votes, duration: 0.6, ease: "power3.inOut", onUpdate: drawAll }, 0.1);
    cue(tl, sound, 0, () => sfx.drumroll(start));
    // each hand makes its stripe grow
    q(".pn-row-n").forEach((el) => tl.fromTo(el, { textContent: 0 }, { textContent: 0, duration: 0.001 }, 0));
    for (let k = 1; k <= most; k++) {
      const at = start + (k - 1) * step;
      to(at, step, stack(range(n), p.level.map((h, i) => h * (1 + (1.5 * Math.min(k, counts[i])) / Math.max(1, most)))), "back.out(1.6)");
      counts.forEach((c, i) => {
        if (c < k) return;
        const num = q(`.pn-row[data-slot="${i}"] .pn-row-n`)[0];
        tl.set(num, { textContent: k }, at + 0.05);
        tl.fromTo(num, { scale: 1.5 }, { scale: 1, duration: 0.22, ease: "back.out(3)", immediateRender: false }, at + 0.05);
        tl.fromTo(q(`.pn-row[data-slot="${i}"] .pn-token[data-i="${k - 1}"]`), { scale: 0, y: 30 }, { scale: 1, y: 0, duration: 0.28, ease: "back.out(2.2)" }, at);
      });
      cue(tl, sound, at + 0.05, () => sfx.vote((k - 1) % 6));
    }
    // then they line up: the best on top with half the screen, two after it, the rest a line each
    const sortAt = finalSortAt(most) / 1000;
    const lined = stack(rank, lineup(p.bottom - p.top)).map((g, i) => ({ ...g, mini: rank.indexOf(i) >= named ? 1 : 0 }));
    const first = q(`.pn-row[data-slot="${rank[0]}"]`)[0];
    rank.forEach((i, pos) => tl.set(q(`.pn-row[data-slot="${i}"]`), { zIndex: pos + 2 }, sortAt + 0.3));
    to(sortAt, 0.75, lined, "power4.inOut");
    rank.forEach((i) => tl.to(stripes.current[i], { set: 1, duration: 0.34, ease: "none" }, sortAt + 0.2));
    if (first) tl.to(q(".pn-top"), { backgroundColor: getComputedStyle(first.querySelector(".pn-row-fill")!).backgroundColor, duration: 0.5 }, sortAt + 0.2);
    cue(tl, sound, sortAt, () => sfx.whoosh(0.5));
    // who wrote them: third, second, and the best one last
    const names = sortAt + 0.9;
    const best = rank.slice(0, Math.min(named, n)).reverse();
    best.forEach((i, k) => {
      const at = names + k * 0.65;
      if (besideWords(i)) tl.to(stripes.current[i], { side: 1, duration: 0.35, ease: "power3.out" }, at);
      else tl.to(stripes.current[i], { by: underWords(i, p.byH), duration: 0.35, ease: "power3.out" }, at);
      tl.fromTo(q(`.pn-row[data-slot="${i}"] .pn-row-by-in`), { autoAlpha: 0, scale: 0.4 }, { autoAlpha: 1, scale: 1, duration: 0.4, ease: "back.out(2)" }, at + 0.08);
      const pts = q(`.pn-row[data-slot="${i}"] .pn-row-pts i`)[0];
      if (pts) countUp(tl, pts, 0, Number(pts.dataset.n ?? 0), at + 0.1, 0.6);
      cue(tl, sound, at, () => (k === best.length - 1 ? sfx.crown() : sfx.flip()));
    });
    tl.fromTo(q(".pn-mini-by"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, names);
    if (most > 0) {
      const at = names + Math.max(0, best.length - 1) * 0.65;
      if (!best.length) cue(tl, sound, at, () => sfx.crown());
      tl.fromTo(q(".pn-crown, .pn-mini-crown"), { scale: 0, rotate: -40 }, { scale: 1, rotate: -12, duration: 0.5, ease: "back.out(2.4)" }, at + 0.15);
      tl.call(() => confetti(canvas.current, { x: 0.5, y: tv ? 0.55 : 0.5, count: tv ? 260 : 150, spread: 110, power: tv ? 28 : 18 }), [], at + 0.1);
      cue(tl, sound, at + 0.1, () => sfx.cheer(2.8));
      const top = rank.slice(0, tied).flatMap((i) => m.answers[i].by ?? []);
      cue(tl, voice, at + 0.3, () => say(tied > 3 ? tx("平手！", "It's a tie!") : joined(top.map((pid) => who(pid).name), lang), lang));
    }
  }

  const voting = v.phase === "vote" && m.canVote && !!onVote;
  const counting = v.phase === "vote" && !!tally;
  const press = (slot: number) => {
    if (!tally) {
      onVote?.(slot);
      return;
    }
    const next = raise(tally, slot);
    if (next[slot] === tally.counts[slot]) {
      haptic(4);
      return;
    }
    tally.set(next);
    sfx.vote(Math.min(5, next[slot]));
    haptic(10);
  };

  // (the stripes sit still between phases, but their type is set again whenever the room changes)
  useEffect(() => {
    if (v.phase === "vote") drawAll();
  });

  const full = m.myVotes.length >= m.maxVotes;
  return (
    <div className={`pn-final ${named ? "" : "is-level"}`} ref={root} data-phase={v.phase}>
      <div className="pn-top" style={{ ["--side" as string]: ROWS[0] } as React.CSSProperties} aria-hidden="true" />
      {m.answers.map((a, slot) => {
        const picked = m.myVotes.includes(slot);
        const mine = m.mine === slot;
        const pos = rank.indexOf(slot);
        const can = (voting && !mine && !!a.text) || counting;
        const cls = `pn-row ${picked ? "is-picked" : ""} ${full && !picked && voting ? "is-passed" : ""} ${mine && v.phase === "vote" ? "is-mine" : ""}`;
        const style = { ["--side" as string]: ROWS[slot % ROWS.length] } as React.CSSProperties;
        const inside = (
          <>
            <span className="pn-row-fill" aria-hidden="true" />
            <span className="pn-row-text" aria-hidden={can ? true : undefined}>
              <span className={a.text ? "" : "is-blank"} lang={/[\u4e00-\u9fff]/.test(a.text) ? "zh-CN" : "en"}>
                {a.text ? <Letters text={a.text} /> : tx("（交了白卷）", "(left it blank)")}
              </span>
              <Gloss text={a.gloss} />
            </span>
            {shown && (
              <span className="pn-mini" aria-hidden="true">
                <span className="pn-mini-text">{a.text || tx("（交了白卷）", "(left it blank)")}</span>
                <span className="pn-mini-by">
                  {pos < tied && most > 0 && <img className="pn-mini-crown" src={pic("crown")} alt="" width={240} height={200} draggable={false} />}
                  {onlyName(m, slot, who) ? "" : a.by === me ? tx("你", "You") : a.by ? who(a.by).name : ""}
                  <b className="tabular">+{a.points ?? 0}</b>
                  <b className="pn-mini-n tabular">{a.votes ?? 0}</b>
                </span>
              </span>
            )}
            {shown && a.by && pos < named && (
              <span className={`pn-row-by ${grand(slot) ? "is-best" : ""}`}>
                <span className="pn-row-by-in">
                  <span className="pn-row-face">
                    {who(a.by).face((tv ? 62 : low ? 26 : 30) * (grand(slot) ? 1.45 : 1))}
                    {pos < tied && most > 0 && <img className="pn-crown" src={pic("crown")} alt="" width={240} height={200} draggable={false} />}
                  </span>
                  {!onlyName(m, slot, who) && <b>{a.by === me ? tx("你", "You") : who(a.by).name}</b>}
                  <span className="pn-row-pts tabular">
                    +<i data-n={a.points ?? 0}>{a.points ?? 0}</i>
                  </span>
                </span>
              </span>
            )}
            <span className="pn-row-end">
              {v.phase === "present" && m.turn === slot ? (
                <TurnClock m={m} phaseAt={v.phaseAt} now={now} sound={sound} lang={lang} short />
              ) : shown ? (
                <>
                  {tv && !tally && (
                    <span className="pn-tokens">
                      {(a.voters ?? []).slice(0, 7).map((pid, i) => (
                        <span key={pid} className="pn-token" data-i={i}>
                          {who(pid).face(50)}
                        </span>
                      ))}
                    </span>
                  )}
                  <b className="pn-row-n tabular">{a.votes ?? 0}</b>
                </>
              ) : tally ? (
                tally.counts[slot] > 0 && <b className="pn-row-n tabular">{tally.counts[slot]}</b>
              ) : mine && v.phase === "vote" ? (
                <span className="pn-tag">{tx("你的", "Yours")}</span>
              ) : (
                picked && (
                  <PopIn>
                    <Glove size={tv ? 80 : 46} />
                  </PopIn>
                )
              )}
            </span>
          </>
        );
        return can ? (
          <button
            key={slot}
            type="button"
            className={cls}
            data-slot={slot}
            style={style}
            aria-pressed={tally ? undefined : picked}
            aria-label={tally ? tx(`${called(a)}：${tally.counts[slot]} 只手，点一下多一只`, `${called(a)}: ${tally.counts[slot]} hands. Tap for one more`) : called(a)}
            onClick={() => press(slot)}
          >
            {inside}
            <Tick />
          </button>
        ) : (
          <div key={slot} className={cls} data-slot={slot} style={style}>
            {inside}
          </div>
        );
      })}
      {counting && (
        <div className="pn-fewer">
          {m.answers.map((a, slot) => tally!.counts[slot] > 0 && <Fewer key={slot} slot={slot} root={root} label={tx(`${a.text}：少一只手`, `${a.text}: one hand fewer`)} onClick={() => tally!.set(lower(tally!, slot))} />)}
        </div>
      )}
      {v.phase === "present" && <img className="pn-host" src={art("mascot", "point")} alt="" draggable={false} />}
      <Bubble t={m.prompt} lang={lang}>
        {v.phase === "present" && m.turn !== undefined && <TurnCall m={m} phaseAt={v.phaseAt} now={now} who={who} tx={tx} />}
        {counting && !tally!.counts.some(Boolean) && <span className="pn-call is-how">{tx("每人举手选三个，点哪条加一只手", "Three hands each. Tap a line to add one")}</span>}
        {v.phase === "vote" && !tally && (
          <>
            <Call v={v} m={m} tx={tx} now={now} wide={false} />
            {voting && (
              <span className={`pn-call is-left ${full ? "is-done" : ""}`}>
                {full && <Check size={15} strokeWidth={3.4} aria-hidden="true" />}
                {tx(`选 ${m.maxVotes} 个：${m.myVotes.length}/${m.maxVotes}`, `Pick ${m.maxVotes}: ${m.myVotes.length}/${m.maxVotes}`)}
              </span>
            )}
          </>
        )}
      </Bubble>
    </div>
  );
}

/** One hand back off a stripe: a small button of its own at its left edge (a miscount). */
function Fewer({ slot, root, label, onClick }: { slot: number; root: RefObject<HTMLDivElement | null>; label: string; onClick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const row = root.current?.querySelector<HTMLElement>(`.pn-row[data-slot="${slot}"]`);
    const me = ref.current;
    if (!row || !me) return;
    const y = new DOMMatrix(getComputedStyle(row).transform).m42 + row.offsetHeight / 2;
    me.style.transform = `translate3d(0, ${y - me.offsetHeight / 2}px, 0)`;
  });
  return (
    <button ref={ref} type="button" className="pn-fewer-btn" aria-label={label} onClick={() => afterTap(onClick)}>
      <span>
        <Minus size={16} strokeWidth={3.2} aria-hidden="true" />
      </span>
      <Tick />
    </button>
  );
}

const linesOf = (h: number, size: number) => Math.max(1, Math.round(h / (size * 1.17)));

/** A stripe's numbers: a timeline setting one of them moves it (also while seeking). */
function stripe(draw: () => void): Stripe {
  const at: Stripe = { y: 0, h: 0, by: 0, side: 0, mini: 0, set: 0 };
  const it = {} as Stripe;
  for (const key of ["y", "h", "by", "side", "mini", "set"] as const)
    Object.defineProperty(it, key, {
      enumerable: true,
      get: () => at[key],
      set: (v: number) => {
        at[key] = v;
        draw();
      },
    });
  return it;
}
