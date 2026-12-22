import { SIPS } from "../../shared/engine/games/dice";
import { useStore } from "../../store";
import type { Told } from "./local";

const most = (by: Record<string, number>) => Object.entries(by).sort((a, b) => b[1] - a[1])[0] as [string, number] | undefined;

/** What this table did tonight, in a few lines under everyone's count. */
export function DiceRecap({ told, name, custom }: { told: Told; name: (id: string) => string; custom: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const all = Object.values(told.drunk).reduce((a, b) => a + b, 0);
  const spill = most(told.spills);
  const lines: [string, string][] = [];
  if (all > 0) lines.push(custom ? [zh ? "一共罚了" : "Done in all", zh ? `${Math.round(all)} 次` : `${Math.round(all)} times`] : [zh ? "一共喝掉" : "Drunk in all", zh ? `${all.toFixed(1)} 杯` : `${all.toFixed(1)} glasses`]);
  if (told.bold && name(told.bold.who)) {
    const n = custom ? told.bold.much : Math.max(1, Math.round(told.bold.much * SIPS));
    lines.push([custom ? (zh ? "放得最多" : "Dropped in the most") : zh ? "倒得最狠" : "Boldest pour", zh ? `${name(told.bold.who)}，一次 ${n} ${custom ? "颗" : "口"}` : `${name(told.bold.who)}, ${n} ${custom ? "at once" : n === 1 ? "sip" : "sips"}`]);
  }
  if (spill && name(spill[0])) lines.push([custom ? (zh ? "装爆杯子" : "Overfilled it") : zh ? "倒溢出来" : "Spilled it", zh ? `${name(spill[0])}，${spill[1]} 回` : `${name(spill[0])}, ${spill[1]}×`]);
  if (told.row && told.row.n > 1 && name(told.row.who)) lines.push([custom ? (zh ? "连着受罚" : "In a row") : zh ? "连着喝" : "Drank in a row", zh ? `${name(told.row.who)}，${told.row.n} 次` : `${name(told.row.who)}, ${told.row.n}×`]);
  if (!lines.length) return null;
  return (
    <dl className="dc-recap">
      {lines.map(([what, how]) => (
        <div key={what}>
          <dt>{what}</dt>
          <dd>{how}</dd>
        </div>
      ))}
    </dl>
  );
}
