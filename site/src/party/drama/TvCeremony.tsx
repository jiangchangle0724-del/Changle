import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { SeatFace } from "../../online/People";
import { useRoom } from "../../online/RoomContext";
import type { DramaView } from "../../shared/protocol";
import { Bi, useConfetti, useLang, useSeats } from "../../tv/show";
import { creditsSeconds, nightAwards, type Award } from "./awards";
import { AwardIcon, awardCount, creditBlocks, makePoster, NightLine, posterOf, useCeremony, useCeremonySounds } from "./ceremony";
import { art, TrophyArt } from "./parts";
import { TossArt } from "./toss";
import type { Clip } from "./replay";
import { clipSeconds, ReplayPlayer } from "./TvReplay";

/** the gold of the trophy, the cream of the spotlight, the rose, the moon */
const CHAMPAGNE = ["#ffcf6b", "#fff1c9", "#ff9cc5", "#f5f4fd"];

/**
 * 谢幕颁奖典礼 on the big screen: the opening under sweeping spotlights; each award named with its
 * nominees, a drum roll, then the winner in the light with the trophy, the number, confetti and
 * applause; the scores on the podium; the night's credits rolling like a film's; and last the
 * poster of the night, to save from a phone.
 */
export function TvCeremony({ v, sound, podium, clips = [], onReplay }: { v: DramaView; sound: boolean; podium: ReactNode; clips?: { clip: Clip; title: string }[]; onReplay?: (on: boolean) => void }) {
  const { zh } = useLang();
  const { players, name } = useSeats();
  const ids = players.map((s) => s.id);
  const awards = useMemo(() => nightAwards(v, ids), [v.acts, v.night, ids.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  // the night's best moments, when this screen's camera filmed them
  const montage = Math.min(54, clips.reduce((n, c) => n + clipSeconds(c.clip) + 1.2, 0));
  const { step, index, into } = useCeremony(v, awards.length, montage);
  useEffect(() => {
    onReplay?.(step.k === "montage");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step.k]);
  useCeremonySounds(step, index, sound, v.voice !== false ? { zh, awards, name } : null);
  const burst = useConfetti();
  useEffect(() => {
    if (step.k === "award" && step.open) burst({ x: 0.5, y: 0.42, count: 160, colors: CHAMPAGNE });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);
  const lit = step.k === "intro" || (step.k === "award" && step.open);
  return (
    <div className={`tvd-cer is-${step.k}`}>
      <div className={`tvd-cer-beams ${lit ? "is-on" : ""}`} aria-hidden="true">
        <i />
        <i />
      </div>
      {step.k === "pre" && (
        <div className="tvd-pre">
          <img className="tvd-pre-l" src={art("curtain")} alt="" draggable={false} />
          <img className="tvd-pre-r" src={art("curtain")} alt="" draggable={false} />
          <div className="tvd-pre-say">
            <h1>
              <Bi t={{ zh: "今晚的演出到此结束", en: "That's the show" }} />
            </h1>
            <p>{zh ? "颁奖典礼马上开始" : "The awards are next"}</p>
          </div>
        </div>
      )}
      {step.k === "intro" && (
        <div className="tvd-cer-intro">
          <span className="tvd-cer-trophy" aria-hidden="true">
            <TrophyArt />
          </span>
          <h1 className="tvd-cer-title">
            <Bi t={{ zh: "颁奖典礼", en: "The Awards" }} />
          </h1>
          <p className="tvd-cer-night">
            <NightLine v={v} zh={zh} />
          </p>
        </div>
      )}
      {step.k === "award" && awards[step.i] && <AwardStage key={step.i} a={awards[step.i]} i={step.i} n={awards.length} open={step.open} />}
      {step.k === "podium" && podium}
      {step.k === "montage" && <Montage clips={clips} />}
      {step.k === "credits" && <Credits v={v} ids={ids} since={into()} />}
      {step.k === "done" && <PosterStage v={v} awards={awards} ids={ids} />}
    </div>
  );
}

/** One award: named, its nominees in the dark; then the light on whoever takes it. */
function AwardStage({ a, i, n, open }: { a: Award; i: number; n: number; open: boolean }) {
  const { zh } = useLang();
  const { seat, name } = useSeats();
  // a single name in the running would give it away: a sealed envelope instead, until it opens
  const sealed = a.nominees.length <= a.winners.length;
  const people = open ? (sealed ? a.winners : a.nominees) : sealed ? [] : a.nominees;
  return (
    <div className={`tvd-award ${open ? "is-open" : ""}`}>
      <p className="tvd-award-count">{awardCount(i, n, zh)}</p>
      <span className="tvd-award-icon" aria-hidden="true">
        <AwardIcon k={a.key} />
      </span>
      <h2 className="tvd-award-title">
        <Bi t={a.title} />
      </h2>
      <p className="tvd-award-why">{zh ? a.why.zh : a.why.en}</p>
      {sealed && !open ? (
        <div className="tvd-envelope" aria-hidden="true">
          <span>?</span>
        </div>
      ) : (
        <div className="tvd-award-people">
          {people.map((pid, k) => {
            const win = a.winners.includes(pid);
            return (
              <div key={pid} className={`tvd-award-person ${open && win ? "is-win" : ""} ${open && !win ? "is-out" : ""}`} style={{ ["--k" as string]: k } as CSSProperties}>
                <span className="tvd-award-face">
                  <SeatFace seat={seat(pid)} size={168} />
                </span>
                <strong className="tvd-award-name">{name(pid)}</strong>
              </div>
            );
          })}
        </div>
      )}
      <p className="tvd-award-stat">{open ? a.stat(zh) : zh ? "揭晓……" : "And it goes to…"}</p>
    </div>
  );
}

/** The night's credits, rolling up the screen like a film's (with reduced motion: standing, a page at a time). */
function Credits({ v, ids, since }: { v: DramaView; ids: string[]; since: number }) {
  const { zh } = useLang();
  const { name } = useSeats();
  const { room } = useRoom();
  const blocks = creditBlocks(v, name, room?.host ?? null, ids, zh);
  const dur = creditsSeconds(v.acts?.length ?? 0);
  return (
    <div className="tvd-roll">
      <div className="tvd-roll-track" style={{ ["--dur" as string]: `${dur}s`, ["--late" as string]: `${-Math.max(0, since)}s` } as CSSProperties}>
        {blocks.map((b) => (
          <section key={b.key} className={`tvd-roll-block ${b.key === "top" ? "is-top" : ""}`}>
            <h3>{b.head}</h3>
            {b.title && <p className="tvd-roll-title">{b.title}</p>}
            {b.rows.map((r, k) => (
              <p key={k} className="tvd-roll-row">
                <span>{r.left}</span>
                <span>{r.right}</span>
              </p>
            ))}
            {b.notes.map((x, k) => (
              <p key={k} className="tvd-roll-note">
                {x}
              </p>
            ))}
            {b.cheer && (
              <p className="tvd-roll-cheer">
                <span>
                  <TossArt kind="rose" />
                  {b.cheer[0]}
                </span>
                <span>
                  <TossArt kind="tomato" />
                  {b.cheer[1]}
                </span>
              </p>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}

/** The poster of the night, drawn here too, and how to take it home. */
function PosterStage({ v, awards, ids }: { v: DramaView; awards: Award[]; ids: string[] }) {
  const { zh, lang } = useLang();
  const { seat, name } = useSeats();
  const [src, setSrc] = useState<string | null>(null);
  const made = useRef<string | null>(null);
  useEffect(() => {
    let gone = false;
    makePoster(posterOf(v, awards, seat, name, ids, lang)).then(
      (m) => {
        if (gone) return URL.revokeObjectURL(m.src);
        made.current = m.src;
        setSrc(m.src);
      },
      () => {
        /* no poster on the screen: the phones still make theirs */
      },
    );
    return () => {
      gone = true;
      if (made.current) URL.revokeObjectURL(made.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);
  return (
    <div className="tvd-poster">
      {src && <img className="tvd-poster-img" src={src} alt="" />}
      <div className="tvd-poster-say">
        <h2>
          <Bi t={{ zh: "今晚的战报", en: "Tonight's poster" }} />
        </h2>
        <p>{zh ? "在手机上点「保存今晚的战报」，带它回家，发给没来的朋友。" : "Tap “Save tonight's poster” on your phone to take it home, and send it to whoever missed it."}</p>
      </div>
    </div>
  );
}

/** The night's best moments, one after another, each with its act. */
function Montage({ clips }: { clips: { clip: Clip; title: string }[] }) {
  const { zh } = useLang();
  const [i, setI] = useState(0);
  const c = clips[i];
  return (
    <div className="tvd-montage">
      <h2 className="tvd-montage-title">
        <Bi t={{ zh: "今晚名场面", en: "Tonight's best moments" }} />
      </h2>
      {c && <ReplayPlayer key={i} clip={c.clip} title={c.title} onDone={() => setI((k) => k + 1)} />}
      {!c && <p className="tvd-montage-end">{zh ? "就这些，谢谢大家！" : "That's all. Thank you!"}</p>}
    </div>
  );
}
