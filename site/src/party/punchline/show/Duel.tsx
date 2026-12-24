import { Check, MoveVertical } from "lucide-react";
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, type PointerEvent, type ReactNode, type RefObject } from "react";
import { confetti } from "../../../lib/confetti";
import { gsap, reduced } from "../../../lib/anim";
import { haptic, sfx } from "../../../lib/sfx";
import { feelOn, type Feel } from "../../../lib/feel";
import { Tick } from "../../../lib/tick";
import type { PunchMatch } from "../../../shared/protocol";
import { forfeitBeats, HANDS_BEATS, presentBeats, readMs, RESULT_BEATS, voteAt } from "../../../shared/punchline";
import { art } from "../../../lib/art";
import { countUp, cue, dial, useCountdown, usePhaseTimeline, type Dial, type Timeline } from "./clock";
import { fit, fitBoth, roomy, type Box } from "./fit";
import { handsAt, raise, shareOf } from "./hands";
import { Bubble, Comedian, Gloss, Glove, Letters, pic, SIDES, called, type StageProps, type Tx } from "./pieces";
import { onlyName, TurnCall, TurnClock, turnAt } from "./Turn";
import { say } from "./voice";

/**
 * Two answers, and the whole screen is theirs: each has a color, and the line between them is the vote.
 * The first answer has the stage to itself while it is read; the second comes in and takes half. Every
 * vote pushes the line. A clean sweep takes the lot. On a phone held upright one is above the other;
 * on anything wide they are side by side.
 */
export type DuelProps = StageProps & { m: PunchMatch; tx: Tx; box: Box; canvas: RefObject<HTMLCanvasElement | null> };

/** An answer is set this much larger than it stands beside another, and scaled down from there: it is never blown up, so it is never soft. */
const GROW = 1.7;
/** How tall the handle on the line is (a short phone gets a smaller one), and the air between it and the words. */
const gripOf = (box: Box) => (box.h < 600 ? 44 : 52);
const CLEAR = 5;

/** What the layout works from, in the stage's own px. */
type Plan = {
  wide: boolean;
  w: number;
  h: number;
  top: number;
  bottom: number;
  /** how far the line leans */
  lean: number;
  /** under each answer: the comedian, and the votes */
  foot: number;
  act: number;
  pad: number;
  tv: boolean;
  /** which side took every vote, and the sticker's own size: it gets a place beside or under the answer */
  sweep: number;
  word: { w: number; h: number };
  /** the words, and under them what they say in the other language: how wide that is, how much taller it makes the two of them, and its size */
  text: { w: number; h: number; gw: number; under: number; type: number }[];
  /** whether there are votes to make room for on each side, and how wide the name beside the face is */
  votes: boolean[];
  names: number[];
  /** how far what stands on the line (VS, or the handle that counts hands) reaches into the halves above and below it on an upright phone, while it is there */
  grip: number;
};

export function Duel({ v, m, who, now, sound, voice = false, tx, mode, me, lang, onVote, tally, laugh = 0, box, canvas }: DuelProps) {
  const root = useRef<HTMLDivElement>(null);
  const plan = useRef<Plan | null>(null);
  /** 1 while something stands on the line; once it's gone the words take its room */
  const held = useRef({ v: 1 });
  const tv = mode === "tv";
  const wide = box.w > box.h * 1.15;
  const shown = v.phase === "result";
  const counts = m.answers.map((a) => a.votes ?? 0);
  const total = counts[0] + counts[1];
  const winner = shown && counts[0] !== counts[1] ? (counts[0] > counts[1] ? 0 : 1) : shown && m.forfeit ? m.answers.findIndex((a) => a.text) : -1;
  const loser = winner < 0 ? -1 : 1 - winner;

  /** Put everything where a share of the screen puts it. Only transforms: it runs on every frame of a vote. */
  const place = useCallback((share: number) => {
    const el = root.current;
    const p = plan.current;
    if (!el || !p) return;
    const get = (sel: string) => el.querySelector<HTMLElement>(sel);
    const move = (sel: string, x: number, y: number, k = 1) => {
      const it = get(sel);
      if (it) it.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)${k === 1 ? "" : ` scale(${k.toFixed(4)})`}`;
    };
    const { w, h, top, bottom, lean, wide } = p;
    // the line, and at the ends all the way off the screen
    const from = wide ? 0 : top;
    const span = wide ? w : bottom - top;
    let line = from + share * span;
    if (share > 0.88) line += ((share - 0.88) / 0.12) * ((wide ? 0 : h - bottom) + lean + 16);
    if (share < 0.12) line -= ((0.12 - share) / 0.12) * ((wide ? 0 : top) + lean + 16);
    const edge = p.tv ? 10 : 6;
    if (wide) {
      move(".pn-edge", line - lean - edge, 0);
      move('.pn-band[data-slot="1"]', line - lean, 0);
    } else {
      move(".pn-edge", 0, line - lean - edge);
      move('.pn-band[data-slot="1"]', 0, line - lean);
    }
    // (side by side, what is on the line sits low, between the comedians, clear of the words)
    const mid = wide ? bottom - p.foot * (p.tv ? 0.62 : 0.5) : w / 2;
    move(".pn-line", wide ? line - ((mid - h / 2) / h) * 2 * lean : mid, wide ? mid : line);
    for (const slot of [0, 1]) {
      const x0 = wide && slot ? line : 0;
      const x1 = wide && !slot ? line : w;
      const y0 = !wide && slot ? Math.max(line + lean * 0.8, top) : top;
      const y1 = !wide && !slot ? Math.min(line, bottom) : bottom;
      const rw = Math.max(1, x1 - x0);
      const rh = Math.max(1, y1 - y0);
      // how it compares with an even split
      const part = wide ? rw / (w / 2) : rh / ((bottom - top) / 2);
      // (on a phone on its side there is little height: more than half of it is the words')
      const low = wide && !p.tv ? (rh * 0.44) / p.foot : 9;
      const kf = Math.min(p.tv ? 1 : 1.2, low, Math.max(p.tv || wide ? 0.6 : 0.76, 0.45 + 0.55 * part));
      const foot = p.foot * kf;
      const t = p.text[slot];
      const roomW = rw - 2 * p.pad;
      // (no words under what stands on the line: below it they start after that)
      const grip = p.grip * held.current.v;
      const under = slot ? Math.max(0, grip - lean * 0.8) : 0;
      // (upright, a sweep's sticker goes under the answer; side by side, next to the winner)
      const word = p.sweep === slot && !wide ? p.word.h : 0;
      const roomH = Math.max(1, rh - under - foot - word - p.pad * 0.6);
      // (side by side on a phone, the handle on the line stands between the two counts)
      const clear = p.pad + (wide ? 58 : 0);
      if (p.sweep === slot) {
        if (p.tv) move(".pn-sweep", (x0 + x1) / 2 + rw * 0.25, y1 - foot * 0.56);
        else if (wide) move(".pn-sweep", slot ? x0 + clear + 62 * kf + p.word.w / 2 : x1 - clear - 62 * kf - p.word.w / 2, y1 - foot * 0.5);
        else move(".pn-sweep", w / 2, y1 - foot - word / 2 - 4);
      }
      const act = p.act * kf;
      let kt = Math.min(1, roomW / Math.max(t.w, t.gw), roomH / (t.h + t.under));
      let tx = (x0 + x1) / 2;
      let ty = y0 + under + p.pad * 0.3 + roomH / 2;
      // upright, an answer pushed into the last strip of the screen stands beside its comedian, not over them
      const aside = wide ? 0 : Math.min(1, Math.max(0, (0.86 - part) / 0.3));
      if (aside > 0) {
        const votes = p.votes[slot] ? (p.names[slot] ? 40 : 92) * kf : 0;
        const by = act + p.names[slot] * kf;
        const free = rw - by - votes - 2.4 * p.pad;
        const taken = slot ? under : grip;
        const x2 = slot ? p.pad + votes + free / 2 : x1 - p.pad - votes - free / 2;
        const tall = rh - taken - p.pad * (p.grip ? 0.35 : 0.7);
        // (above the line it is lower the further right they reach: short words would stand on it)
        const loose = Math.min(1.2 / GROW, free / t.w, tall / t.h);
        const rise = slot ? 0 : (lean * (x2 + (t.w * loose) / 2)) / w;
        const k2 = Math.min(loose, (tall - rise) / t.h);
        kt += (k2 - kt) * aside;
        tx += (x2 - tx) * aside;
        ty += (y0 + under + (rh - taken - rise) / 2 - ty) * aside;
        // (what they say in the other language stays behind: down there is room for the words and no more)
        ty += (t.under / 2) * kt * aside;
      }
      if (t.under) get(`.pn-say[data-slot="${slot}"] > .pn-gloss`)?.style.setProperty("--here", aside < 0.2 && t.type * kt > (p.tv ? 20 : 11.5) ? "1" : "0");
      move(`.pn-say[data-slot="${slot}"]`, tx, ty, Math.max(0.24 / GROW, kt));
      // the comedian stands on the line (or the floor), the votes beside
      if (p.tv) {
        // (whatever their size, both stand on the same boards)
        const cx = (x0 + x1) / 2 - (p.sweep === slot ? rw * 0.25 : 0);
        move(`.pn-act[data-slot="${slot}"]`, cx - act / 2, y1 - (p.foot - p.act) + 6 - act, kf);
        move(`.pn-votes[data-slot="${slot}"]`, cx, y1 - 62, kf);
      } else {
        const slope = wide ? 0 : (slot ? 0 : lean * 0.62);
        const ax = slot ? x1 - p.pad * 0.6 - act : x0 + p.pad * 0.6;
        move(`.pn-act[data-slot="${slot}"]`, ax, y1 - act + slope - (slot || wide ? 2 : 4), kf);
        move(`.pn-votes[data-slot="${slot}"]`, slot ? x0 + clear : x1 - clear, y1 - foot / 2 - (slot || wide ? 0 : lean * 0.5), kf);
      }
    }
  }, []);

  const split = useRef<Dial | null>(null);
  split.current ??= dial(0.5, place);

  // set the type and work out the plan: before anything moves, and again whenever the room for it changes
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || !box.ready) return;
    const bubble = el.querySelector<HTMLElement>(".pn-bubble");
    const ask = el.querySelector<HTMLElement>(".pn-ask");
    const { w, h } = box;
    const desk = !tv && roomy(box);
    const pad = tv ? 56 : 18;
    // the prompt: as large as it can be in the top fifth
    if (ask && bubble) {
      const inner = Math.min(w - (tv ? 520 : 2 * 14 + 2 * 18), tv ? 1080 : wide ? w * 0.62 : 620);
      fit(ask, inner, tv ? 150 : desk ? 90 : wide ? 46 : Math.max(50, box.h * 0.115), tv ? 34 : 15, tv ? 68 : desk ? 40 : wide ? 26 : 30, 0.8);
    }
    const bh = bubble?.offsetHeight ?? 0;
    const bubbleTop = tv ? 26 : box.top + (wide ? 0 : 4);
    if (bubble) bubble.style.top = `${bubbleTop}px`;
    const word = el.querySelector<HTMLImageElement>(".pn-word");
    // (what the table should do hangs on the bubble's edge: on a phone on its side the words start under that)
    const top = bubbleTop + bh + (tv ? 18 : wide ? (desk ? 12 : 20) : 15);
    const bottom = tv ? h : box.bottom - 6;
    const half = wide ? bottom - top : (bottom - top) / 2;
    const act = tv ? 226 : desk ? Math.min(176, half * 0.32) : Math.min(wide ? 74 : 104, Math.max(50, half * 0.44));
    const foot = tv ? 344 : act * (wide ? 1 : 0.86);
    const lean = wide ? (tv ? 46 : 14) : Math.min(22, w * 0.045);
    const boxW = (wide ? w / 2 - lean : w) - 2 * pad;
    const boxH = half - foot - pad * 0.6;
    // (the name and the points stand beside the face, no higher than the foot, where the words end: smaller type on a short phone)
    const short = !tv && foot < 76;
    el.dataset.short = short ? "1" : "0";
    const grip = wide ? 0 : (tally ? gripOf(box) : (el.querySelector<HTMLElement>(".pn-vs")?.offsetHeight ?? 0)) / 2 + CLEAR;
    if (!shown) held.current.v = 1;
    const text = [0, 1].map((slot) => {
      const [t, line] = [".pn-say-text", ".pn-gloss"].map((it) => el.querySelector<HTMLElement>(`.pn-say[data-slot="${slot}"] > ${it}`));
      return t ? grown(t, line, fitBoth(t, line, boxW, boxH - (slot && !wide ? Math.max(lean * 0.8, grip) : 0), tv ? 26 : 14, tv ? 124 : desk ? 108 : 72, 0.76, tv)) : { w: 1, h: 1, gw: 0, under: 0, type: 0 };
    });
    el.style.setProperty("--name-up", `${Math.max(9, Math.min(20, foot - (short ? 48 : 56)))}px`);
    // (side by side the sticker stands in the foot, next to the votes: a phone on its side has little height for it)
    el.style.setProperty("--note", `${wide ? bottom - foot * (tv ? 0.62 : 0.5) : (top + bottom) / 2}px`);
    const names = [0, 1].map((slot) => el.querySelector<HTMLElement>(`.pn-act[data-slot="${slot}"] .pn-name`)?.offsetWidth ?? 0);
    // (and between the points on one side of it and the count on the other: `kf` at its largest)
    const gap = shareOf(1, 0) * w - (pad * 1.6 + 58 + 62 * 1.2) - (act + (names[m.sweep ?? 0] ?? 0)) * 1.2 - 14;
    if (word) word.style.width = wide && !tv ? `${Math.max(96, Math.min(w * 0.34, 300, gap, (Math.min(foot * 1.2, half * 0.44) * 0.92 * word.width) / word.height))}px` : "";
    plan.current = { wide, w, h, top, bottom, lean, foot, act, pad, tv, text, sweep: m.sweep ?? -1, word: { w: word?.offsetWidth ?? 0, h: (word?.offsetHeight ?? 0) + (wide ? 0 : (word?.offsetWidth ?? 0) * 0.07) }, votes: [0, 1].map((slot) => (tally && !shown ? tally.counts[slot] : counts[slot]) > 0), names, grip };
    el.style.setProperty("--grip", `${gripOf(box)}px`);
    el.style.setProperty("--act", `${act}px`);
    el.style.setProperty("--face", tv ? "1" : String(Math.min(desk ? 1.7 : 1, act / 100)));
    el.style.setProperty("--lean", `${lean}px`);
    el.style.setProperty("--floor", `${h - (tv ? h : box.bottom)}px`);
    place(split.current!.v);
  }, [box, tv, wide, m.k, m.prompt.zh, m.answers[0].text, m.answers[1].text, m.answers[0].gloss, m.answers[1].gloss, lang, place, v.phase, m.canVote, m.sweep, !!tally?.counts[0], !!tally?.counts[1]]);

  usePhaseTimeline(
    (tl, q) => {
      const s = split.current!;
      wipe(q);
      if (v.phase === "present") (m.turn === undefined ? presentation : spoken)(tl, q, s, m, { sound, voice, lang, tv, box, tx, who });
      else if (v.phase === "vote") {
        lit(tl, q);
        out(tl, q, "1");
        tl.fromTo(s, { v: tally ? shareOf(tally.counts[0], tally.counts[1], tally.of) : 0.5 }, { v: tally ? shareOf(tally.counts[0], tally.counts[1], tally.of) : 0.5, duration: 0.01 }, 0);
        if (m.turn !== undefined) {
          tl.fromTo(q(".pn-vs"), { scale: 3.4, rotate: -34, opacity: 0 }, { scale: 1, rotate: 0, opacity: 1, duration: 0.4, ease: "back.out(2)" }, 0);
          cue(tl, sound, 0.05, () => sfx.versus());
          tl.to(q(".pn-vs"), { scale: 0, duration: 0.2, ease: "back.in(2)" }, 0.75);
          tl.fromTo(q(".pn-line > .pn-call"), { scale: 0.3, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.45, ease: "back.out(2.2)" }, 0.9);
          tl.fromTo(q(".pn-bubble > .pn-call"), { scale: 0.3, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.45, ease: "back.out(2.2)" }, 0.5);
          return;
        }
        if (tally) tl.fromTo(q(".pn-vs"), { scale: 1 }, { scale: 0, duration: 0.2, ease: "back.in(2)" }, 0);
        tl.fromTo(q(".pn-call"), { scale: 0.3, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.45, ease: "back.out(2.2)" }, 0.05);
        cue(tl, sound, 0.05, () => sfx.woodblock(1.3, 0.9));
      } else if (shown) {
        out(tl, q, "1");
        // (the note of a tie, or of a blank, stands on the line where the handle was: the words close up when it goes)
        if (!wide) tl.fromTo(held.current, { v: 1 }, { v: 0, duration: 0.4, ease: "power2.out", onUpdate: () => place(s.v) }, winner < 0 || m.forfeit ? beatsOf(m, winner, !!tally).names / 1000 : 0);
        reveal(tl, q, s, { v, m, tally, winner, loser, total, sound, voice, lang, tv, box, canvas, tx, who });
      }
    },
    root,
    v.phaseAt,
    now,
    [v.phase, v.phaseAt, box.ready],
  );

  // the count on this phone moves the line
  const tallied = tally && v.phase === "vote" ? shareOf(tally.counts[0], tally.counts[1], tally.of) : null;
  const drag = usePull(root, split, plan, tally, v.phase === "vote" && !!tally);
  useEffect(() => {
    if (tallied === null || drag.held.current) return;
    const s = split.current!;
    if (reduced()) {
      s.v = tallied;
      return;
    }
    const tw = gsap.to(s, { v: tallied, duration: 0.55, ease: "elastic.out(1, 0.6)", overwrite: true });
    return () => {
      tw.kill();
    };
  }, [tallied, drag.held]);

  // somebody at the table laughed
  const laughed = useRef(laugh);
  useEffect(() => {
    if (laugh === laughed.current) return;
    laughed.current = laugh;
    const it = root.current?.querySelectorAll(".pn-act");
    if (!it?.length || reduced()) return;
    const tw = gsap.fromTo(root.current!.querySelectorAll(".pn-comic img, .pn-face > *"), { y: 0, rotate: 0 }, { y: tv ? -26 : -12, rotate: () => (Math.random() - 0.5) * 16, duration: 0.13, yoyo: true, repeat: 3, ease: "power2.out", overwrite: "auto" });
    return () => {
      tw.progress(1).kill();
    };
  }, [laugh, tv]);

  const voting = v.phase === "vote" && m.canVote && !!onVote;
  const press = (slot: number) => {
    if (tally && v.phase === "vote") {
      const next = raise(tally, slot);
      if (next.every((n, i) => n === tally.counts[i])) {
        haptic(4);
        return;
      }
      tally.set(next);
      sfx.vote(Math.min(5, next[slot]));
      haptic(10);
      bump(root.current, slot);
    } else onVote?.(slot);
  };

  const band = (slot: number): ReactNode => {
    const a = m.answers[slot];
    const picked = m.myVotes.includes(slot);
    const can = (voting && m.mine !== slot && !!a.text) || (!!tally && v.phase === "vote");
    const cls = `pn-band ${tally ? "is-pull" : ""} ${picked ? "is-picked" : ""} ${v.phase === "vote" && m.myVotes.length && !picked ? "is-passed" : ""}`;
    const style = { ["--side" as string]: SIDES[slot] } as React.CSSProperties;
    if (!can) return <div className={cls} data-slot={slot} style={style} />;
    return (
      <button
        type="button"
        className={cls}
        data-slot={slot}
        style={style}
        aria-pressed={tally ? undefined : picked}
        aria-label={tally ? tx(`${called(a)}：${tally.counts[slot]} 只手，点一下多一只`, `${called(a)}: ${tally.counts[slot]} hands. Tap for one more`) : called(a)}
        onPointerDown={tally ? drag.down : undefined}
        onClick={() => press(slot)}
      >
        <Tick />
      </button>
    );
  };

  return (
    <div className={`pn-duel ${wide ? "is-wide" : ""}`} ref={root} data-phase={v.phase}>
      {band(0)}
      <div className="pn-edge" />
      {band(1)}

      {m.answers.map((a, slot) => (
        <Fragment key={slot}>
          <div className="pn-say" data-slot={slot} aria-hidden={voting || !!tally ? true : undefined}>
            <span className={`pn-say-text ${a.text ? "" : "is-blank"}`} lang={/[\u4e00-\u9fff]/.test(a.text) ? "zh-CN" : "en"}>
              {a.text ? <Letters text={a.text} /> : tx("（交了白卷）", "(left it blank)")}
            </span>
            <Gloss text={a.gloss} />
          </div>
          <div className="pn-act" data-slot={slot}>
            <Comedian side={slot as 0 | 1} />
            {v.phase === "present" && m.turn !== undefined && a.by && !onlyName(m, slot, who) && <span className="pn-tag pn-says">{who(a.by).name}</span>}
            {shown && a.by && (
              <>
                <span className="pn-face">{who(a.by).face(tv ? 168 : 76)}</span>
                <span className="pn-name">
                  {!onlyName(m, slot, who) && <b>{a.by === me ? tx("你", "You") : who(a.by).name}</b>}
                  <span className="pn-pts tabular">
                    +<i data-n={a.points ?? 0}>{a.points ?? 0}</i>
                  </span>
                </span>
              </>
            )}
            <span className="pn-hook" aria-hidden="true">
              <img src={pic("hook")} alt="" width={1000} height={216} draggable={false} />
            </span>
          </div>
          <div className="pn-votes" data-slot={slot}>
            {v.phase === "present" && m.turn === slot ? (
              <TurnClock m={m} phaseAt={v.phaseAt} now={now} sound={sound} lang={lang} />
            ) : tally ? (
              <Raised n={shown ? counts[slot] : tally.counts[slot]} tv={tv} />
            ) : (
              shown &&
              !m.forfeit && (
                <span className="pn-votes-in" aria-label={tx(`${a.votes ?? 0} 票`, `${a.votes ?? 0} votes`)}>
                  <span className="pn-voters">
                    {(a.voters ?? []).map((pid, i) => (
                      <span key={pid} className="pn-voter" data-i={i}>
                        {who(pid).face(tv ? 62 : 32)}
                      </span>
                    ))}
                  </span>
                  {(tv || !!a.votes) && <b className="pn-count tabular">{a.votes ?? 0}</b>}
                </span>
              )
            )}
            {!shown && m.mine === slot && !(v.phase === "present" && m.turn !== undefined) && <span className="pn-tag">{m.turn === undefined ? tx("你写的", "Yours") : tx("你说的", "Yours")}</span>}
            {!shown && m.myVotes.includes(slot) && (
              <span className="pn-tag is-vote">
                <Check size={tv ? 26 : 18} strokeWidth={3.4} />
                {tx("投这个", "My vote")}
              </span>
            )}
          </div>
        </Fragment>
      ))}

      <div className="pn-line">
        <img className="pn-vs" src={pic("vs")} alt="" width={320} height={186} draggable={false} />
        {v.phase === "vote" && (tally || tv) && <Call v={v} m={m} tx={tx} tally={tally} now={now} wide={wide} pull={drag} />}
      </div>

      {v.phase === "present" && <img className="pn-host" src={art("mascot", "point")} alt="" draggable={false} />}
      <Bubble t={m.prompt} lang={lang} at={m.of > 1 ? `${m.n}/${m.of}` : undefined}>
        {v.phase === "vote" && !tally && !tv && <Call v={v} m={m} tx={tx} now={now} wide={wide} />}
        {v.phase === "present" && m.turn !== undefined && <TurnCall m={m} phaseAt={v.phaseAt} now={now} who={who} tx={tx} />}
        {v.phase === "vote" && tally && !tally.counts.some(Boolean) && <span className="pn-call is-how">{m.turn === undefined ? tx("没写的举手！点哪边，哪边加一只", "Hands up! Tap a side for each hand") : tx("别人举手！点哪边，哪边加一只", "Hands up! Tap a side for each hand")}</span>}
      </Bubble>
      {shown && m.sweep !== null && (
        <div className="pn-sweep">
          <img className="pn-word" src={pic(`word-${lang}`)} width={lang === "zh" ? 1000 : 1080} height={lang === "zh" ? 389 : 175} alt={tx("神回复！", "Punchline!")} draggable={false} />
        </div>
      )}
      {shown && winner < 0 && <p className="pn-note">{total ? tx("平局！", "A tie!") : tx("一票都没有", "No votes at all")}</p>}
      {shown && m.forfeit && <p className="pn-note">{tx("有人交了白卷，这题不用投", "Somebody left it blank. No vote needed")}</p>}
      <div className="pn-flash" aria-hidden="true" />
    </div>
  );
}

/** The same lines, `GROW` times the size. */
function grown(el: HTMLElement, line: HTMLElement | null, at: ReturnType<typeof fitBoth>) {
  if (el.style.width !== "max-content") el.style.width = `${Math.ceil((parseFloat(el.style.width) || at.w) * GROW)}px`;
  el.style.fontSize = `${at.size * GROW}px`;
  el.style.top = `${-at.up * GROW}px`;
  if (line) {
    line.style.maxWidth = `${Math.ceil((parseFloat(line.style.maxWidth) + 1) * GROW)}px`;
    line.style.fontSize = `${at.type * GROW}px`;
    line.style.top = `${at.down * GROW}px`;
  }
  return { w: at.w * GROW, h: at.h * GROW, gw: at.gw * GROW, under: at.under * GROW, type: at.type * GROW };
}

/** The glove hands raised for one answer, and how many. */
function Raised({ n, tv }: { n: number; tv: boolean }) {
  const size = tv ? 84 : 42;
  return (
    <span className="pn-votes-in" data-n={n}>
      <span className="pn-gloves" style={{ ["--n" as string]: n } as React.CSSProperties}>
        {Array.from({ length: Math.min(n, 13) }, (_, i) => (
          <PopIn key={i}>
            <Glove size={size} />
          </PopIn>
        ))}
      </span>
      {n > 0 && <b className="pn-count tabular">{n}</b>}
    </span>
  );
}

export function PopIn({ children, sound = false }: { children: ReactNode; sound?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (sound) sfx.tap();
    if (reduced() || !ref.current) return;
    const tw = gsap.fromTo(ref.current, { scale: 0.2, y: 22, rotate: -24 }, { scale: 1, y: 0, rotate: 0, duration: 0.45, ease: "back.out(2.4)" });
    return () => {
      tw.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <span className="pn-pop" ref={ref}>
      {children}
    </span>
  );
}

/** What the table should do now, on the line between the two: vote, with the time left and who has. */
export function Call({ v, m, tx, tally, now, wide, pull }: { v: StageProps["v"]; m: PunchMatch; tx: Tx; tally?: StageProps["tally"]; now: () => number; wide: boolean; pull?: ReturnType<typeof usePull> }) {
  const left = useCountdown(tally ? 0 : v.endsAt, now);
  // an iPhone ticks at every hand the line passes (other phones buzz through haptic())
  const handle = useRef<HTMLButtonElement>(null);
  const feel = pull?.feel;
  useEffect(() => {
    if (!feel || !handle.current) return;
    const it = feelOn(handle.current);
    it?.mode("drag");
    feel.current = it;
    return () => {
      it?.stop();
      feel.current = null;
    };
  }, [feel]);
  if (tally) {
    const n = tally.counts[0] + tally.counts[1];
    const at = n < tally.of ? `${n}/${tally.of}` : tx("数完了", "All in");
    return (
      <button ref={handle} type="button" className={`pn-call is-grip ${wide ? "is-side" : ""}`} onPointerDown={pull?.down} aria-label={tx(`${at}，拖着它数手`, `${at}. Pull it to where the hands are`)}>
        <MoveVertical size={18} strokeWidth={2.8} aria-hidden="true" />
        <span className="tabular">{at}</span>
      </button>
    );
  }
  return (
    <span className={`pn-call ${left > 0 && left <= 5 ? "is-late" : ""}`} role="status">
      <span className="tabular">{tx(`${m.voted.length}/${m.voters} 投了`, `${m.voted.length}/${m.voters} voted`)}</span>
      {left > 0 && <b className="tabular">{left}</b>}
    </span>
  );
}

/* ------------------------------------------------------------------ pulling the line */

/**
 * The line between the two follows the finger: pull it to where the hands are. It moves with the finger
 * while it is held (with a click for every hand it passes), and settles on a whole hand when let go.
 */
function usePull(root: RefObject<HTMLDivElement | null>, split: RefObject<Dial | null>, plan: RefObject<Plan | null>, tally: StageProps["tally"], on: boolean) {
  const held = useRef(false);
  const feel = useRef<Feel | null>(null);
  const live = useRef(tally);
  live.current = tally;
  const down = (e: PointerEvent<HTMLElement>) => {
    const p = plan.current;
    const s = split.current;
    if (!on || !p || !s || e.button > 0) return;
    const el = root.current!;
    const r = el.getBoundingClientRect();
    const span = p.wide ? r.width : ((p.bottom - p.top) / p.h) * r.height;
    const at = (ev: { clientX: number; clientY: number }) => (p.wide ? ev.clientX : ev.clientY);
    const start = at(e);
    const from = s.v;
    const id = e.pointerId;
    let moved = false;
    let last = -1;
    const move = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== id) return;
      const by = at(ev) - start;
      if (!moved && Math.abs(by) < 8) return;
      if (!moved) {
        moved = true;
        held.current = true;
        gsap.killTweensOf(s);
      }
      // past the last hand it gives a little, like a rubber band
      const want = from + by / span;
      const lo = shareOf(0, 1);
      const hi = shareOf(1, 0);
      s.v = want < lo ? lo - (lo - want) * 0.25 : want > hi ? hi + (want - hi) * 0.25 : want;
      const t = live.current;
      if (!t) return;
      const a = handsAt(want, t.of);
      if (a !== last) {
        if (last >= 0) {
          sfx.vote(a % 6);
          haptic(8);
          feel.current?.tick();
        }
        last = a;
        t.set([a, t.of - a]);
      }
    };
    const up = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== id) return;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (!moved) return;
      held.current = false;
      // the click that ends a pull isn't a tap on the answer under it
      const eat = (c: MouseEvent) => {
        c.stopPropagation();
        c.preventDefault();
      };
      window.addEventListener("click", eat, { capture: true, once: true });
      window.setTimeout(() => window.removeEventListener("click", eat, true), 60);
      const t = live.current;
      const to = t ? shareOf(t.counts[0], t.counts[1], t.of) : 0.5;
      if (reduced()) s.v = to;
      else gsap.to(s, { v: to, duration: 0.5, ease: "back.out(2)", overwrite: true });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };
  return { down, held, feel };
}

/** The answer jumps a little when it gets a hand. */
function bump(root: HTMLElement | null, slot: number) {
  if (!root || reduced()) return;
  const el = root.querySelector(`.pn-say[data-slot="${slot}"] .pn-say-text`);
  const comic = root.querySelector(`.pn-act[data-slot="${slot}"] .pn-comic`);
  gsap.fromTo(el, { scale: 1.08 }, { scale: 1, duration: 0.4, ease: "back.out(3)", overwrite: "auto" });
  gsap.fromTo(comic, { y: -12 }, { y: 0, duration: 0.4, ease: "bounce.out", overwrite: "auto" });
}

/* ------------------------------------------------------------------ the beats */

type Q = (sel: string) => HTMLElement[];
/** What the last beats left behind goes before the next ones are built. */
function wipe(q: Q) {
  // (these are placed by the plan: only whether they show)
  gsap.set(q(".pn-line, .pn-band, .pn-edge, .pn-say, .pn-act, .pn-votes, .pn-sweep"), { clearProps: "opacity,visibility,clipPath" });
  gsap.set(q(".pn-bubble, .pn-host, .pn-vs, .pn-call, .pn-word, .pn-note, .pn-flash, .pn-comic, .pn-face, .pn-name, .pn-pts, .pn-hook, .pn-voter, .pn-gloves > *, .pn-count, .pn-bit"), { clearProps: "transform,opacity,visibility" });
}
/** From here on the screen is bright: the bar above turns dark (show.css). */
function lit(tl: Timeline, q: Q, at = 0) {
  const stage = q(".pn-band")[0]?.closest(".pn-stage");
  if (stage) tl.set(stage, { attr: { "data-lit": "1" } }, at);
}
const pose = (tl: Timeline, q: Q, slot: number, p: string, at: number) => tl.set(q(`.pn-act[data-slot="${slot}"] .pn-comic`), { attr: { "data-pose": p } }, at);

/** An answer is let out as it is read. */
function letOut(tl: Timeline, q: Q, slot: number, text: string, at: number) {
  const bits = q(`.pn-say[data-slot="${slot}"] .pn-bit`);
  if (!bits.length) return;
  const over = Math.min(1.5, (readMs(text) / 1000) * 0.72);
  tl.fromTo(bits, { opacity: 0, yPercent: 40, scale: 0.6 }, { opacity: 1, yPercent: 0, scale: 1, duration: 0.24, ease: "back.out(2)", stagger: { amount: over } }, at);
  // (then what it says in the other language: the joke lands in the first one first)
  out(tl, q, "1", at + over + 0.1, slot);
}
/** Whether an answer is out, and the line under it with it (whenever that comes: show.css). */
const out = (tl: Timeline, q: Q, on: "0" | "1", at = 0, slot?: number) => tl.set(q(slot === undefined ? ".pn-say" : `.pn-say[data-slot="${slot}"]`), { attr: { "data-out": on } }, at);

type Told = { sound: boolean; voice: boolean; lang: "zh" | "en"; tv: boolean; box: Box; tx: Tx; who: StageProps["who"] };

/** The prompt, in the middle of the dark room, read out; at `a` it goes up and the first answer has the whole stage. */
function ask(tl: Timeline, q: Q, s: Dial, m: PunchMatch, o: Told, a: number) {
  const stage = q(".pn-band")[0]?.closest(".pn-stage");
  if (stage) tl.set(stage, { attr: { "data-lit": "0" } }, 0);
  tl.set(q(".pn-line, .pn-band, .pn-edge, .pn-say, .pn-act, .pn-votes"), { autoAlpha: 0 }, 0);
  out(tl, q, "0");

  const bubble = q(".pn-bubble")[0];
  const down = bubble ? o.box.h * 0.4 - (bubble.offsetTop + bubble.offsetHeight / 2) : 0;
  const large = bubble ? Math.min(o.tv ? 1.5 : 1.12, (o.box.w - (o.tv ? 120 : 16)) / bubble.offsetWidth) : 1;
  tl.fromTo(bubble, { y: down + o.box.h * 0.5, scale: 0.6, rotate: -7 }, { y: down, scale: large, rotate: -1.5, duration: 0.6, ease: "back.out(1.5)" }, 0.05);
  cue(tl, o.sound, 0.18, () => sfx.whoosh(0.3));
  cue(tl, o.sound, 0.34, () => sfx.slam(0.8));
  cue(tl, o.voice, 0.5, () => say(o.lang === "zh" ? m.prompt.zh : m.prompt.en, o.lang));
  const host = q(".pn-host");
  tl.fromTo(host, { yPercent: 120, rotate: 12 }, { yPercent: 0, rotate: 0, duration: 0.55, ease: "back.out(1.7)" }, 0.2);
  tl.to(host, { yPercent: 130, duration: 0.35, ease: "back.in(1.6)" }, a - 0.45);

  tl.to(bubble, { y: 0, scale: 1, rotate: 0, duration: 0.5, ease: "power4.inOut" }, a - 0.42);
  tl.fromTo(s, { v: 1 }, { v: 1, duration: 0.01 }, 0);
  lit(tl, q, a - 0.02);
  tl.fromTo(q('.pn-band[data-slot="0"]'), { autoAlpha: 1, clipPath: "circle(0% at 14% 88%)" }, { autoAlpha: 1, clipPath: "circle(150% at 14% 88%)", duration: 0.55, ease: "power3.inOut", immediateRender: false }, a - 0.25);
  tl.set(q('.pn-band[data-slot="0"]'), { clearProps: "clipPath" }, a + 0.35);
  tl.set(q('.pn-say[data-slot="0"], .pn-act[data-slot="0"]'), { autoAlpha: 1 }, a - 0.02);
  enter(tl, q, 0, a);
  cue(tl, o.sound, a - 0.05, () => sfx.slam(0.6));
  letOut(tl, q, 0, m.answers[0].text, a + 0.12);
}

function presentation(tl: Timeline, q: Q, s: Dial, m: PunchMatch, o: Told) {
  const beats = presentBeats(
    m.prompt,
    m.answers.map((a) => a.text),
    false,
  );
  const [a, b] = beats.answersAt.map((ms) => ms / 1000);
  ask(tl, q, s, m, o, a);
  cue(tl, o.voice, a + 0.1, () => say(m.answers[0].text, o.lang));

  // the second comes in and takes its half
  tl.set(q('.pn-band[data-slot="1"], .pn-edge'), { autoAlpha: 1 }, b - 0.12);
  tl.to(s, { v: 0.5, duration: 0.55, ease: "back.out(1.25)" }, b - 0.12);
  tl.set(q('.pn-say[data-slot="1"], .pn-act[data-slot="1"]'), { autoAlpha: 1 }, b);
  pose(tl, q, 0, "wow", b);
  enter(tl, q, 1, b + 0.05);
  cue(tl, o.sound, b, () => sfx.slam(0.9));
  letOut(tl, q, 1, m.answers[1].text, b + 0.16);
  cue(tl, o.voice, b + 0.14, () => say(m.answers[1].text, o.lang));

  const end = beats.end / 1000 - 0.45;
  pose(tl, q, 0, "idle", end - 0.3);
  pose(tl, q, 1, "idle", end - 0.1);
  tl.set(q(".pn-line, .pn-votes"), { autoAlpha: 1 }, end);
  tl.fromTo(q(".pn-vs"), { scale: 3.4, rotate: -34, opacity: 0 }, { scale: 1, rotate: 0, opacity: 1, duration: 0.4, ease: "back.out(2)" }, end);
  cue(tl, o.sound, end + 0.05, () => sfx.versus());
}

/** 开口说: the prompt and whoever goes first, and at a tap the other one. */
function spoken(tl: Timeline, q: Q, s: Dial, m: PunchMatch, o: Told) {
  const at = turnAt(m) / 1000;
  const name = (slot: number) => (m.answers[slot].by ? o.who(m.answers[slot].by!).name : "");
  if (!m.turn) {
    ask(tl, q, s, m, o, at);
    tl.set(q('.pn-votes[data-slot="0"]'), { autoAlpha: 1 }, at);
    cue(tl, o.voice, at + 0.1, () => say(o.tx(`${name(0)}，你先说`, `${name(0)}, you're first`), o.lang));
    return;
  }
  lit(tl, q);
  tl.set(q(".pn-line"), { autoAlpha: 0 }, 0);
  tl.fromTo(s, { v: 1 }, { v: 0.5, duration: 0.55, ease: "back.out(1.25)" }, 0);
  tl.set(q('.pn-votes[data-slot="0"]'), { autoAlpha: 0 }, 0);
  enter(tl, q, 1, at);
  cue(tl, o.sound, at, () => sfx.slam(0.9));
  letOut(tl, q, 1, m.answers[1].text, at + 0.1);
  cue(tl, o.voice, at + 0.1, () => say(o.tx(`${name(1)}，到你了`, `${name(1)}, your turn`), o.lang));
}

/** A comedian jumps up with the answer. */
function enter(tl: Timeline, q: Q, slot: number, at: number) {
  const comic = q(`.pn-act[data-slot="${slot}"] .pn-comic`);
  pose(tl, q, slot, "talk", at);
  tl.fromTo(comic, { yPercent: 110, rotate: slot ? 16 : -16 }, { yPercent: 0, rotate: 0, duration: 0.5, ease: "back.out(1.9)" }, at);
}

type Reveal = {
  v: StageProps["v"];
  m: PunchMatch;
  tally: StageProps["tally"];
  winner: number;
  loser: number;
  total: number;
  sound: boolean;
  voice: boolean;
  lang: "zh" | "en";
  tv: boolean;
  box: Box;
  canvas: RefObject<HTMLCanvasElement | null>;
  tx: Tx;
  who: StageProps["who"];
};

/** When it is decided, when the masks come off, when the points count up and when the drinks are due. */
function beatsOf(m: PunchMatch, winner: number, tally: boolean): { decide: number; names: number; points: number; stamp: number } {
  if (!m.forfeit) return tally ? HANDS_BEATS : RESULT_BEATS;
  const f = forfeitBeats(m.prompt, m.answers[winner].text);
  return { decide: f.names - 700, names: f.names, points: f.points, stamp: f.stamp };
}

function reveal(tl: Timeline, q: Q, s: Dial, o: Reveal) {
  const { m, winner, loser, total, sound, tv, tally } = o;
  const counts = m.answers.map((a) => a.votes ?? 0);
  const stage = q(".pn-band")[0]?.closest(".pn-stage");
  const swept = m.sweep !== null;
  const last = winner < 0 ? 0.5 : shareOf(counts[0], counts[1]);
  const beats = beatsOf(m, winner, !!tally);

  if (m.forfeit) {
    // nobody saw this one yet: the prompt, and the only answer there is
    const only = winner;
    const at = forfeitBeats(m.prompt, m.answers[only].text).answerAt / 1000;
    if (stage) tl.set(stage, { attr: { "data-lit": "0" } }, 0);
    tl.set(q(".pn-line, .pn-band, .pn-edge, .pn-say, .pn-act"), { autoAlpha: 0 }, 0);
    out(tl, q, "0");
    tl.fromTo(q(".pn-bubble"), { y: 80, scale: 0.6, rotate: -7 }, { y: 0, scale: 1, rotate: 0, duration: 0.6, ease: "back.out(1.5)" }, 0.05);
    cue(tl, sound, 0.3, () => sfx.slam(0.8));
    cue(tl, o.voice, 0.5, () => say(o.lang === "zh" ? m.prompt.zh : m.prompt.en, o.lang));
    tl.fromTo(s, { v: 0.5 }, { v: 0.5, duration: 0.01 }, 0);
    lit(tl, q, at);
    tl.set(q(".pn-band, .pn-edge, .pn-say, .pn-act"), { autoAlpha: 1 }, at);
    enter(tl, q, only, at);
    pose(tl, q, 1 - only, "lose", at);
    letOut(tl, q, only, m.answers[only].text, at + 0.1);
    cue(tl, sound, at, () => sfx.slam(0.7));
    cue(tl, o.voice, at + 0.1, () => say(m.answers[only].text, o.lang));
  } else {
    lit(tl, q);
    tl.fromTo(s, { v: tally ? last : 0.5 }, { v: tally ? last : 0.5, duration: 0.01 }, 0);
    cue(tl, sound, 0, () => sfx.drumroll((tally ? HANDS_BEATS.decide : RESULT_BEATS.votes) / 1000));
    pose(tl, q, 0, "wow", 0);
    pose(tl, q, 1, "wow", 0.05);
    // everyone holds their breath
    tl.fromTo(q(".pn-comic"), { x: -2 }, { x: 2, duration: 0.06, repeat: Math.floor(((tally ? HANDS_BEATS.decide : RESULT_BEATS.votes) / 1000) * 14), yoyo: true, ease: "none" }, 0);
    tl.set(q(".pn-comic"), { x: 0 }, (tally ? HANDS_BEATS.decide : RESULT_BEATS.votes) / 1000);
    if (!tally) {
      // the votes come in one by one, first one side then the other, and each one pushes the line
      q(".pn-count").forEach((el) => tl.fromTo(el, { textContent: 0 }, { textContent: 0, duration: 0.001 }, 0));
      const drops: { slot: number; i: number }[] = [];
      for (let i = 0; i < Math.max(...counts); i++) for (const slot of [0, 1]) if (counts[slot] > i) drops.push({ slot, i });
      const so = [0, 0];
      drops.forEach(({ slot, i }, n) => {
        const at = voteAt(n, drops.length) / 1000;
        so[slot] = i + 1;
        tl.fromTo(q(`.pn-votes[data-slot="${slot}"] .pn-voter[data-i="${i}"]`), { y: tv ? 90 : 50, scale: 0.2, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.34, ease: "back.out(2.2)" }, at);
        const count = q(`.pn-votes[data-slot="${slot}"] .pn-count`)[0];
        if (count) {
          tl.set(count, { textContent: i + 1 }, at + 0.1);
          tl.fromTo(count, { scale: 1.7 }, { scale: 1, duration: 0.3, ease: "back.out(3)", immediateRender: false }, at + 0.1);
        }
        tl.to(s, { v: shareOf(so[0], so[1], total), duration: 0.34, ease: "back.out(2.4)" }, at + 0.06);
        cue(tl, sound, at + 0.06, () => sfx.vote(n % 6));
      });
    }
  }

  // what it comes to
  const decide = beats.decide / 1000;
  if (winner >= 0) {
    pose(tl, q, winner, "win", decide);
    pose(tl, q, loser, "lose", decide);
    tl.fromTo(q(`.pn-act[data-slot="${winner}"] .pn-comic`), { y: 0 }, { y: tv ? -46 : -20, duration: 0.2, yoyo: true, repeat: 3, ease: "power2.out", immediateRender: false }, decide);
    tl.to(q(`.pn-say[data-slot="${loser}"]`), { opacity: 0.62, duration: 0.3 }, decide);
  }
  // (upright the line runs through the words as it moves: nothing rides on it)
  if (tally || m.forfeit) tl.set(q(".pn-vs"), { scale: 0 }, 0);
  else tl.to(q(".pn-vs"), { scale: 0, rotate: 30, duration: 0.25, ease: "back.in(2)" }, tv ? decide - 0.1 : RESULT_BEATS.votes / 1000 - 0.3);
  if (swept) {
    tl.set(q(".pn-sweep"), { autoAlpha: 1 }, decide);
    const big = tv ? 1.5 : 1.12;
    const up = tv ? -150 : -o.box.h * 0.12;
    tl.fromTo(q(".pn-word"), { scale: 3.4, rotate: -22, opacity: 0, y: up }, { scale: big, rotate: -6, opacity: 1, duration: 0.42, ease: "back.out(2)" }, decide);
    tl.to(q(".pn-word"), { scale: 1, y: 0, rotate: -4, duration: 0.5, ease: "power4.inOut" }, decide + 1.05);
    tl.fromTo(q(".pn-flash"), { opacity: 0.9 }, { opacity: 0, duration: 0.7, ease: "power2.out", immediateRender: false }, decide + 0.08);
    const shake = q(".pn-band")[0]?.closest(".pn-duel");
    if (shake) tl.fromTo(shake, { x: tv ? -18 : -9 }, { x: 0, duration: 0.7, ease: "elastic.out(1.6, 0.15)", immediateRender: false }, decide + 0.08);
    tl.call(() => confetti(o.canvas.current, { x: tv ? (winner ? 0.72 : 0.28) : 0.5, y: tv ? 0.7 : winner ? 0.75 : 0.45, count: tv ? 260 : 150, power: tv ? 28 : 18, spread: 110 }), [], decide + 0.12);
    cue(tl, sound, decide, () => sfx.stamp(0.9));
    cue(tl, sound, decide + 0.25, () => sfx.cheer(2.6));
    cue(tl, o.voice, decide + 0.2, () => say(o.lang === "zh" ? "神回复！" : "Punchline!", o.lang));
  } else if (winner >= 0) cue(tl, sound, decide, () => sfx.rimshot());
  else {
    tl.fromTo(q(".pn-note"), { scale: 0.4, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.4, ease: "back.out(2.2)" }, decide);
    cue(tl, sound, decide, () => sfx.sadTrombone(0.6));
  }
  if (m.forfeit) tl.fromTo(q(".pn-note"), { scale: 0.4, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.4, ease: "back.out(2.2)" }, decide);

  // the masks come off (and the voters step back: how many is enough from here)
  const names = beats.names / 1000;
  tl.to(q(".pn-note"), { scale: 0.6, autoAlpha: 0, duration: 0.2 }, names - 0.1);
  if (!tv) tl.to(q(".pn-voter, .pn-gloves > *"), { scale: 0, duration: 0.22, stagger: { amount: 0.12 }, ease: "back.in(1.6)" }, names - 0.25);
  tl.to(q(".pn-comic"), { rotationY: 90, duration: 0.2, ease: "power2.in" }, names);
  tl.fromTo(q(".pn-face"), { rotationY: -90, autoAlpha: 0 }, { rotationY: 0, autoAlpha: 1, duration: 0.4, ease: "back.out(2.2)" }, names + 0.2);
  if (tv) tl.to(q(".pn-face, .pn-name"), { x: -96, duration: 0.35, ease: "power3.out" }, names + 0.3);
  tl.fromTo(q(".pn-name"), { scale: 0.4, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.35, ease: "back.out(2)" }, names + 0.32);
  cue(tl, sound, names, () => sfx.flip());
  const pts = beats.points / 1000;
  q(".pn-pts").forEach((el) => {
    const n = el.querySelector<HTMLElement>("i");
    tl.fromTo(el, { scale: 0.2, autoAlpha: 0, y: 14 }, { scale: 1, autoAlpha: 1, y: 0, duration: 0.4, ease: "back.out(2.4)" }, pts);
    countUp(tl, n, 0, Number(n?.dataset.n ?? 0), pts, 0.7);
  });
  cue(tl, sound, pts, () => sfx.reveal(0.7));

  // and whoever lost is taken off with the hook
  if (loser >= 0) {
    const at = pts + 0.85;
    const act = `.pn-act[data-slot="${loser}"]`;
    const off = (loser ? 1 : -1) * (tv ? 1100 : 520);
    const hook = q(`${act} .pn-hook`);
    tl.set(hook, { autoAlpha: 1 }, at);
    tl.fromTo(hook, { x: off }, { x: 0, duration: 0.42, ease: "power3.out" }, at);
    tl.to(q(`${act} .pn-face`), { rotate: loser ? 14 : -14, duration: 0.14, ease: "power2.out" }, at + 0.4);
    // (a pull back before it goes: on a phone the answer is right beside)
    tl.to([...hook, ...q(`${act} .pn-face`), ...q(`${act} .pn-name`)], { x: off, duration: 0.5, ease: `back.in(${tv ? 1.4 : 0.7})` }, at + 0.52);
    cue(tl, sound, at, () => sfx.whoosh(0.35));
    cue(tl, sound, at + 0.4, () => sfx.woodblock(0.8, 1));
    cue(tl, sound, at + 0.56, () => sfx.whoosh(0.5, false));
    if (swept || m.forfeit) {
      // nothing left on that side: the winner has the whole screen
      tl.to(s, { v: winner ? 0 : 1, duration: 0.7, ease: "power4.inOut" }, at + 0.8);
      tl.to(q(`.pn-say[data-slot="${loser}"], .pn-votes[data-slot="${loser}"]`), { autoAlpha: 0, duration: 0.2 }, at + 0.85);
    }
  }
}
