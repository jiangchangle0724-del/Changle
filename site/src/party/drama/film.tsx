import { Film, Minus, Pause, Play, Plus, RotateCcw, Scissors, Tv, Volume2, VolumeX, X } from "lucide-react";
import { createContext, lazy, Suspense, useContext, useEffect, useRef, useState } from "react";
import { clipFrom, clipRuns, type Clip } from "../../data/dramaClips";
import { pkSeeUrl } from "../../data/dramaKit";
import { haptic } from "../../lib/sfx";
import type { DramaView } from "../../shared/protocol";
import { useStore } from "../../store";
import { Sheet } from "../../ui/Sheet";
import "./film.css";

/*
 * 看原片 (Steve on Dec 22: "影视名场面能不能也找到youtube的链接可以给所有人看……如果联机模式有连接电视的话 youtube 或 bilibili
 * 的视频就只在电视显示，但是手机这边可以控制关闭增大音量或者暂停"): the famous scene as it was, before the act or after
 * it. With a big screen at the table it plays there and nowhere else, and every phone is its remote; without
 * one, on the phone that asked. The curtain waits for it either way (`film` in engine/games/drama.ts).
 */
const Player = lazy(() => import("./FilmPlayer"));

/**
 * What this phone can do about the famous scene on now (none: nothing, as on the big screen). `open`: show the
 * original, on the television (`tv`; `on`: it's up there now) or right here; not in the middle of the act. `steps`:
 * whether they're read out, for whoever may change it: the host and the actors. (`whole`: 不 NG 挑战, all of it again, to
 * choose afresh where the scene ends.)
 */
export type Famous = { tv: boolean; on: boolean; open: ((whole?: boolean) => void) | null; steps: { on: boolean; set: (on: boolean) => void; again: () => void } | null };
export const FamousHere = createContext<Famous | null>(null);

type Classic = NonNullable<DramaView["classic"]>;
/** 1:05 */
export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export const minutes = (secs: number | undefined, zh: boolean) => {
  if (!secs) return "";
  if (secs < 50) return `${Math.max(5, Math.round(secs / 5) * 5)} ${zh ? "秒" : "s"}`;
  return `${Math.max(1, Math.round(secs / 60))} ${zh ? "分钟" : "min"}`;
};
/** 不 NG 挑战: how much of it they do, from its start (where that is in the upload is nobody's business): 32 秒, 1 分 5 秒 */
export const lasting = (secs: number, zh: boolean) => {
  const [m, s] = [Math.floor(secs / 60), Math.floor(secs % 60)];
  if (!m) return zh ? `${s} 秒` : `${s} s`;
  return zh ? `${m} 分${s ? ` ${s} 秒` : "钟"}` : `${m} min${s ? ` ${s} s` : ""}`;
};
/** 不 NG 挑战: they do the whole scene, not just the start of it. */
export const wholeOf = (clips: Clip[] | undefined, to: number) => !!clips?.some((c) => Math.abs((clipRuns(c) ?? -9) - to) <= 1);
/** What the player needs to know of a clip. `cut`: where 不 NG 挑战 stops, if it has said. */
const played = (c: Clip, cut?: number | null) => ({ id: c[0], start: clipFrom(c), secs: clipRuns(c), to: cut ?? (c[3] ? clipRuns(c) : null) });

/**
 * Before the act: 看原片 (how long it is, and where it'll play), and whether the steps are read out. `again`: after
 * it, the original once more, to compare.
 */
export function FamousRow({ c, again }: { c: Pick<Classic, "clips">; again?: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const here = useContext(FamousHere);
  if (!here) return null;
  const long = again ? "" : minutes(clipRuns(c.clips?.[0]), zh);
  const what = again ? (zh ? "看看原版怎么演的" : "See how they did it") : here.tv ? (zh ? "电视放原片" : "Original on TV") : zh ? "先看原片" : "The original";
  const steps = again ? null : here.steps;
  if (!(here.open && c.clips?.length) && !steps) return null;
  return (
    <div className="dm-film-row">
      {here.open && !!c.clips?.length && (
        <button type="button" className="dm-film-open" disabled={here.on} onClick={() => here.open?.()}>
          <i aria-hidden="true">{here.tv ? <Tv size={18} strokeWidth={2.4} /> : <Play size={16} fill="currentColor" />}</i>
          <span>{what}</span>
          {long && <small>{long}</small>}
        </button>
      )}
      {steps && (
        <button type="button" className="dm-steps-ask" aria-pressed={steps.on} aria-label={zh ? "每一步的提示念出来" : "Read each step out loud"} onClick={() => (haptic(8), steps.set(!steps.on))}>
          {steps.on ? <Volume2 size={18} strokeWidth={2.4} aria-hidden="true" /> : <VolumeX size={18} strokeWidth={2.4} aria-hidden="true" />}
          <span>{steps.on ? (zh ? "每一步会念出来" : "Read aloud") : zh ? "每一步不念" : "Not read"}</span>
        </button>
      )}
    </div>
  );
}

/**
 * This phone's part in it. `send`: a word to the table's game about the original; `steps`, `say`: whether the steps are
 * read out, and the one on now once more (none: not this phone's to say). Gives back what the buttons need (put it
 * in `FamousHere`), whether the original is playing on this very phone (then the game is quiet), and what to draw.
 */
export function useFamous(v: DramaView, tv: boolean, send: (rest: Record<string, unknown>) => void, may: { steps: (on: boolean) => void; say: () => void } | null) {
  const [mine, setMine] = useState(false);
  const c = v.classic;
  const between = v.phase === "brief" || v.phase === "reveal";
  // 不 NG 挑战: how far into it the scene goes, once the table has said
  const cut = v.ng?.act?.to ?? v.result?.ng?.to ?? null;
  const key = `${v.round}|${v.phase}|${c?.id ?? ""}`;
  // the act has begun, or the next one is dealt
  useEffect(() => setMine(false), [key, tv]);
  const here: Famous | null = c
    ? {
        tv,
        on: tv && !!v.film,
        open: between
          ? (whole) => {
              haptic(10);
              if (whole) send({ do: "whole" });
              if (tv) return send({ do: "open" });
              send({ do: "mine", secs: Math.min(900, (whole ? null : cut) ?? clipRuns(c.clips?.[0]) ?? 300) });
              setMine(true);
            }
          : null,
        steps: may && { on: v.steps !== false, set: may.steps, again: may.say },
      }
    : null;
  const sheet =
    c && !tv ? (
      <FilmSheet
        c={c}
        open={mine && between}
        to={cut}
        onHere={
          v.ng?.act && v.phase === "brief"
            ? (secs) => {
                send({ do: "here", secs });
                setMine(false);
              }
            : undefined
        }
        onClose={() => setMine(false)}
      />
    ) : null;
  return { here, watching: mine && between && !tv, sheet };
}

/** 就演到这里 (不 NG 挑战): how much of it they'll do over again is whatever they have seen when somebody presses this. */
function HereButton({ onHere, off }: { onHere: () => void; /** (it has only just begun) */ off?: boolean }) {
  const zh = useStore().lang === "zh";
  return (
    <button type="button" className="dm-film-here" disabled={off} onClick={() => (haptic([12, 30, 12]), onHere())}>
      <Scissors size={22} strokeWidth={2.4} aria-hidden="true" />
      <span>
        <strong>{zh ? "就演到这里" : "Stop: we'll do this much"}</strong>
        <small>{zh ? "看到哪儿，就演到哪儿" : "You act what you've seen so far"}</small>
      </span>
    </button>
  );
}

/**
 * On the phone itself: YouTube's own player, buttons and all, and a way out if it won't play. 不 NG 挑战: `to`, where the
 * scene ends; `onHere`, to say so.
 */
function FilmSheet({ c, open, to = null, onHere, onClose }: { c: Classic; open: boolean; to?: number | null; onHere?: (secs: number) => void; onClose: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const clock = useRef<(() => number) | null>(null);
  const [n, setN] = useState(0);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    if (open) {
      setN(0);
      setBad(false);
    }
  }, [open]);
  const clip = c.clips?.[n];
  return (
    <Sheet open={open} onClose={onClose} lang={lang} title={zh ? `${c.show.zh} · 原片` : `${c.show.en}: the original`} gel="var(--gel-honey)">
      <div className="dm-film-sheet">
        <div className="dm-film-box">
          {open && clip && !bad ? (
            <Suspense fallback={null}>
              <Player
                key={clip[0]}
                {...played(clip, to)}
                at={() => 0}
                clock={clock}
                say={(x) => {
                  // (不 NG 挑战, all of it seen and nobody said stop: all of it is the scene)
                  if (x === "over") onHere && to === null ? onHere(Math.round(clipRuns(clip) ?? clock.current?.() ?? 0)) : onClose();
                  else if (x === "bad") {
                    if (n + 1 < (c.clips?.length ?? 0)) setN(n + 1);
                    else setBad(true);
                  }
                }}
              />
            </Suspense>
          ) : (
            open && <p className="dm-film-no">{zh ? "这段现在放不了，去原网站找找看。" : "It won't play here. Look for it on the site itself."}</p>
          )}
        </div>
        {onHere && !bad && <HereButton onHere={() => onHere(Math.round(clock.current?.() ?? 0))} />}
        <p className="dm-film-note">
          {onHere ? (zh ? "放不出来？" : "Won't play?") : zh ? "看完点右上角关掉，接着演。放不出来？" : "Close it when you've seen enough. Won't play?"}
          <a href={pkSeeUrl(c.set, c.see)} target="_blank" rel="noopener noreferrer">
            {zh ? "去网站上搜" : "Search for it"}
          </a>
        </p>
      </div>
    </Sheet>
  );
}

/** Every phone at the table, while the original is on the big screen: pause it, ten seconds back or on, turn it up or down, close it. */
export function FilmRemote({ v, send, now }: { v: DramaView; send: (rest: Record<string, unknown>) => void; now: () => number }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const f = v.film;
  const c = v.classic;
  // (a volume button held down: this phone goes by what it last asked for, till the table says)
  const [want, setWant] = useState<number | null>(null);
  const asked = useRef(0);
  useEffect(() => setWant(null), [f?.vol]);
  const [, tick] = useState(0);
  useEffect(() => {
    if (!f || f.paused) return;
    const id = window.setInterval(() => tick((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, [!f || f.paused]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!f || !c) return null;
  const clip = c.clips?.[f.n];
  const bili = !!clip && clip[0].startsWith("BV");
  const vol = want ?? f.vol;
  const turn = (by: number) => {
    const to = Math.max(0, Math.min(100, vol + by));
    if (to === vol) return;
    haptic(8);
    setWant(to);
    window.clearTimeout(asked.current);
    asked.current = window.setTimeout(() => send({ do: "vol", vol: to }), 90);
  };
  const at = f.from + (f.paused ? 0 : Math.max(0, (now() - f.at) / 1000));
  const all = f.to ?? clipRuns(clip);
  return (
    <section className="dm-film-remote" aria-label={zh ? "电视上的原片" : "The original on the TV"}>
      <header>
        <i aria-hidden="true">
          <Film size={18} strokeWidth={2.4} />
        </i>
        <p>
          <strong>{f.say === "bad" ? (zh ? "这段现在放不了" : "It won't play") : f.paused ? (zh ? "原片停着" : "Paused on the TV") : zh ? "电视在放原片" : "The original is on the TV"}</strong>
          <span className="tabular">{f.say === "tap" ? (zh ? "没声音？拿遥控器或鼠标点一下电视画面" : "No sound? Click once on the TV") : all ? `${mmss(Math.min(at, all))} / ${mmss(all)}` : zh ? c.show.zh : c.show.en}</span>
        </p>
        <button type="button" className="dm-film-x" onClick={() => send({ do: "close" })} aria-label={zh ? "关掉原片" : "Close the original"}>
          <X size={20} strokeWidth={2.6} aria-hidden="true" />
          {zh ? "关掉" : "Close"}
        </button>
      </header>
      {f.say !== "bad" && v.ng?.act && v.phase === "brief" && <HereButton off={at < 4} onHere={() => send({ do: "here" })} />}
      {f.say !== "bad" && (
        <div className="dm-film-keys">
          <button type="button" className="dm-film-hop" disabled={at < 1} onClick={() => (haptic(10), send({ do: "back" }))} aria-label={zh ? "退回 10 秒" : "Back 10 seconds"}>
            {zh ? "退 10 秒" : "−10 s"}
          </button>
          <button type="button" className="dm-film-play" onClick={() => (haptic(12), send({ do: f.paused ? "play" : "pause" }))}>
            {f.paused ? <Play size={20} fill="currentColor" aria-hidden="true" /> : <Pause size={20} fill="currentColor" aria-hidden="true" />}
            {f.paused ? (zh ? "接着放" : "Play") : zh ? "暂停" : "Pause"}
          </button>
          <button type="button" className="dm-film-hop" onClick={() => (haptic(10), send({ do: "on" }))} aria-label={zh ? "往前 10 秒" : "On 10 seconds"}>
            {zh ? "进 10 秒" : "+10 s"}
          </button>
          {bili ? (
            <p>{zh ? "B 站的视频在这儿调不了音量，用电视遥控器调" : "Bilibili's volume can't be set from here: use the TV's remote"}</p>
          ) : (
            <div className="dm-film-vol" role="group" aria-label={zh ? "音量" : "Volume"}>
              <button type="button" onClick={() => turn(-10)} aria-label={zh ? "小声一点" : "Quieter"} disabled={vol <= 0}>
                {vol <= 0 ? <VolumeX size={20} aria-hidden="true" /> : <Minus size={20} strokeWidth={2.6} aria-hidden="true" />}
              </button>
              <span className="tabular" style={{ ["--vol" as string]: vol / 100 }} aria-live="polite">
                <Volume2 size={16} aria-hidden="true" />
                {vol}
              </span>
              <button type="button" onClick={() => turn(10)} aria-label={zh ? "大声一点" : "Louder"} disabled={vol >= 100}>
                <Plus size={20} strokeWidth={2.6} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** The big screen, while it's on. `say` goes back to the table. */
export function TvFilm({ v, zh, now, say }: { v: DramaView; zh: boolean; now: () => number; say: (rest: Record<string, unknown>) => void }) {
  const f = v.film!;
  const c = v.classic!;
  const clip = c.clips?.[f.n];
  const live = useRef({ f, say });
  live.current = { f, say };
  // nothing will play: a moment to read why, and back to the show
  useEffect(() => {
    if (f.say !== "bad") return;
    const id = window.setTimeout(() => live.current.say({ n: live.current.f.n, is: "over" }), 7000);
    return () => window.clearTimeout(id);
  }, [f.say]);
  const at = () => {
    const x = live.current.f;
    return x.from + (x.paused ? 0 : Math.max(0, (now() - x.at) / 1000));
  };
  const bili = !!clip && clip[0].startsWith("BV");
  return (
    <div className="tvd-film" role="region" aria-label={zh ? "原片" : "The original"}>
      <div className="tvd-film-screen">
        {clip && f.say !== "bad" && (
          <Suspense fallback={null}>
            <Player key={clip[0]} {...played(clip, f.to)} at={at} paused={f.paused} vol={f.vol} hops={f.hops} bare onAt={(secs) => live.current.say({ n: f.n, is: "at", secs })} say={(is) => live.current.say({ n: f.n, is })} />
          </Suspense>
        )}
        {f.say === "bad" && <p className="tvd-film-no">{zh ? "这段原片现在放不了，直接开演吧！" : "The original won't play right now. On with the show!"}</p>}
        {f.paused && bili && (
          <p className="tvd-film-no">
            <Pause size={64} fill="currentColor" aria-hidden="true" />
          </p>
        )}
      </div>
      <footer>
        <Film size={34} strokeWidth={2.2} aria-hidden="true" />
        <strong>{zh ? c.show.zh : c.show.en}</strong>
        <span>{zh ? c.title.zh : c.title.en}</span>
        <em>{f.say === "tap" ? (zh ? "点一下电视画面，就有声音" : "Click here once for the sound") : v.ng?.act && v.phase === "brief" ? (f.to ? (zh ? "台词、表情，记住了吗？" : "The words, the faces: got them?") : zh ? "看够了，在手机上点「就演到这里」" : "Seen enough? Tap “Stop” on a phone: that's your scene") : zh ? "手机上能暂停、倒回、调音量、关掉" : "Your phones can pause it, go back, turn it up or close it"}</em>
      </footer>
    </div>
  );
}

/* ------------------------------------------------------------------ the steps, read out */

/** During the act, on the step's card: whether they're read out, and 再念一遍. */
export function StepsPill() {
  const { lang } = useStore();
  const zh = lang === "zh";
  const steps = useContext(FamousHere)?.steps;
  if (!steps) return null;
  return (
    <span className="dm-steps-pill">
      {steps.on && (
        <button type="button" onClick={() => (haptic(8), steps.again())} aria-label={zh ? "再念一遍" : "Read it again"}>
          <RotateCcw size={18} strokeWidth={2.4} aria-hidden="true" />
        </button>
      )}
      <button type="button" aria-pressed={steps.on} onClick={() => (haptic(8), steps.set(!steps.on))}>
        {steps.on ? <Volume2 size={18} strokeWidth={2.4} aria-hidden="true" /> : <VolumeX size={18} strokeWidth={2.4} aria-hidden="true" />}
        {steps.on ? (zh ? "自动念" : "Aloud") : zh ? "不念" : "Off"}
      </button>
    </span>
  );
}
