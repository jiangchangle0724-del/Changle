import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { seatColor } from "../../account/Avatar";
import { reduced } from "../../lib/motion";
import { audioRunning } from "../../lib/sfx";
import { SEAT_COLORS } from "../../shared/looks";
import type { EveShow } from "../../shared/eve";
import type { RoomView } from "../../shared/protocol";
import { CITY } from "../fire/Fireworks";
import { lampGoes } from "../fire/sound";
import { useRoom } from "../RoomContext";
import { Sitter } from "../table/Sitter";
import { useRuns, useSince, useZh } from "./useNye";
import { lineAt, WORDS, WORDS_S } from "./words";
import "./scenes.css";

/** What all of it happens over: the city at night, its stars, its water. */
export function Night() {
  const stars = useMemo(() => Array.from({ length: 46 }, (_, i) => ({ left: `${(i * 61.8) % 100}%`, top: `${(i * i * 7.3) % 52}%`, "--i": i % 9 }) as CSSProperties), []);
  return (
    <div className="eve-night" aria-hidden="true">
      {stars.map((s, i) => (
        <i key={i} style={s} />
      ))}
      <img src={CITY} alt="" width={2160} height={640} draggable={false} />
    </div>
  );
}

/** A paper lantern with somebody's wish on it. */
export function Lantern({ text, name, color }: { text: string; name?: string; color?: string }) {
  const long = [...text].reduce((n, c) => n + (c > "\u2e7f" ? 1 : 0.55), 0);
  // (a long word isn't broken: the letters get smaller first)
  const word = Math.max(...text.split(/\s+/).map((w) => (/[^\x00-\x7f]/.test(w) ? 0 : w.length)));
  return (
    <span className="lantern" data-long={long > 14 || word > 8 ? "2" : long > 7 || word > 5 ? "1" : undefined}>
      <i aria-hidden="true" />
      <b>{text}</b>
      {name && <small style={{ color }}>{name}</small>}
    </span>
  );
}

const seatOf = (room: RoomView | null, id: string) => room?.seats.find((s) => s.id === id);
const colorOf = (room: RoomView | null, id: string) => {
  const s = seatOf(room, id);
  return SEAT_COLORS[s ? seatColor(s) : 4];
};

/** one goes up this long after the one before it, ms; and stays where it can be read, then gets small among the stars */
const APART_MS = 2000;
const FLIGHT_MS = 15_000;
const READ_MS = 8_000;
/** everybody has this long to let theirs go by hand, s; then the last ones go together */
const HANDS_S = 26;

/** 放天灯: everybody's wish, over the city. `small`: on a phone. */
export function Lamps({ show, small = false }: { show: EveShow; small?: boolean }) {
  const { room, nameOf } = useRoom();
  const zh = useZh();
  const runs = useRuns();
  const since = useSince(show.at);
  const lamps = room?.eve?.lamps ?? [];
  const up = lamps.filter((l) => l.up && l.t);
  // in the order they went, each with the moment it may start here
  const order = useRef(new Map<string, { n: number; at: number }>());
  const next = useRef(0);
  for (const l of up)
    if (!order.current.has(l.id)) {
      const at = Math.max(performance.now(), next.current);
      next.current = at + APART_MS;
      order.current.set(l.id, { n: order.current.size, at });
    }
  const said = useRef({ rest: false, done: false });
  useEffect(() => {
    if (!runs || since < 0) return;
    if (up.length < lamps.length) {
      if (since > HANDS_S && !said.current.rest) {
        said.current.rest = true;
        runs.rest();
      }
      return;
    }
    if (!said.current.done && since > 6 && performance.now() > next.current - APART_MS + READ_MS) {
      said.current.done = true;
      runs.done(show);
    }
  }, [since, up.length, lamps.length, runs, show]);
  const waits = lamps.length - up.length;
  return (
    <div className="eve-lamps" data-small={small || undefined}>
      {!small && (
        <header className="eve-title">
          <strong>{zh ? "把 2027 的愿望放上天" : "Send your 2027 wishes up"}</strong>
          <span className="tabular">{waits > 0 ? (zh ? `手机上往上一推，还有 ${waits} 盏` : `Swipe up on your phone. ${waits} to go`) : zh ? "都飞起来了" : "They're all up"}</span>
        </header>
      )}
      {up.map((l) => (
        <Flight key={l.id} {...order.current.get(l.id)!} small={small}>
          <Lantern text={l.t!} name={nameOf(l.id)} color={colorOf(room, l.id)} />
        </Flight>
      ))}
    </div>
  );
}

/** One lantern on its way: up from behind the houses, still for as long as it takes to read, then away to its own place among the stars. */
function Flight({ n, at, small, children }: { n: number; at: number; small: boolean; children: React.ReactNode }) {
  const el = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = el.current;
    const box = node?.parentElement;
    if (!node || !box) return;
    const w = box.offsetWidth;
    const h = box.offsetHeight;
    // (four places side by side, on a phone two over two: each is free again before its turn comes round, so none is read through another)
    const places = small ? [[0.29, 0.25], [0.71, 0.31], [0.29, 0.52], [0.71, 0.58]] : [[0.38, 0.38], [0.62, 0.43], [0.13, 0.42], [0.87, 0.38]];
    const [px, py] = places[n % places.length];
    const x = px * w;
    const y = py * h;
    // (a place of its own up there, none on top of another)
    const ex = (0.08 + ((n * 0.618) % 1) * 0.84) * w;
    const ey = (0.05 + ((n * 0.371) % 1) * 0.2) * h;
    const wait = Math.max(0, at - performance.now());
    const to = (px: number, py: number, k: number, r = 0) => `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -50%) scale(${k}) rotate(${r}deg)`;
    const sound = window.setTimeout(() => !small && audioRunning() && lampGoes(n), wait);
    if (reduced()) {
      node.style.transform = to(x, (0.16 + 0.2 * (Math.floor(n / places.length) % 3)) * h, small ? 0.5 : 0.56);
      return () => window.clearTimeout(sound);
    }
    const flight = node.animate(
      [
        { transform: to(x, h * 1.16, 0.55, -2), opacity: 0, easing: "cubic-bezier(0.22, 0.9, 0.35, 1)" },
        { transform: to(x, h * 0.98, 0.6, -2), opacity: 1, offset: 0.04, easing: "cubic-bezier(0.22, 0.9, 0.35, 1)" },
        { transform: to(x, y, 1, 1.5), opacity: 1, offset: 0.26, easing: "ease-in-out" },
        { transform: to(x + (n % 2 ? 1 : -1) * w * 0.02, y - h * 0.05, 1, -1), opacity: 1, offset: 0.58, easing: "cubic-bezier(0.5, 0, 0.5, 1)" },
        { transform: to(ex, ey, 0.13, 0), opacity: 1 },
      ],
      { duration: FLIGHT_MS, delay: wait, fill: "both" },
    );
    return () => {
      window.clearTimeout(sound);
      flight.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="eve-lamp" ref={el} style={{ zIndex: n + 1 }}>
      {children}
    </div>
  );
}

/** 结语: one thought at a time, both languages together. */
export function Words({ show }: { show: EveShow }) {
  const runs = useRuns();
  const since = useSince(show.at, 120);
  const said = useRef(false);
  useEffect(() => {
    if (!runs || said.current || since < WORDS_S + 0.8) return;
    said.current = true;
    runs.done(show);
  }, [since, runs, show]);
  const i = lineAt(since);
  return (
    <div className="eve-words" role="status">
      {i >= 0 && (
        <p key={i} data-last={i === WORDS.length - 1 || undefined} style={{ ["--stay" as string]: `${WORDS[i].s}s` } as CSSProperties}>
          <strong>{WORDS[i].zh}</strong>
          <span lang="en">{WORDS[i].en}</span>
        </p>
      )}
    </div>
  );
}

/** the last picture stays this long at most, s */
const BYE_S = 240;
/** 合影: everybody at the table, the year, for a picture together. */
export function Bye({ show, small = false }: { show: EveShow; small?: boolean }) {
  const { room } = useRoom();
  const zh = useZh();
  const runs = useRuns();
  const since = useSince(show.at, 1000);
  const said = useRef(false);
  useEffect(() => {
    if (!runs || said.current || since < BYE_S) return;
    said.current = true;
    runs.done(show);
  }, [since, runs, show]);
  const here = (room?.seats ?? []).filter((s) => !s.watch);
  const y = show.key.slice(3);
  // (as for a photograph: many of them stand in rows, the host in the middle of the first)
  const rows = here.length > (small ? 12 : 13) ? 3 : here.length > (small ? 5 : 6) ? 2 : 1;
  const per = Math.max(1, Math.ceil(here.length / rows));
  const rest = here.filter((s) => s.id !== room?.host);
  const front = rest.splice(0, Math.max(0, per - (rest.length < here.length ? 1 : 0)));
  front.splice(Math.floor((front.length + 1) / 2), 0, ...here.filter((s) => s.id === room?.host));
  const stand = [...Array.from({ length: rows - 1 }, (_, r) => rest.slice(r * per, (r + 1) * per)).reverse(), front];
  // (each row between the heads of the one before it: some stand a quarter of a place to the right, the others to the left)
  const between = stand.map((row, k) => k < rows - 1 && (front.length - row.length + rows - 1 - k) % 2 !== 0);
  return (
    <div className="eve-bye" data-small={small || undefined} data-rows={rows} style={{ ["--n" as string]: per, ["--rows" as string]: rows } as CSSProperties}>
      <strong className="eve-year">{y}</strong>
      <p>
        <b>{zh ? "同一张桌子，同一群人" : "Same table, same people"}</b>
        <span className="tabular">{`${y}.01.01 · ${zh ? "温哥华" : "Vancouver"}`}</span>
      </p>
      {stand.map((row, k) => (
        <div key={k} className={k < rows - 1 ? "eve-crowd is-back" : "eve-crowd"} style={{ ["--r" as string]: rows - 1 - k, ["--aside" as string]: !between.includes(true) ? 0 : between[k] ? 0.25 : -0.25 } as CSSProperties}>
          {row.map((s, i) => (
            <span key={s.id} style={{ ["--i" as string]: i + k * 3 } as CSSProperties}>
              <Sitter seat={s} crown={s.id === room?.host} mood={(i + k) % 3 === 1 ? "wave" : "cheer"} />
              <small>{s.name}</small>
            </span>
          ))}
        </div>
      ))}
      {!small && <small className="eve-pose">{zh ? "都到屏幕前面来，合个影" : "Everyone in front of the screen for a photo"}</small>}
    </div>
  );
}

/** What fingers on the phones send up over a film or a song: hearts, in each person's colour. */
export function Hearts() {
  const { room, on } = useRoom();
  const [list, setList] = useState<{ n: number; x: number; c: string }[]>([]);
  const n = useRef(0);
  const seats = useRef(room);
  seats.current = room;
  useEffect(
    () =>
      on((e) => {
        if (e.k !== "spark") return;
        const one = { n: n.current++, x: e.x, c: colorOf(seats.current, e.pid) };
        setList((l) => [...l.slice(-23), one]);
        window.setTimeout(() => setList((l) => l.filter((h) => h.n !== one.n)), 3600);
      }),
    [on],
  );
  return (
    <div className="eve-hearts" aria-hidden="true">
      {list.map((h) => (
        <svg key={h.n} viewBox="0 0 24 24" style={{ color: h.c, ["--x" as string]: h.x, ["--w" as string]: (h.n % 5) - 2 } as CSSProperties}>
          <path fill="currentColor" d="M12 21s-7.6-4.7-9.7-9.3C.7 8 2.6 4 6.4 4c2.3 0 4 1.2 5.6 3.4C13.6 5.2 15.3 4 17.6 4c3.8 0 5.7 4 4.1 7.7C19.6 16.3 12 21 12 21z" />
        </svg>
      ))}
    </div>
  );
}
