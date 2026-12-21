// 勋章 (T75; Steve, 2026-12-20: "对商家和用户也都要设置一些奖励机制和相关动画勋章，比如已完成卫生认证，已卖出1000刀，
// 陈列了10个单品"; 卫生许可 on the shop's card and page; a shop with more badges comes first on home).
// A badge has levels; each is reached by what the shop or the buyer has done. Nothing here is stored: the facts are
// read when a page is asked for, so a badge can't be out of date or bought.
import type { Permits } from "./permits";

export const SHOP_BADGES = ["health", "sales", "orders", "goods", "photos", "stars", "regulars", "years"] as const;
export type ShopBadgeId = (typeof SHOP_BADGES)[number];
export const BUYER_BADGES = ["orders", "shops", "reviews", "pictures", "invites", "early"] as const;
export type BuyerBadgeId = (typeof BUYER_BADGES)[number];

/** A badge as a page shows it: its level now (0: not yet), its levels, and what the next one needs and what there is (null at the top, or nothing to count). */
export interface Badge<Id extends string = string> {
  id: Id;
  level: number;
  top: number;
  next: { need: number; have: number } | null;
}

/** 卫生许可: the permits that come from health and food safety rules (src/engine/permits.ts). */
export const HEALTH_PERMITS = ["health", "foodsafe", "sfc", "market"] as const;

/** What a shop has done, as its badges count it. */
export interface ShopFacts {
  /** 卫生许可: 0 none, 1 registered (the merchant's word, vouched for), 2 checked by the site's owner as they stand */
  health: 0 | 1 | 2;
  /** cents of goods handed over (what they came to, less deals and what was given back; no taxes or tips) */
  sales: number;
  /** orders handed over */
  orders: number;
  /** goods listed now (taking orders), by name; and how many of them have a picture */
  goods: number;
  pictured: number;
  /** its stars added up, or null (too few reviews); and how many reviews */
  stars: number | null;
  reviews: number;
  /** buyers with two orders or more */
  regulars: number;
  /** days since it opened */
  days: number;
}

/**
 * What each level asks (the first level's first): sales in cents, years in days; 好评 in reviews
 * (STARS_AT stars or more), 图文俱全 in goods listed (every one with a picture). 卫生许可 has two
 * levels: registered, checked.
 */
export const SHOP_NEEDS: Record<Exclude<ShopBadgeId, "health">, readonly number[]> = {
  sales: [100_000, 500_000, 1_000_000, 5_000_000],
  orders: [1, 50, 200, 1000],
  goods: [10, 30, 100],
  photos: [5, 20],
  stars: [10, 50],
  regulars: [10, 50, 200],
  years: [90, 365, 730],
};
/** 好评: at least these stars, from at least as many reviews as each level asks. */
export const STARS_AT = 4.8;

export interface BuyerFacts {
  /** orders placed (not cancelled), at real shops */
  orders: number;
  /** shops ordered from */
  shops: number;
  reviews: number;
  /** reviews with pictures */
  pictures: number;
  /** friends who ordered from this phone's link (拼单, src/engine/invite.ts) */
  invites: number;
  /** shops ordered from in their first 30 days (尝鲜) */
  early: number;
}

/** What each level of a buyer's badges asks (尝鲜: shops ordered from in their first 30 days). */
export const BUYER_NEEDS: Record<BuyerBadgeId, readonly number[]> = {
  orders: [1, 5, 20, 50],
  shops: [3, 10, 25],
  reviews: [1, 10, 30],
  pictures: [1, 5, 20],
  invites: [1, 5, 20],
  early: [1, 5],
};

/** A badge reached by a count. */
function counted<Id extends string>(id: Id, tiers: readonly number[], have: number): Badge<Id> {
  const level = tiers.filter((need) => have >= need).length;
  return { id, level, top: tiers.length, next: level < tiers.length ? { need: tiers[level], have } : null };
}

/**
 * 卫生许可 as the shop's permits and the owner's check say: registered once a health permit is ticked
 * and its number written (and vouched for: src/engine/permits.ts); checked while the details are the
 * ones the owner checked. `checked` is the time of the statement on those details: any change to
 * them is a new statement.
 */
export function healthOf(permits: Permits | undefined, numbers: string, checked: number | null): 0 | 1 | 2 {
  if (!numbers.trim() || !permits?.kinds.some((kind) => (HEALTH_PERMITS as readonly string[]).includes(kind))) return 0;
  return checked !== null && checked === permits.at ? 2 : 1;
}

export function shopBadges(facts: ShopFacts): Badge<ShopBadgeId>[] {
  const starsOk = facts.stars !== null && facts.stars >= STARS_AT;
  const stars = SHOP_NEEDS.stars.filter((need) => starsOk && facts.reviews >= need).length;
  const allPictured = facts.goods > 0 && facts.pictured >= facts.goods;
  const photos = SHOP_NEEDS.photos.filter((need) => allPictured && facts.goods >= need).length;
  const top = (id: keyof typeof SHOP_NEEDS) => SHOP_NEEDS[id].length;
  return [
    { id: "health", level: facts.health, top: 2, next: null },
    counted("sales", SHOP_NEEDS.sales, facts.sales),
    counted("orders", SHOP_NEEDS.orders, facts.orders),
    counted("goods", SHOP_NEEDS.goods, facts.goods),
    // (the next: as many goods, every one with a picture: what it has pictured of them)
    { id: "photos", level: photos, top: top("photos"), next: photos < top("photos") ? { need: Math.max(SHOP_NEEDS.photos[photos], facts.goods), have: Math.min(facts.pictured, facts.goods) } : null },
    // (the next while its stars are high enough, or still too few reviews to say: the reviews)
    { id: "stars", level: stars, top: top("stars"), next: stars < top("stars") && (starsOk || facts.stars === null) ? { need: SHOP_NEEDS.stars[stars], have: facts.reviews } : null },
    counted("regulars", SHOP_NEEDS.regulars, facts.regulars),
    counted("years", SHOP_NEEDS.years, facts.days),
  ];
}

export function buyerBadges(facts: BuyerFacts): Badge<BuyerBadgeId>[] {
  return BUYER_BADGES.map((id) => counted(id, BUYER_NEEDS[id], facts[id]));
}

/** 首页排序: a shop with more badges (each level counts) comes first. */
export const badgeScore = (badges: readonly Badge[]): number => badges.reduce((sum, badge) => sum + badge.level, 0);
