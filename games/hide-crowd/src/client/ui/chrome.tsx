// The frame around the game, in changle.ca's look (site/src/ui and docs/DESIGN.md in the site's
// code): the top bar, bilingual titles, sheets that rise from the bottom and close on the phone's
// back button, switches, and a few line icons drawn on a 24 grid.
import type { ComponentChildren } from "preact";
import { useEffect, useId, useLayoutEffect, useRef } from "preact/hooks";
import { other, t, type Key } from "../i18n";

/** Line icons, 24 x 24, stroked (drawn for this game). */
const ICONS = {
  back: "M15 5l-7 7 7 7",
  // the way back to changle.ca's front page (lucide's house, as on the site)
  house: "M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  help: "M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18zM9.6 9.4a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.7M12 17h.01",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  full: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  exitFull: "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5",
  tv: "M3 5h18v12H3zM8 21h8M12 17v4",
  close: "M6 6l12 12M18 6L6 18",
  people: "M9 11a3.5 3.5 0 1 0 0-7a3.5 3.5 0 0 0 0 7zM2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 4.3a3.5 3.5 0 0 1 0 6.4M18.5 14.8c1.7.8 2.8 2.6 3 5.2",
  eye: "M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6a3 3 0 0 0 0 6z",
  play: "M8 5.5v13l10.5-6.5z",
  pause: "M9 6v12M15 6v12",
  // (as iOS draws them: Share, Add to Home Screen)
  share: "M12 3.5v11M8 7.5l4-4 4 4M8.5 10.5H6v10h12v-10h-2.5",
  addSquare: "M5 5h14v14H5zM12 8.5v7M8.5 12h7",
  phone: "M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM11 18h2",
  // the ferry (a hull, a cabin, its funnel) and the opera gong on its stand
  ship: "M3 15h18l-2.5 4.5h-13zM6 15v-4h10v4M9 11V7.5h3V11M10.5 5.5v2",
  gong: "M12 17a5 5 0 1 0 0-10a5 5 0 0 0 0 10zM4 4v17M20 4v17M4 4h16M12 4v3M11 12h2",
  // the theatre's follow spot: the lamp, its beam, and its pool on the floor
  spot: "M5 3.5l5 2-1.6 3.6-5-2zM8.6 7.6L18 19M5.4 6.2L8 19M8 20.5c0 .8 2.2 1.5 5 1.5s5-.7 5-1.5S15.8 19 13 19s-5 .7-5 1.5z",
  // the transit hall's lights going out: a bulb, struck through
  bulb: "M9 18h6M10 21h4M8.5 14.5A6 6 0 1 1 15.5 14.5c-.6.5-1 1.2-1 2V17h-5v-.5c0-.8-.4-1.5-1-2zM3.5 3.5l17 17",
  // the seawall's bike: two wheels, the frame, the saddle and the bars
  bike: "M9 16.5a3.5 3.5 0 1 1-7 0a3.5 3.5 0 0 1 7 0zM22 16.5a3.5 3.5 0 1 1-7 0a3.5 3.5 0 0 1 7 0zM5.5 16.5L9.5 10h6.5M12 16.5l-2.5-7.5M12 16.5h-6.5M12 16.5L16 10l2.5 6.5M16 10l-1-3h2.5M8 9h3",
  // the theatre's drill: a fist, its knuckles on top and the thumb across
  fist: "M6 10.5V9a2 2 0 0 1 2-2h8a3 3 0 0 1 3 3v4a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6zM9.5 7v3.5M13 7v3.5M16.5 7.5v3M6 12.5h5a1.5 1.5 0 0 0 0-3H6",
  check: "M5 12.5l4.5 4.5L19 7.5",
  // another flavour for your 团子
  swap: "M4 9h13l-3.5-3.5M20 15H7l3.5 3.5",
  // Distract: a shout across the crowd
  burst: "M12 2.5l2 5 4.8-2.3L16.5 10l5 2-5 2 2.3 4.8-4.8-2.3-2 5-2-5-4.8 2.3L7.5 14l-5-2 5-2-2.3-4.8L10 7.5z",
  // the line to the room: a wireless signal
  signal: "M3 9.5a13 13 0 0 1 18 0M6.3 13a8.3 8.3 0 0 1 11.4 0M9.5 16.400a3.8 3.8 0 0 1 5 0M12 19.500h.01",
  sound: "M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11",
  // the crowd leaving at the end of a round: out through a door
  leave: "M10 4.5H5.5v15H10M14 8l4 4-4 4M18 12H9",
  // what to play: a cup, a flame, someone standing stock still (arms out, one leg up)
  cup: "M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1.4 4.6 3.4 4.9M17 6h3c0 3-1.4 4.6-3.4 4.9M12 14v4M8.5 20h7",
  flame: "M12 3c.8 3.6 5.5 5.2 5.5 10.4a5.5 5.5 0 0 1-11 0c0-2.6 1.6-3.6 2-6 1.4.7 2 1.8 2.1 3.2C11.800 8.800 12.500 6.400 12 3z",
  statue: "M12 6.500a2 2 0 1 0 0-4a2 2 0 0 0 0 4zM12 7v7M12 9l-6 1.500M12 9l6 1.500M12 14l-2.500 7.500M12 14l3.500 1.500-1.500 3.500",
  // 闯关: a level not open yet, and the map of them (folded in three, the trail across it)
  lock: "M7.5 11V8a4.5 4.5 0 0 1 9 0v3M5.5 11h13v9h-13zM12 14.5v2.5",
  map: "M3.5 6.5l5.5-2.5 6 2.5 5.5-2.5v13.5l-5.5 2.5-6-2.5-5.5 2.5zM9 4v13.5M15 6.5V20",
  // the round's winner, on the results
  crown: "M4.5 19h15M5.5 16L3.5 7.5l5 3.5L12 4.5l3.5 6.5 5-3.5-2 8.5z",
  note: "M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0a2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0a2.5 2.5 0 0 1 5 0zM9 10l10-2",
  // Safari's page menu, as iOS draws it at the left of the address bar: three lines since iOS 27, a box over two before
  pageMenu: "M4 7h16M4 12h16M4 17h10",
  pageBox: "M6 3.5h12a2 2 0 0 1 2 2V10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5.5a2 2 0 0 1 2-2zM4 16h16M4 20.5h10.5",
  // the night market: a firework, and the four stalls' snacks (squid on a stick, fish balls on a
  // skewer, bubble tea with its straw and pearls, a tornado potato)
  firework: "M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8",
  // a firecracker: the tube with its band, the fuse, and the spark on it
  cracker: "M3 17l9-9 4 4-9 9zM7.5 12.5l4 4M14 10c1-1 1.5-2.5 3-3M19.5 2.5v2.5M22 5h-2.5M21.3 3.2l-1.6 1.6",
  squid: "M12 2.5l4.5 8h-9zM9 10.5l-1.2 4.5M11 10.5l-.4 5M13 10.5l.4 5M15 10.5l1.2 4.5M12 10.5v11",
  fishball: "M12 2v20M14.6 6.2a2.6 2.6 0 1 1-5.2 0a2.6 2.6 0 0 1 5.2 0zM14.6 12a2.6 2.6 0 1 1-5.2 0a2.6 2.6 0 0 1 5.2 0zM14.6 17.8a2.6 2.6 0 1 1-5.2 0a2.6 2.6 0 0 1 5.2 0z",
  tea: "M7 9h10l-1.3 12H8.3zM6 9h12M8.5 6.5h7l1 2.5h-9zM13 6.5l2.5-4M10 17h.01M12 18.5h.01M14 17h.01",
  potato: "M12 2.5v19M8.5 6l7 1.6M8 9.8l8 1.6M8 13.6l8 1.6M8.6 17.4l6.8 1.4",
  // the seawall's four views: the bridge (two towers, the cable sagging between), the mountains with
  // snow on top, a seaplane on its floats, and the sails of the pier's roof
  bridge: "M2 18h20M7 18V6M17 18V6M2 9c2.5 0 4-1 5-3c2 6.5 8 6.5 10 0c1 2 2.5 3 5 3M10 18v-5M12 18v-4M14 18v-5",
  mountain: "M2 19l6.5-11 4 6 3-4.5L22 19zM6.4 11.5l2.1-1.7 2 1.5",
  seaplane: "M3 11h13l3-3h2l-1.5 4.5H4.5zM8 11l-2-4.5M11 11l2.5-5M5 18h13M8 13.5V18M15 13.5V18",
  sails: "M3 18h18M5 18l4-11 2 11M11 18l4-13 4.5 13M2.5 21h19",
  // the transit hall's train doors: two leaves sliding apart, their handles, the lamp above
  trainDoor: "M5 5h14v16H5zM12 5v16M9.5 12v2.5M14.5 12v2.5M10 2.5h4",
  // the theatre's lanterns: the cap, the round paper body, its ribs, the tassel
  lantern: "M12 2v2.5M8.5 4.5h7M6.5 11.5c0-3.3 2.5-6 5.5-6s5.5 2.7 5.5 6-2.5 6-5.5 6-5.5-2.7-5.5-6zM12 5.5v12M8.5 17.5h7M12 17.5v4"
} as const;
export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg class="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

/** A title in both languages: the reader's leads, the other rides beneath it, smaller. */
export function BiTitle({ k, size = "sm", vars }: { k: Key; size?: "sm" | "md" | "lg" | "xl"; vars?: Record<string, string | number> }) {
  return (
    <span class={`bi-title bi-${size}`}>
      <span>{t(k, vars)}</span>
      <span>{other(k, vars)}</span>
    </span>
  );
}

export function IconButton(props: { icon: IconName; label: string; onClick: () => void; pressed?: boolean; class?: string }) {
  return (
    <button type="button" class={`icon-btn ${props.class ?? ""}`} aria-label={props.label} title={props.label} aria-pressed={props.pressed} onClick={props.onClick}>
      <Icon name={props.icon} />
    </button>
  );
}

/** changle.ca's front page: the same house and word at the top left of every game and tool there (Steve, 2026-12-22; site/src/ui/HallButton.tsx). */
export function Hall() {
  return (
    <a class="hall-btn" href="/" aria-label={t("toHall")}>
      <Icon name="house" size={20} />
      <span>{t("hall")}</span>
    </a>
  );
}

/**
 * The game's top bar: one step back on the left (`hall`: the way out of the game instead), the bilingual title in the
 * middle, the extras on the right. `tabs`: in the title's place where there's room for them, or on a line of their own under it.
 */
export function TopBar(props: { hall?: boolean; onBack?: () => void; backLabel?: string; right?: ComponentChildren; tabs?: ComponentChildren }) {
  return (
    <header class={`topbar${props.tabs ? " has-tabs" : ""}`}>
      <div class="topbar-side">{props.hall ? <Hall /> : props.onBack && <IconButton icon="back" label={props.backLabel ?? t("back")} onClick={props.onBack} />}</div>
      <div class="topbar-title">
        <BiTitle k="title" />
      </div>
      <div class="topbar-side topbar-right">{props.right}</div>
      {props.tabs && <div class="topbar-tabs">{props.tabs}</div>}
    </header>
  );
}

/** An on/off switch with its label (a real checkbox underneath, so keyboards and readers know it). */
export function Switch(props: { label: string; hint?: string; on: boolean; disabled?: boolean; onChange: (on: boolean) => void }) {
  const id = useId();
  return (
    <label class={`switch-row${props.disabled ? " is-disabled" : ""}`} for={id}>
      <span class="switch-text">
        <span class="switch-label">{props.label}</span>
        {props.hint && <span class="switch-hint">{props.hint}</span>}
      </span>
      <input id={id} type="checkbox" role="switch" class="switch" checked={props.on} disabled={props.disabled} onChange={(event) => props.onChange((event.currentTarget as HTMLInputElement).checked)} />
    </label>
  );
}

/**
 * A sheet from the bottom of the screen (rules, the menu, a question). The phone's back button
 * closes it before it leaves the page: it adds its own step to the history while open.
 */
export function Sheet(props: { open: boolean; title: string; onClose: () => void; children: ComponentChildren; wide?: boolean }) {
  const titleId = useId();
  const panel = useRef<HTMLElement>(null);
  const onClose = useRef(props.onClose);
  onClose.current = props.onClose;
  useEffect(() => {
    if (!props.open) return;
    const opener = document.activeElement as HTMLElement | null;
    const mark = { hcSheet: titleId };
    history.pushState(mark, "");
    let popped = false;
    const onPop = () => {
      popped = true;
      onClose.current();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose.current();
      }
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("keydown", onKey);
    panel.current?.focus();
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("keydown", onKey);
      // closed by a button: take back the step it added
      if (!popped && (history.state as { hcSheet?: string } | null)?.hcSheet === titleId) history.back();
      if (opener?.isConnected) opener.focus();
    };
  }, [props.open, titleId]);
  // (another page of the same sheet, the menu's hats say: from its top)
  useLayoutEffect(() => {
    if (panel.current) panel.current.scrollTop = 0;
  }, [props.title]);
  if (!props.open) return null;
  return (
    <div class="sheet-layer">
      <div class="sheet-scrim" onClick={() => props.onClose()} aria-hidden="true" />
      <section ref={panel} class={`sheet is-open${props.wide ? " sheet-wide" : ""}`} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <span class="sheet-handle" aria-hidden="true" />
        <div class="sheet-head">
          <h2 id={titleId} class="sheet-title">
            {props.title}
          </h2>
          <IconButton icon="close" label={t("close")} onClick={props.onClose} />
        </div>
        <div class="sheet-body">{props.children}</div>
      </section>
    </div>
  );
}

/** A Chinese line breaks between its clauses, never inside one (台上一喊全 / 场出拳 reads badly). */
export const clauses = (text: string) =>
  text.split(/(?<=，)/).map((part, index) => (
    <span key={index} class="clause">
      {part}
    </span>
  ));
