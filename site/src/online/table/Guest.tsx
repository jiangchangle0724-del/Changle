import { memo } from "react";
import { art } from "../../lib/art";
import type { Hat } from "../../shared/looks";
import "./guest.css";

/** idle: smiling and blinking; left, right, down: looking that way; the rest are what they say. */
export type Mood = "idle" | "left" | "right" | "down" | "happy" | "cheer" | "wave" | "wow" | "dizzy" | "squeeze" | "sleep";
export const FACE: Record<Mood, string> = { idle: "smile", left: "left", right: "right", down: "down", happy: "happy", cheer: "happy", wave: "happy", wow: "wow", dizzy: "dizzy", squeeze: "squeeze", sleep: "blink" };
/** which arms are up (they only exist while they do something) */
const ARMS: Partial<Record<Mood, "both" | "one">> = { cheer: "both", wow: "both", dizzy: "both", wave: "one" };
/** hats that would poke out of the host's crown: they wait until it has gone to someone else */
export const TUCKED: Hat[] = ["party", "chef", "sprout", "halo"];

const Layer = ({ name, className, later }: { name: string; className?: string; later?: boolean }) => <img className={className} src={art("guest", name)} alt="" width={360} height={360} decoding={later ? "async" : "sync"} loading={later ? "lazy" : undefined} draggable={false} />;

/**
 * Someone at the table: 骰子团子 in their colour (docs/ART.md, guest). The body, the face, the hat and the
 * arms are pictures drawn in the same place under the same light, laid over one another. As big as its box.
 */
export const Guest = memo(function Guest({ c, hat, crown, mood = "idle", className = "", later }: { c: number; hat?: Hat | null; crown?: boolean; mood?: Mood; className?: string; /** one of many in a list: its pictures may come a moment after it */ later?: boolean }) {
  const arms = ARMS[mood];
  return (
    // (each breathes and blinks in their own time)
    <span className={`guest ${className}`} data-mood={mood} style={{ ["--own" as string]: `${-((c * 7) % 11) * 0.43}s` }} aria-hidden="true">
      <span className="guest-body">
        {arms === "both" && <Layer className="guest-arm is-left" name={`arm-${c}`} />}
        {arms && <Layer className="guest-arm is-right" name={`arm-${c}`} />}
        <Layer name={`body-${c}`} later={later} />
        <Layer className="guest-face" name={`face-${FACE[mood]}`} later={later} />
        {mood === "idle" && !later && <Layer className="guest-blink" name="face-blink" />}
        {hat && !(crown && TUCKED.includes(hat)) && <Layer name={`hat-${hat}`} later={later} />}
        {crown && <Layer name="hat-crown" />}
      </span>
      {mood === "sleep" && <span className="guest-zzz">z<i>z</i><b>z</b></span>}
    </span>
  );
});

let fetched = false;
/** Every face, ahead of time: a mood must never wait for its picture. */
export function fetchFaces() {
  if (fetched) return;
  fetched = true;
  for (const f of new Set(Object.values(FACE))) new Image().src = art("guest", `face-${f}`);
}
