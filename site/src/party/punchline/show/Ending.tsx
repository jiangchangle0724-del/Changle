import { Flip } from "gsap/Flip";
import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { PUNCH_TITLES } from "../../../data/punchline";
import { confetti } from "../../../lib/confetti";
import { gsap, reduced } from "../../../lib/anim";
import { sfx } from "../../../lib/sfx";
import { END_BEATS } from "../../../shared/punchline";
import { usePenaltyText } from "../../../store";
import { cue, countUp, usePassed, usePhaseTimeline } from "./clock";
import { fit, hemOf, roomy, type Box } from "./fit";
import { Gloss, joined, Letters, Line, pic, type StageProps, type Tx } from "./pieces";
import { say } from "./voice";

gsap.registerPlugin(Flip);

/** A title's row on a phone, and how much of the next one shows when they don't all fit. */
const ROW = { least: 43, usual: 48, most: 60 };
const HEAD = 0.62;

/**
 * The prizes. The golden mic comes up in the dark, and somebody gets it; then the night's best line has
 * the light to itself for a moment, and everyone who wrote goes home with a title. What is left on the
 * screen is the whole night on one page.
 */
export function Ending({ v, who, now, sound, voice = false, tx, mode, me, lang, box, canvas }: StageProps & { tx: Tx; box: Box; canvas: RefObject<HTMLCanvasElement | null> }) {
  const root = useRef<HTMLDivElement>(null);
  const tv = mode === "tv";
  const custom = usePenaltyText().isCustom;
  const wide = tv || box.w > box.h * 1.15;
  const ranked = v.players.slice().sort((a, b) => (v.scores[b] ?? 0) - (v.scores[a] ?? 0));
  const winners = (v.winners ?? []).filter((p) => v.players.includes(p));
  const top = winners.length ? winners : ranked.slice(0, 1);
  const best = v.best?.[0];
  /** (开口说: what they said is in the room, not on the phone) */
  const bestText = best?.said ? tx(`${who(best.by).name}说的那句`, `What ${who(best.by).name} said`) : (best?.text ?? "");
  const [flipped, setFlipped] = useState(false);
  const open = usePassed(v.phaseAt + END_BEATS.best, now) || flipped;
  const flip = useRef<ReturnType<typeof Flip.getState> | null>(null);
  const nameOf = (pid: string) => (pid === me ? tx("你", "You") : who(pid).name);
  const names = joined(top.map(nameOf), lang);
  const said = joined(
    top.map((p) => who(p).name),
    lang,
  );

  /** the height there is, between the bars */
  const roof = box.top + hemOf(box);
  const room = tv ? box.h : box.bottom - roof;
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || !box.ready) return;
    const desk = !tv && roomy(box);
    const name = el.querySelector<HTMLElement>(".pn-won-name");
    // (sideways they stand in a column of their own: `.pn-end.is-wide` in show.css)
    const column = Math.min(desk ? 260 : 180, Math.max(150, box.w * 0.24) - 20);
    if (name) fit(name, open ? (tv ? 400 : wide ? column : box.w - 210) : box.w - (tv ? 300 : 40), open ? (tv ? 120 : 56) : tv ? 210 : Math.min(110, room * 0.19), tv ? 34 : open ? 14 : 20, open ? (tv ? 72 : 34) : tv ? 148 : 84);
    const line = el.querySelector<HTMLElement>(".pn-best-line");
    const card = el.querySelector<HTMLElement>(".pn-best");
    const set = (max: number) => line && card && fit(line, card.clientWidth - (tv ? 150 : 44), tv ? (ranked.length > 6 ? 176 : ranked.length > 4 ? 208 : 330) - (best?.gloss ? 22 : 0) : desk ? 150 : wide ? 92 : 124, tv ? 40 : 18, max, 0.8);
    const large = tv ? (ranked.length > 4 ? 100 : 124) : desk ? 72 : wide ? 34 : 44;
    const night = el.querySelector<HTMLElement>(".pn-night");
    if (tv || !open || !night) {
      set(large);
      return;
    }
    // everyone's title on one page when there is any way to: the rows come closer, then the best line gives
    // a little; past that the next one shows its head at the bottom, so nobody takes the page for the whole of it
    const free = () => night.clientHeight - (card?.offsetHeight ?? 0) - 12;
    const sizes = [large, ...(desk ? [56, 44, 34] : wide ? [] : [38, 32])];
    /** the best line at the largest of these that leaves this much for the titles (or at the smallest) */
    const leave = (px: number) => {
      for (const max of sizes) {
        set(max);
        if (free() >= px || !line) return;
      }
    };
    leave(ROW.least * ranked.length);
    let row = free() / ranked.length;
    const all = row >= ROW.least;
    if (!all) {
      leave((2 + HEAD) * ROW.usual);
      row = free() / (Math.max(1, Math.floor(free() / ROW.usual - HEAD)) + HEAD);
    }
    el.style.setProperty("--row", `${Math.min(ROW.most, row).toFixed(1)}px`);
    el.dataset.more = all ? "0" : "1";
  }, [box, room, open, names, lang, tv, wide, bestText, best?.gloss, ranked.length]);

  usePhaseTimeline(
    (tl, q) => {
      const s = (ms: number) => ms / 1000;
      const { mic, winner, best: turn, line, titles } = END_BEATS;
      tl.fromTo(q(".pn-won-lead"), { y: -20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: "power3.out" }, 0.1);
      tl.fromTo(q(".pn-mic"), { yPercent: 130, rotate: 10 }, { yPercent: 0, rotate: 0, duration: 0.9, ease: "back.out(1.3)" }, s(mic) - 0.3);
      cue(tl, sound, 0.1, () => sfx.drumroll(s(winner) - 0.1));
      tl.fromTo(q(".pn-won-face"), { y: tv ? -420 : -260, scale: 0.5, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.6, ease: "bounce.out" }, s(winner) - 0.25);
      tl.fromTo(q(".pn-won-name"), { scale: 2.4, opacity: 0, rotate: -6 }, { scale: 1, opacity: 1, rotate: 0, duration: 0.45, ease: "back.out(1.8)" }, s(winner) + 0.15);
      tl.fromTo(q(".pn-won-score"), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.3 }, s(winner) + 0.5);
      const n = q(".pn-won-score b")[0];
      if (n) countUp(tl, n, 0, Number(n.dataset.n ?? 0), s(winner) + 0.5, 0.9);
      tl.fromTo(q(".pn-crown"), { scale: 0, rotate: -50 }, { scale: 1, rotate: -8, duration: 0.5, ease: "back.out(2.6)" }, s(winner) + 0.45);
      tl.call(() => confetti(canvas.current, { x: 0.5, y: 0.6, count: tv ? 340 : 170, spread: 120, power: tv ? 30 : 20 }), [], s(winner) + 0.2);
      cue(tl, sound, s(winner), () => sfx.win());
      cue(tl, sound, s(winner) + 0.3, () => sfx.cheer(3));
      cue(tl, voice, s(winner) - 1.6, () => say(tx("今晚的金话筒，颁给", "Tonight's golden mic goes to"), lang));
      cue(tl, voice, s(winner) + 0.1, () => say(tx(`${said}！`, `${said}!`), lang));
      // everything makes room
      tl.call(
        () => {
          if (root.current && !reduced()) flip.current = Flip.getState(root.current.querySelectorAll(".pn-mic, .pn-won-who"));
          setFlipped(true);
        },
        [],
        s(turn),
      );
      cue(tl, sound, s(turn), () => sfx.whoosh(0.5));
      tl.fromTo(q(".pn-best"), { xPercent: 110 }, { xPercent: 0, duration: 0.6, ease: "power4.out" }, s(turn) + 0.15);
      cue(tl, voice, s(turn) + 0.3, () => best && say(`${tx("今晚最佳神回复", "The line of the night")}。${lang === "zh" ? best.prompt.zh : best.prompt.en}`, lang));
      tl.fromTo(q(".pn-best-line"), { scale: 0.4, opacity: 0, rotate: -4 }, { scale: 1, opacity: 1, rotate: 0, duration: 0.5, ease: "back.out(1.7)" }, s(line));
      cue(tl, sound, s(line), () => sfx.slam(0.9));
      cue(tl, voice, s(line) + 0.1, () => best && say(bestText, lang));
      tl.fromTo(q(".pn-best > .pn-gloss"), { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.3 }, s(line) + 0.45);
      tl.fromTo(q(".pn-best-by"), { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.35 }, s(line) + 0.7);
      cue(tl, sound, s(line) + 0.8, () => sfx.applause(2.2));
      tl.fromTo(q(".pn-prize"), { y: 40, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.4, ease: "back.out(1.6)", stagger: 0.12 }, best ? s(titles) : s(turn) + 0.7);
      ranked.forEach((_, i) => cue(tl, sound, (best ? s(titles) : s(turn) + 0.7) + i * 0.12, () => sfx.pluck(2 + i, 0.5)));
    },
    root,
    v.phaseAt,
    now,
    [v.phaseAt, box.ready],
  );
  useLayoutEffect(() => {
    if (!flip.current || !root.current) return;
    Flip.from(flip.current, { duration: 0.8, ease: "power3.inOut", scale: true, targets: root.current.querySelectorAll(".pn-mic, .pn-won-who") });
    flip.current = null;
  }, [open]);

  const face = open ? (tv ? 150 : 64) : tv ? 196 : Math.round(Math.min(116, room * 0.21));
  return (
    <div className={`pn-end ${open ? "is-open" : ""} ${wide ? "is-wide" : ""} ${!tv && room < 200 ? "is-low" : ""}`} ref={root} style={{ paddingTop: tv ? 0 : roof, paddingBottom: tv ? 0 : box.h - box.bottom, ["--room" as string]: `${room}px` } as React.CSSProperties}>
      <section className="pn-won">
        <p className="pn-won-lead">{open ? tx("金话筒", "The Golden Mic") : tx("今晚的金话筒，颁给", "Tonight's golden mic goes to")}</p>
        <img className="pn-mic" src={pic("mic")} alt="" width={560} height={992} draggable={false} />
        <div className="pn-won-who">
          <span className="pn-won-faces">
            {top.slice(0, 4).map((pid) => (
              <span key={pid} className="pn-won-face">
                {who(pid).face(top.length > 1 ? face * 0.72 : face)}
                <img className="pn-crown" src={pic("crown")} alt="" width={240} height={200} draggable={false} />
              </span>
            ))}
          </span>
          <span className="pn-won-words">
            <strong className="pn-won-name">{names}</strong>
            <span className="pn-won-score tabular">
              <b data-n={v.scores[top[0]] ?? 0}>{v.scores[top[0]] ?? 0}</b> {tx("分", "points")}
            </span>
          </span>
        </div>
      </section>
      <div className="pn-night" tabIndex={open && !tv ? 0 : undefined}>
        {best && (
          <section className="pn-best">
            <p className="pn-best-kicker">
              <b>{tx("今晚最佳神回复", "Line of the night")}</b>
              <Line as="span" text={lang === "zh" ? best.prompt.zh : best.prompt.en} />
            </p>
            <strong className="pn-best-line" lang={/[\u4e00-\u9fff]/.test(bestText) ? "zh-CN" : "en"}>
              <Letters text={bestText} />
            </strong>
            <Gloss text={best.gloss} />
            <p className="pn-best-by">
              {who(best.by).face(tv ? 54 : 28)}
              <b>{nameOf(best.by)}</b>
              <span className="tabular">{best.sweep ? tx("全票通过", "Every single vote") : tx(`${best.votes}/${best.of} 票`, `${best.votes} of ${best.of} votes`)}</span>
            </p>
          </section>
        )}
        <ol className={`pn-prizes n${ranked.length}`}>
          {ranked.map((pid) => {
            const t = v.titles?.[pid];
            const last = !!v.last?.includes(pid);
            return (
              <li key={pid} className={`pn-prize ${pid === me ? "is-me" : ""}`} style={{ ["--c" as string]: who(pid).color } as React.CSSProperties}>
                {who(pid).face(tv ? 62 : 38)}
                <span className="pn-prize-who">
                  <b>{nameOf(pid)}</b>
                  <span className="tabular">{v.scores[pid] ?? 0}</span>
                </span>
                {t && (
                  <span className="pn-prize-what">
                    <strong>
                      {lang === "zh" ? PUNCH_TITLES[t].name.zh : PUNCH_TITLES[t].name.en}
                      {last && <em className="pn-prize-last">{custom ? tx("受罚", "Penalty") : tx("喝一杯", "Drink up")}</em>}
                    </strong>
                    <small>{lang === "zh" ? PUNCH_TITLES[t].why.zh : PUNCH_TITLES[t].why.en}</small>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
