// The game's own line icons (24 by 24, two units thick, round ends): the bar at the bottom, the menu,
// the big round button. Drawn here rather than emoji, which every phone draws its own way.
import type { ComponentChildren } from "preact";

const Icon = ({ size = 24, children, fill }: { size?: number; children: ComponentChildren; fill?: boolean }) => (
  <svg
    class="ico"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    aria-hidden="true"
    fill={fill ? "currentColor" : "none"}
    stroke={fill ? "none" : "currentColor"}
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    {children}
  </svg>
);
type P = { size?: number };

/** My cities: two towers and a house. */
export const CityIcon = (p: P) => (
  <Icon {...p}>
    <path d="M3 20.5h18" />
    <path d="M5 20.5V9.6L9.5 6v14.5" />
    <path d="M9.5 20.5V11h5v9.5" />
    <path d="M14.5 20.5V4.2l4.5 2.6v13.7" />
    <path d="M12 14.2v.1M12 17.2v.1" />
  </Icon>
);
/** Trades: one arrow each way. */
export const SwapIcon = (p: P) => (
  <Icon {...p}>
    <path d="M4 8.5h14.5M15 4.8l3.8 3.7L15 12.2" />
    <path d="M20 15.5H5.5M9 11.8l-3.8 3.7L9 19.2" />
  </Icon>
);
/** What has happened: lines, the newest longest. */
export const LogIcon = (p: P) => (
  <Icon {...p}>
    <path d="M8.5 6h12M8.5 12h9.5M8.5 18h7" />
    <path d="M4 6h.1M4 12h.1M4 18h.1" stroke-width="2.8" />
  </Icon>
);
/** Reactions: a face. */
export const SmileIcon = (p: P) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="8.8" />
    <path d="M8.4 14c.8 1.6 2.1 2.4 3.6 2.4s2.8-.8 3.6-2.4" />
    <path d="M9 9.6v.1M15 9.6v.1" stroke-width="2.6" />
  </Icon>
);
/** The menu: three lines. */
export const MenuIcon = (p: P) => (
  <Icon {...p}>
    <path d="M4.5 7h15M4.5 12h15M4.5 17h15" />
  </Icon>
);
/** The turn goes on to the next team. */
export const NextIcon = (p: P) => (
  <Icon {...p}>
    <path d="M5 5.6l8 6.4-8 6.4z" fill="currentColor" />
    <path d="M18.5 5.5v13" stroke-width="2.8" />
  </Icon>
);
/** Put away, or bring back. */
/** Fast forward: two solid arrows. */
export const FastIcon = (p: P) => (
  <Icon {...p} fill>
    <path d="M3.2 6.3c0-1 1-1.5 1.8-1l7 4.9V6.3c0-1 1-1.5 1.8-1l7.4 5.5c.8.6.8 1.8 0 2.4l-7.4 5.5c-.8.5-1.8 0-1.8-1v-3.9l-7 4.9c-.8.5-1.8 0-1.8-1z" />
  </Icon>
);
export const ChevronIcon = ({ size, up }: P & { up?: boolean }) => (
  <Icon size={size}>
    <path d={up ? "M6 14.5l6-6 6 6" : "M6 9.5l6 6 6-6"} stroke-width="2.4" />
  </Icon>
);
/** The way back to changle.ca's front page (lucide's house, as at the top left of every game and tool there). */
export const HouseIcon = (p: P) => (
  <Icon {...p}>
    <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
    <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  </Icon>
);
/** Two people. */
export const TeamIcon = (p: P) => (
  <Icon {...p}>
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
  </Icon>
);
/** Round to the start: another game. */
export const AgainIcon = (p: P) => (
  <Icon {...p}>
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5" />
  </Icon>
);
export const CloseIcon = (p: P) => (
  <Icon {...p}>
    <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke-width="2.4" />
  </Icon>
);
/** Send the link to a friend. */
export const ShareIcon = (p: P) => (
  <Icon {...p}>
    <path d="M12 14.5V4M8 7.6L12 3.6l4 4" />
    <path d="M7 11H5.6v9h12.8v-9H17" />
  </Icon>
);
/** A big screen. */
export const TvIcon = (p: P) => (
  <Icon {...p}>
    <rect x="3.5" y="5" width="17" height="11.5" rx="2.2" />
    <path d="M8.5 20h7" />
  </Icon>
);
/** How the game goes: a question. */
export const HelpIcon = (p: P) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="8.8" />
    <path d="M9.6 9.7a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.2 1-1.2 1.9" />
    <path d="M12 16.6v.1" stroke-width="2.6" />
  </Icon>
);
/** Sound: a loudspeaker. */
export const SoundIcon = (p: P) => (
  <Icon {...p}>
    <path d="M4 10v4h3.200l4.300 3.600V6.400L7.200 10z" />
    <path d="M15 9.300a4 4 0 0 1 0 5.400M17.800 6.800a7.600 7.600 0 0 1 0 10.400" />
  </Icon>
);
/** Full screen: four corners. */
export const FullIcon = (p: P) => (
  <Icon {...p}>
    <path d="M4 9V5.5A1.5 1.5 0 0 1 5.500 4H9M15 4h3.500A1.500 1.500 0 0 1 20 5.500V9M20 15v3.500a1.500 1.500 0 0 1-1.500 1.500H15M9 20H5.500A1.500 1.500 0 0 1 4 18.500V15" />
  </Icon>
);
export const PauseIcon = (p: P) => (
  <Icon {...p}>
    <path d="M9 5.500v13M15 5.500v13" stroke-width="3" />
  </Icon>
);
export const PlayIcon = (p: P) => (
  <Icon {...p} fill>
    <path d="M8 5.200a1 1 0 0 1 1.500-.9l10 6.800a1 1 0 0 1 0 1.700l-10 6.800a1 1 0 0 1-1.500-.9z" />
  </Icon>
);
/** Who's in the lead (the big screen's team plates). */
export const CrownIcon = (p: P) => (
  <Icon {...p} fill>
    <path d="M3.4 8.200a1 1 0 0 1 1.600-.900l3.300 2.500 2.900-4.900a.930.930 0 0 1 1.600 0l2.900 4.900 3.300-2.500a1 1 0 0 1 1.600.900l-1.400 8.900a1.300 1.300 0 0 1-1.300 1.100H6.100a1.300 1.300 0 0 1-1.300-1.100z" />
  </Icon>
);
/** The computer: playing for a team that's away, or a team of its own. */
export const RobotIcon = (p: P) => (
  <Icon {...p}>
    <rect x="4.5" y="8" width="15" height="11" rx="3.4" />
    <path d="M12 8V4.6M12 4.4v.1" />
    <path d="M9 13v.1M15 13v.1" stroke-width="3" />
  </Icon>
);
/** A route, a service, one of the corners: what a place without a picture of its own shows. */
export const PlaneIcon = (p: P) => (
  <Icon {...p}>
    <path d="M3.5 13.2l17-7.7-6.3 14-3-5.9z" />
    <path d="M11.2 13.6l3.6-3.6" />
  </Icon>
);
export const SealIcon = (p: P) => (
  <Icon {...p}>
    <rect x="4" y="6" width="16" height="12" rx="2.4" />
    <path d="M4 10.4h16M7.6 14.6h4" />
  </Icon>
);
export const CompassIcon = (p: P) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="8.6" />
    <path d="M15.4 8.6l-2 4.8-4.8 2 2-4.8z" />
  </Icon>
);
/** Two dice, as on the button that throws them. */
export const DiceIcon = ({ size = 38 }: P) => (
  <svg class="ico-dice" width={size} height={size * 0.8} viewBox="0 0 50 40" aria-hidden="true">
    <g transform="rotate(-12 17 22)">
      <rect x="4" y="9" width="25" height="25" rx="6.5" fill="#fffaf0" />
      <g fill="#241a3d">
        <circle cx="10.6" cy="15.6" r="2.5" />
        <circle cx="16.5" cy="21.5" r="2.5" />
        <circle cx="22.4" cy="27.4" r="2.5" />
      </g>
    </g>
    <g transform="rotate(14 35 16)">
      <rect x="25" y="4" width="21" height="21" rx="5.6" fill="#ffffff" />
      <g fill="#d6314f">
        <circle cx="30.8" cy="9.8" r="2.1" />
        <circle cx="40.2" cy="9.8" r="2.1" />
        <circle cx="30.8" cy="19.2" r="2.1" />
        <circle cx="40.2" cy="19.2" r="2.1" />
      </g>
    </g>
  </svg>
);
