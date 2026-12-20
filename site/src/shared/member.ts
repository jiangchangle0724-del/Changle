/**
 * Membership (docs/membership.md; Steve approved the plan 2026-11-26). Shared by the site, the
 * rooms server (worker/membership.ts) and, through the `Member` door, the tools' Workers.
 *
 * The free rule (Steve, 2026-12-12): every game and tool is free without limit; only AI features,
 * which cost money each time they run, are counted. Every account gets FREE_AI_A_DAY uses of them
 * a day (all AI features together; a new day starts at midnight in Vancouver), and a member or the
 * owner uses them without limit. 跟一单 shops are free as well (Steve, 2026-12-13). The first AI
 * feature, AI 出题 in 真心话大冒险, went live on 2026-12-20 when Steve put the key in Cloudflare.
 */
export const COUNTED = ["ai"] as const;
export type Counted = (typeof COUNTED)[number];
export const isCounted = (t: unknown): t is Counted => typeof t === "string" && (COUNTED as readonly string[]).includes(t);

/** free AI uses a day for an account that isn't a member */
export const FREE_AI_A_DAY = 3;
/** an AI feature that counts is out: the member page and your page show the free uses left today */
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
