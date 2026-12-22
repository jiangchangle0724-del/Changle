// The round table, seen from above: everyone who can come at a time sits at it with a plate in
// front of them, someone who will try sits there in stripes, and whoever can't is a dashed place
// away from it. Going from one time to another, people get up and sit down. The turntable in the
// middle carries the dish the gathering is about, and one more small dish for each person coming.
import type { Ref } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { Activity } from "../../engine";
import { dishArt, PLATE, SIDES, WOOD } from "../art/dishes";
import { initialOf, MOUTH, shortName, toneOf } from "../people";
import { HEAD_R, nameAt, seatPlan, SUSAN_R, TABLE_R, VIEW } from "../seats";

export type Guest = {
  id: string;
  name: string;
  /** which color is theirs: the order they joined in */
  tone: number;
  /** free then; will try; can't; hasn't answered (someone on the host's list, or a chair nobody has taken: that one has no name) */
  at: "yes" | "maybe" | "no" | "waiting";
  /** has the page open right now */
  here?: boolean;
  /** the gathering can't happen without them */
  must?: boolean;
};

const SHOULDERS = "M-35 8C-37-8-22-17 0-17S37-8 35 8C33 17 20 20 0 20S-33 17-35 8z";
const STAR = "M0-6.500l1.900 4 4.400.500-3.300 3 .900 4.300L0 3.200l-3.900 2.100.900-4.300-3.300-3 4.400-.500z";
const move = (x: number, y: number, turn = 0) => ({ transform: `translate(${x}px, ${y}px) rotate(${turn}deg)` });

/** A sheet slides away in 260 ms; a moment later they sit down, where it can be seen. */
const SIT_MS = 380;

/**
 * `mine`: the first guest is whoever holds the phone, and sits at the bottom, nearest them.
 * `label`: what the picture says, for a screen reader. `susan`: the turntable's own element, for
 * whoever turns it. `sitDown`: a guest who has just joined comes in from outside. `exact`: it is set
 * for these guests and no more.
 */
export function RoundTable({ guests, mine = false, exact = false, activity, label, susan, sitDown = null, class: name = "" }: { guests: readonly Guest[]; mine?: boolean; exact?: boolean; activity: Activity; label: string; susan?: Ref<SVGGElement>; sitDown?: string | null; class?: string }) {
  const plan = seatPlan(guests.length, mine, exact);
  const coming = guests.filter((guest) => guest.at === "yes" || guest.at === "maybe").length;
  // whoever has just joined from this phone stands by their chair until the sheet that asked their name is out of the way
  const [waits, setWaits] = useState(sitDown);
  useEffect(() => {
    if (!waits) return;
    const timer = setTimeout(() => setWaits(null), SIT_MS);
    return () => clearTimeout(timer);
  }, [waits]);
  // somebody else who joins stands outside for one frame, and then takes their seat
  const seen = useRef<Set<string> | null>(null);
  const [, settle] = useState(0);
  const late = new Set(guests.filter((guest) => guest.id === waits || (seen.current !== null && !seen.current.has(guest.id))).map((guest) => guest.id));
  useLayoutEffect(() => {
    const joined = seen.current !== null && guests.some((guest) => !seen.current!.has(guest.id));
    seen.current = new Set(guests.map((guest) => guest.id));
    if (!joined) return;
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => settle((n) => n + 1)));
    return () => cancelAnimationFrame(frame);
  });

  const places = guests.map((guest, i) => {
    const seat = plan.seats[i];
    const sits = guest.at === "yes" || guest.at === "maybe";
    const out = late.has(guest.id);
    return { guest, seat, sits: sits && !out, out, x: sits && !out ? seat.x : seat.awayX, y: sits && !out ? seat.y : seat.awayY, tone: toneOf(guest.tone) };
  });
  const s = plan.scale;
  return (
    <svg class={`table ${name}`} viewBox={`${-VIEW.w / 2} ${-VIEW.h / 2} ${VIEW.w} ${VIEW.h}`} role={label ? "img" : undefined} aria-label={label || undefined} aria-hidden={label ? undefined : "true"}>
      <defs>
        <pattern id="try" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="7" height="7" class="table-page" />
          <rect width="3.6" height="7" fill={WOOD.shade} opacity="0.55" />
        </pattern>
      </defs>
      {plan.stools.map((seat, i) => (
        <circle key={`stool-${i}`} class="stool" cx={seat.x * 0.99} cy={seat.y * 0.99} r={14} />
      ))}
      {places.map(({ guest, seat, sits, x, y, tone }) => (
        <g key={guest.id} class="seat" data-sits={sits ? "" : undefined} style={move(x * 0.982, y * 0.982, seat.turn)}>
          <path class="seat-body" d={SHOULDERS} transform={`scale(${s})`} fill={guest.at === "maybe" ? "url(#try)" : tone.body} />
        </g>
      ))}
      <circle class="table-shade" cy={9} r={TABLE_R - 1} fill={WOOD.shade} />
      <circle r={TABLE_R} fill={WOOD.top} />
      <circle r={TABLE_R - 5} fill="none" stroke={WOOD.edge} stroke-width={3} />
      {places.map(({ guest, seat, sits }) => (
        <g key={guest.id} style={move(seat.plateX, seat.plateY, seat.turn)}>
          <g class="seat-set" data-sits={sits ? "" : undefined}>
            <g transform={`scale(${s})`}>
              <circle r={14} cy={1.8} fill={WOOD.shade} opacity={0.35} />
              <circle r={14} fill="#fff" />
              <circle r={9.5} fill="none" stroke="#f3e8d8" stroke-width={2} />
              <path class="seat-sticks" d="M19 -9v19M22.6 -9v19" />
            </g>
          </g>
        </g>
      ))}
      <g ref={susan} class="susan">
        <circle cy={3} r={SUSAN_R} fill={WOOD.shade} opacity={0.3} />
        <circle r={SUSAN_R} fill={WOOD.susan} />
        <circle r={SUSAN_R - 4} fill="none" stroke={WOOD.lip} stroke-width={2} />
        {SIDES.map((art, i) => {
          const angle = ((i * 135 - 67.5) * Math.PI) / 180;
          return (
            <g key={i} transform={`translate(${Math.round(51 * Math.cos(angle) * 10) / 10} ${Math.round(51 * Math.sin(angle) * 10) / 10})`}>
              <g class="side" data-out={i < coming ? undefined : ""} dangerouslySetInnerHTML={{ __html: art }} />
            </g>
          );
        })}
        <g transform="translate(-37 -37) scale(0.771)">
          <circle cx={48} cy={51} r={47} fill={WOOD.shade} opacity={0.25} />
          <g dangerouslySetInnerHTML={{ __html: PLATE + dishArt(activity) }} />
        </g>
      </g>
      {places.map(({ guest, seat, sits, out, x, y, tone }, i) => (
        <g key={guest.id} class="seat" data-sits={sits ? "" : undefined} data-out={out ? "" : undefined} style={move(x, y)}>
          <circle class={guest.name ? "seat-away" : "seat-away seat-chair"} style={guest.name ? undefined : { "--i": String(i) }} r={(HEAD_R - 2) * s} />
          <g class="seat-head">
            <circle r={HEAD_R * s} fill={tone.head} class="seat-face" data-me={mine && i === 0 ? "" : undefined} />
            {plan.names && (
              <g class="seat-mood" transform={`scale(${s})`}>
                <circle cx={-6} cy={-2.5} r={2.3} />
                <circle cx={6} cy={-2.5} r={2.3} />
                <path d={MOUTH[guest.at === "maybe" ? "maybe" : "yes"]} />
              </g>
            )}
          </g>
          {/* a face for whoever is there, over their name; the initial where the seat is empty, or the table too full for names */}
          {!(plan.names && sits) && guest.name && (
            <text class="seat-initial" y={6 * s} font-size={17 * s}>
              {initialOf(guest.name)}
            </text>
          )}
          {plan.names && guest.name && (
            <text class="seat-name" y={nameAt(seat, sits, s)} font-size={13.5}>
              {shortName(guest.name)}
            </text>
          )}
          {guest.here && <circle class="seat-here" cx={15 * s} cy={15 * s} r={5.5} />}
          {guest.must && (
            <g class="seat-must" transform={`translate(${15 * s} ${-15 * s})`}>
              <circle r={8.500} />
              <path d={STAR} />
            </g>
          )}
        </g>
      ))}
    </svg>
  );
}
