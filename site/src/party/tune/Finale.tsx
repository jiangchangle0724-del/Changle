import { ExternalLink } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { labelArt, type Rec } from "../../data/records";
import { confetti } from "../../lib/confetti";
import { reduced, setLight } from "../../lib/motion";
import { sfx } from "../../lib/sfx";
import { useStore } from "../../store";
import { Buddy, useLooks } from "./Buzzers";
import { PTS_COLOR, ScoreDisc, type Cut } from "./ScoreDisc";
import { tuneChoice } from "./parts";
import type { RoundLog } from "./Table";
import type { Track } from "./tracks";
import "../../ui/base.css";
import "./finale.css";

type Person = { id: string; name: string };

/** what someone who got this much of a record is called */
export function verdict(share: number, zh: boolean) {
  if (share >= 0.999) return zh ? "满分，行走的曲库" : "Perfect. A walking jukebox";
  if (share >= 0.8) return zh ? "KTV 麦霸" : "Karaoke royalty";
  if (share >= 0.55) return zh ? "耳朵很灵" : "Sharp ears";
  if (share >= 0.3) return zh ? "热身完毕，再来一张" : "Warmed up. One more record";
  return zh ? "这张不熟，换一张试试" : "Not your record. Try another";
}

/** The one line at the end: who won, or what a score like that makes you. `ranked`: the best first. */
export function headline(ranked: { name: string; score: number }[], songs: number, zh: boolean) {
  const top = ranked[0]?.score ?? 0;
  if (ranked.length < 2) return verdict(songs ? top / (songs * 3) : 0, zh);
  const won = top > 0 ? ranked.filter((p) => p.score === top).map((p) => p.name) : [];
  if (!won.length) return zh ? "一首都没猜到，再来一张" : "Not one! Another record?";
  if (won.length > 2) return zh ? `${won.length} 个人打平` : `A ${won.length}-way tie`;
  if (won.length === 2) return zh ? `${won[0]}和${won[1]}打平` : `${won[0]} and ${won[1]} tie`;
  return zh ? `${won[0]}赢了` : `${won[0]} wins`;
}

/** The end of a record: who won, standing on it; alone, the score pressed into a disc of your own; then every song that played. */
export function Finale({ rec, people, scores, log, tracks, note }: { rec: Rec; people: Person[]; scores: Record<string, number>; log: RoundLog[]; tracks: Track[]; /** a challenge's outcome, today's record's */ note?: React.ReactNode }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const looks = useLooks(people);
  const solo = people.length < 2;
  const paper = useRef<HTMLCanvasElement>(null);
  const ranked = useMemo(() => people.map((p) => ({ ...p, score: scores[p.id] ?? 0 })).sort((a, b) => b.score - a.score), [people, scores]);
  const top = ranked[0]?.score ?? 0;
  const winners = top > 0 ? ranked.filter((p) => p.score === top) : [];
  const most = log.length * 3;

  useEffect(() => {
    setLight(!solo && winners.length ? looks.get(winners[0].id)!.color : rec.gel);
    sfx.win();
    if (reduced()) return;
    const id = window.setTimeout(() => confetti(paper.current, { y: 0.42, count: 150, power: 19 }), solo ? 500 : 900);
    return () => window.clearTimeout(id);
    // once, as it opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cuts: Cut[] = log.map((r) => ({ pts: r.pts, color: r.pts ? (solo ? PTS_COLOR[r.pts] : (looks.get(r.pid ?? "")?.color ?? null)) : null }));
  const line = headline(ranked, log.length, zh);

  const steps = ranked.slice(0, 3);
  // the same score stands at the same height
  const place = (s: number) => ranked.findIndex((p) => p.score === s);
  return (
    <div className="fin" style={{ ["--gel" as string]: rec.gel } as CSSProperties}>
      <canvas className="fin-paper" ref={paper} aria-hidden="true" />
      <h2 className="fin-line">{line}</h2>
      {solo ? (
        <div className="fin-disc">
          <ScoreDisc cuts={cuts} gel={rec.gel} deep={rec.deep}>
            <strong className="tabular">{top}</strong>
            <small>{zh ? `满分 ${most}` : `of ${most}`}</small>
          </ScoreDisc>
        </div>
      ) : (
        <>
          <ol className={`fin-podium n${steps.length}`}>
            {steps.map((p, i) => (
              <li key={p.id} className={`is-${place(p.score) + 1}`} style={{ ["--tc" as string]: looks.get(p.id)!.color, ["--k" as string]: i } as CSSProperties}>
                <span className="fin-who">
                  <Buddy look={looks.get(p.id)!} mood={p.score === top && top > 0 ? "win" : "easy"} i={i} />
                </span>
                <span className="fin-step">
                  <strong className="tabular">{p.score}</strong>
                  <span>{p.name}</span>
                </span>
              </li>
            ))}
          </ol>
          {ranked.length > 3 && (
            <ul className="fin-rest">
              {ranked.slice(3).map((p) => (
                <li key={p.id} style={{ ["--tc" as string]: looks.get(p.id)!.color } as CSSProperties}>
                  <Buddy look={looks.get(p.id)!} mood={p.score === ranked[ranked.length - 1].score ? "lose" : "easy"} />
                  <span>{p.name}</span>
                  <b className="tabular">{p.score}</b>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {note}
      {log.length > 0 && (
        <section className="fin-songs">
          <h3>{zh ? "这张唱片放了" : "On this record"}</h3>
          <ol>
            {log.map((r, i) => {
              const t = tracks.find((x) => x.id === r.id);
              if (!t) return null;
              return <SongRow key={`${r.id}-${i}`} track={t} rec={rec} log={r} who={solo ? null : (people.find((p) => p.id === r.pid) ?? null)} look={solo ? null : (looks.get(r.pid ?? "") ?? null)} solo={solo} zh={zh} />;
            })}
          </ol>
        </section>
      )}
    </div>
  );
}

function SongRow({ track, rec, log, who, look, solo, zh }: { track: Track; rec: Rec; log: RoundLog; who: Person | null; look: ReturnType<ReturnType<typeof useLooks>["get"]> | null; solo: boolean; zh: boolean }) {
  const [bad, setBad] = useState(!track.art);
  const c = track.url ? { t: track.t, a: track.by, ae: track.byEn } : tuneChoice(track.id, zh);
  const inner = (
    <>
      {bad ? (
        <span className="fin-cover is-toy" aria-hidden="true">
          <img src={labelArt(rec)} alt="" />
        </span>
      ) : (
        <img className="fin-cover" src={track.art} alt="" loading="lazy" onError={() => setBad(true)} />
      )}
      <span className="fin-words">
        <strong>{c.t}</strong>
        <small>{zh ? c.a : c.ae}</small>
      </span>
      {track.link && <ExternalLink className="fin-out" size={15} aria-hidden="true" />}
      <span className={`fin-got ${log.pts ? "" : "is-none"}`} style={{ ["--tc" as string]: solo ? PTS_COLOR[log.pts] : look?.color } as CSSProperties}>
        {who && look && <Buddy look={look} />}
        <b className="tabular">{log.pts ? `+${log.pts}` : "0"}</b>
      </span>
    </>
  );
  return (
    <li>
      {track.link ? (
        <a href={track.link} target="_blank" rel="noopener noreferrer">
          {inner}
          <span className="ui-visually-hidden">{zh ? "，在 Apple Music 听" : ": hear it on Apple Music"}</span>
        </a>
      ) : (
        <span className="fin-row">{inner}</span>
      )}
    </li>
  );
}
