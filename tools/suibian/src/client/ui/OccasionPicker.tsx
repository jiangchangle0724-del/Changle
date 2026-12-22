// What the meal is for: a date, colleagues, a birthday, just me… It moves places a little on the list.
// Nine tiles, three by three (Steve, 2026-12-02: rows of two and three looked untidy).
import { OCCASIONS, OCCASION_IDS, type OccasionId } from "../../engine";
import { tx } from "../i18n";
import { OCCASION_ICON } from "./icons";

export function OccasionPicker({ value, onChange }: { value: OccasionId; onChange: (o: OccasionId) => void }) {
  return (
    <div class="occasions">
      {OCCASION_IDS.map((o) => {
        const [Icon, color] = OCCASION_ICON[o];
        return (
          <button class="occasion press" key={o} type="button" data-occasion={o} aria-pressed={value === o} onClick={() => onChange(o)}>
            <span class="tint" style={`--tint:${color}`}><Icon aria-hidden="true" /></span>
            <span>{tx(OCCASIONS[o])}</span>
          </button>
        );
      })}
    </div>
  );
}
