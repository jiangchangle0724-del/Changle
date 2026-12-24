import { Check, Mic, MicOff, Pause, Play } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { reduced } from "../../lib/anim";
import type { DramaView } from "../../shared/protocol";
import { useStore } from "../../store";
import { Switch } from "../../ui/Switch";
import { overBy, type Along, type Pace } from "./along";
import { bitsOf, type LiveCue } from "./cues";
import { hearing, keepEar, wantsEar } from "./ear";
import { byWord } from "./Words";
import "./reader.css";

/**
 * 朗读, on the phone that's read from (Dec 22): all the words, one size, the ones said lit up and the line
 * being said kept a third of the way down. It goes by itself: with the reader's voice, or at a pace.
 * A tap on a word picks it up from there.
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
    const paint = (t: number) => {
      const dt = Math.min(100, t - last);
      last = t;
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
      if (at && t - a.handAt > 2600) {
        const goal = Math.max(0, Math.min(el.scrollHeight - el.clientHeight, at.offsetTop - el.clientHeight * 0.3));
        if (Math.abs(goal - el.scrollTop) > 1) {
          y = still || Math.abs(goal - y) < 1 ? goal : y + (goal - y) * (1 - Math.exp(-dt / 190));
          el.scrollTop = y;
        }
      } else y = el.scrollTop;
      id = requestAnimationFrame(paint);
    };
    id = requestAnimationFrame(paint);
    const hand = () => void (a.handAt = performance.now());
    for (const e of ["touchmove", "wheel"] as const) el.addEventListener(e, hand, { passive: true });
    return () => {
      cancelAnimationFrame(id);
      for (const e of ["touchmove", "wheel"] as const) el.removeEventListener(e, hand);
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
function Bars({ a, still }: { a: Along; still: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (still) return;
    let id = 0;
    let h = 0;
    const step = () => {
      h += ((a.speaking ? Math.max(0.35, a.level) : 0.08) - h) * 0.2;
      ref.current?.style.setProperty("--h", h.toFixed(3));
      id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [a, still]);
  return (
    <span className={`dm-ra-bars ${still ? "is-still" : ""}`} ref={ref} aria-hidden="true">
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

/** Under the words: what moves them, and the other way. */
export function ReaderWay({ a }: { a: Along }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const can = hearing();
  const listening = a.mode === "listen";
  const note = listening
    ? a.ear === "asking"
      ? zh ? "手机在问能不能用麦克风，点「允许」" : "Your phone is asking to use the microphone: tap Allow"
      : zh ? "点哪个字，就从哪个字接着读" : "Tap a word to pick up from there"
    : a.note === "refused"
      ? zh ? "没拿到麦克风，先按速度自己走" : "No microphone, so it goes at a pace"
      : a.note === "mute"
        ? zh ? "这台手机听不清，先按速度自己走" : "This phone can't make it out, so it goes at a pace"
        : "";
  return (
    <div className="dm-ra-way">
      {note && <p role="status">{note}</p>}
      <div className="dm-ra-row">
        {!listening && (
          <div className="dm-ra-pace" role="group" aria-label={zh ? "速度" : "Pace"}>
            {PACES.map((x) => (
              <button key={x.p} type="button" aria-pressed={a.pace === x.p} onClick={() => a.setPace(x.p)}>
                {zh ? x.zh : x.en}
              </button>
            ))}
          </div>
        )}
        {can && (
          <button type="button" className="dm-act-link" onClick={() => a.listen(!listening)}>
            {listening ? <MicOff size={16} aria-hidden="true" /> : <Mic size={16} aria-hidden="true" />}
            {listening ? (zh ? "不用听，按速度走" : "Don't listen: go at a pace") : zh ? "听着我读" : "Follow my voice"}
          </button>
        )}
      </div>
    </div>
  );
}

/** At the bottom: it's listening (a tap: not for a moment), and the way to the stars. */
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
  return (
    <>
      <button type="button" className={`btn btn-lg dm-ra-hold ${listening && !a.held ? "is-live" : "btn-ghost"}`} aria-pressed={a.held} onClick={settle(() => a.hold())}>
        {listening && !a.held ? <Bars a={a} still={a.ear === "asking"} /> : a.held ? <Play size={18} fill="currentColor" aria-hidden="true" /> : <Pause size={18} fill="currentColor" aria-hidden="true" />}
        {listening ? (a.held ? (zh ? "接着听" : "Listen") : zh ? "在听你读" : "Listening") : a.held ? (zh ? "接着走" : "Go on") : zh ? "停一下" : "Pause"}
      </button>
      <button type="button" ref={done} className={`btn btn-lg dm-ra-done ${over ? "btn-primary is-over" : "btn-ghost"}`} onClick={settle(() => a.finish())}>
        <Check size={20} aria-hidden="true" />
        {zh ? "读完了" : "Done"}
      </button>
    </>
  );
}

/** On the reader's card, before they start: whether the phone is to listen, and what that means. */
export function EarSwitch() {
  const { lang } = useStore();
  const zh = lang === "zh";
  const can = hearing();
  const [on, setOn] = useState(wantsEar);
  if (!can) return null;
  return (
    <div className="dm-ra-ask">
      <Switch
        block
        on={on}
        onChange={(x) => {
          keepEar(x);
          setOn(x);
        }}
      >
        {can === "words" ? (zh ? "听着我读，读到哪亮到哪" : "Follow my voice as I read") : zh ? "听着我读，我停它也停" : "Go while I read, wait when I pause"}
      </Switch>
      <p>
        {on
          ? can === "words"
            ? zh ? "用的是手机自己的语音识别。我们不录音，也不保存。" : "Your phone's own speech recognition does the listening. We don't record or keep anything."
            : zh ? "只听有没有声音，不录音，也不保存。" : "It only listens for a voice. Nothing is recorded or kept."
          : zh ? "不听的话，它按速度自己往下走，快慢可以调。" : "Without it, the words go by themselves, at a pace you choose."}
      </p>
    </div>
  );
}
