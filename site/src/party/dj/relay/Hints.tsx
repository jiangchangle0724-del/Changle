/**
 * Three songs with the word in them, beside the sign on the phones of whoever's turn it is, with every line (Steve on
 * Dec 25: "确保每次都有提示三首歌"). A tap plays one's best part on this phone, and the line has ten seconds more for it.
 */
import { ArrowUpRight, LoaderCircle, Play, RefreshCw, Square, VolumeX } from "lucide-react";
import { useState, type CSSProperties, type ReactNode } from "react";
import { haptic } from "../../../lib/sfx";
import { RELAY, type RelayView } from "../../../shared/dj/relay";
import { appleMusicUrl } from "../../../shared/songs";
import { CLIP_S, useClip } from "./clip";
import { L } from "./words";

type Say = (what: string, more?: Record<string, unknown>) => void;

/** `sign`: what stands beside them; `late`: a call for the line before takes the note's place under them for a moment. */
export function Hints({ r, zh, say, sign, late }: { r: RelayView; zh: boolean; say: Say; sign: ReactNode; late?: ReactNode }) {
  const songs = r.help?.songs ?? [];
  const heard = r.help?.heard ?? [];
  const key = `${r.id}|${r.round}|${r.chain}|${songs.map((x) => x.t).join("|")}`;
  const clip = useClip(key);
  /** the one heard last: where all of it is */
  const [last, setLast] = useState<{ key: string; i: number } | null>(null);
  const whole = last?.key === key ? songs[last.i] : undefined;
  const more = RELAY.others - (r.help?.more ?? 0);
  /** a listen still gives the line time */
  const pays = (r.help?.used ?? 0) < RELAY.hears;
  if (!songs.length)
    return (
      <>
        <div className="rl-stage">{sign}</div>
        <div className="rl-foot">{late ?? <p>{L(zh, "这个词歌单里也没有，靠你们了", "Nothing in our songs with that word. It's on you")}</p>}</div>
      </>
    );
  return (
    <>
      <div className="rl-stage has-hints">
        {sign}
        <ul className="rl-hints" aria-label={L(zh, "三首带这个词的歌", "Three songs with the word in them")}>
          {songs.map((x, i) => {
            const mine = clip.on?.i === i ? clip.on : null;
            const bad = clip.bad.includes(i);
            const Icon = bad ? VolumeX : !mine ? Play : mine.wait ? LoaderCircle : Square;
            return (
              <li key={`${key}${i}`} style={{ "--n": i } as CSSProperties}>
                <button
                  type="button"
                  className={`rl-hint ${mine ? (mine.wait ? "is-waiting" : "is-on") : ""} ${bad ? "is-bad" : ""}`}
                  style={{ "--clip": `${CLIP_S}s` } as CSSProperties}
                  disabled={!x.p}
                  aria-pressed={!!mine}
                  onClick={() => {
                    haptic(8);
                    if (mine) return clip.stop();
                    clip.play(x, i);
                    setLast({ key, i });
                    if (!heard.includes(i)) say("hear", { i });
                  }}
                >
                  <i aria-hidden="true">
                    <Icon size={18} />
                  </i>
                  <span>
                    <b>{x.t}</b>
                    <small>
                      <span>{bad ? L(zh, "这首听不了，唱吧", "Won't play. Just sing it") : x.a}</span>
                      {x.p && pays && !heard.includes(i) && <em aria-hidden="true">{L(zh, `+${RELAY.hearMs / 1000}秒`, `+${RELAY.hearMs / 1000}s`)}</em>}
                    </small>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="rl-foot">
        {late ?? (
          <>
            {whole?.id && whole.s ? (
              <a href={appleMusicUrl(whole.id, whole.s)} target="_blank" rel="noreferrer">
                <b>
                  {L(zh, "去 Apple Music 听整首", "All of it on Apple Music")}
                  <ArrowUpRight size={16} aria-hidden="true" />
                </b>
                <small>{L(zh, "试听由 iTunes 提供", "Preview courtesy of iTunes")}</small>
              </a>
            ) : (
              <p>{L(zh, "点一首，听它的高潮", "Tap one to hear its best part")}</p>
            )}
            {more > 0 && (
              <button type="button" onClick={() => (haptic(10), say("help"))}>
                <RefreshCw size={16} aria-hidden="true" />
                {L(zh, "换三首", "Three others")}
              </button>
            )}
          </>
        )}
      </div>
    </>
  );
}
