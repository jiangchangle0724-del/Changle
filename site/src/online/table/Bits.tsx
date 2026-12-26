import { ART } from "../../lib/art";
import type { Feel } from "../../shared/loud";
import "./feel.css";

/** what flies off somebody, how many at a time: each has a way of its own (feel.css) */
const OFF: Partial<Record<Feel, [bit: string, many: number]>> = {
  rage: ["steam", 4],
  cry: ["tear", 6],
  love: ["heart", 3],
  smug: ["star", 2],
  rich: ["coin", 4],
  hyped: ["bolt", 3],
  frozen: ["flake", 3],
  ghost: ["soul", 1],
};

/** What comes off somebody in a mood: steam, tears, hearts, coins. Over them, and as big as they are. */
export default function Bits({ f }: { f: Feel }) {
  const [bit, many] = OFF[f] ?? [];
  return (
    <span className={`feel-bits is-${f}`} aria-hidden="true">
      {bit && Array.from({ length: many! }, (_, i) => <img key={i} src={`${ART}/feel/${bit}.webp`} alt="" width={112} height={112} draggable={false} style={{ ["--n" as string]: i }} />)}
      {(f === "drunk" || f === "shy" || f === "sleepy" || f === "stone") && (
        <>
          <i />
          <i />
          <i />
        </>
      )}
    </span>
  );
}
