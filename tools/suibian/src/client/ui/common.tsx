import qrcode from "qrcode-generator";
import { Check, ChevronLeft, CircleAlert, House, TriangleAlert } from "lucide-preact";
import { Component, type ComponentChildren, type ComponentType, type JSX } from "preact";
import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import { BASE } from "../../base";
import type { AllergenId, Limits } from "../../engine";
import { ALLERGENS, foodName } from "../../engine";
import type { MemberView, RoomView } from "../../room/protocol";
import { getLang, setLang, t, tx, type Key } from "../i18n";
import { prefs } from "../prefs";
import { getState, send, update, useApp } from "../store";
import { AVATAR_GELS } from "./colors";
import { enter, play } from "../motion";

/**
 * A piece that isn't drawn again while everything handed to it is the same (and the language): in a list
 * of restaurants, a vote redraws its own card and not the twenty others.
 */
export function kept<P extends object>(Inner: (p: P) => JSX.Element | null): ComponentType<P> {
  return class Kept extends Component<P> {
    private lang = getLang();
    shouldComponentUpdate(next: P) {
      const now = this.props as Record<string, unknown>;
      const then = next as Record<string, unknown>;
      return this.lang !== getLang() || Object.keys({ ...now, ...then }).some((k) => now[k] !== then[k]);
    }
    render() {
      this.lang = getLang();
      return <Inner {...(this.props as P)} />;
    }
  };
}

export function Btn(p: { kind?: "primary" | "quiet" | "danger"; wide?: boolean; disabled?: boolean; onClick?: JSX.MouseEventHandler<HTMLButtonElement>; children: ComponentChildren; label?: string; pressed?: boolean; class?: string }) {
  return (
    <button
      type="button"
      class={`btn press ${p.kind ?? ""} ${p.wide ? "wide" : ""} ${p.class ?? ""}`}
      disabled={p.disabled}
      aria-label={p.label}
      aria-pressed={p.pressed}
      onClick={p.onClick}
    >
      {p.children}
    </button>
  );
}

/**
 * Two to four choices in one track; the lit part slides to the one picked (Steve, 2026-12-02: the
 * design and motion pass). Each button keeps aria-pressed and its own data attribute.
 */
export function Segmented<T extends string>(p: { value: T; options: { id: T; label: ComponentChildren; data?: Record<string, string> }[]; onChange: (id: T) => void; label?: string; class?: string }) {
  const i = p.options.findIndex((o) => o.id === p.value);
  return (
    <div class={`segmented ${p.class ?? ""}`} role="group" aria-label={p.label} style={`--n:${p.options.length};--i:${Math.max(0, i)}`}>
      {i >= 0 && <span class="segmented-thumb" aria-hidden="true" />}
      {p.options.map((o) => (
        <button key={o.id} type="button" class="press" {...o.data} aria-pressed={o.id === p.value} onClick={() => o.id !== p.value && p.onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** A phase (or a menu path) enters once. Fixed chrome is never part of the stagger. */
export function MotionScreen({ scene, children }: { scene: string; children: ComponentChildren }) {
  const content = useRef<HTMLDivElement>(null);
  const previous = useRef<string>();
  useLayoutEffect(() => {
    if (!content.current || previous.current === scene) return;
    const first = previous.current === undefined;
    previous.current = scene;
    // A new screen starts at its top, as on a phone: the diet card's 好了, pressed at its foot, used
    // to leave the lobby scrolled past the people at its top.
    // (Asked of the bar, which knows: asking the page where it is would have it laid out twice.)
    if (!first && document.querySelector(".topbar.scrolled")) scrollTo({ top: 0, behavior: "instant" });
    if (scene === "result") return; // The reveal has its own, single sequence.
    if (document.documentElement.dataset.nav) return; // The whole screen is sliding in already.
    const clean = Array.from(content.current.children)
      .filter((el): el is HTMLElement => el instanceof HTMLElement && !el.matches(".dock, .motion-screen, .places, .result-reveal"))
      .map((el, i) => enter(el, i));
    return () => clean.forEach((stop) => stop());
  }, [scene]);
  return <div class="motion-screen" ref={content}>{children}</div>;
}

/** Something open (a sheet, a group of round 1): back closes it first, as the phone's back button does (useBackCloses). */
function closeOpen(e: Event): boolean {
  if (!history.state?.suibianSheet) return false;
  e.preventDefault();
  history.back();
  return true;
}

const STEPS = ["stepGather", "stepCravings", "stepPick", "stepEat"] as const;

/**
 * The bar: back, where you are, the other language. At a table the four steps sit under the title as
 * four pips (2026-12-21: the steps used to be a row of their own, and with the large titles they
 * pushed the first restaurant off an iPhone's screen).
 */
export function TopBar({ title, vars = {}, home, back, tools, noBack, right, step }: {
  title: Key; vars?: Record<string, string | number>; home?: () => void;
  /** One step back inside the page (a table's rounds), instead of leaving it. */
  back?: () => void;
  tools?: boolean; noBack?: boolean; right?: ComponentChildren;
  /** Where the table is, 0 to 3. */
  step?: number;
}) {
  const lang = getLang();
  const other = lang === "zh" ? "en" : "zh";
  const bar = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    // The bar's glass comes once something scrolls under it, as on iOS.
    let frame = 0;
    const sync = () => {
      frame = 0;
      el.classList.toggle("scrolled", scrollY > 2);
    };
    const soon = () => { frame ||= requestAnimationFrame(sync); };
    soon();
    addEventListener("scroll", soon, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", soon);
    };
  }, []);
  return (
    <header class="topbar" ref={bar}>
      <div class="topbar-back">
        {!noBack && back && <button type="button" class="round press back" aria-label={t("stepBack")} onClick={(e) => closeOpen(e) || back()}>
          <ChevronLeft aria-hidden="true" />
        </button>}
        {/* On the first page the way out is changle.ca's own, the same house and word at the top left of every
            game and tool (Steve, 2026-12-22; site/src/ui/HallButton.tsx). An arrow is one step back in here. */}
        {!noBack && !back && tools && <a class="hall press" href="/tools" aria-label={t("toHall")} onClick={(e) => closeOpen(e)}>
          <House aria-hidden="true" /><span>{t("hall")}</span>
        </a>}
        {!noBack && !back && !tools && <a class="round press back" href={`${BASE}/`} aria-label={t("home")} onClick={(e) => { if (closeOpen(e) || !home) return; e.preventDefault(); home(); }}>
          <ChevronLeft aria-hidden="true" />
        </a>}
      </div>
      <div class="topbar-title">
        <h1 lang={lang === "zh" ? "zh-CN" : "en"}>{t(title, vars)}</h1>
        {step === undefined ? (
          // The companion language is outside h1, so the title's name stays one sentence.
          <small lang={other === "zh" ? "zh-CN" : "en"}>{t(title, vars, other)}</small>
        ) : (
          <ol class="pips" aria-label={t("stepsLabel")}>
            {STEPS.map((k, i) => (
              <li key={k} class={i < step ? "done" : i === step ? "now" : undefined} aria-current={i === step ? "step" : undefined}>
                <span class="sr">{t(k)}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
      <div class="topbar-action">{right ?? <LangToggle />}</div>
    </header>
  );
}

/** What to press, always under the thumb. It reserves exactly the space it takes, wrapped lines included. */
export function Dock({ children, status, side, reveal }: {
  children: ComponentChildren;
  /** It comes in with the result's last things. */
  reveal?: boolean;
  /** A line above the buttons, when something needs saying. */
  status?: ComponentChildren;
  /** Before the buttons, in their row: who's done. */
  side?: ComponentChildren;
}) {
  const dock = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = dock.current;
    const page = el?.closest<HTMLElement>("main");
    if (!el || !page) return;
    // <html> is what scrolls, so its scroll padding is the dock's too. Both are written straight on their own
    // element: a variable for everyone to inherit had the phone go through the whole page again. The observer
    // says how tall it is once the page has been laid out anyway, so nothing is laid out just to ask.
    const root = document.documentElement;
    const observer = new ResizeObserver(() => {
      const space = `${el.offsetHeight}px`;
      page.style.paddingBottom = `calc(${space} + var(--space-6))`;
      root.style.scrollPaddingBottom = `calc(${space} + var(--space-4))`;
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.style.scrollPaddingBottom = "";
    };
  }, []);
  return <footer class="dock" ref={dock}>
    <div class="dock-content" data-reveal-move={reveal ? "tail" : undefined}>
      {status && <div class="dock-status">{status}</div>}
      <div class="dock-actions">{side}{children}</div>
    </div>
  </footer>;
}

export function Message({ children, error = false, class: extra = "" }: { children: ComponentChildren; error?: boolean; class?: string }) {
  const Icon = error ? CircleAlert : TriangleAlert;
  return <p class={`${error ? "error" : "warn"} ${extra}`} role={error ? "alert" : undefined}>
    <Icon aria-hidden="true" /><span>{children}</span>
  </p>;
}

const letter = (name: string) => Array.from(name.trim())[0] ?? "?";
/** The same person wears the same color on every phone: their place in the table's order. */
/** Who's at this meal: not the ones left over from the table's last one. */
export const atTable = (v: RoomView): MemberView[] => v.members.filter((m) => !m.absent);

export const colorOf = (v: RoomView, m: MemberView) => AVATAR_GELS[Math.max(0, v.members.findIndex((x) => x.id === m.id)) % AVATAR_GELS.length];

/** Someone at the table: their letter on their color, and a tick once they're set. */
export function Avatar({ v, m, tick }: { v: RoomView; m: MemberView; tick?: boolean }) {
  return <span class={`avatar${m.host ? " host" : ""}${m.online ? "" : " away"}`} style={`--who:${colorOf(v, m)}`}>
    <span aria-hidden="true">{letter(memberName(v, m))}</span>
    {tick && <span class="ready-badge" role="img" aria-label={t("ready")}><Check aria-hidden="true" /></span>}
  </span>;
}

/** Who's done with this round, as faces: the ones still choosing are faint. */
export function Faces({ v }: { v: RoomView }) {
  const here = v.members.filter((m) => m.online);
  const row = useRef<HTMLSpanElement>(null);
  const previous = useRef(new Map<string, boolean>());
  useLayoutEffect(() => {
    for (const el of Array.from(row.current?.children ?? []) as HTMLElement[]) {
      const m = here.find((x) => x.id === el.dataset.face);
      if (m?.done && previous.current.get(m.id) === false) play(el, "dot");
    }
    previous.current = new Map(here.map((m) => [m.id, m.done]));
  });
  const shown = here.slice(0, here.length > 5 ? 4 : 5);
  const done = here.filter((m) => m.done).length;
  return (
    <div class="faces" role="status">
      <span class="face-row" ref={row} aria-hidden="true">
        {shown.map((m) => (
          <span key={m.id} data-face={m.id} class={`face${m.done ? " done" : ""}`} style={`--who:${colorOf(v, m)}`}>
            {m.done ? <Check /> : letter(memberName(v, m))}
          </span>
        ))}
        {here.length > shown.length && <span class="face more num">+{here.length - shown.length}</span>}
      </span>
      <span class="faces-count num"><span aria-hidden="true">{done}/{here.length}</span><span class="sr">{t("waitingOthers", { n: done, m: here.length })}</span></span>
    </div>
  );
}

export function Qr({ text, size }: { text: string; size?: number }) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  return <div class="qr" style={size ? { width: size, height: size } : undefined} dangerouslySetInnerHTML={{ __html: qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true }) }} />;
}


export function Toasts() {
  const { toasts } = useApp();
  return (
    <div class="toasts" role="status" aria-live="polite">
      {toasts.map((x) => (
        <div key={x.id} class="toast">
          {x.text}
        </div>
      ))}
    </div>
  );
}

export function LangToggle() {
  return (
    <button
      type="button"
      class="round press lang"
      aria-label={`${t("langShort")} ${t("lang")}`}
      onClick={() => {
        const l = getLang() === "zh" ? "en" : "zh";
        setLang(l);
        prefs.lang = l;
        if (getState().view) send({ t: "lang", lang: l });
        update({});
      }}
    >
      {t("langShort")}
    </button>
  );
}

export function memberName(v: RoomView, m: MemberView): string {
  if (m.name) return m.name;
  return t("friend", { n: v.members.indexOf(m) + 1 });
}

/** A food someone typed, said or tapped, in the reader's language when it's one we know (foods.ts), as it reads mid-sentence; anything else as typed. */
export function foodWord(name: string): string {
  const known = foodName(name);
  if (!known) return name;
  return getLang() === "en" ? known.en.toLowerCase() : known.zh;
}

/** The allergens as they read mid-sentence in English ("severely allergic to peanuts"). */
const EN_IN_SENTENCE: Record<AllergenId, string> = {
  peanut: "peanuts",
  treenut: "tree nuts",
  shellfish: "shellfish",
  fish: "fish",
  sesame: "sesame",
  soy: "soy",
  chili: "chili",
  egg: "eggs",
  dairy: "dairy",
  gluten: "gluten (wheat)",
};

/** An allergen as it reads in the middle of a sentence, in the reader's language. */
export const allergenWord = (a: AllergenId) => (getLang() === "en" ? EN_IN_SENTENCE[a] : tx(ALLERGENS[a]));

/** "This table: someone doesn't eat peanuts · halal · up to $35" — no names. */
/** `quiet`: nothing at all when nobody has a restriction (round 2, where every line counts). */
export function TableLimits({ l, quiet }: { l: Limits; quiet?: boolean }) {
  const items: string[] = [];
  for (const [a, level] of Object.entries(l.allergies) as [AllergenId, string][]) items.push(t(level === "severe" ? "someoneSevere" : "someoneAvoids", { what: allergenWord(a) }));
  const custom = new Map<string, string>();
  for (const c of l.custom) {
    const what = foodWord(c.name);
    // the same thing tapped in two languages is one line; a severe one wins
    if (c.level === "severe" || !custom.has(what)) custom.set(what, c.level === "severe" ? "someoneSevere" : "someoneAvoids");
  }
  for (const [what, key] of custom) items.push(t(key as "someoneSevere" | "someoneAvoids", { what }));
  if (l.halal) items.push(t("halal"));
  if (l.vegetarian) items.push(t("vegetarian"));
  if (l.budget) items.push(t("budgetUpTo", { n: l.budget }));
  if (quiet && !items.length) return null;
  return (
    <p class="tablelimits">
      <b>{t("tableLimits")}</b> {items.length ? items.join(" · ") : t("noLimits")}
    </p>
  );
}

export function DemoBanner({ demo }: { demo: boolean }) {
  return demo ? <p class="demo">{t("demo")}</p> : null;
}

/**
 * While `open`, the phone's back button (or a swipe back) closes it instead of leaving the table:
 * opening adds a history entry with the same address, closing another way takes it off again.
 */
export function useBackCloses(open: boolean, close: () => void) {
  const latest = useRef(close);
  latest.current = close;
  // A layout effect, so the history entry is there as soon as the sheet is: a quick back press
  // right after opening closes the sheet instead of leaving the table.
  useLayoutEffect(() => {
    if (!open) return;
    history.pushState({ suibianSheet: true }, "");
    let popped = false;
    const onPop = () => {
      popped = true;
      latest.current();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      if (!popped && history.state?.suibianSheet) history.back();
    };
  }, [open]);
}
