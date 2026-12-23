import { PenLine } from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { Lang } from "../../i18n";
import { MOST, toCount, type Person } from "../../lib/crowd";
import { remember } from "../../lib/regulars";
import { haptic, sfx } from "../../lib/sfx";
import { Tick } from "../../lib/tick";
import { useStore } from "../../store";
import { Button } from "../../ui/Button";
import { Sheet } from "../../ui/Sheet";
import { tokenMs } from "../../ui/tokenTime";
import { Buddy } from "./Buzzers";
import { looksOf } from "./looks";
import "./who.css";

const names = () => import("../../components/PlayersSheet");
const PlayersSheet = lazy(() => names().then((m) => ({ default: m.PlayersSheet })));

/** The ones here, and behind them whoever would come next: someone who steps out and comes back is the same 团子. */
function useSeats(players: Person[], lang: Lang): Person[] {
  const last = useRef<Person[]>([]);
  return useMemo(() => {
    const next = last.current.filter((p) => !players.some((x) => x.id === p.id)).slice(0, MOST - players.length);
    return (last.current = toCount([...players, ...next], MOST, lang));
  }, [players, lang]);
}

/**
 * How many are playing, and a 团子 for each: tap the fourth and there are four. Names, hats and who sits
 * where are one more tap (the site's own 谁来了), for whoever wants them. One alone keeps the table's
 * names for next time.
 */
export function WhoSheet({ open, onClose, alone, onAlone, gel }: { open: boolean; onClose: () => void; alone: boolean; onAlone: (alone: boolean) => void; gel?: string }) {
  const { lang, players, setCount, setPlayers } = useStore();
  const zh = lang === "zh";
  // (the site's own 谁来了, fetched as this one opens; undefined: not asked for yet)
  const [naming, setNaming] = useState<boolean>();
  useEffect(() => {
    if (open) void names().catch(() => {});
  }, [open]);
  /** This one goes first: an ordinary sheet under a modal dialog can't be seen or touched. */
  const name = () => {
    onClose();
    window.setTimeout(() => setNaming(true), tokenMs("--dur-exit") + 20);
  };
  const n = alone || players.length < 2 ? 1 : players.length;
  const seats = useSeats(players, lang);
  const looks = useMemo(() => looksOf(seats), [seats]);
  const set = (want: number) => {
    sfx.tick(0.7 + want * 0.03);
    haptic(8);
    onAlone(want === 1);
    if (want === 1) return;
    if (want > players.length) setPlayers(() => seats.slice(0, want));
    else {
      // (a name that leaves with the last seat is a tap away in 谁来了)
      remember(players);
      setCount(want);
    }
  };
  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        lang={lang}
        title={zh ? "几个人玩" : "How many of you"}
        gel={gel}
        footer={
          <div className="wh-foot">
            {n > 1 && (
              <Button tone="quiet" size="lg" icon={PenLine} onClick={name}>
                {zh ? "写上名字" : "Names"}
              </Button>
            )}
            <Button size="lg" onClick={onClose}>
              {zh ? "好了" : "Done"}
            </Button>
          </div>
        }
      >
        <p className="wh-say">
          {n === 1
            ? zh
              ? "一个人玩：四个歌名一直在，点错一次少一分"
              : "On your own: the four titles stay up, a miss costs a point"
            : zh
              ? `${n} 个人抢答：听出来就拍自己的团子`
              : `${n} of you, one phone. Know it? Slap your own dumpling`}
        </p>
        <div className="wh-grid" role="radiogroup" aria-label={zh ? "几个人" : "How many people"}>
          {seats.map((p, i) => (
            <button key={i} type="button" role="radio" aria-checked={n === i + 1} aria-label={zh ? `${i + 1} 个人` : `${i + 1} people`} className={`wh-one ${i < n ? "is-in" : ""}`} onClick={() => set(i + 1)}>
              <Buddy look={looks.get(p.id)!} mood={i < n ? "easy" : "out"} i={i} small />
              <span>{n > 1 && i < n ? p.name : i + 1}</span>
              <Tick />
            </button>
          ))}
        </div>
      </Sheet>
      {naming !== undefined && (
        <Suspense fallback={null}>
          <PlayersSheet open={naming} onClose={() => setNaming(false)} />
        </Suspense>
      )}
    </>
  );
}
