import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { GROUPS, STYLES, type Shape } from "../../engine";
import type { RoomView, TeamView } from "../../room/protocol";
import { en as enName, zh as zhName } from "../art/logo.json";
import { CHARACTERS, CharacterArt, MOOD_CELL, type Mood } from "../art/characters";
import { file, served } from "../base";
import { getLang, money, other, t, tx, type Key } from "../i18n";
import { getState, serverNow } from "../store";
import { shakeState, watchShake } from "../controls";
import { useBackCloses } from "./back";
import { useSheetDrag } from "./drag";
import { useSide } from "./floats";
import { CloseIcon } from "./icons";

/** Whether shaking rolls the dice, kept up to date (the phone's yes can come from a tap anywhere, or later). */
export function useShakeState() {
  const [, tick] = useState(0);
  useEffect(() => watchShake(() => tick((n) => n + 1)), []);
  return shakeState();
}

/** Mid-tone team colours that hold up on light and dark backgrounds; the letter is the real identifier. */
export const TEAM_COLORS = ["#4a6683", "#8a4fc4", "#c23a5e", "#178a7a", "#b8670a", "#3b6fd6"];
export const TEAM_LETTERS = "ABCDEF";

/** Group shapes, so colour is never the only cue (colour-blind friendly). */
export function ShapeIcon({ shape, color, size = 12 }: { shape: Shape; color: string; size?: number }) {
  const s = size;
  const c = s / 2;
  const common = { fill: color, stroke: "rgba(0,0,0,.55)", "stroke-width": 1 };
  let el;
  switch (shape) {
    case "triangle":
      el = <polygon points={`${c},1 ${s - 1},${s - 1} 1,${s - 1}`} {...common} />;
      break;
    case "circle":
      el = <circle cx={c} cy={c} r={c - 1} {...common} />;
      break;
    case "diamond":
      el = <polygon points={`${c},1 ${s - 1},${c} ${c},${s - 1} 1,${c}`} {...common} />;
      break;
    case "square":
      el = <rect x={1.5} y={1.5} width={s - 3} height={s - 3} {...common} />;
      break;
    case "star": {
      const pts = Array.from({ length: 10 }, (_, i) => {
        const r = i % 2 ? c * 0.45 : c - 0.5;
        const a = (Math.PI / 5) * i - Math.PI / 2;
        return `${c + r * Math.cos(a)},${c + r * Math.sin(a)}`;
      }).join(" ");
      el = <polygon points={pts} {...common} />;
      break;
    }
    case "hexagon": {
      const pts = Array.from({ length: 6 }, (_, i) => {
        const a = (Math.PI / 3) * i;
        return `${c + (c - 1) * Math.cos(a)},${c + (c - 1) * Math.sin(a)}`;
      }).join(" ");
      el = <polygon points={pts} {...common} />;
      break;
    }
    case "plus":
      el = (
        <path
          d={`M${c - s * 0.16},1h${s * 0.32}v${c - 1 - s * 0.16}h${c - 1 - s * 0.16}v${s * 0.32}h-${c - 1 - s * 0.16}v${c - 1 - s * 0.16}h-${s * 0.32}v-${c - 1 - s * 0.16}h-${c - 1 - s * 0.16}v-${s * 0.32}h${c - 1 - s * 0.16}z`}
          {...common}
        />
      );
      break;
    case "wave":
      el = <path d={`M1,${c + 2} q${s / 4},-${s / 2} ${s / 2 - 1},0 t${s / 2 - 1},0 v${c - 3} h-${s - 2} z`} {...common} />;
      break;
  }
  return (
    <svg class="shape" width={s} height={s} viewBox={`0 0 ${s} ${s}`} aria-hidden="true">
      {el}
    </svg>
  );
}

export function GroupIcon({ group, size }: { group: number; size?: number }) {
  const g = GROUPS.find((x) => x.id === group)!;
  return <ShapeIcon shape={g.shape} color={g.color} size={size} />;
}

export const Money = ({ n }: { n: number }) => <span class="num">{money(n)}</span>;

/** Money that may be another team's, hidden (更多规则: the server sends it as -1 until the end). */
export const moneyOrHidden = (n: number) => (n < 0 ? t("cashHidden") : money(n));

export function teamOf(v: RoomView, seat: number): TeamView | undefined {
  const id = v.game?.seats[seat];
  return v.teams.find((x) => x.id === id);
}

/** What a team is called: its own name; a computer's goes by its traveler's. */
export function teamLabel(team: TeamView | undefined): string {
  if (!team) return "?";
  if (team.bot) return tx(CHARACTERS[team.color % CHARACTERS.length].name);
  return team.name;
}

export const seatName = (v: RoomView, seat: number) => teamLabel(teamOf(v, seat));

/** The big happy portraits that have arrived (kept, so the browser keeps them). */
const heroes = new Map<string, HTMLImageElement>();

/** Whether this traveler's big happy portrait can be shown. The first time it's wanted it's asked for, and
 * till it's here the small one from the strip stands in: a picture asked for by the style sheet alone left
 * an empty ring for as long as it took. */
function useHero(key: string, wanted: boolean): boolean {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!wanted || heroes.has(key)) return;
    let gone = false;
    const img = new Image();
    img.src = file(`3d/portrait-${key}-hero.webp`);
    img.decode().then(
      () => {
        heroes.set(key, img);
        if (!gone) tick((n) => n + 1);
      },
      () => {}, // no network just now: the small one stays
    );
    return () => {
      gone = true;
    };
  }, [key, wanted]);
  return wanted && heroes.has(key);
}

/** A team's token character, small, for chips and lists: its traveler's portrait in that mood (a big happy
 * one has a picture of its own); drawn, on a page without the game's files. */
export function TeamFace({ color, size = 26, mood }: { color: number; size?: number; mood?: Mood }) {
  const key = CHARACTERS[((color % CHARACTERS.length) + CHARACTERS.length) % CHARACTERS.length].key;
  const hero = useHero(key, served && size > 56 && mood === "happy");
  if (served) {
    return (
      <span
        class={`face portrait${hero ? " hero" : ""}`}
        aria-hidden="true"
        style={{
          "--size": `${size}px`,
          "--team": TEAM_COLORS[color],
          "--pic": `url(${file(`3d/portrait-${key}${hero ? "-hero" : ""}.webp`)})`,
          "--cell": MOOD_CELL[mood ?? "idle"] ?? 0,
        }}
      />
    );
  }
  return (
    <svg class="face" width={size} height={size} viewBox="14 18 92 92" aria-hidden="true">
      <CharacterArt kind={color} mood={mood} mini />
    </svg>
  );
}

export function TeamChip({ team, small, mood }: { team: TeamView | undefined; small?: boolean; mood?: Mood }) {
  if (!team) return null;
  return (
    <span class={`chip${small ? " small" : ""}`} style={{ "--team": TEAM_COLORS[team.color] }}>
      <TeamFace color={team.color} size={small ? 24 : 28} mood={mood} />
      <b>{TEAM_LETTERS[team.color]}</b>
      {!small && <span>{teamLabel(team)}</span>}
    </span>
  );
}

/** "whc.unesco.org" from a source link: short enough to print under a fact. */
export function hostOf(url: string) {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function SeatChip({ v, seat, small }: { v: RoomView; seat: number; small?: boolean }) {
  return <TeamChip team={teamOf(v, seat)} small={small} />;
}

/** Seconds left until a server time, re-rendering as it counts down. */
export function useCountdown(until: number | null | undefined): number | null {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!until) return;
    const id = setInterval(() => tick((n) => n + 1), 250);
    return () => clearInterval(id);
  }, [until]);
  if (!until) return null;
  // While the game stands still (paused, or a party forfeit holding it), so does every countdown: the
  // server moves its clocks on by the time stood still when the game goes on.
  const now = getState().view?.game?.frozenAt ?? serverNow();
  return Math.max(0, Math.ceil((until - now) / 1000));
}

export function Countdown({ until, label }: { until: number | null | undefined; label?: Key }) {
  const s = useCountdown(until);
  if (s === null) return null;
  return <span class="countdown num">{label ? t(label, { n: s }) : t("secs", { n: s })}</span>;
}

export function Btn(props: {
  onClick?: () => void;
  children: ComponentChildren;
  kind?: "primary" | "quiet" | "danger" | "ghost";
  disabled?: boolean;
  wide?: boolean;
  title?: string;
  /** The safe "no thanks" answer for this decision. */
  def?: boolean;
  class?: string;
}) {
  return (
    <button
      type="button"
      class={`btn ${props.kind ?? ""}${props.wide ? " wide" : ""}${props.class ? ` ${props.class}` : ""}`}
      disabled={props.disabled}
      onClick={props.onClick}
      title={props.title}
      data-default={props.def ? "" : undefined}
    >
      {props.children}
    </button>
  );
}

/**
 * A button that, on an iPhone, taps back like a switch: a real tap on it flips a hidden switch, and
 * Safari answers that with the system's light haptic (iPhones give web pages no other way to buzz;
 * since Safari 26.5 only a real tap does it, so this is for the player's own taps: the dice, buying,
 * dancing). Anywhere else it's an ordinary button, and the keyboard reaches it through the switch.
 */
export function HapticBtn(props: { onClick: () => void; children: ComponentChildren; kind?: "primary" | "quiet"; wide?: boolean; disabled?: boolean; hero?: boolean; /** The finger comes down on it (ui/throwing.ts useHold). */ onDown?: (e: PointerEvent) => void }) {
  return (
    <label onPointerDown={props.onDown} class={`btn haptic-btn ${props.kind ?? ""}${props.wide ? " wide" : ""}${props.hero ? " hero" : ""}${props.onDown ? " holds" : ""}${props.disabled ? " off" : ""}`} aria-disabled={props.disabled || undefined}>
      <input
        type="checkbox"
        class="haptic"
        role="button"
        aria-pressed="false"
        disabled={props.disabled}
        {...({ switch: "" } as Record<string, string>)}
        onChange={(e) => {
          (e.target as HTMLInputElement).checked = false;
          // (on an iPhone the switch has tapped back; an Android phone buzzes with the answer it sends)
          if (!props.disabled) props.onClick();
        }}
      />
      {props.children}
    </label>
  );
}

/** The game's name as changle.ca titles a game: the reader's language leads, the other rides along. */
/** The game's name, drawn (scripts/logo.py): the reader's own language big, the other under it. It's the
 * page's first picture's too (boot.html), so nothing changes shape as the fonts come in. */
export function GameTitle() {
  const lang = getLang();
  const name = lang === "zh" ? zhName : enName;
  return (
    <h1 class="logo" data-lang={lang} aria-label={`${t("title")} ${other("title")}`}>
      <svg viewBox={`0 0 ${name.w} ${name.h}`} aria-hidden="true">
        <path d={name.d} />
      </svg>
      <small aria-hidden="true">{other("title")}</small>
    </h1>
  );
}

/**
 * A sheet, `hidden` while closed where a half-made offer is to survive it: up from the bottom over the page (`half`: over the table's lower part only, which stays in
 * sight; `tall`: most of the way up), or, on a screen wider than tall, a half one is a drawer on the
 * left. It goes with the finger (ui/drag.ts), and with the back button, Escape, or a tap beside it.
 */
export function Sheet({ title, onClose, children, hidden, half, tall }: { title: string; onClose: () => void; children: ComponentChildren; hidden?: boolean; half?: boolean; tall?: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  const side = useSide();
  useSheetDrag(el, onClose, !hidden && !(half && side));
  useBackCloses(!hidden, onClose);
  useEffect(() => {
    if (hidden) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, hidden]);
  return (
    <div class={half ? "sheet-bg half" : "sheet-bg"} hidden={hidden} onClick={onClose}>
      <div ref={el} class={`sheet${half ? " half" : ""}${tall ? " tall" : ""}`} role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>{title}</h2>
          <button type="button" class="x" aria-label={t("close")} onClick={onClose}>
            <CloseIcon size={22} />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}

export const styleName = (id: keyof typeof STYLES) => t(`style_${id}` as Key);
