// What the meal is for: a date, colleagues, a birthday, just me… It moves places a little on the list.
// Nine tiles, three by three, the emoji over the words (Steve, 2026-12-02: rows of two and three looked untidy).
import { OCCASIONS, OCCASION_IDS, type OccasionId } from "../../engine";
import { tx } from "../i18n";

export function OccasionPicker({ value, onChange }: { value: OccasionId; onChange: (o: OccasionId) => void }) {
  return (
    <div class="seg occasions">
      {OCCASION_IDS.map((o) => (
        <button class="press" key={o} type="button" data-occasion={o} aria-pressed={value === o} onClick={() => onChange(o)}>
          <span class="emoji" aria-hidden="true">{OCCASIONS[o].emoji}</span>
          <span>{tx(OCCASIONS[o])}</span>
        </button>
      ))}
    </div>
  );
}
