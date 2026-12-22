import { memo, useEffect, useLayoutEffect, useRef, useState, type SyntheticEvent } from "react";
import { art } from "../../lib/art";
import { SEAT_COLORS, type Hat } from "../../shared/looks";
import "./guest.css";

/** idle: smiling and blinking; left, right, down: looking that way; the rest are what they say. */
export type Mood = "idle" | "left" | "right" | "down" | "happy" | "cheer" | "wave" | "wow" | "dizzy" | "squeeze" | "sleep";
export const FACE: Record<Mood, string> = { idle: "smile", left: "left", right: "right", down: "down", happy: "happy", cheer: "happy", wave: "happy", wow: "wow", dizzy: "dizzy", squeeze: "squeeze", sleep: "blink" };
/** which arms are up (they only exist while they do something) */
const ARMS: Partial<Record<Mood, "both" | "one">> = { cheer: "both", wow: "both", dizzy: "both", wave: "one" };
/** hats that would poke out of the host's crown: they wait until it has gone to someone else */
export const TUCKED: Hat[] = ["party", "chef", "sprout", "halo"];

/**
 * The layers that are on this phone already, held on to: Safari forgets a picture that nothing holds,
 * and shows nothing at all while an <img> waits for the next one.
 */
const held = new Map<string, HTMLImageElement>();
const isHere = (name: string) => !!held.get(name)?.complete;
function hold(name: string) {
  let picture = held.get(name);
  if (!picture) {
    picture = new Image();
    picture.src = art("guest", name);
    // (one that didn't come is asked for again the next time)
    picture.onerror = () => held.delete(name);
    held.set(name, picture);
  }
  return picture.decode();
}
/** The latest picture that is here: a face or a colour stays until the next one can take its place. `first`: what somebody who has just come starts with, when this one isn't here and that is. */
function useHere(name: string, first = name) {
  const [shown, show] = useState(() => (!isHere(name) && isHere(first) ? first : name));
  useEffect(() => {
    if (name === shown) return;
    let on = true;
    hold(name).then(
      () => on && show(name),
      () => {},
    );
    return () => {
      on = false;
    };
  }, [name, shown]);
  return isHere(name) ? name : shown;
}

/** (a picture that didn't come leaves its place empty: no frame with a torn corner) */
const emptyIfLost = (e: SyntheticEvent<HTMLImageElement>) => (e.currentTarget.style.visibility = e.type === "error" ? "hidden" : "");
const Layer = ({ name, className, later, onLoad }: { name: string; className?: string; later?: boolean; onLoad?: () => void }) => {
  const came = (e: SyntheticEvent<HTMLImageElement>) => (emptyIfLost(e), onLoad?.());
  return <img className={className} src={art("guest", name)} alt="" width={360} height={360} decoding={later ? "async" : "sync"} loading={later ? "lazy" : undefined} fetchPriority={onLoad && !later ? "high" : undefined} draggable={false} onLoad={came} onError={came} data-main={onLoad && ""} />;
};

/**
 * Someone at the table: 骰子团子 in their colour (docs/ART.md, guest). The body, the face, the hat and the
 * arms are pictures drawn in the same place under the same light, laid over one another. As big as its box.
 */
export const Guest = memo(function Guest({ c, hat, crown, mood = "idle", className = "", later }: { c: number; hat?: Hat | null; crown?: boolean; mood?: Mood; className?: string; /** one of many in a list: its pictures may come a moment after it */ later?: boolean }) {
  const arms = ARMS[mood];
  const body = useHere(`body-${c}`);
  const face = useHere(`face-${FACE[mood]}`, "face-smile");
  // (body and face come up together: two eyes hanging in the air, with the rest on its way, are no friend of anyone's.
  // Until then, on a slow line, somebody in their colour already sits there: guest.css)
  const box = useRef<HTMLSpanElement>(null);
  const [whole, setWhole] = useState(false);
  const late = useRef(false);
  const look = () => setWhole((was) => was || [...box.current!.querySelectorAll<HTMLImageElement>("[data-main]")].every((i) => i.complete));
  useLayoutEffect(look, []);
  // (seen as a block of colour first, for a frame or more: then the picture wakes up in its place)
  useEffect(() => {
    if (whole) return;
    const id = requestAnimationFrame(() => (late.current = true));
    return () => cancelAnimationFrame(id);
  }, [whole]);
  return (
    // (each breathes and blinks in their own time)
    <span ref={box} className={`guest ${className}`} data-mood={mood} data-whole={whole ? "" : undefined} data-late={(whole && late.current) || undefined} style={{ ["--own" as string]: `${-((c * 7) % 11) * 0.43}s`, ["--c" as string]: SEAT_COLORS[c] }} aria-hidden="true">
      <span className="guest-body">
        {arms === "both" && <Layer className="guest-arm is-left" name={`arm-${c}`} />}
        {arms && <Layer className="guest-arm is-right" name={`arm-${c}`} />}
        <Layer name={body} later={later} onLoad={look} />
        <Layer className="guest-face" name={face} later={later} onLoad={look} />
        {mood === "idle" && !later && <Layer className="guest-blink" name="face-blink" />}
        {hat && !(crown && TUCKED.includes(hat)) && <Layer name={`hat-${hat}`} later={later} />}
        {crown && <Layer name="hat-crown" />}
      </span>
      {mood === "sleep" && <span className="guest-zzz"><i /><i /><i /></span>}
    </span>
  );
});

/** The sleeping face, ahead of time: whoever waits for a signal (components/ScreenGuard) can't fetch it then. */
export const fetchSleeper = () => hold(`face-${FACE.sleep}`);

/** Every face, ahead of time: a mood must never wait for its picture. */
export function fetchFaces() {
  for (const f of new Set(Object.values(FACE))) if (!isHere(`face-${f}`)) hold(`face-${f}`).catch(() => {});
}
