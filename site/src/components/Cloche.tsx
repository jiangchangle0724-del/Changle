import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { gsap, reduced } from "../lib/anim";
import { haptic, sfx } from "../lib/sfx";
import { afterTap, Tick } from "../lib/tick";
import { useStore } from "../store";
import { prop, warm } from "../ui/props";

/**
 * A card under a cover, and on the cover a dish under its silver lid, the one the home page's dishes
 * wear: only the one it is for should look. Tap it: the lid comes off, the cover goes after it and
 * the card beneath is revealed. `open` is controlled so a game can decide when the reveal counts.
 */
export function Cloche({
  open,
  onOpen,
  children,
  label,
  minHeight = 220,
}: {
  open: boolean;
  onOpen: () => void;
  children: ReactNode;
  label?: string;
  minHeight?: number;
}) {
  const { ui, sound } = useStore();
  const cover = useRef<HTMLButtonElement>(null);
  const lid = useRef<HTMLImageElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [coverShown, setCoverShown] = useState(!open);
  const was = useRef(open);

  useLayoutEffect(() => {
    const prev = was.current;
    was.current = open;
    if (open === prev) return;
    if (open) {
      // lift the cover off, then show the card
      if (reduced() || !cover.current) {
        setCoverShown(false);
        return;
      }
      const tl = gsap.timeline({ onComplete: () => setCoverShown(false) });
      tl.to(lid.current, { y: "-34%", x: "9%", rotate: 16, duration: 0.3, ease: "back.out(1.5)" })
        .to(cover.current, { yPercent: -125, rotate: -7, opacity: 0, duration: 0.46, ease: "power3.in" }, 0.2)
        .fromTo(content.current, { opacity: 0, scale: 0.94, filter: "blur(8px)" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.5, ease: "back.out(1.6)" }, 0.38);
    } else {
      setCoverShown(true);
    }
  }, [open]);

  // a fresh cover drops back on for the next card
  useLayoutEffect(() => {
    if (!coverShown || !cover.current || reduced()) return;
    if (!open) gsap.fromTo(cover.current, { yPercent: -30, opacity: 0, rotate: 2 }, { yPercent: 0, opacity: 1, rotate: 0, duration: 0.45, ease: "back.out(1.4)" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coverShown]);

  return (
    <div className="cloche-wrap" style={{ minHeight }}>
      <div className="cloche-plate porcelain">
        {/* the card is only visible once the cover is off: nothing to peek at round the edges */}
        <div className="cloche-content" ref={content} aria-hidden={!open} style={{ visibility: open ? "visible" : "hidden" }}>
          {children}
        </div>
      </div>
      {coverShown && (
        <button
          type="button"
          ref={cover}
          className="cloche-dome"
          aria-label={label ?? ui("liftLid")}
          disabled={open}
          onClick={() => {
            if (sound) sfx.lift();
            haptic(12);
            afterTap(onOpen);
          }}
        >
          <CoverDish lid={lid} />
          <span className="cloche-hint">{label ?? ui("tapToReveal")}</span>
          <Tick />
        </button>
      )}
    </div>
  );
}

/** The dish on a cover: a plate, and the lid that comes off it (also on the big screen's covers). */
export function CoverDish({ lid }: { lid?: Ref<HTMLImageElement> }) {
  useEffect(() => warm(["saucer", "lid"]), []);
  return (
    <span className="cover-dish" aria-hidden="true">
      <img src={prop("saucer")} alt="" draggable={false} />
      <img ref={lid} src={prop("lid")} alt="" draggable={false} />
    </span>
  );
}
