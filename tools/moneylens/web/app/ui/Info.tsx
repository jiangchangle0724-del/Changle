import type { ComponentChildren } from "preact";
import { useId, useLayoutEffect, useRef, useState } from "preact/hooks";
import { t } from "../first-words";

/** Just one history step, with no numbers or names from the book. Going back
 * closes the sheet in place, without re-entering the screen or losing a draft. */
export function Info({ topic, title, children }: { topic: string; title: string; children: ComponentChildren }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const closing = useRef(false);
  const [open, setOpen] = useState(() => history.state?.info === topic);

  useLayoutEffect(() => {
    const here = history.state;
    function moved(event: PopStateEvent) {
      const next = event.state;
      if (next?.moneylens !== here?.moneylens || next?.moneylensDemo !== here?.moneylensDemo || next?.depth !== here?.depth) return;
      if (!open && next?.info !== topic) return;
      // Only the explanation changed. Letting App or Demo navigate again would
      // restore the old scroll position and reset the selected account.
      event.stopImmediatePropagation();
      closing.current = false;
      setOpen(next?.info === topic);
    }
    window.addEventListener("popstate", moved, true);
    return () => window.removeEventListener("popstate", moved, true);
  }, [open, topic]);

  function show() {
    try { history.pushState({ ...history.state, info: topic }, ""); }
    catch { /* Safari may rate-limit state changes. The button and Escape still work. */ }
    setOpen(true);
  }
  function close() {
    if (closing.current) return;
    if (history.state?.info !== topic) return setOpen(false);
    closing.current = true;
    history.back();
  }

  useLayoutEffect(() => {
    if (!open) return;
    const sheet = dialog.current!;
    sheet.showModal();
    let detach: (() => void) | undefined;
    // A cold download mustn't replay the entrance once the sheet is on screen.
    if (matchMedia("(max-width: 899px)").matches) {
      let enter = true;
      requestAnimationFrame(() => { enter = false; });
      void import("./sheet").then(({ attachSheet }) => {
        if (sheet.open) detach = attachSheet(sheet, close, enter);
      }).catch(() => { /* A native dialog still works offline. */ });
    }
    return () => {
      detach?.();
      sheet.close();
      button.current?.focus({ preventScroll: true });
    };
  }, [open]);

  return <>
    <button type="button" class="info-button" ref={button} onClick={show} aria-label={t("infoAbout", { title })}
      aria-expanded={open} aria-haspopup="dialog" aria-controls={open ? id : undefined}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false">
        <circle cx="12" cy="12" r="9.5" /><path d="M12 7.5v.1M12 11.5v5" />
      </svg>
    </button>
    {open && <dialog id={id} ref={dialog} class="info-sheet" aria-labelledby={id + "-title"} aria-describedby={id + "-words"}
      onCancel={(e) => { e.preventDefault(); close(); }} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div class="panel">
        <strong id={id + "-title"} class="sub">{title}</strong>
        {/* (words, or a few lines of figures: C77's breakdown) */}
        {typeof children === "string" ? <p id={id + "-words"}>{children}</p> : <div id={id + "-words"} class="info-body">{children}</div>}
        <button type="button" class="btn btn-block btn-quiet" onClick={close}>{t("infoClose")}</button>
      </div>
    </dialog>}
  </>;
}
