// Only pickup places have structured areas. Neither hours nor delivery labels are a schedule or a map.
import { pickupDays, type Slot, type SlotDay } from "./slots";

/** `short`: as people here call it, where there's room for a word or two (home's tickets and cards). */
export const areas = [
  { id: "vancouver-west", zh: "温哥华西区", en: "Vancouver West", short: { zh: "温西", en: "Van West" } },
  { id: "vancouver-east", zh: "温哥华东区", en: "Vancouver East", short: { zh: "温东", en: "East Van" } },
  { id: "downtown", zh: "温哥华市中心", en: "Downtown", short: { zh: "市中心", en: "Downtown" } },
  { id: "burnaby", zh: "本拿比", en: "Burnaby" },
  { id: "richmond", zh: "列治文", en: "Richmond" },
  { id: "north-shore", zh: "北岸", en: "North Shore" },
  { id: "tri-cities", zh: "高贵林及三联市", en: "Coquitlam and Tri-Cities", short: { zh: "三联市", en: "Tri-Cities" } },
  { id: "surrey-delta", zh: "素里及三角洲", en: "Surrey and Delta", short: { zh: "素里一带", en: "Surrey area" } },
  { id: "langley", zh: "兰里", en: "Langley" },
  { id: "new-westminster", zh: "新西敏", en: "New Westminster", short: { zh: "新西敏", en: "New West" } },
  { id: "other", zh: "其他", en: "Other" },
] as const;

export const isArea = (value: unknown): value is string => areas.some(({ id }) => id === value);
/** As people call them, each once; one that isn't said is left out. */
export const calledAreas = (ids: readonly string[], lang: "zh" | "en"): string[] =>
  areas.filter((area) => area.id !== "other" && ids.includes(area.id)).map((area) => ("short" in area ? area.short : area)[lang]);

declare module "./types" {
  interface PickupPoint {
    area?: string;
  }
}

export interface PickupFilter {
  day?: string;
  area?: string;
  method?: "pickup" | "delivery";
}

/** Public directory data, one entry per orderable offer. Only the first free time each day is needed. */
export interface PickupWindow {
  shop: string;
  closesAt: number;
  areas: string[];
  delivery: boolean;
  times: Slot[] | null;
}

interface Availability {
  state: string;
  closesAt: number;
  inStock: boolean;
  points: readonly { area?: string }[];
  rules: readonly { kind: string }[];
  slots: readonly SlotDay[] | null;
}

export interface PickupMatch {
  closesAt: number;
  /** No plan: ask the shop. An exhausted plan never matches. */
  slot: Slot | null;
}

/** Choose from the same ordered list checkout uses, after checking the good and the way to get it. */
export function pickupMatch(source: Availability, filter: PickupFilter, now: number): PickupMatch | null {
  const { state, closesAt, inStock, points, rules, slots } = source;
  const { day, area, method } = filter;
  if (state !== "open" || now >= closesAt || !inStock) return null;
  if (day && !pickupDays(now).includes(day)) return null;
  const pickup = method !== "delivery" && points.some((point) => !area || (point.area || "other") === area);
  const delivery = method !== "pickup" && !area && rules.some((rule) => rule.kind === "area");
  if (!pickup && !delivery) return null;
  if (!slots) return { closesAt, slot: null };
  for (const entry of slots) {
    if (day && day !== entry.day) continue;
    const slot = entry.slots.find((time) => !time.full);
    if (slot) return { closesAt, slot };
  }
  return null;
}
