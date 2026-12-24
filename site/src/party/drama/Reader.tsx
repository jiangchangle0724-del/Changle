import { AudioLines, Check, ChevronsDown, Hand, Mic, Pause, Play, Volume2, VolumeX, type LucideIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { reduced } from "../../lib/anim";
import type { DramaView } from "../../shared/protocol";
import { useStore } from "../../store";
import { Switch } from "../../ui/Switch";
import { overBy, type Along, type Pace } from "./along";
import { bitsOf, type LiveCue } from "./cues";
import { hearing, keepWay, readWay, type ReadWay } from "./ear";
import { byWord } from "./Words";
import "./reader.css";

/**
 * 朗读, on the phone that's read from (Dec 22): all the words, one size, the ones said lit up. By hand the reader
 * moves them, and the line that has come to the top is the one they're on; with their voice or at a pace the
 * words go by themselves, the line being said kept a third of the way down. A tap on a word goes on from there.
 */
export function Reader({ a, v, c }: { a: Along; v: DramaView; c: LiveCue }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const box = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLElement>(null);
  const lines = v.read?.lines ?? [];
  // the words as they're lit, cut the same way as follow.ts cuts them
  const cut = useMemo(() => {
    let k = 0;
    return lines.map((l) => {
      const bits = bitsOf(zh ? l.zh : l.en, zh);
      return (zh ? byWord(bits) : [{ bits, whole: false }]).map((w) => ({ whole: w.whole, bits: w.bits.map((b) => ({ ...b, k: k++ })) }));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.read?.id, zh]);

  // painted here, sixty times a second, and not by React
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const bits = [...el.querySelectorAll<HTMLElement>("[data-k]")];
    const rows = [...el.querySelectorAll<HTMLElement>("p")];
    let lit = 0;
    let line = -1;
    let y = el.scrollTop;
    let id = 0;
    let last = performance.now();
    const still = reduced();
    let hand = false;
    // by hand, the line that's a third of the way down is the one they're on; but the first has to be before anything
    // has moved, and the last as the page comes to its end
    const room = () => Math.max(1, el.scrollHeight - el.clientHeight);
    const mark = (top: number) => {
      const h = el.clientHeight;
      const from = (rows[0]?.offsetTop ?? 0) + 6;
      const near = Math.min(1, top / (h * 0.6));
      const far = Math.max(0, Math.min(1, (top - room()) / (h * 0.6) + 1));
      return top + from + (h * 0.3 - from) * near + h * 0.32 * far;
    };
    /** How far to scroll for a line to be the one. */
    const topFor = (row: number) => {
      const want = (rows[row]?.offsetTop ?? 0) + 4;
      let [lo, hi] = [0, room()];
      if (row <= 0 || mark(0) >= want) return 0;
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        if (mark(mid) >= want) hi = mid;
        else lo = mid;
      }
      return Math.min(room(), Math.ceil(hi) + 1);
    };
    const paint = (t: number) => {
      const dt = Math.min(100, t - last);
      last = t;
      if (a.byHand !== hand) {
        hand = a.byHand;
        el.classList.toggle("is-by-hand", hand);
        y = el.scrollTop;
      }
      if (hand) {
        if (a.goTo !== null) {
          // (a line was tapped, or the way was changed: it slides under the mark)
          const goal = topFor(Math.min(rows.length - 1, a.goTo));
          y = still || Math.abs(goal - y) < 1 ? goal : y + (goal - y) * (1 - Math.exp(-dt / 110));
          el.scrollTop = y;
          if (y === goal) a.goTo = null;
        }
        const at = mark(el.scrollTop);
        let k = 0;
        while (k + 1 < rows.length && rows[k + 1].offsetTop <= at) k++;
        if (a.goTo === null) a.row(k, el.scrollTop >= room() - 3);
      }
      const to = Math.max(0, Math.min(bits.length, Math.floor(a.shown + 0.001)));
      while (lit < to) bits[lit++].classList.add("is-said");
      while (lit > to) bits[--lit].classList.remove("is-said");
      const at = bits[Math.min(bits.length - 1, to)];
      const now = a.f.pieces[Math.min(bits.length - 1, to)]?.line ?? 0;
      if (now !== line) {
        rows.forEach((r, i) => {
          r.classList.toggle("is-on", i === now);
          r.classList.toggle("is-done", i < now);
        });
        line = now;
      }
      if (bar.current) bar.current.style.setProperty("--by", String(bits.length ? to / bits.length : 0));
      // (a finger on the words has them for a moment)
      if (at && !hand && t - a.handAt > 2600) {
        const goal = Math.max(0, Math.min(el.scrollHeight - el.clientHeight, at.offsetTop - el.clientHeight * 0.3));
        if (Math.abs(goal - el.scrollTop) > 1) {
          y = still || Math.abs(goal - y) < 1 ? goal : y + (goal - y) * (1 - Math.exp(-dt / 190));
          el.scrollTop = y;
        }
      } else if (a.goTo === null) y = el.scrollTop;
      id = requestAnimationFrame(paint);
    };
    id = requestAnimationFrame(paint);
    const touched = () => {
      a.handAt = performance.now();
      a.goTo = null;
    };
    for (const e of ["touchmove", "wheel"] as const) el.addEventListener(e, touched, { passive: true });
    return () => {
      cancelAnimationFrame(id);
      for (const e of ["touchmove", "wheel"] as const) el.removeEventListener(e, touched);
    };
  }, [a, cut]);

  return (
    <section className="dm-cue is-read is-mine is-reader">
      <header className="dm-cue-top">
        <span className="dm-cue-tag">{zh ? (v.read?.title.zh ?? "") : (v.read?.title.en ?? "")}</span>
        <span className="dm-ra-bar" ref={bar} role="img" aria-label={zh ? `第 ${c.i + 1} 句，共 ${c.n} 句` : `Line ${c.i + 1} of ${c.n}`} />
      </header>
      <div
        className="dm-ra-words"
        ref={box}
        lang={zh ? "zh-CN" : "en"}
        onClick={(e) => {
          const k = (e.target as HTMLElement).closest<HTMLElement>("[data-k]")?.dataset.k;
          if (k !== undefined) a.tap(Number(k));
        }}
      >
        {cut.map((words, i) => (
          <p key={i}>
            <span className="dm-sr">{zh ? lines[i].zh : lines[i].en}</span>
            <span aria-hidden="true">
              {words.map((w, j) => {
                const bits = w.bits.map((b) => (
                  <i key={b.k} data-k={b.k} className={b.dir ? "is-dir" : undefined}>
                    {b.s}
                  </i>
                ));
                return w.whole ? (
                  <span key={j} className="dm-word">
                    {bits}
                  </span>
                ) : (
                  bits
                );
              })}
            </span>
          </p>
        ))}
      </div>
    </section>
  );
}

/** Four bars that move with the voice. */
function Bars({ a }: { a: Along }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let id = 0;
    let h = 0;
    const step = () => {
      h += ((a.speaking ? Math.max(0.35, a.level) : 0.08) - h) * 0.2;
      ref.current?.style.setProperty("--h", h.toFixed(3));
      id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [a]);
  return (
    <span className="dm-ra-bars" ref={ref} aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

const PACES: { p: Pace; zh: string; en: string }[] = [
  { p: "slow", zh: "慢", en: "Slow" },
  { p: "normal", zh: "正常", en: "Normal" },
  { p: "fast", zh: "快", en: "Fast" },
];

type Way = { way: ReadWay; icon: LucideIcon; zh: string; en: string };
const WAYS: Way[] = [
  { way: "hand", icon: Hand, zh: "自己滑", en: "By hand" },
  { way: "listen", icon: Mic, zh: "听着走", en: "Listen" },
  { way: "glide", icon: ChevronsDown, zh: "自动走", en: "Auto" },
];

/** The three ways the words can move: a row of them to choose from (listening only where the phone can). */
function Ways({ on, pick, label }: { on: ReadWay; pick: (w: ReadWay) => void; label: string }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const can = hearing();
  return (
    <div className="dm-ra-ways" role="group" aria-label={label}>
      {WAYS.filter((w) => can || w.way !== "listen").map((w) => (
        <button key={w.way} type="button" aria-pressed={on === w.way} onClick={() => pick(w.way)}>
          <w.icon size={16} aria-hidden="true" />
          {zh ? w.zh : w.en}
        </button>
      ))}
    </div>
  );
}

/** Under the words: how it stands, the three ways, and the music. `scape`: is it on; `onScape`: may this phone say so. */
export function ReaderWay({ a, scape, onScape }: { a: Along; scape: boolean; /** absent: this phone plays nothing now, or may not say */ onScape?: (on: boolean) => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  // (the phone is late with its microphone: the page says so without being asked)
  const [, look] = useState(0);
  const asking = a.mode === "listen" && a.ear === "asking";
  useEffect(() => {
    if (!asking) return;
    const id = window.setInterval(() => look((n) => n + 1), 500);
    return () => window.clearInterval(id);
  }, [asking]);
  const note = asking
    ? a.slow
      ? zh ? "麦克风还没打开。先自己滑着读，开了就跟着你走" : "The microphone isn't open yet. Scroll as you read; once it is, it follows you"
      : zh ? "手机在问能不能用麦克风，点「允许」" : "Your phone is asking to use the microphone: tap Allow"
    : a.mode === "listen"
      ? zh ? "点哪个字，就从哪个字接着读" : "Tap a word to pick up from there"
      : a.mode === "hand"
        ? a.note === "refused"
          ? zh ? "这台手机没打开麦克风，自己滑着读吧" : "This phone didn't open its microphone, so scroll as you read"
          : a.note === "mute"
            ? zh ? "这台手机听不清，自己滑着读吧" : "This phone can't make it out, so scroll as you read"
            : zh ? "读到哪，滑到哪" : "Scroll as you read"
        : "";
  return (
    <div className="dm-ra-way">
      {note ? (
        <p role="status">{note}</p>
      ) : (
        <div className="dm-ra-pace" role="group" aria-label={zh ? "速度" : "Pace"}>
          {PACES.map((x) => (
            <button key={x.p} type="button" aria-pressed={a.pace === x.p} onClick={() => a.setPace(x.p)}>
              {zh ? x.zh : x.en}
            </button>
          ))}
        </div>
      )}
      <div className="dm-ra-row">
        <Ways on={a.mode} pick={(w) => w !== a.mode && a.choose(w)} label={zh ? "翻页方式" : "Turning the page"} />
        {onScape && (
          <button type="button" className="dm-ra-sound" aria-pressed={scape} aria-label={zh ? "配乐和音效" : "Music and effects"} onClick={() => onScape(!scape)}>
            {scape ? <Volume2 size={20} aria-hidden="true" /> : <VolumeX size={20} aria-hidden="true" />}
          </button>
        )}
      </div>
    </div>
  );
}

/** At the bottom: what it's doing (a tap: not for a moment), and the way to the stars. */
export function ReaderButtons({ a, settle }: { a: Along; settle: <A extends unknown[]>(f: (...x: A) => void) => (...x: A) => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const done = useRef<HTMLButtonElement>(null);
  const over = a.overAt > 0;
  useEffect(() => {
    if (!over) return;
    let id = 0;
    const step = () => {
      done.current?.style.setProperty("--by", overBy(a).toFixed(3));
      id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [a, over]);
  const listening = a.mode === "listen";
  // (by hand there's nothing to stop: one button, bright once they've come to the end)
  const ready = over || (a.byHand && a.atEnd);
  return (
    <>
      {listening && a.ear === "asking" ? (
        <button type="button" className="btn btn-lg btn-ghost dm-ra-hold" onClick={settle(() => a.choose("hand"))}>
          <Hand size={18} aria-hidden="true" />
          {zh ? "不等了，自己滑" : "Scroll it myself"}
        </button>
      ) : (
        a.mode !== "hand" && (
          <button type="button" className={`btn btn-lg dm-ra-hold ${listening && !a.held ? "is-live" : "btn-ghost"}`} aria-pressed={a.held} onClick={settle(() => a.hold())}>
            {listening && !a.held ? <Bars a={a} /> : a.held ? <Play size={18} fill="currentColor" aria-hidden="true" /> : <Pause size={18} fill="currentColor" aria-hidden="true" />}
            {listening ? (a.held ? (zh ? "接着听" : "Listen") : zh ? "在听你读" : "Listening") : a.held ? (zh ? "接着走" : "Go on") : zh ? "停一下" : "Pause"}
          </button>
        )
      )}
      <button type="button" ref={done} className={`btn btn-lg dm-ra-done ${ready ? "btn-primary" : "btn-ghost"} ${over ? "is-over" : ""}`} onClick={settle(() => a.finish())}>
        <Check size={20} aria-hidden="true" />
        {zh ? "读完了" : "Done"}
      </button>
    </>
  );
}

/** On the reader's card, before they start: how the words are to move, what that means, and the music. */
export function ReadSetup({ scape, onScape }: { scape: boolean; onScape?: (on: boolean) => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const can = hearing();
  const [way, setWay] = useState<ReadWay>(() => (readWay() === "listen" && !can ? "hand" : readWay()));
  const means =
    way === "hand"
      ? zh ? "读到哪，滑到哪，想多快就多快。" : "You scroll as you read, as fast or as slow as you like."
      : way === "glide"
        ? zh ? "它按速度自己往上走，快慢可以调。" : "The words go up by themselves, at a pace you choose."
        : can === "words"
          ? zh ? "读到哪，亮到哪。用的是手机自己的语音识别，我们不录音。听的时候这台手机不放音乐。" : "It lights up the words as you say them, with your phone's own speech recognition. We don't record. While it listens, this phone plays no music."
          : zh ? "你读它就走，你停它也停。只听有没有声音，不录音。听的时候这台手机不放音乐。" : "It goes while you read and waits when you pause. It only listens for a voice, and records nothing. While it listens, this phone plays no music.";
  return (
    <div className="dm-ra-ask">
      <h4>{zh ? "翻页方式" : "Turning the page"}</h4>
      <Ways
        on={way}
        pick={(w) => {
          keepWay(w);
          setWay(w);
        }}
        label={zh ? "翻页方式" : "Turning the page"}
      />
      <p>{means}</p>
      {onScape && (
        <Switch block on={scape} onChange={onScape}>
          <AudioLines size={18} aria-hidden="true" /> {zh ? "配乐和音效，跟着内容走" : "Music and effects that follow the words"}
        </Switch>
      )}
    </div>
  );
}
