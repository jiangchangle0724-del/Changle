/**
 * 教她踩拍子 (Dec 31): a big pad on a phone, tapped along with the song that's on: eight taps (sixteen when nobody knows how fast the song goes) and the
 * dancer on the TV is on its beat, tonight and wherever it's played after (shared/dj/step.ts says why it takes a person). The big screen works it out from
 * when each tap was; once it has, the pad pulses on that beat, so whoever taught her can tell whether it's right, and tap on to get it nearer.
 */
import { Check, Drum } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useRoom } from "../../../online/RoomContext";
import { haptic } from "../../../lib/sfx";
import { stepOf, TAPS } from "../../../shared/dj/step";
import type { DjView } from "../../../shared/protocol";
import { useStore } from "../../../store";
import { Sheet } from "../../../ui/Sheet";
import { nowOf } from "../now";
import type { G } from "./ask";
import { useBeat, useBeatStyle } from "./beat";
import { ytTempo } from "./youtube";
import "../../../styles/dj-step.css";

const RING = 2 * Math.PI * 82;
/** the big screen hasn't answered this long after the taps went out: nobody's there to learn it */
const ANSWER_MS = 4000;
/** a tap this long before the page hears of it at most (the browser says when the finger landed) */
const LATE_MS = 250;

/** Whether there's a song on that she can be taught: one playing whole on this table's big screen, with her there to dance to it. */
export const canTeach = (v: DjView) => v.phase !== "wait" && v.phase !== "end" && !!v.deck.song && !v.deck.song.out && !v.deck.paused && v.dancer !== false;

type At = "idle" | "count" | "sent" | "done" | "uneven" | "lost";

export function StepSheet({ v, g, zh, gel, on, close }: { v: DjView; g: G; zh: boolean; gel?: string; on: boolean; close: () => void }) {
  const { lang } = useStore();
  return (
    <Sheet open={on} onClose={close} lang={lang} title={zh ? "教她踩拍子" : "Teach her the beat"} gel={gel}>
      {on && <StepPad key={v.deck.song?.id ?? ""} v={v} g={g} zh={zh} />}
    </Sheet>
  );
}

function StepPad({ v, g, zh }: { v: DjView; g: G; zh: boolean }) {
  const { now, clock } = useRoom();
  // (its clock as near the TV's as it gets: taps are told by it)
  useEffect(() => clock(), [clock]);
  const song = v.deck.song;
  const id = song?.id ?? null;
  const yt = song?.yt ?? null;
  const can = canTeach(v);
  const [tempo, setTempo] = useState<{ bpm: number; near?: boolean } | null>(null);
  const bpm = tempo?.bpm ?? null;
  useEffect(() => {
    let gone = false;
    if (yt)
      void ytTempo(yt).then((t) => {
        if (!gone) setTempo(t);
      });
    return () => {
      gone = true;
    };
  }, [yt]);

  const [at, setAt] = useState<At>("idle");
  const [n, setN] = useState(0);
  // (tapped at another speed than the song's known for: that's known wrong, and it takes as many as if it weren't)
  const [more, setMore] = useState(false);
  const need = bpm && !more ? TAPS.known : TAPS.unknown;
  const taps = useRef<number[]>([]);
  const pause = useRef(0);
  const wait = useRef(0);
  useEffect(
    () => () => {
      window.clearTimeout(pause.current);
      window.clearTimeout(wait.current);
    },
    [],
  );
  const again = (to: At) => {
    taps.current = [];
    setN(0);
    setMore(false);
    setAt(to);
  };

  // the big screen has it
  const taught = song?.step?.n ?? 0;
  const before = useRef(taught);
  useEffect(() => {
    if (taught <= before.current) return;
    before.current = taught;
    window.clearTimeout(wait.current);
    setAt("done");
    haptic([12, 40, 24]);
  }, [taught]);

  const pad = useRef<HTMLButtonElement>(null);
  const tap = (stamp: number) => {
    if (!can || !id) return;
    const here = performance.now();
    const t = here - (here > stamp && here - stamp < LATE_MS ? here - stamp : 0);
    const l = taps.current;
    const first = !l.length || t - l[l.length - 1] > TAPS.gapMs || l.length >= TAPS.most;
    taps.current = first ? [t] : [...l, t];
    const k = taps.current.length;
    haptic(first ? 14 : 8);
    // (the ring goes out from the finger with each one)
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) pad.current?.querySelector(".dst-wave")?.animate([{ opacity: 0.55, transform: "scale(0.8)" }, { opacity: 0, transform: "scale(1.32)" }], { duration: 480, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
    setN(k);
    if (first) setMore(false);
    if (at !== "done" || first) setAt("count");
    window.clearTimeout(pause.current);
    pause.current = window.setTimeout(() => {
      // (stopped before there were enough: from the start again)
      taps.current = [];
      setN(0);
      setMore(false);
      setAt((was) => (was === "count" ? "idle" : was));
    }, TAPS.gapMs);
    const wants = first ? (bpm ? TAPS.known : TAPS.unknown) : need;
    if (k < wants || (k - wants) % 8) return;
    const said = stepOf(taps.current.map((x) => x - taps.current[0]), bpm, tempo?.near);
    if (said === "more") return setMore(true);
    if (said === "uneven") {
      haptic([30, 60, 30]);
      return again("uneven");
    }
    // (on the server's clock, as well as this phone knows it by now)
    const server = now() - performance.now();
    g("taps", { id, t: taps.current.map((x) => Math.round(x + server)) });
    if (at !== "done") setAt("sent");
    window.clearTimeout(wait.current);
    wait.current = window.setTimeout(() => setAt((was) => (was === "sent" ? "lost" : was)), ANSWER_MS);
  };

  const known = !!song?.step;
  const beat = useBeat(v);
  const { key, style } = useBeatStyle(beat, `${id}:${song?.at ?? 0}:${song?.step?.first ?? ""}`);
  // on that beat to the frame: whoever taught her tells by it whether it's right (a delay in the styles counts from when the page gets to draw it; this
  // is when the last beat was, on the same clock as the animation's)
  const pulsing = known && at !== "count" && at !== "sent";
  const ring = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const a = pulsing && beat ? ring.current?.getAnimations()[0] : null;
    if (a) a.startTime = performance.now() - ((((now() - beat!.at) % beat!.ms) + beat!.ms) % beat!.ms);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pulsing, key]);
  const left = Math.max(0, need - n);
  const says: Record<At, string> = {
    idle: known ? (zh ? "这首她会踩了。觉得没踩准，就跟着再点一遍" : "She knows this one. If it looks off, tap it again") : zh ? "听着歌，一拍点一下，从重拍开始" : "Tap once on every beat, starting on a strong one",
    count: zh ? "对，就这样，别停" : "That's it, keep going",
    sent: zh ? "正在教她…" : "Showing her…",
    done: zh ? "学会了！她这就踩上。接着点会更准" : "Got it! She's getting on it now. Tap on to get it even closer",
    uneven: zh ? "点得有点乱，再来一遍" : "That was a bit uneven. Once more",
    lost: zh ? "电视没回应，再点一遍试试" : "The TV didn't answer. Try once more",
  };
  return (
    <div className="dst" style={style}>
      <p className="dst-song">{nowOf(v, zh).title}</p>
      <button
        ref={pad}
        type="button"
        className={`dst-pad is-${at}${pulsing ? " is-known" : ""}`}
        disabled={!can}
        onPointerDown={(e: PointerEvent) => {
          if (e.button) return;
          e.preventDefault();
          tap(e.timeStamp);
        }}
        onKeyDown={(e) => {
          if (e.repeat || (e.key !== "Enter" && e.key !== " ")) return;
          e.preventDefault();
          tap(e.timeStamp);
        }}
        aria-label={zh ? "跟着拍子点" : "Tap on the beat"}
      >
        <span className="dst-wave" aria-hidden="true" />
        <svg ref={ring} key={key} viewBox="0 0 180 180" className="dst-ring" aria-hidden="true">
          <circle cx="90" cy="90" r="82" />
          <circle cx="90" cy="90" r="82" strokeDasharray={RING} strokeDashoffset={RING * (1 - (at === "done" || at === "sent" ? 1 : Math.min(1, n / need)))} />
        </svg>
        <span className="dst-face" aria-hidden="true">
          {at === "done" || at === "sent" ? <Check size={72} strokeWidth={2.6} /> : at === "count" && left ? <b className="tabular">{left}</b> : <Drum size={68} strokeWidth={1.8} />}
        </span>
      </button>
      <p className="dst-says" role="status">
        {can ? says[at] : v.deck.paused && song ? (zh ? "歌停着呢，放起来再点" : "The song's paused. Play it, then tap") : v.dancer === false ? (zh ? "先把舞者请回来" : "Bring the dancer back first") : zh ? "先放一首歌，再来教她" : "Play a song first, then teach her"}
      </p>
      <p className="dst-why">{zh ? "教会一次，以后谁家放这首，她都踩得准" : "Taught once, she's on the beat whenever this song plays, at any table"}</p>
    </div>
  );
}

/** On the 气氛 page while a song's on that nobody has taught her yet: what it is in a line, and one press to do it. */
export function StepCard({ zh, open }: { zh: boolean; open: () => void }) {
  return (
    <button
      type="button"
      className="dst-card"
      onClick={() => {
        haptic(8);
        open();
      }}
    >
      <Drum size={26} aria-hidden="true" />
      <span>
        <b>{zh ? "教她踩拍子" : "Teach her the beat"}</b>
        <small>{zh ? "跟着这首歌点几下，电视上的她就踩准了" : "Tap along with this song and she's on it"}</small>
      </span>
    </button>
  );
}
