// 勋章 (T75; Steve, 2026-12-20: "对商家和用户也都要设置一些奖励机制和相关动画勋章，比如已完成卫生认证，
// 已卖出1000刀，陈列了10个单品"): a shop's badges and a buyer's, each a seal in its own gel with its
// drawing on a paper disc. What earns each level is src/engine/badges.ts; the server counts it. A
// badge newly earned is cheered once on this phone: the seal pops in, light runs over it, and a
// burst of paper comes from it (none of the moving where motion isn't welcome).
import { useEffect, useRef, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { BUYER_NEEDS, SHOP_NEEDS, STARS_AT, type Badge, type BuyerBadgeId, type ShopBadgeId } from "../../engine/badges";
import { dollars } from "../../engine/money";
import { t, type Key } from "../i18n";
import { confetti } from "./confetti";
import { onBody } from "./onbody";
import { IconCheck, Sheet } from "./common";

export type BadgeKind = "shop" | "buyer";
/** A badge as a page has it: a shop's page for buyers has no numbers behind it (no `next`). */
export type BadgeView = Pick<Badge, "id" | "level" | "top"> & { next?: Badge["next"] };

interface Look {
  name: Key;
  /** its gel (tokens.css) */
  gel: string;
  drawing: ComponentChildren;
}

const SHOP_LOOKS: Record<ShopBadgeId, Look> = {
  health: {
    name: "bHealth",
    gel: "--gel-mint",
    drawing: (
      <>
        <path d="M12 3l7 3v5.5c0 4.2-2.9 7.9-7 9-4.1-1.1-7-4.8-7-9V6z" />
        <path d="M8.8 12.2l2.2 2.2 4.4-4.6" />
      </>
    ),
  },
  sales: {
    name: "bSales",
    gel: "--gel-amber",
    drawing: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M14.6 9.3c-.5-.9-1.5-1.4-2.6-1.4-1.5 0-2.6.8-2.6 1.9 0 2.7 5.3 1.4 5.3 4.3 0 1.1-1.2 1.9-2.7 1.9-1.2 0-2.3-.5-2.8-1.5M12 6.3v1.6m0 8.3v1.5" />
      </>
    ),
  },
  orders: {
    name: "bOrders",
    gel: "--gel-tangerine",
    drawing: (
      <>
        <path d="M7 3.5h10v17l-2.5-1.6-2.5 1.6-2.5-1.6L7 20.5z" />
        <path d="M10 8.5h4M10 12h4M10 15.5h2" />
      </>
    ),
  },
  visits: {
    name: "bVisits",
    gel: "--gel-jade",
    drawing: (
      <>
        <path d="M5 20.5V5.5l9-2v17" />
        <path d="M14 5.5h5v15M3 20.5h18" />
        <path d="M11 12v1.5" />
      </>
    ),
  },
  made: {
    name: "bMade",
    gel: "--gel-coral",
    drawing: (
      <>
        <path d="M4.5 13.5h15v6.5h-15zM6.5 13.5v-2.8h11v2.8" />
        <path d="M12 10.7V8M4.5 16.6c1.3 1 2.5 1 3.8 0 1.2-1 2.4-1 3.7 0s2.5 1 3.7 0c1.3-1 2.5-1 3.8 0" />
        <path d="M12 3.6c1.2 1.3 1.2 2.7 0 3-1.2-.3-1.2-1.7 0-3z" />
      </>
    ),
  },
  goods: {
    name: "bGoods",
    gel: "--gel-cyan",
    drawing: (
      <>
        <rect x="4" y="4" width="7" height="7" rx="1.5" />
        <rect x="13" y="4" width="7" height="7" rx="1.5" />
        <rect x="4" y="13" width="7" height="7" rx="1.5" />
        <rect x="13" y="13" width="7" height="7" rx="1.5" />
      </>
    ),
  },
  photos: {
    name: "bPhotos",
    gel: "--gel-orchid",
    drawing: (
      <>
        <rect x="3.5" y="5" width="17" height="14" rx="2" />
        <circle cx="9" cy="10" r="1.6" />
        <path d="M4 17l5-4.5 3.5 3 2.5-2 4.5 4" />
      </>
    ),
  },
  stars: { name: "bStars", gel: "--gel-lemon", drawing: <path d="M12 3.8l2.5 5.1 5.6.8-4 3.9 1 5.6-5.1-2.7-5.1 2.7 1-5.6-4-3.9 5.6-.8z" /> },
  quick: {
    name: "bQuick",
    gel: "--gel-aqua",
    drawing: (
      <>
        <circle cx="12" cy="13.6" r="7.2" />
        <path d="M12 13.6V9.4M12 13.6l2.7 1.7" />
        <path d="M9.6 3.2h4.8M12 3.2v3.2M17.4 7.6l1.5-1.5" />
      </>
    ),
  },
  regulars: {
    name: "bRegulars",
    gel: "--gel-rose",
    drawing: (
      <>
        <path d="M4 12a8 8 0 0 1 13.7-5.6L20 9" />
        <path d="M20 4v5h-5" />
        <path d="M20 12a8 8 0 0 1-13.7 5.6L4 15" />
        <path d="M4 20v-5h5" />
      </>
    ),
  },
  years: {
    name: "bYears",
    gel: "--gel-periwinkle",
    drawing: (
      <>
        <rect x="4" y="5.5" width="16" height="14.5" rx="2" />
        <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
        <path d="M9.5 15l2 1.8 3.5-3.6" />
      </>
    ),
  },
};

const BUYER_LOOKS: Record<BuyerBadgeId, Look> = {
  orders: {
    name: "bOrders",
    gel: "--gel-tangerine",
    drawing: (
      <>
        <path d="M5.5 8h13l-1 12h-11z" />
        <path d="M9 8a3 3 0 0 1 6 0" />
      </>
    ),
  },
  shops: {
    name: "bShops",
    gel: "--gel-aqua",
    drawing: (
      <>
        <path d="M3.5 9.5L5.5 4h13l2 5.5" />
        <path d="M5 11.5V20h14v-8.5" />
        <path d="M3.5 9.5a2.8 2.6 0 0 0 5.6 0 2.9 2.6 0 0 0 5.8 0 2.8 2.6 0 0 0 5.6 0" />
        <path d="M10 20v-4.5h4V20" />
      </>
    ),
  },
  reviews: {
    name: "bReviews",
    gel: "--gel-lemon",
    drawing: (
      <>
        <path d="M4 5h16v11h-9l-5 4v-4H4z" />
        <path d="M12 7.6l.9 1.9 2 .3-1.4 1.4.3 2-1.8-.9-1.8.9.3-2-1.4-1.4 2-.3z" />
      </>
    ),
  },
  pictures: {
    name: "bPictures",
    gel: "--gel-orchid",
    drawing: (
      <>
        <path d="M4 8h3.2l1.8-2.5h6L16.8 8H20v11H4z" />
        <circle cx="12" cy="13.2" r="3.3" />
      </>
    ),
  },
  invites: {
    name: "bInvites",
    gel: "--gel-rose",
    drawing: (
      <>
        <rect x="4" y="10" width="16" height="10" rx="1.5" />
        <path d="M3 7h18v3H3zM12 7v13" />
        <path d="M12 7c-1.6-2.8-5-3.2-5-1.3C7 7 9.6 7 12 7c2.4 0 5 0 5-1.3 0-1.9-3.4-1.5-5 1.3z" />
      </>
    ),
  },
  early: {
    name: "bEarly",
    gel: "--gel-lime",
    drawing: (
      <>
        <path d="M12 20.5v-8" />
        <path d="M12 12.5c0-4.1 3-7 7.2-7 0 4.1-3 7-7.2 7z" />
        <path d="M12 14.5c0-3.1-2.2-5.4-5.4-5.4 0 3.1 2.2 5.4 5.4 5.4z" />
      </>
    ),
  },
};

const lookOf = (kind: BadgeKind, id: string): Look => (kind === "shop" ? SHOP_LOOKS[id as ShopBadgeId] : BUYER_LOOKS[id as BuyerBadgeId]);

/** "$1,000": whole dollars, as a badge says them. */
const wholeDollars = (cents: number): string => dollars(Math.floor(cents / 100) * 100).replace(/\.00$/, "");

/** What a level says: "卖出 $1,000", "第一单"; none earned yet, the badge's name. */
export function levelLabel(kind: BadgeKind, id: string, level: number): string {
  const look = lookOf(kind, id);
  if (level <= 0) return t(look.name);
  if (kind === "shop") {
    if (id === "health") return t(level >= 2 ? "bHealth2" : "bHealth1");
    const need = SHOP_NEEDS[id as Exclude<ShopBadgeId, "health">][level - 1];
    if (id === "sales") return t("bSalesAt", { money: wholeDollars(need) });
    if (id === "orders") return need === 1 ? t("bFirstOrder") : t("bOrdersAt", { n: need });
    if (id === "visits") return need === 1 ? t("bFirstVisit") : t("bVisitsAt", { n: need });
    if (id === "made") return need === 1 ? t("bFirstMade") : t("bMadeAt", { n: need });
    if (id === "goods") return t("bGoodsAt", { n: need });
    if (id === "photos") return t("bPhotosAt", { n: need });
    if (id === "stars") return t("bStarsAt", { n: need, stars: STARS_AT });
    if (id === "quick") return t("bQuickAt", { n: need });
    if (id === "regulars") return t("bRegularsAt", { n: need });
    return need < 365 ? t("bMonthsAt", { n: Math.round(need / 30) }) : t("bYearsAt", { n: Math.round(need / 365) });
  }
  const need = BUYER_NEEDS[id as BuyerBadgeId][level - 1];
  if (id === "orders") return need === 1 ? t("bFirstOrder") : t("bOrdersAt", { n: need });
  if (id === "shops") return t("bShopsAt", { n: need });
  if (id === "reviews") return need === 1 ? t("bFirstReview") : t("bReviewsAt", { n: need });
  if (id === "pictures") return t("bPicturesAt", { n: need });
  if (id === "invites") return t("bInvitesAt", { n: need });
  return need === 1 ? t("bEarly") : t("bEarlyAt", { n: need });
}

/** How far to the next level, 0 to 1 (1 at the top; 0 where there's nothing to count). */
function shareOf(badge: BadgeView): number {
  if (badge.level >= badge.top) return 1;
  if (!badge.next) return 0;
  return Math.max(0, Math.min(1, badge.next.have / badge.next.need));
}

/** "230 / 1,000"-ish: what there is of what the next level asks, in its own units (none for the days a shop has been open). */
function haveText(kind: BadgeKind, badge: BadgeView): string | null {
  if (!badge.next || (kind === "shop" && badge.id === "years")) return null;
  const { have, need } = badge.next;
  return kind === "shop" && badge.id === "sales" ? `${wholeDollars(have)} / ${wholeDollars(need)}` : `${Math.min(have, need)} / ${need}`;
}

/** A seal's scalloped edge on a 64 grid: sixteen bumps round a circle. */
const SEAL = (() => {
  const point = (turn: number, radius: number) => `${(32 + Math.cos(turn * 2 * Math.PI) * radius).toFixed(2)} ${(32 + Math.sin(turn * 2 * Math.PI) * radius).toFixed(2)}`;
  const n = 16;
  let path = `M${point(0, 26)}`;
  for (let i = 0; i < n; i++) path += `Q${point((i + 0.5) / n, 30.6)} ${point((i + 1) / n, 26)}`;
  return `${path}Z`;
})();

/** A small seal with how many badges a shop has in its middle, on its card on home (T77: the bare seal read as a dot). */
export const CountSeal = ({ n }: { n: number }) => (
  <svg class="count-seal" width={24} height={24} viewBox="0 0 64 64" role="img" aria-label={t("homeBadges", { n })} focusable="false">
    <path class="count-seal-edge" d={SEAL} />
    <circle class="count-seal-disc" cx="32" cy="32" r="19" />
    <text class="count-seal-n" x="32" y="42" text-anchor="middle">
      {n}
    </text>
  </svg>
);

/** A badge's seal: in its gel once earned, paler before; with a ring for how far to the next level where it's asked for. */
export function Medal({ kind, badge, size = "md", ring = false, fresh = false }: { kind: BadgeKind; badge: BadgeView; size?: "xs" | "sm" | "md" | "lg"; ring?: boolean; fresh?: boolean }) {
  const look = lookOf(kind, badge.id);
  const share = shareOf(badge);
  return (
    <span
      class={`${size === "xs" ? "medal medal-xs" : size === "sm" ? "medal medal-sm" : size === "lg" ? "medal medal-lg" : "medal"}${badge.level > 0 ? " medal-on" : ""}${fresh ? " medal-fresh" : ""}`}
      style={{ "--medal": `var(${look.gel})` }}
      aria-hidden="true"
    >
      <svg class="medal-art" viewBox="0 0 64 64" focusable="false">
        {ring && <circle class="medal-track" cx="32" cy="32" r="30.5" />}
        {ring && share > 0 && <circle class="medal-progress" cx="32" cy="32" r="30.5" pathLength={1} style={{ strokeDasharray: `${share} 1` }} />}
        <path class="medal-seal" d={SEAL} />
        <circle class="medal-disc" cx="32" cy="32" r="17.5" />
        <g class="medal-drawing" transform="translate(20 20)">
          {look.drawing}
        </g>
      </svg>
      {fresh && <span class="medal-shine" />}
    </span>
  );
}

/** Its levels as dots: the ones reached filled. */
function Pips({ badge }: { badge: BadgeView }) {
  if (badge.top < 2) return null;
  return (
    <span class="medal-pips" aria-hidden="true">
      {Array.from({ length: badge.top }, (_, n) => (
        <span key={n} class={n < badge.level ? "medal-pip medal-pip-on" : "medal-pip"} />
      ))}
    </span>
  );
}

/**
 * Every badge, earned or not, each with how far to its next level; one tapped tells more (what each
 * level asks, `how` it's earned). A buyer's own, or a shop's for its own people.
 */
export function BadgeWall({ kind, badges, how }: { kind: BadgeKind; badges: readonly BadgeView[]; how: (badge: BadgeView) => string | null }) {
  const [open, setOpen] = useState<BadgeView | null>(null);
  return (
    <>
      <ul class="badge-wall">
        {badges.map((badge, at) => {
          const have = haveText(kind, badge);
          return (
            <li key={badge.id} style={{ "--at": Math.min(at, 8) }}>
              <button type="button" class="badge-cell" onClick={() => setOpen(badge)}>
                <Medal kind={kind} badge={badge} ring />
                <span class="badge-name">{levelLabel(kind, badge.id, badge.level)}</span>
                {have && <span class="badge-have">{have}</span>}
                <Pips badge={badge} />
              </button>
            </li>
          );
        })}
      </ul>
      {open && <BadgeSheet kind={kind} badge={open} how={how(open)} onClose={() => setOpen(null)} />}
    </>
  );
}

/** One badge, big: its level now, what the next asks and how far there is to go; each level with a tick once reached. */
export function BadgeSheet({ kind, badge, how, about, onClose }: { kind: BadgeKind; badge: BadgeView; how?: string | null; about?: string; onClose: () => void }) {
  const look = lookOf(kind, badge.id);
  const have = haveText(kind, badge);
  // (a shop's page for buyers says only what it has earned; its own people and a buyer see the way on)
  const full = badge.next !== undefined;
  // (on the body: over everything on the page, the tab bar along the bottom too)
  return onBody(
    <Sheet title={t(look.name)} onClose={onClose}>
      <div class="badge-detail">
        <Medal kind={kind} badge={badge} size="lg" ring={full} />
        <p class="badge-detail-level">{badge.level > 0 ? levelLabel(kind, badge.id, badge.level) : t("badgeNotYet")}</p>
        {about && <p class="badge-detail-about">{about}</p>}
        {full && badge.next && (
          <div class="badge-next">
            <span>{t("badgeNext", { label: levelLabel(kind, badge.id, badge.level + 1) })}</span>
            <span class="badge-bar" style={{ "--fill": shareOf(badge) }} />
            {have && <span class="hint">{have}</span>}
          </div>
        )}
        {full && badge.level >= badge.top && <p class="badge-top">{t("badgeTop")}</p>}
        {full && how && <p class="badge-detail-about">{how}</p>}
        {full && badge.top > 1 && (
          <ol class="badge-steps" aria-label={t("badgeLevels")}>
            {Array.from({ length: badge.top }, (_, n) => (
              <li key={n} class={n < badge.level ? "badge-step badge-step-on" : "badge-step"}>
                <span class="badge-step-mark">{n < badge.level && <IconCheck size={14} />}</span>
                {levelLabel(kind, badge.id, n + 1)}
              </li>
            ))}
          </ol>
        )}
      </div>
    </Sheet>,
  );
}

/** A buyer's way to each of their badges (a shop's are its own people's words: MyBadges.tsx). */
const BUYER_HOW: Record<BuyerBadgeId, Key> = {
  orders: "buyHowOrders",
  shops: "buyHowShops",
  reviews: "buyHowReviews",
  pictures: "buyHowPictures",
  invites: "buyHowInvites",
  early: "buyHowEarly",
};
export const buyerHow = (badge: BadgeView): string => t(BUYER_HOW[badge.id as BuyerBadgeId]);

/** 店铺勋章 on a shop's page: the first of the ones it has earned, overlapping, and how many; tapped, each with what it's for (nothing of the numbers). 卫生许可 has its own mark (HealthMark). */
export function BadgeStack({ badges }: { badges: readonly BadgeView[] }) {
  const [open, setOpen] = useState(false);
  const shown = badges.filter((badge) => badge.level > 0 && badge.id !== "health");
  if (!shown.length) return null;
  return (
    <>
      <button type="button" class="shop-chip" onClick={() => setOpen(true)}>
        <span class="badge-chip-seals">
          {shown.slice(0, 3).map((badge) => (
            <Medal key={badge.id} kind="shop" badge={badge} size="xs" />
          ))}
        </span>
        {t("homeBadges", { n: shown.length })}
      </button>
      {/* (on the body: the page's head is a layer of its own, under the row of parts and the cart) */}
      {open && onBody(
        <Sheet title={t("badgesShop")} onClose={() => setOpen(false)}>
          <ul class="badge-wall">
            {shown.map((badge, at) => (
              <li key={badge.id} style={{ "--at": Math.min(at, 8) }}>
                <span class="badge-cell">
                  <Medal kind="shop" badge={badge} />
                  <span class="badge-name">{levelLabel("shop", badge.id, badge.level)}</span>
                </span>
              </li>
            ))}
          </ul>
          <p class="hint">{t("badgeAboutShop")}</p>
        </Sheet>,
      )}
    </>
  );
}

/** 卫生许可 on a shop's page: 已登记, or 已核实 by Van Finds (`level` 0: permits, but no health permit among them); tapped, what that means and its permits (`children`). */
export function HealthMark({ level, children }: { level: number; children?: ComponentChildren }) {
  const [open, setOpen] = useState(false);
  const badge: BadgeView = { id: "health", level: Math.max(1, level), top: 2 };
  return (
    <>
      <button type="button" class={level >= 2 ? "shop-chip shop-chip-good" : "shop-chip"} onClick={() => setOpen(true)}>
        {level > 0 && <Medal kind="shop" badge={badge} size="xs" />}
        {t(level >= 2 ? "healthShort2" : level ? "healthShort1" : "permit")}
      </button>
      {open && onBody(
        <Sheet title={t(level > 0 ? "bHealth" : "permit")} onClose={() => setOpen(false)}>
          {level > 0 && (
            <div class="badge-detail">
              <Medal kind="shop" badge={badge} size="lg" />
              <p class="badge-detail-level">{levelLabel("shop", "health", level)}</p>
              <p class="badge-detail-about">{t(level >= 2 ? "badgeAboutHealth2" : "badgeAboutHealth1")}</p>
            </div>
          )}
          {children}
        </Sheet>,
      )}
    </>
  );
}

// ---------- the newly earned, cheered once on this phone ----------

const seenKey = (key: string) => `tuan.badges.${key}`;

/**
 * The badges with a level higher than this phone has seen for them (the highest ever seen counts:
 * one lost and won back isn't new). A script's browser, ours among them, has nothing to cheer.
 */
export function freshBadges(key: string, badges: readonly BadgeView[]): BadgeView[] {
  if (navigator.webdriver) return [];
  try {
    const seen = JSON.parse(localStorage.getItem(seenKey(key)) ?? "{}") as Record<string, unknown>;
    return badges.filter((badge) => badge.level > (typeof seen[badge.id] === "number" ? (seen[badge.id] as number) : 0));
  } catch {
    return [];
  }
}

/** Whether this phone has seen these badges before. */
export function badgesSeen(key: string): boolean {
  try {
    return localStorage.getItem(seenKey(key)) !== null;
  } catch {
    return true;
  }
}

/** These levels, seen on this phone (each the highest yet). */
export function seeBadges(key: string, badges: readonly BadgeView[]): void {
  try {
    const seen = JSON.parse(localStorage.getItem(seenKey(key)) ?? "{}") as Record<string, unknown>;
    const next = Object.fromEntries(badges.map((badge) => [badge.id, Math.max(badge.level, typeof seen[badge.id] === "number" ? (seen[badge.id] as number) : 0)]));
    localStorage.setItem(seenKey(key), JSON.stringify(next));
  } catch {
    // (no storage: nothing to keep)
  }
}

/** One cheer on the screen at a time: a second waits for the next visit. */
let cheering = false;
export function mayCheer(): boolean {
  if (cheering) return false;
  cheering = true;
  return true;
}

/** New badges: the first, big, popping in with light running over it and paper from it; the others small beside. */
export function BadgeCheer({ kind, fresh, line, onAll, onClose }: { kind: BadgeKind; fresh: readonly BadgeView[]; line?: string; onAll?: () => void; onClose: () => void }) {
  const art = useRef<HTMLSpanElement>(null);
  const lead = fresh[0];
  useEffect(() => {
    // once the seal has landed, the paper, from it (confetti.ts: none where motion isn't welcome)
    const timer = setTimeout(() => confetti(art.current), 380);
    return () => {
      clearTimeout(timer);
      cheering = false;
    };
  }, []);
  return onBody(
    <Sheet
      title={t("badgeNewTitle")}
      onClose={onClose}
      footer={
        <div class="row">
          {onAll && (
            <button type="button" class="btn btn-quiet" onClick={onAll}>
              {t("badgeSeeAll")}
            </button>
          )}
          <button type="button" class="btn btn-primary grow" onClick={onClose}>
            {t("badgeNewOk")}
          </button>
        </div>
      }
    >
      <div class="badge-cheer">
        <span class="badge-cheer-art" ref={art}>
          <Medal kind={kind} badge={lead} size="lg" fresh />
        </span>
        <p class="badge-cheer-big">{levelLabel(kind, lead.id, lead.level)}</p>
        {line && <p class="badge-cheer-line">{line}</p>}
        {fresh.length > 1 && (
          <>
            <p class="hint">{t("badgeNewMore", { n: fresh.length - 1 })}</p>
            <ul class="badge-cheer-more">
              {fresh.slice(1, 8).map((badge, at) => (
                <li key={badge.id} style={{ "--at": at }}>
                  <Medal kind={kind} badge={badge} size="sm" />
                  <span>{levelLabel(kind, badge.id, badge.level)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </Sheet>,
  );
}
