import { Tv } from "lucide-react";
import { useCallback, useEffect, useMemo } from "react";
import { kindFor } from "../games/menu";
import { GAME_BY_ID, isNewGame, type GameMeta } from "../games/registry";
import { ART } from "../lib/art";
import { handOut } from "../lib/handOut";
import { setLight } from "../lib/motion";
import { sfx } from "../lib/sfx";
import { back, go } from "../router";
import { useStore } from "../store";
import { GameHeader } from "../ui/GameHeader";
import { Tile } from "../ui/Tile";
import { CnyClock } from "./CnyClock";
import { CnyStreet } from "./CnyStreet";
import { cny, cnyClock, cnyLink, dinnerGames } from "./cnyText";
import CnyTv from "./CnyTv";
import { ANYONE } from "./NyeSky";
import { Share, useClock } from "./shared";
import "./nye.css";
import "./cny.css";

/** as many as stand in front of the gate on a phone */
const MOST = 8;
const dinner = dinnerGames();

// Both views use the same street, clock and menu. One route chunk for the two screens.
export default function Cny({ tv }: { tv?: boolean }) {
  return tv ? <CnyTv /> : <CnyPhone />;
}

/** The gate, tonight's people in front of it, the firecrackers and what is left of the year. (By itself: it changes every second.) */
function Scene() {
  const { lang, setLang, players } = useStore();
  const year = cnyClock(useClock());
  const crew = useMemo(() => (players.length ? players.slice(0, MOST).map((p, i) => ({ id: p.id, c: p.c ?? i, h: p.h })) : ANYONE.slice(0, 6)), [players]);
  /** the wish somebody drew, as a card from everyone here */
  const card = useCallback(async (n: number) => handOut(await (await import("./cnyPoster")).makePoster(lang, players, n), { lang }), [lang, players]);
  return (
    <CnyStreet crew={crew} grand={year.happy && year.left > -180} soon={!year.happy && year.left === 1} hold={!year.happy && year.left <= 10} onCard={card}>
      <GameHeader title={cny.title} lang={lang} onBack={back} onLang={() => setLang(lang === "zh" ? "en" : "zh")} />
      <CnyClock {...year} />
    </CnyStreet>
  );
}

function CnyPhone() {
  const { lang, tr, players, setFamily } = useStore();
  useEffect(() => {
    setLight(getComputedStyle(document.documentElement).getPropertyValue("--cny-red").trim());
  }, []);
  const open = (g: GameMeta) => {
    sfx.tap();
    setFamily(true);
    go({ kind: "home", tab: "party", game: g.id });
  };
  return (
    <div className="nye cny">
      <Scene />
      <section className="nye-games">
        <h2>{tr(cny.games)}</h2>
        <div className="nye-board">
          {dinner.map((g) => (
            <Tile key={g.id} name={g.name} lang={lang} art={g.id} category={kindFor(g, true)} players={{ min: g.minPlayers, max: g.maxPlayers }} minutes={g.minutes} isNew={isNewGame(g)} onOpen={() => open(g)} />
          ))}
        </div>
        <Tile name={GAME_BY_ID.dance.name} lang={lang} art="dance" category="body" size="wide" line={tr(cny.dance)} onOpen={() => open(GAME_BY_ID.dance)} />
        <p className="nye-note">{tr(cny.family)}</p>
      </section>
      <button type="button" className="nye-tv-card" onClick={() => go({ kind: "cny", tv: true })}>
        <span className="nye-set" aria-hidden="true">
          <img src={`${ART}/tv/set.webp`} alt="" width={720} height={676} loading="lazy" draggable={false} />
          <span>
            <img src={`${ART}/cny/street.webp`} alt="" width={2160} height={1080} loading="lazy" draggable={false} />
            <b className="nye-gold">3</b>
          </span>
        </span>
        <span>
          <strong>{tr(cny.tv)}</strong>
          <small>{tr(cny.tvHint)}</small>
        </span>
        <Tv size={20} aria-hidden="true" />
      </button>
      <Share link={cnyLink} label={cny.poster} makePoster={(l) => import("./cnyPoster").then((m) => m.makePoster(l, players))} />
    </div>
  );
}
