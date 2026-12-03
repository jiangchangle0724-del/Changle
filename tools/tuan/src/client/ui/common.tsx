// The parts every page of 跟一单 uses: the bar at the top, a sheet that rises from the bottom, a
// stepper, a button that copies, a line that comes and goes, and a few small drawings.
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { BASE } from "../../base";
import { amountText, dollars, MILLI } from "../../engine/money";
import type { Color } from "../../engine/look";
import { weighed, type ShopKind, type Unit } from "../../engine/types";
import { allCarts, copyText } from "../api";
import { getLang, onLang, setLang, t, unitName, type Key } from "../i18n";

const KIND_WORDS: Record<ShopKind, Key> = { kitchen: "kindKitchen", bakery: "kindBakery", handmade: "kindHandmade", care: "kindCare", farm: "kindFarm", leader: "kindLeader", other: "kindOther" };
/** What kind of shop it is, in words. */
export const kindWord = (kind: ShopKind): string => t(KIND_WORDS[kind] ?? "kindOther");

/** A shop's color (src/engine/look.ts) as the site's token it's lit with, and the ink that reads on it (paper on ink, night on every light). */
export const BRAND_TOKENS: Record<Color, string> = { amber: "--type-tool", coral: "--gel-coral", rose: "--gel-rose", jade: "--gel-jade", sky: "--gel-cyan", violet: "--gel-violet", ink: "--night" };
export const brandStyle = (color: Color): Record<string, string> => ({ "--brand": `var(${BRAND_TOKENS[color] ?? BRAND_TOKENS.amber})`, "--on-brand": color === "ink" ? "var(--color-paper)" : "var(--night)" });

/** Re-render when the language changes. */
export function useLang() {
  const [lang, set] = useState(getLang());
  useEffect(() => onLang(() => set(getLang())), []);
  return lang;
}

/** The page's name, as the phone's tab, history and share sheet show it. */
export function useTitle(text: string | null) {
  const lang = useLang();
  useEffect(() => {
    if (text) document.title = `${text} · ${t("brand")}`;
  }, [text, lang]);
}

/** "$38.00" */
export const money = dollars;
/** "2", "1.5 lb": how much of something, as people say it. */
export const qtyText = (unit: Unit, qty: number): string => (weighed(unit) ? `${amountText(qty)} lb` : String(qty / MILLI));
/** "$38.00 / 袋" */
export const priceText = (price: number, unit: Unit): string => `${dollars(price)} / ${unitName(unit)}`;

type IconProps = { size?: number };
/** A line icon on a 24 grid, in the text's color. */
export const svg = (size: number, children: ComponentChildren, strokeWidth = 2.4) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={strokeWidth} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    {children}
  </svg>
);
export const IconCheck = ({ size = 20 }: IconProps) => svg(size, <path d="M5 12.5l4.5 4.5L19 7.5" />, 3);
export const IconBack = ({ size = 20 }: IconProps) => svg(size, <path d="M14.5 5.5L8 12l6.5 6.5" />);
export const IconClose = ({ size = 20 }: IconProps) => svg(size, <path d="M6 6l12 12M18 6L6 18" />);
export const IconPlus = ({ size = 20 }: IconProps) => svg(size, <path d="M12 5v14M5 12h14" />, 2.8);
export const IconMinus = ({ size = 20 }: IconProps) => svg(size, <path d="M5 12h14" />, 2.8);
export const IconNext = ({ size = 18 }: IconProps) => svg(size, <path d="M9.5 5.5L16 12l-6.5 6.5" />);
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
const IconHome = () =>
  svg(
    22,
    <>
      <path d="M4 10.5L12 4l8 6.5V19a1.500 1.500 0 0 1-1.500 1.500H5.500A1.500 1.500 0 0 1 4 19z" />
      <path d="M9.500 20.500V14h5v6.500" />
    </>,
    2,
  );
const IconBag = () =>
  svg(
    22,
    <>
      <path d="M5 8h14l-1 12H6z" />
      <path d="M9 8V6.500a3 3 0 0 1 6 0V8" />
    </>,
    2,
  );
const IconMe = () =>
  svg(
    22,
    <>
      <circle cx="12" cy="8.500" r="3.500" />
      <path d="M5 20c.800-3.500 3.600-5.500 7-5.500s6.200 2 7 5.500" />
    </>,
    2,
  );
/**
 * The app's three places along the bottom, as a phone app has them: home, the carts, 我的. On
 * those three pages only: a shop's, a group buy's and an order's page have their own way back, and
 * the cart bar at the bottom.
 */
export function TabBar({ at }: { at: "home" | "cart" | "me" }) {
  const carts = allCarts().length;
  const tabs = [
    { key: "home", href: `${BASE}/`, label: t("tabHome"), icon: <IconHome /> },
    { key: "cart", href: `${BASE}/cart`, label: t("tabCart"), icon: <IconBag /> },
    { key: "me", href: `${BASE}/me`, label: t("tabMe"), icon: <IconMe /> },
  ] as const;
  return (
    <nav class="tabbar" aria-label={t("tabsLabel")}>
      {tabs.map((tab) => (
        <a key={tab.key} class="tabbar-tab" href={tab.href} aria-current={at === tab.key ? "page" : undefined}>
          <span class="tabbar-icon">
            {tab.icon}
            {tab.key === "cart" && carts > 0 && (
              <span class="tabbar-badge" aria-hidden="true">
                {carts}
              </span>
            )}
          </span>
          <span>{tab.label}</span>
          {tab.key === "cart" && carts > 0 && <span class="hidden-words">{t("cartsN", { n: carts })}</span>}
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

/** The bar at the top: the tool's name (home), and the language. */
export function TopBar() {
  const lang = useLang();
  return (
    <header class="bar">
      <a class="bar-brand" href={`${BASE}/`}>
        {t("brand")}
      </a>
      <button type="button" class="bar-lang" lang={lang === "zh" ? "en" : "zh-CN"} onClick={() => setLang(lang === "zh" ? "en" : "zh")}>
        {t("switchLang")}
      </button>
    </header>
  );
}

// The sheets on the page, the last on top, and their steps in the page's history. Each open sheet
// has one step, so the phone's back button closes the top sheet only. A sheet closed any other way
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
const step = () => history.pushState({ ...history.state, sheet: true }, "");
function onBack() {
  if (stepsBack > 0) {
    stepsBack -= 1;
    if (!stepsBack)
      for (const open of sheets.filter((open) => open.owed)) {
        open.owed = false;
        step();
      }
    return;
  }
  const top = sheets[sheets.length - 1];
  if (top) top.byBack();
  // (no sheet open: the back button took a step a closed sheet left behind)
  else if (spare > 0) spare -= 1;
}
function release() {
  if (!spare) return;
  if (history.state?.sheet) {
    stepsBack += 1;
    history.go(-spare);
  }
  spare = 0;
}
/** A sheet comes: it takes a step left behind, or adds its own (now, or once a step back has happened). */
function opened(open: Open) {
  sheets.push(open);
  document.documentElement.classList.add("has-sheet");
  if (!listening) {
    listening = true;
    window.addEventListener("popstate", onBack);
  }
  if (spare > 0) spare -= 1;
  else if (stepsBack > 0) open.owed = true;
  else step();
}
/** A sheet goes: off the stack, so the back button is for what's under it. Closed by the back button, its step has gone already; one never added is just not added. */
function closed(open: Open, back: boolean) {
  sheets.splice(sheets.indexOf(open), 1);
  if (!sheets.length) document.documentElement.classList.remove("has-sheet");
  if (back || open.owed) return;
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
export function Sheet({ title, onClose, children, footer, grown = false }: { title: string; onClose: () => void; children: ComponentChildren; footer?: ComponentChildren; grown?: boolean }) {
  useLang();
  const panel = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const shut = useRef(() => {});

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
    opened(open);
    shut.current = () => byPerson(false);
    // (Escape is for the top sheet only, as the back button is)
    const key = (event: KeyboardEvent) => event.key === "Escape" && isTop(open) && shut.current();
    document.addEventListener("keydown", key);
    const el = panel.current;
    if (el && !el.contains(document.activeElement)) (el.querySelector<HTMLElement>("[data-autofocus]") ?? el).focus();
    return () => {
      document.removeEventListener("keydown", key);
      // (closed by the page itself: it just goes)
      leave(false);
      before?.focus?.();
    };
  }, []);

  return (
    <div class="scrim" ref={scrim} onClick={(event) => event.target === event.currentTarget && shut.current()}>
      <div class={grown ? "sheet sheet-grown" : "sheet"} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={panel}>
        <div class="sheet-head">
          <h2>{title}</h2>
          <button type="button" class="icon-btn" aria-label={t("close")} onClick={() => shut.current()}>
            <IconClose />
          </button>
        </div>
        <div class="sheet-body">{children}</div>
        {footer && <div class="sheet-foot">{footer}</div>}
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

export function Stepper({ text, lessLabel, moreLabel, onLess, onMore, canMore = true, large = false, arrives = false }: { text: string; lessLabel: string; moreLabel: string; onLess: () => void; onMore: () => void; canMore?: boolean; large?: boolean; arrives?: boolean }) {
  // (whether it arrived is settled when it first draws: a stepper that was there all along never pops)
  const [arrived] = useState(arrives);
  return (
    <div class={`stepper${large ? " stepper-lg" : ""}${arrived ? " stepper-new" : ""}`}>
      <button type="button" class="step" aria-label={lessLabel} onClick={onLess}>
        <IconMinus size={large ? 22 : 18} />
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
export function CopyButton({ text, label, icon }: { text: string; label: string; icon?: ComponentChildren }) {
  useLang();
  const [state, setState] = useState<"idle" | "done" | "manual">("idle");
  useEffect(() => {
    if (state !== "done") return;
    const timer = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(timer);
  }, [state]);
  return (
    <div class="copy">
      <button type="button" class={icon ? "act" : "btn btn-quiet btn-sm"} onClick={async () => setState((await copyText(text)) ? "done" : "manual")}>
        {state === "done" ? <IconCheck size={icon ? 22 : 18} /> : (icon ?? <IconCopy />)}
        <span aria-live="polite">{state === "done" ? t("copied") : label}</span>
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
export const emailIn = (text: string): string | null => /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/.exec(text)?.[0] ?? null;

/**
 * Text a merchant wrote, beside a button that copies it (or the part of it worth copying). Nothing
 * on these pages can be selected, as on changle.ca: what people need to copy gets a button.
 */
export function Copyable({ text, copy = text, label }: { text: string; copy?: string; label: string }) {
  return (
    <div class="copyable">
      <Lines text={text} />
      <CopyButton text={copy} label={label} />
    </div>
  );
}

/** A short line that comes and goes at the bottom of the screen, with at most one thing to tap. */
export function Toast({ text, action, onAction }: { text: string | null; action?: string; onAction?: () => void }) {
  return (
    <div class="toast-wrap" aria-live="polite">
      {text && (
        <div class="toast">
          {text}
          {action && (
            <button type="button" class="toast-act" onClick={onAction}>
              {action}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Text a merchant wrote, line breaks kept. Always as text: nothing in it is ever markup. */
export function Lines({ text, class: className }: { text: string; class?: string }) {
  return <p class={`lines${className ? ` ${className}` : ""}`}>{text}</p>;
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
