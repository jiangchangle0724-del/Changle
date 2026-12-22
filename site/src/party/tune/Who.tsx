import { PenLine } from "lucide-react";
import { useMemo, useState } from "react";
import { PlayersSheet } from "../../components/PlayersSheet";
import { haptic, sfx } from "../../lib/sfx";
import { useStore } from "../../store";
import { Button } from "../../ui/Button";
import { Sheet } from "../../ui/Sheet";
import { Buddy } from "./Buzzers";
import { looksOf } from "./looks";
import "./who.css";

/** as many as the site has room for on one phone */
export const MOST = 15;

/**
 * How many are playing, and a 团子 for each: tap the fourth and there are four. Names are one more tap,
 * for whoever wants them. One alone keeps the table's names for next time.
 */
export function WhoSheet({ open, onClose, alone, onAlone, gel }: { open: boolean; onClose: () => void; alone: boolean; onAlone: (alone: boolean) => void; gel?: string }) {
  const { lang, players, fillSeats, removePlayer } = useStore();
  const zh = lang === "zh";
  const [naming, setNaming] = useState(false);
  const n = alone || players.length < 2 ? 1 : players.length;
  const ids = useMemo(() => Array.from({ length: MOST }, (_, i) => players[i]?.id ?? `seat${i}`), [players]);
  const looks = useMemo(() => looksOf(ids), [ids]);
  const set = (want: number) => {
    sfx.tick(0.7 + want * 0.03);
    haptic(8);
    onAlone(want === 1);
    if (want === 1) return;
    if (want > players.length) fillSeats(want);
    else players.slice(want).forEach((p) => removePlayer(p.id));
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
              <Button tone="quiet" size="lg" icon={PenLine} onClick={() => setNaming(true)}>
                {zh ? "写上名字" : "Add names"}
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
              : `${n} of you, one phone: know it, slap your own dumpling`}
        </p>
        <div className="wh-grid" role="radiogroup" aria-label={zh ? "几个人" : "How many people"}>
          {ids.map((id, i) => (
            <button key={i} type="button" role="radio" aria-checked={n === i + 1} aria-label={zh ? `${i + 1} 个人` : `${i + 1} people`} className={`wh-one ${i < n ? "is-in" : ""}`} onClick={() => set(i + 1)}>
              <Buddy look={looks.get(id)!} mood={i < n ? "easy" : "out"} i={i} small />
              <span>{n > 1 && i < n && players[i] ? players[i].name : i + 1}</span>
            </button>
          ))}
        </div>
      </Sheet>
      <PlayersSheet open={naming} onClose={() => setNaming(false)} />
    </>
  );
}
