// The arena without WebGL (an old phone, a browser with it switched off, a lost GPU context): the
// same crowd, top-down, drawn with plain elements. Each place in the crowd keeps one of the three
// looks, as in 3D, and nothing marks a player but this phone's own "you" until the round is over:
// then every player's name, the winner's in the gel. The night market's four stalls sit along the
// top, and light up when someone tastes one.
import { useEffect, useRef, useState } from "preact/hooks";
import { ARENA, BIKE_REACH, bikeX, LIGHT_SWITCHES, SPOT_RADIUS, spotAt, topOf, type ArenaId, type MomentKind } from "../../engine";
import type { AvatarView, BikeView, CrackerView, SpotView } from "../../room/protocol";
import type { DangoMood } from "../dango";
import { t } from "../i18n";
import { Dango, seatStyle } from "./Dango";
import { FlatLean, FlatMark, FlatStatues, useFlatMarks } from "./ModeFlat";
import type { ModeShow } from "./modeFx";
import { Flame } from "./modes";
import { ownBlend, OwnPunch } from "../moves";
import { wallNow } from "../now";
import { reducedNow } from "../prefs";
import { carried, drawn } from "../predict";

/** a frame this long after the last (back from the background, a long stall): every body is put straight where it is */
const SNAP_AFTER_MS = 400;

interface VisualAvatar {
  x: number;
  y: number;
}

/** the crowd's looks (people.ts, LOOKS: counted here, to keep three.js out of this download) */
const LOOK_COUNT = 32;

export function ArenaFallback(props: {
  avatars: AvatarView[];
  arena: ArenaId;
  drift: { x: number; y: number };
  maxSpeed: number;
  receivedAt: number;
  /** this phone's round trip to the room: its own body is drawn that much further on (predict.ts) */
  lead?: number;
  /** up to when the latest frame had heard this phone's stick (clock.ts; missing: receivedAt) */
  heardAt?: number;
  /** a frame between two of the room's steps (GameView.off) */
  off?: number;
  /** this phone's latest punch, and when it last blended in: seen at once (moves.ts) */
  punchAt?: number;
  blendAt?: number;
  /** the big screen's replay, while it plays: its frames are shown as they come */
  replay?: { pace: number } | null;
  impactId: number;
  impactType: "tag" | "foul" | "swing" | "hide" | "blast" | "bike" | "over";
  flash?: { id: number; stall: number; feast: boolean } | null;
  /** the night market's firecrackers come with their moment, the seawall's bike with its line (and the transit hall goes dark) */
  moment?: { kind?: MomentKind; crackers?: CrackerView[]; bike?: BikeView; spot?: SpotView } | null;
  /** the transit hall: the light switch pulled last, while it's down */
  lights?: { box: number; sinceMs: number } | null;
  /** this phone's player: their colour, and the face over their body */
  you?: { seat: number; mood: DangoMood } | null;
  /** the other ways to play: what they have to show on the floor (modeFx.ts) */
  show?: ModeShow | null;
  /** a level where everyone wears the same: which of the crowd's looks */
  alike?: number | null;
}) {
  const arenaRef = useRef<HTMLDivElement>(null);
  const avatarNodes = useRef<Array<HTMLDivElement | null>>([]);
  const turnNodes = useRef<Array<HTMLSpanElement | null>>([]);
  const avatarTargets = useRef(props.avatars);
  const leadRef = useRef(props.lead ?? 0);
  const offRef = useRef(props.off ?? 0);
  const replayRef = useRef(props.replay ?? null);
  const speedRef = useRef(props.maxSpeed);
  const driftRef = useRef(props.drift);
  const receivedAtRef = useRef(props.receivedAt);
  const heardAtRef = useRef(props.heardAt ?? props.receivedAt);
  const visuals = useRef<VisualAvatar[]>([]);
  const [shaking, setShaking] = useState(false);
  const [lit, setLit] = useState<number | null>(null);
  const show = props.show ?? null;
  const ownPunch = useRef(new OwnPunch());
  /** (this phone's own body: by its own clock, as in 3D) */
  const poseOf = (avatar: AvatarView) => {
    if (!avatar.me || avatar.n !== undefined || props.replay) return avatar.p;
    const now = wallNow();
    const lead = props.lead ?? 0;
    return ownPunch.current.pose(ownBlend(avatar.p, props.blendAt ?? 0, now, props.receivedAt, lead), props.punchAt ?? 0, now, props.receivedAt, lead);
  };
  const modeRef = useRef(show?.mode);
  modeRef.current = show?.mode;
  const marks = useFlatMarks(show);
  const flashId = useRef(props.flash?.id ?? 0);
  avatarTargets.current = props.avatars;
  leadRef.current = props.lead ?? 0;
  offRef.current = props.off ?? 0;
  replayRef.current = props.replay ?? null;
  speedRef.current = props.maxSpeed;
  driftRef.current = props.drift;
  receivedAtRef.current = props.receivedAt;
  heardAtRef.current = props.heardAt ?? props.receivedAt;

  useEffect(() => {
    let frame = 0;
    let previous = 0;
    const draw = (time: number) => {
      frame = requestAnimationFrame(draw);
      const arena = arenaRef.current;
      if (!arena || document.hidden) {
        previous = 0;
        return;
      }
      const width = arena.clientWidth;
      const height = arena.clientHeight;
      const frameMs = previous ? time - previous : 16;
      const delta = Math.min(50, frameMs);
      // (back from the background, or after a long stall: everyone straight where they are)
      const snap = !previous || frameMs > SNAP_AFTER_MS;
      previous = time;
      const reduced = reducedNow();
      const ease = reduced ? 1 : 1 - Math.exp(-delta / 44);
      // (carried on at its speed between frames, and only the next frame's correction eased: Arena3D)
      const carry = reduced ? 0 : delta / 1000;
      const snapshot = avatarTargets.current;
      // the crowd on from the latest frame at the speed it had, this phone's body by its stick (predict.ts)
      const now = wallNow();
      const over = snapshot.some((avatar) => avatar.n !== undefined && !avatar.live);
      const replay = !!replayRef.current;
      for (let index = 0; index < snapshot.length; index++) {
        const avatar = snapshot[index];
        const node = avatarNodes.current[index];
        if (!node) continue;
        // (a passer-by walking off at a round's end goes on past the floor's sides, out of the picture)
        const on = drawn(avatar, !!avatar.me && !replay, avatar.p === "stunned" || over || replay, avatar.me ? heardAtRef.current : receivedAtRef.current, now, leadRef.current, speedRef.current, driftRef.current, topOf(modeRef.current), offRef.current, avatar.me ? { bodies: snapshot, me: index } : undefined);
        const visual = visuals.current[index] ?? (visuals.current[index] = { x: on.x, y: on.y });
        if (snap) {
          visual.x = on.x;
          visual.y = on.y;
        } else {
          visual.x = carried(visual.x, on.x, on.cx, carry);
          visual.y = carried(visual.y, on.y, on.cy, carry);
        }
        visual.x += (on.x - visual.x) * ease;
        visual.y += (on.y - visual.y) * ease;
        node.style.transform = `translate3d(${(width * visual.x) / 100}px, ${(height * visual.y) / 58}px, 0) translate(-50%, -50%)`;
        // (only the figure turns: the "you" label stays upright)
        const turn = turnNodes.current[index];
        if (turn) turn.style.transform = `rotate(${avatar.f}rad)`;
        const depth = String(Math.round(avatar.y * 10));
        if (node.style.zIndex !== depth) node.style.zIndex = depth;
      }
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    setShaking(false);
    if (props.impactId < 1 || props.impactType !== "tag" || reducedNow()) return;
    const frame = requestAnimationFrame(() => setShaking(true));
    const timer = window.setTimeout(() => setShaking(false), 280);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [props.impactId, props.impactType]);

  useEffect(() => {
    const flash = props.flash;
    if (!flash) {
      flashId.current = 0;
      setLit(null);
      return;
    }
    if (flash.id === flashId.current) return;
    flashId.current = flash.id;
    setLit(flash.stall);
    const timer = window.setTimeout(() => setLit((now) => (now === flash.stall ? null : now)), 1_200);
    return () => window.clearTimeout(timer);
  }, [props.flash?.id]);

  return (
    <div ref={arenaRef} class={`flat-arena flat-arena--${props.arena}${shaking ? " is-hit" : ""}${props.moment?.kind === "blackout" ? " is-dark" : ""}`} role="img" aria-label={t("arena")}>
      {/* the side quest's four spots along the back (the night market's stalls; a view, a door, a lantern elsewhere) */}
      {(
        <div class={`flat-stalls flat-stalls--${props.arena}`} aria-hidden="true">
          {[0, 1, 2, 3].map((stall) => (
            <span key={stall} class={`flat-stall stall-${stall}${lit === stall ? " is-lit" : ""}`} />
          ))}
        </div>
      )}
      {props.arena === "metro" && (
        <div class={`flat-belt ${props.drift.x < 0 ? "is-left" : props.drift.x > 0 ? "is-right" : ""}`} aria-hidden="true" />
      )}
      {/* the transit hall's two light switches, at the floor's sides: green, or red once pulled */}
      {props.arena === "metro" &&
        LIGHT_SWITCHES.map((box, index) => (
          <span
            key={index}
            class={`flat-switch${props.lights?.box === index ? " is-pulled" : ""}`}
            style={{ left: `${box.x < ARENA.width / 2 ? 1.6 : 98.4}%`, top: `${(box.y / ARENA.height) * 100}%` }}
            aria-hidden="true"
          />
        ))}
      {props.arena === "gallery" && <div class="flat-spotlight" aria-hidden="true" />}
      {show?.mode === "statues" && <FlatStatues show={show} />}
      {/* the theatre's follow spot: its pool of light (where the room last said) */}
      {props.moment?.spot && (() => {
        const sweep = props.moment.spot;
        const at = spotAt({ startsAt: 0, dir: sweep.dir, y: sweep.y, wave: sweep.wave, phase: sweep.phase }, sweep.sinceMs + Math.max(0, wallNow() - props.receivedAt));
        return <span class="flat-spot" style={{ left: `${at.x}%`, top: `${(at.y / ARENA.height) * 100}%`, width: `${SPOT_RADIUS * 2}%`, height: `${((SPOT_RADIUS * 2) / ARENA.height) * 100}%` }} aria-hidden="true" />;
      })()}
      {/* the seawall's bike: its line across the floor, and the bike on it (where the room last said) */}
      {props.moment?.bike && (() => {
        const bike = props.moment.bike;
        const front = bikeX({ y: bike.y, dir: bike.dir, startsAt: 0 }, bike.sinceMs + Math.max(0, wallNow() - props.receivedAt));
        const top = ((bike.y - BIKE_REACH) / ARENA.height) * 100;
        return (
          <>
            <span class={`flat-bike-lane${bike.dir < 0 ? " is-left" : ""}`} style={{ top: `${top}%`, height: `${((BIKE_REACH * 2) / ARENA.height) * 100}%` }} aria-hidden="true" />
            {front > -4 && front < ARENA.width + 4 && <span class="flat-bike" style={{ left: `${front}%`, top: `${(bike.y / ARENA.height) * 100}%` }} aria-hidden="true" />}
          </>
        );
      })()}
      {/* the firecrackers: once landed, a ring of how far each will knock people down, then its bang */}
      {(props.moment?.crackers ?? [])
        .filter((cracker) => cracker.landsInMs <= 0 && cracker.bangsInMs > -500)
        .map((cracker) => (
          <span
            key={`${cracker.x},${cracker.y}`}
            class={`flat-cracker${cracker.bangsInMs <= 0 ? " is-bang" : ""}`}
            style={{ left: `${cracker.x}%`, top: `${(cracker.y / 58) * 100}%` }}
            aria-hidden="true"
          />
        ))}
      {props.avatars.map((avatar, index) => (
        <div
          key={index}
          class={`flat-avatar pose-${poseOf(avatar)}${avatar.me ? " is-me" : ""}${avatar.o ? " is-gone" : ""}${marks.has(index) || show?.glow?.body === index ? " is-marked" : ""}`}
          style={{ "--look": `var(--look-${(props.alike ?? index) % LOOK_COUNT})` }}
          ref={(node) => {
            avatarNodes.current[index] = node;
          }}
          aria-hidden="true"
        >
          <span class="flat-avatar__shadow" />
          {avatar.me && show?.mine && <FlatLean lean={show.mine.lean} />}
          {marks.has(index) && <FlatMark kind={marks.get(index)!} />}
          <span
            class="flat-avatar__turn"
            ref={(node) => {
              turnNodes.current[index] = node;
            }}
          >
            <span class="flat-avatar__body" />
            <span class="flat-avatar__head" />
            <span class="flat-avatar__arm" />
          </span>
          {avatar.n !== undefined ? (
            <span class={`flat-avatar__you${avatar.w ? "" : " is-name"}`} style={seatStyle(avatar.s ?? 0)}>
              <Dango seat={avatar.s ?? 0} mood={avatar.live && avatar.p === "stunned" ? "dizzy" : avatar.w || avatar.live ? "happy" : avatar.k ? "sly" : "calm"} crown={!!avatar.w} />
              {avatar.n}
            </span>
          ) : avatar.by !== undefined ? (
            <span class="flat-avatar__you is-tagger">
              <Dango seat={avatar.bs ?? 0} mood="fierce" />
              {avatar.by}
            </span>
          ) : show?.glow?.body === index && !avatar.me ? (
            <span class="flat-avatar__you is-burning" style={seatStyle(show.glow.seat)}>
              <Flame />
              <Dango seat={show.glow.seat} mood="shock" />
            </span>
          ) : (
            avatar.me && (
              <span class={`flat-avatar__you is-me${show?.mine ? " is-burning" : ""}`} style={seatStyle(props.you?.seat ?? 0)}>
                {show?.mine && <Flame />}
                <Dango seat={props.you?.seat ?? 0} mood={props.you?.mood ?? "calm"} crown={show?.crowned} />
                <span>{t("marker")}</span>
              </span>
            )
          )}
        </div>
      ))}
    </div>
  );
}
