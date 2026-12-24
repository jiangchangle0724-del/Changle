import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { countHit, widthOf, type Hits, type Luck, type Slice } from "../data/wheel";
import type { Lang } from "../i18n";
import { handOut } from "../lib/handOut";
import { oops } from "../lib/oops";
import { track } from "../lib/track";
import { slicesOf } from "./wheel/looks";
import { usePictureOf, type Tonight } from "./wheel/Send";
import { SmallWheel } from "./wheel/SmallWheel";
import "./wheel.css";

/*
 * 命运转盘: tonight's luck (what the wheel gave each person, for the tally), and the screen's breath
 * when the whole table drinks. The wheel itself is in games/wheel/ (Stage.tsx, engine.ts), the shelf
 * of wheels and the maker in games/wheel/Shop.tsx.
 */

export type WheelSliceLike = Pick<Slice, "id" | "kind" | "label">;

/** What each person's spins came to tonight (one phone keeps it with the game). */
type Had = { safe: number; drink: number; dare: number; truth: number; all: number; /** things to do, in the table's own words (or an AI's) */ did?: number; /** 大家来写: slices of theirs that came up for somebody else */ put?: number };
export type WheelStats = { spins: number; by: Record<string, Had>; luck?: Luck; /** how often each slice came up */ hits?: Hits };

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
  return { ...stats, spins: stats.spins + (slice.kind === "again" ? 0 : 1), by, hits: countHit(stats.hits, slice) };
}

/** Somebody had a thing to do tonight: then what the wheel handed out weren't all drinks. */
export const someDid = (stats: WheelStats) => Object.values(stats.by).some((h) => !!h.did);

/** The wheel's own lines in the tally: how many spins, and who the wheel favoured or picked on. */
export function WheelRecap({ stats, lang, slices, tonight }: { stats: WheelStats; lang: Lang; slices: Slice[]; tonight: Tonight }) {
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
      <KeepWheel slices={slices} tonight={tonight} zh={zh} />
    </div>
  );
}

/** Tonight's wheel to take home, or into a chat: as a picture that a friend can scan and spin. */
function KeepWheel({ slices, tonight, zh }: { slices: Slice[]; tonight: Tonight; zh: boolean }) {
  const of = usePictureOf(slices, tonight);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const go = async () => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const { drawWheel } = await import("./wheel/poster");
      if (await handOut(await drawWheel(of), { lang: of.lang, title: zh ? "今晚的转盘" : "Tonight's wheel" })) track("share", "wheel", "one");
    } catch (e) {
      setFailed(true);
      oops("error", e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <button type="button" className="ws-way wheel-keep" aria-busy={busy} onClick={() => void go()}>
      <SmallWheel slices={slicesOf(slices, of.label, of.dry)} sizes={slices.map(widthOf)} />
      <span>
        <b>{zh ? "把今晚的转盘存成图" : "Tonight's wheel, as a picture"}</b>
        <small role="status">{failed ? (zh ? "没画成，再点一下" : "That didn't work. Tap again") : busy ? (zh ? "正在画…" : "Drawing it…") : zh ? "发到群里，朋友扫了就能转" : "Friends scan it and spin the same one"}</small>
      </span>
      <ChevronRight size={20} aria-hidden="true" />
    </button>
  );
}

/** The whole screen takes a breath of the slice's colour when the whole table drinks. */
export function WheelPulse({ color, on }: { color: string; on: boolean }) {
  if (!on) return null;
  return <div className="wheel-pulse" style={{ background: `radial-gradient(ellipse at center, ${color} 0%, transparent 70%)` }} aria-hidden="true" />;
}
