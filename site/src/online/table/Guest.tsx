import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { art } from "../../lib/art";
import { SEAT_COLORS, type Hat } from "../../shared/looks";
import type { Feel } from "../../shared/loud";
import { CHANGED } from "./feel";
import { FACE, plain, RESTS, TUCKED, type Mood } from "./mood";
import { Off } from "./Off";
import "./guest.css";

export { FACE, TUCKED, type Mood } from "./mood";

/** which arms are up (they only exist while they do something) */
const ARMS: Partial<Record<Mood, "both" | "one">> = { cheer: "both", wow: "both", dizzy: "both", wave: "one" };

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

const Layer = ({ name, className, later, onLoad }: { name: string; className?: string; later?: boolean; onLoad?: () => void }) => (
  <img className={className} src={art("guest", name)} alt="" width={360} height={360} decoding={later ? "async" : "sync"} loading={later ? "lazy" : undefined} fetchPriority={onLoad && !later ? "high" : undefined} draggable={false} onLoad={onLoad} data-main={onLoad && ""} />
);

/**
 * Someone at the table: 骰子团子 in their colour (docs/ART.md, guest). The body, the face, the hat and the
 * arms are pictures drawn in the same place under the same light, laid over one another. As big as its box.
 */
export const Guest = memo(function Guest({ c, hat, crown, mood: felt = "idle", feel, hush, className = "", later, on, face: own }: { c: number; hat?: Hat | null; crown?: boolean; mood?: Mood; /** the mood they have put on (feel.ts): their face while nothing else is happening to them, and what it does to all of them */ feel?: Feel; /** 禁言: the host keeps them quiet, and everybody sees it, two strips of tape over the mouth */ hush?: boolean; className?: string; /** one of many in a list: its pictures may come a moment after it */ later?: boolean; /** what a game put on their head, in place of the hat, and a face only it has: addresses of pictures drawn in this same place (docs/ART.md, stand) */ on?: string; face?: string }) {
  const mood = plain(felt);
  const arms = ARMS[mood];
  const body = useHere(`body-${c}`);
  const face = useHere(feel && RESTS.includes(mood) ? `face-${feel}` : `face-${FACE[mood]}`, "face-smile");
  const changed = feel && CHANGED.includes(feel) ? feel : undefined;
  const arm = `arm-${changed ?? c}`;
  // (body and face come up together: two eyes hanging in the air, with the rest on its way, are no friend of anyone's.
  // Until then, on a slow line, somebody in their colour already sits there: guest.css; one that didn't come is asked
  // for again: lib/pictures.ts)
  const box = useRef<HTMLSpanElement>(null);
  const [whole, setWhole] = useState(false);
  const late = useRef(false);
  const look = () => setWhole((was) => was || [...box.current!.querySelectorAll<HTMLImageElement>("[data-main]")].every((i) => i.complete && i.naturalWidth));
  useLayoutEffect(look, []);
  // (seen as a block of colour first, for a frame or more: then the picture wakes up in its place)
  useEffect(() => {
    if (whole) return;
    const id = requestAnimationFrame(() => (late.current = true));
    return () => cancelAnimationFrame(id);
  }, [whole]);
  return (
    // (each breathes and blinks in their own time)
    <span ref={box} className={`guest ${className}`} data-mood={mood} data-feel={feel} data-whole={whole ? "" : undefined} data-late={(whole && late.current) || undefined} style={{ ["--own" as string]: `${-((c * 7) % 11) * 0.43}s`, ["--c" as string]: SEAT_COLORS[c] }} aria-hidden="true">
      <span className="guest-body">
        {feel === "rage" && <Layer className="feel-behind" name="feel-flames" />}
        {arms === "both" && <Layer className="guest-arm is-left" name={arm} />}
        {arms && <Layer className="guest-arm is-right" name={arm} />}
        <Layer name={body} later={later} onLoad={look} />
        {/* (the colour goes up them, over their own) */}
        {changed && <Layer key={changed} className="guest-tint" name={`body-${changed}`} />}
        {own ? <img className="guest-face" src={own} alt="" width={360} height={360} draggable={false} data-main="" onLoad={look} /> : <Layer className="guest-face" name={face} later={later} onLoad={look} />}
        {mood === "idle" && !later && !feel && !own && <Layer className="guest-blink" name="face-blink" />}
        {hush && <Layer name="hush" />}
        {feel === "frozen" && !hat && !crown && !on && <Layer name="feel-ice" />}
        {hat && !on && !(crown && TUCKED.includes(hat)) && <Layer name={`hat-${hat}`} later={later} />}
        {on && <img src={on} alt="" width={360} height={360} draggable={false} />}
        {crown && <Layer name="hat-crown" />}
      </span>
      {feel && <Off f={feel} />}
      {(mood === "sleep" || feel === "sleepy") && <span className="guest-zzz"><i /><i /><i /></span>}
    </span>
  );
});

/** The sleeping face, ahead of time: whoever waits for a signal (components/ScreenGuard) can't fetch it then. */
export const fetchSleeper = () => hold(`face-${FACE.sleep}`);

/** Every face, ahead of time: a mood must never wait for its picture. */
export function fetchFaces() {
  for (const f of new Set(Object.values(FACE))) if (!isHere(`face-${f}`)) hold(`face-${f}`).catch(() => {});
}
