/**
 * 打碟 · 教她踩拍子 on the big screen (Dec 31): where the beats of the song playing whole fall, so her step does (shared/dj/step.ts says why it takes a
 * person). From this table's taps, worked out here because only this page knows where its video is; kept in this browser for the next time the song's on
 * (its speakers, its ears), and sent on to the rooms server for every other table (worker/steps.ts: a video, a tempo and a place, nothing else). A song
 * nobody here has tapped starts with what other tables said.
 */
import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import { API } from "../../../config";
import { useRoom, useRoomEvent } from "../../../online/RoomContext";
import { okStep, stepOf, type Step } from "../../../shared/dj/step";
import type { G } from "../phone/ask";
import { Follow } from "./follow";
import { songTempo } from "./song";

const KEY = "dj.steps";
/** songs this browser keeps */
const KEPT = 400;
/** a song on for this long: the page has time to set its clock well (by it, a phone's taps are told) */
const CLOCK_AFTER_MS = 4000;
/** the taps over for this long: their last answer goes to the other tables */
const TELL_MS = 6000;
/** another table's tempo this near ours is the same song's; any other needs a second table to say so too */
const SAME_BPM = 0.6;
/** (where ours is another version's: this share of it; taps on half the beats, or twice on each, aren't) */
const NEAR = 0.1;

function kept(): Record<string, [number, number]> {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, [number, number]> | null) ?? {};
  } catch {
    return {};
  }
}
function keep(video: string, s: Step) {
  try {
    const { [video]: _was, ...rest } = kept();
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries([...Object.entries(rest).slice(1 - KEPT), [video, [s.bpm, s.first]]])));
  } catch {
    /* no storage here: for tonight only */
  }
}

const told = new Map<string, Promise<Step | null>>();
/** Where a video's beats fall, if this table or another ever tapped them. */
export function stepFor(video: string): Promise<Step | null> {
  const mine = kept()[video];
  const own = Array.isArray(mine) ? okStep(mine[0], mine[1]) : null;
  if (own) return Promise.resolve(own);
  let p = told.get(video);
  if (!p) {
    p = Promise.all([songTempo(video), fetch(`${API}/step?v=${encodeURIComponent(video)}`).then((r) => (r.ok ? (r.json() as Promise<{ bpm?: unknown; first?: unknown; n?: unknown }>) : null))])
      .then(([t, d]) => {
        const s = d ? okStep(d.bpm, d.first) : null;
        return s && (!t || Math.abs(t.bpm - s.bpm) <= (t.near ? t.bpm * NEAR : SAME_BPM) || Number(d!.n) >= 2) ? s : null;
      })
      .catch(() => {
        told.delete(video);
        return null;
      });
    told.set(video, p);
  }
  return p;
}
function tell(video: string, s: Step) {
  // (as our counter's: no phone's id, no session)
  void fetch(`${API}/step`, { method: "POST", body: JSON.stringify({ v: video, bpm: s.bpm, first: s.first }), keepalive: true, credentials: "omit", referrerPolicy: "no-referrer" }).catch(() => {});
}

/** The song playing whole: `at`, when the room has it begin; `bpm`, its own tempo (null: nobody knows); `first`, a beat this page heard in it itself (a phone's file). */
type Song = { id: string; yt: string | null; at: number; bpm: number | null; /** that's another version's */ near?: boolean; first: number | null };
/** The room's word for when it began and this page's own are this near, or one of them is about another place in the song. */
const SAME_PLACE_MS = 1000;

export function useStep(song: Song | null, { began, now, g }: { /** when its video really began here (TubePlayer.tsx) */ began: MutableRefObject<{ id: string; at: number } | null>; now: () => number; g: G }) {
  const [got, setGot] = useState<{ id: string; step: Step } | null>(null);
  const step = song && got?.id === song.id ? got.step : null;
  const cur = useRef({ song, step, g });
  cur.current = { song, step, g };
  const beganAt = useCallback(
    (s: Song) => {
      const b = began.current;
      return b?.id === s.id && Math.abs(b.at - s.at) < SAME_PLACE_MS ? b.at : s.at;
    },
    [began],
  );

  // tapped before, here or at another table
  const id = song?.id ?? null;
  const yt = song?.yt ?? null;
  const { clock } = useRoom();
  useEffect(() => {
    if (!id) return;
    const t = window.setTimeout(clock, CLOCK_AFTER_MS);
    return () => window.clearTimeout(t);
  }, [id, clock]);
  useEffect(() => {
    if (!id || !yt) return;
    let gone = false;
    void stepFor(yt).then((s) => {
      if (gone || !s) return;
      setGot((was) => (was?.id === id ? was : { id, step: s }));
      cur.current.g("step", { id, ...s });
    });
    return () => {
      gone = true;
    };
  }, [id, yt]);

  // tapped now
  const later = useRef(0);
  useRoomEvent((e) => {
    const s = cur.current.song;
    if (e.k !== "fx" || e.fx !== "taps" || !e.data || !s) return;
    const said = stepOf(
      e.data.map((t) => t - beganAt(s)),
      s.bpm,
      s.near,
    );
    // (uneven, or too few: their phone has told them)
    if (typeof said === "string") return;
    setGot({ id: s.id, step: said });
    cur.current.g("step", { id: s.id, ...said, taught: true });
    if (!s.yt) return;
    const video = s.yt;
    keep(video, said);
    // (they often tap on, and each lot's nearer: only the last goes out)
    window.clearTimeout(later.current);
    later.current = window.setTimeout(() => tell(video, said), TELL_MS);
  });

  // her place in the song, never jumping while it plays on (follow.ts)
  const [follow] = useState(() => new Follow());
  /** The beat that's heard now, counted at `bpm`: the song's own tempo (`own`), or half of it for the floor. */
  const beat = useCallback(
    (bpm: number, own: number) => {
      const { song: s, step: known } = cur.current;
      if (!s) return NaN;
      return (follow.beat(now(), { id: s.id, at: beganAt(s), bpm: own, first: known?.first ?? s.first }) * bpm) / own;
    },
    [follow, now, beganAt],
  );
  return { step, beat };
}
