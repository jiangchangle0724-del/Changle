import { memo, useEffect } from "react";
import { useWakeLock } from "../party/sensors";
import { useStore } from "../store";
import { Fit } from "../tv/Frame";
import { useQr, Wordmark } from "../tv/parts";
import { Art } from "../ui/Art";
import "../ui/base.css";
import { Countdown, newYear } from "./NyeClock";
import { ANYONE, NyeSky } from "./NyeSky";
import { nye, tonight } from "./nyeText";
import { FullScreen, useClock, useGameIndex } from "./shared";
import "./nye.css";

const Scan = memo(function Scan() {
  const { tr } = useStore();
  const index = useGameIndex(tonight.length);
  const qr = useQr("https://changle.ca/nye?from=tv");
  const game = tonight[index];
  return (
    <div className="nye-scan">
      {qr ? <div className="nye-qr" role="img" aria-label={tr(nye.scan)} dangerouslySetInnerHTML={{ __html: qr }} /> : <strong>changle.ca/nye</strong>}
      <div>
        <strong><Art name={game.id} />{tr(game.name)}</strong>
        <p>{tr(nye.scan)}</p>
      </div>
    </div>
  );
});

/** The city, its sky and the time, for the living room. For the last ten seconds and the first ten of the new year nothing else is on it. */
export default function NyeTv() {
  const { tr } = useStore();
  const year = newYear(useClock());
  const solo = year.left <= 10 && year.left > -10;
  useWakeLock(true);
  useEffect(() => {
    document.documentElement.classList.add("tv-mode");
    return () => document.documentElement.classList.remove("tv-mode");
  }, []);
  return (
    <Fit outside={<FullScreen />}>
      <main className="nye-tv">
        <h1 className="ui-visually-hidden">{tr(nye.tv)}</h1>
        <NyeSky tv crew={ANYONE} grand={year.happy && year.left > -300} soon={!year.happy && year.left === 1}>
          <div className="tv-head"><Wordmark /></div>
          <Countdown {...year} />
          {!solo && <Scan />}
        </NyeSky>
      </main>
    </Fit>
  );
}
