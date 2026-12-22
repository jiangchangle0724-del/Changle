import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useBackCloses } from "../router";
import { Button } from "./Button";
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
  const restore = useRef<(() => void) | null>(null);
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (!props.open) {
      if (!node.open) return;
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
        if (opener?.isConnected) opener.focus();
        restore.current = null;
      };
    }
    // (opened again while it was leaving: what a throw left on it comes off too, as when it closes)
    if (node.classList.contains("ui-sheet-leaving")) node.dispatchEvent(new Event("close"));
    node.classList.remove("ui-sheet-leaving");
    if (!node.open) node.showModal();
    // The browser gives the focus to the first button, the handle, and Safari draws a ring round that even
    // when it was a finger that opened the sheet. The sheet itself has it instead: a screen reader starts at
    // its title, and Tab goes on from there
    if (document.activeElement?.classList.contains("ui-sheet-handle")) node.focus({ preventScroll: true });
  }, [props.open]);
  // on an iPhone, stood on the bottom of the screen by its own numbers (ui/screenAnchor)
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
        if (event.target === event.currentTarget) {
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
