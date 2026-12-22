// "How far": all of an area when one was picked, or walk, drive or any distance, then the minutes. Used
// on the home page and by a host searching again.
import { Car, Footprints, Globe, MapPin, type LucideIcon } from "lucide-preact";
import { RANGES, RANGE_MODES, type RangeId, type RangeMode } from "../../engine";
import { hoodShort, t, tx, type Key } from "../i18n";
import { Btn, Segmented } from "./common";

const MODES: [RangeMode, Key, LucideIcon][] = [
  ["area", "rangeArea", MapPin],
  ["walk", "rangeWalk", Footprints],
  ["drive", "rangeDrive", Car],
  ["any", "rangeAny", Globe],
];
/** Switching tabs keeps a middle distance rather than the extremes. */
const DEFAULT: Record<RangeMode, RangeId> = { area: "area", walk: "walk15", drive: "drive15", any: "any" };

/** `area`: the area it starts from, if it's one (its English name). `onPick`: a distance was tapped (switching between walking and driving isn't a choice yet). */
export function RangePicker({ value, onChange, onPick, area }: { value: RangeId; onChange: (r: RangeId) => void; onPick?: () => void; area?: string | null }) {
  const mode = RANGES[value].mode;
  return (
    <div class="range">
      <Segmented
        class="tabs"
        label={t("range")}
        value={mode}
        onChange={(m) => onChange(DEFAULT[m])}
        options={MODES.filter(([m]) => m !== "area" || area).map(([m, label, Icon]) => ({ id: m, label: <><Icon aria-hidden="true" />{t(label)}</>, data: { "data-mode": m } }))}
      />
      {mode === "any" || mode === "area" ? (
        <>
          <p class="muted small center">{mode === "any" ? t("rangeAnyHint") : t("rangeAreaHint", { area: hoodShort(area ?? "") })}</p>
          {onPick && <Btn kind="primary" wide onClick={onPick}>{t("done")}</Btn>}
        </>
      ) : (
        <div class="minutes" role="group" aria-label={t(mode === "walk" ? "rangeWalk" : "rangeDrive")}>
          {RANGE_MODES[mode].map((r) => (
            <button class="minute press" key={r} type="button" aria-pressed={value === r} aria-label={tx(RANGES[r])} onClick={() => (onChange(r), onPick?.())}>
              <b>{RANGES[r].minutes}</b>{" "}
              {t("minutesUnit")}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
