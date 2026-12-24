import { PenLine, Users } from "lucide-react";
import { lazy, Suspense, useRef, useState, type CSSProperties } from "react";
import { AV_COLORS, seatNumber } from "../../lib/people";
import { Tick } from "../../lib/tick";
import { tokenMs } from "../../ui/tokenTime";
import { backArt } from "./art";
import type { Star } from "./night/Cast";
import { HatOn } from "./night/Hat";
import { BackName } from "./night/House";
import "./night/night.css";

const PlayersSheet = lazy(() => import("../../components/PlayersSheet").then((m) => ({ default: m.PlayersSheet })));

/**
 * 谁来了, the site's own sheet, over a night that is under way: a name for a seat that has none, somebody late,
 * somebody who went home. `ask(then)`: what to go back to when it closes; `under`: from another sheet, which goes first.
 */
export function useWhosHere() {
  // (undefined: not asked for yet, so not fetched)
  const [open, setOpen] = useState<boolean>();
  const then = useRef<(() => void) | undefined>(undefined);
  const ask = (back?: () => void, under = false) => {
    then.current = back;
    if (under) window.setTimeout(() => setOpen(true), tokenMs("--dur-exit") + 20);
    else setOpen(true);
  };
  const sheet = open !== undefined && (
    <Suspense fallback={null}>
      <PlayersSheet
        open={open}
        onClose={() => {
          setOpen(false);
          then.current?.();
          then.current = undefined;
        }}
      />
    </Suspense>
  );
  return { ask, sheet };
}

/** Somebody has no name yet: 3号 on a trophy is nobody's trophy. */
export const nameless = (people: { name: string }[]) => people.filter((p) => seatNumber(p.name)).length;

/** Before the show: the front row waiting for the curtain, seen from behind, with their names on their backs. A tap is the way to change who they are. */
export function FrontRow({ people, zh, onAsk }: { people: Star[]; zh: boolean; onAsk: () => void }) {
  const rows = people.length > 8 ? 2 : 1;
  const Icon = nameless(people) ? PenLine : Users;
  return (
    <button type="button" className="aw-front aw-house" data-rows={rows} style={{ "--n": Math.ceil(people.length / rows) } as CSSProperties} aria-haspopup="dialog" onClick={onAsk}>
      <span className="aw-front-tag">
        <Icon size={15} aria-hidden="true" />
        {nameless(people) ? (zh ? "写上名字" : "Add names") : zh ? "谁来了" : "Who's here"}
      </span>
      <span className="aw-house-row" aria-label={people.map((p) => p.name).join(zh ? "、" : ", ")} role="img">
        {people.map((p, i) => (
          <span key={p.id} className="aw-fan" style={{ "--tc": AV_COLORS[p.color], "--i": i } as CSSProperties}>
            <span className="aw-back">
              <img src={backArt(p.color)} alt="" width={240} height={240} draggable={false} />
              {rows === 1 && <HatOn hat={p.hat} back />}
            </span>
            <BackName name={p.name} />
          </span>
        ))}
      </span>
      <Tick />
    </button>
  );
}
