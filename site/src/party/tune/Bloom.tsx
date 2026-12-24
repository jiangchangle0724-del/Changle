import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Buddy } from "./Buzzers";
import type { Look } from "./looks";
import type { Tint } from "./tint";
import "./bloom.css";

export type Shown = { t: string; by: string; y?: number; cover: string | null; link: string | null; key: string | number };
/** 一人一首: whoever brought it, behind the cover: only a shadow till they're told (`who`), then out they come, with what the song is to them */
export type Peek = { who: { look: Look; name: string }[] | null; says?: ReactNode };

/**
 * The song is out: its cover comes up off the record's label, the light turns to the cover's colours,
 * and the title stands under it as big as it goes. Over the record player, so nothing below moves.
 */
export function Bloom({ song, tint, got, toy = "/art/v1/hero/tune.webp", peek }: { song: Shown; tint: Tint | null; got: boolean; /** in place of a cover, for a tune that has none */ toy?: string; peek?: Peek | null }) {
  const [bad, setBad] = useState(false);
  useEffect(() => setBad(false), [song.cover]);
  const wide = [...song.t].reduce((n, ch) => n + (/[⺀-鿿가-힯぀-ヿ]/.test(ch) ? 2 : 1.1), 0);
  return (
    <div className={`bl ${got ? "is-got" : ""}`} key={song.key} style={{ ["--bl-main" as string]: tint?.main ?? "var(--tt-gel)", ["--bl-deep" as string]: tint?.deep ?? "var(--tt-deep)" } as CSSProperties}>
      <span className="bl-rays" aria-hidden="true" />
      {peek && !peek.who && (
        <span className="bl-peek is-who" aria-hidden="true">
          <Buddy look={NOBODY} mood="easy" />
          <b>?</b>
        </span>
      )}
      {peek?.who?.slice(0, 2).map((w, i) => (
        <span key={w.look.c} className={`bl-peek is-out ${i ? "is-left" : ""}`} style={{ ["--tc" as string]: w.look.color } as CSSProperties} aria-hidden="true">
          <Buddy look={w.look} mood="win" />
        </span>
      ))}
      {song.cover && !bad ? (
        <img className="bl-cover" src={song.cover} crossOrigin="anonymous" alt="" draggable={false} onError={() => setBad(true)} />
      ) : (
        <span className="bl-cover bl-none" aria-hidden="true">
          <img src={toy} alt="" draggable={false} />
        </span>
      )}
      <div className="bl-title" role="status">
        <strong className={wide > 22 ? "is-long" : wide > 12 ? "is-mid" : ""}>{song.t}</strong>
        {peek?.who && peek.says ? (
          <span className="bl-says" key="says" style={{ ["--tc" as string]: peek.who[0]?.look.color } as CSSProperties}>
            {peek.says}
          </span>
        ) : (
          <span>
            {song.by}
            {song.y ? <small className="tabular">{song.y}</small> : null}
          </span>
        )}
      </div>
    </div>
  );
}

/** a shadow has no colour of its own, and nothing on its head to know it by */
const NOBODY = { c: 0, color: "#000000", hat: undefined, prop: undefined } as unknown as Look;
