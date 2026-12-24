import { Check, ChevronRight, Download, Play, RotateCcw, Share, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { reduced } from "../../lib/motion";
import { afterTap, feelOn, Tick, type Feel } from "../../lib/tick";
import { track } from "../../lib/track";
import { useBackCloses } from "../../router";
import { canShareFile, inWeChat, saveFile, shareFile } from "../../split/share";
import { Button } from "../../ui/Button";
import { Switch } from "../../ui/Switch";
import type { PaperColor } from "./art";
import { BUZZ, buzz, tick } from "./feel";
import type { Film, Filming } from "./film";
import { NoteCard, Written } from "./notes";
import { useOver } from "./over";
import { dresser, type Dress } from "./overlay";
import { trouble } from "./trouble";
import "./paper/marker-more.css";
import "./replay.css";

const secs = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, "0")}`;

/** Before the phone goes up: whether it films. Off until somebody says so, and it says where the film stays. */
export function FilmSwitch({ film, zh, acting = false }: { film: Filming; zh: boolean; /** they may only act it out */ acting?: boolean }) {
  if (film.state === "none") return null;
  const on = film.state === "on";
  return (
    <div className={`pi-film-switch ${on ? "is-on" : ""}`}>
      <Switch block on={on} disabled={film.state === "asking"} onChange={(yes) => (tick(), yes ? void film.turnOn() : film.turnOff())}>
        <strong>{zh ? `录下大家${acting ? "比划" : "给提示"}的样子` : `Film everyone ${acting ? "acting it out" : "giving clues"}`}</strong>
        <small>
          {film.state === "denied"
            ? zh
              ? "没拿到摄像头。在浏览器设置里允许，再点一次"
              : "No camera. Allow it in the browser's settings, then tap again"
            : film.state === "asking"
              ? zh
                ? "正在打开摄像头和麦克风，问你就点允许"
                : "Opening the camera and microphone. Allow them if asked"
              : zh
                ? "玩完看回放，只存在这部手机里"
                : "Watch it back. Stays on this phone"}
        </small>
      </Switch>
    </div>
  );
}

/** A moment worth a still: just after the first right one (their faces), or a second in. */
const still = (film: Film) => {
  const hit = film.shots.find((s) => s.ok);
  return Math.min(film.ms - 200, hit ? hit.to + 350 : 1200) / 1000;
};

function Still({ film }: { film: Film }) {
  return (
    <span className="pi-film-still" aria-hidden="true">
      <video src={`${film.url}#t=${still(film).toFixed(2)}`} muted playsInline preload="metadata" tabIndex={-1} style={{ rotate: `${film.turn}deg` }} />
      <i>
        <Play fill="currentColor" strokeWidth={0} />
      </i>
    </span>
  );
}

/** After a turn: its film, to open. */
export function FilmCard({ film, onOpen, zh }: { film: Film; onOpen: () => void; zh: boolean }) {
  return (
    <button type="button" className="pi-film" onClick={() => (tick(), onOpen())}>
      <Still film={film} />
      <span className="pi-film-says">
        <strong>{zh ? "看回放" : "Watch it back"}</strong>
        <small>{zh ? "大家刚才是怎么演的" : "How they acted it all out"}</small>
      </span>
      <ChevronRight aria-hidden="true" />
      <Tick />
    </button>
  );
}

/** At the end of the round: everybody's, behind one still (a phone keeps only so many films open at once). */
export function FilmsButton({ film, disabled, onOpen, zh }: { film: Film; disabled: boolean; onOpen: () => void; zh: boolean }) {
  return (
    <button type="button" className="pi-film-all" disabled={disabled} onClick={() => (tick(), onOpen())}>
      <Still film={film} />
      {zh ? "看回放" : "Replays"}
      <Tick />
    </button>
  );
}

/**
 * 回放: what the phone saw from the forehead, with the word that was up laid over it. A bar with a piece
 * for every word, the words under it to jump to, and the film to keep or to let go.
 */
export function Replay({ films, first, paper, zh, you = false, onClose, onDrop }: { films: Film[]; first?: string; paper: PaperColor; zh: boolean; you?: boolean; onClose: () => void; onDrop: (id: string) => void }) {
  const [id, setId] = useState(first ?? films[0]?.id);
  const film = films.find((f) => f.id === id) ?? films[0];
  const done = useRef(onClose);
  done.current = onClose;
  useBackCloses(true, () => done.current());
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && done.current();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  // (the last one was let go of)
  useEffect(() => {
    if (!film) done.current();
  }, [film]);
  useOver();
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => root.current?.focus({ preventScroll: true }), []);
  if (!film) return null;
  return createPortal(
    <div className="pi-replay" role="dialog" aria-modal="true" aria-label={zh ? "回放" : "Replay"} ref={root} tabIndex={-1} style={{ "--gel": "var(--gel-lemon)" } as CSSProperties}>
      <header className="pi-replay-top">
        {films.length > 1 ? (
          <div className="pi-replay-who" role="group" aria-label={zh ? "看谁的" : "Whose"}>
            {films.map((f) => (
              <button key={f.id} type="button" aria-pressed={f.id === film.id} onClick={() => (tick(), setId(f.id))}>
                {f.who}
                <Tick />
              </button>
            ))}
          </div>
        ) : (
          <h2>{you ? (zh ? "回放" : "Replay") : zh ? `${film.who}${/[a-z0-9]$/i.test(film.who) ? " " : ""}的回放` : `${film.who}'s replay`}</h2>
        )}
        <button type="button" className="pi-replay-x" aria-label={zh ? "关掉" : "Close"} onClick={() => (tick(), afterTap(onClose))}>
          <X aria-hidden="true" />
          <Tick />
        </button>
      </header>
      <Player key={film.id} film={film} paper={paper} zh={zh} you={you} onDrop={() => onDrop(film.id)} />
    </div>,
    document.body,
  );
}

function Player({ film, paper, zh, you, onDrop }: { film: Film; paper: PaperColor; zh: boolean; you: boolean; onDrop: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const over = useRef<HTMLCanvasElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const words = useRef<HTMLOListElement>(null);
  const dress = useRef<Dress | null>(null);
  const side = film.turn === 90 || film.turn === -90;
  /** width over height, as it is watched */
  const shape = side ? film.h / film.w : film.w / film.h;
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [at, setAt] = useState(0);
  const span = film.ms;

  useEffect(() => {
    let gone = false;
    void dresser(film, { zh, paper, you }).then((d) => {
      if (!gone) dress.current = d;
    });
    return () => {
      gone = true;
    };
  }, [film, zh, paper, you]);

  // the words, the head on the bar and the time, with every picture
  const seen = useRef(-1);
  const follow = useCallback(() => {
    const v = video.current;
    const c = over.current;
    if (!v || !c) return;
    const t = Math.min(span, v.currentTime * 1000);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const [w, h] = [Math.round(c.clientWidth * dpr), Math.round(c.clientHeight * dpr)];
    if (!w || !h) return;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    dress.current?.(ctx, w, h, t);
    if (head.current) head.current.style.left = `${(t / span) * 100}%`;
    if (clock.current) clock.current.textContent = `${secs(t)} / ${secs(span)}`;
    bar.current?.setAttribute("aria-valuenow", String(Math.round(t / 1000)));
    let n = 0;
    for (let i = 0; i < film.shots.length; i++) if (film.shots[i].from <= t + 30) n = i;
    if (n !== seen.current) {
      seen.current = n;
      setAt(n);
    }
  }, [film, span]);
  useEffect(() => {
    let id = 0;
    const step = () => {
      follow();
      id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [follow]);
  // the word that is up is brought to the middle of the row
  useEffect(() => {
    const row = words.current;
    const el = row?.children[at] as HTMLElement | undefined;
    if (row && el) row.scrollTo({ left: el.offsetLeft - (row.clientWidth - el.offsetWidth) / 2, behavior: reduced() ? "auto" : "smooth" });
  }, [at]);

  // it plays as it opens (the tap that opened it lets it)
  useLayoutEffect(() => {
    void video.current?.play().catch(() => {});
  }, []);
  const play = () => {
    const v = video.current;
    if (!v) return;
    if (v.ended || v.currentTime * 1000 >= span - 60) v.currentTime = 0;
    void v.play().catch(() => {});
  };
  const toggle = () => (video.current?.paused ? play() : video.current?.pause());
  const jump = (ms: number, go = true) => {
    const v = video.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min(span - 40, ms)) / 1000;
    if (go) void v.play().catch(() => {});
  };

  // the bar: a finger anywhere on it, and along it. It feels each word it comes to
  const drag = useRef<{ id: number; was: boolean; on: number } | null>(null);
  const feel = useRef<Feel | null>(null);
  useEffect(() => {
    const it = bar.current && feelOn(bar.current);
    it?.mode("drag");
    feel.current = it;
    return () => it?.stop();
  }, []);
  const toX = (e: React.PointerEvent) => {
    const b = bar.current!.getBoundingClientRect();
    const ms = ((e.clientX - b.left) / b.width) * span;
    jump(ms, false);
    const on = film.shots.filter((s) => s.from <= ms).length;
    if (drag.current && drag.current.on !== on) {
      drag.current.on = on;
      feel.current?.tick();
      buzz(BUZZ.notch);
    }
  };

  return (
    <>
      <div className="pi-replay-room">
        <div className="pi-replay-frame" style={{ "--shape": shape } as CSSProperties}>
          <video
            ref={video}
            src={film.url}
            playsInline
            preload="auto"
            style={{ rotate: `${film.turn}deg` }}
            className={side ? "is-side" : ""}
            onLoadedMetadata={(e) => {
              // (some browsers write a film without saying how long it is, and can't be jumped about in until
              // they have been to its end once)
              const v = e.currentTarget;
              if (v.duration !== Infinity) return;
              const back = () => {
                v.removeEventListener("seeked", back);
                v.currentTime = 0;
              };
              v.addEventListener("seeked", back);
              v.currentTime = span / 1000 + 60;
            }}
            onPlay={() => (setPlaying(true), setEnded(false))}
            onPause={() => setPlaying(false)}
            onEnded={() => (setPlaying(false), setEnded(true))}
          />
          <canvas ref={over} aria-hidden="true" />
          <button type="button" className={`pi-replay-tap ${playing ? "" : "is-still"} ${ended ? "is-over" : ""}`} aria-label={playing ? (zh ? "暂停" : "Pause") : zh ? "播放" : "Play"} onClick={() => (tick(), toggle())}>
            <i aria-hidden="true">{ended ? <RotateCcw strokeWidth={2.6} /> : <Play fill="currentColor" strokeWidth={0} />}</i>
            <Tick />
          </button>
        </div>
      </div>
      <div className="pi-replay-under">
        <div className="pi-replay-line">
          <div
            className="pi-replay-bar"
            ref={bar}
            role="slider"
            tabIndex={0}
            aria-label={zh ? "进度" : "Where in the film"}
            aria-valuemin={0}
            aria-valuemax={Math.round(span / 1000)}
            aria-valuenow={0}
            onPointerDown={(e) => {
              if (!e.isPrimary || drag.current) return;
              drag.current = { id: e.pointerId, was: !video.current?.paused, on: -1 };
              video.current?.pause();
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                /* it goes on without */
              }
              toX(e);
            }}
            onPointerMove={(e) => drag.current?.id === e.pointerId && toX(e)}
            onPointerUp={(e) => {
              if (drag.current?.id !== e.pointerId) return;
              const { was } = drag.current;
              drag.current = null;
              if (was) play();
            }}
            onPointerCancel={() => (drag.current = null)}
            onKeyDown={(e) => {
              const t = (video.current?.currentTime ?? 0) * 1000;
              if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                e.preventDefault();
                jump(t + (e.key === "ArrowLeft" ? -3000 : 3000), false);
              } else if (e.key === " " || e.key === "Enter") {
                e.preventDefault();
                toggle();
              }
            }}
          >
            {film.shots.map((s, i) => (
              <i key={i} className={s.ok ? "is-ok" : ""} style={{ left: `${(s.from / span) * 100}%`, width: `calc(${((s.to - s.from) / span) * 100}% - 2px)` }} />
            ))}
            <b ref={head as React.RefObject<HTMLElement>} />
          </div>
          <span className="pi-replay-time tabular" ref={clock} />
        </div>
        <ol className="pi-replay-words" ref={words} aria-label={zh ? "点一个词，跳到那里" : "Tap a word to go there"}>
          {film.shots.map((s, i) => (
            <li key={i}>
              <button type="button" className={`${i === at ? "is-now" : ""} ${s.ok ? "is-ok" : ""}`} aria-current={i === at || undefined} aria-label={`${zh ? s.word.zh : s.word.en}: ${s.ok ? (zh ? "猜对" : "right") : zh ? "没猜出" : "passed"}`} onClick={() => (tick(), jump(s.from + 60))}>
                <NoteCard paper={paper}>
                  <Written word={s.word} zh={zh} />
                </NoteCard>
                {s.ok && (
                  <i aria-hidden="true">
                    <Check strokeWidth={4} />
                  </i>
                )}
                <Tick />
              </button>
            </li>
          ))}
        </ol>
        <Keep film={film} zh={zh} paper={paper} you={you} onDrop={onDrop} onStart={() => video.current?.pause()} />
      </div>
    </>
  );
}

/** To keep it: the words are written into the film first; then the phone's own share sheet, or a download. */
function Keep({ film, zh, paper, you, onDrop, onStart }: { film: Film; zh: boolean; paper: PaperColor; you: boolean; onDrop: () => void; onStart: () => void }) {
  const [made, setMade] = useState<{ at: "no" } | { at: "work"; p: number } | { at: "yes"; file: File; bare: boolean }>({ at: "no" });
  const [sure, setSure] = useState(false);
  const [refused, setRefused] = useState(false);
  const stop = useRef<AbortController | null>(null);
  useEffect(() => () => stop.current?.abort(), []);
  useEffect(() => {
    if (!sure) return;
    const id = window.setTimeout(() => setSure(false), 3500);
    return () => window.clearTimeout(id);
  }, [sure]);
  const weChat = useMemo(inWeChat, []);

  const make = async () => {
    tick();
    onStart();
    const c = new AbortController();
    stop.current = c;
    setMade({ at: "work", p: 0 });
    const { filmName, keepFilm } = await import("./keep");
    try {
      const dress = await dresser(film, { zh, paper, you });
      const blob = await keepFilm(film, dress, (p) => !c.signal.aborted && setMade({ at: "work", p }), c.signal);
      if (c.signal.aborted) return;
      buzz(BUZZ.ok);
      setMade({ at: "yes", bare: false, file: new File([blob], filmName(Date.now(), "mp4"), { type: "video/mp4" }) });
    } catch (e) {
      if (c.signal.aborted) return;
      // (an older phone, or one short of room: the film as it was shot)
      trouble("the words weren't put in the film", e);
      const mp4 = film.blob.type.includes("mp4");
      setMade({ at: "yes", bare: true, file: new File([film.blob], filmName(Date.now(), mp4 ? "mp4" : "webm"), { type: film.blob.type }) });
    }
  };
  const send = async (file: File) => {
    if (canShareFile(file) && !refused) {
      const how = await shareFile(file);
      if (how === "sent") track("share", "postit", "one");
      if (how === "refused") setRefused(true);
      return;
    }
    saveFile(file);
    track("share", "postit", "one");
  };
  const sheet = made.at === "yes" && canShareFile(made.file) && !refused;
  return (
    <div className="pi-replay-foot">
      <p>
        {weChat
          ? zh
            ? "微信里存不了视频，看完就没了。下次用手机浏览器打开 changle.ca，就能存"
            : "WeChat can't save a film. Next time open changle.ca in the phone's browser to keep it"
          : made.at === "work"
            ? zh
              ? "正在把词写进视频"
              : "Writing the words into the video"
            : made.at === "yes" && made.bare
              ? zh
                ? "这部手机没法把词写进视频，存的是原片"
                : "This phone can't write the words in: this is the film as it was shot"
              : zh
                ? "想留就存下来，开下一轮就清掉了"
                : "Save it to keep it: the next round clears it"}
      </p>
      {sure ? (
        // (the harmless one is under the finger that just tapped, so a double tap deletes nothing)
        <div className="is-sure">
          <Button tone="quiet" size="lg" onClick={() => (tick(), afterTap(() => setSure(false)))}>
            {zh ? "留着" : "Keep it"}
            <Tick />
          </Button>
          <Button tone="danger" size="lg" onClick={() => (tick(), afterTap(onDrop))}>
            {zh ? "真的删掉" : "Delete it"}
            <Tick />
          </Button>
        </div>
      ) : (
        <div>
          <Button tone="quiet" size="lg" icon={Trash2} disabled={made.at === "work"} onClick={() => (tick(), afterTap(() => setSure(true)))}>
            <span className="pi-replay-bin">{zh ? "删掉" : "Delete"}</span>
            <Tick />
          </Button>
          {!weChat &&
            (made.at === "yes" ? (
              <Button tone="primary" size="lg" icon={sheet ? Share : Download} onClick={() => void send(made.file)}>
                {sheet ? (zh ? "发送或存相册" : "Send or save") : zh ? "保存到这台设备" : "Save it here"}
                <Tick />
              </Button>
            ) : (
              <Button tone="primary" size="lg" icon={made.at === "no" ? Download : undefined} disabled={made.at === "work"} onClick={() => void make()}>
                {made.at === "work" ? (
                  <>
                    <span className="pi-replay-far tabular">{Math.round(made.p * 100)}%</span>
                    <span className="pi-replay-made tabular" style={{ clipPath: `inset(0 ${(100 - made.p * 100).toFixed(1)}% 0 0)` }} aria-hidden="true">
                      {Math.round(made.p * 100)}%
                    </span>
                  </>
                ) : zh ? (
                  "存视频"
                ) : (
                  "Save video"
                )}
                <Tick />
              </Button>
            ))}
        </div>
      )}
      <span className="ui-visually-hidden" role="status">
        {made.at === "yes" ? (zh ? "视频做好了" : "The video is ready") : ""}
      </span>
    </div>
  );
}
