import { useEffect, useRef } from "react";
import type { SheetParts } from "./sheetdrag";

// (a file of its own, so the home page's first download doesn't carry it: Home.tsx fetches it once the page is idle)
let here: typeof import("./sheetdrag") | null = null;
export const loadSheetDrag = () => import("./sheetdrag").then((m) => (here = m));

/** While `on`, the sheet follows the finger (ui/sheetdrag). `parts` is asked once the sheet is on the page. */
export function useSheetDrag(on: boolean, parts: () => SheetParts | null) {
  const latest = useRef(parts);
  latest.current = parts;
  useEffect(() => {
    if (!on) return;
    let gone = false;
    let letGo: (() => void) | undefined;
    const hold = ({ holdSheet }: typeof import("./sheetdrag")) => {
      const p = gone ? null : latest.current();
      if (p) letGo = holdSheet(p);
    };
    if (here) hold(here);
    else void loadSheetDrag().then(hold, () => {});
    return () => {
      gone = true;
      letGo?.();
    };
  }, [on]);
}
