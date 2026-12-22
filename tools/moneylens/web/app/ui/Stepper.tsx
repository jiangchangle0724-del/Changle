// An amount to set with the thumb: less, the amount itself (typed in as well), more. A press goes to the next round
// number; held, it keeps going until it is let go.
import type { Ref } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { nudged } from "../../../src/app/steps";
import { t } from "../i18n";

/** Held this long, a press starts to repeat, and then this often. */
const HOLD = 420, AGAIN = 90;

function Nudge({ label, d, act }: { label: string; d: string; act: () => void }) {
  const timer = useRef<number>();
  const repeated = useRef(false);
  const now = useRef(act);
  now.current = act;
  const stop = (): void => clearTimeout(timer.current);
  useEffect(() => stop, []);
  const again = (wait: number): void => {
    timer.current = window.setTimeout(() => { repeated.current = true; now.current(); again(AGAIN); }, wait);
  };
  return <button type="button" class="stepper-go" aria-label={label}
    onPointerDown={(e) => { if (e.button !== 0) return; repeated.current = false; stop(); again(HOLD); }}
    onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
    onClick={() => { stop(); if (!repeated.current) now.current(); repeated.current = false; }}>
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={d} /></svg>
  </button>;
}

export function Stepper({ id, field, value, currency, step, change, invalid, describedBy }: { id: string; field: Ref<HTMLInputElement>; value: string; currency: string; step: (amount: number, currency: string) => number; change: (value: string) => void; invalid: boolean; describedBy?: string }) {
  return <div class="stepper">
    <Nudge label={t("stepLess")} d="M6 12h12" act={() => change(nudged(value, -1, currency, step))} />
    <input id={id} ref={field} inputMode="decimal" autoComplete="off" value={value} maxLength={40} aria-invalid={invalid} aria-describedby={describedBy}
      onInput={(e) => change(e.currentTarget.value)} />
    <Nudge label={t("stepMore")} d="M12 6v12M6 12h12" act={() => change(nudged(value, 1, currency, step))} />
  </div>;
}
