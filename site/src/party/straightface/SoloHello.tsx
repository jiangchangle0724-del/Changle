/**
 * 一个人当裁判's first page: the judge, the three who say they know, and what this is. It is also drawn into the page
 * itself while the site is built (scripts/openingSerious.ts), for whoever follows a link: so nothing in here may
 * need a browser, or the store.
 */
import type { CSSProperties } from "react";
import type { Lang } from "../../i18n";
import { Guest } from "../../online/table/Guest";
import type { Hat } from "../../shared/looks";
import { S } from "./text";
import { CAST } from "./things";

/** 张三, 李四 and 王五 have been everybody in Chinese for centuries; so have Tom and Harry in English. */
export const THREE: { name: Record<Lang, string>; c: number; hat: Hat }[] = [
  { name: { zh: "张三", en: "Tom" }, c: 9, hat: "shades" },
  { name: { zh: "李四", en: "Nick" }, c: 4, hat: "flower" },
  { name: { zh: "王五", en: "Harry" }, c: 8, hat: "phones" },
];
const MOODS = ["idle", "wave", "idle"] as const;

/** `note`: whose words these are; a line of its own, there or not. `dare`: it is a friend's score, to beat */
export function SoloHello({ lang, note, dare }: { lang: Lang; note: string; dare?: boolean }) {
  return (
    <div className="solo-hello">
      <div className="solo-bench side-picture" aria-hidden="true">
        <img src={CAST.judge} alt="" width={480} height={480} decoding="sync" />
        <span>
          {THREE.map((w, i) => (
            <i key={i} style={{ "--i": i } as CSSProperties}>
              <Guest c={w.c} hat={w.hat} mood={MOODS[i]} />
            </i>
          ))}
        </span>
      </div>
      <div>
        <h2 className="sf-title">{S.soloTitle[lang]}</h2>
        <p className="sf-lead">{S.soloLead[lang]}</p>
        <p className={dare ? "sf-note is-dare" : "sf-note"}>{note || "\u00a0"}</p>
      </div>
    </div>
  );
}
