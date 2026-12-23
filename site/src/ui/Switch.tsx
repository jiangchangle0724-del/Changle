import type { ReactNode } from "react";
import { Tick } from "../lib/tick";
import "./Switch.css";

/** A setting that is on or off, with its name: it looks like what it does. The whole row is the target. */
export function Switch({ on, onChange, children, disabled, block }: { on: boolean; onChange: (on: boolean) => void; children: ReactNode; disabled?: boolean; /** the name on the left, the switch at the far right */ block?: boolean }) {
  return (
    <button type="button" className={block ? "ui-switch ui-switch-block" : "ui-switch"} aria-pressed={on} disabled={disabled} onClick={() => onChange(!on)}>
      <span>{children}</span>
      <i aria-hidden="true" />
      <Tick />
    </button>
  );
}
