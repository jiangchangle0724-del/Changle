import { useRef, useState } from "react";
import { useRoom } from "../../online/RoomContext";
import type { KingView } from "../../shared/protocol";
import type { ActStep } from "./DanceAct";

type Dancing = NonNullable<KingView["dance"]>;

/**
 * An online table's dance as this screen has it: whether it's going on anywhere (`on`), whether this is the screen
 * that shows it (`open`), and what it tells the table as it goes. `mine`: this screen's the one for it; `tells`: and
 * the one that says how it's going.
 */
export function useTheirDance(v: KingView, mine: (d: Dancing) => boolean, tells = true) {
  const { g } = useRoom();
  const d = v.dance ?? null;
  // (the last one this screen is done with; a page that comes when it's over doesn't start it again)
  const [shut, setShut] = useState(() => (d?.say === "over" ? d.at : 0));
  /** which stage this is, of those that have been up here */
  const [take, setTake] = useState(0);
  const [lost, setLost] = useState(0);
  const here = !!d && !d.off && shut !== d.at && mine(d);
  // (asked for again while the last one still takes its bow: that one goes first, then comes a new one)
  const serving = useRef(0);
  if (here && !serving.current) serving.current = d.at;
  const open = here && serving.current === d.at;
  // (a screen that comes back in the middle of it goes on with the music)
  const quick = useRef({ at: 0, on: false });
  if (d && quick.current.at !== d.at) quick.current = { at: d.at, on: !!d.quick || d.say === "dance" };
  return {
    on: !!d && !d.off && d.say !== "over",
    /** they've danced it, to the end */
    done: d?.say === "over",
    /** the moves have been taught: once more is straight to the music */
    taught: !!d && (d.say === "dance" || d.say === "over" || !!d.quick),
    open,
    /** there's one on this screen, or still leaving it */
    up: here || serving.current > 0,
    take,
    quick: quick.current.on,
    onStep: (step: ActStep) => {
      const say = step === "learn" || step === "dance" ? step : step === "over" || step === "gone" ? "over" : null;
      if (open && say && tells) g("dance", { at: serving.current, say });
    },
    /** it never came up here (no network): they're told, and may dance it all the same */
    lost: !!d && lost === d.at,
    onClose: (how: "done" | "lost") => {
      const at = serving.current;
      if (how === "lost") setLost(at);
      serving.current = 0;
      if (at) setShut(at);
      if (tells && d && d.at === at && !d.off && d.say !== "over") g("dance", { at, say: "over" });
      setTake((n) => n + 1);
    },
  };
}
