import type { CSSProperties } from "react";
import {
  BookOpen,
  Building2,
  Check,
  Coins,
  Dices,
  Disc3,
  Drama,
  Droplets,
  Flag,
  Globe,
  Grab,
  Hand,
  Joystick,
  MessageCircle,
  MessageSquareQuote,
  Mountain,
  Music,
  Palette,
  PenLine,
  ScanLine,
  LoaderPinwheel,
  SkipForward,
  Smartphone,
  Timer,
  Trophy,
  Tv,
  Wine,
  X,
  Zap,
} from "lucide-react";

/** The picture pieces of 看图就会 (grow-C11): 骰子团子 in a few poses, props, and small badges. */

export const POSES = ["idle", "point", "cheer", "think", "shy", "drink", "dizzy", "dance", "hide", "lean"] as const;
export const MOTIONS = ["spin", "flip", "bounce", "shake", "pop", "sway", "pulse"] as const;
export type Pose = (typeof POSES)[number];
export type Motion = (typeof MOTIONS)[number];
export type Mark = "?" | "!" | "check" | "cross" | "star" | "note" | number;

/**
 * lucide icons, at most 30. Only ones no other part of the site uses: a shared icon becomes its own file,
 * and the home page lists the files of what it loads later (scripts/budget.ts).
 */
export const ICONS = {
  dare: Zap,
  glass: Wine,
  dice: Dices,
  globe: Globe,
  city: Building2,
  coins: Coins,
  flood: Droplets,
  hand: Hand,
  masks: Drama,
  phone: Smartphone,
  quote: MessageSquareQuote,
  music: Music,
  wheel: LoaderPinwheel,
  pen: PenLine,
  speech: MessageCircle,
  book: BookOpen,
  trophy: Trophy,
  timer: Timer,
  palette: Palette,
  tv: Tv,
  qr: ScanLine,
  skip: SkipForward,
  disc: Disc3,
  gamepad: Joystick,
  grab: Grab,
  mountain: Mountain,
  flag: Flag,
} as const;

/** drawn here, for what lucide lacks */
export const DRAWN = ["ask", "bottle", "card", "slip", "bar"] as const;
export type Prop = keyof typeof ICONS | (typeof DRAWN)[number];
export const PROPS = [...Object.keys(ICONS), ...DRAWN] as Prop[];

export type Actor =
  | { mascot: Pose; tint?: 0 | 1 | 2 | 3; wear?: "crown" | "note"; flip?: boolean; mark?: Mark; motion?: Motion }
  /** label: a number or a card's letter, at most 2 characters */
  | { prop: Prop; label?: string; mark?: Mark; motion?: Motion };
export type Scene = { left?: Actor; center?: Actor; right?: Actor; players?: 2 | 3 | 4 | 5 | 6 };

/** Pictures that drink: the strip shows the custom (penalty) version of a frame instead. */
export const drinks = (scene: Scene) =>
  [scene.left, scene.center, scene.right].some((a) => !!a && ("mascot" in a ? a.mascot === "drink" : a.prop === "glass"));

const TINTS = ["var(--gel-pink)", "var(--gel-cyan)", "var(--gel-amber)", "var(--gel-mint)"];

const ARMS: Record<Pose, string[]> = {
  idle: ["M50 30q6-4 4-10"],
  point: ["M50 31q6 0 12-1"],
  cheer: ["M6 30q-6-4-4-10", "M50 30q6-4 4-10"],
  think: ["M50 38q5-1 3-7"],
  shy: ["M8 40q-4 2-3 6", "M48 40q4 2 3 6"],
  drink: ["M50 36q6-2 6-10"],
  dizzy: ["M6 34q-6 2-8-2", "M50 34q6 2 8-2"],
  dance: ["M6 28q-6-5-3-11", "M50 38q6 2 9 7"],
  hide: [],
  lean: ["M6 30q-7 0-10 4", "M50 30q7 0 10 4"],
};

function Eyes({ pose }: { pose: Pose }) {
  if (pose === "shy" || pose === "cheer")
    return <path className="rs-line" d="M17.5 32q2.5-3 5 0M33.5 32q2.5-3 5 0" />;
  if (pose === "dizzy") return <path className="rs-line" d="M18 29l4 4m0-4l-4 4M34 29l4 4m0-4l-4 4" />;
  const [dx, dy] = pose === "think" ? [1, -2] : pose === "hide" ? [-3, 0] : [0, 0];
  return (
    <>
      <circle className="rs-eye" cx={20 + dx} cy={31 + dy} r="2.6" />
      <circle className="rs-eye" cx={36 + dx} cy={31 + dy} r="2.6" />
    </>
  );
}

const MOUTH: Partial<Record<Pose, string>> = {
  think: "M25 39h6",
  hide: "M25 39h5",
  shy: "M24 39q1.5 1.5 3 0t3 0",
  dizzy: "M23 39q2-2 4 0t4 0",
  cheer: "M23 37q5 6 10 0",
};

/** 骰子团子, the same shape as the home page's (home/Mascot.tsx), with its own class names. */
export function PoseMascot({ pose, tint, wear, flip, size }: { pose: Pose; tint?: number; wear?: "crown" | "note"; flip?: boolean; size: number }) {
  const tilt = pose === "lean" ? "rotate(-24 28 52)" : pose === "dance" ? "rotate(-8 28 52)" : undefined;
  const style = tint === undefined ? undefined : ({ "--rs-tint": TINTS[tint] } as CSSProperties);
  return (
    <svg className="rs-mascot" viewBox="-8 -10 74 68" width={size} height={(size * 68) / 74} style={style} aria-hidden="true">
      <g transform={[flip ? "translate(58 0) scale(-1 1)" : "", tilt ?? ""].join(" ").trim() || undefined}>
        {ARMS[pose].map((d) => (
          <path key={d} className="rs-arm" d={d} />
        ))}
        <rect x="6" y="10" width="44" height="42" rx="15" className="rs-body" />
        {wear !== "note" && <circle cx="28" cy="18" r="3" className="rs-pip" />}
        <Eyes pose={pose} />
        <path d={MOUTH[pose] ?? "M24 38q4 3 8 0"} className="rs-line" />
        <ellipse cx="14" cy="37" rx={pose === "shy" ? 5 : 4} ry={pose === "shy" ? 3 : 2.4} className="rs-cheek" />
        <ellipse cx="42" cy="37" rx={pose === "shy" ? 5 : 4} ry={pose === "shy" ? 3 : 2.4} className="rs-cheek" />
        {pose === "drink" && <path className="rs-cup" d="M51 13h11l-2 12h-7z" />}
        {wear === "crown" && <path className="rs-crown" d="M16 9l2-9 6 5 4-7 4 7 6-5 2 9z" />}
        {wear === "note" && (
          <g transform="rotate(-6 28 18)">
            <rect className="rs-note" x="16" y="8" width="24" height="18" rx="2" />
            <text className="rs-note-q" x="28" y="22">?</text>
          </g>
        )}
      </g>
    </svg>
  );
}

function Drawn({ prop, label }: { prop: (typeof DRAWN)[number]; label?: string }) {
  return (
    <svg className="rs-drawn" viewBox="0 0 48 48" aria-hidden="true">
      {prop === "ask" && (
        <>
          <path d="M8 10h32a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4H22l-9 8v-8H8a4 4 0 0 1-4-4V14a4 4 0 0 1 4-4z" />
          <text className="rs-label" x="24" y="27">?</text>
        </>
      )}
      {prop === "bottle" && (
        <>
          <path className="rs-tinted" d="M8 14h13c5 0 7 6 10 6h11a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H31c-3 0-5 6-10 6H8a5 5 0 0 1-5-5V19a5 5 0 0 1 5-5z" />
          <rect x="8" y="19" width="9" height="10" rx="1" />
        </>
      )}
      {prop === "card" && <rect x="11" y="5" width="26" height="38" rx="4" />}
      {prop === "slip" && <rect x="16" y="3" width="16" height="42" rx="4" />}
      {prop === "bar" && <path d="M8 45V9M40 45V9M3 19h42" />}
      {label && (
        <text className="rs-label" x="24" y={prop === "slip" ? 20 : 30}>
          {label}
        </text>
      )}
    </svg>
  );
}

function Badge({ mark }: { mark: Mark }) {
  const Icon = mark === "check" ? Check : mark === "cross" ? X : null;
  return (
    <span className="rs-mark">
      {Icon ? (
        <Icon strokeWidth={3} />
      ) : mark === "star" ? (
        <svg className="rs-star" viewBox="0 0 24 24">
          <path d="M12 2l3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6 5.8 21.1l1.4-7L2 9.3l7-.8z" />
        </svg>
      ) : mark === "note" ? (
        "♪"
      ) : (
        String(mark)
      )}
    </span>
  );
}

/** One actor in a slot: the mascot or a prop, its badge, its motion. */
export function Piece({ actor, small }: { actor: Actor; small?: boolean }) {
  const body =
    "mascot" in actor ? (
      <PoseMascot pose={actor.mascot} tint={actor.tint} wear={actor.wear} flip={actor.flip} size={small ? 30 : 76} />
    ) : actor.prop in ICONS ? (
      (() => {
        const Icon = ICONS[actor.prop as keyof typeof ICONS];
        return <Icon className="rs-icon" strokeWidth={1.8} aria-hidden="true" />;
      })()
    ) : (
      <Drawn prop={actor.prop as (typeof DRAWN)[number]} label={actor.label} />
    );
  return (
    <span className="rs-piece">
      <span className={actor.motion ? `rs-move rs-${actor.motion}` : "rs-move"}>{body}</span>
      {actor.mark !== undefined && <Badge mark={actor.mark} />}
    </span>
  );
}

export function Players({ n }: { n: number }) {
  return (
    <span className="rs-players">
      {Array.from({ length: n }, (_, i) => (
        <PoseMascot key={i} pose={i % 2 ? "idle" : "cheer"} tint={i % 4} size={30} />
      ))}
    </span>
  );
}
