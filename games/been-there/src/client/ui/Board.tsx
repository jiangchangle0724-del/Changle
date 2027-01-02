import type { ComponentChildren, VNode } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { CITY_AT, GROUPS, JOURNEY_CARDS, POSTCARDS, ROUTE_SPACES, type GameEvent } from "../../engine";
import type { DanceView, FeedItem, RoomView } from "../../room/protocol";
import { Seen, type Mood } from "../art/characters";
import { Dice } from "../art/dice";
import { RoundBoard, STRAIGHT_MS, TOKEN_R, TOKEN_SCALE, TOY_SCALE, YEAR_DARK, angleOf, rentSpace, xy, type BoardFx, type Fallen, type Rig, type SpaceMark, type TokenMark, type WorldMark } from "../art/RoundBoard";
import type { Flight } from "../art/RouteMap";
import { file, served } from "../base";
import { getLang, money, t, tx, type Key } from "../i18n";
import { MAP_SIZES, prefs, type MapSize } from "../prefs";
import { TEAM_COLORS, TEAM_LETTERS, seatName, teamOf } from "./common";
import { CitySheet } from "./CitySheet";
import { Bags } from "./Bags";
import { goneAt, useClaim } from "./claim";
import { useHud, useSide, type Covered } from "./floats";
import { usePot } from "./Pot";
import { CLAIM_FIT, claimZoom } from "./frame";
import { TURN_PUSH, ZOOM, useMapView } from "./mapView";
import { LATE_MS, litSets, useNewSets } from "./Sets";
import { useMidnight } from "./Midnight";
import { currentNews, newsTag } from "./News";
import { reducedMotion } from "../motion";
import { serverNow, update } from "../store";
import { LandStamp, Ride, leanFit, mix, placeCamLayers, project, rest, viewBoard } from "./Ride";
import { stage, type DrawNow, type TossNow } from "./stage3d";
import { paintStamp } from "./stampPaint";
import { CARD_DRAW } from "../world3d/beats";
import { CLAIM } from "../world3d/claim";
import { BEAT, beatsOf, cardDrawnAt, moveInPlay, noteStamp, planMove, ridesOn, stampOf, walkOf, withTimes, type Quick, type RidePlan } from "./ridePlan";
import { sfx } from "../sound";
import { World3D } from "./World3D";
import { world3dWanted } from "./want3d";
import { thrownAt, useGrip, useThrowing } from "./throwing";
import { useWorldMoment } from "./World";
import { aimOf, type Aim } from "./aim";
import { SPOT_MS, justSpotted, useSpot } from "./spot";

export { reducedMotion };

/** How a token looks right now, from the latest thing that happened to its team. */
export function moodOf(v: RoomView, seat: number): Mood {
  const s = v.game!.s;
  if (s.ps[seat]?.out) return "sad";
  const recent = v.feed.slice(-10).filter(thisGame(v));
  for (let i = recent.length - 1; i >= 0; i--) {
    const f = recent[i];
    if (f.t !== "game") continue;
    const e = f.e;
    switch (e.t) {
      case "rent":
        if (e.p === seat) return "shock";
        if (e.to === seat) return "smug";
        break;
      case "pay":
      case "debt":
        if (e.p === seat) return "shock";
        break;
      case "buy":
      case "passport":
        if (e.p === seat) return "happy";
        break;
      case "auction":
        if (e.winner === seat) return "happy";
        break;
      case "card":
        if (e.p === seat) return "curious";
        break;
      case "jail":
      case "bankrupt":
        if (e.p === seat) return "sad";
        break;
      case "bags":
        if (e.p === seat) return "smug";
        if (e.from === seat) return "shock";
        break;
      case "pot":
        if (e.p === seat) return "happy";
        break;
      case "manage":
        if (e.p === seat && e.k === "build") return "happy";
        break;
    }
  }
  return "idle";
}

/** How long a stamp stays on the board (ms; its animation in art.css runs as long). */
const FX_MS = 1_800;
/** What the board without 3D lies on: a photograph of the 3D one's table, out of focus (scripts/photo.cjs). */
const TABLE = { "--room-tall": `url(${file("flat/room-tall.webp")})`, "--room-wide": `url(${file("flat/room-wide.webp")})` };
/** …and a world event's effect (art.css .wf). */
const WORLD_FX_MS = 3_600;
/** …and a team gone broke: its token falling over and fading (art.css token-fall, token-gone). */
const FALL_MS = 2_400;
/** When the auctioneer's gavel strikes a sale's stamp (art.css fx-gavel: 16% of FX_MS), and the sound with it. */
const GAVEL_MS = 290;
/** A city's New Year (ui/Midnight.tsx): its light on the board; how long before midnight a phone's map turns
 * to its island (`r`: how far out it looks, board units), and its landmark comes up there; how long the
 * camera takes down to the table for it, and back (ms). */
const YEAR = { gold: "#ffc95c", look: 5000, r: 235, up: 4000, down: 2600, back: 2200, tv: { z: 1.14, ty: 90 } };
const smooth = (k: number) => k * k * (3 - 2 * k);
/** A rent this big makes a moment of it (the party forfeit's huge rent: room.ts). */
export const BIG_RENT = 500;

/**
 * A city sold at auction, a team gone broke: a stamp on its space for a moment, in the team's colour
 * (a sale's struck by the auctioneer's gavel, with its knock); and the team gone broke, its token
 * falling over (`fallen`) with a sound going down, once its move's token is down on the space it
 * couldn't pay for (until then its token walks there: Board keeps it). Only what happens while the board
 * is up: what was in the feed when it first drew is old news.
 */
function useBoardFx(v: RoomView): { fx: BoardFx[]; fallen: Fallen[] } {
  const [fx, setFx] = useState<BoardFx[]>([]);
  const [fallen, setFallen] = useState<Fallen[]>([]);
  const seen = useRef<number | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const lastId = v.feed.length ? v.feed[v.feed.length - 1].id : 0;
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    const from = seen.current;
    seen.current = Math.max(from ?? 0, lastId);
    if (from === null) return;
    const later = (ms: number, run: () => void) => (ms > 20 ? timers.current.push(setTimeout(run, ms)) : run());
    const show = (list: BoardFx[]) => {
      const ids = new Set(list.map((f) => f.id));
      setFx((now) => [...now, ...list]);
      timers.current.push(setTimeout(() => setFx((now) => now.filter((f) => !ids.has(f.id))), FX_MS));
    };
    const sold: BoardFx[] = [];
    for (const f of v.feed) {
      if (f.id <= from || f.t !== "game") continue;
      const e = f.e;
      if (e.t === "auction" && e.winner !== null) {
        const team = teamOf(v, e.winner);
        sold.push({ id: f.id, kind: "sold", at: e.at, label: t("fx_sold"), color: team ? TEAM_COLORS[team.color] : "var(--active)" });
      } else if (e.t === "bankrupt" && v.game) {
        const at = v.game.s.ps[e.p]?.pos ?? 0;
        const wait = Math.max(0, landingOf(v, e.p, f.id) + 250 - serverNow());
        const fall: Fallen = { key: f.id, seat: e.p, at, kind: teamOf(v, e.p)?.color ?? 0, start: performance.now() + wait };
        setFallen((now) => [...now, fall]);
        later(wait, () => {
          show([{ id: f.id, kind: "broke", at, label: t("fx_broke"), color: "var(--active)" }]);
          sfx.broke();
          // (the board draws its token falling from now: ui/Board.tsx stops drawing it walking)
          setFallen((now) => [...now]);
        });
        timers.current.push(setTimeout(() => setFallen((now) => now.filter((x) => x !== fall)), wait + FALL_MS));
      }
    }
    if (!sold.length) return;
    show(sold);
    if (!reducedMotion()) later(GAVEL_MS, () => sfx.bid());
  }, [lastId]);
  return { fx, fallen };
}

/**
 * Rent paid while the board is up: what stands on the city bounces with its windows lit (RoundBoard
 * rentSpace) as the money changes hands, once the token that pays it is down on the city (its move's
 * stamp). On the big screen with the till's sound (a big rent's grander).
 */
function useRentFx(v: RoomView, rig: { current: Rig | null }, tv: boolean) {
  const seen = useRef<number | null>(null);
  const timers = useRef<number[]>([]);
  const lastId = v.feed.length ? v.feed[v.feed.length - 1].id : 0;
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    const from = seen.current;
    seen.current = Math.max(from ?? 0, lastId);
    if (from === null || reducedMotion()) return;
    for (const f of v.feed) {
      if (f.id <= from || f.t !== "game" || f.e.t !== "rent" || f.e.amount <= 0) continue;
      const { at, amount, p } = f.e;
      const big = amount >= BIG_RENT;
      const wait = Math.max(0, landingOf(v, p, f.id) + 260 - serverNow());
      timers.current.push(
        window.setTimeout(() => {
          rentSpace(rig.current?.svg, at, big);
          if (tv) sfx.rent(big);
        }, wait),
      );
    }
  }, [lastId]);
}

/**
 * The tokens just sent straight to a space, not walked there by a throw: across the middle by Beijing's
 * Central Axis (the way the lit path showed: ui/aim.ts), over to a route by an Air Miles card, changing
 * places with a tango's partner, to Immigration. The board flies them there over the middle of the
 * board (art/RoundBoard.tsx `straight`). By seat: when it set off (performance.now() ms).
 */
function straightMoves(v: RoomView): Record<number, number> {
  const out: Record<number, number> = {};
  const now = serverNow();
  const last: Record<number, GameEvent> = {};
  for (const f of v.feed) {
    if (f.t !== "game") continue;
    const e = f.e;
    if (!("p" in e) || typeof e.p !== "number") continue;
    const before = last[e.p];
    last[e.p] = e;
    if (e.t !== "move" || now - f.at > STRAIGHT_MS + 1500) continue;
    const jumped = before?.t === "rule" && before.city === "beijing";
    const flown = before?.t === "card" && before.id === "miles" && ROUTE_SPACES.includes(e.to);
    if (jumped || flown) out[e.p] = performance.now() + (f.at - now);
  }
  // (a tango's partners change places, and a team sent to Immigration goes there, the same way)
  for (const f of v.feed) {
    if (f.t !== "game" || now - f.at > STRAIGHT_MS + 1500) continue;
    const e = f.e;
    const t = performance.now() + (f.at - now);
    if (e.t === "rule" && e.city === "buenosaires" && e.accepted && typeof e.partner === "number") out[e.p] = out[e.partner] = t;
    if (e.t === "jail") out[e.p] = t;
  }
  return out;
}

/**
 * The spaces the question in play is about (ui/aim.ts), once the move that brought it has played:
 * none while a move plays (the token gets there first: nothing tells where a move ends before it does),
 * drawn again as it's over.
 */
function useAim(v: RoomView): Aim | null {
  const aim = aimOf(v);
  const m = aim ? moveInPlay(v) : null;
  const [, tick] = useState(0);
  useEffect(() => {
    if (!m) return;
    const id = window.setTimeout(() => tick((n) => n + 1), Math.max(0, m.ready - serverNow()) + 30);
    return () => clearTimeout(id);
  }, [m?.ready]);
  return aim && !m ? aim : null;
}

/** When the token of `seat` is down on the space a feed item (`id`) came with (server time): its move's
 * stamp, if that move is still playing; 0 if it isn't. */
function landingOf(v: RoomView, seat: number, id: number): number {
  const raw = planMove(v, [seat]);
  if (!raw || raw.key > id) return 0;
  const m = withTimes(raw);
  return m.start + m.t.land;
}

/** A big rent on this phone's board, as its token pays it (a phone's own team's move plays it on the
 * ride, so not that), for the map to push in on the city for a moment; null if none. */
function bigRentHere(v: RoomView): { at: number; key: string; from: number; push: number } | null {
  for (let i = v.feed.length - 1; i >= 0; i--) {
    const f = v.feed[i];
    if (serverNow() - f.at > 6000) return null;
    if (f.t !== "game" || f.e.t !== "rent" || f.e.amount < BIG_RENT) continue;
    if (v.you.seats.includes(f.e.p) && ridesOn()) return null;
    const land = landingOf(v, f.e.p, f.id) || f.at;
    return { at: f.e.at, key: `r${f.id}`, from: performance.now() + (land - serverNow()), push: 1.6 };
  }
  return null;
}

/** Feed items from this game: after a rematch the room's feed still holds the last game's end. */
export const thisGame = (v: RoomView) => (f: FeedItem) => !v.game || f.at >= v.game.startedAt;

/** The latest flight: a token reaching a city in a different region from the last city it visited. */
function latestFlight(v: RoomView): (Flight & { seat: number }) | null {
  const lands = v.feed.filter((f) => f.t === "game" && f.e.t === "land" && CITY_AT[(f.e as { at: number }).at]).filter(thisGame(v)) as {
    id: number;
    e: Extract<GameEvent, { t: "land" }>;
  }[];
  const last = lands[lands.length - 1];
  if (!last) return null;
  const to = CITY_AT[last.e.at]!;
  // The engine names the city the team came from; a game saved before it did is looked up in the feed.
  let from = last.e.from === undefined ? undefined : CITY_AT[last.e.from];
  for (let i = lands.length - 2; i >= 0 && last.e.from === undefined; i--) {
    if (lands[i].e.p !== last.e.p) continue;
    from = CITY_AT[lands[i].e.at];
    break;
  }
  return from && from.group !== to.group ? { from: from.id, to: to.id, key: last.id, seat: last.e.p } : null;
}

/** A flight takes off a moment after the token is down on its city: the stamp first, then the trip. */
const TAKE_OFF = 250;

/**
 * The latest flight as the map flies it: the team's own token flies the route, taking off a moment
 * after its token is down on the ring and stamped (it walks there first: nothing tells the landing
 * before the stamp), on every screen in step with the move. A flight seen after its move is over goes
 * at once.
 */
export function flightToFly(v: RoomView): Flight | null {
  const f = latestFlight(v);
  if (!f) return null;
  const m = moveInPlay(v);
  // (after the stamp as this page plans it, by the same reading of the clock: ridePlan.ts noteStamp)
  const stamp = m && m.seat === f.seat ? (stampOf(m.seat, m.land) ?? Date.now() + (m.land - serverNow())) : undefined;
  const at = stamp !== undefined ? performance.now() + (stamp + TAKE_OFF - Date.now()) : undefined;
  return { from: f.from, to: f.to, key: f.key, kind: teamOf(v, f.seat)?.color ?? f.seat, at };
}

/**
 * How far the board leans back at rest (degrees), as a board on a table seen from a chair: a phone's
 * or a laptop's at every size of its map (a bigger map is the same table seen closer, dragged round as
 * it shows: ui/mapView.ts), and the big screen's, whose drawn board leans as far as a phone's 3D one
 * (a wide screen has the room beside it, not above). `finale`: at the end, down by the winner.
 */
export const LEAN = { tv: 38, table: 26, table3d: 38, finale: 50, year: 50 };
/**
 * How much bigger a phone's or a laptop's board is drawn than it shows, shrunk back by its own
 * transform (ui/Ride.tsx viewBoard): leaning back in perspective, a browser paints the board at one
 * pixel to each of its own whatever the map's size or the camera's zoom, so the satellite map came out
 * in blocks and the names and dots soft once the map was made bigger (11-29). Twice as big, it has the
 * pixels. (Not the big screen: its board is big already and its map is never made bigger.)
 */
export const DRAW = 2;
export const boardLean = (big: boolean): number => (big ? LEAN.tv : LEAN.table);
/** A game's opening shot (the 3D board in its room): how far round the table and how low the camera
 * goes (degrees), how long the whole shot takes (ms) and how much of that is the going out, and how
 * new a game has to be for it (ms: a screen that joins later just sees the board). */
const OPENING = { round: 58, lean: 63, ms: 4400, out: 0.15, fresh: 40_000 };
/** How far two fingers can lean a phone's board back (degrees): from nearly over it to low over the table. */
export const LEAN_RANGE = { min: 12, max: 50 };

/**
 * Which space the table turns where. A phone with first-person moves keeps its own token at
 * 9 o'clock, where its camera pushes in (so its turn starts without the table turning, and a ride
 * ends where the table rests). With reduced motion, or the setting off, a phone's table never
 * turns. The big screen (and a phone with no team) turns the team on turn to the bottom when the
 * turn passes, not while a token is walking.
 */
function useFocus(v: RoomView, tv: boolean, winner: number | null): { focus: number; at: number } {
  const s = v.game!.s;
  const mine = v.you.seats;
  const seatRef = useRef<number | null>(null);
  const turnRef = useRef<{ turn: number; pos: number } | null>(null);
  // (the end of the game: the winner comes round to the front, the islands behind, a little to a side)
  if (winner !== null && ridesOn()) return { focus: s.ps[winner]?.pos ?? 0, at: tv ? 214 : 270 };
  if (!tv && mine.length) {
    if (!ridesOn()) return { focus: 0, at: 180 };
    const seat = mine.includes(s.turn) ? s.turn : seatRef.current !== null && mine.includes(seatRef.current) ? seatRef.current : mine[0];
    seatRef.current = seat;
    return { focus: s.ps[seat]?.pos ?? 0, at: 270 };
  }
  if (!turnRef.current || turnRef.current.turn !== s.turn) turnRef.current = { turn: s.turn, pos: s.ps[s.turn]?.pos ?? 0 };
  return { focus: turnRef.current.pos, at: 180 };
}

/** How long a throw no ride plays stays on the 3D board (ms): its dice fly in and lie there, their sum
 * over them; doubles a little longer, for their call. */
const TOSS_MS = { plain: 2800, doubles: 3600 };
/** …and a computer's, which goes by quicker (and in fast forward, in a moment): till its token is there. */
const TOSS_QUICK: Record<Quick, number> = { 1: 2100, 2: 620 };

type Thrown = { id: number; at: number; e: Extract<GameEvent, { t: "roll" }> };
/** The table's latest throw, anyone's. */
function latestThrow(v: RoomView): Thrown | null {
  for (let i = v.feed.length - 1; i >= 0; i--) {
    const f = v.feed[i];
    if (f.t === "game" && f.e.t === "roll") return { id: f.id, at: f.at, e: f.e };
  }
  return null;
}

/**
 * With the 3D board every throw's dice are real ones on it (world3d/dice.ts). A move this screen plays
 * tells the layer of its throw itself (ui/Ride.tsx); any other is told here (`stage.toss`), for as
 * long as it's fresh: another team's on a phone, and a throw that moved no token or that no ride
 * played (the third doubles, a car permit's, one with something on a clock up). `hit`: the table's
 * latest throw; `ride`: the move this screen is playing; `on`: the 3D board is up.
 */
function useToss(hit: Thrown | null, ride: RidePlan | null, on: boolean) {
  // (a throw a ride has played, even one cut short, isn't thrown again)
  const ridden = useRef(-1);
  if (ride?.rolled) ridden.current = ride.key;
  const key = on && hit && hit.id !== ridden.current ? hit.id : null;
  useEffect(() => {
    if (key === null || !hit) return;
    const doubles = !!hit.e.doubles && hit.e.dice.length === 2;
    const q = hit.e.q;
    const left = hit.at + (q ? TOSS_QUICK[q] : doubles ? TOSS_MS.doubles : TOSS_MS.plain) - serverNow();
    if (left <= 0) return;
    const sum = hit.e.dice.reduce((a, b) => a + b, 0);
    const toss: TossNow = { key: hit.id, values: hit.e.dice, at: hit.at, seat: hit.e.p, sum: hit.e.steps === sum ? `${sum}` : `${sum} → ${hit.e.steps}`, doubles, ...(q ? { rate: BEAT.dice / beatsOf(q).dice } : {}) };
    stage.toss = toss;
    const id = window.setTimeout(() => {
      if (stage.toss === toss) stage.toss = null;
    }, left);
    return () => {
      clearTimeout(id);
      if (stage.toss === toss) stage.toss = null;
    };
  }, [key]);
}

/**
 * Another team's card, on a phone with the 3D board: it comes off the real deck on the table as their
 * token gets to the card's space, is held up a moment for this phone to read, and goes back onto its
 * pile (world3d/cards.ts, `stage.draw`). This phone's own team's card is the play window's to tell
 * (ui/Moments.tsx CardFace), and comes first. `on`: the 3D board is up, with a table that has things
 * on it.
 */
function useOthersDraw(v: RoomView, on: boolean) {
  let hit: { id: number; at: number; e: Extract<GameEvent, { t: "card" }> } | null = null;
  for (let i = v.feed.length - 1; i >= 0 && !hit; i--) {
    const f = v.feed[i];
    if (f.t === "game" && f.e.t === "card") hit = { id: f.id, at: f.at, e: f.e };
  }
  // (in fast forward there'd be no reading it: it's in the log)
  const theirs = on && !v.hurry && hit && v.you.seats.length > 0 && !v.you.seats.includes(hit.e.p) ? hit : null;
  const key = theirs?.id ?? null;
  useEffect(() => {
    if (!theirs) return;
    const now = serverNow();
    const c = (theirs.e.deck === "journey" ? JOURNEY_CARDS : POSTCARDS).find((x) => x.id === theirs.e.id);
    // (a card drawn a while ago is history: a phone coming back to the page)
    if (!c || now - theirs.at > 6000) return;
    const plan = planMove(v, [theirs.e.p], now);
    const wait = Math.max(0, (plan ? cardDrawnAt(withTimes(plan)) : 0) - now);
    let draw: DrawNow | null = null;
    let off = 0;
    const start = window.setTimeout(() => {
      // (this phone's own card is in the air: theirs is left to the log)
      if (stage.draw) return;
      const team = teamOf(v, theirs.e.p);
      draw = {
        key: theirs.id,
        deck: theirs.e.deck,
        at: performance.now(),
        label: t(theirs.e.deck === "journey" ? "journey" : "postcard"),
        title: tx(c.title),
        text: tx(c.text),
        mine: false,
        ...(team ? { who: { letter: TEAM_LETTERS[team.color] ?? "", name: seatName(v, theirs.e.p), color: TEAM_COLORS[team.color] ?? TEAM_COLORS[0] } } : {}),
      };
      stage.draw = draw;
      off = window.setTimeout(() => {
        if (stage.draw === draw) stage.draw = null;
      }, CARD_DRAW.otherOut + 60);
    }, wait);
    return () => {
      clearTimeout(start);
      clearTimeout(off);
      if (draw && stage.draw === draw) stage.draw = null;
    };
  }, [key]);
}

export function Board({
  v,
  big,
  center,
  over,
  ride,
  rideMode = "fp",
  urgent,
  onRideReady,
  onRideDone,
  covered,
  onSheet,
  onWant,
  finale = null,
}: {
  v: RoomView;
  /** The big screen. */
  big?: boolean;
  /** On a phone, what's up over the bottom of the board (ui/Game.tsx): the play window, or a sheet that
   * leaves the board to be seen above it (Mine, the trades). The map keeps what it follows above it. */
  covered?: Covered;
  /** A space's sheet came up, or went (ui/CitySheet.tsx); and its owner is to be asked for it. */
  onSheet?: (up: boolean) => void;
  onWant?: (at: number) => void;
  /** The game is over (a player's own screen): the table looks at the winner, who dances, from low down
   * and going slowly round, with fireworks over the board. */
  finale?: number | null;
  center?: ComponentChildren;
  over?: ComponentChildren;
  /** A move to play (ridePlan.ts): a phone's own team's, or on the big screen anyone's. */
  ride?: RidePlan | null;
  rideMode?: "fp" | "flat" | "tv";
  /** Something on a clock came up for this phone: a ride gives way. */
  urgent?: boolean;
  onRideReady?: (key: number) => void;
  onRideDone?: (key: number) => void;
}) {
  const g = v.game!;
  const s = g.s;
  const [open, setOpen] = useState<number | null>(null);
  const { focus, at: focusAt } = useFocus(v, !!big, finale);
  const rig = useRef<Rig | null>(null);
  const throwing = useThrowing();
  // (a finger is down on the throw button: the dice are in the hand)
  const grip = useGrip() && !ride && s.pending?.k === "roll" && v.you.seats.includes(s.pending.who);
  useRentFx(v, rig, !!big);
  const { fx, fallen } = useBoardFx(v);
  // (a team gone broke walks to where it went broke before it falls: useBoardFx)
  const walking = (seat: number) => fallen.some((f) => f.seat === seat && performance.now() < f.start - 30);
  // The other teams' tokens walk in step with their thrower's ride (a phone), and land with a stamp.
  const others = big ? [] : s.ps.flatMap((p, seat) => ((p.out && !walking(seat)) || v.you.seats.includes(seat) ? [] : [seat]));
  const walks: Record<number, { start: number; per: number; via?: number }> = {};
  const landings: { seat: number; at: number; land: number }[] = [];
  const nowS = serverNow();
  for (const seat of others) {
    const w = walkOf(v, seat, nowS);
    if (!w) continue;
    // (sent on from where the walk ends, to Immigration: it walks there, then flies on)
    walks[seat] = { start: performance.now() + (w.start - nowS), per: w.per, via: w.to !== s.ps[seat].pos ? w.to : undefined };
    landings.push({ seat, at: w.to, land: w.land });
  }
  const still = useRef<{ key: number; board: VNode } | null>(null);
  const news = currentNews(s);
  const marks: (SpaceMark | null)[] = s.deeds.map((d, at) => {
    if (!d) return null;
    const team = d.owner >= 0 ? teamOf(v, d.owner) : undefined;
    const city = CITY_AT[at];
    return {
      owner: team ? { color: TEAM_COLORS[team.color], letter: TEAM_LETTERS[team.color] } : null,
      houses: d.houses,
      mortgaged: d.mort,
      news: news && city && news.item.cities.includes(city.id) ? newsTag(news.item) : undefined,
    };
  });
  // (for the flat map: the cities the teams have been to, and the cities with buildings, their windows
  // lit, a hotel's brighter)
  const visited = [...new Set(s.ps.flatMap((p) => p.stamps ?? []))];
  const cityGlows = s.deeds.flatMap((d, at) => (d?.houses && CITY_AT[at] ? [{ city: CITY_AT[at]!.id, hotel: d.houses >= 5 }] : []));
  const tokens: TokenMark[] = s.ps.flatMap((p, seat) => {
    if (p.out && !walking(seat)) return [];
    const team = teamOf(v, seat);
    const kind = team?.color ?? 0;
    return [{ seat, at: p.pos, kind, mood: finale === seat ? "happy" : moodOf(v, seat), badge: { color: TEAM_COLORS[kind], letter: TEAM_LETTERS[kind] } }];
  });
  const tokenScale = big ? TOKEN_SCALE.tv : TOKEN_SCALE.phone;
  // A world event as it comes, and the city one in force has struck (a meteor's crater, a city locked down).
  const [moment] = useWorldMoment(v, WORLD_FX_MS);
  const w = v.game?.s.world;
  const worldMark: WorldMark | null =
    w && w.at !== null && (w.id === "meteor" || w.id === "terror") ? { id: w.id, at: w.at, tag: t(`worldTag_${w.id}`) } : null;
  // The map's size on a phone or a laptop (ui/mapView.ts); the big screen always fits the whole board.
  const wrap = useRef<HTMLDivElement>(null);
  const pan = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const zoomable = !big;
  const size: MapSize = zoomable ? prefs.mapSize : "s";
  // (the table fills the screen: the board's square on it, and what's free of it now)
  const side = useSide();
  // (a space's own sheet is up over the table's lower half too)
  const { frame, free } = useHud(wrap, big ? null : open !== null ? "sheet" : (covered ?? null), side, big, finale !== null);
  useEffect(() => onSheet?.(open !== null), [open !== null]);
  const boardAt = frame.size;
  // (how far the board leans back: the layout's, or as this phone's two fingers last set it)
  const [tilt, setTilt] = useState<number | null>(() => (zoomable ? prefs.tilt : null));
  // Real travelers stand on the leaning board where the screen can draw them (ui/World3D.tsx); the 2D
  // tokens step aside while they show.
  const w3dWanted = world3dWanted();
  const [w3d, setW3d] = useState(false);
  // (until it's there, a photograph of the table stands in on a player's screen: Curtain)
  const [no3d, setNo3d] = useState(false);
  // (with the 3D board up, a phone looks at the table from lower down, `LEAN.table3d`: people stand
  // on it, and the room shows beyond its far edge. It eases there as the 3D picture comes up.)
  const ending = finale !== null;
  // (a city's New Year, from a few seconds before it till its fireworks are over: ui/Midnight.tsx)
  const eve = useMidnight();
  const under = !!eve && eve.t >= -YEAR.look && eve.t < eve.show;
  const lean = ending && w3d ? LEAN.finale : (tilt ?? (w3d ? LEAN.table3d : boardLean(!!big)));
  // (while two fingers turn the table or lean the board: what they've done so far, drawn at once; and how
  // far the camera has come down for a New Year's fireworks, 0 to 1)
  const live = useRef<{ yaw: number; lean: number | null; low: number }>({ yaw: 0, lean: null, low: 0 });
  /** The board at rest, the table turned to `rot`, as the camera stands this moment. */
  const resting = (rot: number) => {
    const c = rest(rot, live.current.lean ?? lean);
    if (!live.current.low) return c;
    const low = rest(rot, Math.max(LEAN.year, lean));
    // (the big screen has no map to go to the island: its camera comes a little nearer, the board moving
    // down to leave the top of the screen to the fireworks)
    return mix(c, big ? { ...low, z: YEAR.tv.z, ty: low.ty + YEAR.tv.ty } : low, smooth(live.current.low));
  };
  /** Ends a game's opening shot, while one plays (below). */
  const endOpening = useRef<(() => void) | null>(null);
  // Real dice for every throw (world3d/dice.ts): the ones no ride here plays; and this phone's own,
  // in the hand from the tap until the server's answer (a throw by anyone since the tap) comes.
  const thrown = latestThrow(v);
  useToss(thrown, ride ?? null, w3d);
  useOthersDraw(v, w3d && !big);
  // (the table's latest throw as the tap found it is the one this page had drawn before: a game played
  // on this phone alone answers in the same breath, and its dice are never in the hand)
  const tap = useRef({ at: -Infinity, last: -1 });
  const drawnThrow = useRef(-1);
  if (tap.current.at !== thrownAt()) tap.current = { at: thrownAt(), last: drawnThrow.current };
  drawnThrow.current = thrown?.id ?? -1;
  const holding = w3d && (grip || (throwing && !ride && tap.current.last === drawnThrow.current)) && v.you.seats.includes(s.turn) ? s.turn : null;
  // (in the same breath as the board, not after the next frame: the answer moves the thrower's token on, and a hand still
  // closed then was beside where it's going)
  useLayoutEffect(() => {
    if (holding === null) return;
    const hand = { seat: holding };
    stage.hand = hand;
    return () => {
      if (stage.hand === hand) stage.hand = null;
    };
  }, [holding]);
  // (the 3D board's islands are there in the middle: the flat map steps aside)
  const [isles3d, setIsles3d] = useState(false);
  // (the team dancing Rio's samba dances it on the board too: the layer reads the lesson's clock itself)
  // (and at the end of the game the winner does, for as long as anyone looks)
  const overAt = useRef(0);
  if (ending && !overAt.current) overAt.current = serverNow();
  const dance = ending ? { ...ALWAYS, seat: finale!, at: overAt.current } : (v.game?.dance ?? null);
  const party = useFireworks(v, ending && w3d ? finale : null);
  // (a full set just made lights up its spaces: ui/Sets.tsx; and over the middle of the 3D board,
  // fireworks in the team's colour and the set's, as the spaces light up: world3d/sparks.ts)
  const sets = useNewSets(v);
  const made = sets.length ? sets[sets.length - 1] : null;
  const cheer = made
    ? { key: made.key, colors: [TEAM_COLORS[teamOf(v, made.seat)?.color ?? 0], GROUPS.find((x) => x.id === made.group)?.color ?? TEAM_COLORS[0]], at: Number(made.key.split("@")[1]) + 500 + (made.late ? LATE_MS : 0) }
    : null;
  // (a city's own New Year: its space lights up as its clocks strike, a phone's map looks at its island
  // from a few seconds before, and the flat board has fireworks of its own: ui/Midnight.tsx)
  const feast = eve ? eve.m.cities.map((id) => CITY_AT.findIndex((c) => c?.id === id)) : [];
  // (a team at an airport goes through somebody's suitcases: the carousel has the middle of the board, and the map
  // looks at it: ui/claim.ts, ui/Bags.tsx)
  const claim = useClaim(v);
  // (what lies at the Transit Lounge: ui/Pot.tsx)
  const lies = usePot(v);
  const pot = ending ? null : lies;
  const claimOn = claim && !ending && performance.now() >= claim.up - 2 ? claim : null;
  // (the spaces the question in play is about, lit: where a jump would land; or, for a moment, a city
  // this phone tapped in Mine or a trade: ui/spot.ts)
  const spotted = useSpot();
  const tapped = spotted && !ride && zoomable ? spotted : null;
  const asked = useAim(v);
  const aim = tapped ? { spaces: tapped.spaces, key: tapped.key, flash: SPOT_MS } : asked;
  // (a token sent straight to a space by a question answered flies there over the middle; this phone's
  // own lands before the table turns under it)
  const straight = straightMoves(v);
  const ownFlight = Math.max(0, ...v.you.seats.map((seat) => straight[seat] ?? 0));
  // (the drawn board's pictures aren't fetched where nobody sees it: on a player's screen the curtain is
  // down until the 3D board is there. The big screen shows the drawn one till then.)
  const drawn = !w3dWanted || no3d;
  const pictures = !!big || drawn;
  let table = (
    <RoundBoard
      marks={marks}
      tokens={tokens}
      focus={focus}
      active={s.ps[s.turn]?.pos}
      turn={s.turn}
      tokenScale={tokenScale}
      toyScale={drawn ? tokenScale : big ? TOY_SCALE.tv : TOY_SCALE.phone}
      flight={flightToFly(v)}
      onPick={ride ? undefined : setOpen}
      reduced={reducedMotion()}
      rig={rig}
      riding={ride ? ride.seat : null}
      focusAt={focusAt}
      walks={walks}
      pictures={pictures}
      ahead={drawn}
      fx={fx}
      worldFx={moment && { id: moment.id, kind: moment.e.id, at: moment.e.at }}
      worldMark={worldMark}
      lean={lean}
      lang={getLang()}
      lit={eve && eve.t >= 0 ? [...litSets(v, sets), { key: `year${eve.m.at}`, color: YEAR.gold, spaces: feast }] : litSets(v, sets)}
      year={eve && eve.t < eve.show ? { key: eve.m.at, cities: eve.m.cities, shells: eve.shells, start: performance.now() - eve.t, on: eve.t >= -YEAR.up, show: eve.show, by: big ? 2.1 : 1.3 } : null}
      fallen={fallen}
      visited={visited}
      aim={aim}
      straight={straight}
      pot={drawn && pot ? pot.amount : null}
      turnAfter={ownFlight ? ownFlight + STRAIGHT_MS + 120 : 0}
    />
  );
  // A ride turns the table itself, every frame: while it plays the table isn't drawn again (the same
  // drawing is handed back, which Preact skips), and once it's over it catches up in one go.
  if (ride) {
    if (still.current?.key !== ride.key) still.current = { key: ride.key, board: table };
    table = still.current.board;
  } else still.current = null;
  // (this phone's own move: its camera has the view, ui/Ride.tsx; the map's button steps aside)
  const moving = !!ride || throwing;
  const onTurn = s.ps[s.turn] && !s.ps[s.turn].out ? s.turn : null;
  // (a card drawn is held up in the middle of what's free: world3d/cards.ts)
  stage.free = free;
  const map = useMapView(wrap, pan, rig, {
    frame,
    free,
    tall: lean < 0.05 ? 1 : leanFit(lean).h,
    zoom: ZOOM[size],
    follow: zoomable ? onTurn : null,
    turnKey: `${g.startedAt}:${s.turns}`,
    moveKey: `${s.turn}:${s.ps[s.turn]?.pos}`,
    reduced: reducedMotion(),
    // (whose turn it is is where the camera goes: in on them as the turn passes, and back. Not under a
    // test robot, whose tests measure a map at rest, unless a test asks for it)
    turnPush: zoomable && (!navigator.webdriver || (window as unknown as { __turnPush?: boolean }).__turnPush) ? TURN_PUSH.by : 0,
    look: zoomable ? (tapped ? { at: tapped.spaces[0], key: tapped.key, push: ZOOM.m } : (builtHere(v) ?? (isles3d ? boughtHere(v) : null) ?? bigRentHere(v))) : null,
    // (the space a question is about, above the play window: at the middle size at least, so the map can
    // go to it whichever side of the board it's on)
    aim: ending ? { at: s.ps[finale!]?.pos ?? 0, key: "finale", push: big ? FINALE.far : FINALE.zoom, mine: true, r: TOKEN_R } : claimOn ? { at: 0, key: `claim${claimOn.key}`, push: big ? CLAIM_FIT.tv : claimZoom(frame.size, free), mine: true, r: 0 } : zoomable && asked?.look ? { at: asked.spaces[0], key: asked.key, push: ZOOM.m, mine: v.you.seats.includes(asked.who) } : zoomable && under ? { at: feast[0], key: `year${eve.m.at}`, push: w3d ? ZOOM.l : ZOOM.m, mine: false, r: YEAR.r } : null,
    // (where a point of the board shows in its square, the board leaning back as it rests)
    place: (x, y, rot) => {
      const p = project(x, y, resting(rot + (ending ? live.current.yaw : 0)), 1000);
      return [p.x - 500, p.y - 500];
    },
    // Two fingers: a pinch picks the size it left the map nearest; a twist turns the table (till the turn
    // passes, when it turns back to where it rests); both up or down lean the board back more or less,
    // remembered on this phone (seen from lower down, the travelers and the towns stand up off it).
    onSize: zoomable ? (next) => setMapSize(next) : undefined,
    onTurn: (deg, done) => {
      if (ride) return;
      endOpening.current?.();
      live.current.yaw = deg;
      restView();
      if (!done) return;
      const r = rig.current;
      live.current.yaw = 0;
      if (r) r.turn(r.rotation() + deg);
      restView();
    },
    onLean: (deg, done) => {
      if (ride) return;
      endOpening.current?.();
      // (to half a degree: each lean's fit to the box is worked out once, ui/Ride.tsx leanFit)
      const next = Math.round(2 * Math.max(LEAN_RANGE.min, Math.min(LEAN_RANGE.max, lean + deg))) / 2;
      live.current.lean = next;
      restView();
      if (!done) return;
      live.current.lean = null;
      prefs.tilt = next;
      setTilt(next);
    },
  });
  /** The board at rest, as two fingers have it this moment (no easing). */
  const restView = () => {
    const el = view.current;
    const r = rig.current;
    if (ride || !el || !r) return;
    el.classList.remove("easing");
    const c = resting(r.rotation() + live.current.yaw);
    const w = (el.parentElement ?? el).clientWidth || 1;
    viewBoard(el, c, r.rotation(), w);
    if (big) placeCamLayers(Array.from(wrap.current?.querySelectorAll<HTMLElement>(".board-cam") ?? []), c, w);
  };
  // A New Year's fireworks are looked up at: the camera comes down to the table for them, and up again
  // after. (Not while a move has it, and with reduced motion it stays where it is.)
  const down = under && w3d && !ending && !reducedMotion();
  useEffect(() => {
    if (ride) {
      live.current.low = 0;
      return;
    }
    if (live.current.low === (down ? 1 : 0)) return;
    let raf = 0;
    let was = performance.now();
    const frame = (now: number) => {
      // (a frame that's late doesn't make it jump)
      const by = Math.min(200, Math.max(0, now - was)) / (down ? YEAR.down : YEAR.back);
      was = now;
      const low = (live.current.low = Math.min(1, Math.max(0, live.current.low + (down ? by : -by))));
      restView();
      map.watch();
      if (low !== (down ? 1 : 0)) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [down, !!ride, lean]);
  // A game's opening shot, with the 3D board in its room (not the big screen): the camera comes in low
  // from round the table, the whole board small on it and the room beyond, and rises to where the
  // board rests. Once a game, while it's new; a move or two fingers end it.
  const opened = useRef<number | null>(null);
  const started = v.game?.startedAt ?? 0;
  useEffect(() => {
    const el = view.current;
    const r = rig.current;
    if (!w3d || big || ride || !started || !el || !r || opened.current === started || !stage.room?.walls) return;
    opened.current = started;
    if (serverNow() - started > OPENING.fresh || live.current.yaw || live.current.lean !== null) return;
    // (not under a test robot, whose tests measure a board at rest, unless a test asks for it)
    if (navigator.webdriver && !(window as unknown as { __w3dOpening?: boolean }).__w3dOpening) return;
    try {
      if (sessionStorage.getItem("bt.opening") === String(started)) return;
      sessionStorage.setItem("bt.opening", String(started));
    } catch {
      // (private mode: it may play again on a reload)
    }
    const t0 = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      const p = Math.min(1, (now - t0) / OPENING.ms);
      const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
      // (out and down from where the board rests, quickly, as the room fades in; then the slow rise back)
      const e = p < OPENING.out ? 1 - ease(p / OPENING.out) : ease((p - OPENING.out) / (1 - OPENING.out));
      const rot = r.rotation();
      const c = p < 1 ? mix(rest(rot - OPENING.round, OPENING.lean), rest(rot, lean), e) : rest(rot, lean);
      el.classList.remove("easing");
      stage.orbit = c.rot - rot;
      viewBoard(el, c, rot, (el.parentElement ?? el).clientWidth || 1);
      if (p < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    // (two fingers on the board take it over: ui/mapView.ts calls onTurn and onLean, below)
    endOpening.current = () => {
      cancelAnimationFrame(raf);
      stage.orbit = 0;
      endOpening.current = null;
    };
    return () => endOpening.current?.();
  }, [w3d, started, !!ride, lean]);
  // The end of the game: slowly round the winner, one way and back (not with reduced motion).
  useEffect(() => {
    if (!ending || !w3d || reducedMotion()) return;
    const t0 = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      live.current.yaw = FINALE.swing * Math.sin(((now - t0) / FINALE.ms) * 2 * Math.PI);
      stage.orbit = live.current.yaw;
      restView();
      map.watch();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      live.current.yaw = 0;
      stage.orbit = 0;
    };
  }, [ending, w3d, lean]);
  const hint = useMapHint(zoomable && size !== "s" && !moving && !ending);
  // Between moves the board rests as it lies (a move's camera has it meanwhile: ui/Ride.tsx), and on
  // the big screen its centre card stands over its middle. Only a new lean eases over
  // (`.easing`, styles.css): the board handed back by a move's camera (one cut short too) is at rest at
  // once, so a pushed-in board never shows unclipped past its box while it eases back.
  const leanShown = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = view.current;
    const r = rig.current;
    if (ride || !el || !r) return;
    // (a lean two fingers just set is there already: nothing to ease)
    const easing = leanShown.current !== null && leanShown.current !== lean && prefs.tilt !== lean;
    leanShown.current = lean;
    el.classList.toggle("easing", easing);
    const c = resting(r.rotation());
    // (the board's width as it shows: its frame's; the drawing may be drawn bigger, DRAW)
    const w = (el.parentElement ?? el).clientWidth || 1;
    viewBoard(el, c, r.rotation(), w);
    if (big) placeCamLayers(Array.from(wrap.current?.querySelectorAll<HTMLElement>(".board-cam") ?? []), c, w);
    if (!easing) return;
    const done = window.setTimeout(() => el.classList.remove("easing"), 700);
    return () => {
      clearTimeout(done);
      el.classList.remove("easing");
    };
  }, [ride, lean, boardAt]);
  const square = { left: `${frame.x}px`, top: `${frame.y}px`, width: `${frame.size}px`, height: `${frame.size}px` };
  /** Where a point of the board shows on the screen, and px to a board unit there (without the 3D board, which tells
   * the page itself): in its square as it leans, and the square as the map has moved it. */
  const onScreen = (x: number, y: number) => {
    const p = project(x, y, resting(rig.current?.rotation() ?? 0), frame.size);
    const moved = /translate\(([-.\d]+)px, ([-.\d]+)px\) scale\(([.\d]+)\)/.exec(pan.current?.style.transform ?? "");
    const [dx, dy, z] = moved ? moved.slice(1).map(Number) : [0, 0, 1];
    return { x: frame.x + dx + z * p.x, y: frame.y + dy + z * p.y, s: z * p.s };
  };
  const pick = (next: MapSize) => {
    setMapSize(next);
    map.recentre();
    hint.show(next);
  };
  const all = (
    <div class={`boardwrap${ride ? " on-ride" : ""}${zoomable ? " zoomable" : ""}${zoomable && size !== "s" && !moving ? " zoomed" : ""}${w3d ? " w3d" : ""}${w3d && isles3d ? " isles3d" : ""}${pictures && served ? " on-table" : ""}`} ref={wrap} data-map={size} style={pictures && served ? TABLE : undefined}>
      {/* (the photograph of the table goes dark for a city's New Year: the 3D room has a lamp to put out) */}
      {eve && !w3d && eve.t < eve.show && !reducedMotion() && <EveDark key={eve.m.at} t={eve.t} show={eve.show} />}
      {/* (behind the board: the sky the board leans back into on a ride) */}
      {ride && <div class="ride-sky" key={`sky-${ride.key}`} />}
      {/* (the map's size and where it's dragged to: ui/mapView.ts) */}
      <div class="board-pan" ref={pan} style={square}>
        {/* (the frame a move's camera moves, and the board leans back in at rest: ui/Ride.tsx; another
            team's landing stamps the board itself, so it lies on the board as it leans) */}
        <div class={`board-view${lean ? " leaning" : ""}`} ref={view} data-draw={zoomable ? DRAW : undefined} style={zoomable ? { "--draw": DRAW } : undefined}>
          {table}
          {landings.map((l) => (
            <OtherStamp key={`${l.seat}-${l.land}`} rig={rig} seat={l.seat} at={l.at} land={l.land} />
          ))}
          {claimOn && !w3d && <img class={`belt${claimOn.win && performance.now() > goneAt(claimOn) - CLAIM.down ? " going" : ""}`} src={file("flat/belt.webp")} alt="" aria-hidden="true" />}
        </div>
      </div>
      {w3dWanted && lean > 0 && <World3D wrap={wrap} pan={pan} view={view} rig={rig} scale={tokenScale} dance={dance} teams={v.teams} flight={flightToFly(v)} startedAt={v.game?.startedAt ?? 0} big={!zoomable} cheer={party ?? cheer} claims={!!s.cfg.bags} drops={v.settings.drops !== false} pot={pot} onShown={setW3d} onGone={() => setNo3d(true)} onMiddle={setIsles3d} />}
      {claimOn && !ride && <Bags key={claimOn.key} v={v} claim={claimOn} where={w3d ? undefined : onScreen} />}
      {zoomable && w3dWanted && <Curtain up={!w3d && !no3d && !ride && !throwing} />}
      {/* (what's drawn over the middle of the board moves with the big screen's camera on a move) */}
      {center && (
        <div class="board-cam" style={square}>
          <div class="center-disc">{center}</div>
        </div>
      )}
      {ride && (
        <Ride
          key={ride.key}
          plan={ride}
          rig={rig}
          kind={teamOf(v, ride.seat)?.color ?? 0}
          dice={teamOf(v, ride.seat)?.dice}
          mood={moodOf(v, ride.seat)}
          mode={rideMode}
          urgent={!!urgent}
          onReady={onRideReady}
          onDone={onRideDone ?? (() => {})}
          scale={tokenScale}
          map={zoomable ? { zoom: ZOOM[size], release: map.release, rest: map.rest, adopt: map.adopt } : null}
        />
      )}
      {/* (this phone's dice are in the air: they tumble at once, before the server answers) */}
      {(grip || throwing) && !ride && (
        <div class={`throw-dice${grip ? " held" : ""}`} aria-hidden="true">
          <Dice dice={[3, 5]} seed={7} size={40} look={teamOf(v, s.turn)?.dice} />
        </div>
      )}
      {/* (what the big screen lays over its board is placed on the board's square) */}
      {over && (big ? <div class="board-over" style={square}>{over}</div> : over)}
      {zoomable && !moving && !ending && <MapSizeButton size={size} onPick={pick} />}
      {zoomable && !moving && hint.text && (
        <p class="map-hint" key={hint.key} aria-hidden="true">
          {hint.text}
        </p>
      )}
      {open !== null && <CitySheet v={v} at={open} onClose={() => setOpen(null)} onWant={onWant} />}
    </div>
  );
  return <Seen.Provider value={pictures}>{all}</Seen.Provider>;
}

/** The table round a flat board, dark while a city's fireworks go up (`t`: ms from its midnight). */
function EveDark({ t, show }: { t: number; show: number }) {
  const [from] = useState(Math.round(-t - YEAR_DARK));
  return <div class="year-dark" style={{ "--dark": `${show + YEAR_DARK}ms`, "--from": `${from}ms` }} />;
}

/** The end of the game: how close the view comes to the winner (on the big screen, seen from further off, less), how far round it goes each way (degrees)
 * and how long there and back takes (ms); the fireworks, one lot every so often, so many in all. */
const FINALE = { zoom: 3.5, far: 2.1, swing: 16, ms: 18_000, fireEvery: 2600, fires: 7 };
/** A dance with no end to it. */
const ALWAYS: DanceView = { seat: 0, at: 0, count: 0, ms: 1e12, short: false, auto: null };

/** Fireworks over the board for the winner, in the team's colour, gold and white (world3d/sparks.ts). */
function useFireworks(v: RoomView, seat: number | null) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (seat === null) return;
    const id = window.setInterval(() => setN((x) => x + 1), FINALE.fireEvery);
    return () => clearInterval(id);
  }, [seat]);
  if (seat === null || n >= FINALE.fires) return null;
  return { key: `finale${n}`, colors: [TEAM_COLORS[teamOf(v, seat)?.color ?? 0], "#ffd166", "#fff4d6"], at: 0 };
}

/** How long the table's photograph waits for the 3D table at most (ms): on a very slow connection the
 * drawn board is better than a picture. */
const CURTAIN_MS = 9000;
/**
 * A photograph of the table while the 3D one is being laid (its files, its first frame): instead of the
 * drawn board showing first and being swapped. It lifts as the table comes up, or at once when there's
 * something to see on the board (a throw), and doesn't come back.
 */
function Curtain({ up }: { up: boolean }) {
  const [gone, setGone] = useState(!up);
  const [late, setLate] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setLate(true), CURTAIN_MS);
    return () => clearTimeout(id);
  }, []);
  const lifting = !up || late;
  useEffect(() => {
    if (!lifting) return;
    const id = window.setTimeout(() => setGone(true), 900);
    return () => clearTimeout(id);
  }, [lifting]);
  if (gone) return null;
  return (
    <div class={`curtain${lifting ? " lift" : ""}`} aria-hidden="true" style={{ "--tall": `url(${file("3d/table-tall.webp")})`, "--wide": `url(${file("3d/table-wide.webp")})` }}>
      <p>{t("layingTable")}</p>
    </div>
  );
}

/** The map's size, remembered on this phone; every screen draws again with it. */
export function setMapSize(size: MapSize) {
  prefs.mapSize = size;
  update({});
}

const nextSize = (size: MapSize): MapSize => MAP_SIZES[(MAP_SIZES.indexOf(size) + 1) % MAP_SIZES.length];

/** The city this device's own team built on a moment ago (its map looks at it as it comes up), or null. */
function builtHere(v: RoomView): { at: number; key: string } | null {
  for (let i = v.feed.length - 1; i >= 0; i--) {
    const f = v.feed[i];
    if (serverNow() - f.at > 3000) return null;
    // (one built from this phone's Mine has been looked at as it was tapped: ui/spot.ts)
    if (f.t === "game" && f.e.t === "manage" && f.e.k === "build" && v.you.seats.includes(f.e.p)) return justSpotted(f.e.at) ? null : { at: f.e.at, key: String(f.id) };
  }
  return null;
}

/** How close the map goes to the island of a city just bought, and for how long (ms): over to it, its landmark up
 * (world3d/isles.ts GROW), a look. */
const NEW_CITY = { zoom: 5.4, ms: 2000 };
/**
 * The city this device's own team has just bought: the map goes in on its island, where the landmark springs up
 * (world3d/isles.ts), then back to the team on turn. Null for anything older, or anybody else's.
 */
function boughtHere(v: RoomView): { at: number; key: string; spot: [number, number]; push: number; ms: number } | null {
  for (let i = v.feed.length - 1; i >= 0; i--) {
    const f = v.feed[i];
    if (serverNow() - f.at > 2400) return null;
    if (f.t !== "game" || (f.e.t !== "buy" && f.e.t !== "auction")) continue;
    const who = f.e.t === "buy" ? f.e.p : f.e.winner;
    const spot = stage.plates?.[CITY_AT[f.e.at]?.id ?? ""];
    return who !== null && v.you.seats.includes(who) && spot ? { at: f.e.at, key: `b${f.id}`, spot, push: NEW_CITY.zoom, ms: NEW_CITY.ms } : null;
  }
  return null;
}

/**
 * The map's size, in the board's top right corner (clear of the round board at its smallest): a tap
 * makes it bigger, and from the largest back to the whole board. Its three marks say which size it is.
 */
function MapSizeButton({ size, onPick }: { size: MapSize; onPick: (s: MapSize) => void }) {
  const now = t(`map_${size}` as Key);
  const label = size === "l" ? t("mapWhole", { size: now }) : t("mapBigger", { size: now });
  const level = MAP_SIZES.indexOf(size);
  return (
    <button type="button" class="map-size" aria-label={label} title={label} onClick={() => onPick(nextSize(size))}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2" />
        <path d="M15.4 15.4L20.5 20.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" />
        <path d={size === "l" ? "M7.6 10.5h5.8" : "M7.6 10.5h5.8M10.5 7.6v5.8"} stroke="currentColor" stroke-width="2" stroke-linecap="round" />
      </svg>
      <span class="pips" aria-hidden="true">
        {MAP_SIZES.map((m, i) => (
          <i key={m} class={i <= level ? "on" : ""} />
        ))}
      </span>
    </button>
  );
}

/** Some words on the board for a moment: that a bigger map drags (the first time it's shown, and
 * whenever its size is picked), or that it's all there. */
let hinted = false;
function useMapHint(zoomed: boolean) {
  const [shown, setShown] = useState<{ text: string; key: number } | null>(null);
  const show = (size: MapSize) => setShown({ text: `${t(`map_${size}` as Key)} · ${t(size === "s" ? "mapAll" : "mapDrag")}`, key: Date.now() });
  useEffect(() => {
    if (!zoomed || hinted) return;
    hinted = true;
    const id = window.setTimeout(() => setShown({ text: t("mapDrag"), key: Date.now() }), 1200);
    return () => clearTimeout(id);
  }, [zoomed]);
  useEffect(() => {
    if (!shown) return;
    const id = window.setTimeout(() => setShown(null), 2600);
    return () => clearTimeout(id);
  }, [shown?.key]);
  return { text: shown?.text ?? "", key: shown?.key ?? 0, show };
}

/**
 * Another team's token lands (on a phone): a small stamp comes down beside it, at the moment the
 * thrower's own stamp does, and fades.
 */
function OtherStamp({ rig, seat, at, land }: { rig: { current: Rig | null }; seat: number; at: number; land: number }) {
  const el = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const r = rig.current;
    const box = el.current;
    if (!r || !box) return;
    const [x, y] = xy(angleOf(at), TOKEN_R - 104);
    const a = (r.rotation() * Math.PI) / 180;
    const rx = x * Math.cos(a) - y * Math.sin(a);
    const ry = x * Math.sin(a) + y * Math.cos(a);
    box.style.left = `${(50 + rx / 10).toFixed(2)}%`;
    box.style.top = `${(50 + ry / 10).toFixed(2)}%`;
    const wait = land - serverNow();
    noteStamp(seat, land, Date.now() + wait);
    box.dataset.land = String(Math.round(Date.now() + wait));
    // (with the 3D board, the real one: world3d/stamp.ts)
    const drawing = box.querySelector("svg");
    const painted = stage.room && drawing ? paintStamp(drawing, land) : null;
    if (painted) {
      const [tx, ty] = xy(angleOf(at), TOKEN_R);
      stage.stamp = { key: land, x: tx, y: ty, land: performance.now() + wait, quiet: reducedMotion(), ...painted };
      box.classList.add("real");
    }
    const on = window.setTimeout(() => box.classList.add("on"), Math.max(0, wait));
    return () => clearTimeout(on);
  }, [land]);
  return (
    <div class="other-stamp" ref={el} aria-hidden="true">
      <svg viewBox="-60 -60 120 120" overflow="visible">
        <LandStamp at={at} />
      </svg>
    </div>
  );
}
