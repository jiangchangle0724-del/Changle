// When, where from, how far and what for, as a row of small capsules that say what's chosen (现在 ·
// 市中心 · 走路 20 分钟 · 随便吃吃). A tap on one brings up a sheet with only that question. The home page
// used to ask all four in a page and a half of buttons; nobody has to answer any of them now
// (2026-12-21, 简单到小学生都会用).
import { Car, Clock, Footprints, Globe, LocateFixed, MapPin, type LucideIcon } from "lucide-preact";
import type { ComponentChildren } from "preact";
import { useRef, useState } from "preact/hooks";
import { AREA_GROUPS, NEIGHBOURHOODS, OCCASIONS, RANGES, type AreaGroup, type OccasionId, type RangeId } from "../../engine";
import { hoodShort, t, tx } from "../i18n";
import { whenLabel } from "../when";
import { Message } from "./common";
import { OCCASION_ICON } from "./icons";
import { OccasionPicker } from "./OccasionPicker";
import { RangePicker } from "./RangePicker";
import { Sheet } from "./Sheet";
import { WhenPicker } from "./WhenPicker";
import type { Where } from "./Where";

/**
 * One capsule: a button when it can be changed, plain words when it can't. `ask` is the question it
 * answers, read out before it ("什么时候吃 现在"); `full` is the answer in full where the capsule shortens it.
 */
export function Wish({ icon: Icon, say, ask, label, full = label, onClick }: { icon: LucideIcon; say: string; ask: string; label: string; full?: string; onClick?: () => void }) {
  const inside = <><Icon aria-hidden="true" /><span>{label}</span></>;
  return onClick ? (
    <button type="button" class="wish press" data-say={say} aria-label={`${ask} ${full}`} onClick={onClick}>{inside}</button>
  ) : (
    <span class="wish" data-say={say}>{inside}</span>
  );
}

export const rangeIcon = (r: RangeId): LucideIcon => ({ walk: Footprints, drive: Car, any: Globe, area: MapPin })[RANGES[r].mode];

/** "20 分钟": the icon beside it says on foot or by car. In an area it's that area ("列治文"). */
export const rangeShort = (r: RangeId, area?: string | null) => (RANGES[r].minutes ? t("minutesN", { n: RANGES[r].minutes! }) : r === "area" ? (area ? hoodShort(area) : t("rangeArea")) : tx(RANGES[r]));

type Open = "when" | "where" | "range" | "occasion" | null;

export function Wishes(p: {
  at: number | null;
  /** Missing: how far is asked somewhere else on the page. */
  range?: RangeId;
  /** The area the table eats in or starts from, where that can't be changed any more. */
  area?: string | null;
  occasion: OccasionId;
  /** Where from: only the home page knows and asks. */
  where?: Where;
  /** Missing: this can't be changed here. */
  setAt?: (at: number | null) => void;
  setRange?: (r: RangeId) => void;
  setOccasion?: (o: OccasionId) => void;
  /** Something to say under "where from" (finding you, no position). */
  note?: { text: string; error: boolean } | null;
  children?: ComponentChildren;
}) {
  const [open, setOpen] = useState<Open>(null);
  const leave = useRef<(() => void) | null>(null);
  /** A choice made: the sheet goes down by itself. */
  const chosen = <T,>(set: ((v: T) => void) | undefined) => (v: T) => {
    set?.(v);
    leave.current?.();
  };
  const sheet = { close: () => setOpen(null), leave };
  const w = p.where;
  const area = w ? (w.hood === "gps" ? null : w.hood) : p.area;
  return (
    <div class="wishes">
      <Wish icon={Clock} say="when" ask={t("when")} label={whenLabel(p.at)} onClick={p.setAt && (() => setOpen("when"))} />
      {w && <Wish icon={MapPin} say="where" ask={t("where")} label={w.hood === "gps" ? t("nearMe") : hoodShort(w.hood)} onClick={() => setOpen("where")} />}
      {/* On the home page the capsule before it says which area, and an area is all of it: nothing to add. */}
      {p.range && !(w && p.range === "area") && <Wish icon={rangeIcon(p.range)} say="range" ask={t("range")} label={rangeShort(p.range, area)} full={p.range === "area" && area ? hoodShort(area) : tx(RANGES[p.range])} onClick={p.setRange && (() => setOpen("range"))} />}
      <Wish icon={OCCASION_ICON[p.occasion][0]} say="occasion" ask={t("occasion")} label={p.occasion === "casual" ? t("occShort_casual") : tx(OCCASIONS[p.occasion])} onClick={p.setOccasion && (() => setOpen("occasion"))} />
      {p.children}
      {open === "when" && p.setAt && (
        <Sheet title={t("when")} {...sheet}>
          <WhenPicker value={p.at} onChange={p.setAt} onPick={() => leave.current?.()} />
        </Sheet>
      )}
      {open === "where" && w && (
        <Sheet title={t("where")} class="where-sheet" {...sheet}>
          <button type="button" class="hood gps press" data-hood="gps" aria-pressed={w.hood === "gps"} onClick={() => w.pick("gps", () => leave.current?.())}>
            <LocateFixed aria-hidden="true" />{t("myLocation")}
          </button>
          {p.note && (p.note.error ? <Message error>{p.note.text}</Message> : <p class="muted small center">{p.note.text}</p>)}
          {(Object.keys(AREA_GROUPS) as AreaGroup[]).map((g) => (
            <section key={g} class="hood-group">
              <h3>{tx(AREA_GROUPS[g])}</h3>
              <div class="hoods" role="group" aria-label={tx(AREA_GROUPS[g])}>
                {NEIGHBOURHOODS.filter((n) => n.group === g).map((n) => (
                  <button key={n.en} type="button" class="hood press" data-hood={n.en} aria-pressed={w.hood === n.en} onClick={() => chosen(w.pick)(n.en)}>
                    {tx(n)}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </Sheet>
      )}
      {open === "range" && p.range && p.setRange && (
        <Sheet title={t("range")} {...sheet}>
          <RangePicker value={p.range} onChange={p.setRange} onPick={() => leave.current?.()} area={area} />
        </Sheet>
      )}
      {open === "occasion" && p.setOccasion && (
        <Sheet title={t("occasion")} {...sheet}>
          <OccasionPicker value={p.occasion} onChange={chosen(p.setOccasion)} />
        </Sheet>
      )}
    </div>
  );
}
