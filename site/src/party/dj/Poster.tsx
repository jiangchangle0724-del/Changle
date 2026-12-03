/**
 * 今晚回顾海报 on the big screen (Steve on Dec 2): when the set is over, the night as a poster: the
 * day, the songs and minutes, 🔥 and the cheers, tonight's 麦霸, the 点歌王 and the birthdays
 * (poster.ts), and the photos on the wall as polaroids dropping in one by one (with none, the
 * recap's lines in their place). Every phone can keep it as a picture (phone/PosterSave.tsx).
 */
import { useRoom } from "../../online/RoomContext";
import type { DjView } from "../../shared/protocol";
import { useStore } from "../../store";
import { useDjNames } from "./names";
import { phaseName } from "./parts";
import type { Photo } from "./PhotoWall";
import { posterOf } from "./poster";
import { RecapLines } from "./RecapLines";

/** the photos on the poster at most, the latest */
const SHOWN = 5;

export function PosterCard({ v, photos }: { v: DjView; photos: Photo[] }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const { now } = useRoom();
  const nameOf = useDjNames(zh);
  const p = posterOf(v, now(), zh);
  const tiles: { n: number; zh: string; en: string }[] = [
    { n: p.songs, zh: "首歌", en: p.songs === 1 ? "song" : "songs" },
    { n: p.minutes, zh: "分钟", en: p.minutes === 1 ? "minute" : "minutes" },
    { n: p.fires, zh: "次 🔥", en: "🔥" },
    ...(p.cheers > 0 ? [{ n: p.cheers, zh: "次喝彩", en: p.cheers === 1 ? "cheer" : "cheers" }] : p.photos > 0 ? [{ n: p.photos, zh: "张照片", en: p.photos === 1 ? "photo" : "photos" }] : []),
  ];
  const shown = photos.slice(-SHOWN);
  return (
    <div className="dj-end dj-poster" role="status">
      <div className="dj-poster-side">
        <span className="dj-poster-kicker">{zh ? `今晚回顾 · ${p.date}` : `Tonight's recap · ${p.date}`}</span>
        <h2 className="dj-poster-title">{phaseName("end", zh)}</h2>
        <div className="dj-poster-tiles">
          {tiles.map((t) => (
            <span key={t.zh} className="dj-poster-tile">
              <b className="tabular">{t.n}</b>
              {zh ? t.zh : t.en}
            </span>
          ))}
        </div>
        <ul className="dj-poster-honors">
          {p.star && (
            <li>
              <span aria-hidden="true">🎤</span>
              <em>{zh ? "今晚麦霸" : "Star of the mic"}</em>
              {nameOf(p.star.pid)}
              {p.star.n > 0 && <small>{zh ? ` · ${p.star.n} 次喝彩` : ` · ${p.star.n} cheers`}</small>}
            </li>
          )}
          {p.asker && (
            <li>
              <span aria-hidden="true">🎵</span>
              <em>{zh ? "点歌王" : "Most songs asked for"}</em>
              {nameOf(p.asker.pid)}
              <small>{zh ? ` · ${p.asker.n} 首` : ` · ${p.asker.n}`}</small>
            </li>
          )}
          {p.bdays.length > 0 && (
            <li>
              <span aria-hidden="true">🎂</span>
              <em>{zh ? "生日快乐" : "Happy birthday"}</em>
              {p.bdays.join(zh ? "、" : ", ")}
            </li>
          )}
        </ul>
        <p className="dj-end-note">{zh ? "主人在手机上可以再来一场，每台手机都能存这张海报" : "The host can start another set from their phone. Every phone can keep this poster"}</p>
        <span className="dj-poster-brand">changle.ca/dj</span>
      </div>
      <div className={`dj-poster-wall${shown.length ? "" : " is-lines"}`}>
        {shown.length ? (
          shown.map((ph, i) => (
            <figure key={ph.id} className="dj-polaroid" style={{ ["--i" as string]: i }}>
              <img src={ph.url} alt="" />
              <figcaption>📷 {nameOf(ph.by)}</figcaption>
            </figure>
          ))
        ) : (
          <RecapLines v={v} zh={zh} line="dj-end-line" note="dj-end-note" />
        )}
      </div>
    </div>
  );
}
