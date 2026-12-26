import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { reduced } from "../../lib/motion";
import { SFX } from "../../shared/dj/sfx";
import { READY, VOICED, type Style } from "../../shared/loud";
import type { SeatView } from "../../shared/protocol";
import { useStore } from "../../store";
import { SFX_TOY } from "../../party/dj/sfx/look";
import { Toy } from "../../party/dj/toys";
import { hasNoise } from "../onTv";
import { useRoom, useRoomEvent } from "../RoomContext";
import { Sitter } from "../table/Sitter";
import { feels } from "./feels";
import { say, sound } from "./hear";
import { LASTS } from "./lasts";
import { Words } from "./Words";
import "./loud.css";

/** rows lines fly in, and how long an empty one takes across (they all move at one speed, so none runs into another); under them, one for those that go the other way */
const ROWS = { phone: 3, screen: 5 };
const CROSS_S = { phone: 5.5, screen: 7.5 };
/** with less motion nothing flies: a line stands this long */
const STILL_S = 3.6;
/** a flood: a line that would have to wait longer than this is let go */
const WAIT_S = 5;
/** a line that slams down in the middle stays this long; one at a time */
const SLAM_MS = 2400;

type Line = { n: number; seat: SeatView; what: ReactNode; style: Style; row: number; dur: number; wait: number; small?: boolean };
type Slam = { n: number; seat: SeatView; what: ReactNode; /** a voiced line's own toy, beside whoever says it */ toy?: string; ms: number };

/** about how wide a line is, in ems: its face and name, then its words */
const wide = (text: string, name: string) => [...text].reduce((n, c) => n + (/[\u0000-ɏ]/.test(c) ? 0.62 : 1.1), 0) + [...name].length * 0.7 + 3;

/**
 * 弹幕 at every table (shared/loud.ts; Steve, 2026-12-25): lines with somebody's face on them fly across the top in their style, or slam down in
 * the middle; what has a voice is said, and 打碟's sounds are played. `screen`: a big screen. With one at the table all of it is there and
 * nowhere else (「在玩游戏有连接电视的情况下，这些音效弹幕都只会出现在电视大屏幕」); without one it is on everybody's phone.
 */
export function Loud({ screen = false }: { screen?: boolean }) {
  const { room, me, now } = useRoom();
  const { lang } = useStore();
  const [lines, setLines] = useState<Line[]>([]);
  const [slam, setSlam] = useState<Slam | null>(null);
  const count = useRef(0);
  const free = useRef<number[]>([]);
  const next = useRef<Slam[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const here = screen || hasNoise(room, me);
  const playing = !!room?.playing;

  const fly = (seat: SeatView, text: string, style: Style, what: ReactNode, small = false) => {
    const el = box.current;
    if (!el) return;
    const kind = screen ? "screen" : "phone";
    const em = parseFloat(getComputedStyle(el).fontSize) * (small ? 0.72 : 1);
    const across = el.clientWidth;
    const w = wide(text, seat.name) * em;
    const speed = across / CROSS_S[kind];
    const t = performance.now() / 1000;
    const rows = free.current;
    let row = style === "flip" ? ROWS[kind] : 0;
    if (style !== "flip") for (let k = 0; k < ROWS[kind]; k++) if ((rows[k] ?? 0) < (rows[row] ?? 0)) row = k;
    const wait = Math.max(0, (rows[row] ?? 0) - t);
    if (wait > WAIT_S) return;
    const still = reduced();
    const dur = still ? STILL_S : (across + w) / speed;
    rows[row] = t + wait + (still ? STILL_S : (w + em * 1.6) / speed);
    const n = ++count.current;
    setLines((l) => [...l, { n, seat, what, style, row, dur, wait, small }]);
    window.setTimeout(() => setLines((l) => l.filter((x) => x.n !== n)), (wait + dur) * 1000 + 200);
  };
  const drop = (seat: SeatView, what: ReactNode, ms = SLAM_MS, toy?: string) => {
    const s = { n: ++count.current, seat, what, toy, ms };
    setSlam((up) => (up ? (next.current.length < 3 && next.current.push(s), up) : s));
  };
  useEffect(() => {
    if (!slam) return;
    const id = window.setTimeout(() => setSlam(next.current.shift() ?? null), slam.ms);
    return () => window.clearTimeout(id);
  }, [slam]);
  // (another game, or back at the table: what was on its way doesn't belong there)
  useEffect(() => {
    next.current = [];
    free.current = [];
    setSlam(null);
    setLines([]);
  }, [room?.playing, here]);

  useRoomEvent((e) => {
    if (!here || !room) return;
    const mine = "pid" in e && e.pid === me;
    if (e.k === "feel") return feels(e.f, mine || screen ? 1 : 0.6);
    const seat = "pid" in e ? room.seats.find((s) => s.id === e.pid) : undefined;
    if (!seat) return;
    if (e.k === "fx") {
      const x = e.fx === "sfx" && room.playing !== "dj" ? SFX[e.data?.[0] ?? -1] : undefined;
      if (!x) return;
      sound(e.data![0], Math.max(0, (e.data![1] ?? 0) - now()));
      const name = lang === "zh" ? x.zh : x.en;
      return fly(seat, name, "plain", <><Toy name={SFX_TOY[x.cat]} />{name}</>, true);
    }
    if (e.k !== "loud") return;
    if (e.v) {
      const v = VOICED.find((x) => x.id === e.v);
      if (!v) return;
      void say(v.id, lang, Math.max(0, (e.at ?? 0) - now()), mine || screen ? 1 : 0.7);
      // (over the TV's game they come up from its edge, table/Shouts.tsx; a phone has its buttons there)
      if (!screen || !playing) drop(seat, <Words text={v[lang]} style={v.style} />, Math.max(SLAM_MS, (LASTS[v.id]?.[lang] ?? 2) * 1000 + 900), v.toy);
      return;
    }
    const text = e.t ?? READY.find((g) => g.id === e.r?.[0])?.lines[e.r?.[1] ?? -1]?.[lang];
    if (!text) return;
    if (e.s === "big") drop(seat, <Words text={text} style="big" />);
    else fly(seat, text, e.s, <Words text={text} style={e.s} />);
  });

  if (!here) return null;
  const all = (
    <div className="loud" data-screen={screen || undefined} ref={box}>
      <p className="ui-visually-hidden" role="status">
        {slam && (
          <>
            {slam.seat.name}: {slam.what}
          </>
        )}
      </p>
      <div aria-hidden="true">
        {lines.map((l) => (
          <div key={l.n} className={`loud-line is-${l.style}${l.small ? " is-small" : ""}`} style={{ ["--row" as string]: l.row, ["--dur" as string]: `${l.dur}s`, ["--wait" as string]: `${l.wait}s` } as CSSProperties}>
            <Sitter seat={l.seat} later />
            <small>{l.seat.name}</small>
            {l.what}
          </div>
        ))}
        {slam && (
          <div key={slam.n} className="loud-slam" style={{ ["--ms" as string]: `${slam.ms}ms` } as CSSProperties}>
            <span>
              <Sitter seat={slam.seat} mood="cheer" later />
              <small>{slam.seat.name}</small>
              {slam.toy && <Toy name={slam.toy} />}
            </span>
            <strong>{slam.what}</strong>
          </div>
        )}
      </div>
    </div>
  );
  // (on a phone over its sheets too: whoever sends a line sees it go)
  return screen ? all : createPortal(all, document.body);
}
