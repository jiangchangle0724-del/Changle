import { lazy, Suspense, useEffect, useState } from "react";
import { Sheet } from "../components/Sheet";
import type { GameId, GameMeta } from "../games/registry";
import { primeAudio } from "../lib/primeAudio";
import { usePenaltyText, useStore } from "../store";
import { labels } from "../ui/labels";

const GameModes = lazy(() => import("./GameModes"));

/** How many seats 马上开始 fills: at least 4 (most games play best with 4), within the game's range. */
export const quickSeats = (g: GameMeta) => Math.min(g.maxPlayers, Math.max(g.solo?.min ?? g.minPlayers, 4));

export type ModeProps = {
  need: number;
  onPlay: (id: GameId) => void;
  /** not enough people yet: numbered seats added (names kept), and the game starts (the plan's 两下开局) */
  onQuickStart: (id: GameId) => void;
  onOnline: (id: GameId) => void;
  onAddPeople: () => void;
  onWishlist: () => void;
};

/** Keep the sheet, heading and close button ready even while the ways to play download. */
export function GameSheet({ game: g, onClose, ...modes }: ModeProps & { game: GameMeta | null; onClose: () => void }) {
  const { ui, tr, lang } = useStore();
  const Icon = g?.icon;
  const custom = usePenaltyText().isCustom;
  // Sheet retains its children for the closing slide. Reset help even if this card reopens mid-slide.
  const [tvHelp, setTvHelp] = useState(false);
  useEffect(() => setTvHelp(false), [g?.id]);
  return (
    // the card's own address (/g/<slug>) is its history entry, so the sheet adds none
    <Sheet open={!!g} onClose={onClose} gel={g?.gel} history={false} label={g ? (lang === "zh" ? g.name.zh : g.name.en) : undefined}>
      {g && Icon && (
        <div className="game-card" style={{ ["--gel" as string]: g.gel }}>
          <div className="game-card-head">
            <span className="game-card-icon" aria-hidden="true">
              <Icon size={34} strokeWidth={1.8} />
            </span>
            <div className="game-card-names">
              <h2 className={`game-card-title ${lang === "zh" ? "is-zh" : ""}`}>{lang === "zh" ? g.name.zh : g.name.en}</h2>
              <p className="game-card-sub">{lang === "zh" ? g.name.en : g.name.zh}</p>
            </div>
          </div>
          <p className="game-card-how">{tr(custom && g.howCustom ? g.howCustom : g.how)}</p>
          <p className="game-card-meta">
            {g.minPlayers === g.maxPlayers ? ui("playersExactly", { n: g.minPlayers }) : ui("playersRange", { min: g.minPlayers, max: g.maxPlayers })}
          </p>

          <Suspense
            fallback={
              <div className="tab-loading" aria-busy="true">
                <span className="ui-visually-hidden">{labels.loading[lang]}</span>
              </div>
            }
          >
            <GameModes game={g} primeAudio={primeAudio} tvHelp={tvHelp} toggleHelp={() => setTvHelp((x) => !x)} {...modes} />
          </Suspense>
        </div>
      )}
    </Sheet>
  );
}
