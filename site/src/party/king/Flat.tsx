import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type Ref, type RefObject } from "react";
import crownPic from "./art/crown.webp";
import cupPic from "./art/cup.webp";
import hatsPic from "./art/hats.webp";
import litTall from "./art/lit-tall.webp";
import litWide from "./art/lit-wide.webp";
import tall from "./art/tall.webp";
import wide from "./art/wide.webp";
import { FACE_BOX, paintFace, CELL_H, CELL_W, type Mood } from "./faceArt";
import { paintSlip, PX, PY, SLIP_FACE, type SlipSide } from "./slipArt";
import type { Cue, Guest, Show } from "./stage/stage";
import type { Mark } from "./stage/deal";
import { WEARS } from "./who";

export type FlatRef = {
  pull: () => void;
  peek: (on: boolean) => void;
  handOver: (id: string, done: () => void) => void;
  drum: () => number;
  down: (id: number, x: number, y: number) => boolean;
  move: (id: number, x: number, y: number) => void;
  up: (id: number) => void;
};

/**
 * The court for a phone that can't draw it in 3D (and for the checks in CI, which can't either): the
 * same room in pictures cut from the 3D one (art/), its people drawn with the same faces, the same
 * slips under the same finger. Nothing in the game needs more than this.
 */
export function Flat({
  ref,
  guests,
  show,
  open,
  mark,
  win,
  tv,
  calm,
  going = false,
  held = null,
  cue,
  onOut,
  onFace,
  onDone,
}: {
  ref?: Ref<FlatRef>;
  guests: Guest[];
  show: Show;
  open: boolean;
  mark: Mark | null;
  win: RefObject<HTMLDivElement | null>;
  tv: boolean;
  calm: boolean;
  /** the 3D court has come up behind it: it fades off it */
  going?: boolean;
  /** the slip already in a hand as this comes up */
  held?: number | null;
  cue: (c: Cue, k?: number) => void;
  onOut?: (slot: number) => void;
  onFace?: (up: boolean) => void;
  onDone?: (at: Show["at"]) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [area, setArea] = useState({ w: 390, h: 844, x: 0, y: 130, aw: 390, ah: 520 });

  // where the page's window is, in this picture's own pixels
  useLayoutEffect(() => {
    const el = root.current;
    const w = win.current;
    if (!el || !w) return;
    const read = () => {
      const o = el.getBoundingClientRect();
      const r = w.getBoundingClientRect();
      const k = o.width / (el.clientWidth || o.width) || 1;
      setArea((a) => {
        const n = { w: el.clientWidth, h: el.clientHeight, x: (r.left - o.left) / k, y: (r.top - o.top) / k, aw: r.width / k, ah: r.height / k };
        return Object.keys(n).every((x) => Math.abs(n[x as keyof typeof n] - a[x as keyof typeof a]) < 0.5) ? a : n;
      });
    };
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    watch.observe(w);
    window.addEventListener("scroll", read, { passive: true });
    return () => {
      watch.disconnect();
      window.removeEventListener("scroll", read);
    };
  }, [win]);

  const mid = { x: area.x + area.aw / 2, y: area.y + area.ah / 2 };
  const land = area.w / area.h > 0.9;
  const lit = show.at === "order" || show.at === "call" || show.at === "cheer";

  /* ——— the crown going round, and coming down ——— */
  const [over, setOver] = useState(0);
  const [landed, setLanded] = useState(false);
  const power = useRef(0);
  const king = "king" in show ? show.king : null;
  const showKey = JSON.stringify(show);
  useEffect(() => {
    setLanded(false);
    if (show.at === "guess") {
      power.current = 0;
      if (calm) return;
      let gone = false;
      let last = -1;
      const hop = () => {
        if (gone) return;
        power.current = Math.max(0, power.current - 0.03);
        let i = Math.floor(Math.random() * guests.length);
        if (i === last) i = (i + 1) % guests.length;
        last = i;
        setOver(i);
        cue("hop", Math.min(1, power.current));
        id = window.setTimeout(hop, 480 - 310 * Math.min(1, power.current));
      };
      let id = window.setTimeout(hop, 350);
      return () => {
        gone = true;
        window.clearTimeout(id);
      };
    }
    if (show.at === "crown") {
      const k = Math.max(0, guests.findIndex((g) => g.id === show.king));
      if (calm) {
        setOver(k);
        setLanded(true);
        const id = window.setTimeout(() => {
          cue("land");
          onDone?.("crown");
        }, 60);
        return () => window.clearTimeout(id);
      }
      const ids: number[] = [];
      let at = 0;
      const others = guests.map((_, i) => i).filter((i) => i !== k);
      [0.16, 0.2, 0.26, 0.34, 0.44].forEach((gap, i) => {
        ids.push(
          window.setTimeout(() => {
            setOver(others[(i * 7 + 3) % others.length]);
            cue("hop", i / 5);
          }, at * 1000),
        );
        at += gap;
      });
      ids.push(window.setTimeout(() => cue("whirl"), at * 1000 + 200));
      ids.push(window.setTimeout(() => setOver(k), at * 1000 + 350));
      ids.push(
        window.setTimeout(() => {
          setLanded(true);
          cue("land");
        }, at * 1000 + 760),
      );
      ids.push(window.setTimeout(() => onDone?.("crown"), at * 1000 + 2700));
      return () => ids.forEach((id) => window.clearTimeout(id));
    }
    if (show.at === "order") {
      cue("neon");
      return;
    }
    if (show.at === "call" || show.at === "toss" || show.at === "cheer") {
      const at = show.at;
      const ids: number[] = [];
      // (the seal's heard as it touches the silk: kg-slam in king.css)
      const lag = at === "call" && !calm ? (show.lag ?? 0) * 1000 + 200 : 0;
      if (at === "call") {
        ids.push(window.setTimeout(() => cue("seal"), lag));
        if (!calm) ids.push(window.setTimeout(() => cue("found"), 900 + lag));
      } else if (at === "toss") cue("toss");
      else cue("catch", 0.5);
      const long = calm ? 60 : at === "call" ? 1300 + lag : at === "toss" ? 2300 : 1100;
      if (at === "toss")
        ids.push(
          window.setTimeout(() => {
            setLanded(true);
            cue("catch", show.wins ? 1 : 0);
          }, calm ? 40 : 1250),
        );
      ids.push(window.setTimeout(() => onDone?.(at), long));
      return () => ids.forEach((id) => window.clearTimeout(id));
    }
    // (what it says is all in the show)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showKey, calm]);

  /* ——— the slips ——— */
  const cup = show.at === "cup" ? show : null;
  const total = cup?.total ?? 0;
  const els = useRef<(HTMLDivElement | null)[]>([]);
  const mine = useRef<HTMLDivElement>(null);
  const hand = useRef({ id: -1, hot: -1, x0: 0, y0: 0, x: 0, y: 0, base: 0, locked: false, notch: 0, held: false });
  const [out, setOut] = useState<number | null>(held);
  const [face, setFace] = useState(false);
  const [following, setFollowing] = useState(false);
  const now = `${cup?.key}:${cup?.turn}`;
  const was = useRef(now);
  useEffect(() => {
    if (was.current === now) return;
    was.current = now;
    // a new hand, or the next one's turn
    setOut(null);
    setFace(false);
    setFollowing(false);
    hand.current = { ...hand.current, id: -1, hot: -1, held: false, locked: false };
  }, [cup?.key, cup?.turn]);

  // dealt: they drop in one after another
  useEffect(() => {
    if (!cup || calm) return;
    const ids = Array.from({ length: Math.min(8, total) }, (_, i) => window.setTimeout(() => cue("deal", i / total), 120 + i * 45));
    return () => ids.forEach((id) => window.clearTimeout(id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cup?.key]);

  // nobody touches them: every so often one puts its head up and drops back, to say how it's done
  useEffect(() => {
    if (!open || calm || tv || !cup) return;
    let id = 0;
    const nudge = () => {
      const left = els.current.filter((el): el is HTMLDivElement => !!el && !el.dataset.gone);
      if (hand.current.id === -1) left[Math.floor(Math.random() * left.length)]?.animate([{ translate: "0 0" }, { translate: "0 -30px", offset: 0.34 }, { translate: "0 5px", offset: 0.74 }, { translate: "0 0" }], { duration: 820, easing: "cubic-bezier(0.3, 0, 0.3, 1)" });
      id = window.setTimeout(nudge, 3800);
    };
    id = window.setTimeout(nudge, 2400);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, calm, tv, now]);

  // how big the cup and its slips are in what room there is
  const cupH = Math.min(area.ah * 0.48, area.aw * 0.62, 300);
  const slipW = cupH * 0.36;
  const slipH = (slipW * PY) / PX;
  const cupTop = mid.y + area.ah / 2 - cupH - Math.min(24, area.ah * 0.04);
  const handW = Math.min(area.aw * 0.32, 132, (area.ah * 0.78 * PX) / PY);
  const handH = (handW * PY) / PX;
  const spot = (i: number) => {
    const u = total > 1 ? (i / (total - 1)) * 2 - 1 : 0;
    const back = total > 5 && i % 2 === 1;
    const wideness = Math.min(1, 0.42 + total * 0.075);
    return { x: mid.x + u * cupH * 0.31 * wideness, lean: u * 19 * wideness, back, y: cupTop - slipH * (back ? 0.5 : 0.42) };
  };
  const put = (i: number, lift: number) => {
    const el = els.current[i];
    if (!el) return;
    const s = spot(i);
    el.style.transform = `translate(${s.x - slipW / 2}px, ${s.y}px) rotate(${s.lean * (1 - Math.min(0.6, lift / slipH))}deg) translateY(${-lift}px)`;
  };
  useLayoutEffect(() => {
    for (let i = 0; i < total; i++) put(i, 0);
  });
  const heat = (i: number) => {
    const h = hand.current;
    if (h.hot === i) return;
    if (h.hot >= 0) put(h.hot, 0);
    h.hot = i;
    if (i >= 0) {
      put(i, slipH * 0.09);
      cue("tick", i);
    }
  };
  const nearest = (x: number) => {
    let best = -1;
    let far = Infinity;
    for (let i = 0; i < total; i++) {
      if (cup?.gone.includes(i)) continue;
      const s = spot(i);
      const d = Math.abs(s.x + Math.sin((s.lean * Math.PI) / 180) * slipH * 0.5 - x) + (s.back ? 6 : 0);
      if (d < far) {
        far = d;
        best = i;
      }
    }
    return best;
  };
  const placeMine = (x: number, y: number) => {
    const el = mine.current;
    if (el) el.style.transform = `translate(${x - handW / 2}px, ${y - handH / 2}px)`;
  };
  const free = (i: number) => {
    setOut(i);
    cue("pop", i);
    onOut?.(i);
  };
  const turnUp = (on: boolean) => {
    setFace(on);
    onFace?.(on);
  };
  const overMine = (x: number, y: number) => Math.abs(x - mid.x) < handW / 2 + 24 && Math.abs(y - mid.y) < handH / 2 + 24;

  const flown = useRef<(() => void) | null>(null);
  useImperativeHandle(ref, () => ({
    pull() {
      if (!cup || out !== null) return;
      const left = Array.from({ length: total }, (_, i) => i).filter((i) => !cup.gone.includes(i));
      if (!left.length) return;
      free(left[Math.floor(Math.random() * left.length)]);
    },
    peek: (on) => {
      if (out !== null) {
        cue("flip", on ? 1 : 0);
        turnUp(on);
      }
    },
    handOver(_, done) {
      cue("stow");
      turnUp(false);
      const el = mine.current;
      const end = () => {
        flown.current = null;
        setOut(null);
        done();
      };
      if (!el || calm) return end();
      flown.current = end;
      const a = el.animate([{ opacity: 1 }, { transform: `translate(${area.x + 20}px, ${mid.y}px) scale(0.25)`, opacity: 0.2 }], { duration: 320, easing: "cubic-bezier(0.65, 0, 0.35, 1)" });
      a.onfinish = () => flown.current?.();
    },
    drum() {
      power.current = Math.min(1.2, power.current + 0.115);
      return power.current;
    },
    down(id, x, y) {
      const h = hand.current;
      if (h.id !== -1 || !cup) return false;
      if (out !== null) {
        if (!overMine(x, y)) return false;
        h.id = id;
        cue("flip", 1);
        turnUp(true);
        return true;
      }
      if (!open || y > cupTop + cupH * 0.5 || y < cupTop - slipH - 40) return false;
      const i = nearest(x);
      if (i < 0) return false;
      Object.assign(h, { id, x0: x, y0: y, x, y, locked: false, notch: 0, held: false });
      heat(i);
      return true;
    },
    move(id, x, y) {
      const h = hand.current;
      if (id !== h.id) return;
      h.x = x;
      h.y = y;
      if (h.held) {
        placeMine(Math.max(handW / 2 + 6, Math.min(area.w - handW / 2 - 6, x)), Math.max(area.y + handH / 2, y - handH * 0.27));
        return;
      }
      if (h.hot < 0 || out !== null) return;
      if (!h.locked) {
        const dy = h.y0 - y;
        if (dy > 12 && dy > Math.abs(x - h.x0) * 0.8) {
          h.locked = true;
          h.y0 = y + 6;
        } else {
          heat(nearest(x));
          return;
        }
      }
      const up = Math.max(0, h.y0 - y) + slipH * 0.09;
      put(h.hot, up);
      const n = Math.floor(up / 12);
      if (n !== h.notch) {
        h.notch = n;
        cue("notch", Math.min(1, up / (slipH * 0.5)));
      }
      if (up > slipH * 0.5) {
        const i = h.hot;
        h.held = true;
        h.hot = -1;
        setFollowing(true);
        free(i);
        turnUp(true);
      }
    },
    up(id) {
      const h = hand.current;
      if (id !== h.id) return;
      h.id = -1;
      if (h.held || out !== null) {
        h.held = false;
        setFollowing(false);
        cue("flip", 0);
        turnUp(false);
        return;
      }
      if (h.hot >= 0 && h.locked) cue("drop");
      heat(-1);
      h.locked = false;
    },
  }));
  useLayoutEffect(() => {
    if (out === null) return;
    const h = hand.current;
    if (h.held) placeMine(h.x, Math.max(area.y + handH / 2, h.y - handH * 0.27));
    else placeMine(mid.x, mid.y);
  });

  const pics = useSlipPics();
  const who = (id: string) => guests.find((g) => g.id === id);

  /* ——— the people ——— */
  const n = guests.length;
  const per = land ? 8 : n <= 4 ? 2 : n <= 9 ? 3 : 4;
  const rows = Math.ceil(n / per);
  const photoSize = Math.min((area.aw / Math.min(per, n)) * 0.86, (area.ah * 0.72) / (0.55 + rows * 0.62), 170);
  const photoSpot = (i: number) => {
    const row = Math.floor(i / per);
    const here = Math.min(per, n - row * per);
    const col = i % per;
    // (the first row stands in front, lowest)
    return { x: mid.x + (col - (here - 1) / 2) * photoSize * 1.08, y: mid.y + area.ah * 0.36 - row * photoSize * 0.62 };
  };
  // where the throne's seat is in the lit pictures (measured from the 3D court they're cut from)
  // (the window off to one side, a phone held sideways: the picture goes with it, and is wide enough to)
  const aside = Math.abs(mid.x - area.w / 2) > area.w * 0.06;
  const bw = aside ? 2 * Math.max(mid.x, area.w - mid.x) : area.w;
  const pic = land ? { w: 1600, h: 900, feet: 0.6345, tall: 0.1609 } : { w: 860, h: 1720, feet: 0.5076, tall: 0.1063 };
  const scale = Math.max(bw / pic.w, area.h / pic.h);
  const seat = area.h / 2 + (pic.feet - 0.5) * pic.h * scale;
  // slid up or down so the throne is in what's free
  const slide = lit ? Math.min(0, area.y + area.ah * (show.at === "order" ? 0.74 : 0.46) - seat) : 0;
  const kingTall = pic.tall * pic.h * scale;

  const called = show.at === "call" ? show.called : [];
  // (their names hang under their feet: they stand clear of what's below)
  const tag = tv ? 62 : 38;
  const calledSize = Math.min((area.aw / Math.max(2, called.length)) * 0.8, (area.ah - tag) * (tv ? 0.42 : 0.36), tv ? 240 : 190);
  const frontY = area.y + Math.min(area.ah * 0.94, area.ah - tag);
  // (two stand either side of the throne, so the king shows between them)
  const calledGap = Math.min(called.length === 2 ? Math.max(calledSize * 1.2, kingTall * 1.35) : calledSize * 1.2, area.aw / Math.max(1, called.length));

  return (
    <div className={`kf${going ? " is-going" : ""}`} ref={root} data-calm={calm || undefined}>
      <div className="kf-bg" style={{ transform: `translateY(${slide}px)`, left: aside ? mid.x - bw / 2 : undefined, width: aside ? bw : undefined }}>
        <img src={land ? wide : tall} alt="" />
        <img src={land ? litWide : litTall} alt="" className={lit ? "is-on" : ""} />
        {king && lit && !called.some((c) => c.id === king) && who(king) && (
          <Person g={who(king)!} size={kingTall} x={bw / 2} y={seat} mood={show.at === "call" ? "giggle" : "proud"} crowned />
        )}
      </div>
      {!lit && <span className="kf-dim" data-at={show.at} />}

      {cup && (
        <>
          {cup.turn && who(cup.turn) && <Person g={who(cup.turn)!} size={cupH * 0.62} x={Math.max(cupH * 0.3, mid.x - cupH * 0.92)} y={cupTop + cupH * 0.93} mood="up" name />}
          <div className="kf-cup" style={{ width: cupH * 1.274, height: cupH, transform: `translate(${mid.x - cupH * 0.637}px, ${cupTop}px)` }}>
            <img src={cupPic} alt="" />
          </div>
          {Array.from({ length: total }, (_, i) => (
            <div
              key={`${cup.key}:${i}`}
              ref={(el) => {
                els.current[i] = el;
              }}
              className={`kf-slip${spot(i).back ? " is-back" : ""}`}
              data-gone={cup.gone.includes(i) || out === i || undefined}
              style={{ width: slipW, height: slipH, backgroundImage: pics.back, "--i": i } as CSSProperties}
            />
          ))}
          <div className="kf-cup is-front" style={{ width: cupH * 1.274, height: cupH, transform: `translate(${mid.x - cupH * 0.637}px, ${cupTop}px)` }}>
            <img src={cupPic} alt="" />
          </div>
          {out !== null && (
            <div className={`kf-mine${face ? " is-up" : ""}${following ? " is-following" : ""}`} ref={mine} style={{ width: handW, height: handH }}>
              <span className="kf-side is-back" style={{ backgroundImage: pics.back }} />
              <span className="kf-side is-front" style={{ backgroundImage: face && mark !== null ? pics.of(mark) : pics.blank }} />
            </div>
          )}
        </>
      )}

      {(show.at === "guess" || show.at === "crown") && (
        <>
          {guests.map((g, i) => {
            const s = photoSpot(i);
            const it = landed && over === i;
            return <Person key={g.id} g={g} size={photoSize * (it ? 1.12 : 1)} x={s.x} y={s.y} z={n - i} mood={it ? "happy" : landed ? "wow" : show.at === "guess" ? "up" : "worried"} bare={it} />;
          })}
          <img
            className={`kf-crown${landed ? " is-down" : ""}`}
            src={crownPic}
            alt=""
            style={{ width: photoSize * 0.86, transform: `translate(${photoSpot(over).x - photoSize * 0.43}px, ${photoSpot(over).y - photoSize * (landed ? 1.52 : 1.62)}px)`, zIndex: 40 }}
          />
        </>
      )}

      {called.map((c, i) => {
        const g = who(c.id);
        if (!g) return null;
        const x = mid.x + (i - (called.length - 1) / 2) * calledGap - (called.length === 1 ? Math.max(calledSize * 0.5, kingTall * 0.62) : 0);
        return (
          <div key={c.id + c.n} className="kf-called" style={{ "--i": i } as CSSProperties}>
            <Person g={g} size={calledSize} x={x} y={frontY} mood={c.id === king ? "dizzy" : i ? "sad" : "worried"} crowned={c.id === king} name={called.length > 1 ? calledGap * 0.96 : true} />
            <span className="kf-plate" style={{ transform: `translate(${x}px, ${frontY - calledSize * (c.id === king ? 1.75 : 1.3)}px) translate(-50%, -100%)`, fontFamily: SLIP_FACE, fontSize: Math.max(18, calledSize * 0.27) }}>
              {c.n}
            </span>
          </div>
        );
      })}

      {show.at === "toss" && who(show.king) && who(show.rebel) && (
        <div className={`kf-toss${show.wins ? " is-won" : ""}`}>
          {/* (both watch it go up; how it comes down is on their faces only once it has) */}
          <Person g={who(show.king)!} size={calledSize} x={mid.x - calledSize * 0.72} y={frontY} mood={!landed ? "up" : show.wins ? "sad" : "happy"} bare={landed && !show.wins} name />
          <Person g={who(show.rebel)!} size={calledSize} x={mid.x + calledSize * 0.72} y={frontY} mood={!landed ? "up" : show.wins ? "happy" : "sad"} bare={landed && show.wins} name />
          <img
            className="kf-tossed"
            src={crownPic}
            alt=""
            style={{ width: calledSize * 0.86, "--x": `${mid.x - calledSize * 0.43}px`, "--y": `${area.y + area.ah * 0.12}px`, "--to": `${mid.x + calledSize * (show.wins ? 0.72 : -0.72) - calledSize * 0.43}px`, "--down": `${frontY - calledSize * 1.52}px` } as CSSProperties}
          />
        </div>
      )}
    </div>
  );
}

/** The slips' sides as pictures, painted once. */
function useSlipPics() {
  return useMemo(() => {
    const kept = new Map<SlipSide, string>();
    const of = (side: SlipSide) => {
      const hit = kept.get(side);
      if (hit) return hit;
      const c = document.createElement("canvas");
      c.width = PX;
      c.height = PY;
      paintSlip(c.getContext("2d")!, side);
      const url = `url(${c.toDataURL("image/png")})`;
      kept.set(side, url);
      return url;
    };
    return {
      get back() {
        return of("back");
      },
      get blank() {
        return of("blank");
      },
      of,
    };
  }, []);
}

/** The hats, cut from the 3D ones: a sheet of cells seven across, in the order of WEARS (people a unit tall, their heads' tops HAT.up from a cell's foot). */
const HAT = { across: 7, down: 3, w: 1.5, h: 620 / 480, up: 320 / 480 };
let sheet: Promise<HTMLImageElement> | null = null;
const hatSheet = () =>
  (sheet ??= new Promise((ok) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.src = hatsPic;
  }));

/** One of them, drawn: feet at (x, y), `size` tall. */
function Person({ g, size, x, y, z, mood, crowned = false, bare = crowned, name = false }: { g: Guest; size: number; x: number; y: number; z?: number; mood: Mood; crowned?: boolean; /** no hat: the crown's on it, or coming down */ bare?: boolean; /** its name under it, and how wide that may be */ name?: boolean | number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const px = Math.max(24, Math.round(size));
  useLayoutEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(px * 1.5 * dpr);
    c.height = Math.round(px * TALL * dpr);
    const pen = c.getContext("2d")!;
    paintGuest(pen, px * dpr, g, mood);
    if (bare) return;
    let on = true;
    void hatSheet().then((all) => on && paintHat(pen, px * dpr, all, g));
    return () => {
      on = false;
    };
  }, [px, g, mood, bare]);
  return (
    <div className="kf-person" style={{ transform: `translate(${x}px, ${y}px)`, zIndex: z }}>
      <canvas ref={ref} style={{ width: px * 1.5, height: px * TALL }} />
      {crowned && <img src={crownPic} alt="" className="kf-worn" style={{ width: px * 0.86, bottom: px * 0.97 }} />}
      {name && <span className="kg-tag" data-on="1" style={{ "--who": g.color, maxWidth: typeof name === "number" ? name : undefined } as CSSProperties}>{g.name}</span>}
    </div>
  );
}

/** how much picture there is over someone's feet, hat and all */
const TALL = 1.64;
function paintHat(g: CanvasRenderingContext2D, s: number, all: HTMLImageElement, who: Guest) {
  const i = WEARS.indexOf(who.wear);
  if (i < 0) return;
  const w = all.naturalWidth / HAT.across;
  const h = all.naturalHeight / HAT.down;
  const { width: W, height: H } = g.canvas;
  g.globalAlpha = who.away ? 0.55 : 1;
  g.drawImage(all, (i % HAT.across) * w, Math.floor(i / HAT.across) * h, w, h, W / 2 - (HAT.w / 2) * s, H - 0.02 * s - (0.985 + HAT.h - HAT.up) * s, HAT.w * s, HAT.h * s);
  g.globalAlpha = 1;
}

function paintGuest(g: CanvasRenderingContext2D, s: number, who: Guest, mood: Mood) {
  const { width: W, height: H } = g.canvas;
  g.clearRect(0, 0, W, H);
  const X = (x: number) => W / 2 + x * s;
  const Y = (y: number) => H - 0.02 * s - y * s;
  const color = who.away ? "#6d687c" : who.color;
  // the shadow it stands on
  const sh = g.createRadialGradient(X(0), Y(0.02), 0, X(0), Y(0.02), 0.62 * s);
  sh.addColorStop(0, "rgba(5, 3, 15, 0.6)");
  sh.addColorStop(1, "rgba(5, 3, 15, 0)");
  g.save();
  g.translate(0, Y(0.02) * 0.82);
  g.scale(1, 0.18);
  g.fillStyle = sh;
  g.fillRect(0, 0, W, Y(0.02) * 2);
  g.restore();
  // feet and arms
  g.fillStyle = "#f4f1ff";
  for (const k of [-1, 1]) {
    g.beginPath();
    g.ellipse(X(0.21 * k), Y(0.065), 0.15 * s, 0.075 * s, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.lineCap = "round";
  g.lineWidth = 0.155 * s;
  g.strokeStyle = color;
  const up = mood === "happy" || mood === "wow" || mood === "dizzy";
  for (const k of [-1, 1]) {
    g.beginPath();
    g.moveTo(X(0.47 * k), Y(0.44));
    g.lineTo(X(0.64 * k), Y(up ? 0.66 : 0.27));
    g.stroke();
  }
  // the body: a cube with soft corners, lit from above
  const body = new Path2D();
  body.roundRect(X(-0.52), Y(0.99), 1.04 * s, 0.94 * s, 0.31 * s);
  g.fillStyle = color;
  g.fill(body);
  g.save();
  g.clip(body);
  const lit = g.createLinearGradient(0, Y(1), 0, Y(0.05));
  lit.addColorStop(0, "rgba(255, 255, 255, 0.34)");
  lit.addColorStop(0.34, "rgba(255, 255, 255, 0.04)");
  lit.addColorStop(0.68, "rgba(23, 18, 45, 0)");
  lit.addColorStop(1, "rgba(23, 18, 45, 0.42)");
  g.fillStyle = lit;
  g.fillRect(X(-0.6), Y(1.02), 1.2 * s, 1.02 * s);
  // the lamps either side of the court
  for (const [k, c] of [[-1, "255, 95, 162"], [1, "74, 168, 255"]] as const) {
    const rim = g.createRadialGradient(X(0.56 * k), Y(0.5), 0, X(0.56 * k), Y(0.5), 0.26 * s);
    rim.addColorStop(0, `rgba(${c}, 0.55)`);
    rim.addColorStop(1, `rgba(${c}, 0)`);
    g.fillStyle = rim;
    g.fillRect(X(-0.6), Y(1.02), 1.2 * s, 1.02 * s);
  }
  g.fillStyle = "rgba(255, 255, 255, 0.5)";
  g.beginPath();
  g.ellipse(X(-0.17), Y(0.9), 0.2 * s, 0.035 * s, -0.08, 0, Math.PI * 2);
  g.fill();
  g.restore();
  // the face, and the first letter of the name
  const f = document.createElement("canvas");
  f.width = CELL_W;
  f.height = CELL_H;
  paintFace(f.getContext("2d")!, who.away ? "sleepy" : mood);
  g.drawImage(f, X(-FACE_BOX.w / 2), Y(FACE_BOX.y0 + FACE_BOX.h), FACE_BOX.w * s, FACE_BOX.h * s);
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.arc(X(0), Y(0.8), 0.098 * s, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#17122d";
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.font = `800 ${0.115 * s}px ${SLIP_FACE}`;
  const letter = [...(who.name.trim() || "?")][0].toUpperCase();
  const m = g.measureText(letter);
  g.fillText(letter, X(0), Y(0.8) + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
}
