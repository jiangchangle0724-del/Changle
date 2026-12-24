import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { SeatFace } from "../../online/People";
import { useRoom } from "../../online/RoomContext";
import type { DramaView, SeatView } from "../../shared/protocol";
import { Bi, useConfetti, useLang, useSeats } from "../../tv/show";
import { creditsSeconds, nightAwards, type Award } from "./awards";
import { AwardIcon, creditBlocks, makePoster, NightLine, posterOf, useCeremony, useCeremonySounds } from "./ceremony";
import { AwardScene, Bows, CHAMPAGNE, named, Opening, useGuests } from "./Gala";
import { type Actor } from "./parts";
import { colorOfSeat } from "./Puppet";
import type { NightPaper } from "./nightPapers";
import { lookFor, puppetSvg, svgUrl } from "./puppetArt";
import { TossArt } from "./toss";
import type { Clip } from "./replay";
import { clipSeconds, ReplayPlayer } from "./TvReplay";

/**
 * 谢幕颁奖典礼 on the big screen: the opening under sweeping spotlights; each award named with its
 * nominees, a drum roll, then the winner in the light with the trophy, the number, confetti and
 * applause; the scores on the podium; the night's credits rolling like a film's, with what the
 * papers said about each act; and last the poster of the night and its front pages, one after
 * another, to save from a phone.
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
  const papers = useNightPapers(v, name, seat);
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
      {(step.k === "pre" || step.k === "intro") && (
        <>
          <div className="tvd-theatre is-gala">
            <Opening v={v} ids={ids} guest={guest} intro={step.k === "intro"} sound={sound} />
          </div>
          <div className="tvd-gala-say">
            <NightLine v={v} zh={zh} />
          </div>
        </>
      )}
      {step.k === "award" && awards[step.i] && (
        <>
          <div className="tvd-theatre is-gala" key={step.i}>
            <AwardScene a={awards[step.i]} i={step.i} n={awards.length} open={step.open} guest={guest} icon={<AwardIcon k={awards[step.i].key} />} rise={!step.i} sound={sound} />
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
      {step.k === "credits" && <Credits v={v} ids={ids} since={into()} papers={papers} />}
      {step.k === "done" && <PosterStage v={v} awards={awards} ids={ids} guest={guest} papers={papers} />}
    </div>
  );
}

/** 客厅日报, what it said all night (nightPapers.ts, loaded now: it has all of its words). */
function useNightPapers(v: DramaView, name: (pid: string) => string, seat: (pid: string) => SeatView | undefined): NightPaper[] {
  const [papers, setPapers] = useState<NightPaper[]>([]);
  useEffect(() => {
    let gone = false;
    import("./nightPapers").then(
      (m) => gone || setPapers(m.nightPapers(v, name, seat)),
      () => {
        /* the night ends without them */
      },
    );
    return () => {
      gone = true;
    };
  }, [v.acts?.length]); // eslint-disable-line react-hooks/exhaustive-deps
  return papers;
}

/** The night's credits, rolling up the screen like a film's (with reduced motion: standing, a page at a time). */
function Credits({ v, ids, since, papers }: { v: DramaView; ids: string[]; since: number; papers: NightPaper[] }) {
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
            {papers
              .filter((p) => b.key === `act${p.i}`)
              .map((p) => (
                <p key={p.i} className="tvd-roll-paper">
                  {zh ? p.page.head.zh : p.page.head.en}
                </p>
              ))}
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

/** After the credits: how long each picture stands (ms), and the most front pages that take a turn. */
const TURN_MS = 9000;
const TURNS = 12;

/** The poster of the night, drawn here too, and how to take it home; then its front pages, in turn with it for as long as the screen is on. */
function PosterStage({ v, awards, ids, guest, papers }: { v: DramaView; awards: Award[]; ids: string[]; guest: (pid: string) => Actor; papers: NightPaper[] }) {
  const { zh, lang } = useLang();
  const { name } = useSeats();
  const list = papers.slice(-TURNS);
  const [at, setAt] = useState(0);
  const [up, setUp] = useState<{ src: string; paper: NightPaper | null } | null>(null);
  // (each is drawn once, when its turn first comes)
  const drawn = useRef(new Map<string, string>());
  useEffect(() => {
    let gone = false;
    let id = 0;
    const paper = at ? (list[at - 1] ?? null) : null;
    const key = `${lang}${paper ? paper.i : "poster"}`;
    const next = (ms: number) => {
      if (!gone && list.length) id = window.setTimeout(() => setAt((k) => (k + 1) % (list.length + 1)), ms);
    };
    const show = (src: string) => {
      drawn.current.set(key, src);
      if (gone) return;
      setUp({ src, paper });
      next(TURN_MS);
    };
    const had = drawn.current.get(key);
    if (had) show(had);
    else
      (paper ? import("./nightPapers").then((m) => m.printed(paper, lang)) : makePoster(posterOf(v, awards, guest, name, ids, lang))).then(
        (m) => show(m.src),
        // no picture on the screen: the phones still make theirs
        () => next(400),
      );
    return () => {
      gone = true;
      window.clearTimeout(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, lang, list.length]);
  useEffect(() => {
    const all = drawn.current;
    return () => {
      for (const src of all.values()) URL.revokeObjectURL(src);
      all.clear();
    };
  }, []);
  return (
    <div className="tvd-poster">
      {up ? <img key={up.src} className="tvd-poster-img" src={up.src} alt="" /> : <i className="tvd-poster-img is-blank" aria-hidden="true" />}
      <div className="tvd-poster-say">
        <h2>
          <Bi t={up?.paper ? { zh: "今晚的头版", en: "Tonight's front pages" } : { zh: "今晚的战报", en: "Tonight's poster" }} />
        </h2>
        <p>
          {up?.paper
            ? zh
              ? "手机上也有。点开存下来，发给上了头版的人。"
              : "They're on your phone too. Open one, save it, and send it to whoever made the front page."
            : zh
              ? "在手机上点「保存今晚的战报」，带它回家，发给没来的朋友。"
              : "Tap “Save tonight's poster” on your phone to take it home, and send it to whoever missed it."}
        </p>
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
