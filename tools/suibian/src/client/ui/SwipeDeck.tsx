import { useEffect, useRef, useState } from "preact/hooks";
import type { OccasionId } from "../../engine";
import type { CardView } from "../../room/protocol";
import { t } from "../i18n";
import { duration, reduced } from "../motion";
import { Btn } from "./common";
import { PlaceCard } from "./PlaceCard";

type Action = "approve" | "skip" | "veto";
type Drag = { pointer: number; x: number; y: number; sampleX: number; sampleY: number; time: number; vx: number; vy: number };

/** A local walk through the same cards. Only the two vote callbacks change a ballot. */
export function SwipeDeck(p: {
  cards: CardView[];
  occasion: OccasionId;
  approve: string[];
  veto: string | null;
  done: boolean;
  matched: string[];
  heat: (id: string) => number;
  onApprove: (id: string) => void;
  onVeto: (id: string) => void;
  onOpen: (id: string) => void;
  onList: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const surface = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLHeadingElement>(null);
  const drag = useRef<Drag | null>(null);
  const busy = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const finish = useRef<(() => void) | null>(null);
  const card = p.cards[index];
  const id = card?.place.id;
  const canVeto = !p.done && p.veto === null;

  useEffect(() => { if (id) p.onOpen(id); }, [id]);
  useEffect(() => {
    if (!card && index > 0) end.current?.focus({ preventScroll: true });
  }, [index, !!card]);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => {
      if (!media.matches) return;
      drag.current = null;
      if (surface.current) surface.current.style.transform = "";
      finish.current?.();
    };
    media.addEventListener("change", change);
    return () => { clearTimeout(timer.current); media.removeEventListener("change", change); };
  }, []);

  const reset = () => {
    drag.current = null;
    surface.current?.classList.remove("dragging");
    if (surface.current) surface.current.style.transform = "";
  };
  const act = (action: Action) => {
    if (!id || busy.current || (action === "approve" && p.done) || (action === "veto" && !canVeto)) return reset();
    busy.current = true;
    drag.current = null;
    if (action === "approve") p.onApprove(id);
    if (action === "veto") p.onVeto(id);
    const next = () => {
      if (!busy.current) return;
      clearTimeout(timer.current);
      finish.current = null;
      busy.current = false;
      setLeaving(false);
      setIndex((n) => n + 1);
    };
    finish.current = next;
    const el = surface.current;
    if (reduced() || !el) return next();
    el.classList.remove("dragging");
    // The card leaves the viewport; the controls stay in place for repeated keyboard use.
    const travel = Math.max(innerWidth, innerHeight) + el.offsetHeight;
    el.style.transform = action === "veto"
      ? `translateY(${-travel}px)`
      : `translateX(${action === "approve" ? travel : -travel}px) rotate(${action === "approve" ? 12 : -12}deg)`;
    setLeaving(true);
    timer.current = setTimeout(next, duration("exit"));
  };
  const release = (e: PointerEvent, cancel = false) => {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    if (cancel) return reset();
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    const up = dy < 0 && Math.abs(dy) > Math.abs(dx);
    const distance = up ? -dy : Math.abs(dx);
    const speed = e.timeStamp - d.time < 100 ? (up ? -d.vy : Math.sign(dx) * d.vx) : 0;
    const width = surface.current?.offsetWidth ?? 0;
    if (distance > width * 0.3 || (distance > 24 && speed > 0.6)) act(up ? "veto" : dx > 0 ? "approve" : "skip");
    else reset();
  };

  return <section class="swipe-deck" aria-label={t("viewSwipe")}>
    {card ? <>
      <p class="swipe-progress muted small" role="status" aria-atomic="true">{t("swipeProgress", { n: index + 1, total: p.cards.length, name: card.place.name })}</p>
      <p class="muted small" id="swipe-hint">{t("swipeHint")}</p>
      <div class="swipe-window">
        <div
          key={id}
          ref={surface}
          class={`swipe-card${leaving ? " leaving" : ""}`}
          aria-describedby="swipe-hint"
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0 || busy.current || (e.target as Element).closest("button, a, input, summary")) return;
            drag.current = { pointer: e.pointerId, x: e.clientX, y: e.clientY, sampleX: e.clientX, sampleY: e.clientY, time: e.timeStamp, vx: 0, vy: 0 };
            e.currentTarget.setPointerCapture(e.pointerId);
            e.currentTarget.classList.add("dragging");
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d || d.pointer !== e.pointerId) return;
            const dt = e.timeStamp - d.time;
            if (dt > 0) {
              d.vx = (e.clientX - d.sampleX) / dt;
              d.vy = (e.clientY - d.sampleY) / dt;
              d.sampleX = e.clientX; d.sampleY = e.clientY; d.time = e.timeStamp;
            }
            if (reduced()) return;
            const dx = e.clientX - d.x;
            const dy = Math.min(0, e.clientY - d.y);
            e.currentTarget.style.transform = `translate(${dx}px, ${dy}px) rotate(${Math.max(-8, Math.min(8, dx / e.currentTarget.offsetWidth * 12))}deg)`;
          }}
          onPointerUp={(e) => release(e)}
          onPointerCancel={(e) => release(e, true)}
          onLostPointerCapture={(e) => release(e, true)}
        >
          <PlaceCard c={card} ranked occasion={p.occasion} vetoed={p.veto === id} matched={p.matched.includes(id!)} heat={p.heat(id!)} />
        </div>
      </div>
      <div class="swipe-actions">
        <Btn kind="quiet" disabled={leaving} onClick={() => act("skip")}>{t("swipeSkip")}</Btn>
        <Btn kind="quiet" disabled={leaving || !canVeto} onClick={() => act("veto")}>{t(p.veto === null ? "veto" : "vetoUsed")}</Btn>
        <Btn kind="primary" pressed={p.approve.includes(id!)} disabled={leaving || p.done} onClick={() => act("approve")}>{t("approve")}</Btn>
      </div>
    </> : <div class="swipe-end center">
      <h3 ref={end} tabIndex={-1}>{t("swipeFinished")}</h3>
      <Btn kind="quiet" wide onClick={p.onList}>{t("swipeBack")}</Btn>
    </div>}
  </section>;
}
