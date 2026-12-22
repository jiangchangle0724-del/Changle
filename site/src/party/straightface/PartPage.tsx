/**
 * What is inside a dictionary: the same page for everyone, the word at the top, then either the meaning as
 * printed or a page that came out blank with a couple of ideas pencilled in. Same paper, same ink, about as
 * much of it, so from across the table one looks like the other.
 */
import { BLUFF_TIPS, HONEST_TIPS, oneOf } from "../../data/straightfaceAsks";
import type { T } from "../../i18n";
import { useStore } from "../../store";
import { fitOf, headword } from "./Entry";
import { S } from "./text";

export function PartPage({ honest, term, definition, seeds, round, seat, wrote = false }: { honest: boolean; term: T; definition: T | null; seeds: T[] | null; round: number; seat: number; wrote?: boolean }) {
  const { lang } = useStore();
  const w = headword(term, lang);
  const tip = oneOf(honest ? HONEST_TIPS : BLUFF_TIPS, round, seat)[lang];
  return (
    <div className={`part ${fitOf(w.main)}`} data-part={honest ? "honest" : "bluffer"}>
      <p className="part-word">
        <strong>{w.main}</strong>
        {w.sub && <span>{w.sub}</span>}
      </p>
      <p className="part-role">
        <b>{S[honest ? "honest" : "blufferShort"][lang]}</b>
        {S[honest ? "onlyYours" : "misprint"][lang]}
      </p>
      {honest ? (
        <p className="part-main">{definition?.[lang]}</p>
      ) : (
        <p className="part-main">
          {S.blufferDo[lang]}
          {seeds?.[0] && (
            <>
              <br />
              {S.seedOne[lang]}
              <em>{seeds[0][lang]}</em>
              {seeds[1] && (
                <>
                  {S.seedTwo[lang]}
                  <em>{seeds[1][lang]}</em>
                </>
              )}
            </>
          )}
        </p>
      )}
      <p className="part-tip">{honest ? S.honestDo[lang] : tip}</p>
      {wrote && <p className="part-tip">{S.ownYours[lang]}</p>}
    </div>
  );
}
