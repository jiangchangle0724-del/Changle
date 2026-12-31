/**
 * What is inside a dictionary: the same page for everyone, the word at the top, then either the meaning as
 * printed or a page that came out blank with a couple of ideas pencilled in. Same paper, same ink, about as
 * much of it, so from across the table one looks like the other.
 */
import { useLayoutEffect, useRef } from "react";
import { BLUFF_TIPS, HONEST_TIPS, oneOf } from "../../data/straightfaceAsks";
import type { T } from "../../i18n";
import { useStore } from "../../store";
import { beside, few, fitOf, headword } from "./Entry";
import { S } from "./text";
import { settle, Words } from "./Words";

export function PartPage({ honest, term, definition, seeds, round, seat, wrote = false }: { honest: boolean; term: T; definition: T | null; seeds: T[] | null; round: number; seat: number; wrote?: boolean }) {
  const { lang } = useStore();
  const w = headword(term, lang);
  const tip = oneOf(honest ? HONEST_TIPS : BLUFF_TIPS, round, seat)[lang];
  // a long meaning on a small phone: the ink a little smaller, then without the tip, so that nothing is cut off
  const page = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = page.current;
    if (!el) return;
    settle();
    const fits = (k: number, tips: boolean) => {
      el.style.setProperty("--k", String(k));
      el.classList.toggle("is-full", !tips);
      return el.scrollHeight <= el.clientHeight + 1;
    };
    for (const [k, tips] of [[1, true], [0.94, true], [0.88, true], [1, false], [0.94, false], [0.88, false], [0.82, false], [0.76, false]] as const) if (fits(k, tips)) return;
  });
  return (
    <div ref={page} className={`part ${fitOf(w.main) || few(w.main)}`} data-part={honest ? "honest" : "bluffer"}>
      <p className="part-word">
        <strong>{w.main}</strong>
        {w.sub && <span lang={beside(w.sub)}>{w.sub}</span>}
      </p>
      <p className="part-role">
        <b>{S[honest ? "honestShort" : "blufferShort"][lang]}</b>
        {S[honest ? "onlyYours" : "misprint"][lang]}
      </p>
      {honest ? (
        <p className="part-main">{definition && <Words>{definition[lang]}</Words>}</p>
      ) : (
        <p className="part-main">
          {S.blufferDo[lang]}
          {seeds?.[0] && (
            <>
              <br />
              {S.seedOne[lang]}
              <em>
                <Words>{seeds[0][lang]}</Words>
              </em>
              {seeds[1] && (
                <>
                  {S.seedTwo[lang]}
                  <em>
                    <Words>{seeds[1][lang]}</Words>
                  </em>
                </>
              )}
            </>
          )}
        </p>
      )}
      <p className="part-tip">
        <Words>{honest ? S.honestDo[lang] : tip}</Words>
      </p>
      {wrote && <p className="part-tip">{S.ownYours[lang]}</p>}
    </div>
  );
}
