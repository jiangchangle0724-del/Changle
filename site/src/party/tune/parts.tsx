import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { POOL_CATS, POOL_ERAS } from "../../data/songPools";
import { clipOf, TUNES, type Tune } from "../../data/tunes";
import { playMelody, type TuneHandle } from "../../lib/music";
import { isDead, isLost, loadPreview, playElement, playPreview, type PreviewHandle } from "../../lib/preview";
import { curveAt, type BeatMap } from "../../lib/beats";
import { isSfxEnabled } from "../../lib/sfx";
import { CATS, DEFAULT_HOOK_MS, ERAS, firstMix, HOOK_MAX_MS, parsePool, poolOf, SNAP_SECONDS, SOURCES, type CatKey, type EraKey, type SongPool, type SourceKey } from "../../shared/songs";
import { useStore } from "../../store";
import { perfAt } from "../sensors";
import "./parts.css";

/** A tune by its place in the list, or the notes themselves (online, the server sends only the notes). */
type Playable = number | Tune;
const asTune = (t: Playable): Tune | undefined => (typeof t === "number" ? TUNES[t] : t);

/** Seconds a clip lasts at its tempo. */
export function clipSeconds(tune: Playable, stage: number) {
  const t = asTune(tune);
  if (!t) return 0;
  return (clipOf(t, stage).reduce((a, [, b]) => a + b, 0) * 60) / t.bpm;
}

/** Play one clip of a tune, now or at a moment on this phone's performance clock. */
export function playClip(tune: Playable, stage: number, startPerf?: number): TuneHandle | null {
  const t = asTune(tune);
  if (!t) return null;
  return playMelody(clipOf(t, stage), { bpm: t.bpm, inst: "musicbox", startPerf, volume: 1.1 });
}

/** Which stage of the clip is on now (by the server's clock). */
export function stageNow(stageAt: number[], now: number) {
  let s = 0;
  stageAt.forEach((at, i) => {
    if (at <= now) s = i;
  });
  return s;
}

/* ---------- real songs ---------- */

export type SongAudio = { url: string | null; buf: AudioBuffer | null; status: "idle" | "loading" | "ready" | "failed" | "muted"; /** Apple no longer has it: nothing on this phone will play it */ dead?: boolean; /** it never came: no connection to speak of */ lost?: boolean };

/** Load a preview as soon as its URL is known; `status` says whether this phone can play it. */
export function useSongAudio(url: string | null): SongAudio {
  const { sound } = useStore();
  const [st, setSt] = useState<SongAudio>({ url: null, buf: null, status: "idle" });
  useEffect(() => {
    if (!url) {
      setSt({ url: null, buf: null, status: "idle" });
      return;
    }
    if (!sound) {
      setSt({ url, buf: null, status: "muted" });
      return;
    }
    let gone = false;
    setSt({ url, buf: null, status: "loading" });
    void loadPreview(url).then((buf) => {
      if (!gone) setSt({ url, buf, status: buf ? "ready" : "failed", dead: !buf && isDead(url), lost: !buf && isLost(url) });
    });
    return () => {
      gone = true;
    };
  }, [url, sound]);
  return st;
}

/** Start a loaded preview at `offset` seconds, now or at a moment on the performance clock. */
export function startSong(a: SongAudio, opts: { startPerf?: number; offset?: number; seconds?: number; fadeIn?: number; fadeOut?: number; wind?: number }): PreviewHandle | null {
  if (!isSfxEnabled()) return null;
  if (a.buf) return playPreview(a.buf, opts);
  if (a.status === "failed" && a.url) {
    const delayMs = opts.startPerf !== undefined ? opts.startPerf - performance.now() : 0;
    return playElement(a.url, { offset: opts.offset, delayMs, seconds: opts.seconds });
  }
  return null;
}

/* ---------- one second (一秒猜歌) ---------- */

/**
 * Where the one-second snippets start in a preview, in ms: the first beat after the opening second
 * where the singing is strong (a voice is what people know a song by), within the first 15 seconds.
 * No beat map (the song couldn't be analysed): just past Apple's fade-in.
 */
export function hookOf(map: BeatMap | null, duration: number): number {
  const latest = Math.min(15, duration - 5);
  if (!map || !map.voice.length || !map.beats.length || latest <= 1) return DEFAULT_HOOK_MS;
  const singing = (t: number) => {
    let sum = 0;
    let n = 0;
    for (let x = t; x < t + 1; x += map.frame) {
      sum += curveAt(map.voice, map.frame, x);
      n++;
    }
    return n ? sum / n : 0;
  };
  // (from a second in: Apple's previews fade in)
  const beats = Array.from(map.beats).filter((b) => b >= 1 && b <= latest);
  if (!beats.length) return DEFAULT_HOOK_MS;
  const scores = beats.map(singing);
  const best = Math.max(...scores);
  // hardly any voice (an instrumental): the first beat; otherwise the first one sung out
  const i = best < 0.2 ? 0 : scores.findIndex((x) => x >= best * 0.75);
  return Math.min(HOOK_MAX_MS, Math.round(beats[Math.max(0, i)] * 100) * 10);
}

/** When each snippet of a one-second round plays, on the server's clock: the first two are short,
 *  the last plays on to the end of the round. */
export function snippetSpans(stageAt: number[], endsAt: number): [number, number][] {
  return stageAt.map((at, i) => [at, i < SNAP_SECONDS.length ? at + SNAP_SECONDS[i] * 1000 : Math.max(at, endsAt)]);
}

/**
 * Play a one-second round's snippets at their moments on the server's clock, every one from the
 * song's hook. A phone that loads late, or a round picking up after a buzz, joins a snippet mid-way.
 */
export function playSnippets(a: SongAudio, stageAt: number[], endsAt: number, hookMs: number, serverNow: number): (PreviewHandle | null)[] {
  const hook = hookMs / 1000;
  return snippetSpans(stageAt, endsAt).map(([from, to]) => {
    const len = (to - from) / 1000;
    const lead = from - serverNow;
    if (lead > 0) return startSong(a, { startPerf: perfAt(from, serverNow), offset: hook, seconds: len, fadeIn: 0.03, fadeOut: 0.12 });
    const done = -lead / 1000;
    if (done < len - 0.15) return startSong(a, { offset: hook + done, seconds: len - done, fadeIn: 0.05, fadeOut: 0.12 });
    return null;
  });
}

/** Whether a one-second round's snippet is playing now (the stage dances, the record spins). */
export function useSnippetOn(on: boolean, stageAt: number[], endsAt: number, now: () => number): boolean {
  const [inside, setInside] = useState(false);
  const key = stageAt.join(",");
  useEffect(() => {
    if (!on) {
      setInside(false);
      return;
    }
    const spans = snippetSpans(stageAt, endsAt);
    const tick = () => {
      const t = now();
      setInside(spans.some(([a, b]) => t >= a && t < b));
    };
    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, key, endsAt]);
  return inside;
}

/**
 * What to listen to: any number of languages (plus the world classics and today's charts), any number
 * of categories and decades, or none for all of them. Only categories and decades that a picked
 * language has songs in are offered (no rock in Korean, say); one that no longer fits is dropped.
 * (A singer's own record is another one on the shelf: Shelf.tsx.)
 */
export function PoolPicker({ pool, onPick }: { pool: string; onPick: (p: SongPool) => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const cur = parsePool(pool) ?? parsePool(firstMix(zh))!;
  // (its own language first)
  const sources = SOURCES.filter((x) => !x.aside).sort((a, b) => Number(!zh && b.key === "en") - Number(!zh && a.key === "en"));
  const withCats = cur.srcs.filter((k) => SOURCES.find((x) => x.key === k)?.cats);
  const offered = CATS.filter((c) => withCats.some((k) => !POOL_CATS[k] || POOL_CATS[k].includes(c.key)));
  const keep = cur.cats.filter((c) => offered.some((o) => o.key === c));
  const decades = ERAS.filter((e) => withCats.some((k) => !POOL_ERAS[k] || POOL_ERAS[k].includes(e.key)));
  const keepEras = cur.eras.filter((e) => decades.some((o) => o.key === e));
  const fix = withCats.length && (keep.length !== cur.cats.length || keepEras.length !== cur.eras.length) ? poolOf(cur.srcs, keep, keepEras) : "";
  const pick = useRef(onPick);
  pick.current = onPick;
  useEffect(() => {
    if (fix) pick.current(fix);
  }, [fix]);
  const everything = cur.srcs.length === sources.length;
  const toggleSrc = (k: string) => {
    const on = cur.srcs.includes(k as SourceKey);
    if (on && cur.srcs.length === 1) return; // something always plays
    onPick(poolOf(on ? cur.srcs.filter((x) => x !== k) : [...cur.srcs, k], cur.cats, cur.eras));
  };
  const toggleCat = (c: string) => onPick(poolOf(cur.srcs, cur.cats.includes(c as CatKey) ? cur.cats.filter((x) => x !== c) : [...cur.cats, c], cur.eras));
  const toggleEra = (e: string) => onPick(poolOf(cur.srcs, cur.cats, cur.eras.includes(e as EraKey) ? cur.eras.filter((x) => x !== e) : [...cur.eras, e]));
  return (
    <div className="tn-pool">
      <Ask of={zh ? "语言" : "Languages"}>
        {sources.map((x) => (
          <button key={x.key} type="button" className="chip" aria-pressed={cur.srcs.includes(x.key)} onClick={() => toggleSrc(x.key)}>
            {zh ? x.zh : x.en}
          </button>
        ))}
        <button type="button" className="chip chip-all" aria-pressed={everything} onClick={() => onPick(everything ? firstMix(zh) : poolOf(sources.map((x) => x.key), cur.cats, cur.eras))}>
          {zh ? "全选" : "All"}
        </button>
      </Ask>
      {withCats.length > 0 && (
        <Ask of={zh ? "类别" : "Styles"}>
          <button type="button" className="chip" aria-pressed={keep.length === 0} onClick={() => onPick(poolOf(cur.srcs, [], cur.eras))}>
            {zh ? "不限" : "Any"}
          </button>
          {offered.map((c) => (
            <button key={c.key} type="button" className="chip" aria-pressed={keep.includes(c.key)} onClick={() => toggleCat(c.key)}>
              {zh ? c.zh : c.en}
            </button>
          ))}
        </Ask>
      )}
      {withCats.length > 0 && decades.length > 0 && (
        <Ask of={zh ? "年代" : "Decades"}>
          <button type="button" className="chip" aria-pressed={keepEras.length === 0} onClick={() => onPick(poolOf(cur.srcs, cur.cats, []))}>
            {zh ? "不限" : "Any"}
          </button>
          {decades.map((e) => (
            <button key={e.key} type="button" className="chip" aria-pressed={keepEras.includes(e.key)} onClick={() => toggleEra(e.key)}>
              {zh ? e.zh : e.en}
            </button>
          ))}
        </Ask>
      )}
      <p className="tn-pool-hint">{zh ? "都可以多选，再点一下取消" : "Pick as many as you like. Tap again to drop one"}</p>
    </div>
  );
}

/** One of the mixer's questions, and what can be picked for it. */
function Ask({ of, children }: { of: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id}>
      <h3 id={id}>{of}</h3>
      <div className="tn-pool-row">{children}</div>
    </div>
  );
}

/** One of the four titles; `a` and `ae` empty on the hard level (no singer shown). */
export type QuizChoice = { id: number; t: string; a: string; ae: string };

/** A classic tune as a choice: its title in this phone's language, the other one underneath. A tune
 *  this phone doesn't have (the table server is a newer version than the page) shows as a "?". */
export function tuneChoice(o: number, zh: boolean): QuizChoice {
  const t = TUNES[o]?.title ?? { zh: "?", en: "?" };
  return { id: o, t: zh ? t.zh : t.en, a: t.en, ae: t.zh };
}

