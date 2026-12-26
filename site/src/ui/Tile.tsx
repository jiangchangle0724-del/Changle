import { UserRound, Wine } from "lucide-react";
import { Clauses } from "../home/wish/Clauses";
import { Art } from "./Art";
import { labels } from "./labels";
import type { TileProps } from "./types";
import "./Tile.css";

export function Tile({ name, lang, art, category, players, minutes, drinking, isNew, tag, lit, pressed, disabled, size = "grid", line, href, onOpen }: TileProps) {
  const other = lang === "zh" ? "en" : "zh";
  // a card that opens another page at its own address (随便 at /eat) is a link, every other one a button
  const Card = href ? "a" : "button";
  return (
    <Card
      type={href ? undefined : "button"}
      href={href}
      className={`ui-tile ui-category-${category} ui-tile-${size}${lit ? " ui-tile-lit" : ""}`}
      onClick={onOpen}
      disabled={disabled}
      aria-pressed={pressed}
    >
      <span className="ui-tile-stage">
        <Art name={art} />
        {drinking && <Wine className="ui-tile-drink" aria-label={labels.drinking[lang]} role="img" />}
        {(tag || isNew) && <span className="ui-tile-tag">{tag ?? labels.new[lang]}</span>}
      </span>
      <span className="ui-tile-words">
        <span className="ui-tile-title">
          <span lang={lang === "zh" ? "zh-CN" : "en"}>{name[lang]}</span>
          <small lang={other === "zh" ? "zh-CN" : "en"}>{name[other]}</small>
        </span>
        {line && <span className="ui-tile-line">{lang === "zh" ? <Clauses>{line}</Clauses> : line}</span>}
        {players && (
          <span className="ui-tile-meta">
            {/* short enough for one line of a small card: 2–15 人 · 10 分钟, and in English a little person for the word */}
            {lang === "en" && <UserRound aria-hidden="true" />}
            {players.min === players.max ? players.min : `${players.min}–${players.max}`}
            {lang === "zh" ? " 人" : <span className="ui-visually-hidden"> players</span>}
            {/* (Chinese too long for a small phone breaks after the dot, never inside 分钟) */}
            {minutes !== undefined && (lang === "zh" ? `\u00a0· ${minutes}\u00a0${labels.minutes.zh}` : ` · ${minutes} ${labels.minutes.en}`)}
          </span>
        )}
      </span>
    </Card>
  );
}
