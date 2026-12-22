/**
 * 跨年 (and 春节) on the big screen (Dec 21). The evening before, the time left and the song the most
 * want as the new year's first, beside what's next. The last ten seconds take the stage: the record,
 * the number on it, a hit a second, everyone's 团子 jumping. Midnight: the year, fireworks, and the
 * room puts that song on under them. With the video over the whole TV, over that too. The host can
 * turn it off; with reduced motion the number only changes and nothing flies.
 */
import { useEffect, useRef, type CSSProperties } from "react";
import { confetti } from "../../../lib/confetti";
import { ahead, leftText, MIDNIGHT } from "../../../shared/dj/midnight";
import { SFX } from "../../../shared/dj/sfx";
import type { DjView } from "../../../shared/protocol";
import type { SfxPlayer } from "../sfx/player";
import type { Speaker } from "../speaker/speaker";
import { Toy } from "../toys";
import type { Near } from "./clock";
import { fireworks } from "./fireworks";
import { countSound } from "./sound";

const GELS = ["--gel-honey", "--gel-coral", "--gel-pink", "--gel-orchid", "--gel-violet", "--gel-periwinkle", "--gel-cyan", "--gel-aqua", "--gel-jade", "--gel-lime", "--gel-lemon"];
const SPARKS: Record<"nye" | "cny", string[]> = {
  nye: ["#ffcf6b", "#ff5fa2", "#31b9ff", "#b072ff", "#4be38f", "#fff3dc"],
  cny: ["#ffcf6b", "#ff4f45", "#ff8a6b", "#ffd36b", "#fff3dc"],
};
const sfxAt = (id: string) => SFX.findIndex((x) => x.id === id);
/** what goes off with the year, and when, in ms */
const BANGS: Record<"nye" | "cny", [string, number][]> = {
  nye: [["hype-explosion", 0], ["dj-airhorn", 700], ["hype-explosion", 2300]],
  cny: [["hype-explosion", 0], ["hype-gong", 500], ["hype-explosion", 2300]],
};

/** Beside what's next: how long to midnight, and the song ahead. */
export function MidnightChip({ near, v, zh }: { near: Near; v: DjView; zh: boolean }) {
  if (near.left <= MIDNIGHT.countS || near.left > MIDNIGHT.chipS) return null;
  const best = ahead(v.first?.list ?? []);
  return (
    <aside className={`tvx-mid-chip${near.left <= 60 ? " is-soon" : ""}`}>
      <Toy name={near.on.kind} />
      <span>
        <small>{zh ? `离${near.on.kind === "nye" ? ` ${near.on.word.zh} ` : near.on.word.zh}还有` : near.on.kind === "nye" ? `Until ${near.on.word.en}` : "Until the new year"}</small>
        <b className="tabular">{leftText(near.left)}</b>
      </span>
      <p>
        <small>{zh ? "第一首歌" : "First song"}</small>
        <b>{best ? best.text : zh ? "手机上选" : "Pick it on your phone"}</b>
        {best && <em>{zh ? `${best.votes.length} 票` : `${best.votes.length} ${best.votes.length === 1 ? "vote" : "votes"}`}</em>}
      </p>
    </aside>
  );
}

export function MidnightShow({ near, v, zh, light, speaker, sfx, boil, tell }: { near: Near; v: DjView; zh: boolean; light: boolean; speaker: Speaker | null; sfx: React.RefObject<SfxPlayer | null>; boil: () => void; tell: () => void }) {
  const { on, left } = near;
  const count = left > 0 && left <= MIDNIGHT.countS;
  const here = left <= 0 && left > -MIDNIGHT.showS;
  const sky = useRef<HTMLCanvasElement>(null);
  const paper = useRef<HTMLCanvasElement>(null);
  const latest = useRef({ speaker, boil, tell });
  latest.current = { speaker, boil, tell };

  // each second's hit, on it
  const said = useRef<number | null>(null);
  useEffect(() => {
    if ((!count && left !== 0) || said.current === left) return;
    said.current = left;
    const sp = latest.current.speaker;
    if (sp && sp.ctx.state === "running") countSound(sp.ctx, left);
  }, [count, left]);

  useEffect(() => {
    if (!here) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timers = BANGS[on.kind].map(([id, ms]) => window.setTimeout(() => void sfx.current?.play(sfxAt(id)), ms));
    latest.current.boil();
    const stop = calm ? () => {} : fireworks(sky.current, { ms: (MIDNIGHT.showS - 2) * 1000, light, colors: SPARKS[on.kind] });
    if (!calm)
      for (let i = 0; i < 6; i++)
        timers.push(
          window.setTimeout(() => {
            const n = light ? 60 : 130;
            confetti(paper.current, { x: 0.04, y: 0.98, count: n, angle: -62, spread: 34, power: 29 });
            confetti(paper.current, { x: 0.96, y: 0.98, count: n, angle: -118, spread: 34, power: 29 });
          }, i * 1100),
        );
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [here, on.key]);

  // the room hears it from the speaker: its first song goes on (said again until the room has it)
  const done = v.first?.done === on.key;
  const due = left <= 0 && left > -60 && !done && !!speaker;
  useEffect(() => {
    if (!due) return;
    latest.current.tell();
    const id = window.setInterval(() => latest.current.tell(), 2500);
    return () => window.clearInterval(id);
  }, [due]);

  if (!count && !here) return null;
  const gel = GELS[((left % GELS.length) + GELS.length) % GELS.length];
  return (
    <section className={`tvx-mid is-${on.kind} ${here ? "is-here" : "is-count"}`} style={{ "--n": `var(${!here ? gel : on.kind === "cny" ? "--gel-vermilion" : "--gel-honey"})` } as CSSProperties} role="status" aria-label={here ? `${zh ? on.word.zh : on.word.en}, ${zh ? on.hello.zh : on.hello.en}` : String(left)}>
      <canvas ref={sky} className="tvx-mid-sky" width={light ? 800 : 1600} height={light ? 450 : 900} aria-hidden="true" />
      {count ? (
        <div className="tvx-mid-disc" aria-hidden="true">
          <svg viewBox="0 0 720 720">
            <circle cx="360" cy="360" r="346" />
            <circle cx="360" cy="360" r="346" pathLength={10} strokeDasharray={`${left - 1} 10`} />
          </svg>
          <b key={left} className={left === 10 ? "is-ten" : undefined}>
            {left}
          </b>
        </div>
      ) : (
        <div className="tvx-mid-year" aria-hidden="true">
          <b className={zh || on.kind === "nye" ? undefined : "is-long"}>
            {Array.from(zh ? on.word.zh : on.word.en).map((c, i) => (
              <span key={i} style={{ "--i": i } as CSSProperties}>
                {c === " " ? "\u00a0" : c}
              </span>
            ))}
          </b>
          <em>{zh ? on.hello.zh : on.hello.en}</em>
        </div>
      )}
      <canvas ref={paper} className="tvx-mid-paper" aria-hidden="true" />
    </section>
  );
}
