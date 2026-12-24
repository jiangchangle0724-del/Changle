// The parts every page of 约时间 uses: the bar at the top, a sheet that rises from the bottom and
// can be dragged away, a button that copies, a QR code, and a few small drawings.
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import qrcode from "qrcode-generator";
import type { Activity } from "../../engine";
import { copyText } from "../api";
import { dishArt, PLATE } from "../art/dishes";
import { getLang, onLang, setLang, t } from "../i18n";
import { onKeys, showField } from "../keys";
import { letGo, traced, type Trace } from "../letgo";

/**
 * WeChat's built-in browser. Google won't let anyone sign in there (随便 needs that to open a
 * table), and it opens neither a calendar file nor Google Calendar.
 */
export const inWeChat = (): boolean => /MicroMessenger/i.test(navigator.userAgent);

/** Re-render when the language changes. */
export function useLang() {
  const [lang, set] = useState(getLang());
  useEffect(() => onLang(() => set(getLang())), []);
  return lang;
}

type IconProps = { size?: number };
const svg = (size: number, children: ComponentChildren, strokeWidth = 2.4) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={strokeWidth} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    {children}
  </svg>
);
export const IconCheck = ({ size = 20 }: IconProps) => svg(size, <path d="M5 12.5l4.5 4.5L19 7.5" />, 3);
/** a wave: will try to come */
export const IconWave = ({ size = 20 }: IconProps) => svg(size, <path d="M4 13c2.2-3.5 4.6-3.5 6.8 0s4.6 3.5 6.8 0L20 10" />, 3);
export const IconBack = ({ size = 20 }: IconProps) => svg(size, <path d="M14.5 5.5L8 12l6.5 6.5" />);
/** the way back to changle.ca's front page (lucide's house, as on the site) */
export const IconHouse = ({ size = 20 }: IconProps) =>
  svg(
    size,
    <>
      <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
      <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </>,
  );
export const IconClose = ({ size = 20 }: IconProps) => svg(size, <path d="M6 6l12 12M18 6L6 18" />);
export const IconCopy = ({ size = 18 }: IconProps) =>
  svg(
    size,
    <>
      <rect x="9" y="9" width="11" height="11" rx="2.5" />
      <path d="M5.5 14.5H5a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 5 3.5h8A1.5 1.5 0 0 1 14.5 5v.5" />
    </>,
    2,
  );
export const IconCalendar = ({ size = 18 }: IconProps) =>
  svg(
    size,
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>,
    2,
  );
export const IconClock = ({ size = 18 }: IconProps) =>
  svg(
    size,
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>,
    2,
  );
export const IconPicture = ({ size = 18 }: IconProps) =>
  svg(
    size,
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="M4.5 17l4.5-4.4 3.4 3 3-2.6 4.1 3.6" />
    </>,
    2,
  );
export const IconQr = ({ size = 18 }: IconProps) =>
  svg(
    size,
    <>
      <rect x="4" y="4" width="6" height="6" rx="1" />
      <rect x="14" y="4" width="6" height="6" rx="1" />
      <rect x="4" y="14" width="6" height="6" rx="1" />
      <path d="M14 14h2.5v2.5H14zM20 14v.01M17.5 20H20v-2.5M14 20v.01" />
    </>,
    2,
  );
export const IconStar = ({ size = 14 }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
    <path d="M12 2.8l2.7 5.9 6.4.7-4.8 4.3 1.4 6.3L12 16.8 6.300 20l1.400-6.300-4.800-4.300 6.400-.700z" />
  </svg>
);

/** Less motion, as the phone is set: things then fade, and nothing travels. */
export const still = (): boolean => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** The way an iPhone's sheet comes up: most of the way at once, and a long soft landing. */
export const GLIDE = "cubic-bezier(0.32, 0.72, 0, 1)";

/** Whether a media query holds now, and from now on. */
export function useMedia(query: string): boolean {
  const [on, set] = useState(() => typeof matchMedia === "function" && matchMedia(query).matches);
  useEffect(() => {
    const list = matchMedia(query);
    const change = () => set(list.matches);
    change();
    // (Safari 14 has only the old way to listen)
    if (list.addEventListener) list.addEventListener("change", change);
    else list.addListener(change);
    return () => (list.removeEventListener ? list.removeEventListener("change", change) : list.removeListener(change));
  }, [query]);
  return on;
}

/** 中 | EN: the one in use is lit, a tap changes to the other. */
export function LangSwitch() {
  const lang = useLang();
  return (
    <button type="button" class="bar-lang" onClick={() => setLang(lang === "zh" ? "en" : "zh")}>
      <span data-on={lang === "zh" ? "" : undefined}>中</span>
      <span data-on={lang === "en" ? "" : undefined}>EN</span>
      <span class="sr-only">{t("switchLang")}</span>
    </button>
  );
}

/**
 * The bar at the top, the same on every page: back, the title, the language. On a gathering's page
 * the title is on the page itself, and comes up here once that has scrolled away (`under`).
 */
export function TopBar({ title, back, backLabel, hall, under, heading = false }: { title: string; back: string; backLabel: string; /** back is changle.ca's front page: the house and its word, as at the top left of every game and tool (site/src/ui/HallButton.tsx), in place of an arrow */ hall?: boolean; under?: { current: HTMLElement | null }; /** it is the page's own title: there is no other */ heading?: boolean }) {
  useLang();
  const [passed, setShown] = useState(false);
  const shown = !under || passed;
  const Title = heading ? "h1" : "span";
  // with no title on the page to watch, the bar gets its color as soon as anything goes under it
  const [moved, setMoved] = useState(false);
  useEffect(() => {
    if (under) return setMoved(false);
    const look = () => setMoved(scrollY > 6);
    look();
    addEventListener("scroll", look, { passive: true });
    return () => removeEventListener("scroll", look);
  }, [!under]);
  // the title on the page is another element on each of a gathering's screens: watch the one there is
  const watched = useRef<{ el: HTMLElement; sight: IntersectionObserver } | null>(null);
  useEffect(() => {
    const el = under?.current ?? null;
    if (typeof IntersectionObserver !== "function" || watched.current?.el === (el ?? undefined)) return;
    watched.current?.sight.disconnect();
    watched.current = null;
    if (!el) return setShown(false);
    const sight = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1];
      setShown(!entry.isIntersecting && entry.boundingClientRect.top < 100);
    }, { rootMargin: "-56px 0px 0px 0px" });
    sight.observe(el);
    watched.current = { el, sight };
  });
  useEffect(() => () => watched.current?.sight.disconnect(), []);
  return (
    <header class="bar" data-scrolled={(under ? shown : moved) ? "" : undefined}>
      {hall ? (
        <a class="bar-hall" href={back} aria-label={backLabel}>
          <IconHouse />
          <span>{t("hall")}</span>
        </a>
      ) : (
        <a class="bar-back" href={back} aria-label={backLabel}>
          <IconBack size={22} />
        </a>
      )}
      <Title class="bar-title" data-shown={shown ? "" : undefined} aria-hidden={under ? "true" : undefined}>
        {title}
      </Title>
      <LangSwitch />
    </header>
  );
}

let openSheets = 0;
/** One sheet opening another: the first one's step in the page's history becomes the second's, and the dimming stays as it is. */
let stepBack: ReturnType<typeof setTimeout> | undefined;
let leaving: HTMLElement | null = null;
/**
 * Off to another page. A sheet that has just closed is still taking its step back out of the page's
 * history, and a step back calls off whatever the page was going to: that comes first.
 */
export function leaveFor(url: string): void {
  if (!history.state?.sheet) return location.assign(url);
  let gone = false;
  const go = () => {
    if (gone) return;
    gone = true;
    location.assign(url);
  };
  addEventListener("popstate", go, { once: true });
  // (a page opened again with a sheet's step left in its history: nothing is on its way)
  setTimeout(go, 500);
}
/** Let go past this share of its height, or faster than this (pixels a millisecond), and a sheet goes. */
const FAR = 0.4;
const FLICK = 0.5;

/** The sheet as it was slides away on its own once it's closed, however it was closed: the page under it is ready at once. */
function slideAway(scrim: HTMLElement, from: number) {
  const ghost = scrim.cloneNode(true) as HTMLElement;
  // (a keyboard goes at the same time: it leaves from where it stood on it)
  ghost.style.setProperty("--keys", getComputedStyle(scrim).paddingBottom);
  ghost.setAttribute("aria-hidden", "true");
  ghost.setAttribute("inert", "");
  ghost.classList.add("scrim-leaving");
  document.body.appendChild(ghost);
  leaving = ghost;
  const [body, was] = [ghost.querySelector(".sheet-body"), scrim.querySelector(".sheet-body")];
  if (body && was) body.scrollTop = was.scrollTop;
  const panel = ghost.querySelector<HTMLElement>(".sheet")!;
  const wide = getComputedStyle(scrim).alignItems === "center";
  const away = wide ? { transform: "scale(0.97)", opacity: 0 } : { transform: "translateY(calc(100% + var(--keys)))", opacity: 1 };
  panel.style.transform = "";
  panel.animate([{ transform: wide ? "none" : `translateY(${from}px)`, opacity: 1 }, away], { duration: wide ? 150 : 260, easing: "cubic-bezier(0.32, 0, 0.67, 0)", fill: "forwards" });
  const dim = ghost.querySelector<HTMLElement>(".scrim-dim")!.animate([{ opacity: getComputedStyle(scrim.querySelector(".scrim-dim")!).opacity }, { opacity: 0 }], { duration: wide ? 150 : 260, easing: "ease-out", fill: "forwards" });
  const done = () => {
    ghost.remove();
    if (leaving === ghost) leaving = null;
  };
  dim.onfinish = done;
  dim.oncancel = done;
}

/**
 * A panel that rises from the bottom. It closes on its own button, a tap outside, Escape, the
 * phone's back button (opening it adds a step to the page's history, as the site's sheets do), and
 * by being dragged down by its top: it follows the finger, and goes when let go far enough down or
 * flicked. It can be caught again while it is still moving.
 */
export function Sheet({ title, sub, onClose, children, footer, class: name = "" }: { title: string; /** a smaller line under the title */ sub?: string; onClose: () => void; children: ComponentChildren; footer?: ComponentChildren; class?: string }) {
  useLang();
  const scrim = useRef<HTMLDivElement>(null);
  const dim = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  /** how far down it has been dragged, and whether it was dragged away for good */
  const down = useRef(0);
  const gone = useRef(false);
  const drag = useRef<{ id: number; from: number; at: Trace } | null>(null);

  const place = (y: number) => {
    // above where it rests it gives a little, and less and less
    down.current = y >= 0 ? y : -4 * Math.log1p(-y / 4);
    panel.current!.style.transform = down.current ? `translateY(${down.current}px)` : "";
    dim.current!.style.opacity = down.current > 0 ? String(Math.max(0, 1 - down.current / panel.current!.offsetHeight)) : "";
  };
  /** Stop whatever it is doing, where it is. */
  const hold = () => {
    const el = panel.current!;
    const at = new DOMMatrixReadOnly(getComputedStyle(el).transform).m42;
    for (const running of [...(el.getAnimations?.() ?? []), ...(dim.current!.getAnimations?.() ?? [])]) running.cancel();
    place(at);
  };
  const glide = (to: number, took: number, easing: string, then?: () => void) => {
    const el = panel.current!;
    const [from, height] = [down.current, el.offsetHeight];
    place(to);
    const run = el.animate([{ transform: `translateY(${from}px)` }, { transform: `translateY(${to}px)` }], { duration: took, easing });
    dim.current!.animate([{ opacity: Math.min(1, 1 - from / height) }, { opacity: Math.min(1, 1 - to / height) }], { duration: took, easing });
    if (then) run.onfinish = then;
  };
  const grab = (e: PointerEvent) => {
    if (drag.current || (e.pointerType === "mouse" && e.button !== 0) || (e.target as Element).closest("button")) return;
    if (getComputedStyle(scrim.current!).alignItems === "center") return;
    hold();
    drag.current = { id: e.pointerId, from: e.clientY - down.current, at: [[e.timeStamp, e.clientY]] };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  };
  const pull = (e: PointerEvent) => {
    const now = drag.current;
    if (!now || e.pointerId !== now.id) return;
    now.at = traced(now.at, e.timeStamp, e.clientY);
    place(e.clientY - now.from);
  };
  const drop = (e: PointerEvent) => {
    const now = drag.current;
    if (!now || e.pointerId !== now.id) return;
    drag.current = null;
    const speed = letGo(now.at, e.timeStamp);
    const height = panel.current!.offsetHeight;
    if (e.type === "pointerup" && down.current > 6 && (speed > FLICK || (down.current > height * FAR && speed > -FLICK))) {
      gone.current = true;
      // on from the finger at the speed it had
      return glide(height, still() ? 1 : Math.min(300, Math.max(120, (height - down.current) / Math.max(speed, 1.2))), "linear", () => close.current());
    }
    if (down.current !== 0) glide(0, still() ? 1 : 360, GLIDE);
  };

  useLayoutEffect(() => {
    const el = panel.current!;
    if (typeof el.animate !== "function") return;
    const wide = getComputedStyle(scrim.current!).alignItems === "center";
    if (still()) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 });
    else if (wide) el.animate([{ opacity: 0, transform: "scale(0.96)" }, { opacity: 1, transform: "none" }], { duration: 200, easing: GLIDE });
    else el.animate([{ transform: "translateY(100%)" }, { transform: "none" }], { duration: 420, easing: GLIDE });
    // one sheet after another: the page stays dimmed between them
    if (leaving) leaving.querySelector<HTMLElement>(".scrim-dim")!.style.visibility = "hidden";
    else dim.current!.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "ease-out" });
    const whole = scrim.current!;
    return () => {
      if (!gone.current && !still()) slideAway(whole, Math.max(0, down.current));
    };
  }, []);

  // it stands on a phone's keyboard (keys.ts), with the field being typed in where it can be seen: from
  // wherever it is, on its way up or not, it glides to its new place
  useLayoutEffect(
    () =>
      onKeys(() => {
        const el = panel.current!;
        const was = el.getBoundingClientRect().top;
        return () => {
          showField(el.querySelector<HTMLElement>(".sheet-body")!);
          if (drag.current || gone.current || still() || typeof el.animate !== "function") return;
          for (const running of el.getAnimations()) running.cancel();
          const from = down.current + was - el.getBoundingClientRect().top;
          el.animate([{ transform: `translateY(${from}px)` }, { transform: `translateY(${down.current}px)` }], { duration: 360, easing: GLIDE });
        };
      }),
    [],
  );

  useLayoutEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    openSheets += 1;
    document.documentElement.classList.add("has-sheet");
    if (stepBack !== undefined && history.state?.sheet) clearTimeout(stepBack);
    else history.pushState({ sheet: true }, "");
    stepBack = undefined;
    let byBack = false;
    const back = () => {
      byBack = true;
      close.current();
    };
    const key = (event: KeyboardEvent) => event.key === "Escape" && close.current();
    window.addEventListener("popstate", back);
    document.addEventListener("keydown", key);
    // focus goes into the sheet: to the field it asks for, if it has one, and never away from
    // something inside it that already has it (a field someone is typing in)
    const el = panel.current;
    if (el && !el.contains(document.activeElement)) (el.querySelector<HTMLElement>("[data-autofocus]") ?? el).focus({ preventScroll: true });
    // more words than fit and nothing among them to press: the arrow keys still have to reach them
    const body = el?.querySelector<HTMLElement>(".sheet-body");
    if (body && body.scrollHeight > body.clientHeight && !body.querySelector("a, button, input, select, textarea")) body.tabIndex = 0;
    return () => {
      window.removeEventListener("popstate", back);
      document.removeEventListener("keydown", key);
      openSheets -= 1;
      if (!openSheets) document.documentElement.classList.remove("has-sheet");
      // closed some other way: take the step back out of the history, unless another sheet takes it over
      if (!byBack && history.state?.sheet)
        stepBack = setTimeout(() => {
          stepBack = undefined;
          history.back();
        });
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  return (
    <div class="scrim" ref={scrim}>
      <div class="scrim-dim" ref={dim} onClick={onClose} />
      <div class={`sheet ${name}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={panel}>
        <div class="sheet-head" onPointerDown={grab} onPointerMove={pull} onPointerUp={drop} onPointerCancel={drop}>
          <i class="sheet-grip" aria-hidden="true" />
          <h2>
            {title}
            {sub && <small>{sub}</small>}
          </h2>
          <button type="button" class="icon-btn" aria-label={t("close")} onClick={onClose}>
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
 * Copies `text`. If the phone won't (an old WeChat), the text appears in a field that can be
 * pressed, selected and copied by hand.
 */
export function CopyButton({ text, label, kind = "quiet", icon = true, manual = false }: { text: string; label: string; kind?: "ink" | "quiet"; icon?: boolean; /** it is known not to work here: the field is there from the start */ manual?: boolean }) {
  useLang();
  const [state, setState] = useState<"idle" | "done" | "manual">(manual ? "manual" : "idle");
  useEffect(() => {
    if (state !== "done") return;
    const timer = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(timer);
  }, [state]);
  return (
    <div class="copy">
      <button type="button" class={`btn btn-${kind}`} onClick={async () => setState((await copyText(text)) ? "done" : "manual")}>
        {state === "done" ? <IconCheck size={18} /> : icon ? <IconCopy /> : null}
        <span aria-live="polite">{state === "done" ? t("copied") : label}</span>
      </button>
      {state === "manual" && (
        <label class="copy-manual">
          {/* words of more than one line (a message with its link under it) keep their lines */}
          <span>{t(text.includes("\n") ? "copyByHandText" : "copyByHand")}</span>
          {text.includes("\n") ? (
            <textarea readOnly rows={text.split("\n").length + 1} value={text} onFocus={(event) => event.currentTarget.select()} />
          ) : (
            <input type="text" readOnly value={text} onFocus={(event) => event.currentTarget.select()} />
          )}
        </label>
      )}
    </div>
  );
}

/**
 * A QR code on white card stock (a scanner needs dark on light). With an activity its dish stands
 * in the middle: the code then carries a quarter more than it needs, and the dish hides under a
 * tenth of it.
 */
export function Qr({ text, label, activity }: { text: string; label: string; activity?: Activity }) {
  const qr = qrcode(0, activity ? "Q" : "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let path = "";
  for (let row = 0; row < n; row++) for (let col = 0; col < n; col++) if (qr.isDark(row, col)) path += `M${col + 4} ${row + 4}h1v1h-1z`;
  const plate = n * 0.27;
  const middle = (n + 8) / 2;
  return (
    <svg class={activity ? "qr" : "qr qr-small"} viewBox={`0 0 ${n + 8} ${n + 8}`} role="img" aria-label={label}>
      <rect class="qr-paper" width={n + 8} height={n + 8} rx="3" />
      <path class="qr-ink" d={path} shape-rendering="crispEdges" />
      {activity && (
        <>
          <circle class="qr-paper" cx={middle} cy={middle} r={plate / 2 + 0.6} />
          <g transform={`translate(${middle - plate / 2} ${middle - plate / 2}) scale(${plate / 96})`} dangerouslySetInnerHTML={{ __html: PLATE + dishArt(activity) }} />
        </>
      )}
    </svg>
  );
}

/**
 * "3 个人里 2 个有空，老王 尽量来": a number stays on the line of what it counts, and a name with what's
 * said of it (with the Chinese lines' keep-all, a line ends at a comma, not before "个" or "尽量来").
 */
export const glued = (text: string): string => text.replace(/(\d) (?=个)/g, "$1\u00a0").replace(/ (?=尽量来)/g, "\u00a0").replace(/ will try/g, "\u00a0will\u00a0try");

/** Text whose times stay on one line: a line never ends at "19:30–", "16–" or "4–11". */
export function Keep({ text }: { text: string }) {
  const parts = text.split(/(\d{1,2}(?::\d{2})?(?: [ap]m)?–(?:\d{1,2}(?::\d{2})?(?: [ap]m| 点)?|midnight))/);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 ? (
          <span key={i} class="nowrap">
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}

/** A short line that comes and goes near the bottom of the screen; with `action`, it carries one thing to press. `low`: there is no button at the bottom to stay clear of. */
export function Toast({ text, action, low = false }: { text: string | null; action?: { label: string; run: () => void }; low?: boolean }) {
  return (
    <div class="toast-wrap" aria-live="polite" data-low={low ? "" : undefined}>
      {text && (
        <div class="toast" key={text} data-action={action ? "" : undefined}>
          <span>
            <Keep text={text} />
          </span>
          {action && (
            <button type="button" class="toast-btn" onClick={action.run}>
              {action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** What there is to do now, always at the bottom under the thumb: one main button, at most a small one beside it. */
export function Foot({ children, class: name = "" }: { children: ComponentChildren; class?: string }) {
  return (
    <div class={`foot ${name}`}>
      <div class="foot-in">{children}</div>
    </div>
  );
}
