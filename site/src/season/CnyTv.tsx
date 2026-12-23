import { memo, useEffect } from "react";
import { useWakeLock } from "../party/sensors";
import { useStore } from "../store";
import { Fit } from "../tv/Frame";
import { useQr, Wordmark } from "../tv/parts";
import { Art } from "../ui/Art";
import { CnyClock } from "./CnyClock";
import { CnyStreet } from "./CnyStreet";
import { cny, cnyClock, cnyLink, dinnerGames } from "./cnyText";
import { ANYONE } from "./NyeSky";
import { FullScreen, useClock, useGameIndex } from "./shared";

const dinner = dinnerGames();

const Scan = memo(function Scan() {
  const { tr } = useStore();
  const game = dinner[useGameIndex(dinner.length)];
  const qr = useQr(cnyLink + "tv");
  return (
    <div className="nye-scan cny-scan">
      {qr ? <div className="nye-qr" role="img" aria-label={tr(cny.scan)} dangerouslySetInnerHTML={{ __html: qr }} /> : <strong>changle.ca/cny</strong>}
      <div>
        {game && <strong><Art name={game.id} />{tr(game.name)}</strong>}
        <p>{tr(cny.scanTv)}</p>
      </div>
    </div>
  );
});

/** The gate, its firecrackers and the time, for the living room. For the last ten seconds and the first ten of the new year nothing else is on it. */
export default function CnyTv() {
  const { tr } = useStore();
  const year = cnyClock(useClock());
  const solo = year.left <= 10 && year.left > -10;
  useWakeLock(true);
  useEffect(() => {
    document.documentElement.classList.add("tv-mode");
    return () => document.documentElement.classList.remove("tv-mode");
  }, []);
  return (
    <Fit outside={<FullScreen />}>
      <main className="nye-tv cny-tv">
        <h1 className="ui-visually-hidden">{tr(cny.tv)}</h1>
        <CnyStreet tv crew={ANYONE.slice(0, 6)} grand={year.happy && year.left > -300} soon={!year.happy && year.left === 1} hold={!year.happy && year.left <= 90}>
          <div className="tv-head"><Wordmark /></div>
          <CnyClock {...year} />
          {!solo && <Scan />}
        </CnyStreet>
      </main>
    </Fit>
  );
}
