import type { Luck, Slice } from "../data/wheel";
import type { Lang } from "../i18n";
import "./wheel.css";

/*
 * 命运转盘: tonight's luck (what the wheel gave each person, for the tally), and the screen's breath
 * when the whole table drinks. The wheel itself is in games/wheel/ (Stage.tsx, engine.ts), the shelf
 * of wheels and the maker in games/wheel/Shop.tsx.
 */

export type WheelSliceLike = Pick<Slice, "id" | "kind" | "label">;

/** What each person's spins came to tonight (one phone keeps it with the game). */
type Had = { safe: number; drink: number; dare: number; truth: number; all: number; /** things to do, in the table's own words (or an AI's) */ did?: number; /** 大家来写: slices of theirs that came up for somebody else */ put?: number };
export type WheelStats = { spins: number; by: Record<string, Had>; luck?: Luck };

export const emptyStats = (): WheelStats => ({ spins: 0, by: {} });

const NONE: Had = { safe: 0, drink: 0, dare: 0, truth: 0, all: 0 };

/** One landing added to the stats: `name` spun, `slice` came up, which `author` had put on. */
export function countLanding(stats: WheelStats, name: string, slice: WheelSliceLike, author?: string | null): WheelStats {
  const mine = stats.by[name] ?? NONE;
  const next = { ...mine };
  if (slice.kind === "safe") next.safe++;
  else if (slice.kind === "truth") next.truth++;
  else if (slice.kind === "dare") next.dare++;
  else if (slice.kind === "custom") next.did = (next.did ?? 0) + 1;
  else if (slice.id === "all") next.all++;
  else if (slice.kind === "drink" && slice.id !== "pick" && slice.id !== "neighbors") next.drink++;
  const by = { ...stats.by, [name]: next };
  if (author && author !== name) by[author] = { ...(by[author] ?? NONE), put: (by[author]?.put ?? 0) + 1 };
  return { ...stats, spins: stats.spins + (slice.kind === "again" ? 0 : 1), by };
}

/** Somebody had a thing to do tonight: then what the wheel handed out weren't all drinks. */
export const someDid = (stats: WheelStats) => Object.values(stats.by).some((h) => !!h.did);

/** The wheel's own lines in the tally: how many spins, and who the wheel favoured or picked on. */
export function WheelRecap({ stats, lang }: { stats: WheelStats; lang: Lang }) {
  const zh = lang === "zh";
  const names = Object.keys(stats.by);
  const awards: { key: keyof Had; zh: string; en: string }[] = [
    { key: "put", zh: "最会整人（塞的格子中得最多）", en: "Got everyone (their slices came up most)" },
    { key: "did", zh: "节目最多（要做的事中得最多）", en: "Star of the show (most things to do)" },
    { key: "safe", zh: "转盘最偏心（免罪最多）", en: "The wheel's favourite (most Safe)" },
    { key: "drink", zh: "今晚最惨（自己喝最多）", en: "Roughest night (drank the most)" },
    { key: "all", zh: "害全桌喝最多", en: "Made the whole table drink most" },
    { key: "dare", zh: "大冒险最多", en: "Most dares" },
    { key: "truth", zh: "真心话最多", en: "Most truths" },
  ];
  const lines = awards
    .map((a) => {
      const top = Math.max(0, ...names.map((n) => stats.by[n][a.key] ?? 0));
      return { a, top, who: top > 0 ? names.filter((n) => stats.by[n][a.key] === top) : [] };
    })
    .filter((l) => l.top > 0);
  if (!stats.spins) return <p className="wheel-recap-lead">{zh ? "还没转几把，玩一会儿再来看。" : "Not much to tell yet. Spin a few more."}</p>;
  return (
    <div className="wheel-recap">
      <p className="wheel-recap-lead">{zh ? `今晚转了 ${stats.spins} 把。` : `${stats.spins} spins tonight.`}</p>
      {lines.length > 0 && (
        <ul className="wheel-recap-list" aria-label={zh ? "今晚的运气" : "Tonight's luck"}>
          {lines.map(({ a, top, who }) => (
            <li key={a.key}>
              <span className="wheel-recap-title">{zh ? a.zh : a.en}</span>
              <span className="wheel-recap-who">
                {who.join(zh ? "、" : ", ")}
                <span className="tabular">{zh ? ` ${top} 次` : ` ×${top}`}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The whole screen takes a breath of the slice's colour when the whole table drinks. */
export function WheelPulse({ color, on }: { color: string; on: boolean }) {
  if (!on) return null;
  return <div className="wheel-pulse" style={{ background: `radial-gradient(ellipse at center, ${color} 0%, transparent 70%)` }} aria-hidden="true" />;
}
