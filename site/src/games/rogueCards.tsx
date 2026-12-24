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
export const CardFace = memo(function CardFace({ rank, suit, lang, custom, say, way, act, pop = false, small = false }: { rank: Rank; suit?: Suit; lang: Lang; custom: boolean; say?: ReactNode; /** this way of playing it, whatever the table plays (the rules sheet, where one is chosen) */ way?: Rule; /** another scene than the rule's own (国王杯: the king who had all of it) */ act?: string; pop?: boolean; small?: boolean }) {
  const played = useRule(rank);
  const rule = way ?? played;
  const words = ruleWords(rule, custom);
  const scene = sceneOf(act ? { id: act } : rule, small);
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
        {/* (a small card's is drawn, not written: it stands in buttons that have names of their own) */}
        <div className={`rgc-index ${suit && SUIT_RED[suit] ? "is-red" : ""}`}>
          {small ? <b data-t={rank} /> : <b>{rank}</b>}
          {suit && (small ? <span data-t={SUIT_GLYPH[suit]} /> : <span>{SUIT_GLYPH[suit]}</span>)}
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
      {/* 13, in Unbounded, as a shape: the deck is a button, and its picture isn't part of its name */}
      <path fill="#fff" d="M90.1 189V222H80V192.7L84.6 196.9L70.2 199.4V191.6L82.6 189ZM95 199.8Q95.2 196.7 97.3 194Q99.3 191.4 103.1 189.8Q107 188.2 112.5 188.2Q117.2 188.2 120.7 189.4Q124.1 190.6 126.1 192.7Q128 194.8 128 197.6Q128 199.8 126.7 201.6Q125.3 203.5 122.4 204.5Q119.4 205.6 114.7 205.6V204.6Q119.1 204.4 122.2 205.2Q125.3 206 127 207.8Q128.7 209.5 128.7 212.4Q128.7 215.4 126.7 217.7Q124.8 220.1 121 221.4Q117.2 222.8 111.8 222.8Q106.5 222.8 102.6 221.3Q98.7 219.9 96.5 217.2Q94.3 214.6 94.2 211H104.4Q104.7 212.9 106.4 213.9Q108.2 215 111.8 215Q114.9 215 116.6 214.1Q118.3 213.2 118.3 211.6Q118.3 210.6 117.8 210Q117.2 209.3 115.9 209Q114.5 208.7 112 208.7H106.4V202H112Q115.3 202 116.5 201.2Q117.7 200.4 117.7 199.1Q117.7 197.6 116.3 196.8Q114.8 196 111.9 196Q108.8 196 107.2 197Q105.5 198 105.2 199.8Z" />
    </svg>
  );
});
