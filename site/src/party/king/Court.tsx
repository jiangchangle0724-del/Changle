import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";
import { createPortal } from "react-dom";
import { reduced } from "../../lib/anim";
import { feelOn, type Feel } from "../../lib/feel";
import { Flat, type FlatRef } from "./Flat";
import { giveUp3D, struggled3D, testSharp, want3D } from "./gl";
import { placeOf } from "./place";
import { playCue, playDrum } from "./sound";
import type { Booted } from "./stage/boot";
import type { Mark } from "./stage/deal";
import type { Cue, Guest, Show, Still } from "./stage/stage";

export type { Cue, Guest, Show, Still, Summoned } from "./stage/stage";
export type { Mark } from "./stage/deal";

export type CourtRef = {
  /** one comes out by itself: the button, for whoever can't pull */
  pull: () => void;
  /** hold to look */
  peek: (on: boolean) => void;
  /** what's in hand goes to whoever pulled it */
  handOver: (id: string, done: () => void) => void;
  /** a beat of the drum, from the button */
  drum: () => void;
  /** the court as it stands this moment, for the edict's picture (null: it's drawn, not in 3D) */
  picture: () => Still | null;
};

/** The edict's picture: three by four, how 小红书 and 朋友圈 show one whole, and what of it the edict and its foot take. */
export const PICTURE = { w: 1080, h: 1440, room: { t: 44, r: 50, b: 694, l: 50 } };

/** a phone that loses its 3D (put away for a while, it takes the picture back) gets it again, this often */
const AGAIN = 3;

/**
 * The night court behind a screen: it fills the page (or the TV), and what this leaves in the page is
 * its window, the part nothing covers, which is where the camera puts what matters and where fingers
 * pull slips and beat the drum. In 3D where the phone can; drawn (Flat.tsx) where it can't, and
 * drawn at first everywhere: there's never a wait to play, and the 3D comes up when it's ready.
 */
export function Court({
  ref,
  guests,
  show,
  open = false,
  mark = null,
  drums = false,
  sound = true,
  hush,
  tv = false,
  asleep = false,
  away = false,
  onOut,
  onFace,
  onDone,
  onDrum,
  onCue,
  label,
}: {
  ref?: Ref<CourtRef>;
  guests: Guest[];
  show: Show;
  /** a finger may pull a slip */
  open?: boolean;
  /** what the slip in hand says (null: not known yet) */
  mark?: Mark | null;
  /** the whole window is a drum */
  drums?: boolean;
  sound?: boolean;
  /** left to the big screen: felt here, not heard */
  hush?: (c: Cue) => boolean;
  /** inside the TV's 1600x900 picture instead of behind a phone's page */
  tv?: boolean;
  /** a dance has the whole screen: the court isn't drawn meanwhile */
  asleep?: boolean;
  /** another game has it: the court isn't there to be seen */
  away?: boolean;
  onOut?: (slot: number) => void;
  onFace?: (up: boolean) => void;
  onDone?: (at: Show["at"]) => void;
  onDrum?: (power: number) => void;
  /** what the stage just did (the crown landed…): the words wait for it */
  onCue?: (c: Cue, k?: number) => void;
  label?: string;
}) {
  const win = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const tags = useRef<HTMLDivElement>(null);
  const flat = useRef<FlatRef>(null);
  const booted = useRef<Booted | null>(null);
  // "wait": the drawn one is up and being played while the 3D gets ready behind it
  const [mode, setMode] = useState<"wait" | "3d" | "flat">(() => (want3D() ? "wait" : "flat"));
  // ready behind the drawn one, for a moment when nothing's in anyone's hand
  const ready = useRef<Booted | null>(null);
  const [fading, setFading] = useState(false);
  const touching = useRef(false);
  /** the slip in someone's hand, should the drawn court have to take over from the 3D one just then */
  const held = useRef<number | null>(null);
  const tries = useRef(0);
  const took = (slot: number) => {
    held.current = slot;
    onOut?.(slot);
  };
  const hand = show.at === "cup" ? `${show.key}:${show.turn}` : "";
  useEffect(() => {
    held.current = null;
  }, [hand]);
  const live = useRef({ guests, show, open, mark, sound, hush, drums, onOut: took, onFace, onDone, onDrum, onCue });
  live.current = { guests, show, open, mark, sound, hush, drums, onOut: took, onFace, onDone, onDrum, onCue };
  const calm = reduced();
  /** an iPhone's ticks under the finger (null: it isn't one) */
  const feel = useRef<Feel | null>(null);
  useEffect(() => {
    if (tv || !win.current) return;
    const mine = (feel.current = feelOn(win.current));
    return () => {
      mine?.stop();
      feel.current = null;
    };
  }, [tv]);
  useEffect(() => feel.current?.mode(drums ? "drum" : open ? "drag" : null), [drums, open]);
  /** what either court calls out: only the one that's showing is heard */
  const cueOf = (from: "3d" | "flat") => (c: Cue, k?: number) => {
    if ((from === "3d") !== !!booted.current) return;
    playCue(c, k, live.current.sound && !live.current.hush?.(c));
    // (from slip to slip, up notch by notch, and free with a pop)
    if (c === "tick" || c === "notch" || c === "pop") feel.current?.tick(c === "pop" ? 2 : 1);
    live.current.onCue?.(c, k);
  };

  /** the window's place in the picture, in the picture's own pixels */
  const inset = (now = false) => {
    const b = box.current;
    const w = win.current;
    const s = booted.current?.stage;
    if (!b || !w || !s) return;
    const at = placeOf(w, b, tv);
    if (!at.w || !at.ah) return;
    // side to side the court has the whole width, however narrow the page's own column; unless the
    // window is off to one side (a phone on its side, the words on the right): then it's that
    const right = at.w - at.x - at.aw;
    const aside = Math.abs(at.x - right) > at.w * 0.12;
    s.inset({ t: Math.max(0, at.y), b: Math.max(0, at.h - at.y - at.ah), l: aside ? at.x : 14, r: aside ? right : 14 }, now);
    booted.current?.wake();
  };

  useEffect(() => {
    if (mode !== "wait") return;
    let gone = false;
    void (async () => {
      try {
        const { boot } = await import("./stage/boot");
        // (a phone that sends its screen on to a TV has that to do as well, and a TV's own browser is no computer)
        const lean = tv && !window.matchMedia("(pointer: fine)").matches;
        if (document.hidden) await new Promise((back) => document.addEventListener("visibilitychange", back, { once: true }));
        if (gone || !box.current || !tags.current) return;
        const mine = await boot({
          box: box.current,
          tags: tags.current,
          calm,
          gone: () => gone,
          // (the TV's picture is scaled to the screen: as sharp as what's really shown, and no sharper than it takes
          // to look right from the sofa. Every point more is work that makes a TV late)
          sharp: () => {
            const el = box.current!;
            const shown = el.getBoundingClientRect();
            const scale = Math.max(shown.width, shown.height) / (Math.max(el.clientWidth, el.clientHeight) || 1) || 1;
            const most = !tv ? 2 : lean ? 1 : 1.25;
            return testSharp() ?? Math.max(0.8, Math.min(most, (window.devicePixelRatio || 1) * scale));
          },
          big: tv,
          half: lean,
          cue: cueOf("3d"),
          onOut: (slot) => live.current.onOut(slot),
          onFace: (up) => live.current.onFace?.(up),
          onDone: (at) => booted.current && live.current.onDone?.(at),
          onLost: (why) => {
            if (why === "slow" || ++tries.current >= AGAIN) {
              giveUp3D();
              setMode("flat");
            } else setMode("wait");
          },
          patient: testSharp() !== undefined,
        });
        if (!mine) return;
        // a TV shows what it can do behind the drawn court first: everyone is looking at it, nobody should see it struggle
        if (tv && !gone && testSharp() === undefined) {
          mine.stage.guests(live.current.guests);
          mine.stage.show(live.current.show);
          if (!(await mine.tryOut())) {
            mine.stop();
            if (gone) return;
            struggled3D();
            return setMode("flat");
          }
        }
        if (gone) return mine.stop();
        ready.current = mine;
        comeOn();
      } catch {
        if (gone) return;
        giveUp3D();
        setMode("flat");
      }
    })();
    return () => {
      gone = true;
      ready.current?.stop();
      ready.current = null;
    };
    // (what changes after is told to the stage below)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);
  /** The 3D court takes over from the drawn one, at a moment when nobody's in the middle of anything. */
  const comeOn = () => {
    const mine = ready.current;
    const { show, open } = live.current;
    const easy = show.at === "guess" || show.at === "order" || (show.at === "cup" && (open || show.turn === null));
    if (!mine || !easy || touching.current) return;
    ready.current = null;
    booted.current = mine;
    if (import.meta.env.DEV) (window as unknown as { __king?: Booted }).__king = mine;
    mine.stage.guests(live.current.guests);
    mine.resize();
    inset(true);
    mine.stage.show(show);
    mine.stage.deal.tell(live.current.mark);
    mine.stage.deal.allow(open);
    mine.start();
    setFading(true);
    setMode("3d");
  };
  useEffect(() => {
    if (!fading) return;
    const id = window.setTimeout(() => setFading(false), 700);
    return () => window.clearTimeout(id);
  }, [fading]);
  // given up on, or taken away: the 3D goes, the drawn one is there
  useEffect(() => {
    if (mode !== "3d" && booted.current) {
      booted.current.stop();
      booted.current = null;
    }
  }, [mode]);
  useEffect(
    () => () => {
      booted.current?.stop();
      booted.current = null;
    },
    [],
  );

  useEffect(() => booted.current?.rest(asleep || away), [asleep, away, mode]);

  const tell = (f: (s: Booted["stage"]) => void) => {
    const b = booted.current;
    if (!b) return;
    f(b.stage);
    b.wake();
  };
  const guestKey = guests.map((g) => `${g.id}:${g.name}:${g.letter}:${g.color}:${g.away ? 1 : 0}`).join("|");
  const showKey = JSON.stringify(show);
  useEffect(() => tell((s) => s.guests(guests)), [guestKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    inset();
    tell((s) => s.show(show));
  }, [showKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => tell((s) => s.deal.tell(mark)), [mark]);
  useEffect(() => {
    tell((s) => s.deal.allow(open));
    // (the 3D court may have been waiting for this)
    comeOn();
  }, [open, showKey]);

  // the window moves as the words round it change: the camera follows
  useLayoutEffect(() => {
    const w = win.current;
    if (!w) return;
    const on = () => {
      booted.current?.resize();
      inset();
    };
    const watch = new ResizeObserver(() => inset());
    watch.observe(w);
    if (w.parentElement) watch.observe(w.parentElement);
    const whole = new ResizeObserver(on);
    if (box.current) whole.observe(box.current);
    window.addEventListener("scroll", on, { passive: true });
    return () => {
      watch.disconnect();
      whole.disconnect();
      window.removeEventListener("scroll", on);
    };
  }, [mode]);

  const side = useRef(1);
  const beat = (x: number, y: number) => {
    const w = win.current;
    if (!w) return;
    const s = booted.current?.stage;
    const f = flat.current;
    s?.drum(0.115);
    booted.current?.wake();
    const power = s ? s.energy : (f?.drum() ?? 0);
    side.current = -side.current;
    if (live.current.sound) playDrum(Math.min(1, power), side.current);
    live.current.onDrum?.(power);
    const r = w.getBoundingClientRect();
    const ring = document.createElement("i");
    ring.className = "kg-ripple";
    ring.style.left = `${x - r.left}px`;
    ring.style.top = `${y - r.top}px`;
    w.append(ring);
    if (calm) window.setTimeout(() => ring.remove(), 160);
    else ring.animate([{ transform: "translate(-50%, -50%) scale(0.2)", opacity: 0.9 }, { transform: "translate(-50%, -50%) scale(1)", opacity: 0 }], { duration: 520, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }).finished.then(() => ring.remove(), () => ring.remove());
  };

  useImperativeHandle(ref, () => ({
    pull: () => {
      if (booted.current) tell((s) => s.deal.pullOne());
      else flat.current?.pull();
    },
    peek: (on) => {
      if (booted.current) tell((s) => s.deal.peek(on));
      else flat.current?.peek(on);
    },
    handOver: (id, done) => {
      if (booted.current) {
        booted.current.wake();
        booted.current.stage.handOver(id, done);
      } else if (flat.current) flat.current.handOver(id, done);
      else done();
    },
    drum: () => {
      const r = win.current?.getBoundingClientRect();
      if (r) beat(r.left + r.width * (0.35 + Math.random() * 0.3), r.top + r.height * (0.5 + Math.random() * 0.25));
    },
    picture: () => {
      try {
        return booted.current?.stage.picture(PICTURE.w, PICTURE.h, PICTURE.room) ?? null;
      } catch {
        return null;
      }
    },
  }));

  // the finger: one to one, never through React
  const at = (e: React.PointerEvent) => {
    const o = box.current!.getBoundingClientRect();
    return [e.clientX - o.left, e.clientY - o.top] as const;
  };
  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    if (tv) return;
    touching.current = true;
    const letGo = () => {
      window.removeEventListener("pointerup", letGo);
      window.removeEventListener("pointercancel", letGo);
      touching.current = false;
      comeOn();
    };
    window.addEventListener("pointerup", letGo);
    window.addEventListener("pointercancel", letGo);
    // (a finger on the switches laid here is theirs: the phone does nothing else with it)
    const keep = () => !feel.current && e.preventDefault();
    if (live.current.drums) {
      keep();
      beat(e.clientX, e.clientY);
      return;
    }
    const s = booted.current?.stage;
    if (s ? s.deal.down(e.pointerId, ...at(e)) : flat.current?.down(e.pointerId, ...at(e))) {
      keep();
      booted.current?.wake();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // (the finger's already gone)
      }
    }
  };
  const move = (e: React.PointerEvent) => {
    if (tv) return;
    if (booted.current) booted.current.stage.deal.move(e.pointerId, ...at(e));
    else flat.current?.move(e.pointerId, ...at(e));
    if (e.buttons || e.pointerType === "touch") booted.current?.wake();
  };
  const up = (e: React.PointerEvent) => {
    if (booted.current) booted.current.stage.deal.up(e.pointerId);
    else flat.current?.up(e.pointerId);
    booted.current?.wake();
  };

  const layer = (
    <div className={`kg-court${tv ? " is-tv" : ""}${away ? " is-away" : ""}`} data-mode={mode} data-at={show.at} ref={box} aria-hidden="true">
      {mode !== "flat" && <div className="kg-tags" ref={tags} />}
      {(mode !== "3d" || fading) && (
        <Flat ref={flat} guests={guests} show={show} open={open} mark={mark} win={win} tv={tv} calm={calm} going={mode === "3d"} held={held.current} cue={cueOf("flat")} onOut={took} onFace={onFace} onDone={(at) => !booted.current && live.current.onDone?.(at)} />
      )}
    </div>
  );
  return (
    <>
      <div
        ref={win}
        className={`kg-window${drums ? " is-drum" : ""}${open ? " is-open" : ""}`}
        role="img"
        aria-label={label}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onContextMenu={(e) => e.preventDefault()}
      />
      {tv ? layer : createPortal(layer, document.body)}
    </>
  );
}
