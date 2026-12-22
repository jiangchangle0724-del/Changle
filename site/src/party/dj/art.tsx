/**
 * 打碟 · DJ Booth: a song's picture (Dec 21), on the phones and the TV: a small square one in a list,
 * or a record with it on the label, turning while the music plays. A song with no video yet gets a
 * label of its own: a colour and a letter from its name, the same on every screen.
 */
import { useState, type CSSProperties } from "react";
import { lengthOf, LONG_S } from "../../shared/dj/youtube";
import { coverOf } from "./tint";

const GELS = ["--gel-pink", "--gel-tangerine", "--gel-amber", "--gel-lime", "--gel-jade", "--gel-cyan", "--gel-periwinkle", "--gel-orchid", "--gel-coral", "--gel-aqua"];

/** Its own colour and letter, for a song with no picture. */
export function markOf(name: string): { gel: string; second: string; letter: string } {
  let h = 7;
  for (const c of name) h = (h * 31 + (c.codePointAt(0) ?? 0)) >>> 0;
  const letter = Array.from(name.replace(/[^\p{L}\p{N}]/gu, ""))[0] ?? "♪";
  return { gel: GELS[h % GELS.length], second: GELS[(h >>> 5) % GELS.length], letter: letter.toUpperCase() };
}

function Picture({ yt, name, large }: { yt?: string | null; name: string; large?: boolean }) {
  const [bad, setBad] = useState(false);
  const m = markOf(name);
  if (yt && !bad) return <img className={large ? "is-large" : undefined} src={coverOf(yt, large)} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setBad(true)} />;
  return (
    <span className="djx-mark" style={{ "--m1": `var(${m.gel})`, "--m2": `var(${m.second})` } as CSSProperties}>
      {m.letter}
    </span>
  );
}

export function Cover({ yt, name, className = "" }: { yt?: string | null; name: string; className?: string }) {
  return (
    <span className={`djx-cover ${className}`} aria-hidden="true">
      <Picture key={yt ?? name} yt={yt} name={name} />
    </span>
  );
}

/** `spin`: the music plays. `blank`: the DJ's own record (the booth's pink label, no picture). */
export function Record({ yt, name, spin, blank = false, large = false, className = "" }: { yt?: string | null; name: string; spin: boolean; blank?: boolean; large?: boolean; className?: string }) {
  return (
    <span className={`djx-record${spin ? " is-on" : ""} ${className}`} aria-hidden="true">
      <span className="djx-record-turn">
        <span className="djx-record-label">{blank ? <span className="djx-record-house" /> : <Picture key={yt ?? name} yt={yt} name={name} large={large} />}</span>
      </span>
    </span>
  );
}

/** Whose song it is, under its name in a list; and how long its video is, when that's known (one longer than a song stands out). */
export function Singer({ a, s, zh }: { a: string; s?: number; zh: boolean }) {
  if (!s) return <span className="djr-song-a">{a}</span>;
  return (
    <span className="djr-song-a is-timed">
      <span>{a}</span>
      <time className={s > LONG_S ? "is-long" : undefined} dateTime={`PT${s}S`}>
        <span className="ui-visually-hidden">{zh ? "时长 " : "length "}</span>
        {lengthOf(s)}
      </time>
    </span>
  );
}
