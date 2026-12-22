/**
 * 今晚这张唱片 on the big screen (Dec 21; 今晚回顾海报, Dec 2, made over): when the set is over, the night
 * as a record of its own, turning, a groove for each song in the song's colours (album.ts); beside it
 * what was on it and whose, the night's numbers and who was 麦霸, 点歌王 and 气氛担当, the photos on the
 * wall as polaroids, and the crowd taking its bow along the front. The code brings whoever scans it to
 * the game, for their own night. Every phone keeps it as a picture (phone/PosterSave.tsx).
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { recapLink } from "../../games/recapPoster";
import { useRoom } from "../../online/RoomContext";
import { firstName } from "../../shared/dj/midnight";
import type { DjView } from "../../shared/protocol";
import { useStore } from "../../store";
import { useQr } from "../../tv/parts";
import { albumOf, drawAlbum, groovesOf, labelOf, type Groove } from "./album";
import { AUTO_BY } from "./deck/words";
import { useDjNames } from "./names";
import type { Photo } from "./PhotoWall";
import { honorsOf, posterOf, statsOf } from "./poster";
import { Toy } from "./toys";

/** the photos on it at most, the latest; the songs named, with photos beside them and without */
const PHOTOS = 4;
const SONGS = 5;
const SONGS_WIDE = 10;
/** the canvas's own size: sharp on a 4K TV */
const SIZE = 1280;

export function PosterCard({ v, photos }: { v: DjView; photos: Photo[] }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const { now, room } = useRoom();
  const nameOf = useDjNames(zh);
  const p = posterOf(v, now(), zh);
  const heard = v.deck?.heard;
  const songs = useMemo(() => albumOf(v), [heard]); // eslint-disable-line react-hooks/exhaustive-deps
  const [grooves, setGrooves] = useState<Groove[] | null>(null);
  useEffect(() => {
    let gone = false;
    void groovesOf(songs).then((g) => !gone && setGrooves(g));
    return () => {
      gone = true;
    };
  }, [songs]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const count = zh ? `${songs.length} 首歌` : `${songs.length} ${songs.length === 1 ? "song" : "songs"}`;
  useEffect(() => {
    const c = canvas.current?.getContext("2d");
    if (!c || !grooves) return;
    let gone = false;
    const draw = () => {
      if (gone) return;
      c.clearRect(0, 0, SIZE, SIZE);
      drawAlbum(c, SIZE / 2, SIZE / 2, SIZE / 2 - 4, grooves, labelOf(p.date, count, grooves[0]?.main ?? "#ff5fa2")(c));
    };
    void document.fonts.load('900 60px "Unbounded Variable"', "changle 0123456789").then(draw, draw);
    return () => {
      gone = true;
    };
  }, [grooves, p.date, count]);
  const color = new Map((grooves ?? []).map((g) => [g.id, g.main]));
  const shown = photos.slice(-PHOTOS);
  // (the new year's first song first, whenever it played: 跨年)
  const named = [...songs.filter((r) => r.first), ...songs.filter((r) => !r.first)].slice(0, shown.length ? SONGS : SONGS_WIDE);
  const rest = songs.length - named.length;
  // the room in the first song's colours
  const lit = grooves?.[0] ? ({ "--gel": grooves[0].main, "--gel-2": grooves[0].second } as CSSProperties) : undefined;
  const host = room?.host ? nameOf(room.host) : null;
  const qr = useQr(recapLink(GAME_BY_ID.dj.slug));
  return (
    <section className="tvx-end" role="status" style={lit}>
      <div className="tvx-album">
        <canvas ref={canvas} width={SIZE} height={SIZE} aria-hidden="true" />
      </div>
      <div className="tvx-end-text">
        <span className="tvx-end-kicker">{[p.date, host && (zh ? `${host} 的派对` : `${host}'s party`)].filter(Boolean).join(" · ")}</span>
        <h2>{zh ? "今晚这张唱片" : "Tonight's record"}</h2>
        <p className="tvx-end-stats">
          {statsOf(p, zh).map(([n, what]) => (
            <span key={what}>
              <b className="tabular">{n}</b> {what}
            </span>
          ))}
        </p>
        {named.length > 0 && (
          <ol className="tvx-end-songs">
            {named.map((r) => (
              <li key={r.id}>
                <i style={{ background: color.get(r.id) ?? "transparent" }} aria-hidden="true" />
                <b>{r.text ?? (zh ? "一首歌" : "A song")}</b>
                {r.first ? <em>{firstName(r.first, zh)}</em> : <span>{r.auto ? (zh ? AUTO_BY.zh : AUTO_BY.en) : nameOf(r.by)}</span>}
              </li>
            ))}
          </ol>
        )}
        {rest > 0 && <p className="tvx-end-rest">{zh ? `还有 ${rest} 首` : `and ${rest} more`}</p>}
        <ul className="tvx-end-honors">
          {honorsOf(p, zh, nameOf).map((h) => (
            <li key={h.what}>
              <Toy name={h.toy} />
              <span>
                <small>{h.what}</small>
                <b>{h.who}</b>
              </span>
              {h.n && <em>{h.n}</em>}
            </li>
          ))}
        </ul>
      </div>
      {shown.length > 0 && (
        <div className="tvx-end-photos">
          {shown.map((ph, i) => (
            <figure key={ph.id} className="dj-polaroid" style={{ ["--i" as string]: i }}>
              <img src={ph.url} alt="" />
              <figcaption>{nameOf(ph.by)}</figcaption>
            </figure>
          ))}
        </div>
      )}
      <div className="tvx-end-code">
        <span className="tvx-qr">{qr && <span dangerouslySetInnerHTML={{ __html: qr }} />}</span>
        <span>
          {zh ? "扫码，你家也开一场" : "Scan to throw your own"}
          <small>changle.ca/dj</small>
        </span>
      </div>
      <p className="tvx-end-note">{zh ? "手机上能存这张海报" : "Keep it: it's on your phone"}</p>
    </section>
  );
}
