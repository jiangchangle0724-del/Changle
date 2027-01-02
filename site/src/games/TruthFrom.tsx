import { Info, Plane, X } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { countries, LANDS, type From } from "../data/truthWorld";
import type { Lang } from "../i18n";
import "./truthFrom.css";

/*
 * A card from around the world (data/truthWorld.ts): an airmail letter. Red, white and blue stripes along
 * the card's edge; over its words a postage stamp with the flag, which country it is, what they call it
 * there and what they do. The stamp is stuck on as the card lands, and then the postmark (truthSound.ts:
 * stamped). On the picture of a card it's painted (truthPicture.ts).
 */

/** a postage stamp's outline, bitten along all four edges, in its own small squares */
export const STAMP = { w: 52, h: 60 };
export const STAMP_EDGE = (() => {
  const { w, h } = STAMP;
  const [across, down, r] = [6, 7, 2.6];
  const bites = (n: number, long: number, at: (d: number) => string) =>
    Array.from({ length: n }, (_, i) => ((i + 0.5) * long) / n)
      .map((mid) => `L${at(mid - r)}A${r} ${r} 0 0 0 ${at(mid + r)}`)
      .join("");
  const n2 = (n: number) => +n.toFixed(2);
  return `M0 0${bites(across, w, (d) => `${n2(d)} 0`)}L${w} 0${bites(down, h, (d) => `${w} ${n2(d)}`)}L${w} ${h}${bites(across, w, (d) => `${n2(w - d)} ${h}`)}L0 ${h}${bites(down, h, (d) => `0 ${n2(h - d)}`)}Z`;
})();
/** ...and its flag (round, public/art/flags) */
export const FLAG = { x: 26, y: 30, r: 17 };
export const flagArt = (flag: string) => `/art/flags/${flag}.svg`;

/** The stripes round the edge. */
export const Airmail = () => <span className="td-airmail" aria-hidden="true" />;

/** Where it comes from, over the words. `also`: the big screen says the country in the other language too. */
export function TruthFrom({ from, lang, also = false }: { from: From; lang: Lang; also?: boolean }) {
  const other = lang === "zh" ? "en" : "zh";
  return (
    <div className="td-from">
      <span className="td-from-stamp" aria-hidden="true">
        <svg viewBox={`0 0 ${STAMP.w} ${STAMP.h}`}>
          <path className="td-from-paper" d={STAMP_EDGE} />
          <rect className="td-from-frame" x="5.5" y="5.5" width={STAMP.w - 11} height={STAMP.h - 11} rx="2" />
        </svg>
        <img src={flagArt(from.flag)} alt="" decoding="async" draggable={false} />
        <span className="td-from-mark">
          <Plane />
        </span>
      </span>
      <div className="td-from-says">
        <p className="td-from-name">
          <b>{from.place[lang]}</b> <span>{from.name[lang]}</span>
          {also && (
            <small lang={other === "zh" ? "zh-CN" : "en"}>{from.place[other]}</small>
          )}
        </p>
        <p className="td-from-why">{from.why[lang]}</p>
      </div>
    </div>
  );
}

/** the task's words are at least this large (rem), or what people do there gives way */
const READS = 1.0625;

/**
 * On a small phone there isn't always room for both: what people do there, and what to do now large
 * enough to read. Then the country moves up into the card's head (`TruthFromLine`) and the rest of it
 * is a tap away. `what`: whatever changes the words. The answer is there before the card is seen.
 */
export function useFolded(on: boolean, what: string) {
  const face = useRef<HTMLElement>(null);
  const [folded, setFolded] = useState(false);
  /** the size it was decided at, and for which words */
  const at = useRef("");
  const [, look] = useState(0);
  useLayoutEffect(() => {
    const el = face.current;
    if (!on || !el) return;
    const now = `${el.clientWidth}x${el.clientHeight} ${what}`;
    if (at.current === now) return;
    // (another size, or another language: with all of it there again, and then see)
    if (folded) return setFolded(false);
    at.current = now;
    const box = el.querySelector<HTMLElement>(".td-words");
    const words = box?.querySelector<HTMLElement>(".prompt-text");
    if (!box || !words) return;
    const { fontSize, maxWidth } = words.style;
    words.style.fontSize = `${READS}rem`;
    words.style.maxWidth = "";
    const fits = words.offsetHeight <= box.clientHeight + 1;
    words.style.fontSize = fontSize;
    words.style.maxWidth = maxWidth;
    if (!fits) setFolded(true);
  });
  useLayoutEffect(() => {
    const el = face.current;
    if (!on || !el) return;
    const sizes = new ResizeObserver(() => look((n) => n + 1));
    sizes.observe(el);
    return () => sizes.disconnect();
  }, [on]);
  return { face, folded: on && folded };
}

/** ...in the card's head, in its kind's place (`kind`: said to whoever can't see its color). */
export function TruthFromLine({ from, lang, kind }: { from: From; lang: Lang; kind: string }) {
  const [open, setOpen] = useState(false);
  const More = open ? X : Info;
  return (
    <>
      <button type="button" className="td-from-line" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="ui-visually-hidden">{kind}</span>
        {/* (what it's called only where all of it fits: it wraps out of sight) */}
        <span className="td-from-one">
          <span>
            <img src={flagArt(from.flag)} alt="" decoding="async" draggable={false} />
            <b>{from.place[lang]}</b>
            <More aria-hidden="true" />
          </span>
          <em>{from.name[lang]}</em>
        </span>
      </button>
      {open && (
        <p className="td-from-more" onClick={() => setOpen(false)}>
          <b>
            {from.place[lang]} · {from.name[lang]}
          </b>
          {from.why[lang]}
        </p>
      )}
    </>
  );
}

/** how many countries there are cards from */
export const LAND_COUNT = countries(Object.values(LANDS).map((l) => l.flag));
/** ...for the line above the button. */
export const worldSays = (lang: Lang) => (lang === "zh" ? `${LAND_COUNT} 国玩法` : `cards from ${LAND_COUNT} countries`);

// (a part of a country has its flag too, and comes after it: the country's own name is the one that stays)
const PLACE = Object.fromEntries(Object.values(LANDS).filter((l) => l.flag !== LANDS.online.flag).reverse().map(({ flag, ...place }) => [flag, place]));

/** 结算: how many countries tonight's cards came from, and their flags. As many as fit on one line (`most`). */
export function TruthBeen({ been, lang, most }: { been: string[]; lang: Lang; most: number }) {
  const zh = lang === "zh";
  const flags = been.filter((f) => PLACE[f]);
  if (!flags.length) return null;
  const n = countries(flags);
  return (
    <p className="td-been">
      <Plane aria-hidden="true" />
      {zh ? `今晚环游了 ${n} 个国家` : `Cards from ${n} ${n === 1 ? "country" : "countries"}`}
      <span role="img" aria-label={flags.map((f) => PLACE[f][lang]).join(zh ? "、" : ", ")}>
        {flags.slice(0, most).map((f) => (
          <img key={f} src={flagArt(f)} alt="" decoding="async" draggable={false} />
        ))}
      </span>
    </p>
  );
}
