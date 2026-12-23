// One by one: the same places as a deck of cards (rebuilt 2026-12-21). The top card is the finger while
// it's held; let go, it flies on at the finger's speed or springs back; the next one is already there
// to take, nothing waits for anything. Right is 想去, left is 跳过 (it doesn't vote), up is the one veto.
// The buttons under it do the same, and 撤销 brings the last card back from where it went, its vote undone.
import { Ban, Heart, Undo2, X } from "lucide-preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { OccasionId } from "../../engine";
import type { CardView } from "../../room/protocol";
import { Mascot } from "../art/mascot";
import { t } from "../i18n";
import { buzz, reduced } from "../motion";
import { Trail, reach, spring, type Run } from "../physics";
import { Btn } from "./common";
import { PlaceCard } from "./PlaceCard";

type Action = "approve" | "skip" | "veto";
interface Hold { id: number; x: number; y: number; atX: number; atY: number; low: boolean; trail: Trail; past: boolean }
interface Gone { id: string; action: Action; approve: string[]; veto: string | null }

/** Cards drawn under the top one, so the next is there before it's needed. */
const UNDER = 2;
/** One more is drawn under those, out of sight, when the last one let go has flown off (ms) and no finger is on the deck: a card on the move is no moment to draw another. */
const CALM = 450;

export function SwipeDeck(p: {
  cards: CardView[];
  occasion: OccasionId;
  approve: string[];
  veto: string | null;
  matched: string[];
  heat: (id: string) => number;
  onApprove: (id: string) => void;
  onVeto: (id: string) => void;
  /** Votes put back as they were (撤销). */
  onUndo: (approve: string[], veto: string | null) => void;
  onOpen: (id: string) => void;
  onList: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [flying, setFlying] = useState<string[]>([]);
  /** The deck stands still, and the one after the last is there too. */
  const [spare, setSpare] = useState(-1);
  const past = useRef<Gone[]>([]);
  const stack = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLHeadingElement>(null);
  /** Where the top card is, and what moves it. */
  const pos = useRef({ x: 0, y: 0, low: false });
  const runs = useRef<Run[]>([]);
  const lift = useRef<{ run: Run | null; at: number }>({ run: null, at: 0 });
  const hold = useRef<Hold | null>(null);
  /** A card brought back comes in from where it went out. */
  const back = useRef<{ x: number; y: number } | null>(null);
  const card = p.cards[index];
  const id = card?.place.id;
  const canVeto = p.veto === null;
  /** The cards on the page by their place, and each one's three stamps: found once, moved every frame. */
  const els = useRef(new Map<string, HTMLElement>());
  const el = (cardId: string | undefined) => (cardId ? els.current.get(cardId) ?? null : null);
  /** The deck's size, read when it's drawn or changes: read between two moves, it would make the phone lay the page out again for each. */
  const box = useRef({ w: 360, h: 420 });
  const size = () => box.current;
  useLayoutEffect(() => {
    const at = stack.current;
    if (!at) return;
    const measure = () => (box.current = { w: at.offsetWidth || 360, h: at.offsetHeight || 420 });
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(at);
    return () => seen.disconnect();
  }, []);

  /** The cards underneath come up as the top one goes: 0 at rest, 1 when it's gone. */
  const raise = (k: number) => {
    lift.current.at = k;
    for (let d = 1; d <= UNDER + 1; d++) {
      const under = el(p.cards[index + d]?.place.id);
      if (under) under.style.transform = `translateY(${(d - k) * 11}px) scale(${1 - (d - k) * 0.045})`;
    }
  };
  const place = (target: HTMLElement | null, x: number, y: number, low: boolean) => {
    if (!target) return;
    const { w } = size();
    target.style.transform = x || y ? `translate3d(${x}px, ${y}px, 0) rotate(${(x / w) * (low ? -11 : 11)}deg)` : "";
    const up = -y > Math.abs(x);
    const far = (n: number) => String(Math.min(1, Math.max(0, n / (w * 0.28))));
    stamp(target, up ? "0" : far(x), up ? "0" : far(-x), up ? far(-y) : "0");
  };
  /** How much of each stamp shows: 想去, 跳过, 否决, in the order they're on the card. */
  const stamp = (target: HTMLElement, ...show: string[]) => {
    const marks = target.querySelectorAll<HTMLElement>(":scope > .deck-stamp");
    show.forEach((o, i) => marks[i] && (marks[i].style.opacity = o));
  };
  const show = (x: number, y: number) => {
    Object.assign(pos.current, { x, y });
    place(el(id), x, y, pos.current.low);
    raise(Math.min(1, Math.hypot(x, y) / (size().w * 0.6)));
  };
  const halt = () => {
    runs.current.forEach((r) => r.stop());
    runs.current = [];
  };
  const settle = (vx = 0, vy = 0) => {
    halt();
    if (reduced()) return show(0, 0);
    // Across and up are two springs of their own, so each keeps its own speed.
    const thrown = Math.hypot(vx, vy) > 0.2 ? 0.8 : 1;
    runs.current = [
      spring({ from: pos.current.x, to: 0, v: vx, response: 330, damping: thrown }, (x) => show(x, pos.current.y)),
      spring({ from: pos.current.y, to: 0, v: vy, response: 330, damping: thrown }, (y) => show(pos.current.x, y)),
    ];
  };

  const act = (action: Action, vx = 0, vy = 0) => {
    if (!id || (action === "veto" && !canVeto)) return settle(vx, vy);
    past.current.push({ id, action, approve: p.approve, veto: p.veto });
    if (action === "approve") p.onApprove(id);
    if (action === "veto") p.onVeto(id);
    buzz(action === "veto" ? [16, 30, 16] : action === "approve" ? 10 : 5);
    halt();
    const target = el(id);
    if (!reduced() && target) {
      const { w, h } = size();
      const from = { ...pos.current };
      const to = action === "veto" ? { x: from.x * 1.4, y: -h * 1.7 } : { x: (action === "approve" ? 1 : -1) * w * 1.7, y: from.y + vy * 220 + (from.y ? 0 : 24) };
      // The stamp stays on what was decided while it flies.
      const mark = (x: number, y: number) => {
        place(target, x, y, from.low);
        stamp(target, action === "approve" ? "1" : "0", action === "skip" ? "1" : "0", action === "veto" ? "1" : "0");
      };
      const now = { ...from };
      setFlying((f) => [...f, id]);
      const land = () => setFlying((f) => f.filter((x) => x !== id));
      const response = 420;
      const go = action === "veto" ? "y" : "x";
      spring({ from: now.x, to: to.x, v: vx, response, near: 4 }, (x) => mark((now.x = x), now.y), go === "x" ? land : undefined);
      spring({ from: now.y, to: to.y, v: vy, response, near: 4 }, (y) => mark(now.x, (now.y = y)), go === "y" ? land : undefined);
    }
    pos.current = { x: 0, y: 0, low: false };
    setIndex((n) => n + 1);
  };
  const undo = () => {
    const last = past.current.pop();
    if (!last) return;
    p.onUndo(last.approve, last.veto);
    const { w, h } = size();
    back.current = last.action === "veto" ? { x: 0, y: -h * 1.2 } : { x: (last.action === "approve" ? 1 : -1) * w * 1.2, y: 0 };
    setFlying((f) => f.filter((x) => x !== last.id));
    setIndex((n) => Math.max(0, n - 1));
  };

  // A new top card: the ones under it rise the rest of the way; one brought back flies in.
  useLayoutEffect(() => {
    const from = back.current;
    back.current = null;
    lift.current.run?.stop();
    if (from && !reduced()) {
      show(from.x, from.y);
      return settle();
    }
    const top = el(id);
    const left = Math.max(0, 1 - lift.current.at);
    if (!top) return;
    if (reduced() || !index) {
      top.style.transform = "";
      return raise(0);
    }
    lift.current.run = spring({ from: left, to: 0, response: 300, near: 0.004 }, (k) => {
      if (!hold.current && !pos.current.x && !pos.current.y) top.style.transform = k ? `translateY(${k * 11}px) scale(${1 - k * 0.045})` : "";
      raise(-k);
    });
    lift.current.at = 0;
  }, [id]);
  useEffect(() => {
    const look = () => {
      if (hold.current || pos.current.x || pos.current.y) timer = window.setTimeout(look, CALM / 3);
      else setSpare(index);
    };
    let timer = window.setTimeout(look, CALM);
    return () => clearTimeout(timer);
  }, [index]);
  useLayoutEffect(() => raise(lift.current.at), [spare]);
  // Its photo, and the next one's, before they're on top.
  useEffect(() => {
    if (id) p.onOpen(id);
    const next = p.cards[index + 1]?.place.id;
    if (next) p.onOpen(next);
  }, [id]);
  useEffect(() => { if (!card && index > 0) end.current?.focus({ preventScroll: true }); }, [!!card]);
  useEffect(() => halt, []);

  const down = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0 || hold.current || (e.target as Element).closest("a, button")) return;
    halt();
    lift.current.run?.stop();
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const low = e.clientY > box.top + box.height * 0.6;
    // Caught on its way back: from where it is.
    pos.current.low = pos.current.x || pos.current.y ? pos.current.low : low;
    hold.current = { id: e.pointerId, x: e.clientX, y: e.clientY, atX: pos.current.x, atY: pos.current.y, low, trail: new Trail(), past: false };
    hold.current.trail.add(e.clientX, e.clientY, e.timeStamp);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const h = hold.current;
    if (!h || h.id !== e.pointerId) return;
    h.trail.add(e.clientX, e.clientY, e.timeStamp);
    if (reduced()) return;
    const x = h.atX + e.clientX - h.x;
    const y = h.atY + e.clientY - h.y;
    // Down is nowhere to go, and up is only for who still has a veto: the card gives a little.
    show(x, y > 0 ? y * 0.35 : canVeto || Math.abs(x) > -y ? y : y * 0.35);
    const over = decide(x, y, 0, 0) !== null;
    if (over !== h.past) {
      h.past = over;
      if (over) buzz(6);
    }
  };
  /** What letting go here, at this speed, would do. */
  const decide = (x: number, y: number, vx: number, vy: number): Action | null => {
    const { w } = size();
    const tx = x + reach(vx, 220);
    const ty = y + reach(vy, 220);
    if (-ty > Math.abs(tx) && -ty > w * 0.34) return "veto";
    if (Math.abs(tx) > w * 0.34 && Math.sign(tx) === Math.sign(x || tx)) return tx > 0 ? "approve" : "skip";
    return null;
  };
  const up = (e: PointerEvent, cancel = false) => {
    const h = hold.current;
    if (!h || h.id !== e.pointerId) return;
    hold.current = null;
    const v = h.trail.speed(e.timeStamp);
    const x = reduced() ? h.atX + e.clientX - h.x : pos.current.x;
    const y = reduced() ? h.atY + e.clientY - h.y : pos.current.y;
    const what = cancel ? null : decide(x, y, v.x, v.y);
    if (what) act(what, v.x, v.y);
    else settle(v.x, v.y);
  };

  const shown = [...p.cards.slice(index, index + 1 + UNDER + (spare === index ? 1 : 0)).reverse(), ...p.cards.filter((c) => flying.includes(c.place.id) && p.cards.indexOf(c) < index)];
  return (
    <section class="deck" aria-label={t("viewSwipe")}>
      {card || flying.length > 0 ? (
        <div class="deck-stack" ref={stack}>
          {shown.map((c) => {
            const cid = c.place.id;
            const top = cid === id;
            const out = !top && flying.includes(cid) && p.cards.indexOf(c) < index;
            return (
              <div
                key={cid}
                data-card={cid}
                ref={(node) => void (node ? els.current.set(cid, node) : els.current.delete(cid))}
                class={`deck-card${top ? " top" : out ? " out" : p.cards.indexOf(c) > index + UNDER ? " spare" : " under"}`}
                aria-hidden={top ? undefined : "true"}
                aria-describedby={top ? "deck-hint" : undefined}
                {...(top ? { onPointerDown: down, onPointerMove: move, onPointerUp: (e: PointerEvent) => up(e), onPointerCancel: (e: PointerEvent) => up(e, true) } : {})}
              >
                <PlaceCard c={c} ranked plain occasion={p.occasion} vetoed={p.veto === cid && !out} matched={p.matched.includes(cid)} heat={p.heat(cid)} />
                <span class="deck-stamp like" aria-hidden="true"><Heart />{t("approve")}</span>
                <span class="deck-stamp skip" aria-hidden="true">{t("swipeSkip")}</span>
                <span class="deck-stamp veto" aria-hidden="true">{t("veto")}</span>
              </div>
            );
          })}
        </div>
      ) : null}
      {card ? (
        <>
          <p class="sr" role="status" aria-atomic="true">{t("swipeProgress", { n: index + 1, total: p.cards.length, name: card.place.name })}</p>
          <p class="sr" id="deck-hint">{t("swipeHint")}</p>
          <div class="deck-actions">
            <DeckButton kind="undo" label={t("undo")} disabled={!past.current.length} onClick={undo}><Undo2 aria-hidden="true" /></DeckButton>
            <DeckButton kind="skip" label={t("swipeSkip")} onClick={() => act("skip")}><X aria-hidden="true" /></DeckButton>
            <DeckButton kind="like" label={t("approve")} pressed={p.approve.includes(id!)} onClick={() => act("approve")}><Heart aria-hidden="true" /></DeckButton>
            <DeckButton kind="veto" label={t(canVeto ? "veto" : "vetoUsed")} disabled={!canVeto} onClick={() => act("veto")}><Ban aria-hidden="true" /></DeckButton>
          </div>
        </>
      ) : (
        <div class="say-page">
          <Mascot face="yum" />
          <h2 ref={end} tabIndex={-1}>{t("swipeFinished")}</h2>
          <p>{t("picked", { n: p.approve.length })}</p>
          <div class="two">
            <Btn wide disabled={!past.current.length} onClick={undo}><Undo2 aria-hidden="true" />{t("undo")}</Btn>
            <Btn wide onClick={p.onList}>{t("swipeBack")}</Btn>
          </div>
        </div>
      )}
    </section>
  );
}

function DeckButton({ kind, label, pressed, disabled, onClick, children }: { kind: string; label: string; pressed?: boolean; disabled?: boolean; onClick: () => void; children: preact.ComponentChildren }) {
  return (
    <button type="button" class={`deck-button ${kind} press`} aria-pressed={pressed} disabled={disabled} onClick={onClick}>
      <span class="deck-face">{children}</span>
      <span>{label}</span>
    </button>
  );
}
