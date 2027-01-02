// The parts every page of 跟一单 uses: the bar at the top, a sheet that rises from the bottom, a
// stepper, a button that copies, a line that comes and goes, and a few small drawings.
import { Fragment, type ComponentChildren } from "preact";
import { kept } from "../kept";
import { markPlace } from "../nav";
import { pushStep } from "../step";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { ShopCard, OrderPage } from "../../api";
import type { PayWay } from "../../engine/pay";
import type { Permit } from "../../engine/permits";
import { BASE } from "../../base";
import { dollars } from "../../engine/money";
import { dialled } from "../../engine/phone";
import type { Announcement } from "../../engine/announce";
import { backOn, isAway, type Away } from "../../engine/away";
import { onlyRepeats, type Color } from "../../engine/look";
import { dayWords } from "../../engine/slots";
import { priceUnit, quantity, weighed, type ShopKind, type Unit } from "../../engine/types";
import { copyText, goodsInCarts, hearCarts, photoUrl } from "../api";
import { underWay } from "../going";
import { seen } from "../pictures";
import { asWritten, getLang, onLang, said, setLang, showWritten, slotDayWords, t, translated, unitName, type Key } from "../i18n";
import { mealText, type MealLine } from "../../engine/meal";
import { GST_RATE, PST_RATE } from "../../engine/tax";

const KIND_WORDS: Record<ShopKind, Key> = { kitchen: "kindKitchen", bakery: "kindBakery", handmade: "kindHandmade", care: "kindCare", farm: "kindFarm", leader: "kindLeader", play: "kindPlay", salon: "kindSalon", other: "kindOther" };
/** What kind of shop it is, in words. */
export const kindWord = (kind: ShopKind): string => t(KIND_WORDS[kind] ?? "kindOther");

/** A shop's color (src/engine/look.ts) as the site's token it's lit with, and the ink that reads on it (paper on ink, night on every light). */
export const BRAND_TOKENS: Record<Color, string> = { amber: "--type-tool", coral: "--gel-coral", rose: "--gel-rose", jade: "--gel-jade", sky: "--gel-cyan", violet: "--gel-violet", ink: "--night" };
export const brandStyle = (color: Color): Record<string, string> => ({ "--brand": `var(${BRAND_TOKENS[color] ?? BRAND_TOKENS.amber})`, "--on-brand": color === "ink" ? "var(--color-paper)" : "var(--night)" });

/** Re-render when the language changes, or how a merchant's words are shown (看原文). (Heard from the moment it's drawn: an effect
    runs once it's been shown, and on a slow phone a quick tap on English came before that, and was heard by nobody.) */
export function useLang() {
  const [, again] = useState(0);
  useLayoutEffect(() => onLang(() => again((n) => n + 1)), []);
  return getLang();
}

/** A form keeps its warnings as they were said: once the language changes they'd be in the last one, so they go (`clear`), and are said again when it's sent again. */
export const useUnsaid = (clear: () => void): void => useEffect(() => onLang(clear), []);

/** A speech bubble: writing to somebody, or a word from a shop. */
export const IconTalk = ({ size = 20 }: { size?: number }) => svg(size, <path d="M5 5.500h14a1.500 1.500 0 0 1 1.500 1.500v8a1.500 1.500 0 0 1-1.500 1.500h-7L7.500 20v-3.500H5A1.500 1.500 0 0 1 3.500 15V7A1.500 1.500 0 0 1 5 5.500zM8 10h8M8 13h5" />, 2);

/** A name's first letter, where there's no picture of it: of the name as it's read here. */
export const initial = (name: string): string => ([...said(name).trim()][0] ?? "").toUpperCase();
/** What's in a 套餐 on one line, each thing's name as it's read here. */
export const mealSaid = (meal: readonly MealLine[]): string => mealText(meal.map((line) => ({ ...line, name: said(line.name) })));

/** The page's name, as the phone's tab, history and share sheet show it. */
export function useTitle(text: string | null) {
  const lang = useLang();
  useEffect(() => {
    if (text) document.title = `${said(text)} · ${t("brand")}`;
  }, [text, lang]);
}

/** "$38.00" */
export const money = dollars;
/** "2", "1.5 lb": how much of something, as people say it. */
export const qtyText = (unit: Unit, qty: number): string => (weighed(unit) ? `${quantity(unit, qty)} ${unit}` : quantity(unit, qty));
export const priceSuffix = (unit: Unit): string => ` / ${weighed(unit) ? priceUnit(unit) : unitName(unit)}`;
/** "$38.00 / 袋", "$4.50 / 100 g" */
export const priceText = (price: number, unit: Unit): string => `${dollars(price)}${priceSuffix(unit)}`;

/** A price as a shop sets it out: the dollars large, the sign and the cents smaller ("$12.50"); it reads as written. */
export function Price({ cents }: { cents: number }) {
  const text = dollars(cents);
  const sign = text.indexOf("$") + 1;
  const point = text.lastIndexOf(".");
  return (
    <span class="price">
      <span class="price-sign">{text.slice(0, sign)}</span>
      {text.slice(sign, point)}
      <span class="price-cents">{text.slice(point)}</span>
    </span>
  );
}

/** 温村好物's mark: the sun over the water, amber on ink (a warm place by the sea). */
export function Mark({ size = 24 }: { size?: number }) {
  return (
    <svg class="mark" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect class="mark-ground" width="24" height="24" rx="7" />
      <path class="mark-sun" d="M7 14.2a5 5 0 0 1 10 0z" />
      <path class="mark-sea" d="M5 17.200c2.330-1.200 4.670-1.200 7 0s4.670 1.200 7 0" fill="none" stroke-width="1.800" stroke-linecap="round" />
    </svg>
  );
}

/** Each kind of shop as a drawing (lucide's line set, as the site's icons are), and "all" as a bag. */
const KIND_DRAWINGS: Record<ShopKind | "all", ComponentChildren> = {
  all: (
    <>
      <path d="M16 10a4 4 0 0 1-8 0" />
      <path d="M3.103 6.034h17.794" />
      <path d="M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z" />
    </>
  ),
  kitchen: (
    <>
      <path d="M2 12h20" />
      <path d="M20 12v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8" />
      <path d="m4 8 16-4" />
      <path d="m8.86 6.78-.45-1.81a2 2 0 0 1 1.45-2.43l1.94-.48a2 2 0 0 1 2.43 1.46l.45 1.8" />
    </>
  ),
  bakery: (
    <>
      <path d="m4.6 13.11 5.79-3.21c1.89-1.05 4.79 1.78 3.71 3.71l-3.22 5.81C8.8 23.16.79 15.23 4.6 13.11Z" />
      <path d="m10.5 9.5-1-2.29C9.2 6.48 8.8 6 8 6H4.5C2.79 6 2 6.5 2 8.5a7.71 7.71 0 0 0 2 4.83" />
      <path d="M8 6c0-1.55.24-4-2-4-2 0-2.5 2.17-2.5 4" />
      <path d="m14.5 13.5 2.29 1c.73.3 1.21.7 1.21 1.5v3.5c0 1.71-.5 2.5-2.5 2.5a7.71 7.71 0 0 1-4.83-2" />
      <path d="M18 16c1.55 0 4-.24 4 2 0 2-2.17 2.5-4 2.5" />
    </>
  ),
  handmade: (
    <>
      <path d="M6 3h12l4 6-10 13L2 9Z" />
      <path d="M11 3 8 9l4 13 4-13-3-6" />
      <path d="M2 9h20" />
    </>
  ),
  care: (
    <>
      <path d="M7 16.3c2.2 0 4-1.83 4-4.05 0-1.16-.57-2.26-1.71-3.19S7.29 6.75 7 5.3c-.29 1.45-1.14 2.84-2.29 3.76S3 11.1 3 12.25c0 2.22 1.8 4.05 4 4.05z" />
      <path d="M12.56 6.6A10.970 10.970 0 0 0 14 3.02c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.980 6.980 0 0 1-11.91 4.97" />
    </>
  ),
  farm: (
    <>
      <path d="M7 20h10" />
      <path d="M10 20c5.5-2.5.8-6.4 3-10" />
      <path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z" />
      <path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z" />
    </>
  ),
  leader: (
    <>
      <path d="m15 11-1 9" />
      <path d="m19 11-4-7" />
      <path d="M2 11h20" />
      <path d="m3.5 11 1.6 7.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6l1.7-7.4" />
      <path d="M4.5 15.5h15" />
      <path d="m5 11 4-7" />
      <path d="m9 11 1 9" />
    </>
  ),
  play: (
    <>
      <circle cx="12" cy="12" r="9.5" />
      <circle cx="12" cy="10" r="4.7" />
      <path d="M12 9.9a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6zM12 12.9a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z" />
    </>
  ),
  salon: (
    <>
      <circle cx="6" cy="6" r="3" />
      <circle cx="6" cy="18" r="3" />
      <path d="M8.12 8.12 12 12M20 4 8.12 15.88M14.8 14.8 20 20" />
    </>
  ),
  other: (
    <>
      <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
      <path d="M20 3v4" />
      <path d="M22 5h-4" />
    </>
  ),
};
/** A kind of shop's drawing, in the text's color. */
export const KindIcon = ({ kind, size = 26 }: { kind: ShopKind | "all"; size?: number }) => svg(size, KIND_DRAWINGS[kind] ?? KIND_DRAWINGS.other, 1.8);

type IconProps = { size?: number };
/** A line icon on a 24 grid, in the text's color. */
export const svg = (size: number, children: ComponentChildren, strokeWidth = 2.4) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={strokeWidth} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    {children}
  </svg>
);
/** A star: filled, or an outline. */
export const IconStar = ({ size = 16, filled = true }: { size?: number; filled?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" stroke-width={2} stroke-linejoin="round" aria-hidden="true" focusable="false">
    <path d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.7L12 16.6l-5.1 2.7 1-5.7-4.1-4 5.7-.8z" />
  </svg>
);

/** A review's stars: as many filled as it gives, of five; said as "4 星". */
export function Stars({ n, size = 14 }: { n: number; size?: number }) {
  return (
    <span class="stars" role="img" aria-label={t("starsLabel", { n })}>
      {[1, 2, 3, 4, 5].map((at) => (
        <IconStar key={at} size={size} filled={at <= n} />
      ))}
    </span>
  );
}

export const IconCheck = ({ size = 20 }: IconProps) => svg(size, <path d="M5 12.5l4.5 4.5L19 7.5" />, 3);
export const IconBack = ({ size = 20 }: IconProps) => svg(size, <path d="M14.5 5.5L8 12l6.5 6.5" />);
export const IconClose = ({ size = 20 }: IconProps) => svg(size, <path d="M6 6l12 12M18 6L6 18" />);
export const IconPlus = ({ size = 20 }: IconProps) => svg(size, <path d="M12 5v14M5 12h14" />, 2.8);
export const IconMinus = ({ size = 20 }: IconProps) => svg(size, <path d="M5 12h14" />, 2.8);
/** One less, where that's the last: out of the cart. */
export const IconBin = ({ size = 20 }: IconProps) => svg(size, <path d="M4.5 7h15M9.500 7V4.500h5V7M6.500 7l.8 12.500h9.400L17.500 7" />, 2.2);
export const IconRows = ({ size = 20 }: IconProps) => svg(size, <path d="M4 7h16M4 12h16M4 17h10" />);
export const IconDown = ({ size = 16 }: IconProps) => svg(size, <path d="M5.500 9l6.500 6.500L18.500 9" />);
export const IconNext = ({ size = 18 }: IconProps) => svg(size, <path d="M9.5 5.5L16 12l-6.5 6.5" />);
/** several people: 一起点, a shop's customers and its own */
export const IconPeople = ({ size = 20 }: IconProps) => svg(size, <path d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 19.5a6 6 0 0 1 12 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.2a6 6 0 0 1 3 5.3" />, 2);
/** sending a link on (a good's page; 拼单, an order's) */
export const IconShare = ({ size = 18 }: IconProps) =>
  svg(
    size,
    <>
      <path d="M12 14.5v-11" />
      <path d="M7.5 8L12 3.5 16.5 8" />
      <path d="M5 12.5v5A2.5 2.5 0 0 0 7.5 20h9a2.5 2.5 0 0 0 2.5-2.5v-5" />
    </>,
    2,
  );
/** being told: a bell (the sound of new orders, ding.tsx; a phone told of an order, push.tsx), struck through when off */
export const IconBell = () => svg(18, <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0" />, 2.2);
export const IconBellOff = () => svg(18, <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0M4 4l16 16" />, 2.2);
export const IconClock = ({ size = 16 }: IconProps) =>
  svg(
    size,
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>,
    2,
  );
export const IconPin = ({ size = 16 }: IconProps) =>
  svg(
    size,
    <>
      <path d="M12 21s6.5-5.6 6.5-10.5a6.500 6.500 0 1 0-13 0C5.500 15.400 12 21 12 21z" />
      <circle cx="12" cy="10.500" r="2.300" />
    </>,
    2,
  );
/** A good's price before (划线价), struck through after its price and said as what it was; with `tag`, what's saved beside it. Nothing unless it's above the price. */
export function Was({ price, compareAt, tag = false }: { price: number; compareAt: number | null; tag?: boolean }) {
  if (compareAt === null || compareAt <= price) return null;
  return (
    <>
      <s class="was">
        <span class="hidden-words">{t("wasLabel")} </span>
        {dollars(compareAt)}
      </s>
      {tag && <span class="item-tag item-tag-deal">{t("saveLine", { m: dollars(compareAt - price) })}</span>}
    </>
  );
}
// (the tab bar's drawings: lines at rest; the page you're on fills its shape in, as a phone app's does)
/** home: the mark's sun, coming up over its water (a house is changle.ca's, at the top left) */
const IconSun = () =>
  svg(
    24,
    <>
      <path class="tab-fill" d="M6.500 14.500a5.500 5.500 0 0 1 11 0z" />
      <path d="M12 5.500V3.500M5.800 8.300L4.400 6.900M18.200 8.300l1.400-1.400" />
      <path d="M3.500 18.500c1.400-1 2.800-1 4.250 0s2.850 1 4.250 0 2.850-1 4.250 0 2.850 1 4.250 0" />
    </>,
    2,
  );
/** 商家, the shops: a stall under its awning */
const IconShops = () =>
  svg(
    24,
    <>
      <path class="tab-fill" d="M5.500 11.500V19A1.500 1.500 0 0 0 7 20.500h10a1.500 1.500 0 0 0 1.500-1.500v-7.500" />
      <path class="tab-fill" d="M3.800 9L5.500 4h13l1.700 5a2.730 2.730 0 0 1-5.460 0 2.730 2.730 0 0 1-5.480 0A2.730 2.730 0 0 1 3.800 9z" />
      <path class="tab-cut" d="M9.750 20.500V16h4.500v4.500" />
    </>,
    2,
  );
const IconBag = () =>
  svg(
    24,
    <>
      <path class="tab-fill" d="M5 8h14l-1 12H6z" />
      <path d="M9 8V6.500a3 3 0 0 1 6 0V8" />
    </>,
    2,
  );
const IconMe = () =>
  svg(
    24,
    <>
      <circle class="tab-fill" cx="12" cy="8.500" r="3.500" />
      <path class="tab-fill" d="M5 20c.800-3.500 3.600-5.500 7-5.500s6.200 2 7 5.500z" />
    </>,
    2,
  );
/**
 * The app's four places along the bottom, as a phone app has them: home (the goods), 商家 (the shops, T129), the carts,
 * 我的. On those four pages only: a shop's, a group buy's and an order's page have their own way back, and
 * the cart bar at the bottom.
 */
/** A screen wide enough for a page's parts to stand beside each other (a buyer's: T99; 商家后台's: T84, T96). styles.css has the same widths. */
export function useWide(from: 900 | 1200 = 900): boolean {
  const wanted = `(min-width: ${from}px)`;
  const [wide, setWide] = useState(() => matchMedia(wanted).matches);
  useEffect(() => {
    const query = matchMedia(wanted);
    const again = () => setWide(query.matches);
    query.addEventListener("change", again);
    // (made narrow or wide between the first drawing and now: nothing says so again)
    again();
    return () => query.removeEventListener("change", again);
  }, []);
  return wide;
}

export type Place = "home" | "shops" | "cart" | "me";
export const TabBar = ({ at }: { at: Place }) => <Places at={at} class="tabbar" />;
/** `at`: the one that's open, if any. */
function Places({ at, class: kind }: { at?: Place; class: "tabbar" | "bar-places" }) {
  // (how many goods are in the carts, as it stands: one added from a tile here is counted at once, T130)
  const [goods, setGoods] = useState(goodsInCarts);
  useLayoutEffect(() => hearCarts(() => setGoods(goodsInCarts())), []);
  // (T113: what's under way is in the cart too. With nothing in the cart itself, a dot says there's something there)
  const going = underWay();
  const tabs = [
    { key: "home", href: `${BASE}/`, label: t("tabHome"), icon: <IconSun /> },
    { key: "shops", href: `${BASE}/shops`, label: t("tabShops"), icon: <IconShops /> },
    { key: "cart", href: `${BASE}/cart`, label: t("tabCart"), icon: <IconBag /> },
    { key: "me", href: `${BASE}/me`, label: t("tabMe"), icon: <IconMe /> },
  ] as const;
  return (
    <nav class={kind} aria-label={t("tabsLabel")}>
      {tabs.map((tab) => (
        <a key={tab.key} class="tabbar-tab" href={tab.href} aria-current={at === tab.key ? "page" : undefined}>
          <span class="tabbar-icon" data-cart={tab.key === "cart" ? "" : undefined}>
            {tab.icon}
            {tab.key === "cart" && goods > 0 && (
              <span class="tabbar-badge" aria-hidden="true">
                {goods}
              </span>
            )}
            {tab.key === "cart" && !goods && going > 0 && <span class="tabbar-dot" aria-hidden="true" />}
          </span>
          <span>{tab.label}</span>
          {tab.key === "cart" && goods > 0 && <span class="hidden-words">{t("cartHolds", { n: goods })}</span>}
          {tab.key === "cart" && going > 0 && <span class="hidden-words">{t("goingN", { n: going })}</span>}
        </a>
      ))}
    </nav>
  );
}
/** A magnifying glass, in a search field (home's, the merchant's orders). */
export function IconSearch() {
  return (
    <svg class="search-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}
/** A heart: filled, a shop that's kept. */
export const IconHeart = ({ size = 22, filled = false }: IconProps & { filled?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" stroke-width={2.2} stroke-linejoin="round" aria-hidden="true" focusable="false">
    <path d="M12 20.5s-7.5-4.4-7.5-10A4.300 4.300 0 0 1 12 7.600 4.300 4.300 0 0 1 19.5 10.500c0 5.600-7.500 10-7.500 10z" />
  </svg>
);
/** Keeping a shop on this phone (收藏), as a delivery app's heart: filled once kept, with a small beat. */
export function Keep({ name, kept, onKeep, class: more = "", label }: { name: string; kept: boolean; onKeep: (keep: boolean) => void; class?: string; label?: string }) {
  // (the beat when it's kept here, not every time a kept one is drawn)
  const [beat, setBeat] = useState(false);
  return (
    <button
      type="button"
      class={`keep ${kept ? "keep-on " : ""}${kept && beat ? "keep-beat " : ""}${more}`}
      aria-pressed={kept}
      aria-label={label ?? t("keepShop", { name })}
      onClick={() => {
        setBeat(!kept);
        onKeep(!kept);
      }}
    >
      <IconHeart filled={kept} />
    </button>
  );
}
export const IconPhoto = ({ size = 22 }: IconProps) =>
  svg(
    size,
    <>
      <rect x="3.5" y="5" width="17" height="14" rx="3" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="M4.5 17l4.5-4.5 3.5 3.5 2.5-2.5 4.5 4.5" />
    </>,
    2,
  );
export const IconCopy = ({ size = 18 }: IconProps) =>
  svg(
    size,
    <>
      <rect x="9" y="9" width="11" height="11" rx="2.5" />
      <path d="M5.5 14.5H5a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 5 3.5h8A1.5 1.5 0 0 1 14.5 5v.5" />
    </>,
    2,
  );

const IconGlobe = () =>
  svg(
    16,
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3a13 13 0 0 0 0 18 13 13 0 0 0 0-18" />
      <path d="M3 12h18" />
    </>,
    2,
  );
/** Leave a quick merchant request alone. A slower one gets the page's usual list shapes. */
export function Skeleton() {
  const [show, setShow] = useState(false);
  useLayoutEffect(() => {
    const timer = window.setTimeout(() => setShow(true), 150);
    return () => window.clearTimeout(timer);
  }, []);
  if (!show) return <span hidden data-waiting />;
  return (
    <div data-waiting class="ghosts skeleton" role="status" aria-busy="true" aria-label={t("loading")}>
      <span class="ghost-title" />
      <span class="ghost-card" />
      <span class="ghost-card" />
      <span class="ghost-card" />
    </div>
  );
}

/**
 * A picture under the larger copy of itself, where this phone has shown one before (on the page it came from, mostly): it's
 * there with the first frame, and the larger fades in over it. `under`: that one is the medium copy (T221: a shop's large
 * tiles were grey till theirs came, with the small one just seen on 商家), else the large. Without a second accessible name.
 */
export function SmallPicture({ id, under }: { id: string; under?: "m" }) {
  const src = [...(under ? [] : [photoUrl(id, "m")]), photoUrl(id, true)].find(seen);
  return src ? <img class="picture-small" src={src} alt="" decoding="sync" /> : null;
}

/** Whether a value has changed since this was first drawn: what lights up a change keeps still as the page opens, where nothing has (T220). */
export function useTurned(value: unknown): "" | undefined {
  const [first] = useState(value);
  const turned = useRef(false);
  if (value !== first) turned.current = true;
  return turned.current ? "" : undefined;
}

/** A token as the stylesheet has it (an easing, a corner). */
export const token = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
/** …a duration, in ms. (The built stylesheet writes 400ms as .4s: read as a bare number, a motion was over before its second frame.) */
export function ms(name: string): number {
  const said = token(name);
  const n = parseFloat(said);
  return !Number.isFinite(n) ? 300 : said.endsWith("ms") ? n : n * 1000;
}

/** What marks the lit one in a row (a line under it, a dark pill behind it) goes to it: it slides there from the last one, and it's simply there at first (and while a page gone back to is still finding its place). */
export function inkTo(ink: HTMLElement | null, on: HTMLElement) {
  if (!ink) return;
  ink.style.setProperty("--ink-x", `${on.offsetLeft}px`);
  ink.style.setProperty("--ink-w", `${on.offsetWidth}px`);
  if (ink.dataset.slides === undefined) setTimeout(() => void (ink.dataset.slides = ""), 400);
}

/**
 * A page while it comes: the shapes it will have, shimmering, and "opening" to a screen reader.
 * `offer`: a group buy or a good, its picture across the top and its menu; `shop`: a shop, its
 * cover, its logo and its goods; `list`: cards one under another.
 */
export function Ghosts({ kind }: { kind: "offer" | "shop" | "list" }) {
  const rows = [0, 1, 2];
  return (
    <div class="loading ghosts" role="status" aria-label={t("loading")}>
      {kind !== "list" && <span class="cover ghost-cover" />}
      {kind === "list" ? (
        <>
          <span class="ghost ghost-title" />
          {rows.map((at) => (
            <span key={at} class="ghost ghost-card" />
          ))}
        </>
      ) : (
        <div class="hero-offer ghost-sheet">
          {kind === "shop" && <span class="ghost ghost-logo" />}
          <span class="ghost ghost-title" />
          <span class="ghost ghost-line" />
          <span class="ghost ghost-pill" />
          {kind === "shop" ? (
            <span class="ghost-tiles">
              {[0, 1, 2, 3].map((at) => (
                <span key={at} class="ghost ghost-tile" />
              ))}
            </span>
          ) : (
            rows.map((at) => (
              <span key={at} class="ghost-row">
                <span class="ghost-words">
                  <span class="ghost ghost-line" />
                  <span class="ghost ghost-short" />
                </span>
                <span class="ghost ghost-thumb" />
              </span>
            ))
          )}
        </div>
      )}
    </div>
  );
}

/** Nothing here yet: a bag with the mark's sun over its water, drawn in lines (an empty cart, no orders). */
export function EmptyArt() {
  return (
    <svg class="empty-art" width="112" height="112" viewBox="0 0 112 112" fill="none" aria-hidden="true" focusable="false">
      <circle class="empty-art-ground" cx="56" cy="56" r="52" />
      <path class="empty-art-line" d="M32 42h48l-4 42a6 6 0 0 1-6 5.4H42a6 6 0 0 1-6-5.4z" stroke-width="3" stroke-linejoin="round" />
      <path class="empty-art-line" d="M44 42v-4a12 12 0 0 1 24 0v4" stroke-width="3" stroke-linecap="round" />
      <path class="empty-art-sun" d="M46 69a10 10 0 0 1 20 0z" />
      <path class="empty-art-line" d="M41 74c3.300-1.700 6.700-1.700 10 0s6.700 1.700 10 0 6.700-1.700 10 0" stroke-width="3" stroke-linecap="round" />
    </svg>
  );
}

/** `again`, once this phone is back on a network. */
export function useOnline(again: () => void): void {
  const latest = useRef(again);
  latest.current = again;
  useEffect(() => {
    const back = () => latest.current();
    addEventListener("online", back);
    return () => removeEventListener("online", back);
  }, []);
}
/**
 * A page that's only a sentence: why nothing's here, and what can be done about it. `onAgain`: to ask again, where it's the
 * network or the site that let it down (`lost`); once the phone is back on a network, it asks by itself.
 */
export function Nothing({ say, onAgain, children }: { say: string; onAgain?: false | (() => unknown); children?: ComponentChildren }) {
  const [busy, setBusy] = useState(false);
  const again = () => {
    if (!onAgain) return;
    setBusy(true);
    void Promise.resolve(onAgain()).finally(() => setBusy(false));
  };
  useOnline(again);
  return (
    <div class="empty">
      <EmptyArt />
      <h1>{say}</h1>
      {onAgain && (
        <button type="button" class="btn btn-primary" aria-busy={busy || undefined} onClick={again}>
          {t("retry")}
        </button>
      )}
      {children}
    </div>
  );
}
/** Whether asking again may help: not where the shop has closed it, or the day's tries are used up. */
export const lost = (why: Key | null): boolean => why === "netDown" || why === "failed";

/** The way back to changle.ca's front page (lucide's house, as on the site). */
const IconHouse = () =>
  svg(
    20,
    <>
      <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
      <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </>,
  );

/** The bar at the top: the mark and the tool's name (home), and the language. */
/** Its name, and the other language; on a computer (T99) the app's places between them (`at`: the one that's open).
 *  On the app's own places changle.ca's way out comes first, the same house and word at the top left as every game
 *  and tool (Steve, 2026-12-22; site/src/ui/HallButton.tsx). A shop's page that somebody was sent keeps to the shop. */
export function TopBar({ at, children }: { at?: Place; /** the page's own button, before the language */ children?: ComponentChildren }) {
  useLang();
  return (
    <header class="bar">
      {!at && <WayBack />}
      {at && (
        <a class="bar-hall" href="/tools" aria-label={t("toHall")}>
          <IconHouse />
          <span>{t("hall")}</span>
        </a>
      )}
      <a class="bar-brand" href={`${BASE}/`} aria-label={t("brand")}>
        <Mark size={28} />
        <span class="bar-name">{t("brand")}</span>
      </a>
      <Places at={at} class="bar-places" />
      {children}
      <LangSwitch />
    </header>
  );
}

/**
 * The way back to the page of ours this one was opened from (T241): an arrow at the top left, where every app has it, in
 * place of our name. Somebody sent a link came from nowhere of ours, and has the name. (An app on a phone's home screen has
 * no arrow of its own, and a swipe from its edge has to be known about. A computer's browser has one: styles.css.)
 */
export function WayBack() {
  const from = (history.state as { previous?: unknown } | null)?.previous;
  return typeof from !== "string" ? null : (
    <a class="bar-way" href={from} aria-label={t("back")} data-back="">
      <IconBack size={22} />
    </a>
  );
}

/** The other language, a quiet chip with a globe. */
export function LangSwitch() {
  const lang = useLang();
  return (
    <button type="button" class="bar-lang" lang={lang === "zh" ? "en" : "zh-CN"} onClick={() => setLang(lang === "zh" ? "en" : "zh")}>
      <IconGlobe />
      {t("switchLang")}
    </button>
  );
}

// The sheets on the page, the last on top, and their steps in the page's history. Each open sheet
// has one step, so the phone's back button closes the top sheet only. A link in one leads on from that
// step (nav.ts): back from there is the page the sheet was over. A sheet closed any other way
// leaves its step behind (`spare`): a sheet that opens in the same drawing of the page takes it over
// (the large picture handing over to the weight picker), else it is taken out of the history then.
// The step back that causes is not a press of the back button (`stepsBack`), and a sheet that opens
// while one is under way adds its own step only once it has happened (`owed`): a step added and one
// taken away at the same moment can land in the wrong order (Chrome does), which would leave a sheet
// with no step, so the back button would leave the page.
type Open = { byBack: () => void; owed: boolean };
const sheets: Open[] = [];
let spare = 0;
let stepsBack = 0;
let listening = false;
function step() {
  markPlace();
  pushStep({ ...history.state, sheet: true });
}
function stopListening() {
  if (sheets.length || stepsBack || spare) return;
  window.removeEventListener("popstate", onBack);
  listening = false;
}
function onBack() {
  if (stepsBack > 0) {
    stepsBack -= 1;
    if (!stepsBack)
      for (const open of sheets.filter((open) => open.owed)) {
        open.owed = false;
        step();
      }
    stopListening();
    return;
  }
  const top = sheets[sheets.length - 1];
  if (top) top.byBack();
  // (no sheet open: the back button took a step a closed sheet left behind)
  else if (spare > 0) spare -= 1;
  stopListening();
}
function release() {
  if (!spare) return;
  if (history.state?.sheet) {
    stepsBack += 1;
    history.go(-spare);
  }
  spare = 0;
  stopListening();
}
/**
 * Once the step of a sheet that has just closed is out of the history. (A step back asked for while that one is still under
 * way is the same one on an iPhone: the page would stay where it was. Said late, or not at all: then without it.)
 */
export function afterSheets(then: () => void) {
  if (!stepsBack) return then();
  const go = () => {
    clearTimeout(late);
    removeEventListener("popstate", came);
    then();
  };
  const came = () => setTimeout(() => stepsBack || go());
  const late = setTimeout(go, 600);
  addEventListener("popstate", came);
}
/**
 * Where the top of a sheet was that the page has just put away, till this drawing of the page is done: one drawn with it is
 * its next step, or what it was waiting for, and comes in its place instead of up from the foot of the screen again (T222).
 */
let lately: number | null = null;
/** A sheet comes: it takes a step left behind, or adds its own (now, or once a step back has happened). What it says: where the one before it stood, if it takes its place. */
function opened(open: Open): number | null {
  const before = lately;
  lately = null;
  sheets.push(open);
  document.documentElement.classList.add("has-sheet");
  if (!listening) {
    listening = true;
    window.addEventListener("popstate", onBack);
  }
  if (spare > 0) spare -= 1;
  else if (stepsBack > 0) open.owed = true;
  else step();
  return before;
}
/** A sheet goes: off the stack, so the back button is for what's under it. Closed by the back button, its step has gone already; one never added is just not added. */
function closed(open: Open, back: boolean) {
  sheets.splice(sheets.indexOf(open), 1);
  if (!sheets.length) document.documentElement.classList.remove("has-sheet");
  if (back || open.owed) return stopListening();
  spare += 1;
  // (as soon as this drawing of the page is done: a sheet drawn with it has had the chance to take the step)
  queueMicrotask(release);
}
const isTop = (open: Open) => sheets[sheets.length - 1] === open;

/**
 * A panel that rises from the bottom. It closes on its own button, a tap outside, Escape, and the
 * phone's back button (opening it adds a step to the page's history, as the site's sheets do).
 * The step is added the moment the sheet is on the page, before anything on it can be tapped
 * (a layout effect): a tap or the back button never finds a sheet without its step.
 */
/**
 * A sheet over the page. One that's `grown` out of the page (an item's picture growing into its
 * details, Offer.tsx) only fades in: it holds still, so the picture can land in its place.
 */
export function Sheet({ title, onClose, children, footer, grown = false }: { title: string; onClose: () => void; children: ComponentChildren; /** a button of it that ends the sheet closes it with `shut`: it sinks away, as by its own close button */ footer?: ComponentChildren | ((shut: () => void) => ComponentChildren); grown?: boolean }) {
  useLang();
  const panel = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const shut = useRef(() => {});
  // pulled down by its top, as a phone's sheets are: past a fifth of its height, or flicked, it goes;
  // let go short of that, it settles back (a tap on its close button stays a tap: the pull starts
  // only once it has moved)
  const pull = useRef<{ y: number; base: number; dy: number; moves: { at: number; y: number }[]; on: boolean } | null>(null);
  const onPullStart = (event: PointerEvent) => {
    if (!event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
    // Like touch, keep mouse moves even if the rising header moves out from under the pointer.
    if (event.pointerType === "mouse") (event.target as Element).setPointerCapture(event.pointerId);
    pull.current = { y: event.clientY, base: 0, dy: 0, moves: [{ at: event.timeStamp, y: event.clientY }], on: false };
  };
  const onPullMove = (event: PointerEvent) => {
    const now = pull.current;
    const el = panel.current;
    if (!now || !el) return;
    const { moves } = now;
    moves.push({ at: event.timeStamp, y: event.clientY });
    while (moves[0].at < event.timeStamp - 100) moves.shift();
    const raw = event.clientY - now.y;
    const shade = scrim.current;
    if (!now.on) {
      if (Math.abs(raw) < 6) return;
      now.on = true;
      (event.currentTarget as Element).setPointerCapture(event.pointerId);
      // Catch the sheet wherever it is in its rise or return.
      const matrix = getComputedStyle(el).transform;
      now.base = matrix && matrix !== "none" ? new DOMMatrixReadOnly(matrix).m42 : 0;
      el.style.animation = "none";
      el.style.transition = "none";
      if (shade) {
        shade.style.animation = "none";
        shade.style.transition = "none";
      }
    }
    const place = now.base + raw;
    const shown = place >= 0 ? place : place * 0.2;
    now.dy = Math.max(0, shown);
    el.style.transform = `translateY(${shown}px)`;
    if (shade) shade.style.opacity = String(Math.max(0, 1 - now.dy / el.offsetHeight));
  };
  const onPullEnd = (event: PointerEvent) => {
    const now = pull.current;
    const el = panel.current;
    pull.current = null;
    if (!now?.on || !el) return;
    // A pause before lifting lets even a fast flick expire.
    const recent = now.moves.filter(move => move.at >= event.timeStamp - 100);
    const first = recent[0];
    const last = recent[recent.length - 1];
    const speed = first && last ? (last.y - first.y) / Math.max(1, last.at - first.at) : 0;
    if (now.dy > el.offsetHeight / 5 || (speed >= 0.5 && now.dy > 24)) return shut.current();
    el.style.transition = "transform var(--dur-enter) var(--ease-out)";
    el.style.transform = "";
    const shade = scrim.current;
    if (shade) {
      shade.style.transition = "opacity var(--dur-enter) var(--ease-out)";
      shade.style.opacity = "";
    }
  };

  useLayoutEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    let gone = false;
    const leave = (back: boolean) => {
      if (gone) return;
      gone = true;
      closed(open, back);
    };
    // closed by the person (its button, a tap outside, Escape, the back button): it sinks away
    const byPerson = (back: boolean) => {
      if (gone) return;
      leave(back);
      if (scrim.current) sinkAway(scrim.current);
      close.current();
    };
    const open: Open = { byBack: () => byPerson(true), owed: false };
    const stood = opened(open);
    const el = panel.current;
    if (stood !== null && el && scrim.current) {
      // (it's there already, and only as much taller as it has to be)
      scrim.current.dataset.next = "";
      const by = stood - el.getBoundingClientRect().top;
      if (by > 1 && typeof el.animate === "function" && !matchMedia("(prefers-reduced-motion: reduce)").matches)
        el.animate([{ transform: `translateY(${by}px)` }, { transform: "none" }], { duration: ms("--dur-enter"), easing: token("--ease-out") });
    }
    shut.current = () => byPerson(false);
    // (Escape is for the top sheet only, as the back button is)
    let backwards = false;
    const key = (event: KeyboardEvent) => {
      backwards = event.shiftKey;
      if (event.key === "Escape" && isTop(open)) shut.current();
    };
    document.addEventListener("keydown", key);
    // (Tab, and the arrows over an iPhone's keyboard, stay in the top sheet: after its last thing comes its first, and before its first its last)
    const stay = (event: FocusEvent) => {
      if (!el || !isTop(open) || el.contains(event.target as Node)) return;
      const all = [...el.querySelectorAll<HTMLElement>("a[href], button:enabled, input:enabled, select:enabled, textarea:enabled")].filter((one) => one.getClientRects().length);
      all[backwards ? all.length - 1 : 0]?.focus();
    };
    document.addEventListener("focusin", stay);
    if (el && !el.contains(document.activeElement)) (el.querySelector<HTMLElement>("[data-autofocus]") ?? el).focus();
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("focusin", stay);
      // (closed by the page itself: it just goes, and one drawn now comes in its place)
      if (!gone && el) {
        lately = el.getBoundingClientRect().top;
        queueMicrotask(() => (lately = null));
      }
      leave(false);
      before?.focus?.();
    };
  }, []);

  return (
    <div class="scrim" ref={scrim} onClick={(event) => event.target === event.currentTarget && shut.current()}>
      <div class={grown ? "sheet sheet-grown" : "sheet"} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={panel}>
        <div class="sheet-top" onPointerDown={onPullStart} onPointerMove={onPullMove} onPointerUp={onPullEnd} onPointerCancel={onPullEnd}>
          <span class="sheet-grab" aria-hidden="true" />
          <div class="sheet-head">
            <h2>{title}</h2>
            <button type="button" class="icon-btn" aria-label={t("close")} onClick={() => shut.current()}>
              <IconClose />
            </button>
          </div>
        </div>
        <div class="sheet-body">{children}</div>
        {footer && <div class="sheet-foot">{typeof footer === "function" ? footer(() => shut.current()) : footer}</div>}
      </div>
    </div>
  );
}

/**
 * A sheet that's been closed sinks away (--dur-exit, faster than it came) while the page goes on at
 * once: what sinks is a copy of it as it looked, out of the way of taps, screen readers and the
 * back button, gone when it's done. The page itself never waits for it, so nothing that's opened
 * straight after can be closed by it.
 */
function sinkAway(scrim: HTMLElement) {
  const home = document.getElementById("app");
  if (!home || typeof scrim.animate !== "function") return;
  const ghost = scrim.cloneNode(true) as HTMLElement;
  ghost.className = "scrim scrim-leaving";
  delete ghost.dataset.next;
  ghost.setAttribute("aria-hidden", "true");
  ghost.inert = true;
  for (const named of ghost.querySelectorAll("[id]")) named.removeAttribute("id");
  // what was typed and chosen, as it was (a copy has only what the page first said)
  const fields = scrim.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select");
  ghost.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select").forEach((field, at) => {
    const was = fields[at];
    if (!was) return;
    field.value = was.value;
    if (field instanceof HTMLInputElement && was instanceof HTMLInputElement) field.checked = was.checked;
  });
  // (what's drawn doesn't come along either)
  const drawn = scrim.querySelectorAll("canvas");
  ghost.querySelectorAll("canvas").forEach((canvas, at) => canvas.width && canvas.getContext("2d")?.drawImage(drawn[at], 0, 0));
  // Keep the visible position, but let the exit animations run even after a pull.
  const sheet = scrim.querySelector<HTMLElement>(".sheet");
  const copied = ghost.querySelector<HTMLElement>(".sheet");
  if (sheet && copied) {
    copied.style.transform = getComputedStyle(sheet).transform;
    copied.style.animation = "";
  }
  ghost.style.opacity = getComputedStyle(scrim).opacity;
  ghost.style.animation = "";
  home.append(ghost);
  // …and where it was scrolled to
  const body = scrim.querySelector(".sheet-body");
  const copy = ghost.querySelector(".sheet-body");
  if (body && copy) copy.scrollTop = body.scrollTop;
  let done = false;
  const remove = () => {
    if (done) return;
    done = true;
    ghost.remove();
  };
  ghost.addEventListener("animationend", (event) => event.target === ghost && remove());
  // (a page in the background runs no animations: it goes anyway)
  setTimeout(remove, 1000);
}

/** False while a part of the page first draws, true after: what appears later may arrive with motion, what was there from the start doesn't. */
export function useDrawn(): { readonly current: boolean } {
  const drawn = useRef(false);
  useEffect(() => {
    drawn.current = true;
  }, []);
  return drawn;
}

/** Less, how much, more. */
/**
 * Text whose changed characters roll in from below, the way a counter turns (a count, a total). Only
 * the characters that changed move; the text stays plain for a screen reader and for copying.
 */
export function Roll({ text }: { text: string }) {
  const chars = Array.from(text);
  // (keyed by place from the right, and the character: a changed one is a new one, and comes in)
  return (
    <>
      {chars.map((char, at) => (
        <span key={`${chars.length - at}:${char}`} class="roll">
          {char}
        </span>
      ))}
    </>
  );
}

export function Stepper({ text, lessLabel, moreLabel, onLess, onMore, canLess = true, canMore = true, large = false, arrives = false, last = false }: { text: string; lessLabel: string; moreLabel: string; onLess: () => void; onMore: () => void; canLess?: boolean; canMore?: boolean; large?: boolean; arrives?: boolean; /** one less, and it's out of the cart */ last?: boolean }) {
  // (whether it arrived is settled when it first draws: a stepper that was there all along never pops)
  const [arrived] = useState(arrives);
  return (
    <div class={`stepper${large ? " stepper-lg" : ""}${arrived ? " stepper-new" : ""}`}>
      <button type="button" class="step" aria-label={lessLabel} onClick={onLess} disabled={!canLess}>
        {last ? <IconBin size={18} /> : <IconMinus size={large ? 22 : 18} />}
      </button>
      <output class="step-n" aria-live="polite">
        {text}
      </output>
      <button type="button" class="step step-more" aria-label={moreLabel} onClick={onMore} disabled={!canMore}>
        <IconPlus size={large ? 22 : 18} />
      </button>
    </div>
  );
}

/**
 * Copies `text`. If the phone won't (an old WeChat), the text appears in a field that can be
 * pressed, selected and copied by hand.
 */
/** A button that copies `text`. With an `icon`, it's a tile in a grid of things to do (the merchant's group buy page). */
export function CopyButton({ text, label, icon, class: className, body, short = false }: { text: string; label: string; icon?: ComponentChildren; /** drawn another way (a merchant's list): its class, and what's in it, copied or not; `label` is said */ class?: string; body?: (done: boolean) => ComponentChildren; /** beside the very thing it copies: 复制 is enough to read, and what it copies is said */ short?: boolean }) {
  useLang();
  const [state, setState] = useState<"idle" | "done" | "manual">("idle");
  useEffect(() => {
    if (state !== "done") return;
    const timer = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(timer);
  }, [state]);
  return (
    <div class="copy">
      <button type="button" class={className ?? (icon ? "act" : "btn btn-quiet btn-sm")} aria-label={(short || body) && state !== "done" ? label : undefined} onClick={async () => setState((await copyText(text)) ? "done" : "manual")}>
        {body ? body(state === "done") : state === "done" ? <IconCheck size={icon ? 22 : 18} /> : (icon ?? <IconCopy />)}
        <span class={body && "hidden-words"} aria-live="polite">{state === "done" ? t("copied") : body ? "" : short ? t("copyShort") : label}</span>
      </button>
      {state === "manual" && (
        <label class="copy-manual">
          <span>{t("copyByHand")}</span>
          <input type="text" readOnly value={text} onFocus={(event) => event.currentTarget.select()} />
        </label>
      )}
    </div>
  );
}

/** The first email address in a line of text (how to pay usually has one), or null. */
const emailIn = (text: string): string | null => /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/.exec(text)?.[0] ?? null;

/**
 * Text a merchant wrote, beside a button that copies it (or the part of it worth copying). Nothing
 * on these pages can be selected, as on changle.ca: what people need to copy gets a button.
 */
export function Copyable({ text, copy = text, label }: { text: string; copy?: string; label: string }) {
  return (
    <div class="copyable">
      <Lines text={text} />
      <CopyButton text={copy} label={label} short />
    </div>
  );
}

export const payLabels = {
  cash: "payCash",
  etransfer: "payEtransfer",
  wechat: "payWechat",
  alipay: "payAlipay",
  card: "payCard",
} as const satisfies Record<PayWay, Key>;

export const permitLabels = {
  health: "permitHealth",
  market: "permitMarket",
  foodsafe: "permitFoodsafe",
  sfc: "permitSfc",
  farmgate: "permitFarmgate",
  smalllot: "permitSmalllot",
  bees: "permitBees",
  organic: "permitOrganic",
  business: "permitBusiness",
  liquor: "permitLiquor",
  personal: "permitPersonal",
  cosmetic: "permitCosmetic",
  other: "permitOther",
} as const satisfies Record<Permit, Key>;

// The order has only the public reach fields of the shop's look. Older saved orders have none.
type ShopFact = { shop: OrderPage["shop"]; heading?: "h2" | "h3" | "h4" | null };

/** The shop keeps the buttons at the top and the old words in its movable contact section. */
export function Reach({ look, contact, heading: Heading = "h3" }: Pick<OrderPage["shop"], "look"> & { contact?: string; heading?: ShopFact["heading"] }) {
  const buttons = look && (look.wechat || look.instagram || look.phone || look.email);
  if (!buttons && !contact) return null;
  return (
    <div class="fact">
      {Heading && <Heading>{t("contact")}</Heading>}
      {buttons && (
        <div class="shop-reach">
          {look.wechat && <CopyButton text={look.wechat} label={`${t("shopWechat")} ${look.wechat}`} />}
          {look.phone && (
            <a class="btn btn-quiet btn-sm" href={`tel:${dialled(look.phone)}`}>
              {t("shopCall")}
            </a>
          )}
          {look.email && (
            <a class="btn btn-quiet btn-sm" href={`mailto:${look.email.replace(/[%?#]/g, encodeURIComponent)}`}>
              {t("writeEmail")}
            </a>
          )}
          {look.instagram && (
            <a class="btn btn-quiet btn-sm" href={`https://instagram.com/${look.instagram}`} target="_blank" rel="noopener noreferrer">
              {t("shopInstagram")}
            </a>
          )}
        </div>
      )}
      {contact && !(buttons && onlyRepeats(contact, look)) && <Copyable text={contact} label={t("copyContact")} />}
    </div>
  );
}

export function PayHow({ shop: { pays, pay }, heading: Heading = "h3" }: ShopFact) {
  // (T109: with the money about to go, that a shop hasn't said how is worth saying)
  if (!pays?.ways.length && !pay) return Heading ? null : <p class="hint">{t("payUnsaid")}</p>;
  // Only infer a payment address for an old, words-only shop.
  const payee = !pays?.ways.length && emailIn(pay);
  return (
    <div class={Heading ? "fact" : "fact pay-how"}>
      {Heading && <Heading>{t("howToPay")}</Heading>}
      {!!pays?.ways.length && (
        <div class="row">
          {pays.ways.map((way) => (
            <span key={way} class="chip">
              {way === "card" && pays.cardFee ? t("payCardFee", { fee: pays.cardFee / 100 }) : t(payLabels[way])}
            </span>
          ))}
        </div>
      )}
      {pays?.email && <Copyable text={pays.email} label={t("copyEtransfer")} />}
      {pay && (pays?.ways.length ? <Lines text={pay} /> : <Copyable text={pay} copy={payee || pay} label={t(payee ? "copyEmail" : "copyPay")} />)}
    </div>
  );
}

export function PermitsLine({ shop: { permits, permit, permitChecked }, heading: Heading = "h3" }: { shop: Pick<ShopCard, "permits" | "permit" | "permitChecked">; heading?: ShopFact["heading"] }) {
  if (!permits?.kinds.length && !permit) return null;
  return (
    <div class="fact">
      {Heading && <Heading>{t("permit")}</Heading>}
      <p class="lines">
        {!Heading && `${t("permit")} · `}
        {permits?.kinds.map((kind) => t(permitLabels[kind])).join(" · ")}
        {!!permits?.kinds.length && permit && " · "}
        {permit}
      </p>
      {/* (勋章 T75: its health permit checked by Van Finds says so; the rest is still the shop's word) */}
      <p class="hint">{t(permitChecked ? "permitsChecked" : "permitsNote")}</p>
    </div>
  );
}

/** A short line that comes and goes at the bottom of the screen, with at most one thing to tap. */
export function Toast({ text, action, onAction }: { text: string | null; action?: string; onAction?: () => void }) {
  const last = useRef<{ text: string; action?: string; onAction?: () => void } | null>(null);
  if (text) last.current = { text, action, onAction };
  const [gone, setGone] = useState(!text);
  const leaving = !text && !gone;
  useLayoutEffect(() => {
    if (text) {
      setGone(false);
      return;
    }
    if (gone) return;
    // A background page may never finish the transition.
    const timer = setTimeout(() => setGone(true), 1000);
    return () => clearTimeout(timer);
  }, [text, gone]);

  return (
    <div class="toast-wrap" aria-live="polite">
      {(text || leaving) && last.current && (
        <div
          class="toast"
          data-leaving={leaving ? "" : undefined}
          onTransitionEnd={(event) => {
            if (leaving && event.target === event.currentTarget && event.propertyName === "opacity") setGone(true);
          }}
        >
          {last.current.text}
          {last.current.action && (
            <button type="button" class="toast-act" tabIndex={leaving ? -1 : undefined} onClick={last.current.onAction}>
              {last.current.action}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Text a merchant wrote, line breaks kept. Always as text: nothing in it is ever markup. */
/** 套餐: what's in it, small, under its name (src/engine/meal.ts); nothing for a plain good. */
/** 税和小费 (T73, src/engine/tax.ts): an order's GST, PST and tip, each where there is any, as rows of its sums. */
export function TaxLines({ gst = 0, pst = 0, tip = 0, rates }: { gst?: number; pst?: number; tip?: number; rates?: { gst: number; pst: number } }) {
  const pct = (rate: number | undefined, usual: number) => `${(rate || usual) / 100}%`;
  return (
    <>
      {gst > 0 && <div><dt>{t("gstLine", { r: pct(rates?.gst, GST_RATE) })}</dt><dd>{money(gst)}</dd></div>}
      {pst > 0 && <div><dt>{t("pstLine", { r: pct(rates?.pst, PST_RATE) })}</dt><dd>{money(pst)}</dd></div>}
      {tip > 0 && <div><dt>{t("tipLine")}</dt><dd>{money(tip)}</dd></div>}
    </>
  );
}

export function MealNote({ meal }: { meal?: readonly MealLine[] | null }) {
  return meal?.length ? <span class="meal-note">{mealSaid(meal)}</span> : null;
}

/** A merchant's words where they stand among other things (a group buy's, a good's): a long one shows its first lines and a way to the rest. */
export function Note({ text }: { text: string }) {
  const box = useRef<HTMLParagraphElement>(null);
  const [all, setAll] = useState(false);
  const [long, setLong] = useState(false);
  useLayoutEffect(() => {
    const el = box.current;
    if (el && !all) setLong(el.scrollHeight > el.clientHeight + 1);
  }, [text, all]);
  return (
    <>
      <p ref={box} class={all ? "lines offer-note" : "lines offer-note offer-note-short"}>
        {text}
      </p>
      {long && (
        <button type="button" class="link-btn" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? t("noteLess") : t("noteMore")}
        </button>
      )}
    </>
  );
}

/** Of a merchant's lines (often one in Chinese, one in English), the first in the reader's language, else the first. */
export function lineIn(text: string, lang: "zh" | "en"): string {
  const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
  const chinese = (line: string) => /[\u3400-\u9fff]/.test(line);
  return lines.find((line) => chinese(line) === (lang === "zh")) ?? lines[0] ?? "";
}

export function Lines({ text, class: className }: { text: string; class?: string }) {
  return <p class={`lines${className ? ` ${className}` : ""}`}>{text}</p>;
}

/** A calendar's page: 加到日历. */
export const IconCalendar = ({ size = 18 }: IconProps) => svg(size, <path d="M5 6.5h14a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7.5a1 1 0 0 1 1-1zM4 10.5h16M8.5 4v4M15.5 4v4" />, 2);

/** A megaphone: 店铺公告. */
export const IconHorn = ({ size = 18 }: IconProps) => svg(size, <path d="M4 10.5v3a1 1 0 0 0 1 1h2.5l7 4V5.5l-7 4H5a1 1 0 0 0-1 1zM18 9.5a4 4 0 0 1 0 5M8.5 14.5V19" />, 2);
/** 休息几天 (T112): lucide's moon. */
export const IconMoon = ({ size = 18 }: IconProps) => svg(size, <path d="M20.99 12.49a9 9 0 1 1-9.48-9.48 7 7 0 0 0 9.48 9.48z" />, 2);

/** 文A: a text in another language. */
export const IconTongues = ({ size = 18 }: IconProps) => svg(size, <path d="M3.500 6h9M8 4v2M10.500 6c-.8 3.200-3.200 6-6.500 7.500M5.500 9c1 2.200 3 3.800 5.500 4.700M12.500 20l4-9.500 4 9.500M13.800 17h5.400" />, 2);

/**
 * 商家的话 (T82): under a merchant's words that are shown translated, that they are, and the way to how they were
 * written (and back). It changes every page's at once, until the language is changed. Nothing where none of these
 * is translated.
 */
export function Translated({ of, brief = false }: { of: (string | null | undefined)[]; /** the way there alone, on a line with something else (a shop's own name, T140) */ brief?: boolean }) {
  useLang();
  if (!translated(...of)) return null;
  const on = asWritten();
  if (brief)
    return (
      <button type="button" class="translated translated-brief" aria-pressed={on} aria-label={`${t(on ? "sayWritten" : "saySaid")} · ${t(on ? "sayAgain" : "sayOriginal")}`} onClick={() => showWritten(!on)}>
        <IconTongues size={16} />
        <span class="translated-go">{t(on ? "sayAgain" : "sayOriginal")}</span>
      </button>
    );
  return (
    <button type="button" class="translated" aria-pressed={on} onClick={() => showWritten(!on)}>
      <IconTongues size={16} />
      <span>{t(on ? "sayWritten" : "saySaid")}</span>
      <span class="translated-go">{t(on ? "sayAgain" : "sayOriginal")}</span>
    </button>
  );
}
/** What's in a good that some can't eat: its translation, and beside it the shop's own words (a machine's reading is no thing to trust an allergy to). */
export function Allergens({ text }: { text: string }) {
  return (
    <p class="item-note">
      {t("allergens", { a: text })}
      {translated(text) && !asWritten() && (
        <span class="item-note-own" translate={false}>
          {t("sayOwn")} {text}
        </span>
      )}
    </p>
  );
}

/** 店铺公告: the line a shop hangs at the top of its page and of its group buys' (src/engine/announce.ts). Nothing when it has none. A long one shows three lines, and the rest where it's tapped (T140). */
export function Announce({ notice }: { notice: Announcement | null | undefined }) {
  const words = useRef<HTMLParagraphElement>(null);
  const [all, setAll] = useState(false);
  const [long, setLong] = useState(false);
  useLayoutEffect(() => {
    const el = words.current;
    if (el && !all) setLong(el.scrollHeight > el.clientHeight + 1);
  }, [notice?.text, all]);
  if (!notice) return null;
  return (
    <div class="announce" role="note" aria-label={t("announceLabel")}>
      <IconHorn />
      <p ref={words} class={all ? "lines announce-words" : "lines announce-words announce-short"}>
        {notice.text}
      </p>
      {long && (
        <button type="button" class="announce-more" aria-expanded={all} aria-label={t(all ? "noteLess" : "noteMore")} onClick={() => setAll(!all)}>
          <IconNext size={16} />
        </button>
      )}
    </div>
  );
}

/** A sentence that breaks at its commas where it doesn't fit in a line, not in the middle of a day: "休息中，" / "周日 12月27日 10:00 开门". */
export const Phrases = ({ text }: { text: string }) => (
  <>
    {(text.match(/.+?(?:[，。]|\. |$)/g) ?? [text]).map((part) => (
      <Fragment key={part}>
        <span class="phrase">{part.trimEnd()}</span>
        {part.endsWith(" ") && " "}
      </Fragment>
    ))}
  </>
);

/** 休息几天 (T112): a shop's days off in a line: "12月24日到26日休息", or that it's away now and when it's back. */
export function awayWords(away: Away, now: number): string {
  if (isAway(away, now)) return t("restNow", { day: dayWords(backOn(away), getLang()) });
  if (away.from === away.until) return t("restOne", { day: dayWords(away.from, getLang()) });
  // (the month once, where both are in it)
  const [from, until] = [away.from, away.until].map((day) => slotDayWords(day, day).date);
  return t("restRange", { from, until: away.from.slice(0, 7) === away.until.slice(0, 7) ? until.replace(/^(\d+月|[A-Z][a-z]+ )/, "") : until });
}
/** …and when it's back, where that isn't said in it. */
export const backWords = (away: Away, now: number): string => (isAway(away, now) ? "" : t("restBack", { day: dayWords(backOn(away), getLang()) }));

/**
 * 休息几天 (T112): a shop's days off, at the top of its pages from two weeks before: that it's away and when it's back, or
 * which days are coming; and what its people say about it.
 */
export function Rests({ away, now, more }: { away: Away | null | undefined; now: number; /** what that means where it stands */ more?: string }) {
  if (!away) return null;
  const back = backWords(away, now);
  return (
    <div class="rests" role="note" aria-label={t("restLabel")}>
      <IconMoon />
      <div class="rests-words">
        <strong>
          <Phrases text={awayWords(away, now)} />
        </strong>
        {back && <span>{back}</span>}
        {away.say && <Lines class="rests-say" text={away.say} />}
        {more && <span>{more}</span>}
      </div>
    </div>
  );
}

/** The merchant's word that the goods are in: what it means here (`line`), their own line on when and where, and anything more (`children`). */
export function ArrivedNote({ line, note, children }: { line: string; note: string; children?: ComponentChildren }) {
  return (
    <div class="arrived">
      <IconCheck size={18} />
      <div class="arrived-what">
        <strong>{line}</strong>
        {note && <Lines class="arrived-note" text={note} />}
        {children}
      </div>
    </div>
  );
}

/** Show the last answer during a refresh. A slower request for an earlier page or period loses. */
export function useKept<T>(key: string | null, load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(() => key ? kept<T>(key) : null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(!!key);
  const current = useRef(load);
  current.current = load;
  const request = useRef(0);
  const reload = useCallback(async () => {
    const id = ++request.current;
    setLoading(true);
    setError(null);
    try {
      const answer = await current.current();
      if (request.current === id) setData(answer);
    } catch (e) {
      if (request.current === id) setError(e);
    } finally {
      if (request.current === id) setLoading(false);
    }
  }, []);
  useLayoutEffect(() => {
    setData(key ? kept<T>(key) : null);
    if (key) void reload();
    return () => { request.current++; };
  }, [key]);
  // A write made over a kept answer wins over its still-pending refresh.
  const replace = useCallback((next: Parameters<typeof setData>[0]) => {
    request.current++;
    setLoading(false);
    setData(next);
  }, []);
  return { data, setData: replace, error, loading, reload };
}
