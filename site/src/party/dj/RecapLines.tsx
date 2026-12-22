import { ExternalLink } from "lucide-react";
import { firstName } from "../../shared/dj/midnight";
import type { DjView } from "../../shared/protocol";
import { albumOf } from "./album";
import { Cover } from "./art";
import { AUTO_BY } from "./deck/words";
import { useDjNames } from "./names";

/**
 * 今晚放过的, under the poster on a phone (Dec 21; before, the night's recap as lines): every song of the
 * night and whose it was, for "那首叫什么来着"; a tap opens it on YouTube.
 */
export function RecapSongs({ v, me, zh }: { v: DjView; me: string; zh: boolean }) {
  const nameOf = useDjNames(zh);
  const songs = albumOf(v);
  if (!songs.length) return null;
  return (
    <section className="djr-end-songs">
      <h3>{zh ? `今晚放过的 ${songs.length} 首` : `Tonight's ${songs.length} ${songs.length === 1 ? "song" : "songs"}`}</h3>
      <ol>
        {songs.map((r) => {
          const by = r.auto ? (zh ? AUTO_BY.zh : AUTO_BY.en) : r.by === me ? (zh ? "你点的" : "Yours") : zh ? `${nameOf(r.by)} 点的` : nameOf(r.by);
          const body = (
            <>
              <Cover yt={r.yt} name={r.text ?? "♪"} />
              <span className="djr-song-text">
                <span className="djr-song-t">{r.text ?? (zh ? "一首歌" : "A song")}</span>
                <span className="djr-song-a">{[r.first && firstName(r.first, zh), r.artist, by].filter(Boolean).join(" · ")}</span>
              </span>
            </>
          );
          return (
            <li key={r.id}>
              {r.yt ? (
                <a href={`https://www.youtube.com/watch?v=${r.yt}`} target="_blank" rel="noopener noreferrer">
                  {body}
                  <ExternalLink size={18} aria-hidden="true" />
                </a>
              ) : (
                <span>{body}</span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
