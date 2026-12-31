import { useEffect, useState } from "react";
import type { T } from "../../i18n";
import { Carry } from "../../party/topoff/Carry";
import { END, homeTitle, mlSay } from "../../party/topoff/say";
import { COUNT_MS, GLASSES, type End } from "../../shared/topoff/rules";
import { useStore } from "../../store";
import { BitTop, type BitProps } from "./GuestStage";
import { Verdict } from "./Verdict";
import "../../party/topoff/topoff.css";

const GLASS = "small";
const LIMIT = 30;
/** what the card has them do with it, while they do it */
const RUN: Record<1 | 2, T> = {
  1: { zh: "站起来，转一圈！", en: "Stand up and turn around once!" },
  2: { zh: "走到对面的人面前！", en: "Walk to the person across from you!" },
};

/** 顶住了 for a dare: this phone is a glass of water on their forehead, once. */
export default function TopoffBit({ lang, heat, who, sound, onOver }: BitProps) {
  const zh = lang === "zh";
  const { tvSound } = useStore();
  const [goAt, setGoAt] = useState(0);
  const [away, setAway] = useState(false);
  const [trip, setTrip] = useState<{ end: End; ml: number } | null>(null);
  // (the page went away in the middle of it: nobody can say what's left)
  useEffect(() => {
    if (away && goAt) setTrip({ end: "away", ml: 0 });
  }, [away, goAt]);
  if (trip) {
    const good = trip.end === "home" && trip.ml > 0;
    return (
      <Verdict
        good={good}
        title={good ? homeTitle(trip.ml / GLASSES[GLASS].ml)[lang] : (trip.end === "home" ? END.dry : END[trip.end]).title[lang]}
        says={good ? (zh ? `还剩 ${mlSay(trip.ml)}` : `${mlSay(trip.ml)} left`) : zh ? "认罚吧" : "Take the penalty"}
        sound={sound}
        onDone={() => onOver(good ? "won" : "lost")}
      />
    );
  }
  return (
    <>
      <BitTop lang={lang} onQuit={() => onOver("done")} />
      <Carry
        zh={zh}
        glass={GLASS}
        side="mint"
        team={false}
        name={who}
        limit={LIMIT}
        goAt={goAt}
        run={RUN[heat === 1 ? 1 : 2][lang]}
        onSettle={(on) => setGoAt(on ? performance.now() + COUNT_MS : 0)}
        onEnd={(t) => window.setTimeout(() => setTrip(t), t.end === "home" ? 200 : 700)}
        onAway={setAway}
        onQuit={() => onOver("done")}
        sound={sound}
        // (what tells whoever can't see the screen how full it still is, with a big screen at the table too: GuestStage's `ownEar`)
        ear={sound || tvSound}
      />
    </>
  );
}
