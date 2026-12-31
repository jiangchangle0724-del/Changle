// The phone page's pieces: buttons that need holding while their owner dances, a sheet that follows
// the finger down, a song's cover, a 团子, stars.
import type { ComponentChildren, JSX } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { songById } from "../../shared/songs";
import { ROUTINES } from "../../shared/catalog";
import { themeOf } from "../../shared/themes";
import { tr } from "../common";
import { cardName, routineFrom, songArtist } from "../words";
import { bestStars } from "./best";
import { cover, face } from "./pictures";
import type { Mate } from "./view";

export { cover, face };

/** While a dance runs, a host's button needs holding this long (phone.css .hold fills in as long). */
const HOLD_MS = 700;

/**
 * A button that acts only once held: while a dance runs the host dances with the phone in hand, and a
 * palm brushing the screen mustn't pause or stop it for everyone. A key held as long works too.
 */
export function Hold({ label, onFire, kind = "" }: { label: string; onFire: () => void; kind?: string }) {
  const [on, setOn] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fire = useRef(onFire);
  fire.current = onFire;
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setOn(false);
  };
  const start = () => {
    if (timer.current) return;
    setOn(true);
    timer.current = setTimeout(() => {
      stop();
      fire.current();
    }, HOLD_MS);
  };
  useEffect(() => stop, []);
  return (
    <button
      type="button"
      class={`hold ${kind}${on ? " is-holding" : ""}`}
      onPointerDown={(e) => {
        // (the finger stays this button's while held, even if it slides a little)
        e.currentTarget.setPointerCapture?.(e.pointerId);
        start();
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onBlur={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={stop}
    >
      <span>{label}</span>
    </button>
  );
}

/** A sheet from the bottom: it follows a finger down and goes when let go far enough or fast enough, as it does for the back button. */
export function Sheet({ title, onClose, children, cls = "" }: { title: string; onClose: () => void; children: ComponentChildren; cls?: string }) {
  const box = useRef<HTMLElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; t: number; dy: number; v: number; id: number } | null>(null);
  const move = (dy: number) => {
    if (box.current) box.current.style.transform = `translateY(${Math.max(dy, dy * 0.16)}px)`;
    if (veil.current) veil.current.style.opacity = String(Math.max(0, 1 - Math.max(0, dy) / 420));
  };
  const leave = () => {
    const b = box.current;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!b || still) return onClose();
    const from = b.style.transform || "translateY(0)";
    veil.current?.animate([{ opacity: veil.current.style.opacity || "1" }, { opacity: "0" }], { duration: 190, fill: "forwards" });
    b.animate([{ transform: from }, { transform: "translateY(105%)" }], { duration: 190, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" }).onfinish = onClose;
  };
  useLayoutEffect(() => {
    // (the page behind can't be reached with a keyboard or a reader while it's up)
    const was = document.activeElement as HTMLElement | null;
    box.current?.focus({ preventScroll: true });
    return () => was?.isConnected && was.focus?.({ preventScroll: true });
  }, []);
  return (
    <div class="sheet-wrap">
      <div class="sheet-backdrop" ref={veil} onClick={leave} />
      <section
        class={`sheet ${cls}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={box}
        onKeyDown={(e) => e.key === "Escape" && leave()}
        onPointerDown={(e) => {
          if (drag.current || (e.target as HTMLElement).closest("button, a, input") || (box.current?.scrollTop ?? 0) > 0) return;
          drag.current = { y: e.clientY, t: e.timeStamp, dy: 0, v: 0, id: e.pointerId };
          box.current!.style.transition = "none";
          box.current!.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          const dy = e.clientY - d.y;
          const dt = Math.max(1, e.timeStamp - d.t);
          d.v = 0.6 * d.v + 0.4 * ((dy - d.dy) / dt);
          d.dy = dy;
          d.t = e.timeStamp;
          move(dy);
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          drag.current = null;
          if (d.dy > 120 || (d.dy > 24 && d.v > 0.55)) return leave();
          box.current!.style.transition = "transform 320ms var(--ease-out)";
          move(0);
        }}
        onPointerCancel={() => {
          drag.current = null;
          move(0);
        }}
      >
        <i class="sheet-grab" aria-hidden="true" />
        {children}
      </section>
    </div>
  );
}

export function Face({ m, size = 48 }: { m: Pick<Mate, "look" | "color">; size?: number }) {
  return <img class="face" src={face(m.look)} alt="" width={size} height={size} style={{ "--c": m.color, width: `${size}px`, height: `${size}px` } as JSX.CSSProperties} />;
}

export const themeVars = (id: string | null): JSX.CSSProperties => {
  const t = themeOf(id);
  return { "--a": t.a, "--b": t.b, "--n": t.neon } as JSX.CSSProperties;
};

/** A song's cover: the coach in its costume, under its lights, and the stars it has had on this phone. */
export function SongCard({ id, mine, who, onTap, wide, small, about }: { id: string; mine?: boolean; who?: Mate[]; onTap: () => void; wide?: boolean; small?: boolean; about?: string }) {
  const s = songById(id);
  const r = ROUTINES.find((x) => x.id === id);
  const stars = bestStars(id);
  return (
    <button type="button" class={`pick${mine ? " is-mine" : ""}${wide ? " is-wide" : ""}`} data-id={id} style={themeVars(id)} onClick={onTap} aria-pressed={mine}>
      <img class="pick-art" src={cover(id)} alt="" width="480" height="600" loading="lazy" decoding="async" />
      <span class="pick-text">
        {stars > 0 && <span class="pick-best" role="img" aria-label={tr(`最好 ${stars} 颗星`, `Best: ${stars} of 5 stars`)}>{Array.from({ length: 5 }, (_, k) => <Star key={k} on={k < stars} />)}</span>}
        <span class="pick-name">{cardName(id, small ? 16 : 40)}</span>
        <span class="pick-meta">{about ?? (s ? songArtist(s) : r ? routineFrom(r) ?? (r.difficulty === "easy" ? tr("简单", "Easy") : r.difficulty === "medium" ? tr("普通", "Medium") : tr("难", "Hard")) : "")}</span>
      </span>
      {(who?.length ?? 0) > 0 && (
        <span class="pick-who" aria-label={tr(`${who!.length} 人想跳`, `${who!.length} want this`)}>
          {who!.slice(0, 3).map((m) => <Face key={m.id} m={m} size={28} />)}
          {who!.length > 3 && <b>+{who!.length - 3}</b>}
        </span>
      )}
      {mine && <span class="pick-mine">{tr("想跳", "Asked")}</span>}
    </button>
  );
}

const STAR = "M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3 1.7 9.3l7.2-.9z";
export function Star({ on, k = 0 }: { on: boolean; k?: number }) {
  return (
    <svg viewBox="0 0 24 24" class={on ? "is-on" : ""} style={{ "--k": k } as JSX.CSSProperties} aria-hidden="true">
      <path d={STAR} />
    </svg>
  );
}
export function Stars({ n, fresh }: { n: number; fresh?: boolean }) {
  return (
    <span class={`my-stars${fresh ? " is-fresh" : ""}`} role="img" aria-label={tr(`${n} 颗星`, `${n} of 5 stars`)}>
      {Array.from({ length: 5 }, (_, k) => <Star key={k} k={k} on={k < n} />)}
    </span>
  );
}

/** An element made outside (the camera's picture), put here. */
export function Slot({ el, cls }: { el: HTMLElement | null; cls: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const b = ref.current;
    if (b && b.firstElementChild !== el) b.replaceChildren(...(el ? [el] : []));
  });
  return <div class={cls} ref={ref} />;
}
