// What people ask of a place beyond its food, where Google says: parking, a patio, dogs, the game on,
// live music, a way in for a wheelchair. A line asks for it (「好停车的火锅」), the places that have it come
// first and say so on their cards; one that says it hasn't goes down. What nothing we have tells (安静,
// 有包间) is CANT, in intent.ts. (2026-12-22: a search is billed by its dearest field, and these came
// with what it already asks for: nobody had looked.)
import type { ParkingId, Place, Text } from "./types";

/** In a sentence: 写明能停车的, "with parking". `tag`: on a card (parking has its kinds instead, PARKING). */
export const HAS = {
  parking: { zh: "能停车", en: "parking", tag: "Parking", said: /停车|泊车|车位|\bparking\b/ },
  patio: { zh: "有露台", en: "a patio", tag: "Patio", said: /露台|露天|户外|室外|天台|\bpatios?\b|\boutdoor (?:seat|din|eat)\w*|\brooftop\b/ },
  dogs: { zh: "能带狗", en: "room for dogs", tag: "Dogs OK", said: /带(?:着|上|只)?(?:我(?:家|的)?)?(?:小|大)?(?:狗|猫|宠物)|宠物友好|\b(?:dog|pet)s?[- ]friendly\b|\bwith (?:my|our|the|a) (?:dog|pup|puppy)\b|\bbring(?:ing)? (?:my|our|the|a) (?:dog|pup|puppy)\b/ },
  sports: { zh: "能看球", en: "the game on", tag: "Games on", said: /看(?:场|个)?(?:球|比赛|冰球|足球|世界杯|超级碗)|\bsports bars?\b|\bwatch(?:ing)? the (?:\w+ )?(?:game|match|hockey|playoffs)\b/ },
  music: { zh: "有现场音乐", en: "live music", tag: "Live music", said: /现场音乐|驻唱|乐队|\blive (?:music|band|jazz)\b/ },
  access: { zh: "轮椅能进", en: "wheelchair access", tag: "Wheelchair access", said: /轮椅|无障碍|\bwheelchair\b|\baccessible\b/ },
} satisfies Record<string, Text & { tag: string; said: RegExp }>;
export type HasId = keyof typeof HAS;
export const HAS_IDS = Object.keys(HAS) as HasId[];
export const isHas = (x: unknown): x is HasId => typeof x === "string" && Object.prototype.hasOwnProperty.call(HAS, x);

/** The kinds of parking, the easiest first: free and off the street, free on it, paid, a meter. */
export const PARKING: Record<ParkingId, Text & { ease: number }> = {
  freeLot: { zh: "免费停车场", en: "Free lot", ease: 1 },
  freeGarage: { zh: "免费车库", en: "Free garage", ease: 1 },
  freeStreet: { zh: "路边免费停", en: "Free street parking", ease: 0.8 },
  paidLot: { zh: "收费停车场", en: "Paid lot", ease: 0.6 },
  paidGarage: { zh: "收费车库", en: "Paid garage", ease: 0.6 },
  valet: { zh: "代客泊车", en: "Valet", ease: 0.6 },
  paidStreet: { zh: "路边收费停", en: "Metered street", ease: 0.3 },
};
/** What it has, the easiest first. */
export const parkingOf = (p: Place): ParkingId[] => (Object.keys(PARKING) as ParkingId[]).filter((k) => p.traits?.parking?.includes(k));

/** Does it have that: yes, no, or (undefined) Google doesn't say. */
export function has(p: Place, id: HasId): boolean | undefined {
  const t = p.traits;
  if (id === "parking") return t?.parking && t.parking.length > 0;
  return id === "patio" ? t?.outdoor : id === "music" ? t?.music : t?.[id];
}

/** Off for a place that says it hasn't what was asked for; one that doesn't say stays where it is. */
const HASNT = -0.6;
/** How far a place answers all that was asked for, in points for its score (pick.ts). */
export function hasPoints(p: Place, wanted: readonly HasId[] | undefined): number {
  let n = 0;
  for (const id of wanted ?? []) {
    const it = has(p, id);
    if (it) n += id === "parking" ? PARKING[parkingOf(p)[0]].ease : 1;
    else if (it === false) n += HASNT;
  }
  return n;
}
