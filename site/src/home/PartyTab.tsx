import { Users } from "lucide-react";
import { lazy, memo, startTransition, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { fits, kindFor, onTheTable } from "../games/menu";
import { readPlayed, rememberPlayed } from "../games/played";
import { GAME_BY_ID, isNewGame, type GameId, type GameMeta } from "../games/registry";
import type { T } from "../i18n";
import { takeOff } from "../lib/flight";
import { homeSfx as sfx } from "../lib/homeAudio";
import { setLight } from "../lib/motion";
import { COLLECTION_TITLES, homeSeason, nyeNow, pathOf, type CollectionId } from "../router";
import { usePenaltyText, useStore } from "../store";
import { Pill } from "../ui/Pill";
import { Switch } from "../ui/Switch";
import { Guide } from "../ui/Guide";
import { Tile } from "../ui/Tile";
import "../ui/base.css";
import { Hero } from "./Hero";
import { LateSheet } from "../components/ScreenGuard";
import { cameBack } from "./back";
import { GameSheet, quickSeats } from "./GameSheet";
import { placeLeft, turnTo } from "./places";

const PlayersSheet = lazy(() => import("../components/PlayersSheet").then((m) => ({ default: m.PlayersSheet })));
const InstallCard = lazy(() => import("./InstallCard"));
const OnlineSheet = lazy(() => import("../online/OnlineSheet").then((m) => ({ default: m.OnlineSheet })));

type Filter = "all" | "drink" | "dry" | "body" | "online";
const FILTERS: { key: Filter; label: T; drinkWord?: boolean }[] = [
  { key: "all", label: { zh: "全部", en: "All" } },
  { key: "drink", label: { zh: "喝酒局", en: "Drinking" }, drinkWord: true },
  { key: "dry", label: { zh: "不喝酒", en: "No drinking" }, drinkWord: true },
  { key: "body", label: { zh: "动身体", en: "On your feet" } },
  { key: "online", label: { zh: "线上", en: "Online" } },
];
const passes = (g: GameMeta, f: Filter) => f === "all" || (f === "drink" ? !!g.drinking : f === "dry" ? !g.drinking : g.category === f);

export function PartyTab({
  card,
  onCard,
  onPlay,
  onWishlist,
}: {
  /** the game whose card is open: the address says so (/g/<slug>) */
  card?: GameId;
  onCard: (id: GameId | null) => void;
  onPlay: (id: GameId) => void;
  onWishlist: () => void;
}) {
  const { players, fillSeats, setCount, family } = useStore();
  // Shared tokens have exact copies in other apps. Only the Lunar New Year needs the lacquer palette.
  const cny = homeSeason(nyeNow()) === "cny";
  useEffect(() => {
    if (cny) import("../season/cny.css").catch(() => {});
  }, [cny]);
  // Load the roster editor on first use, then keep it for the closing slide and unfinished names.
  const [playersOpen, setPlayersOpen] = useState<boolean>();
  // Like the roster, undefined means never opened. Keep the sheet mounted after it closes.
  const [online, setOnline] = useState<{ open: boolean; game?: GameId }>();
  // (fetched while the page is idle, so the first tap opens it at once)
  useEffect(() => {
    const id = setTimeout(() => {
      import("../components/PlayersSheet").catch(() => {});
      import("../online/OnlineSheet").catch(() => {});
    }, 2500);
    return () => clearTimeout(id);
  }, []);

  useState(() => card && turnTo(card));
  const board = useMemo(() => onTheTable(family), [family]);
  const [played] = useState(readPlayed);
  const [again] = useState(() => cameBack(played));
  const sheet = card ? GAME_BY_ID[card] : null;
  // a card opened by its address (a shared link, the back button): the room takes its light
  useEffect(() => {
    if (card) setLight(GAME_BY_ID[card].gel, 0.4);
  }, [card]);

  const play = (id: GameId) => {
    rememberPlayed(id);
    onPlay(id);
  };
  const quickStart = (id: GameId, n?: number) => {
    fillSeats(quickSeats(GAME_BY_ID[id], n));
    play(id);
  };
  const openFrom = useCallback(
    (g: GameMeta, at?: Element | null) => {
      takeOff(at);
      onCard(g.id);
    },
    [onCard],
  );
  const need = sheet ? Math.max(0, (sheet.solo?.min ?? sheet.minPlayers) - players.length) : 0;

  return (
    <div className="party">
      <Hero
        board={board}
        played={played}
        onStart={quickStart}
        onOpen={(g) => openFrom(g, document.querySelector(".susan-dish[data-front] .susan-toy"))}
        onPeople={() => setPlayersOpen(true)}
      />
      {again && (
        <Suspense fallback={<div style={{ height: 96 }} />}>
          <InstallCard />
        </Suspense>
      )}
      <Library board={board} onOpen={openFrom} onWishlist={onWishlist} />

      {/* the card steps aside while its online sheet is up; back closes that sheet and shows the card again */}
      <GameSheet
        game={online?.open ? null : sheet}
        need={need}
        onClose={() => onCard(null)}
        onPlay={play}
        onQuickStart={quickStart}
        onAddPeople={() => {
          if (!players.length) setCount(4);
          setPlayersOpen(true);
        }}
        onOnline={(id) => setOnline({ open: true, game: id })}
        onWishlist={onWishlist}
      />
      {playersOpen !== undefined && (
        <LateSheet open={playersOpen} onClose={() => setPlayersOpen(false)}>
          <PlayersSheet open={playersOpen} onClose={() => setPlayersOpen(false)} />
        </LateSheet>
      )}
      {online && (
        <LateSheet open={online.open} onClose={() => setOnline({ open: false })}>
          <OnlineSheet open={online.open} game={online.game} onClose={() => setOnline({ open: false })} />
        </LateSheet>
      )}
    </div>
  );
}

/** Every game, for when you'd rather look than turn the table. */
const Library = memo(function Library({ board, onOpen, onWishlist }: { board: GameMeta[]; onOpen: (g: GameMeta, at?: Element | null) => void; onWishlist: () => void }) {
  const { players, ui, lang, family, setFamily } = useStore();
  const custom = usePenaltyText().isCustom;
  const zh = lang === "zh";
  const n = players.length;
  // the filters; drinking ones step aside when this phone plays for its own penalty
  const [filter, setFilter] = useState<Filter>("all");
  const [fit, setFit] = useState(false);
  const filters = FILTERS.filter((f) => !(custom && f.drinkWord));
  const active: Filter = filters.some((f) => f.key === filter) ? filter : "all";
  const useFit = fit && n >= 2;
  // the first two rows with the page, the rest a moment later: laying out 22 names at once held up the table
  // (all of them at once for someone coming back to where they were on the board)
  const [all, setAll] = useState(() => placeLeft() > 0);
  useEffect(() => {
    if (all) return;
    const id = window.setTimeout(() => startTransition(() => setAll(true)), 350);
    return () => window.clearTimeout(id);
  }, []);
  const shown = board.filter((g) => passes(g, active) && (!useFit || fits(g, n)));
  const wish = (
    <button type="button" className="mode-btn library-wish" onClick={onWishlist}>
      <img className="ui-art" src="/art/v1/thumb/wish.webp" alt="" width={288} height={288} loading="lazy" draggable={false} />
      <span>
        <strong>{zh ? <>没有<wbr />想玩的？</> : "Missing one?"}</strong>
        <small>{zh ? "许个愿，票多的先做" : "Make a wish. Top votes get built."}</small>
      </span>
    </button>
  );
  return (
    <section className="library" id="games" aria-labelledby="all-games">
      <div className="library-head">
        <h2 className="section-title" id="all-games">
          {zh ? "全部游戏" : "All games"} <small>{shown.length}</small>
        </h2>
        <Switch on={family} onChange={setFamily}>
          {ui("family")}
        </Switch>
      </div>
      <div className="filters" role="group" aria-label={zh ? "筛选游戏" : "Filter games"}>
        {filters.map((f) => (
          <Pill
            key={f.key}
            kind="toggle"
            selected={active === f.key}
            tone={f.key === "drink" || f.key === "body" || f.key === "online" ? f.key : undefined}
            onToggle={(on) => setFilter(on ? f.key : "all")}
          >
            {f.label[lang]}
          </Pill>
        ))}
        {n >= 2 && (
          <Pill kind="toggle" selected={useFit} icon={Users} onToggle={setFit}>
            {zh ? `适合 ${n} 人` : `Fits ${n}`}
          </Pill>
        )}
      </div>
      {shown.length ? (
        <div className="board">
          {(all ? shown : shown.slice(0, 6)).map((g) => (
            <div key={g.id} className="board-cell" data-tile={g.id}>
              <Tile
                name={g.name}
                lang={lang}
                art={g.id}
                category={kindFor(g, family)}
                players={{ min: g.minPlayers, max: g.maxPlayers }}
                minutes={g.minutes}
                drinking={g.drinking && !custom}
                isNew={isNewGame(g)}
                tag={family && g.family ? ui("allAges") : undefined}
                onOpen={() => {
                  setLight(g.gel, 0.4);
                  sfx.tap();
                  onOpen(g, document.querySelector(`[data-tile="${g.id}"] .ui-art`));
                }}
              />
            </div>
          ))}
          {/* it fills the last row, wherever the games stop in it */}
          {(all || shown.length <= 6) && <div className="board-cell board-wish">{wish}</div>}
        </div>
      ) : (
        <>
          <p className="hint board-empty" role="status">
            {ui("noGames")}
          </p>
          {wish}
        </>
      )}
      <nav className="occasions" aria-label={zh ? "按场合挑" : "By occasion"}>
        {(Object.keys(COLLECTION_TITLES) as CollectionId[]).map((id) => (
          <a key={id} href={pathOf({ kind: "collection", id })}>
            {COLLECTION_TITLES[id][lang]}
          </a>
        ))}
      </nav>
      {!family && (
        <p className="board-foot hint">
          {ui("adultsOnly")}
          {zh ? "。" : ". "}
          {ui("responsible")}
        </p>
      )}
      <Guide of="home" />
    </section>
  );
});
