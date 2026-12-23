import { ArrowLeft } from "lucide-react";
import { useEffect } from "react";
import { COLLECTIONS } from "../games/collections";
import { kindFor } from "../games/menu";
import { isNewGame } from "../games/registry";
import { setLight } from "../lib/motion";
import { sfx } from "../lib/sfx";
import { go, pathOf, type CollectionId } from "../router";
import { usePenaltyText, useStore } from "../store";
import { Button } from "../ui/Button";
import { LangSwitch } from "../ui/LangSwitch";
import { Tile } from "../ui/Tile";
import "../ui/base.css";
import "./collection.css";

export default function CollectionPage({ id }: { id: CollectionId }) {
  const { lang, setLang, setFamily, ui } = useStore();
  const { isCustom } = usePenaltyText();
  const zh = lang === "zh";
  const { title, intro, pick } = COLLECTIONS.find((c) => c.id === id)!;
  useEffect(() => {
    const brain = getComputedStyle(document.documentElement).getPropertyValue("--type-brain").trim();
    if (brain) setLight(brain);
  }, []);

  return (
    <div className="collection ui-category-brain">
      <header className="collection-bar">
        <Button tone="icon" icon={ArrowLeft} label={ui("back")} onClick={() => go({ kind: "home", tab: "party" }, true)} />
        <LangSwitch lang={lang} onSwitch={() => setLang(zh ? "en" : "zh")} />
      </header>
      <h1>
        <span lang={zh ? "zh-CN" : "en"}>{title[lang]}</span>
        <small lang={zh ? "en" : "zh-CN"}>{zh ? title.en : title.zh}</small>
      </h1>
      <p>{intro[lang]}</p>
      {id === "family" && <p className="hint">{zh ? "从这里开的游戏会打开全家模式（设置里可以关）" : "Games opened here turn on Family mode (you can turn it off in Settings)"}</p>}
      <div className="board">
        {pick.map((game) => (
          <Tile
            key={game.id}
            name={game.name}
            lang={lang}
            art={game.id}
            category={kindFor(game, id === "family")}
            players={{ min: game.minPlayers, max: game.maxPlayers }}
            minutes={game.minutes}
            drinking={game.drinking && !isCustom && id !== "family"}
            isNew={isNewGame(game)}
            href={pathOf({ kind: "home", tab: "party", game: game.id })}
            onOpen={() => {
              sfx.tap();
              if (id === "family") setFamily(true);
            }}
          />
        ))}
      </div>
      <nav aria-labelledby="more-collections">
        <h2 id="more-collections">{zh ? "更多合集" : "More collections"}</h2>
        {COLLECTIONS.filter((c) => c.id !== id).map((c) => (
          <a key={c.id} href={pathOf({ kind: "collection", id: c.id })}>{c.title[lang]}</a>
        ))}
      </nav>
    </div>
  );
}
