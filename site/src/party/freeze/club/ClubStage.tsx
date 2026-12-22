/**
 * 木头人蹦迪 · the club on the page (Dec 21): the 3D floor (club.ts) behind the whole screen, with
 * everyone's name under their feet. In the hold each of them is a button: a tap or a flick pushes
 * them over, another tap stands them up again. With no graphics chip, or one too slow for it, the
 * drawn club (Drawn.tsx) takes the same place with the same names and buttons, so nothing in the
 * game depends on the 3D. It's also what everyone sees first: the 3D is 200 KB and a second or two of
 * getting ready, and fades in over it.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { reduced } from "../../../lib/anim";
import { haptic } from "../../../lib/sfx";
import type { Hat } from "../../../shared/looks";
import { useStore } from "../../../store";
import { isXmas, propsOf, type Prop } from "../../dj/crowd/moves";
import type { Club, ClubEvent, Guest, Show, Tag } from "./club";
import { Drawn } from "./Drawn";
import { ratio, wants3d, watchFrames } from "./gl";
import { insetsOf } from "./insets";
import { clubNoise } from "./noise";
import type { Sign } from "./screen";
import "./club.css";

export type { Show, Sign };

/** Someone on the floor: their name and colour, as everywhere else on the site. */
export type ClubGuest = Omit<Guest, "prop"> & { name: string; /** what they picked to wear */ hat?: Hat };

/** The hats people pick at the table (shared/looks.ts) that a 团子 on the floor has; any other, and it wears what propsOf gives it. */
const WORN: Partial<Record<Hat, Prop>> = { party: "hat", phones: "phones", shades: "shades", bow: "bow", bunny: "bunny", cat: "cat", sprout: "sprout", beanie: "cap", santa: "santa" };

export type ClubHandle = {
  /** a still of the floor as it is now (null from the drawn club) */
  photo: (w: number, h: number, side?: number) => HTMLCanvasElement | null;
  /** a tap on someone who is only dancing */
  poke: (id: string) => void;
};

type Props = {
  guests: ClubGuest[];
  show: Show;
  /** what the screen on the wall says, lit and cut into the wood */
  lit: Sign | null;
  cut: Sign | null;
  /** for a TV or computer: wide rows, the long swing of the camera */
  wide?: boolean;
  /** what the picture is, for a screen reader */
  label: string;
  /** the part of the screen the floor may fill (between the top bar and the controls) */
  view?: RefObject<HTMLElement | null>;
  /** everyone on the floor is a button: pushed over, or stood up again */
  onPush?: (id: string) => void;
  /** names under their feet (true unless the screen says otherwise) */
  names?: boolean;
  /** the phone in this hand: how much it moves (below 0: not sensing) and how near it is to being caught; read each frame */
  energy?: RefObject<number>;
  shaky?: RefObject<number>;
  /** the sounds of falling, breaking out and the rest play here */
  sound?: boolean;
  onEvent?: (e: ClubEvent, id?: string) => void;
  /** whoever wears the crown */
  host?: string;
  handle?: RefObject<ClubHandle | null>;
};

/** Slower than this (under 24 a second) in its first seconds: first a plainer picture, then the drawn one. */
const SLOW_MS = 42;
const WATCH_MS = 1800;
const WATCH_FRAMES = 14;
/** the drawn club stays under the 3D while that fades in (club.css, --dur-emphasis) */
const FADE_MS = 600;
const nothing = () => {};

type Mode = "3d" | "drawn";
let known: Mode | null = null;

export function ClubStage(p: Props) {
  // (asked once a page: making and dropping a context each round would cost a phone some)
  const [mode, setMode] = useState<Mode>(() => (known ??= wants3d() ? "3d" : "drawn"));
  const [ready, setReady] = useState(false);
  const [under, setUnder] = useState(true);
  useEffect(() => {
    if (!ready) return;
    const id = window.setTimeout(() => setUnder(false), FADE_MS);
    return () => window.clearTimeout(id);
  }, [ready]);
  const props = useMemo(
    () =>
      propsOf(
        p.guests.map((g) => g.id),
        p.host,
        isXmas(new Date()),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [p.guests.map((g) => g.id).join(), p.host],
  );
  const guests: Guest[] = p.guests.map((g) => ({ id: g.id, color: g.color, prop: (g.id !== p.host && g.hat && WORN[g.hat]) || (props.get(g.id) ?? "sprout"), out: g.out, moved: g.moved, me: g.me, asleep: g.asleep }));
  const box = useRef<HTMLDivElement>(null);
  const [tags, setTags] = useState<Tag[]>([]);
  const put = useRef<(t: Tag[]) => void>(() => {});
  const club = useRef<Club | null>(null);
  /** the names go by whichever club is seen: the drawn one until the 3D stands */
  const drawn = (names: (t: Tag[]) => void) => <Drawn guests={guests} show={p.show} lit={p.lit} cut={p.cut} wide={!!p.wide} view={p.view} box={box} onTags={names} />;
  // (two layers, not one inside the other: the club is behind the page, the names and buttons over it)
  return (
    <>
      <div className={`fz-club is-${mode} ${p.wide ? "is-wide" : ""} ${ready || mode === "drawn" ? "is-ready" : ""}`} ref={box} role="img" aria-label={p.label}>
        {mode === "3d" ? (
          <>
            {under && drawn(ready ? nothing : setTags)}
            <Live
              {...p}
              guests3={guests}
              box={box}
              club={club}
              put={put}
              onTags={setTags}
              onReady={() => setReady(true)}
              onFail={() => {
                known = "drawn";
                setMode("drawn");
              }}
            />
          </>
        ) : (
          drawn(setTags)
        )}
      </div>
      <Names {...p} tags={tags} put={put} club={club} />
    </>
  );
}

/** The 3D floor: loads three.js and club.ts, and feeds them what the game wants, frame by frame. */
function Live({
  guests3,
  show,
  lit,
  cut,
  wide,
  view,
  energy,
  shaky,
  sound = true,
  onEvent,
  handle,
  box,
  club,
  put,
  onTags,
  onReady,
  onFail,
}: Props & {
  guests3: Guest[];
  box: RefObject<HTMLDivElement | null>;
  club: RefObject<Club | null>;
  put: RefObject<(t: Tag[]) => void>;
  onTags: (t: Tag[]) => void;
  onReady: () => void;
  onFail: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef({ guests3, show, lit, cut, sound, onEvent, onFail, onReady, onTags });
  latest.current = { guests3, show, lit, cut, sound, onEvent, onFail, onReady, onTags };
  const sync = useRef<() => void>(() => {});

  useEffect(() => {
    const el = box.current;
    const cv = canvas.current;
    if (!el || !cv) return;
    let gone = false;
    let raf = 0;
    let stop = () => {};
    const lost = (e: Event) => {
      e.preventDefault();
      if (!gone) latest.current.onFail();
    };
    void (async () => {
      try {
        const [THREE, { RoundedBoxGeometry }, { makeClub }] = await Promise.all([import("three"), import("three/examples/jsm/geometries/RoundedBoxGeometry.js"), import("./club")]);
        if (gone) return;
        const css = getComputedStyle(el);
        const v = (name: string, or: string) => css.getPropertyValue(name).trim() || or;
        const own = v("--gel", "#31b9ff");
        const c = makeClub(THREE, RoundedBoxGeometry, cv, {
          gels: { own, list: [own, v("--gel-pink", "#ff5fa2"), v("--gel-amber", "#ffb82e"), v("--gel-violet", "#b072ff")], cold: [v("--gel-violet", "#b072ff"), v("--gel-blue", "#5b9bff")] },
          wide: !!wide,
          calm: reduced(),
          font: v("--font-display", "sans-serif"),
          onEvent: (e, id) => {
            if (latest.current.sound) clubNoise(e);
            latest.current.onEvent?.(e, id);
          },
        });
        club.current = c;
        cv.addEventListener("webglcontextlost", lost);
        let plain = false;
        const size = () => {
          const w = el.clientWidth || window.innerWidth;
          const h = el.clientHeight || window.innerHeight;
          c.resize(w, h, plain ? Math.min(1, ratio(el)) : ratio(el), insetsOf(el, view?.current, !!wide));
        };
        let wasGuests = "";
        let wasShow: Show | null = null;
        const feed = () => {
          const now = performance.now();
          const l = latest.current;
          const key = JSON.stringify(l.guests3);
          // (who fell is known before the music starts again; who's out moves once it has)
          if (key !== wasGuests) ((wasGuests = key), c.guests(l.guests3, now));
          if (JSON.stringify(l.show) !== JSON.stringify(wasShow)) ((wasShow = l.show), c.show(l.show, now));
          c.signs(l.lit, l.cut);
        };
        size();
        feed();
        size();
        sync.current = feed;
        const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(size);
        ro?.observe(el);
        if (view?.current) ro?.observe(view.current);
        window.addEventListener("resize", size);
        if (handle)
          handle.current = {
            photo: (w, h, side) => c.photo(w, h, side),
            poke: (id) => c.poke(id, performance.now()),
          };
        if (import.meta.env.DEV) (window as unknown as { __fzClub?: Club }).__fzClub = c;

        let shown = false;
        let prev = performance.now();
        let watch = watchFrames();
        let from = 0;
        let gaps: number[] = [];
        let listed = "";
        const frame = () => {
          if (gone) return;
          const t = performance.now();
          const gap = t - prev;
          prev = t;
          if (watch && shown) {
            if (!from) from = t;
            else if (gap < 1000) gaps.push(gap);
            if (t - from >= WATCH_MS && gaps.length >= WATCH_FRAMES) {
              const mid = gaps.sort((x, y) => x - y)[gaps.length >> 1];
              if (mid <= SLOW_MS) watch = false;
              else if (!plain) {
                // a weaker chip: softer, and without the floor's reflections or the shadows
                plain = true;
                c.crowd.mirror.visible = false;
                c.renderer.shadowMap.enabled = false;
                size();
                from = 0;
                gaps = [];
              } else {
                latest.current.onFail();
                return;
              }
            }
          }
          raf = requestAnimationFrame(frame);
          if (document.visibilityState === "hidden") return;
          c.feel(energy?.current ?? -1);
          const s = latest.current.show;
          const me = latest.current.guests3.find((g) => g.me);
          if (me && s.kind === "freeze" && shaky?.current) c.crack(me.id, shaky.current);
          c.update(t);
          c.draw();
          const now = c.tags;
          const names = now.map((x) => `${x.id}${x.bench ? "b" : ""}`).join();
          if (names !== listed) ((listed = names), latest.current.onTags([...now]));
          put.current(now);
          if (!shown) {
            shown = true;
            latest.current.onReady();
          }
        };
        frame();
        stop = () => {
          cancelAnimationFrame(raf);
          ro?.disconnect();
          window.removeEventListener("resize", size);
          cv.removeEventListener("webglcontextlost", lost);
          if (handle) handle.current = null;
          club.current = null;
          sync.current = () => {};
          if (import.meta.env.DEV) delete (window as unknown as { __fzClub?: Club }).__fzClub;
          c.dispose();
        };
      } catch (e) {
        if (import.meta.env.DEV) console.error("club", e);
        if (!gone) latest.current.onFail();
      }
    })();
    return () => {
      gone = true;
      stop();
    };
    // the club is built once for as long as the screen is up
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useLayoutEffect(() => sync.current());
  return <canvas ref={canvas} aria-hidden="true" />;
}

/**
 * Everyone's name under their feet, and in the hold a button over each of them. The finger that
 * pushes one feels it tip before it goes; a flick sends it the way it was flicked.
 */
function Names({ guests, tags, put, onPush, names = true, club }: Props & { tags: Tag[]; put: RefObject<(t: Tag[]) => void>; club: RefObject<Club | null> }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const els = useRef(new Map<string, HTMLElement>());
  const last = useRef(new Map<string, string>());
  const place = (list: Tag[]) => {
    for (const t of list) {
      const el = els.current.get(t.id);
      if (!el) continue;
      const w = Math.max(44, t.px * 1.16);
      const h = Math.max(48, t.y - t.head + 6);
      const key = `${t.x.toFixed(0)},${t.y.toFixed(0)},${w.toFixed(0)},${h.toFixed(0)}`;
      if (last.current.get(t.id) === key) continue;
      last.current.set(t.id, key);
      el.style.transform = `translate3d(${(t.x - w / 2).toFixed(1)}px, ${(t.y - h).toFixed(1)}px, 0)`;
      el.style.width = `${w.toFixed(0)}px`;
      el.style.height = `${h.toFixed(0)}px`;
      el.style.zIndex = String(Math.round(t.y));
    }
  };
  put.current = place;
  useLayoutEffect(() => {
    last.current.clear();
    place(tags);
  });
  const drag = useRef<{ id: string; x: number; y: number; w: number; left: number; pushed: boolean } | null>(null);
  const many = guests.length > 8;
  return (
    <div className={`fz-names ${names ? "" : "is-off"} ${many ? "is-many" : ""}`}>
      {tags.map((t) => {
        const g = guests.find((x) => x.id === t.id);
        if (!g) return null;
        const label = (
          <span className="fz-name">
            <span>{g.name}</span>
          </span>
        );
        const ref = (el: HTMLElement | null) => {
          if (el) els.current.set(t.id, el);
          else els.current.delete(t.id);
        };
        const style = { ["--tc" as string]: g.color } as CSSProperties;
        if (!onPush || t.bench)
          return (
            <span key={t.id} ref={ref} className={`fz-tag ${t.bench ? "is-bench" : ""} ${g.me ? "is-me" : ""}`} style={style} onPointerDown={t.bench ? undefined : () => club.current?.poke(t.id, performance.now())}>
              {label}
            </span>
          );
        return (
          <button
            key={t.id}
            ref={ref}
            type="button"
            className={`fz-tag fz-catch-btn ${g.moved ? "is-on" : ""} ${g.me ? "is-me" : ""}`}
            style={style}
            aria-pressed={!!g.moved}
            aria-label={zh ? `${g.name}${g.moved ? "，动了" : ""}` : `${g.name}${g.moved ? ", moved" : ""}`}
            onPointerDown={(e) => {
              if (e.button) return;
              const r = e.currentTarget.getBoundingClientRect();
              drag.current = { id: t.id, x: e.clientX, y: e.clientY, w: r.width, left: r.left, pushed: false };
              e.currentTarget.setPointerCapture?.(e.pointerId);
              if (!g.moved) club.current?.push(t.id, Math.sign(r.left + r.width / 2 - e.clientX || 1) * 0.07);
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d || d.id !== t.id || g.moved || d.pushed) return;
              const by = (e.clientX - d.x) / Math.max(56, d.w);
              if (Math.abs(by) < 0.12) return;
              club.current?.push(t.id, Math.max(-0.4, Math.min(0.4, by * 0.8)));
              if (Math.abs(by) > 0.52) {
                d.pushed = true;
                club.current?.push(t.id, null);
                club.current?.aimAt(t.id, Math.sign(by), performance.now());
                haptic(18);
                onPush(t.id);
              }
            }}
            onPointerCancel={() => {
              club.current?.push(t.id, null);
              drag.current = null;
            }}
            onPointerUp={(e) => {
              const d = drag.current;
              club.current?.push(t.id, null);
              if (!d || d.pushed || g.moved) return;
              // a tap on its left side pushes it to the right
              club.current?.aimAt(t.id, Math.max(-1, Math.min(1, ((d.left + d.w / 2 - e.clientX) / d.w) * 2.4)), performance.now());
            }}
            onClick={() => {
              const was = drag.current;
              drag.current = null;
              if (was?.pushed) return;
              haptic(12);
              onPush(t.id);
            }}
          >
            {label}
            {g.moved && <b className="fz-moved">{zh ? "动了" : "Moved"}</b>}
          </button>
        );
      })}
    </div>
  );
}
