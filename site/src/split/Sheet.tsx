/**
 * The site's sheet (ui/Sheet.tsx), as 两清 uses it: what is in one is drawn from the first time it opens. A ledger's page has
 * two dozen of them waiting, some six hundred elements nobody had asked to see, drawn as the page opened and gone over again
 * with every tap on it. Once one has been open it stays as it is, so what was typed in it is still there.
 */
import { useRef } from "react";
import { Sheet as SiteSheet } from "../ui/Sheet";
import type { SheetProps } from "../ui/types";

export function Sheet(props: SheetProps) {
  const met = useRef(false);
  if (props.open) met.current = true;
  return (
    <SiteSheet {...props} footer={met.current ? props.footer : undefined}>
      {met.current && props.children}
    </SiteSheet>
  );
}
