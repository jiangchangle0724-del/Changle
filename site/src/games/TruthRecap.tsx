import type { ReactNode } from "react";
import type { Lang } from "../i18n";
import type { TruthTally } from "../shared/protocol";
import { scoresOf, winners } from "./truthScores";
import "./TruthDare.css";

/**
 * 这局小结 for truth or dare, as titles: whom the bottle likes best, who answered the most truths, did
 * the most dares, was named most in whispers (and, online, took the most penalties; on one phone the
 * shell's own tally above already says that). Only what happened shows; ties share the title. The same
 * titles as at the end of the game (truthScores.ts, TruthFinale.tsx).
 */
export function TruthRecap({
  lang,
  people,
  picked,
  tally,
  penalties = false,
}: {
  lang: Lang;
  people: { id: string; name: string; face?: ReactNode }[];
  picked: Record<string, number>;
  tally: Record<string, TruthTally>;
  /** online: the penalties too */
  penalties?: boolean;
}) {
  const zh = lang === "zh";
  const lines = winners(
    scoresOf(
      people.map((p) => p.id),
      picked,
      tally,
    ),
  ).filter((l) => penalties || l.award.key !== "p");
  if (!lines.length) return <p className="own-lead">{zh ? "还没转几轮，玩一会儿再来看。" : "Nothing to show yet. Play a few more rounds."}</p>;
  return (
    <ul className="truth-recap" aria-label={zh ? "这局的称号" : "This game's titles"}>
      {lines.map(({ award, n, who }) => {
        const has = people.filter((p) => who.includes(p.id));
        return (
          <li key={award.key} data-award={award.key}>
            <span className="truth-recap-faces" aria-hidden="true">
              {has.slice(0, 3).map((p) => (
                <span key={p.id}>{p.face}</span>
              ))}
            </span>
            <span className="truth-recap-title">{award.title[lang]}</span>
            <span className="truth-recap-who">{has.map((p) => p.name).join(zh ? "、" : ", ")}</span>
            <span className="truth-recap-n tabular">{award.says(n)[lang]}</span>
          </li>
        );
      })}
    </ul>
  );
}
