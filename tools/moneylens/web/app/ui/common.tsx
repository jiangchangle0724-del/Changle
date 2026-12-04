// The parts every screen of the app uses: the bar at the top, a field for a secret, a button that
// copies, a line that says what went wrong.
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { partsOf } from "../../../src/app/devices";
import type { Opened } from "../../../src/app/door";
import type { Weak } from "../../../src/vault/passphrase";
import { exponentOf } from "../../../src/core/money";
import { getLang, onLang, setLang, t, type Key } from "../i18n";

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
export const IconCopy = () =>
  svg(
    18,
    <>
      <rect x="9" y="9" width="11" height="11" rx="2.5" />
      <path d="M5.5 14.5H5a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 5 3.5h8A1.5 1.5 0 0 1 14.5 5v.5" />
    </>,
    2,
  );
export const IconLock = () =>
  svg(
    18,
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </>,
    2,
  );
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

/** The bar at the top: back to changle.ca's tools, the app's name, the language. */
export function TopBar() {
  const lang = useLang();
  return (
    <header class="bar">
      <a class="bar-back" href="https://changle.ca/tools">
        <IconBack />
        {t("backToTools")}
      </a>
      <span class="bar-brand">
        <svg class="bar-mark" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><rect width="64" height="64" rx="16" /><circle cx="28" cy="28" r="13" /><path d="M38 38l12 12" /></svg>
        <span class="bar-names">
          <span class="bar-name" lang={lang === "zh" ? "zh-CN" : "en"}>{t("brand")}</span>
          <span class="bar-name-other" lang={lang === "zh" ? "en" : "zh-CN"}>{t("brandOther")}</span>
        </span>
      </span>
      <button type="button" class="bar-lang" lang={lang === "zh" ? "en" : "zh-CN"} onClick={() => setLang(lang === "zh" ? "en" : "zh")}>
        {t("switchLang")}
      </button>
    </header>
  );
}

/** A screen's title, which takes the focus when the screen appears, so that a screen reader starts there and the keyboard too. */
export function Title({ children, quiet = false }: { children: ComponentChildren; quiet?: boolean }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus(), []);
  // (quiet: a title that says where things stand, above a screen whose own content leads, as the home's wallet does)
  return (
    <h1 class={quiet ? "title title-quiet" : "title"} tabIndex={-1} ref={ref}>
      {children}
    </h1>
  );
}

/** A moment, in the page's language and this device's own time: the day and the time, and the year when it is not this one. */
export function dateText(at: number): string {
  const date = new Date(at);
  return new Intl.DateTimeFormat(getLang() === "zh" ? "zh-CN" : "en-CA", { ...(date.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }), month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(date);
}

/**
 * A device's name in the page's language: the list of devices' and a passkey's. The server sends a few fixed words
 * ("Chrome on Windows"), and a passkey keeps the same; anything else is shown as it came, as text.
 */
export function named(label: string): string {
  const parts = partsOf(label);
  if (!parts) return label;
  if (parts.browser && parts.system) return t("deviceOn", { browser: parts.browser, system: parts.system });
  return parts.browser ?? parts.system ?? t("deviceBrowser");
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

type SecretProps = {
  id: string;
  label: Key;
  value: string;
  onInput: (value: string) => void;
  /** "new-password" where one is being chosen, "current-password" where one is being entered, "off" for a recovery code. */
  autoComplete: "new-password" | "current-password" | "off";
  /** A recovery code is shown as it is typed, whole (it is longer than a line on a phone), in the type that tells 0 from O. */
  plain?: boolean;
  invalid?: boolean;
  describedBy?: string;
  focus?: boolean;
  disabled?: boolean;
};

/**
 * A field for a passphrase or a recovery code. A passphrase is hidden until "show" is pressed; shown, the field is
 * an ordinary one, which is also what a passphrase in Chinese needs (an input method does not work in a hidden
 * field). Nothing corrects or capitalizes what is typed: the keys pressed are the passphrase.
 */
export function SecretField({ id, label, value, onInput, autoComplete, plain = false, invalid = false, describedBy, focus = false, disabled = false }: SecretProps) {
  useLang();
  const [shown, setShown] = useState(false);
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  useEffect(() => {
    if (focus) ref.current?.focus();
  }, [focus]);
  const shared = {
    id,
    ref,
    value,
    autoComplete,
    autoCorrect: "off",
    spellcheck: false,
    "aria-invalid": invalid ? ("true" as const) : undefined,
    "aria-describedby": describedBy,
    disabled,
  };
  return (
    <div class="field">
      <label class="field-label" for={id}>
        {t(label)}
      </label>
      <div class="field-row">
        {plain ? (
          <textarea
            {...shared}
            class="code-input"
            rows={2}
            autoCapitalize="characters"
            onInput={(event) => onInput(event.currentTarget.value)}
            // (a code has no lines: Enter is "go", as in a field of one line)
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.isComposing) return;
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }}
          />
        ) : (
          <input {...shared} type={shown ? "text" : "password"} autoCapitalize="off" onInput={(event) => onInput(event.currentTarget.value)} />
        )}
        {!plain && (
          <button type="button" class="field-toggle" aria-pressed={shown} onClick={() => setShown(!shown)}>
            {t(shown ? "hide" : "show")}
          </button>
        )}
      </div>
    </div>
  );
}

/** Puts `text` on the clipboard: the browser's own way, or else the old one (an in-app browser often has only that). */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // (fall through to the old way)
  }
  try {
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.className = "copy-scratch";
    document.body.appendChild(field);
    field.select();
    field.setSelectionRange(0, text.length);
    const done = document.execCommand("copy");
    field.remove();
    return done;
  } catch {
    return false;
  }
}

/** Copies `text`. Where the browser will not, it says so, and shows the text in a field to copy by hand. */
export function CopyButton({ text }: { text: string }) {
  useLang();
  const [state, setState] = useState<"idle" | "done" | "manual">("idle");
  useEffect(() => {
    if (state !== "done") return;
    const timer = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(timer);
  }, [state]);
  return (
    <div class="copy">
      <button type="button" class="btn btn-quiet" onClick={async () => setState((await copyText(text)) ? "done" : "manual")}>
        {state === "done" ? <IconCheck /> : <IconCopy />}
        <span aria-live="polite">{t(state === "done" ? "copied" : "copy")}</span>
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
export function SyncLine({ sync }: { sync: Sync }) {
  if (sync === "working" || sync === "done")
    return (
      <p class={sync === "done" ? "sync-state" : "sync-state is-syncing"} role="status">
        <span class="sync-dot" aria-hidden="true" />
        {t(sync === "done" ? "syncDone" : "syncing")}
      </p>
    );
  if (sync === "offline") return <Note tone="warn">{t("syncOffline")}</Note>;
  return "pending" in sync ? <Note tone="warn">{t("syncPending", { n: sync.pending })}</Note> : <Note tone="warn">{t("syncTrouble", { why: sync.why })}</Note>;
}

export function Shell({ back, children, heading = "ledgerTitle" }: { back: () => void; children: ComponentChildren; heading?: Key }) {
  return (
    <section class="hero">
      <Head back={back}>{t(heading)}</Head>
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
export function Head({ back, children }: { back: () => void; children: ComponentChildren }) {
  return (
    <div class="hero-head">
      <button type="button" class="back-btn" onClick={back} aria-label={t("back")}>
        <IconBack />
      </button>
      <Title>{children}</Title>
    </div>
  );
}

/** What to say of a passphrase too weak to keep (VAULT-7), by why. */
export const WEAK: Record<Weak, Key> = { "too-short": "weakTooShort", "too-long": "weakTooLong", pattern: "weakPattern", common: "weakCommon", "few-words": "weakFewWords" };
/** Whether what was said is what the check says of a new passphrase (its gauge says it too, under the field). */
export const isWeak = (key: Key | null | undefined): boolean => key != null && (Object.values(WEAK) as Key[]).includes(key);

/** What to say when a vault did not open. Never that the vault is lost, and a wrapper that does not fit is never a wrong passphrase. */
export function sayOf(result: Exclude<Opened, { ok: true }>, byCode: boolean): { key: Key; values?: Record<string, number>; more?: { key: Key; values?: Record<string, number> } } {
  switch (result.why) {
    case "wrong-secret": {
      const key: Key = byCode ? "wrongCode" : "wrongPassphrase";
      if (result.left === null || result.left > 3) return { key };
      return { key, more: result.left === 0 ? { key: "triesNone" } : { key: "triesLeft", values: { n: result.left } } };
    }
    case "too-many": {
      const minutes = Math.ceil(result.again / 60_000);
      return minutes > 90 ? { key: "tooManyHours", values: { n: Math.ceil(minutes / 60) } } : { key: "tooManyMinutes", values: { n: Math.max(1, minutes) } };
    }
    case "no-secret":
      return { key: "codeTypo" };
    case "no-way":
      return { key: "noWay" };
    case "unsupported":
      return { key: "unsupported" };
    case "changed":
      return { key: "changed" };
    case "busy":
      return { key: "busy" };
    case "offline":
      return { key: "offlineBody" };
    default:
      return { key: "serverBody" };
  }
}
