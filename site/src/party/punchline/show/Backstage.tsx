import { Check } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { PUNCH_TIPS } from "../../../data/punchline";
import { gsap, reduced } from "../../../lib/anim";
import { art } from "../../../lib/art";
import { sfx } from "../../../lib/sfx";
import type { PunchView } from "../../../shared/protocol";
import { SAY_TITLE_MS } from "../../../shared/punchline";
import { cue, useCountdown, usePhaseTimeline } from "./clock";
import { hemOf, type Box } from "./fit";
import { Line, pic, type Lang, type StageProps, type Tx } from "./pieces";
import { say } from "./voice";

/** How long the round's name has the stage to itself (seconds). The first one says how it goes, and comes up behind the table's own curtain (online/table/Serve.tsx): it stays a little longer. */
export const titleS = (round: number) => (round === 1 ? 3.6 : 2.4);
/** (开口说: there is no writing after it, so it stays till the show starts) */
const ALONE_S = SAY_TITLE_MS / 1000 + 0.3;

/** 第 1 轮, 第 2 轮, 最后一击: the round's name lands on the closed curtain. */
export function RoundTitle({ v, lang, tx }: { v: PunchView; lang: Lang; tx: Tx }) {
  const final = v.round >= v.rounds;
  const n = final ? 3 : Math.min(2, v.round);
  const out = !!v.how?.say;
  return (
    <div className="pn-title">
      <img src={pic(`round-${n}-${lang}`)} alt={final ? tx("最后一击", "Last word") : tx(`第 ${v.round} 轮`, `Round ${v.round}`)} draggable={false} />
      <p>
        {final
          ? out
            ? tx("同一道题，每人说一句，再选三个最好笑的", "One prompt. Everybody says theirs, then you pick three")
            : tx("所有人写同一题，每人选三个最好笑的", "One prompt for everyone. Pick three favorites")
          : v.round === 1
            ? out
              ? tx("不用打字：两个人各说一句，其他人投票", "No typing: two people each say theirs. The rest vote")
              : tx("每题两个人写，其他人投票", "Two people answer each prompt. The rest vote")
            : tx("这一轮，分数翻倍", "Everything counts double")}
      </p>
    </div>
  );
}

/** The title's own beats, on whatever timeline it is in. */
export function titleBeats(tl: gsap.core.Timeline, q: (sel: string) => HTMLElement[], sound: boolean, s: number) {
  tl.set(q(".pn-title"), { autoAlpha: 1 }, 0);
  tl.fromTo(q(".pn-title img"), { scale: 3, rotate: -14, opacity: 0 }, { scale: 1, rotate: 0, opacity: 1, duration: 0.5, ease: "back.out(1.7)" }, 0.12);
  tl.fromTo(q(".pn-title p"), { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: "power3.out" }, 0.55);
  cue(tl, sound, 0.05, () => sfx.showtime());
  tl.to(q(".pn-title"), { autoAlpha: 0, y: -60, scale: 0.8, duration: 0.35, ease: "power2.in" }, s - 0.35);
}

/** On a phone: the least a face and its name take, side by side, and the space between two. */
const LEAST = 62;
const GAP = 8;
/** The words over the faces with the time left, the host's advice under them (both with the space beside them), and what stays free above and below. */
const HEAD = 124;
const TIP = 76;
const AIR = 24;

/**
 * While everyone writes: who is still at it (three dots, like a chat), who has sent theirs (an answer
 * nobody can read yet), the time left, and the host with something to say about being funny.
 */
export function Backstage({ v, who, now, sound, voice = false, tx, mode, me, lang, box }: StageProps & { tx: Tx; box: Box }) {
  const root = useRef<HTMLDivElement>(null);
  const tv = mode === "tv";
  /** 开口说: nobody is writing anything */
  const out = !!v.how?.say;
  usePhaseTimeline(
    (tl, q) => {
      const s = out ? ALONE_S : titleS(v.round);
      titleBeats(tl, q, sound, s);
      const final = v.round >= v.rounds;
      cue(tl, voice, 0.5, () => say(final ? tx("最后一轮", "Final round") : tx(`第 ${v.round} 轮`, `Round ${v.round}`), lang));
      tl.fromTo(q(".pn-back"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, s);
      tl.fromTo(q(".pn-writer"), { y: 40, scale: 0.6 }, { y: 0, scale: 1, duration: 0.45, ease: "back.out(1.9)", stagger: 0.06 }, s + 0.05);
    },
    root,
    v.phaseAt,
    now,
    [v.phaseAt, box.ready],
  );
  const left = useCountdown(v.endsAt, now);
  const done = v.players.length - v.writing.length;
  // (a small phone, or one on its side: who is still writing matters more than the host's advice)
  const top = box.top + hemOf(box);
  const room = box.bottom - top;
  const n = v.players.length;
  // the same number in every row: three and two rather than four and one, and five side by side where they fit
  const across = Math.max(1, box.w - 32);
  const rows = Math.ceil(n / Math.max(1, Math.floor((across + GAP) / (LEAST + GAP))));
  const per = Math.ceil(n / rows);
  const most = Math.min(76, Math.floor((across - (per - 1) * GAP) / per));
  /** how tall the faces are together: the dots over each, the face, the name (show.css), and the space between rows */
  const tall = (w: number, face: number) => rows * (w * 0.4 + face + 12 + 21) + (rows - 1) * 16;
  const full = Math.min(54, most - 8);
  const tight = !tv && room < tall(most, full) + HEAD + AIR;
  const tip = tv || (!tight && room >= tall(most, full) + HEAD + TIP + AIR);
  const face = tv ? (n > 6 ? 116 : 136) : tight ? Math.min(46, most - 8) : full;
  const wide = tight ? Math.min(66, most) : most;
  return (
    <div className="pn-write" ref={root} style={{ paddingTop: tv ? 0 : top, paddingBottom: tv ? 0 : box.h - box.bottom }}>
      <RoundTitle v={v} lang={lang} tx={tx} />
      <div className={`pn-back ${tight ? "is-tight" : ""}`} hidden={out}>
        <header className="pn-back-head">
          <h2>{tv ? tx("看手机，写下你的神回复", "Write it on your phone") : tx("等大家写完", "Waiting for the writers")}</h2>
          <span className="tabular">{tx(`${done}/${v.players.length} 写好了`, `${done} of ${v.players.length} ready`)}</span>
          {left > 0 && (
            <b className={`pn-clock tabular ${left <= 10 ? "is-late" : ""}`} role="timer" aria-label={tx(`还剩 ${left} 秒`, `${left} seconds left`)}>
              {left}
            </b>
          )}
        </header>
        <ul className={`pn-writers n${n}`} style={tv ? undefined : ({ ["--w"]: `${wide}px`, maxWidth: per * wide + (per - 1) * GAP + 1 } as React.CSSProperties)}>
          {v.players.map((pid) => (
            <Writer key={pid} done={!v.writing.includes(pid)} sound={sound} color={who(pid).color} face={who(pid).face(face)} name={pid === me ? tx("你", "You") : who(pid).name} seed={pid} />
          ))}
        </ul>
        {tip && <Host lang={lang} at={v.phaseAt} now={now} />}
      </div>
    </div>
  );
}

/** Someone writing: dots over their head, then an answer blacked out. */
function Writer({ done, sound, color, face, name, seed }: { done: boolean; sound: boolean; color: string; face: ReactNode; name: string; seed: string }) {
  const ref = useRef<HTMLLIElement>(null);
  const was = useRef(done);
  useEffect(() => {
    if (done && !was.current && ref.current) {
      if (sound) sfx.pop();
      if (!reduced()) {
        gsap.fromTo(ref.current.querySelector(".pn-said"), { scale: 0.2, rotate: -20 }, { scale: 1, rotate: 0, duration: 0.55, ease: "back.out(2.6)" });
        gsap.fromTo(ref.current.querySelector(".pn-writer-face"), { y: 0 }, { y: -18, duration: 0.18, yoyo: true, repeat: 1, ease: "power2.out" });
      }
    }
    was.current = done;
  }, [done, sound]);
  // (how long the blacked-out words look says nothing: it comes from their seat)
  const w = [...seed].reduce((a, c) => a + c.charCodeAt(0), 0);
  const first = 34 + (w % 4) * 6;
  return (
    <li className={`pn-writer ${done ? "is-done" : ""}`} ref={ref} style={{ ["--c" as string]: color } as React.CSSProperties}>
      <span className="pn-said" aria-hidden="true">
        {done ? (
          <>
            <i style={{ width: `${first}%` }} />
            <i style={{ width: `${Math.min(26 + (w % 3) * 8, 86 - first)}%` }} />
            <i style={{ width: `${48 + (w % 5) * 7}%` }} />
          </>
        ) : (
          <span className="pn-dots">
            <i />
            <i />
            <i />
          </span>
        )}
      </span>
      <span className="pn-writer-face">
        {face}
        {done && (
          <span className="pn-ok">
            <Check strokeWidth={3.6} aria-hidden="true" />
          </span>
        )}
      </span>
      <b>{name}</b>
    </li>
  );
}

const TIP_MS = 7000;
/** The host's tips on being funny, one at a time, the same one on every screen. */
export function Host({ lang, at, now }: { lang: Lang; at: number; now: () => number }) {
  const [n, setN] = useState(() => Math.floor((now() - at) / TIP_MS));
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const id = window.setInterval(() => setN(Math.floor((now() - at) / TIP_MS)), 500);
    return () => window.clearInterval(id);
  }, [at, now]);
  useLayoutEffect(() => {
    if (reduced() || !ref.current) return;
    const tw = gsap.fromTo(ref.current.querySelector("p"), { scale: 0.7, opacity: 0, rotate: -3 }, { scale: 1, opacity: 1, rotate: 0, duration: 0.45, ease: "back.out(1.9)" });
    const body = gsap.fromTo(ref.current.querySelector("img"), { y: 0 }, { y: -10, duration: 0.16, yoyo: true, repeat: 3, ease: "power1.inOut" });
    return () => {
      tw.kill();
      body.kill();
    };
  }, [n]);
  const tip = PUNCH_TIPS[(((Math.floor(at / 1000) + n) % PUNCH_TIPS.length) + PUNCH_TIPS.length) % PUNCH_TIPS.length];
  return (
    <div className="pn-tip" ref={ref}>
      <img src={art("mascot", n % 2 ? "wave" : "wow")} alt="" draggable={false} />
      <Line as="p" text={lang === "zh" ? tip.zh : tip.en} />
    </div>
  );
}
