/**
 * 打碟 · a 骰子团子, drawn (Dec 21): the same little toy as the 3D one (dumpling3d.ts), for a TV with no
 * graphics chip, and for the phones. In its owner's colour (--tc); useFloorLoop moves its arms (--la,
 * --ra: 0 down, 1 up) and its mouth (--open).
 */
import type { Prop } from "./moves";

const INK = "#15112a";

function Wear({ prop }: { prop: Prop }) {
  switch (prop) {
    case "crown":
      return (
        <g>
          <path d="M40 40l-5-23 13 9 12-15 12 15 13-9-5 23z" fill="#ffc93d" stroke="#d99a13" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="35" cy="16" r="4" fill="#ff5fa2" />
          <circle cx="60" cy="10" r="4" fill="#31b9ff" />
          <circle cx="85" cy="16" r="4" fill="#ff5fa2" />
        </g>
      );
    case "phones":
      return (
        <g>
          <path d="M11 82C6 14 114 14 109 82" fill="none" stroke="#231f3a" strokeWidth="8" strokeLinecap="round" />
          <rect x="2" y="66" width="17" height="33" rx="8" fill="#231f3a" stroke="#ff5fa2" strokeWidth="3" />
          <rect x="101" y="66" width="17" height="33" rx="8" fill="#231f3a" stroke="#ff5fa2" strokeWidth="3" />
        </g>
      );
    case "shades":
      return (
        <g>
          <path d="M26 70h68" stroke={INK} strokeWidth="5" />
          <rect x="27" y="66" width="30" height="21" rx="8" fill={INK} />
          <rect x="63" y="66" width="30" height="21" rx="8" fill={INK} />
          <path d="M33 71l10 0M69 71l10 0" stroke="#ff5fa2" strokeWidth="3.4" strokeLinecap="round" opacity=".9" />
        </g>
      );
    case "hat":
      return (
        <g>
          <path d="M44 40L70 -6l22 44c-12 7-36 8-48 2z" fill="#31b9ff" />
          <path d="M52 27c12 6 26 6 35 1M61 10c6 3 12 3 17 0" stroke="#f5df3b" strokeWidth="5" fill="none" />
          <circle cx="70" cy="-6" r="7" fill="#f5df3b" />
        </g>
      );
    case "bow":
      return (
        <g transform="rotate(12 84 38)">
          <path d="M84 38L62 25c-4 7-4 19 0 26zM84 38l22-13c4 7 4 19 0 26z" fill="#ff5fa2" />
          <circle cx="84" cy="38" r="6.5" fill="#fff" />
        </g>
      );
    case "cat":
      return (
        <g>
          <path d="M22 50L25 17l27 20zM98 50L95 17 68 37z" fill="var(--tc)" />
          <path d="M28 41l1-14 13 10zM92 41l-1-14-13 10z" fill="#ff5fa2" />
        </g>
      );
    case "bunny":
      return (
        <g>
          <rect x="33" y="-14" width="19" height="58" rx="9.5" fill="var(--tc)" transform="rotate(-8 42 40)" />
          <rect x="68" y="-14" width="19" height="58" rx="9.5" fill="var(--tc)" transform="rotate(8 78 40)" />
          <rect x="38" y="-6" width="9" height="40" rx="4.5" fill="#ff8fbe" transform="rotate(-8 42 40)" />
          <rect x="73" y="-6" width="9" height="40" rx="4.5" fill="#ff8fbe" transform="rotate(8 78 40)" />
        </g>
      );
    case "cap":
      return (
        <g>
          <path d="M20 46c0-38 80-38 80 0z" fill="#31b9ff" />
          <rect x="15" y="38" width="90" height="15" rx="7.5" fill="#f7f5ff" />
          <circle cx="60" cy="12" r="10" fill="#fff" />
        </g>
      );
    case "sprout":
      return (
        <g>
          <path d="M60 38V20" stroke="#6fd13c" strokeWidth="5" strokeLinecap="round" />
          <path d="M60 22C44 22 38 12 38 5c14 0 22 6 22 17zM60 22c16 0 22-10 22-17-14 0-22 6-22 17z" fill="#6fd13c" />
        </g>
      );
    case "star":
      return (
        <g>
          <path d="M60 38V14" stroke="#231f3a" strokeWidth="4" />
          <path d="M60 -13l6.2 12.4 13.8 2-10 9.7 2.4 13.7L60 18.3l-12.4 6.5 2.4-13.7-10-9.7 13.800-2z" fill="#f5df3b" stroke="#f5df3b" strokeWidth="4" strokeLinejoin="round" />
        </g>
      );
    default:
      return (
        <g>
          <path d="M28 40C36 4 78-6 101 14l-9 9c5 6 6 12 4 18-20 8-48 8-68-1z" fill="#e8304a" />
          <rect x="22" y="33" width="78" height="15" rx="7.5" fill="#fff" />
          <circle cx="101" cy="17" r="9" fill="#fff" />
        </g>
      );
  }
}

/** `awake`: at the table (away, it sleeps). As tall as its box. */
export function DumplingArt({ prop, awake = true, className = "" }: { prop: Prop; awake?: boolean; className?: string }) {
  return (
    <svg className={`dumpling${awake ? "" : " is-asleep"} ${className}`} viewBox="0 -16 120 152" aria-hidden="true">
      <g className="du-arm is-left">
        <path d="M15 88v25" stroke="var(--tc)" strokeWidth="15" strokeLinecap="round" />
      </g>
      <g className="du-arm is-right">
        <path d="M105 88v25" stroke="var(--tc)" strokeWidth="15" strokeLinecap="round" />
      </g>
      <ellipse className="du-foot" cx="42" cy="128" rx="15" ry="7.5" fill="#f7f5ff" />
      <ellipse className="du-foot" cx="78" cy="128" rx="15" ry="7.5" fill="#f7f5ff" />
      <rect x="11" y="32" width="98" height="94" rx="35" fill="var(--tc)" />
      <path d="M20 58c2-13 12-20 24-20" stroke="#fff" strokeWidth="7" strokeLinecap="round" fill="none" opacity=".5" />
      <path d="M20 104c8 20 72 20 80 0 0 15-14 22-29 22H49c-15 0-29-7-29-22z" fill={INK} opacity=".13" />
      <circle cx="60" cy="51" r="5.5" fill="#fff" />
      <g className="du-eyes">
        <ellipse cx="42" cy="77" rx="6.2" ry="8" fill={INK} />
        <ellipse cx="78" cy="77" rx="6.2" ry="8" fill={INK} />
        <circle cx="40" cy="74" r="2.3" fill="#fff" />
        <circle cx="76" cy="74" r="2.3" fill="#fff" />
      </g>
      <path className="du-shut" d="M35 78q7 5 14 0M71 78q7 5 14 0" stroke={INK} strokeWidth="3.5" strokeLinecap="round" fill="none" />
      <ellipse cx="29" cy="91" rx="7.5" ry="5" fill="#ff5f95" opacity=".5" />
      <ellipse cx="91" cy="91" rx="7.5" ry="5" fill="#ff5f95" opacity=".5" />
      <path className="du-smile" d="M52 88q8 8 16 0" stroke={INK} strokeWidth="3.5" strokeLinecap="round" fill="none" />
      <g className="du-mouth">
        <path d="M49 86h22c0 9-4 16-11 16s-11-7-11-16z" fill="#3b0f24" />
        <path d="M54 97c3-3 9-3 12 0-2 3-3 5-6 5s-4-2-6-5z" fill="#ff6f91" />
      </g>
      <Wear prop={prop} />
    </svg>
  );
}
