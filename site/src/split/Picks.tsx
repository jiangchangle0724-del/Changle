/**
 * A list to tick, on a sheet: transfers mostly, each row a tap wherever it is touched, its ring at the start. What was
 * brought from another ledger and who has paid their part of it (Carry.tsx, CarriedSheet), what to bring (CarrySheet), whom
 * somebody pays for too, or who pays for somebody (Cover.tsx).
 */
import { Circle, CircleCheck } from "lucide-react";
import type { ReactNode } from "react";
import { Tick } from "./parts";

export function Picks({ label, one, children }: { label: string; /** only one of them at a time */ one?: boolean; children: ReactNode }) {
  return (
    <ul className="split-picks" role={one ? "radiogroup" : undefined} aria-label={label}>
      {children}
    </ul>
  );
}

export function Pick({ on, said, line, small, amount, way, tone, face, one, fresh, under, onTap }: {
  /** ticked */
  on: boolean;
  /** what tapping it does, for a screen reader (the row's own words when there is nothing to say) */
  said?: string;
  line: ReactNode;
  small?: ReactNode;
  amount?: string;
  /** the colour of what is owed to you, or of what you owe */
  way?: string;
  /** whose colour its ring has while it isn't ticked (people.ts, tonesOf) */
  tone?: number;
  face?: ReactNode;
  one?: boolean;
  /** ticked a moment ago: it comes in with a little give */
  fresh?: boolean;
  /** something to answer or pick under the row, no part of its tap */
  under?: ReactNode;
  /** none: it only says so */
  onTap?: () => void;
}) {
  const inside = (
    <>
      <span className={`split-pick-ring${on ? ` is-on${fresh ? " is-fresh" : ""}` : tone === undefined ? "" : ` is-tone-${tone}`}`} aria-hidden="true">
        {on ? <CircleCheck /> : <Circle />}
      </span>
      {face}
      <span className="split-pick-text">
        <strong>{line}</strong>
        {small && <small>{small}</small>}
      </span>
      {amount && <span className={`split-pick-amount${way ? ` ${way}` : ""}`}>{amount}</span>}
    </>
  );
  return (
    <li role={one ? "presentation" : undefined}>
      {onTap ? (
        <button type="button" className="split-pick" role={one ? "radio" : undefined} aria-checked={one ? on : undefined} aria-pressed={one ? undefined : on} aria-label={said} onClick={onTap}>
          {inside}
          <Tick />
        </button>
      ) : (
        <div className="split-pick">{inside}</div>
      )}
      {under}
    </li>
  );
}
