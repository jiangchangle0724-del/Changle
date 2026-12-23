import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ScreenGuard } from "../components/ScreenGuard";
import { Sheet } from "../components/Sheet";
import type { GameId, GameMeta } from "../games/registry";
import { landing } from "../lib/flight";
import { EASE, play } from "../lib/motion";
import { primeAudio } from "../lib/primeAudio";
import { useStore } from "../store";
import { Art } from "../ui/Art";
import { labels } from "../ui/labels";

const loadModes = () => import("./GameModes");
const GameModes = lazy(loadModes);

/** How many seats a quick start fills: as many as there are people (4 when nobody has said), within the game's range. */
export const quickSeats = (g: GameMeta, n = 4) => Math.min(g.maxPlayers, Math.max(g.solo?.min ?? g.minPlayers, n));

export type ModeProps = {
  need: number;
  /** how many people the home page was told about */
  seats?: number;
  onPlay: (id: GameId) => void;
  /** not enough people yet: numbered seats added (names kept), and the game starts (the plan's 两下开局) */
  onQuickStart: (id: GameId) => void;
  onOnline: (id: GameId) => void;
  onAddPeople: () => void;
  onWishlist: () => void;
};

/** A game's card: its picture on the sheet's edge, its name, how it goes in three pictures, and the ways to play. */
export function GameSheet({ game: g, onClose, ...modes }: ModeProps & { game: GameMeta | null; onClose: () => void }) {
  const { ui, lang } = useStore();
  const zh = lang === "zh";
  // Sheet retains its children for the closing slide. Reset help even if this card reopens mid-slide.
  const [tvHelp, setTvHelp] = useState(false);
  useEffect(() => setTvHelp(false), [g?.id]);
  // the name stays on the card while it slides away
  const last = useRef(g);
  if (g) last.current = g;
  const shown = g ?? last.current;
  // opened by its address (a shared link): the card waits below the screen for what is on it, a moment
  // at most, and rises whole. A tap on the home page never waits.
  const [ready, setReady] = useState(!g);
  useEffect(() => {
    if (ready) return;
    const rise = () => setReady(true);
    void Promise.all([loadModes(), import("../games/rules/RuleStrip")]).then(rise, rise);
    const id = window.setTimeout(rise, 1500);
    return () => window.clearTimeout(id);
  }, [ready]);
  return (
    // the card's own address (/g/<slug>) is its history entry, so the sheet adds none
    <Sheet open={!!g && ready} onClose={onClose} gel={g?.gel} history={false} art={shown && <Landing key={shown.id} id={shown.id} />} title={
        shown && (
          <span className="game-card-names">
            <span>{shown.name[lang]}</span>
            <small lang={zh ? "en" : "zh-CN"}>{zh ? shown.name.en : shown.name.zh}</small>
            <small>
              {shown.minPlayers === shown.maxPlayers ? ui("playersExactly", { n: shown.minPlayers }) : ui("playersRange", { min: shown.minPlayers, max: shown.maxPlayers })} · {shown.minutes} {labels.minutes[lang]}
            </small>
          </span>
        )
      }>
      {g && (
        <div className="game-card" style={{ ["--gel" as string]: g.gel }}>
          <ScreenGuard compact>
            <Suspense
              fallback={
                <div className="tab-loading game-card-loading" aria-busy="true">
                  <span className="ui-visually-hidden">{labels.loading[lang]}</span>
                </div>
              }
            >
              <GameModes game={g} primeAudio={primeAudio} tvHelp={tvHelp} toggleHelp={() => setTvHelp((x) => !x)} {...modes} />
            </Suspense>
          </ScreenGuard>
        </div>
      )}
    </Sheet>
  );
}

/** The game's picture, arriving from the dish or the tile that was tapped (a table's card has the same: online/table/DishSheet). */
export function Landing({ id }: { id: GameId }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const from = landing();
    if (!el || !from) return;
    // the sheet rises from below on the same curve and in the same time: this is what is left for the picture itself
    const to = el.getBoundingClientRect();
    const rise = el.closest(".sheet")?.getBoundingClientRect().height ?? 0;
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2) - rise;
    play(el, [{ transform: `translate(${dx}px, ${dy}px) scale(${from.width / to.width})` }, { transform: "none" }], { duration: 550, easing: EASE.settle });
  }, []);
  return (
    <div className="game-card-art" ref={ref} aria-hidden="true">
      <Art name={id} set="hero" eager />
    </div>
  );
}
