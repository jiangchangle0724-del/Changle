import { Tv } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { isNewGame, type GameMeta } from "../games/registry";
import { ART } from "../lib/art";
import { setLight } from "../lib/motion";
import { sfx } from "../lib/sfx";
import { back, go } from "../router";
import { usePenaltyText, useStore } from "../store";
import { GameHeader } from "../ui/GameHeader";
import { Tabs } from "../ui/Tabs";
import { Tile } from "../ui/Tile";
import { Countdown, newYear } from "./NyeClock";
import { ANYONE, NyeSky } from "./NyeSky";
import { nye, tonight, withKids } from "./nyeText";
import { Share, useClock } from "./shared";
import "./nye.css";

const link = "https://changle.ca/nye?from=";
/** as many as stand on a phone's shore */
const MOST = 8;

/** The city, tonight's people on the shore, the sky and what is left of the year. (By itself: it changes every second.) */
function Scene() {
  const { lang, setLang, players } = useStore();
  const year = newYear(useClock());
  const crew = useMemo(() => (players.length ? players.slice(0, MOST).map((p, i) => ({ id: p.id, c: p.c ?? i, h: p.h })) : ANYONE.slice(0, 6)), [players]);
  return (
    <NyeSky crew={crew} grand={year.happy && year.left > -180} soon={!year.happy && year.left === 1} still={!year.happy && year.left <= 10}>
      <GameHeader title={nye.title} lang={lang} onBack={back} onLang={() => setLang(lang === "zh" ? "en" : "zh")} />
      <Countdown {...year} />
    </NyeSky>
  );
}

export default function Nye() {
  const { lang, tr, players, setFamily } = useStore();
  const { isCustom } = usePenaltyText();
  const [who, setWho] = useState<"adults" | "kids">("adults");
  useEffect(() => {
    setLight(getComputedStyle(document.documentElement).getPropertyValue("--gel-honey").trim());
  }, []);
  const open = (g: GameMeta) => {
    sfx.tap();
    if (who === "kids") setFamily(true);
    go({ kind: "home", tab: "party", game: g.id });
  };
  return (
    <div className="nye">
      <Scene />
      <section className="nye-games">
        <h2>{tr(nye.games)}</h2>
        <Tabs
          variant="segmented"
          label={tr(nye.games)}
          value={who}
          onChange={setWho}
          items={[
            { key: "adults", label: tr(nye.adults) },
            { key: "kids", label: tr(nye.kids) },
          ]}
        />
        <div className="nye-board">
          {(who === "kids" ? withKids : tonight).map((g) => (
            <Tile
              key={g.id}
              name={g.name}
              lang={lang}
              art={g.id}
              category={g.category}
              players={{ min: g.minPlayers, max: g.maxPlayers }}
              minutes={g.minutes}
              drinking={who === "adults" && g.drinking && !isCustom}
              isNew={isNewGame(g)}
              tag={g.id === "dj" ? tr(nye.midnight) : g.id === "superlatives" ? tr(nye.awards) : undefined}
              onOpen={() => open(g)}
            />
          ))}
        </div>
        {who === "kids" && <p className="nye-note">{tr(nye.kidsNote)}</p>}
      </section>
      <button type="button" className="nye-tv-card" onClick={() => go({ kind: "nye", tv: true })}>
        <span className="nye-set" aria-hidden="true">
          <img src={`${ART}/tv/set.webp`} alt="" width={720} height={676} loading="lazy" draggable={false} />
          <span>
            <img src={`${ART}/tv/city.webp`} alt="" width={2160} height={640} loading="lazy" draggable={false} />
            <b className="nye-gold">3</b>
          </span>
        </span>
        <span>
          <strong>{tr(nye.tv)}</strong>
          <small>{tr(nye.tvHint)}</small>
        </span>
        <Tv size={20} aria-hidden="true" />
      </button>
      <Share link={link} label={nye.poster} makePoster={(l) => import("./nyePoster").then((m) => m.makePoster(l, players))} />
    </div>
  );
}
