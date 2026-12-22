import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { SeatFace } from "../../online/People";
import { useRoom } from "../../online/RoomContext";
import type { DramaView } from "../../shared/protocol";
import { Bi, useConfetti, useLang, useSeats } from "../../tv/show";
import { creditsSeconds, nightAwards, type Award } from "./awards";
import { AwardIcon, creditBlocks, makePoster, NightLine, posterOf, useCeremony, useCeremonySounds } from "./ceremony";
import { AwardScene, Bows, CHAMPAGNE, named, useGuests } from "./Gala";
import { art, TrophyArt, type Actor } from "./parts";
import { colorOfSeat } from "./Puppet";
import { lookFor, puppetSvg, svgUrl } from "./puppetArt";
import { TossArt } from "./toss";
import type { Clip } from "./replay";
import { clipSeconds, ReplayPlayer } from "./TvReplay";

/**
 * 谢幕颁奖典礼 on the big screen: the opening under sweeping spotlights; each award named with its
 * nominees, a drum roll, then the winner in the light with the trophy, the number, confetti and
 * applause; the scores on the podium; the night's credits rolling like a film's; and last the
 * poster of the night, to save from a phone.
 */
export function TvCeremony({ v, sound, clips = [], onReplay }: { v: DramaView; sound: boolean; clips?: { clip: Clip; title: string }[]; onReplay?: (on: boolean) => void }) {
  const { zh } = useLang();
  const { players, name, seat } = useSeats();
  const ids = players.map((s) => s.id);
  const guest = useGuests(v, ids, name, seat, (pid, size) => <SeatFace seat={seat(pid)} size={size} />);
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
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (step.k !== "award" || !step.open) return;
    // out of whoever has it, not over the award's name
    const show = root.current?.closest(".tvx")?.getBoundingClientRect();
    const who = Array.from(root.current?.querySelectorAll(".dm-actor.is-best .dm-actor-figure") ?? [], (el) => el.getBoundingClientRect());
    if (!show || !who.length) return;
    for (const r of who) burst({ x: (r.left + r.width / 2 - show.left) / show.width, y: (r.top + r.height * 0.4 - show.top) / show.height, count: Math.round(180 / who.length), spread: 110, colors: CHAMPAGNE });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);
  const lit = step.k === "intro" || (step.k === "award" && step.open);
  return (
    <div className={`tvd-cer is-${step.k}`} ref={root}>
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
      {step.k === "award" && awards[step.i] && (
        <>
          <div className="tvd-theatre is-gala" key={step.i}>
            <AwardScene a={awards[step.i]} i={step.i} n={awards.length} open={step.open} guest={guest} icon={<AwardIcon k={awards[step.i].key} />} />
          </div>
          {step.open ? (
            <p className="tvd-gala-say">
              <strong>{named(awards[step.i].winners, name, zh)}</strong>
              <span>{awards[step.i].stat(zh)}</span>
            </p>
          ) : (
            <p className="tvd-gala-say is-waiting">{zh ? awards[step.i].ask.zh : awards[step.i].ask.en}</p>
          )}
        </>
      )}
      {step.k === "podium" && (
        <>
          <div className="tvd-theatre is-gala">
            <Bows v={v} ids={ids} guest={guest} beside={4} sound={sound} onLand={() => burst({ x: 0.5, y: 0.5, count: 280, spread: 120, power: 28, colors: CHAMPAGNE })} />
          </div>
          <div className="tvd-gala-say is-stars">
            <strong>{zh ? "今晚的影帝影后" : "Tonight's stars"}</strong>
            <NightLine v={v} zh={zh} />
          </div>
        </>
      )}
      {step.k === "montage" && <Montage clips={clips} />}
      {step.k === "credits" && <Credits v={v} ids={ids} since={into()} />}
      {step.k === "done" && <PosterStage v={v} awards={awards} ids={ids} guest={guest} />}
    </div>
  );
}

/** The night's credits, rolling up the screen like a film's (with reduced motion: standing, a page at a time). */
function Credits({ v, ids, since }: { v: DramaView; ids: string[]; since: number }) {
  const { zh } = useLang();
  const { name, seat } = useSeats();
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
            {/* who that was, as they stood on stage (still pictures: a long night has a hundred of them) */}
            {b.cast && (
              <p className="tvd-roll-cast" aria-hidden="true">
                {b.cast.map((c, k) => {
                  const s = seat(c.pid);
                  return s && <img key={c.pid} src={svgUrl(puppetSvg(lookFor(c.wears, s.uid ?? s.id, colorOfSeat(s), c.palace), k % 2 ? "laugh" : "love", k % 3 === 1, k % 2 ? [20, 108] : [30, 30]))} alt="" />;
                })}
              </p>
            )}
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
function PosterStage({ v, awards, ids, guest }: { v: DramaView; awards: Award[]; ids: string[]; guest: (pid: string) => Actor }) {
  const { zh, lang } = useLang();
  const { name } = useSeats();
  const [src, setSrc] = useState<string | null>(null);
  const made = useRef<string | null>(null);
  useEffect(() => {
    let gone = false;
    makePoster(posterOf(v, awards, guest, name, ids, lang)).then(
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
