// Two controls of the screens that open later: where one stands among its steps, and a month or a year to choose.
import { t, type Key } from "../i18n";
import { IconCheck, useLang } from "./common";

/** A few steps and where a screen stands among them, a line each, filled up to this one (making a vault, importing). */
export function StepBar({ names, at, label }: { names: readonly Key[]; at: number; label: Key }) {
  useLang();
  return (
    <ol class="steps" aria-label={t(label)}>
      {names.map((name, i) => (
        <li key={name} class={`step${i < at ? " is-done" : i === at ? " is-now" : ""}`} aria-current={i === at ? "step" : undefined}>
          {i < at && <IconCheck />}
          <span>{t(name)}</span>
          {i < at && <span class="sr-only">{t("stepDone")}</span>}
        </li>
      ))}
    </ol>
  );
}

/**
 * A period, chosen from its list or stepped through one at a time: one joined control, the step back, the list, the
 * step on (the overview's month, the review's, the year report's year). `periods` in the list's own order; stepping
 * goes by time.
 */
export function PeriodPick({ id, label, value, periods, text, choose, before, after }: { id: string; label: Key; value: string; periods: readonly string[]; text: (period: string) => string; choose: (period: string) => void; before: Key; after: Key }) {
  const inOrder = [...periods].sort();
  const at = inOrder.indexOf(value);
  const earlier = at > 0 ? inOrder[at - 1] : undefined;
  const later = at >= 0 && at < inOrder.length - 1 ? inOrder[at + 1] : undefined;
  return (
    <div class="period">
      <button type="button" class="period-step" aria-label={t(before)} disabled={earlier === undefined} onClick={() => earlier !== undefined && choose(earlier)}>
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14.5 6 8.5 12l6 6" /></svg>
      </button>
      <label class="sr-only" for={id}>{t(label)}</label>
      <select id={id} value={value} onChange={(e) => choose(e.currentTarget.value)}>
        {periods.map((p) => <option key={p} value={p}>{text(p)}</option>)}
      </select>
      <button type="button" class="period-step" aria-label={t(after)} disabled={later === undefined} onClick={() => later !== undefined && choose(later)}>
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m9.5 6 6 6-6 6" /></svg>
      </button>
    </div>
  );
}
