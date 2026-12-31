import { ChevronLeft, ChevronRight, LayoutGrid } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { isNewRec, labelArt, sleeveArt, type Rec } from "../../data/records";
import { reduced } from "../../lib/motion";
import { audioRunning, haptic, sfx } from "../../lib/sfx";
import { useStore } from "../../store";
import { Sheet } from "../../ui/Sheet";
import "../../ui/base.css";
import "./crate.css";

/** A record in its sleeve: the toy, the name, and the record itself looking out from behind. */
export function Sleeve({ rec, title, small = false, now = false, discRef }: { rec: Rec; title?: string; small?: boolean; now?: boolean; discRef?: RefObject<HTMLSpanElement | null> }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const name = title || (zh ? rec.zh : rec.en);
  return (
    <span className={`sl ${small ? "is-small" : ""} ${now ? "is-now" : ""} ${isNewRec(rec) ? "is-new" : ""}`} style={{ ["--sl-gel" as string]: rec.gel, ["--sl-deep" as string]: rec.deep }}>
      {!small && (
        <span className="sl-disc" ref={discRef} aria-hidden="true">
          <span className="sl-turn">
            <img src="/art/v1/deck/vinyl.webp" alt="" draggable={false} />
            <span className="sl-label">
              <img src={labelArt(rec)} alt="" draggable={false} />
            </span>
          </span>
        </span>
      )}
      <span className="sl-card">
        <span className="sl-rings" aria-hidden="true" />
        <span className={`sl-name ${name.length > (zh ? 5 : 12) ? "is-long" : ""} ${!zh && /\w{10}/.test(name) ? "is-wide" : ""}`}>
          {name}
          {zh && !title && rec.zh !== rec.en && <small>{rec.en}</small>}
        </span>
        <img className="sl-toy" src={small ? labelArt(rec) : sleeveArt(rec)} alt="" draggable={false} loading={small ? "lazy" : "eager"} decoding="async" />
        {isNewRec(rec) && <span className="sl-new">{small ? (zh ? "新" : "New") : zh ? "新玩法" : "New"}</span>}
        <span className="sl-shine" aria-hidden="true" />
      </span>
    </span>
  );
}

/**
 * The crate (Dec 21): every way to play is a record, and choosing one is flipping through them with a
 * thumb. The browser does the scrolling and the snapping (so it feels like the phone's own), and each
 * sleeve only tilts away with how far it is from the middle. A tap on one at the side brings it over;
 * a tap on the one in the middle puts it on, like the big button.
 */
export function Crate({ recs, at, onAt, onOpen, titles, discRef, disabled = false }: { recs: Rec[]; at: string; onAt: (id: Rec["id"]) => void; onOpen: () => void; titles?: Partial<Record<Rec["id"], string>>; discRef?: RefObject<HTMLSpanElement | null>; disabled?: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const row = useRef<HTMLDivElement>(null);
  const [all, setAll] = useState(false);
  const i = Math.max(0, recs.findIndex((r) => r.id === at));
  const shown = useRef(i);
  const byHand = useRef(false);
  const raf = useRef(0);
  const settle = useRef(0);

  const lay = useCallback(() => {
    raf.current = 0;
    const el = row.current;
    if (!el) return;
    const w = (el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 1;
    const mid = el.scrollLeft + el.clientWidth / 2;
    const flat = reduced();
    let best = 0;
    let far = Infinity;
    for (let k = 0; k < el.children.length; k++) {
      const c = el.children[k] as HTMLElement;
      const d = (c.offsetLeft + w / 2 - mid) / w;
      const a = Math.abs(d);
      if (a < far) (far = a), (best = k);
      if (a > 3.4) {
        c.style.visibility = "hidden";
        continue;
      }
      c.style.visibility = "";
      const side = Math.max(-1, Math.min(1, d));
      const s = c.firstElementChild as HTMLElement;
      // the ones at the sides turn away and stand behind each other
      s.style.transform = flat ? `scale(${(1 - 0.14 * Math.min(1, a)).toFixed(3)})` : `perspective(900px) translateX(${(-side * 17 - (d - side) * 47).toFixed(2)}%) rotateY(${(-side * 48).toFixed(2)}deg) scale(${(1 - 0.17 * Math.min(1, a) - 0.02 * Math.min(3, a)).toFixed(3)})`;
      s.style.setProperty("--sl-out", Math.max(0, 1 - a * 1.6).toFixed(3));
      c.style.zIndex = String(50 - Math.round(a * 10));
    }
    return best;
  }, []);

  const goTo = useCallback((k: number, smooth = true) => {
    const el = row.current;
    const c = el?.children[k] as HTMLElement | undefined;
    if (!el || !c) return;
    el.scrollTo({ left: c.offsetLeft + c.offsetWidth / 2 - el.clientWidth / 2, behavior: smooth && !reduced() ? "smooth" : "auto" });
  }, []);

  useLayoutEffect(() => {
    goTo(i, false);
    lay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // another record picked from outside (the sheet of all of them, the host's phone)
  useEffect(() => {
    if (shown.current === i) return;
    shown.current = i;
    byHand.current = false;
    goTo(i);
  }, [i, goTo]);
  useEffect(() => {
    const el = row.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const o = new ResizeObserver(() => {
      goTo(shown.current, false);
      lay();
    });
    o.observe(el);
    return () => o.disconnect();
  }, [goTo, lay]);

  const onScroll = () => {
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => {
      const k = lay();
      if (k === undefined || k === shown.current) return;
      if (byHand.current) {
        shown.current = k;
        // (never the page's first sound: a swipe can't start one on an iPhone, and one that's asked for and doesn't come
        // is a sound that's stuck: "no sound yet" dropped in over the shelf)
        if (audioRunning()) sfx.tick(0.7);
        haptic(6);
        onAt(recs[k].id);
      }
    });
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => (byHand.current = false), 220);
  };
  useEffect(
    () => () => {
      cancelAnimationFrame(raf.current);
      window.clearTimeout(settle.current);
    },
    [],
  );
  const hand = () => (byHand.current = true);
  const pick = (k: number) => {
    if (disabled) return;
    if (k === shown.current) return onOpen();
    shown.current = k;
    byHand.current = false;
    sfx.tick(0.8);
    onAt(recs[k].id);
    goTo(k);
  };
  const step = (by: number) => pick(Math.max(0, Math.min(recs.length - 1, i + by)));

  return (
    <div className={`crate ${disabled ? "is-watching" : ""}`}>
      <div
        className="crate-row"
        ref={row}
        role="radiogroup"
        aria-label={zh ? "选一张唱片" : "Pick a record"}
        onScroll={onScroll}
        onPointerDown={hand}
        onTouchStart={hand}
        onWheel={hand}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            e.preventDefault();
            step(e.key === "ArrowRight" ? 1 : -1);
            (row.current?.children[Math.max(0, Math.min(recs.length - 1, i + (e.key === "ArrowRight" ? 1 : -1)))]?.firstElementChild as HTMLElement | null)?.focus({ preventScroll: true });
          }
        }}
      >
        {recs.map((r, k) => (
          <div className="crate-slot" key={r.id}>
            <button type="button" className="crate-pick" role="radio" aria-checked={k === i} tabIndex={k === i ? 0 : -1} aria-label={titles?.[r.id] || (zh ? r.zh : r.en)} aria-disabled={disabled || undefined} onClick={() => pick(k)}>
              <Sleeve rec={r} title={titles?.[r.id]} now={k === i} discRef={k === i ? discRef : undefined} />
            </button>
          </div>
        ))}
      </div>
      {!disabled && (
        <>
          <button type="button" className="crate-step is-back" onClick={() => step(-1)} disabled={i === 0} aria-label={zh ? "上一张" : "Previous record"}>
            <ChevronLeft size={26} />
          </button>
          <button type="button" className="crate-step is-on" onClick={() => step(1)} disabled={i === recs.length - 1} aria-label={zh ? "下一张" : "Next record"}>
            <ChevronRight size={26} />
          </button>
          <button type="button" className="crate-all" onClick={() => setAll(true)}>
            <LayoutGrid size={16} aria-hidden="true" />
            {zh ? "全部唱片" : "All records"}
          </button>
          <Sheet open={all} onClose={() => setAll(false)} lang={lang} title={zh ? "全部唱片" : "All records"} gel={recs[i]?.gel}>
            <div className="crate-grid" role="group" aria-label={zh ? "全部唱片" : "All records"}>
              {recs.map((r, k) => (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={k === i}
                  onClick={() => {
                    setAll(false);
                    if (k !== i) pick(k);
                  }}
                >
                  <Sleeve rec={r} title={titles?.[r.id]} small />
                </button>
              ))}
            </div>
          </Sheet>
        </>
      )}
    </div>
  );
}
