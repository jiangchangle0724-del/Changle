import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useBackCloses } from "../router";
import { Button } from "./Button";
import { pageAgain } from "./footEdge";
import { labels } from "./labels";
import { tokenMs } from "./tokenTime";
import { useScreenAnchor } from "./screenAnchor";
import { lockScroll } from "./scrollLock";
import { useSheetDrag } from "./useSheetDrag";
import type { CSSProperties } from "react";
import type { SheetProps } from "./types";
import "./Sheet.css";

export function Sheet(props: SheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  // the phone's back button closes the sheet, and closing it any other way takes its entry off again
  useBackCloses(props.open, props.onClose, props.history ?? true);
  const shown = useRef(props.open);
  shown.current = props.open;
  const onClose = useRef(props.onClose);
  onClose.current = props.onClose;
  // a sheet on its way out (still fading) can't be closed a second time: Esc and the backdrop still work during the exit
  const close = useRef(() => {
    if (shown.current) onClose.current();
  });
  /** when it came up: the second tap of a double tap on what opened it lands on the page behind, and isn't "close" */
  const upSince = useRef(0);
  const restore = useRef<(() => void) | null>(null);
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (!props.open) {
      if (!node.open) return;
      node.classList.remove("ui-sheet-up");
      node.classList.add("ui-sheet-leaving");
      // (the build writes 150ms as .15s: read as a number of milliseconds, the sheet shut at once)
      const timer = window.setTimeout(() => node.close(), tokenMs("--dur-exit", node));
      return () => window.clearTimeout(timer);
    }
    if (!restore.current) {
      const opener = document.activeElement as HTMLElement | null;
      const unlock = lockScroll();
      restore.current = () => {
        unlock();
        pageAgain();
        if (opener?.isConnected) opener.focus();
        restore.current = null;
      };
    }
    // (opened again while it was leaving: what a throw left on it comes off too, as when it closes)
    if (node.classList.contains("ui-sheet-leaving")) node.dispatchEvent(new Event("close"));
    node.classList.remove("ui-sheet-leaving", "ui-sheet-up");
    if (!node.open) node.showModal();
    upSince.current = performance.now();
    // Once it's up it stands there by itself, no animation left on it; and if it isn't on the screen then, whatever
    // the reason, it goes to the foot of it the plain way. (林波舞 on Steve's iPhone, 2026-12-22: the page dimmed, no
    // sheet, and nothing to press: a dialog keeps every finger off the page under it.)
    const up = window.setTimeout(() => {
      if (!node.open || node.classList.contains("ui-sheet-leaving")) return;
      node.classList.add("ui-sheet-up");
      const r = node.getBoundingClientRect();
      if (r.height > 0 && r.top < window.innerHeight - 40 && r.bottom > 40 && r.left < window.innerWidth - 40 && r.right > 40) return;
      for (const own of ["position", "inset", "translate", "transform", "--screen-h"]) node.style.removeProperty(own);
    }, tokenMs("--dur-enter", node) + 60);
    // (it hands the focus to its first button, the handle, and Safari draws a white line round that even
    // when it was a finger that opened it: the sheet itself takes it. A field that asked for it keeps it)
    if (document.activeElement?.classList.contains("ui-sheet-handle")) node.focus({ preventScroll: true });
    return () => window.clearTimeout(up);
  }, [props.open]);
  // on an iPhone, and on Android over its keyboard, stood on the bottom of the screen by its own numbers (ui/screenAnchor)
  useScreenAnchor(dialog, props.open, true);
  // it follows the finger: dragged down, thrown away, sprung back (ui/sheetdrag)
  useSheetDrag(true, () => {
    const node = dialog.current;
    return node && {
      sheet: node,
      handle: ".ui-sheet-handle",
      dim: { on: node, pseudo: "::backdrop", frames: [{ opacity: 1 }, { opacity: 0 }] },
      live: () => node.open && !node.classList.contains("ui-sheet-leaving"),
      close: () => close.current(),
    };
  });
  useEffect(() => {
    const node = dialog.current;
    return () => {
      node?.close();
      restore.current?.();
    };
  }, []);
  return createPortal(
    <dialog
      ref={dialog}
      tabIndex={-1}
      className={`ui-sheet${props.category ? ` ui-category-${props.category}` : ""}`}
      style={props.gel ? ({ "--gel": props.gel } as CSSProperties) : undefined}
      aria-modal="true"
      aria-labelledby={props.title !== undefined ? titleId : undefined}
      aria-label={props.label}
      onClose={() => {
        if (!dialog.current?.open) restore.current?.();
      }}
      onCancel={(event) => {
        event.preventDefault();
        close.current();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const targets = Array.from(
          event.currentTarget.querySelectorAll<HTMLElement>(
            "button, input, select, textarea, a[href], [tabindex]",
          ),
        ).filter(
          (node) =>
            node.tabIndex >= 0 &&
            !node.matches(":disabled") &&
            node.getClientRects().length > 0,
        );
        const first = targets[0];
        const last = targets[targets.length - 1];
        if (event.shiftKey && (document.activeElement === first || document.activeElement === event.currentTarget)) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && performance.now() - upSince.current > 600) {
          const r = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < r.left ||
            event.clientX > r.right ||
            event.clientY < r.top ||
            event.clientY > r.bottom
          )
            close.current();
        }
      }}
    >
      {/* (first in it: a sheet's body leaves room for the home bar while it is the last) */}
      <i className="foot-edge" />
      <button
        className="ui-sheet-handle"
        type="button"
        aria-label={labels.close[props.lang]}
        onClick={() => close.current()}
      >
        <span />
      </button>
      <div className="ui-sheet-heading">
        {props.title !== undefined && <h2 id={titleId}>{props.title}</h2>}
        <Button
          tone="icon"
          icon={X}
          label={labels.close[props.lang]}
          onClick={() => close.current()}
        />
      </div>
      <div className="ui-sheet-body" tabIndex={0}>
        {props.children}
      </div>
      {props.footer && <div className="ui-sheet-footer">{props.footer}</div>}
    </dialog>,
    document.body,
  );
}
