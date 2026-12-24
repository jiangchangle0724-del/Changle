import { X } from "lucide-react";
import type { CSSProperties } from "react";
import { HOW } from "../games/how";
import type { GameMeta } from "../games/registry";
import { FRAMES } from "../games/rules/frames";
import { RuleStrip } from "../games/rules/RuleStrip";
import { useStore } from "../store";
import { Modes } from "./GameModes";
import { CardNames, Landing } from "./GameSheet";

const nothing = () => {};

/**
 * A game's card as somebody sees it who has never been here, on a phone. Never in the app: scripts/cards.ts draws it into
 * the page of a shared link while the site is built, so it is there before the app is. The frame is components/Sheet.tsx's,
 * the rest is what GameSheet and GameModes put in it; tests/visual/cards.spec.ts sees that the two stay the same.
 */
export function DrawnCard({ game: g }: { game: GameMeta }) {
  const { tr } = useStore();
  const gel = { "--gel": g.gel } as CSSProperties;
  const frames = FRAMES[g.id];
  return (
    <div className="sheet-backdrop">
      <div className="sheet" style={gel}>
        <Landing id={g.id} />
        <div className="sheet-grip">
          <div className="sheet-handle" />
          <div className="sheet-head">
            <h2 className="sheet-title">
              <CardNames game={g} />
            </h2>
            <button type="button" className="icon-btn sheet-close">
              <X size={20} />
            </button>
          </div>
        </div>
        <div className="sheet-body">
          <div className="game-card" style={gel}>
            {frames ? <RuleStrip id={g.id} frames={frames} gel={g.gel} /> : <p className="game-card-how">{tr(HOW[g.id].how)}</p>}
            <Modes game={g} need={g.solo?.min ?? g.minPlayers} primeAudio={nothing} tvHelp={false} toggleHelp={nothing} onPlay={nothing} onQuickStart={nothing} onOnline={nothing} onAddPeople={nothing} onWishlist={nothing} />
            {/* (on a page in one language, its guide: scripts/guide.ts) */}
            <div data-guide="" />
            {/* (instead of these, for somebody whose ways to play are others: the page's own script knows) */}
            <div className="tab-loading game-card-loading" />
          </div>
        </div>
        <i className="foot-edge" />
      </div>
    </div>
  );
}
