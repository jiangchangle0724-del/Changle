import { ChevronsUp, SkipForward, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { seatColor } from "../../account/Avatar";
import { haptic } from "../../lib/sfx";
import { SEAT_COLORS } from "../../shared/looks";
import { LAMP_CHARS, lampCut, type EveShow } from "../../shared/eve";
import { useWakeLock } from "../../party/sensors";
import { useRoom } from "../RoomContext";
import { onTv } from "../onTv";
import { Bye, Lamps, Lantern, Night, Words } from "./scenes";
import { SONG } from "./sing";
import { STEP_NAMES, useNext, useRuns, useSince, useStep, useZh } from "./useNye";
import "./eve-phone.css";

/** A finger on this phone, up on the big screen: this often at most, ms. */
const APART = 130;

/**
 * 零点节目 on a phone (shared/eve.ts): the wish goes up from here, hearts and lights for what the big screen shows, and, on the
 * host's, what comes next. Without a big screen the phones have the lanterns, the words and the last picture themselves.
 * The countdown, the fireworks and the toast are online/fire's, on every screen.
 */
export default function EvePhone(): ReactNode {
  const { room, me } = useRoom();
  const zh = useZh();
  const show = room?.eve?.show;
  const step = useStep(show);
  const runs = useRuns();
  const [shut, setShut] = useState(0);
  // (nobody touches a light that is held up: it stays on)
  useWakeLock(!!show);
  if (!room || !show) return null;
  const tv = onTv(room);
  const host = room.host === me;
  const own = step !== "sky" && step !== "toast";
  return (
    <>
      {/* (it covers the table between two of them as well: no lobby for a moment) */}
      {own && (shut !== show.n || !!runs) && (
        <div className="eve-phone" data-step={step}>
          <Night />
          {show.step === "lamps" && <MyLamp key={show.n} show={show} tv={tv} />}
          {show.step === "words" && (tv ? <LookUp key={show.n} says={zh ? "看大屏" : "Eyes on the big screen"} /> : <Words key={show.n} show={show} />)}
          {step === "film" && <FilmOn key={show.n} show={show} />}
          {show.step === "sing" && <Light key={show.n} />}
          {show.step === "bye" && <Bye key={show.n} show={show} small />}
          {!runs && !host && (
            <button type="button" className="eve-away" aria-label={zh ? "不看了，回到桌上" : "Back to the table"} onClick={() => setShut(show.n)}>
              <X size={22} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
      {host ? <Bar show={show} /> : show.test && <p className="eve-bar is-tag">{zh ? "彩排" : "Rehearsal"}</p>}
    </>
  );
}

/** The film is on the big screen, or about to be: everybody to where they can see it. */
function FilmOn({ show }: { show: EveShow }) {
  const zh = useZh();
  const since = useSince(show.at, 200);
  if (since >= 0) return <LookUp hearts says={zh ? "看大屏" : "Eyes on the big screen"} />;
  return <LookUp says={zh ? `短片 ${Math.ceil(-since)} 秒后开始` : `The film starts in ${Math.ceil(-since)}`} more={zh ? "都到大屏前面来" : "Everyone to the big screen"} />;
}

/** The host's: what is on, what comes next, and no more of it (asked twice: a slip would end everybody's night). */
function Bar({ show }: { show: EveShow }) {
  const { act } = useRoom();
  const zh = useZh();
  const since = useSince(show.at, 500);
  const next = useNext(show);
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const id = window.setTimeout(() => setSure(false), 3500);
    return () => window.clearTimeout(id);
  }, [sure]);
  useEffect(() => setSure(false), [show.n]);
  const lang = zh ? "zh" : "en";
  // the film on the night itself: it goes on to midnight by itself, and one slip doesn't take it away
  if (show.step === "film" && !show.test)
    return (
      <div className="eve-bar" role="group" aria-label={zh ? "零点节目" : "The midnight program"}>
        <button type="button" className={sure ? "is-sure" : ""} onClick={() => (sure ? act({ a: "show", go: "stop" }) : setSure(true))} aria-label={sure ? undefined : zh ? "不放短片了" : "Stop the film"}>
          {sure ? (zh ? "真的不放了？" : "Stop the film?") : <X size={20} aria-hidden="true" />}
        </button>
      </div>
    );
  return (
    <div className="eve-bar" role="group" aria-label={zh ? "零点节目" : "The midnight program"}>
      {(since > 0 || show.test) && (
        <button type="button" className="is-next" onClick={() => act({ a: "show", go: "next", n: show.n })}>
          <SkipForward size={18} aria-hidden="true" />
          {next ? (zh ? `下一个：${STEP_NAMES[next][lang]}` : `Next: ${STEP_NAMES[next][lang]}`) : zh ? "结束，回到桌上" : "End, back to the table"}
        </button>
      )}
      {next && (
        <button type="button" className={sure ? "is-sure" : ""} onClick={() => (sure ? act({ a: "show", go: "stop" }) : setSure(true))} aria-label={zh ? "全部停掉" : "Stop all of it"}>
          {sure ? (zh ? "真的停？" : "Stop it?") : <X size={20} aria-hidden="true" />}
        </button>
      )}
      {show.test && <b>{zh ? "彩排" : "Rehearsal"}</b>}
    </div>
  );
}

/** This phone's own wish: pushed up, it leaves by the top, and comes up over the city on the big screen. */
function MyLamp({ show, tv }: { show: EveShow; tv: boolean }) {
  const { room, me, act } = useRoom();
  const zh = useZh();
  const mine = room?.eve?.lamps.find((l) => l.id === me);
  const [text, setText] = useState("");
  const [gone, setGone] = useState(!!mine?.up);
  const [dy, setDy] = useState(0);
  const from = useRef<{ y: number; at: number } | null>(null);
  const seat = room?.seats.find((s) => s.id === me);
  const says = mine?.t ?? text.trim();
  const letGo = () => {
    if (gone || !says) return;
    haptic([12, 40, 22]);
    setGone(true);
    act({ a: "lamp", ...(mine?.t ? {} : { t: says }), up: true });
  };
  const down = (e: PointerEvent) => {
    if (gone || !says) return;
    from.current = { y: e.clientY, at: performance.now() };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!from.current) return;
    setDy(Math.min(24, e.clientY - from.current.y));
  };
  const up = (e: PointerEvent) => {
    const f = from.current;
    from.current = null;
    if (!f) return;
    const far = f.y - e.clientY;
    const fast = far / Math.max(1, performance.now() - f.at);
    if (far > 110 || (far > 30 && fast > 0.45)) return letGo();
    setDy(0);
  };
  const asks = !mine?.t && !gone;
  return (
    <>
      {gone && <Lamps show={show} small />}
      {(!gone || mine?.up) && !(!says && gone) && (
        <div className="eve-mine" data-gone={gone || undefined} style={{ ["--dy" as string]: `${dy}px`, ["--c" as string]: SEAT_COLORS[seat ? seatColor(seat) : 4] } as CSSProperties} onPointerDown={asks ? undefined : down} onPointerMove={asks ? undefined : move} onPointerUp={asks ? undefined : up} onPointerCancel={() => { from.current = null; setDy(0); }}>
          <Lantern text={says || `${show.key.slice(3)}…`} />
        </div>
      )}
      <div className="eve-low">
        {gone ? (
          <p>{tv ? (zh ? "飞上去了，看大屏" : "It's up there. Look at the big screen") : zh ? "飞上去了" : "It's on its way"}</p>
        ) : asks ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              letGo();
            }}
          >
            <input value={text} onChange={(e) => setText(lampCut(e.target.value))} maxLength={LAMP_CHARS} placeholder={zh ? `${show.key.slice(3)} 想要什么？` : `What do you want from ${show.key.slice(3)}?`} aria-label={zh ? "你的愿望" : "Your wish"} enterKeyHint="send" />
            <button type="submit" disabled={!text.trim()}>
              {zh ? "放飞" : "Let it go"}
            </button>
          </form>
        ) : (
          <button type="button" className="eve-push" onClick={letGo}>
            <ChevronsUp size={30} aria-hidden="true" />
            {zh ? "往上一推，放飞它" : "Push it up and let it go"}
          </button>
        )}
      </div>
    </>
  );
}

/** What the big screen shows is for the big screen. `hearts`: every tap here is one there. */
function LookUp({ says, more, hearts = false }: { says: string; more?: string; hearts?: boolean }) {
  const { room, me, act } = useRoom();
  const zh = useZh();
  const seat = room?.seats.find((s) => s.id === me);
  const color = SEAT_COLORS[seat ? seatColor(seat) : 4];
  const last = useRef(0);
  const [mine, setMine] = useState<{ n: number; x: number; y: number }[]>([]);
  const n = useRef(0);
  const tap = (e: PointerEvent) => {
    if (!hearts || performance.now() - last.current < APART) return;
    last.current = performance.now();
    haptic(8);
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width;
    const y = (e.clientY - box.top) / box.height;
    act({ a: "spark", x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) });
    const one = { n: n.current++, x: e.clientX - box.left, y: e.clientY - box.top };
    setMine((l) => [...l.slice(-9), one]);
    window.setTimeout(() => setMine((l) => l.filter((h) => h.n !== one.n)), 900);
  };
  return (
    <div className="eve-look" onPointerDown={tap}>
      <strong>{says}</strong>
      {(more || hearts) && <p>{more ?? (zh ? "点哪里都行，送一颗心上去" : "Tap anywhere to send a heart up")}</p>}
      {mine.map((h) => (
        <svg key={h.n} viewBox="0 0 24 24" style={{ left: h.x, top: h.y, color }} aria-hidden="true">
          <path fill="currentColor" d="M12 21s-7.6-4.7-9.7-9.3C.7 8 2.6 4 6.4 4c2.3 0 4 1.2 5.6 3.4C13.6 5.2 15.3 4 17.6 4c3.8 0 5.7 4 4.1 7.7C19.6 16.3 12 21 12 21z" />
        </svg>
      ))}
    </div>
  );
}

/** the colors a light can have, their own first */
const LIGHTS = [0, 3, 6, 9, 12] as const;
/** 大合唱: the phone is a light to hold up. A tap makes that person jump on the big screen. */
function Light() {
  const { room, me, act } = useRoom();
  const zh = useZh();
  const seat = room?.seats.find((s) => s.id === me);
  const own = seat ? seatColor(seat) : 4;
  const [c, setC] = useState(own);
  const last = useRef(0);
  const tap = () => {
    if (performance.now() - last.current < APART) return;
    last.current = performance.now();
    haptic(14);
    act({ a: "spark", x: Math.random(), y: 0.5 });
  };
  const all = [own, ...LIGHTS.map((n) => n % SEAT_COLORS.length).filter((n) => n !== own)].slice(0, 5);
  return (
    <div className="eve-light" style={{ ["--c" as string]: SEAT_COLORS[c] } as CSSProperties} onPointerDown={tap}>
      <i aria-hidden="true" />
      <strong>{SONG.name}</strong>
      <p>{zh ? "把手机举起来，一起晃，一起唱" : "Hold your phone up, sway, and sing"}</p>
      <div role="group" aria-label={zh ? "灯的颜色" : "Color of the light"} onPointerDown={(e) => e.stopPropagation()}>
        {all.map((n) => (
          <button key={n} type="button" aria-pressed={n === c} aria-label={zh ? "换颜色" : "Another color"} style={{ background: SEAT_COLORS[n] }} onClick={() => setC(n)} />
        ))}
      </div>
    </div>
  );
}
