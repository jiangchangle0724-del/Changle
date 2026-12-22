/**
 * 跨年 (and 春节) on a phone (Dec 21): the evening before, the song the table wants first in the new
 * year: put one forward, vote with a tap (FirstCard). The last ten seconds every phone in the room
 * shows the same number at the same moment, in its owner's own colour; at midnight, the year.
 */
import { Check, X } from "lucide-react";
import { useEffect, useRef, type CSSProperties } from "react";
import { confetti } from "../../../lib/confetti";
import { haptic } from "../../../lib/sfx";
import { ahead, leftText, MIDNIGHT } from "../../../shared/dj/midnight";
import type { DjView } from "../../../shared/protocol";
import { Cover } from "../art";
import type { G } from "../phone/ask";
import { Toy } from "../toys";
import type { Near } from "./clock";

/** At the top of 点歌 from five in the afternoon: the songs put forward, whose votes, and the way to add one. `picking`: the next song tapped is put forward. */
export function FirstCard({ near, v, me, g, zh, picking, setPicking }: { near: Near; v: DjView; me: string; g: G; zh: boolean; picking: boolean; setPicking: (on: boolean) => void }) {
  if (near.left <= 0) return null;
  const list = [...(v.first?.list ?? [])].sort((a, b) => b.votes.length - a.votes.length || a.at - b.at);
  const mine = list.find((s) => s.votes.includes(me));
  const of = zh ? near.on.of.zh : near.on.of.en;
  const title = zh ? `${of}第一首歌` : `${of[0].toUpperCase()}${of.slice(1)} first song`;
  if (picking)
    return (
      <section className="djr-first is-picking" role="status">
        <Toy name={near.on.kind} />
        <span>
          <b>{zh ? `点一首，做${of}第一首歌` : `Tap a song to be ${of} first`}</b>
          <small>{zh ? "热门里点，或者搜歌名都行" : "One from the list, or search for it"}</small>
        </span>
        <button type="button" className="djr-asked-x" aria-label={zh ? "不选了" : "Never mind"} onClick={() => setPicking(false)}>
          <X size={20} aria-hidden="true" />
        </button>
      </section>
    );
  return (
    <section className="djr-first" aria-label={title}>
      <div className="djr-first-top">
        <Toy name={near.on.kind} />
        <span>
          <b>{title}</b>
          <small className="tabular">{zh ? `零点就放票最多的 · 还有 ${leftText(near.left)}` : `Most votes plays at midnight · ${leftText(near.left)}`}</small>
        </span>
      </div>
      {list.length > 0 && (
        <ul>
          {list.slice(0, 5).map((s) => {
            const on = s.votes.includes(me);
            return (
              <li key={s.yt}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    if (on) return;
                    haptic(12);
                    g("first", { id: s.yt });
                  }}
                >
                  <Cover yt={s.yt} name={s.text} />
                  <span>
                    <b>{s.text}</b>
                    <small>{s.artist}</small>
                  </span>
                  <em className="tabular">
                    {on && <Check size={16} strokeWidth={3} aria-hidden="true" />}
                    {zh ? `${s.votes.length} 票` : s.votes.length}
                  </em>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <button
        type="button"
        className="djr-first-add"
        onClick={() => {
          haptic(10);
          setPicking(true);
        }}
      >
        {mine ? (zh ? "换一首" : "Change mine") : list.length ? (zh ? "推荐别的歌" : "Put another forward") : zh ? "推荐一首" : "Put a song forward"}
      </button>
    </section>
  );
}

/** The last ten seconds and the first few of the year, over the whole phone. `gel`: this player's own colour. */
export function MidnightPhone({ near, v, zh, gel }: { near: Near; v: DjView; zh: boolean; gel: string }) {
  const { on, left } = near;
  const count = left > 0 && left <= MIDNIGHT.countS;
  const here = left <= 0 && left > -MIDNIGHT.phoneS;
  const bits = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (count) haptic(left <= 3 ? 40 : 14);
  }, [count, left]);
  useEffect(() => {
    if (!here) return;
    haptic([60, 60, 60, 60, 220]);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const shots = [0, 900, 1900].map((ms) =>
      window.setTimeout(() => {
        confetti(bits.current, { x: 0.05, y: 0.96, count: 70, angle: -66, spread: 36, power: 24 });
        confetti(bits.current, { x: 0.95, y: 0.96, count: 70, angle: -114, spread: 36, power: 24 });
      }, ms),
    );
    return () => shots.forEach((t) => window.clearTimeout(t));
  }, [here]);
  // (the room lets go of the list as it puts that song on)
  const best = useRef<string | null>(null);
  if (count) best.current = ahead(v.first?.list ?? [])?.text ?? null;
  if (!count && !here) return null;
  return (
    <div className={`djr-mid is-${on.kind}${here ? " is-here" : ""}`} style={here ? undefined : ({ "--n": gel } as CSSProperties)} role="status">
      {count ? (
        <b key={left} className="djr-mid-n tabular">
          {left}
        </b>
      ) : (
        <>
          <b className={`djr-mid-year${zh || on.kind === "nye" ? "" : " is-long"}`}>{zh ? on.word.zh : on.word.en}</b>
          <span>{zh ? on.hello.zh : on.hello.en}</span>
          {best.current && <small>{zh ? `第一首：${best.current}` : `First up: ${best.current}`}</small>}
        </>
      )}
      <canvas ref={bits} aria-hidden="true" />
    </div>
  );
}
