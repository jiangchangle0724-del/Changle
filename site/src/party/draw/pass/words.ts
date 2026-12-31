import type { T } from "../../../i18n";
import { saidIn, type PassAward, type PassEnd, type PassPage, type PassPick, type Said } from "../../../shared/drawPass";
import type { Line } from "../awards";
import type { Passed, Piece } from "../LapEnd";
import { linesOf } from "../lines";

/*
 * What is said at the end of a round of 传画, on the phones and on the big screen.
 */

const q = (s: Said | undefined, zh: boolean) => {
  const text = Array.from(saidIn(s ?? "", zh));
  const short = text.length > 12 ? `${text.slice(0, 11).join("")}…` : text.join("");
  return zh ? `「${short}」` : `"${short}"`;
};
const times = (n: number) => (n === 1 ? "once" : `${n} times`);

function awardText(a: PassAward, zh: boolean): { title: string; why: string } {
  const n = a.n ?? 0;
  switch (a.id) {
    case "funny":
      return zh ? { title: "笑果担当", why: `把大家逗笑 ${n} 次` } : { title: "Funniest", why: `Got ${n} ${n === 1 ? "laugh" : "laughs"}` };
    case "true":
      return zh ? { title: "一路平安", why: `${q(a.said, zh)}一路没传错` } : { title: "Safe arrival", why: `Sent ${q(a.said, zh)} all the way round` };
    case "astray":
      return zh ? { title: "带歪大师", why: `带歪了 ${n} 本` } : { title: "Wrong turn", why: `Led ${n} ${n === 1 ? "word" : "words"} astray` };
    case "brush":
      return zh ? { title: "神笔马良", why: `画被看懂 ${n} 次` } : { title: "Master artist", why: `Was understood ${times(n)}` };
    case "eye":
      return zh ? { title: "火眼金睛", why: `看懂了 ${n} 幅` } : { title: "Sharpest eye", why: `Read ${n} right` };
  }
}

export const passLines = (awards: readonly PassAward[], zh: boolean, nameOf: (pid: string) => string): Line[] => awards.map((a) => ({ key: a.id, who: nameOf(a.pid), ...awardText(a, zh) }));

/** What hangs on the street: from every book the drawing people laughed at most, under what it was taken for. */
export function passPieces(end: PassEnd, books: readonly { pages: PassPage[] }[] | null, round: number, zh: boolean, nameOf: (pid: string) => string): Piece[] {
  const dango = zh ? "团子" : "Dumpling";
  return end.picks.map((p: PassPick) => {
    const as: Said = p.now ?? p.was;
    const word: T = typeof as === "string" ? { zh: as, en: as } : as;
    const pages = books?.[p.book]?.pages;
    const guesser = p.guesser ? nameOf(p.guesser) : dango;
    return {
      key: `${round}.${p.book}`,
      ink: linesOf(p.ink),
      word: p.ok || p.now === undefined ? word : { zh: `${word.zh}？`, en: `${word.en}?` },
      by: nameOf(p.by),
      got: p.ok ? [guesser] : [],
      note: p.now === undefined ? q(p.was, zh) : p.ok ? (zh ? `${guesser} 看懂了` : `${guesser} got it`) : zh ? `画的是${q(p.was, zh)}，${guesser} 看成${q(p.now, zh)}` : `It was ${q(p.was, zh)}. ${guesser} saw ${q(p.now, zh)}`,
      ...(pages ? { chain: { pages: pages.map((x) => ({ ...x, name: x.dango ? dango : nameOf(x.by) })) } } : {}),
    };
  });
}

export const passedWords = (round: number, books: number, zh: boolean): Passed => ({
  title: zh ? "这一轮传完了" : "All the way round",
  none: zh ? "这一轮谁也没笑出声" : "Not a single laugh",
  about: zh ? `第 ${round} 轮 · ${books} 本` : `Round ${round} · ${books} words`,
  laughs: (n) => (zh ? `逗笑 ${n} 次` : `${n} ${n === 1 ? "laugh" : "laughs"}`),
});
