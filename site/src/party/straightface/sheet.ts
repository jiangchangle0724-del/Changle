/**
 * A sheet (ui/Sheet) hands the focus to its first button, the handle at the top, and Safari draws a white
 * ring round that even when it was a finger that opened it. Here the sheet itself takes the focus: a screen
 * reader still starts at its title, Tab still goes round inside it, and there is no line across the top.
 * (Every sheet of the site has it on an iPhone: handed on in docs/briefs/straightface.md; when ui/Sheet does
 * this by itself, this file can go.)
 */
import { useEffect } from "react";

export function useCalmSheet(open: boolean) {
  useEffect(() => {
    const sheet = open ? document.querySelector<HTMLDialogElement>("dialog.ui-sheet[open]") : null;
    if (!sheet || !document.activeElement?.classList.contains("ui-sheet-handle")) return;
    sheet.tabIndex = -1;
    sheet.style.outline = "none";
    sheet.focus({ preventScroll: true });
  }, [open]);
}
