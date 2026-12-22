/**
 * Membership (docs/membership.md; Steve approved the plan 2026-11-26). Shared by the site, the
 * rooms server (worker/membership.ts) and, through the `Member` door, the tools' Workers.
 *
 * The rule: every game and tool is free without limit (Steve, 2026-12-12), and what an AI does, which
 * costs money each time it runs, is the members' ("所有AI 做的都是VIP才有的功能", Steve, 2026-12-22): a
 * member or the owner uses it without limit, anyone else sees that it's there and the way to
 * membership (src/member/MembersAi.tsx). From 2026-12-12 to 12-22 every account had three free uses a
 * day; the counting is still here (FREE_AI_A_DAY), should a day of free ones ever be wanted again.
 * 跟一单 shops are free as well (Steve, 2026-12-13).
 */
export const COUNTED = ["ai"] as const;
export type Counted = (typeof COUNTED)[number];
export const isCounted = (t: unknown): t is Counted => typeof t === "string" && (COUNTED as readonly string[]).includes(t);

/** free AI uses a day for an account that isn't a member: none since 2026-12-22 */
export const FREE_AI_A_DAY: number = 0;
/** an AI feature is out: the member page and your page say what membership brings */
export const AI_LIVE = true;
/** lifetime memberships ever sold */
export const LIFE_SLOTS = 5;
/** Canadian dollars */
export const PRICES = { month: 5.2, year: 52, life: 520 } as const;

/** month / year: paid and renewing (Stripe, step 2); life: paid once; gift: given by the owner, for a set time */
export type Tier = "month" | "year" | "life" | "gift";
/** `until`: when it ends (ms); null for a lifetime one */
export type Membership = { tier: Tier; until: number | null; since: number };
/** what an account has: a membership or not, whether it's the owner's, and its free uses left today */
export type Standing = { member: Membership | null; master: boolean; left: Record<Counted, number> };
/** one use asked for: `ok` = go ahead (and it was counted, unless a member's); `left` = free uses left today after it (null for a member) */
export type UseResult = { ok: boolean; member: boolean; left: number | null };
