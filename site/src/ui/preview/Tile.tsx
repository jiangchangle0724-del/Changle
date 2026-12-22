import { useState } from "react";
import type { Lang } from "../../i18n";
import { Tile } from "../Tile";
export function TilePreview({ lang }: { lang: Lang }) {
  const [opened, setOpened] = useState(0);
  const open = () => setOpened(opened + 1);
  const items = [
    { category: "drink", art: "truth", name: { zh: "真心话大冒险", en: "Truth or Dare" } },
    { category: "brain", art: "undercover", name: { zh: "谁是卧底", en: "Undercover" } },
    { category: "body", art: "freeze", name: { zh: "木头人蹦迪", en: "Freeze Dance" } },
    { category: "online", art: "draw", name: { zh: "你画我猜", en: "Draw and Guess Together Around the World" } },
    { category: "tool", art: "eat", name: { zh: "随便吃什么", en: "Pick Dinner" } },
  ] as const;
  return (
    <div className="ui-preview-section">
      <div className="ui-preview-grid">
        {items.map((item, i) => (
          <Tile
            key={item.category}
            {...item}
            lang={lang}
            players={{ min: 2, max: 12 }}
            minutes={15}
            drinking={i === 0}
            isNew={i === 0}
            lit={i === 1}
            tag={i === 2 ? (lang === "zh" ? "全家可玩" : "All ages") : undefined}
            onOpen={open}
          />
        ))}
      </div>
      <Tile
        {...items[4]}
        lang={lang}
        size="wide"
        isNew
        line={lang === "zh" ? "吃什么？随便。让大家的手机来定" : "Where should we eat? Whatever's fine. Let everyone's phones decide."}
        href="#Tile"
        onOpen={open}
      />
      <Tile {...items[3]} lang={lang} size="wide" players={{ min: 2, max: 8 }} minutes={20} onOpen={open} />
      <output className="ui-preview-output">{opened}</output>
    </div>
  );
}
