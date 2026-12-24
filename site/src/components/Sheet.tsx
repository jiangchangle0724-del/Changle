import { X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { EASE, play } from "../lib/motion";
import { useBackCloses } from "../router";
import { useStore } from "../store";
import { pageAgain } from "../ui/footEdge";
import { useScreenAnchor } from "../ui/screenAnchor";
import { useSheetDrag } from "../ui/useSheetDrag";

/** Open sheets, bottom to top: Esc closes only the top one. */
const stack: number[] = [];
let sheetIds = 0;
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * A bottom sheet. It rises with a little weight, follows a finger down (ui/sheetdrag), and
 * stays mounted until its exit animation has finished. The phone's back button closes it.
 */
export function Sheet({
  open,
  onClose,
  title,
  label,
  children,
  gel,
  art,
  history = true,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  /** names the dialog for screen readers when it has no title */
  label?: string;
  children: ReactNode;
  /** the game color this sheet belongs to (primary buttons glow in it) */
  gel?: string;
  /** a picture standing on the sheet's top edge (a game's card): it rises and falls with the sheet */
  art?: ReactNode;
  /** false when the page's own address already stands for the sheet (a game's card at /g/<slug>) */
  history?: boolean;
}) {
  const { ui } = useStore();
  const titleId = useId();
  useBackCloses(open, onClose, history);
  const [id] = useState(() => ++sheetIds);
  // a closing sheet (its exit animation still running) can't be closed a second time
  const closeRef = useRef<() => void>(onClose);
  closeRef.current = () => open && onClose();
  const requestClose = () => closeRef.current();
  const [mounted, setMounted] = useState(open);
  const back = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const kept = useRef<ReactNode>(children);
  if (open) kept.current = children;
  const keptArt = useRef<ReactNode>(art);
  if (open) keptArt.current = art;

  // on an iPhone the backdrop covers the screen by its own numbers, not position: fixed, and a finger
  // on it doesn't scroll the page away underneath; on Android it does over the keyboard (ui/screenAnchor)
  useScreenAnchor(back, mounted, false, ".sheet-body");
  // (and once it has gone, the strip behind Safari's bar is the page's again)
  useEffect(() => (mounted ? pageAgain : undefined), [mounted]);

  // a finger drags it down from its top, or from anywhere on it that isn't scrolled down
  const shown = useRef(open);
  shown.current = open;
  useSheetDrag(mounted, () =>
    card.current &&
    back.current && {
      sheet: card.current,
      handle: ".sheet-grip",
      dim: { on: back.current, frames: [{ backgroundColor: getComputedStyle(back.current).backgroundColor }, { backgroundColor: "transparent" }] },
      live: () => shown.current,
      close: () => closeRef.current(),
    },
  );

  const exit = useRef<(Animation | null)[]>([]);
  useEffect(() => {
    if (open) {
      // opened again while it was still leaving: stop the exit (a cancelled exit doesn't unmount it)
      exit.current.forEach((a) => a?.cancel());
      exit.current = [];
      closing.current = false;
      setMounted(true);
    } else if (mounted && !closing.current) {
      closing.current = true;
      const done = () => {
        closing.current = false;
        setMounted(false);
      };
      const fade = play(back.current, [{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: "ease-in", fill: "forwards" });
      // thrown away, it is on its way out already, at the finger's speed; held there until it unmounts
      const drop = card.current?.classList.contains("sheet-flung") ? null : play(card.current, [{ transform: "none" }, { transform: "translateY(100%)" }], { duration: 280, easing: EASE.leave, fill: "forwards" });
      exit.current = [fade, drop];
      const last = drop ?? fade;
      if (last) last.onfinish = done;
      else done();
    }
  }, [open, mounted]);

  /** when it came up: the second tap of a double tap on what opened it lands on the page behind, and isn't "close" */
  const upSince = useRef(0);
  useLayoutEffect(() => {
    if (!mounted || !open || !card.current) return;
    upSince.current = performance.now();
    // (opened again while a throw was still carrying it out: what the drag left on it comes off, as when a dialog closes)
    card.current.dispatchEvent(new Event("close"));
    // a shared card is on the screen before the app is (scripts/cards.ts): this one takes its place as it stands
    if (document.getElementById("shell")) return;
    play(back.current, [{ opacity: 0 }, { opacity: 1 }], { duration: 250, easing: "ease-out" });
    play(card.current, [{ transform: "translateY(100%)" }, { transform: "none" }], { duration: 550, easing: EASE.settle });
  }, [mounted, open]);

  // (Esc closes by the latest onClose: an effect that depended on it re-ran on every render of the
  // page under the sheet, and moved this sheet to the top of the stack each time)
  useEffect(() => {
    if (!open) return;
    stack.push(id);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && stack[stack.length - 1] === id && closeRef.current();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      stack.splice(stack.indexOf(id), 1);
    };
  }, [open, id]);

  // with a keyboard or a screen reader: focus moves into the sheet as it opens, Tab goes round
  // inside it, and focus goes back to whatever opened it once it closes
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const node = card.current;
    if (!open || !mounted || !node) return;
    const at = document.activeElement as HTMLElement | null;
    if (node.contains(at)) return;
    if (!opener.current && at && at !== document.body) opener.current = at;
    node.focus({ preventScroll: true });
  }, [open, mounted]);
  useEffect(() => {
    if (open) return;
    const to = opener.current;
    opener.current = null;
    const at = document.activeElement;
    // only when focus would otherwise be lost (in the closing sheet, or nowhere)
    if (to?.isConnected && (!at || at === document.body || !!card.current?.contains(at))) to.focus({ preventScroll: true });
  }, [open]);
  const keepFocus = (e: React.KeyboardEvent) => {
    const node = card.current;
    if (e.key !== "Tab" || e.defaultPrevented || !node || !node.contains(e.target as Node)) return;
    const list = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.getClientRects().length > 0);
    if (!list.length) return e.preventDefault();
    const first = list[0];
    const last = list[list.length - 1];
    const at = document.activeElement;
    if (e.shiftKey && (at === first || at === node)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && at === last) {
      e.preventDefault();
      first.focus();
    }
  };

  if (!mounted) return null;
  return createPortal(
    // only a tap on the backdrop itself closes: taps inside the sheet go on to the page (links stay in-page)
    <div className="sheet-backdrop" ref={back} onClick={(e) => e.target === e.currentTarget && performance.now() - upSince.current > 600 && requestClose()}>
      <div
        ref={card}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : label}
        className="sheet"
        tabIndex={-1}
        onKeyDown={keepFocus}
        style={gel ? ({ ["--gel" as string]: gel } as React.CSSProperties) : undefined}
      >
        {open ? art : keptArt.current}
        <div className="sheet-grip">
          <div className="sheet-handle" aria-hidden="true" />
          <div className="sheet-head">
            {title ? (
              <h2 className="sheet-title" id={titleId}>
                {title}
              </h2>
            ) : (
              <span />
            )}
            <button className="icon-btn sheet-close" onClick={requestClose} aria-label={ui("close")}>
              <X size={20} />
            </button>
          </div>
        </div>
        <div className="sheet-body">{open ? children : kept.current}</div>
        <i className="foot-edge" />
      </div>
    </div>,
    document.body,
  );
}
