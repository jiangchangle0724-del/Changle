// A setting that's on or off: its name, a line on what it does, and a switch at the end of the row; the
// whole row is the target.
import type { ComponentChildren } from "preact";

export function Switch({ on, onChange, label, hint, disabled }: { on: boolean; onChange: (on: boolean) => void; label: ComponentChildren; hint?: ComponentChildren; disabled?: boolean }) {
  return (
    <label class={`switch-row${disabled ? " off" : ""}`}>
      <span>
        <b>{label}</b>
        {hint && <small>{hint}</small>}
      </span>
      <input type="checkbox" role="switch" class="switch" checked={on} disabled={disabled} onChange={(e) => onChange((e.target as HTMLInputElement).checked)} />
    </label>
  );
}
