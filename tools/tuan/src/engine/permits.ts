import type { ShopKind } from "./types";

export const PERMITS = ["health", "market", "foodsafe", "sfc", "farmgate", "smalllot", "bees", "organic", "business", "cosmetic", "other"] as const;
export type Permit = (typeof PERMITS)[number];
export const PERMIT_GROUPS = {
  food: ["health", "market", "foodsafe", "sfc"],
  farm: ["farmgate", "smalllot", "bees", "organic"],
  other: ["business", "cosmetic", "other"],
} as const satisfies Record<string, readonly Permit[]>;

/** Presentation only. The submitted kinds and their validation are independent of shop type. */
export function permitChoices(kind: ShopKind, chosen: readonly Permit[]) {
  const group = kind === "kitchen" || kind === "bakery" ? "food" : kind === "farm" ? "farm" : "other";
  const primary: readonly Permit[] = PERMIT_GROUPS[group];
  const rest = PERMITS.filter(permit => !primary.includes(permit));
  return {
    group,
    visible: [...primary, ...rest.filter(permit => chosen.includes(permit))],
    more: rest.filter(permit => !chosen.includes(permit)),
  };
}

export interface Permits {
  kinds: Permit[];
  /** When the merchant last vouched for these details, or 0 for never. */
  at: number;
}

export function readPermitKinds(input: unknown): Permit[] | null {
  if (!Array.isArray(input) || input.some((kind) => !PERMITS.includes(kind))) return null;
  return PERMITS.filter((kind) => input.includes(kind));
}

/** Only a change to the details needs a fresh statement. Old forms can omit the kinds. */
export function readPermits(input: unknown, numbers: string, previous: { permit: string; permits?: Permits }, vouch: unknown, now: number): Permits | "bad" | "vouch" {
  const old = previous.permits ?? { kinds: [], at: 0 };
  const kinds = input === undefined ? old.kinds : readPermitKinds(input);
  if (!kinds) return "bad";
  if (numbers === previous.permit && kinds.length === old.kinds.length && kinds.every((kind, i) => kind === old.kinds[i])) return old;
  if (!kinds.length && !numbers) return { kinds: [], at: 0 };
  return vouch === true ? { kinds, at: now } : "vouch";
}
