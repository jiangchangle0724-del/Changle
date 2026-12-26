import type { ReactNode } from "react";
import type { Lang } from "../i18n";
import type { TruthTally } from "../shared/protocol";
import "./TruthDare.css";

type Award = { key: string; zh: [string, string]; en: [string, string]; of: (id: string) => number };

/**
 * 这局小结 for truth or dare, as titles: whom the bottle likes best, who answered the most truths, did
 * the most dares, was named most in whispers (and, online, took the most penalties; on one phone the
 * shell's own tally above already says that). Only what happened shows; ties share the title.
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
  const t = (id: string) => tally[id] ?? {};
  const awards: Award[] = [
    { key: "picked", zh: ["瓶子最爱", "被指到 {n} 次"], en: ["The bottle's favourite", "picked {n}×"], of: (id) => picked[id] ?? 0 },
    { key: "t", zh: ["最老实", "答了 {n} 个真心话"], en: ["Most honest", "truths answered: {n}"], of: (id) => t(id).t ?? 0 },
    { key: "d", zh: ["胆子最大", "做了 {n} 个大冒险"], en: ["Bravest", "dares done: {n}"], of: (id) => t(id).d ?? 0 },
    { key: "n", zh: ["全场焦点", "悄悄话里被点名 {n} 次"], en: ["Everyone's focus", "named in whispers {n}×"], of: (id) => t(id).n ?? 0 },
    ...(penalties ? [{ key: "p", zh: ["认罚最多", "认罚 {n} 次"], en: ["Most penalties", "penalties: {n}"], of: (id: string) => t(id).p ?? 0 } satisfies Award] : []),
  ];
  const lines = awards
    .map((a) => {
      const top = Math.max(0, ...people.map((p) => a.of(p.id)));
      return { a, top, who: top > 0 ? people.filter((p) => a.of(p.id) === top) : [] };
    })
    // (a title everyone shares says nothing)
    .filter((l) => l.top > 0 && l.who.length < Math.max(2, people.length));
  if (!lines.length) return <p className="own-lead">{zh ? "还没转几轮，玩一会儿再来看。" : "Nothing to show yet. Play a few more rounds."}</p>;
  return (
    <ul className="truth-recap" aria-label={zh ? "这局的称号" : "This game's titles"}>
      {lines.map(({ a, top, who }) => {
        const [title, says] = a[lang];
        return (
          <li key={a.key} data-award={a.key}>
            <span className="truth-recap-faces" aria-hidden="true">
              {who.slice(0, 3).map((p) => (
                <span key={p.id}>{p.face}</span>
              ))}
            </span>
            <span className="truth-recap-title">{title}</span>
            <span className="truth-recap-who">{who.map((p) => p.name).join(zh ? "、" : ", ")}</span>
            <span className="truth-recap-n tabular">{says.replace("{n}", String(top))}</span>
          </li>
        );
      })}
    </ul>
  );
}
