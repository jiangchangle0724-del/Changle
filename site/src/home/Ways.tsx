import type { ReactNode } from "react";
import { ART } from "../lib/art";
import { Tick } from "../lib/tick";
import { useStore } from "../store";
import "./ways.css";

/**
 * The two ways to play, the first thing anybody is asked (Steve, 2026-12-26: 「以后点开开局就是2个选项 1. 多人用一部手机玩  2. 大家用自己的手机玩…
 * make it easy for beginners」). The pictures say it: the same three people round one phone, or with a phone each
 * (scripts/art/start.py). On the start sheet (online/StartSheet.tsx) and on a game's card, which leaves out a way it hasn't got.
 */
export function Ways({ onOne, onOwn }: { onOne?: () => void; onOwn?: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const way = (kind: "one" | "own", go: () => void, name: ReactNode, line: string) => (
    <button type="button" className={`way is-${kind}`} onClick={go}>
      <img src={`${ART}/start/${kind}.webp`} alt="" width={460} height={346} draggable={false} />
      <strong>{name}</strong>
      <small>{line}</small>
      <Tick />
    </button>
  );
  return (
    <div className="ways">
      {onOne && way("one", onOne, zh ? <>多人用<br />一部手机玩</> : <>Share <br />one phone</>, zh ? "传着玩，或者放桌子中间" : "Pass it round, or put it in the middle")}
      {onOwn && way("own", onOwn, zh ? <>大家用<br />自己的手机玩</> : <>Everyone on <br />their own phone</>, zh ? "扫码就坐下，还能上电视" : "Scan to sit down. A TV can join too")}
    </div>
  );
}
