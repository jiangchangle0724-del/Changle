// The pieces every question's card is made of (ui/Decision.tsx): where it comes from (the city's picture,
// its name and its rule's), a team to pick, how a city's set stands, a clock that runs out.
import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { BOARD, CITY_AT, GROUPS, GROUP_SPACES, groupAt, type GameState } from "../../engine";
import type { RoomView } from "../../room/protocol";
import { CityPoster } from "../art/posters";
import { getLang, groupName, spaceName, t, tx } from "../i18n";
import { serverNow } from "../store";
import { FaceRing } from "./Hud";
import { TEAM_COLORS, seatName, teamOf, useCountdown } from "./common";
import { CompassIcon, PlaneIcon, SealIcon } from "./icons";

/** A place's picture: the city's poster; for a route, a service or the corners, a sign. */
export function PlacePic({ at }: { at: number }) {
  const city = CITY_AT[at];
  if (city)
    return (
      <span class="place-pic poster">
        <CityPoster id={city.id} />
      </span>
    );
  const k = BOARD[at]?.k;
  return <span class={`place-pic sign k-${k}`}>{k === "route" ? <PlaneIcon size={26} /> : k === "service" ? <SealIcon size={26} /> : <CompassIcon size={26} />}</span>;
}

/** Where a question comes from, over the question: the city's picture, its name, and the name of its rule. */
export function Where({ at, note }: { at: number; note?: string }) {
  const city = CITY_AT[at];
  return (
    <p class="ask-where">
      <PlacePic at={at} />
      <span>
        <b>{spaceName(at)}</b>
        {(note || city) && <small>{note ?? tx(city!.rule.title)}</small>}
      </span>
    </p>
  );
}

/** How a city's set stands: a dot for each of its cities, in the colour of whoever has it; this one ringed. */
export function SetDots({ v, at }: { v: RoomView; at: number }) {
  const grp = groupAt(at);
  if (grp === null) return null;
  const s = v.game!.s;
  const g = GROUPS.find((x) => x.id === grp)!;
  return (
    <span class="set-dots" style={{ "--g": g.color }}>
      <span class="set-name">{groupName(grp)}</span>
      {GROUP_SPACES[grp].map((x) => {
        const owner = s.deeds[x]!.owner;
        const team = owner >= 0 ? teamOf(v, owner) : undefined;
        return <i key={x} class={x === at ? "this" : owner >= 0 ? "taken" : ""} style={team ? { "--team": TEAM_COLORS[team.color] } : undefined} />;
      })}
    </span>
  );
}

/** Whether `seat`, taking `at`, would have all of its set. */
export function wouldComplete(s: GameState, seat: number, at: number): boolean {
  const grp = groupAt(at);
  return grp !== null && GROUP_SPACES[grp].every((x) => x === at || s.deeds[x]!.owner === seat);
}

/** Teams to pick one from, all in one row (five at most): a face, a name, a word more. */
export function TeamPick({ v, seats, sub, pick }: { v: RoomView; seats: number[]; sub?: (seat: number) => ComponentChildren; pick: (seat: number) => void }) {
  return (
    <div class="choices teams">
      {seats.map((seat) => (
        <button key={seat} type="button" class="btn opt" title={seatName(v, seat)} onClick={() => pick(seat)}>
          <FaceRing color={teamOf(v, seat)?.color ?? 0} size={seats.length > 4 ? 40 : 46} p={null} />
          <span class="opt-in">
            <b>{seatName(v, seat)}</b>
            {sub && <small>{sub(seat)}</small>}
          </span>
        </button>
      ))}
    </div>
  );
}

/** A clock running out: a bar that empties, and the seconds. `ms`: how long the whole of it is. */
export function Fuse({ until, ms }: { until: number | null; ms: number }) {
  const s = useCountdown(until);
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = bar.current;
    if (!el || !until) return;
    const left = Math.max(0, until - serverNow());
    const run = el.animate([{ transform: `scaleX(${Math.min(1, left / ms)})` }, { transform: "scaleX(0)" }], { duration: left, fill: "forwards" });
    return () => run.cancel();
  }, [until, ms]);
  if (s === null) return null;
  return (
    <p class={`fuse${s <= 3 ? " short" : ""}`}>
      <span class="fuse-bar">
        <i ref={bar} />
      </span>
      <b class="countdown num">{t("secs", { n: s })}</b>
    </p>
  );
}

/** A place's name in the page's other language, for under its own. */
export const otherName = (at: number): string => {
  const city = CITY_AT[at];
  return city ? (getLang() === "zh" ? city.name.en : city.name.zh) : "";
};
