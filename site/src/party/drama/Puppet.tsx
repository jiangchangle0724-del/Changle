import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AV_COLORS, colorFor } from "../../account/Avatar";
import { Figure } from "../../components/Figure";
import { API } from "../../config";
import type { SeatView } from "../../shared/protocol";
import type { T } from "../../i18n";
import { hash, HEAD_PATH, lookFor, moodMarks, MOUTH_Y, PUPPET_BOX, puppetFace, puppetHat, puppetLayers, type Look, type Mood } from "./puppetArt";

/*
 * One paper puppet, moving (Dec 21). Its pieces are separate pictures laid over each other, so the
 * browser moves them without redrawing any: the whole puppet sways, the head nods, the arms swing
 * from their pins; talking, it bounces, waves an arm and works its mouth. How it moves is in
 * drama.css (.pp).
 */

const Layer = ({ cls, html }: { cls: string; html: string }) => <svg className={`pp-l ${cls}`} viewBox={PUPPET_BOX} aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: html }} />;

export function Puppet({ look, mood = "calm", talking = false, photo, seed = "" }: { look: Look; mood?: Mood; talking?: boolean; photo?: string | null; seed?: string }) {
  const layers = useMemo(() => puppetLayers(look), [look]);
  const hat = useMemo(() => puppetHat(look), [look]);
  const face = puppetFace(mood);
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [broken, setBroken] = useState(false);
  const pic = photo && !broken ? photo : null;
  // no two puppets move in step
  const beat = (hash(seed || look.color) % 100) / 100;
  return (
    <span className={`pp ${talking ? "is-talking" : ""}`} data-mood={mood} style={{ ["--pp-beat" as string]: beat }}>
      <span className="pp-move">
        {layers.back && <Layer cls="pp-back" html={layers.back} />}
        <Layer cls="pp-arm-r" html={layers.armR} />
        <Layer cls="pp-body" html={layers.body} />
        <Layer cls="pp-arm-l" html={layers.armL} />
        <svg className="pp-l pp-head" viewBox={PUPPET_BOX} aria-hidden="true" focusable="false">
          <g dangerouslySetInnerHTML={{ __html: layers.head }} />
          {pic ? (
            <>
              {/* their own photo, cut across at the mouth: the top of the head flips open to talk */}
              <clipPath id={`${id}a`}>
                <rect x="0" y="0" width="200" height={MOUTH_Y} />
              </clipPath>
              <clipPath id={`${id}b`}>
                <rect x="0" y={MOUTH_Y} width="200" height="100" />
              </clipPath>
              <clipPath id={`${id}f`}>
                <path d={HEAD_PATH} />
              </clipPath>
              <path d={HEAD_PATH} fill="#7b1f3a" />
              <g clipPath={`url(#${id}b)`}>
                <image href={pic} x="33" y="19" width="134" height="127" preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id}f)`} />
              </g>
              <g className="pp-lid">
                <g clipPath={`url(#${id}a)`}>
                  <image href={pic} x="33" y="19" width="134" height="127" preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id}f)`} onError={() => setBroken(true)} />
                </g>
                <g dangerouslySetInnerHTML={{ __html: moodMarks(mood) + hat }} />
              </g>
            </>
          ) : (
            <>
              <g className="pp-eyes" dangerouslySetInnerHTML={{ __html: face.eyes }} />
              {/* Santa's beard would hide his mouth */}
              {look.top === "santa" && <g dangerouslySetInnerHTML={{ __html: hat }} />}
              <g className="pp-shut" dangerouslySetInnerHTML={{ __html: face.shut }} />
              <g className="pp-open" dangerouslySetInnerHTML={{ __html: face.open }} />
              {look.top !== "santa" && <g dangerouslySetInnerHTML={{ __html: hat }} />}
            </>
          )}
        </svg>
      </span>
    </span>
  );
}

/** The colour someone has everywhere on the site. */
export const colorOfSeat = (seat: Pick<SeatView, "id" | "uid" | "ac">) => AV_COLORS[(seat.uid ? (seat.ac ?? 0) : colorFor(seat.id)) % AV_COLORS.length];

/** What a hit from the house does to a face, and for how long. */
const HIT: Record<string, [Mood, number]> = { rose: ["proud", 1500], tomato: ["sad", 1900] };

/**
 * Someone on stage, dressed for their role: the figure they had drawn of themselves if they have one
 * (it is theirs, so it keeps its own clothes), otherwise a puppet in the role's costume, with their
 * photo for a face if they've put one up. A rose or a tomato landing on it (toss.tsx) shows on its face.
 */
export function ActorFigure({ seat, role, palace, mood = "calm", talking = false }: { seat: SeatView; role: T; palace?: boolean; mood?: Mood; talking?: boolean }) {
  const color = colorOfSeat(seat);
  const look = useMemo(() => lookFor(role, seat.uid ?? seat.id, color, palace), [role.zh, role.en, seat.uid, seat.id, color, palace]); // eslint-disable-line react-hooks/exhaustive-deps
  const [hit, setHit] = useState<Mood | null>(null);
  const root = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let id = 0;
    const on = (e: Event) => {
      const h = HIT[(e as CustomEvent<string>).detail];
      if (!h) return;
      window.clearTimeout(id);
      setHit(h[0]);
      id = window.setTimeout(() => setHit(null), h[1]);
    };
    el.addEventListener("pp:hit", on);
    return () => {
      window.clearTimeout(id);
      el.removeEventListener("pp:hit", on);
    };
  }, []);
  const own = !!seat.uid && !!seat.fg;
  return (
    <span className={`pp-actor ${own ? "is-own" : ""} ${talking ? "is-talking" : ""}`} ref={root}>
      {own ? <Figure seat={seat} /> : <Puppet look={look} mood={hit ?? mood} talking={talking} photo={seat.uid && (seat.av ?? 0) > 0 ? `${API}/avatar/${seat.uid}?v=${seat.av}` : null} seed={seat.id} />}
    </span>
  );
}
