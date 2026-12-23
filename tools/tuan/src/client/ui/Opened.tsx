// 开好了 (T106, T108): the first save of a place's bookings, of what a shop makes to order, or of its shelf is the moment it
// opens. Said once, with what to do next, the one that brings people in first. At a shop still waiting for the site's
// owner, that it's ready, and opens with the shop.
import { useEffect, useRef } from "preact/hooks";
import { BASE } from "../../base";
import { t, type Key } from "../i18n";
import { Sheet } from "./common";
import { confetti } from "./confetti";
import { Step, type NextStep } from "./Step";

interface What {
  line: Key;
  /** none: it waits for the site's owner */
  steps: readonly NextStep[];
}

export const Opened = ({ title, onClose, ...what }: What & { title: Key; onClose: () => void }) => (
  <Sheet title={t(title)} onClose={onClose}>
    <OpenedWhat {...what} />
  </Sheet>
);

/** …and what's in it: the tick, a line, what to do next, a row each. (The shelf's editor ends with it, as a page.) `title`: said under the tick, where no sheet says it. */
export function OpenedWhat({ title, line, steps }: What & { title?: Key }) {
  const mark = useRef<HTMLSpanElement>(null);
  useEffect(() => confetti(mark.current), []);
  return (
    <div class="opened">
      <span class="apply-done-mark" ref={mark} aria-hidden="true">
        <svg width="44" height="44" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <path class="apply-done-tick" d="M13 25l7.5 7.5L35 17" />
        </svg>
      </span>
      {title && <h1 class="apply-title">{t(title)}</h1>}
      <p>{t(line)}</p>
      {steps.map((step, at) => (
        <Step key={step.name} step={step} next={at === 0} />
      ))}
      {!steps.length && (
        <a class="btn btn-primary btn-block" href={`${BASE}/my`}>
          {t("openedHome")}
        </a>
      )}
    </div>
  );
}
