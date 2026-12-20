// The parts every screen of the app uses: the bar at the top, a field for a secret, a button that
// copies, a line that says what went wrong.
import { createContext, type ComponentChildren } from "preact";
import { useContext, useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { standalone } from "./install";
import type { AccountKind } from "../../../src/core/model";
import { exponentOf } from "../../../src/core/money";
import { getLang, onLang, setLang, t, type Key } from "../first-words";
import type { Trouble } from "../../../src/vault/sync";

/** Re-render when the language changes. */
export function useLang() {
  const [lang, set] = useState(getLang());
  useEffect(() => onLang(() => set(getLang())), []);
  return lang;
}

const svg = (size: number, children: ComponentChildren, strokeWidth = 2.4) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={strokeWidth} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    {children}
  </svg>
);
export const IconBack = () => svg(20, <path d="M14.5 5.5L8 12l6.5 6.5" />);
export const IconCheck = () => svg(18, <path d="M5 12.5l4.5 4.5L19 7.5" />, 3);
/** The vault open: the lock's shackle up. */
export const IconOpen = () =>
  svg(
    20,
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
      <path d="M8 10.5V7.5a4 4 0 0 1 7.6-1.8" />
    </>,
    2,
  );
/** A bin: taking something out. */
export const IconBin = () =>
  svg(
    20,
    <>
      <path d="M4.5 7h15M9.5 7V5.2A1.2 1.2 0 0 1 10.7 4h2.6a1.2 1.2 0 0 1 1.2 1.2V7" />
      <path d="M6.5 7l.8 11.1a2 2 0 0 0 2 1.9h5.4a2 2 0 0 0 2-1.9L17.5 7M10.2 11v5M13.8 11v5" />
    </>,
    2,
  );
/** A warning is never told by its color alone (amber is also the tools' own color): it carries this sign. */
export const IconWarn = () =>
  svg(
    20,
    <>
      <path d="M12 4.5l8.5 14.5h-17z" />
      <path d="M12 10.5v3.5M12 17v.01" />
    </>,
    2,
  );

/** An installed demo needs a way back to the app without going through the main site. */
export function TopBar({ backToApp = false, language = false }: { backToApp?: boolean; language?: boolean }) {
  const lang = useLang();
  return (
    <header class="bar">
      {(backToApp || !standalone()) && <a class="bar-back" href={backToApp ? "/" : "https://changle.ca/tools"}>
        <IconBack />
        {t(backToApp ? "back" : "backToTools")}
      </a>}
      <span class="bar-brand">
        <svg class="bar-mark" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><rect width="64" height="64" rx="16" /><circle cx="28" cy="28" r="13" /><path d="M38 38l12 12" /></svg>
        <span class="bar-names">
          <span class="bar-name" lang={lang === "zh" ? "zh-CN" : "en"}>{t("brand")}</span>
          <span class="bar-name-other" lang={lang === "zh" ? "en" : "zh-CN"}>{t("brandOther")}</span>
        </span>
      </span>
      <span class="bar-title" aria-hidden="true" />
      {language && <button type="button" class="bar-lang" lang={lang === "zh" ? "en" : "zh-CN"} onClick={() => setLang(lang === "zh" ? "en" : "zh")}>
        {t("switchLang")}
      </button>}
    </header>
  );
}

/** Fit the real words, including after a font loads or the phone turns. At large text zoom
 * allow a second line rather than losing the end of the heading. */
function fitTitle(heading: HTMLElement, small: HTMLElement) {
  for (const el of [heading, small]) {
    delete el.dataset.fit;
    for (const size of el === heading ? ["2xl", "xl", "lg", "md", "sm", "xs"] : ["md", "sm", "xs"]) {
      if (el.scrollWidth <= el.clientWidth) break;
      el.dataset.fit = size;
    }
  }
}

/** The heading keeps focus and is the only copy announced. The bar borrows its words only
 * once the whole heading has passed under the bar, including on a restored history step. */
export function Title({ children, quiet = false, large = false, home = false }: { children: ComponentChildren; quiet?: boolean; large?: boolean; home?: boolean }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus(), []);
  useLayoutEffect(() => {
    const heading = ref.current!;
    if (!large || typeof children !== "string") return;
    const small = heading.closest(".page")!.querySelector<HTMLElement>(".bar-title")!;
    const bar = small.parentElement!;
    small.textContent = children;
    const fit = () => fitTitle(heading, small);
    fit();
    const resize = new ResizeObserver(fit);
    resize.observe(heading);
    resize.observe(small);
    const observer = new IntersectionObserver(([entry]) => {
      bar.toggleAttribute("data-settled", !!entry && !entry.isIntersecting && entry.boundingClientRect.bottom <= bar.getBoundingClientRect().bottom);
    }, { rootMargin: `-${bar.getBoundingClientRect().bottom}px 0px 0px` });
    observer.observe(heading);
    return () => {
      observer.disconnect();
      resize.disconnect();
      bar.removeAttribute("data-settled");
      small.textContent = "";
    };
  }, [large, children]);
  // (quiet: a title that says where things stand, above a screen whose own content leads, as the home's wallet does)
  return (
    <h1 class={quiet ? "title title-quiet" : large ? "title title-large" : "title"} tabIndex={-1} ref={ref} data-home={home ? "" : undefined}>
      {children}
    </h1>
  );
}

const KIND_KEY: Record<AccountKind, Key> = { chequing: "kindChequing", savings: "kindSavings", credit: "kindCredit" };
/** The kind of an account, in words. */
export const kindText = (kind: AccountKind): string => t(KIND_KEY[kind]);

/** A moment, in the page's language and this device's own time: the day and the time, and the year when it is not this one. */
export function dateText(at: number): string {
  const date = new Date(at);
  return new Intl.DateTimeFormat(getLang() === "zh" ? "zh-CN" : "en-CA", { ...(date.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }), month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(date);
}

/** Sentences one after another, as the page's language writes them: in Chinese with nothing between, in English with a space. */
export const sentences = (...said: string[]): string => said.join(getLang() === "zh" ? "" : " ");

/**
 * An amount of money in the smallest unit of its currency (cents), as it is written in Canada whichever language the
 * page is in: "-$4.50" for Canadian dollars, "-US$4.50" for American ones.
 */
export function moneyText(minor: number, currency: string): string {
  // as many decimals as the readers count in this currency (core/money.ts), whatever the browser's own table says:
  // the amount shown before saving is the amount saved
  const digits = exponentOf(currency);
  const shown = new Intl.NumberFormat("en-CA", { style: "currency", currency, signDisplay: "exceptZero", minimumFractionDigits: digits, maximumFractionDigits: digits });
  return shown.format(minor / 10 ** digits);
}

/** An amount with no plus sign: how much came in or went out, rather than which way it went ("$4.50"; "-$4.50" below zero). */
export function amountText(minor: number, currency: string): string {
  const digits = exponentOf(currency);
  const shown = new Intl.NumberFormat("en-CA", { style: "currency", currency, signDisplay: "auto", minimumFractionDigits: digits, maximumFractionDigits: digits });
  return shown.format(minor / 10 ** digits);
}

/** What went wrong, what was done, or what to know, in a line with a sign. Read out when it appears. */
/** `quiet`: said to screen readers only, where the same words are already on the screen beside what they are about. */
export function Note({ tone = "plain", quiet = false, children }: { tone?: "plain" | "done" | "warn" | "error"; quiet?: boolean; children: ComponentChildren }) {
  return (
    <p class={`note note-${tone}${quiet ? " sr-only" : ""}`} role={tone === "error" ? "alert" : "status"}>
      {tone === "done" ? <IconCheck /> : tone !== "plain" && <IconWarn />}
      <span>{children}</span>
    </p>
  );
}

export type Sync = "working" | "done" | "offline" | { pending: number } | { why: string };

/** A device's calendar day, without converting it to UTC. */
export const todayHere = (): string => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** Hand a file made on this device to the browser, then release its temporary URL. */
export function downloadText(text: string, name: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.hidden = true;
  try {
    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();
    // Safari on a phone can still be reading the file a moment after the click: let go of it a minute later.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}

/**
 * Where the records stand with the server. In step, or on the way there, it is a small mark at the screen's top right,
 * out of the content's way (the screen's `.hero` holds it); anything to act on is a note in the screen itself.
 */
/**
 * What a person reads for each way a sync can stop (`Trouble`; "device": this browser's storage failed), in words, with
 * what to do: a code alone says nothing to them. Every way has its words, or this does not compile.
 */
const SYNC_WHY: Record<Exclude<Trouble, "offline"> | "device", Key> = {
  "wrong-vault": "syncWhyGone",
  "server-older": "syncWhyOlder",
  newer: "syncWhyNewer",
  unreadable: "syncWhyUnreadable",
  malformed: "syncWhyUnreadable",
  "too-big": "syncWhyTooBig",
  "quota-bytes": "syncWhyFull",
  "quota-writes": "syncWhyWrites",
  "bad-request": "syncWhyServer",
  "bad-reply": "syncWhyServer",
  busy: "syncWhyBusy",
  device: "syncWhyDevice",
};

/** 所有同步屏幕通往同一处恢复入口。 All syncing screens use the same recovery destination. */
export const SyncRecovery = createContext<(() => void) | null>(null);

export function SyncLine({ sync, recovery = false, open = false }: { sync: Sync; recovery?: boolean; open?: boolean }) {
  const resolve = useContext(SyncRecovery);
  // (open: the home's chip, where the open lock says the records are open, now the heading is the month: C74)
  if (sync === "working" || sync === "done")
    return (
      <p class={sync === "done" ? "sync-state" : "sync-state is-syncing"} role="status">
        {open ? <span class="sync-lock" role="img" aria-label={t("syncOpenLabel")}><IconOpen /></span> : <span class="sync-dot" aria-hidden="true" />}
        {t(sync === "done" ? "syncDone" : "syncing")}
      </p>
    );
  if (sync === "offline") return <Note tone="warn">{t("syncOffline")}</Note>;
  if ("pending" in sync) return <Note tone="warn">{t("syncPending", { n: sync.pending })}</Note>;
  const said = Object.hasOwn(SYNC_WHY, sync.why) ? SYNC_WHY[sync.why as keyof typeof SYNC_WHY] : null;
  return <>
    <Note tone="warn">{said ? t(said) : t("syncTrouble", { why: sync.why })}</Note>
    {sync.why === "server-older" && !recovery && resolve && <button type="button" class="btn btn-quiet" onClick={resolve}>{t("syncResolve")}</button>}
  </>;
}

export function Shell({ back, children, heading = "ledgerTitle", aside }: { back: () => void; children: ComponentChildren; heading?: Key; aside?: ComponentChildren }) {
  return (
    <section class="hero">
      <Head back={back} aside={aside}>{t(heading)}</Head>
      {children}
    </section>
  );
}

/** A few steps and where a screen stands among them, a line each, filled up to this one (making a vault, importing). */
export function StepBar({ names, at, label }: { names: readonly Key[]; at: number; label: Key }) {
  useLang();
  return (
    <ol class="steps" aria-label={t(label)}>
      {names.map((name, i) => (
        <li key={name} class={`step${i < at ? " is-done" : i === at ? " is-now" : ""}`} aria-current={i === at ? "step" : undefined}>
          {i < at && <IconCheck />}
          <span>{t(name)}</span>
          {i < at && <span class="sr-only">{t("stepDone")}</span>}
        </li>
      ))}
    </ol>
  );
}

/**
 * A period, chosen from its list or stepped through one at a time: one joined control, the step back, the list, the
 * step on (the overview's month, the review's, the year report's year). `periods` in the list's own order; stepping
 * goes by time.
 */
export function PeriodPick({ id, label, value, periods, text, choose, before, after }: { id: string; label: Key; value: string; periods: readonly string[]; text: (period: string) => string; choose: (period: string) => void; before: Key; after: Key }) {
  const inOrder = [...periods].sort();
  const at = inOrder.indexOf(value);
  const earlier = at > 0 ? inOrder[at - 1] : undefined;
  const later = at >= 0 && at < inOrder.length - 1 ? inOrder[at + 1] : undefined;
  return (
    <div class="period">
      <button type="button" class="period-step" aria-label={t(before)} disabled={earlier === undefined} onClick={() => earlier !== undefined && choose(earlier)}>
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14.5 6 8.5 12l6 6" /></svg>
      </button>
      <label class="sr-only" for={id}>{t(label)}</label>
      <select id={id} value={value} onChange={(e) => choose(e.currentTarget.value)}>
        {periods.map((p) => <option key={p} value={p}>{text(p)}</option>)}
      </select>
      <button type="button" class="period-step" aria-label={t(after)} disabled={later === undefined} onClick={() => later !== undefined && choose(later)}>
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m9.5 6 6 6-6 6" /></svg>
      </button>
    </div>
  );
}

/** A screen's head: the way back, a round button level with the title, so that the screen's top is one line. */
export function Head({ back, children, aside }: { back: () => void; children: string; aside?: ComponentChildren }) {
  return (
    <div class="hero-head">
      <button type="button" class="back-btn" onClick={back} aria-label={t("back")}>
        <IconBack />
      </button>
      <Title large>{children}</Title>
      {aside}
    </div>
  );
}
