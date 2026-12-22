import { useEffect, useState, type CSSProperties } from "react";
import type { Tint } from "./tint";
import "./bloom.css";

export type Shown = { t: string; by: string; y?: number; cover: string | null; link: string | null; key: string | number };

/**
 * The song is out: its cover comes up off the record's label, the light turns to the cover's colours,
 * and the title stands under it as big as it goes. Over the record player, so nothing below moves.
 */
export function Bloom({ song, tint, got, toy = "/art/v1/hero/tune.webp" }: { song: Shown; tint: Tint | null; got: boolean; /** in place of a cover, for a tune that has none */ toy?: string }) {
  const [bad, setBad] = useState(false);
  useEffect(() => setBad(false), [song.cover]);
  const wide = [...song.t].reduce((n, ch) => n + (/[⺀-鿿가-힯぀-ヿ]/.test(ch) ? 2 : 1.1), 0);
  return (
    <div className={`bl ${got ? "is-got" : ""}`} key={song.key} style={{ ["--bl-main" as string]: tint?.main ?? "var(--tt-gel)", ["--bl-deep" as string]: tint?.deep ?? "var(--tt-deep)" } as CSSProperties}>
      <span className="bl-rays" aria-hidden="true" />
      {song.cover && !bad ? (
        <img className="bl-cover" src={song.cover} crossOrigin="anonymous" alt="" draggable={false} onError={() => setBad(true)} />
      ) : (
        <span className="bl-cover bl-none" aria-hidden="true">
          <img src={toy} alt="" draggable={false} />
        </span>
      )}
      <div className="bl-title" role="status">
        <strong className={wide > 22 ? "is-long" : wide > 12 ? "is-mid" : ""}>{song.t}</strong>
        <span>
          {song.by}
          {song.y ? <small className="tabular">{song.y}</small> : null}
        </span>
      </div>
    </div>
  );
}
