/**
 * 流氓十三张's cards (Dec 22: 13 张牌，每张一出小戏). A card is a picture first: 骰子团子 acts out what it
 * asks, on the rank's own colour, and under it the rule's name and one line, big enough to read from
 * across the table. The whole rule is on the rules sheet. Every size in here is a share of the card's
 * width (cqw), so the same card is the big one in front, the small ones in hand and the one on the TV.
 */
import { createContext, Fragment, memo, useContext, type CSSProperties, type ReactNode } from "react";
import { ruleFor, ruleWords, SUIT_GLYPH, SUIT_RED, type House, type Rank, type Rule, type Suit } from "../data/rogue13";
import type { Lang, T } from "../i18n";
import { RANK_COLOR, sceneOf, type Place } from "./rogueArt";
import "../styles/rogue-card.css";

/** 每张牌可换玩法: the table's house rules, for every card drawn under it (the screen provides them; none means the classic deck). */
export const HouseContext = createContext<House>({});
export const useHouse = () => useContext(HouseContext);
/** The rule a rank plays by at this table. */
export const useRule = (rank: Rank) => ruleFor(rank, useHouse());

const KEEP: T = { zh: "留着用", en: "Keep" };
/** A line breaks between its halves, never inside a word. */
const clauses = (line: string) =>
  (line.match(/[^，。；,;.]+[，。；,;.]*/g) ?? [line]).map((c, i) => (
    <Fragment key={i}>
      {i > 0 && c.startsWith(" ") && " "}
      <span>{c.trim()}</span>
    </Fragment>
  ));
const placed = (p: Place): CSSProperties => ({ left: `${p.x.toFixed(2)}cqw`, top: `${p.y.toFixed(2)}cqw`, width: `${p.w.toFixed(2)}cqw` });

/**
 * A card, face up. `say` stands in for the rule's own line (the left and right cards name the person);
 * `pop`: the picture leans out over the card's edge (the big card in front). `small`: only the picture
 * and the rank, to be recognized rather than read.
 */
export const CardFace = memo(function CardFace({ rank, suit, lang, custom, say, way, pop = false, small = false }: { rank: Rank; suit?: Suit; lang: Lang; custom: boolean; say?: ReactNode; /** this way of playing it, whatever the table plays (the rules sheet, where one is chosen) */ way?: Rule; pop?: boolean; small?: boolean }) {
  const played = useRule(rank);
  const rule = way ?? played;
  const words = ruleWords(rule, custom);
  const scene = sceneOf(rule, small);
  const main = words.title[lang];
  const other = words.title[lang === "zh" ? "en" : "zh"];
  return (
    <div className={`rgc ${small ? "is-small" : ""} ${pop ? "is-pop" : ""}`} data-way={rule.id} style={{ "--rc": RANK_COLOR[rank] } as CSSProperties}>
      <div className="rgc-in">
        <div className="rgc-scene">
          <i className="rgc-rays" />
          <div className="rgc-stage">
            <img className="rgc-shade" src={scene.shade} style={placed(scene.under)} alt="" draggable={false} />
            {!pop && <img className="rgc-actor" src={scene.actor} style={placed(scene.at)} alt="" draggable={false} />}
          </div>
        </div>
        {pop && <img className="rgc-actor" src={scene.actor} style={placed(scene.at)} alt="" draggable={false} />}
        <div className={`rgc-index ${suit && SUIT_RED[suit] ? "is-red" : ""}`}>
          <b>{rank}</b>
          {suit && <span>{SUIT_GLYPH[suit]}</span>}
        </div>
        {!small && rule.power && <span className="rgc-keep">{KEEP[lang]}</span>}
        {!small && (
          <div className="rgc-words" lang={lang === "zh" ? "zh-CN" : "en"}>
            <p className={`rgc-name ${lang === "zh" ? "" : "is-en"} ${main.length > (lang === "zh" ? 5 : 12) ? "is-long" : ""}`}>{main}</p>
            {other !== main && (
              <p className="rgc-other" lang={lang === "zh" ? "en" : "zh-CN"}>
                {other}
              </p>
            )}
            <p className="rgc-line">{say ?? clauses(words.line[lang])}</p>
          </div>
        )}
      </div>
    </div>
  );
});

/** The back: white diamonds on the game's coral, and 骰子团子 in dark glasses, who runs this game. */
export const CardBack = memo(function CardBack() {
  return (
    <svg className="rgc-back" viewBox="0 0 200 280" aria-hidden="true">
      <defs>
        <linearGradient id="rgb-red" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff7a68" />
          <stop offset="1" stopColor="#e2433f" />
        </linearGradient>
        <pattern id="rgb-diamonds" width="28" height="36" patternUnits="userSpaceOnUse" x="14" y="14">
          <path d="M14 4L24 18L14 32L4 18Z" fill="#fff" fillOpacity="0.2" />
          <circle cx="0" cy="0" r="1.8" fill="#fff" fillOpacity="0.5" />
          <circle cx="28" cy="0" r="1.8" fill="#fff" fillOpacity="0.5" />
          <circle cx="0" cy="36" r="1.8" fill="#fff" fillOpacity="0.5" />
          <circle cx="28" cy="36" r="1.8" fill="#fff" fillOpacity="0.5" />
        </pattern>
      </defs>
      <rect width="200" height="280" rx="15" fill="var(--color-paper)" />
      <rect x="9" y="9" width="182" height="262" rx="9" fill="url(#rgb-red)" />
      <rect x="9" y="9" width="182" height="262" rx="9" fill="url(#rgb-diamonds)" />
      <rect x="15" y="15" width="170" height="250" rx="6" fill="none" stroke="#fff" strokeOpacity="0.75" strokeWidth="1.6" />
      <circle cx="100" cy="124" r="54" fill="#fff" />
      <circle cx="100" cy="124" r="48.5" fill="none" stroke="#e2433f" strokeWidth="1.6" />
      <g transform="translate(100 124)">
        <rect x="-32" y="-31" width="64" height="61" rx="20" fill="#f3efff" />
        <path d="M-31 8C-24 33 24 33 31 8V11C31 23 22 30 11 30H-11C-22 30-31 23-31 11Z" fill="#d9cffa" />
        <circle cx="0" cy="-20" r="4.2" fill="#ff4d8d" />
        <path d="M-33 -8H33" stroke="#17142e" strokeWidth="3.4" />
        <rect x="-26" y="-11" width="23" height="16" rx="6.5" fill="#17142e" />
        <rect x="3" y="-11" width="23" height="16" rx="6.5" fill="#17142e" />
        <path d="M-21 -7L-14 -7M8 -7L15 -7" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        <path d="M-7 15Q2 20 10 12" stroke="#17142e" strokeWidth="2.8" fill="none" strokeLinecap="round" />
        <ellipse cx="-22" cy="12" rx="5" ry="3.2" fill="#ff9cc5" />
        <ellipse cx="22" cy="12" rx="5" ry="3.2" fill="#ff9cc5" />
      </g>
      <text x="100" y="222" textAnchor="middle" fontSize="44" fontWeight="800" fill="#fff" style={{ fontFamily: "var(--font-display)" }}>
        13
      </text>
    </svg>
  );
});
