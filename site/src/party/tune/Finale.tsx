import { ExternalLink } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { labelArt } from "../../data/records";
import { confetti } from "../../lib/confetti";
import { reduced, setLight } from "../../lib/motion";
import { sfx } from "../../lib/sfx";
import { useStore } from "../../store";
import { Buddy } from "./Buzzers";
import { prizes } from "./ourWords";
import { cutsOf, headline, mostOf, takes, type Finisher, type PlayedSong, type Result } from "./result";
import { PTS_COLOR, ScoreDisc } from "./ScoreDisc";
import "../../ui/base.css";
import "./finale.css";

/** The end of a record: who won, standing on it; alone, the score pressed into a disc of your own; then every song that played. */
export function Finale({ r, note, foot }: { r: Result; /** a challenge's outcome, today's record's */ note?: ReactNode; /** under it all: the way on to another game */ foot?: ReactNode }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const { rec, people: ranked, solo } = r;
  const paper = useRef<HTMLCanvasElement>(null);
  const top = ranked[0]?.score ?? 0;

  useEffect(() => {
    setLight(!solo && top > 0 ? ranked[0].look.color : rec.gel);
    sfx.win();
    if (reduced()) return;
    const id = window.setTimeout(() => confetti(paper.current, { y: 0.42, count: 150, power: 19 }), solo ? 500 : 900);
    return () => window.clearTimeout(id);
    // once, as it opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const steps = stepsOf(ranked);
  return (
    <div className="fin" style={{ ["--gel" as string]: rec.gel } as CSSProperties}>
      <canvas className="fin-paper" ref={paper} aria-hidden="true" />
      <div className="fin-top">
        <h2 className="fin-line">{headline(r, zh)}</h2>
        {solo ? (
          <div className="fin-disc">
            <ScoreDisc cuts={cutsOf(r)} gel={rec.gel} deep={rec.deep}>
              <strong className="tabular">{top}</strong>
              <small>{zh ? `满分 ${mostOf(r)}` : `of ${mostOf(r)}`}</small>
            </ScoreDisc>
          </div>
        ) : (
          <Podium ranked={ranked} />
        )}
      </div>
      {!solo && ranked.length > steps.length && (
        <ul className="fin-rest">
          {ranked.slice(steps.length).map((p) => (
            <li key={p.id} style={{ ["--tc" as string]: p.look.color } as CSSProperties}>
              <Buddy look={p.look} mood={takes(ranked, p)} />
              <span>{p.name}</span>
              <b className="tabular">{p.score}</b>
            </li>
          ))}
        </ul>
      )}
      {note}
      {r.ours && <Prizes r={r} zh={zh} />}
      {r.songs.length > 0 && (
        <section className="fin-songs">
          <h3>{r.ours ? (zh ? r.ours.theme.zh : `Everyone's ${r.ours.theme.en}`) : zh ? "这张唱片放了" : "On this record"}</h3>
          <ol>
            {r.songs.map((x) => (
              <SongRow key={x.key} song={x} r={r} zh={zh} />
            ))}
          </ol>
        </section>
      )}
      {foot && <div className="fin-foot">{foot}</div>}
    </div>
  );
}

/** (four at the table: a step each, nobody left standing beside it) */
export const stepsOf = (ranked: Finisher[]) => ranked.slice(0, ranked.length === 4 ? 4 : 3);

/** The best of them on the record's steps, the winner in the middle; the same score stands at the same height. */
export function Podium({ ranked }: { ranked: Finisher[] }) {
  const place = (s: number) => ranked.findIndex((p) => p.score === s);
  const steps = stepsOf(ranked);
  return (
    <ol className={`fin-podium n${steps.length}`}>
      {steps.map((p, i) => (
        <li key={p.id} className={`is-${place(p.score) + 1}`} style={{ ["--tc" as string]: p.look.color, ["--k" as string]: i } as CSSProperties}>
          <span className="fin-who">
            <Buddy look={p.look} mood={takes(ranked, p)} i={i} />
          </span>
          <span className="fin-step">
            <strong className="tabular">{p.score}</strong>
            <span>{p.name}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/** 一人一首: who saw through the others most, and whose song nobody could place. */
function Prizes({ r, zh }: { r: Result; zh: boolean }) {
  const got = prizes(r);
  if (!got.length) return null;
  return (
    <ul className="fin-prizes">
      {got.map((g) => (
        <li key={g.kind} style={{ ["--tc" as string]: g.who.look.color } as CSSProperties}>
          <Buddy look={g.who.look} mood="win" small />
          <span>
            <small>{g.kind === "saw" ? (zh ? "最懂大家" : "Knows you all") : zh ? "藏得最深" : "Poker face"}</small>
            <strong>{g.who.name}</strong>
          </span>
        </li>
      ))}
    </ul>
  );
}

function SongRow({ song, r, zh }: { song: PlayedSong; r: Result; zh: boolean }) {
  const [bad, setBad] = useState(!song.art);
  const got = song.got.filter((g) => g.pts > 0);
  const best = got[0]?.pts ?? 0;
  const who = r.solo ? [] : got.map((g) => r.people.find((p) => p.id === g.id)).filter((p) => !!p);
  const from = (song.from ?? []).map((id) => r.people.find((p) => p.id === id)).filter((p) => !!p);
  const inner = (
    <>
      {bad ? (
        <span className="fin-cover is-toy" aria-hidden="true">
          <img src={labelArt(r.rec)} alt="" />
        </span>
      ) : (
        <img className="fin-cover" src={song.art} alt="" loading="lazy" onError={() => setBad(true)} />
      )}
      <span className="fin-words">
        <strong>{song.t}</strong>
        <small>{song.by}</small>
      </span>
      {from.length > 0 && (
        <span className="fin-from" style={{ ["--tc" as string]: from[0].look.color } as CSSProperties}>
          {from.slice(0, 2).map((p) => (
            <Buddy key={p.id} look={p.look} small />
          ))}
          <b>{from.map((p) => p.name).join(zh ? "和" : " & ")}</b>
          <span className="ui-visually-hidden">{zh ? "放的" : " brought it"}</span>
        </span>
      )}
      {song.link && !from.length && <ExternalLink className="fin-out" size={15} aria-hidden="true" />}
      {!from.length && <span className={`fin-got ${best ? "" : "is-none"}`} style={{ ["--tc" as string]: r.solo ? PTS_COLOR[best] : who[0]?.look.color } as CSSProperties}>
        {who.slice(0, 3).map((p) => (
          <Buddy key={p.id} look={p.look} small />
        ))}
        <b className="tabular">{who.length > 3 ? (zh ? `${who.length} 人` : `×${who.length}`) : best ? `+${best}` : "0"}</b>
      </span>}
    </>
  );
  return (
    <li>
      {song.link ? (
        <a href={song.link} target="_blank" rel="noopener noreferrer">
          {inner}
          <span className="ui-visually-hidden">{zh ? "，在 Apple Music 听" : ": hear it on Apple Music"}</span>
        </a>
      ) : (
        <span className="fin-row">{inner}</span>
      )}
    </li>
  );
}
