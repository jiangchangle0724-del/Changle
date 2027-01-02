/**
 * 流氓十三张's people to be touched (countOff.tsx), drawn as they are round its table; and its way in to 报数 before the first card.
 */
import { UsersRound } from "lucide-react";
import { useEffect } from "react";
import { haptic } from "../lib/sfx";
import { useStore } from "../store";
import { CountOff as Count, PeopleGrid as Grid, type CountProps, type FaceOf, type GridProps } from "./countOff";
import { warmCount } from "./countVoice";
import { seatArt } from "./rogueArt";

/** More than this many round the table, and whoever is to be picked stands in a grid instead. */
export const RING_MAX = 9;

const face: FaceOf = (p, mood) => <img src={seatArt(p.color, p.away ? "blink" : mood)} alt="" draggable={false} />;
export const PeopleGrid = (props: Omit<GridProps, "face">) => <Grid face={face} {...props} />;
export const CountOff = (props: Omit<CountProps, "face">) => <Count face={face} draws {...props} />;

/** Before the first card: the way to count off. Loud at a big table, a line at a small one; `again`: they are seated already. */
export function SeatOffer({ big, again, onStart, loud }: { big: boolean; again: boolean; onStart: () => void; /** this screen will say the numbers */ loud: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  useEffect(() => {
    if (loud && big && !again) warmCount(lang);
  }, [loud, big, again, lang]);
  const start = () => {
    haptic(12);
    onStart();
  };
  if (!big || again)
    return (
      <button type="button" className="rgq-again" onClick={start}>
        {again ? (zh ? "有人换了座位？再报一次数" : "Somebody moved? Count off again") : zh ? "坐的顺序不对？报个数" : "Sitting in another order? Count off"}
      </button>
    );
  return (
    <button type="button" className="rgq-offer" onClick={start}>
      <UsersRound aria-hidden="true" />
      <span>
        <b>{zh ? "人多，先报数排座位" : "Count off for seats"}</b>
        <small>{zh ? "往右一个一个来，十几秒" : "To the right, one by one"}</small>
      </span>
      <em>{zh ? "报数" : "Start"}</em>
    </button>
  );
}
