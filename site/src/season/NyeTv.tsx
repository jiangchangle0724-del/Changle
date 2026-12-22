import { memo, useEffect } from "react";
import { fill } from "../i18n";
import { useWakeLock } from "../party/sensors";
import { useStore } from "../store";
import { Fit } from "../tv/Frame";
import { useQr, Wordmark } from "../tv/parts";
import { Confetti, FullScreen, Units, useClock, useGameIndex } from "./shared";
import { Art } from "../ui/Art";
import "../ui/base.css";
import { nye, tonight } from "./nyeText";
import "./nye.css";

function Dial() {
  return (
    <svg className="nye-dial" viewBox="0 0 360 58" fill="none" aria-hidden="true">
      <g stroke="currentColor">
        <path d="M8 56 Q180 -29 352 56" strokeWidth=".6" opacity=".55" />
        <path d="M25 55 Q180 -16 335 55" strokeWidth="3" pathLength="60" strokeDasharray=".18 .82" opacity=".45" />
        <path d="M25 55 Q180 -16 335 55" strokeWidth="7" pathLength="12" strokeDasharray=".05 .95" />
      </g>
      <g fill="currentColor">
        <path d="M180 0 Q181 12 191 14 Q181 15 180 31 Q179 15 169 14 Q179 12 180 0Z" />
        <path d="M62 9l1.6 5.4L69 16l-5.4 1.6L62 23l-1.6-5.4L55 16l5.4-1.6Z M298 9l1.6 5.4L305 16l-5.4 1.6L298 23l-1.6-5.4L291 16l5.4-1.6Z" />
        <circle cx="40" cy="30" r="1.5" /><circle cx="320" cy="30" r="1.5" />
      </g>
    </svg>
  );
}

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

export function Countdown({ tv = false }: { tv?: boolean }) {
  const now = useClock();
  const { tr } = useStore();
  const happy = now.getMonth() === 0 && now.getDate() === 1;
  const year = now.getFullYear() + (happy ? 0 : 1);
  const left = Math.ceil((new Date(year, 0, 1).getTime() - now.getTime()) / 1000);
  // The TV clears the stage for the last ten beats and the first ten seconds of the new year.
  const solo = tv && left <= 10 && left > -10;
  return (
    <div className="nye-clock">
      {solo ? (
        happy ? <div className="nye-year">{year}</div> : <div className="nye-final" key={left}>{left}</div>
      ) : (
        <>
          <Dial />
          {happy ? (
            <div className="nye-happy">{tv ? tr(nye.happyNewYear) : fill(tr(nye.happy), { year })}</div>
          ) : (
            <>
              <Units left={left} />
              <div className="nye-until">{fill(tr(nye.until), { year })}</div>
            </>
          )}
          {tv && <Scan />}
        </>
      )}
      {happy && (!tv || solo) && <Confetti />}
    </div>
  );
}

export default function NyeTv() {
  const { tr } = useStore();
  useWakeLock(true);
  useEffect(() => {
    document.documentElement.classList.add("tv-mode");
    return () => document.documentElement.classList.remove("tv-mode");
  }, []);
  return (
    <Fit outside={<FullScreen />}>
      <main className="nye-tv">
        <h1 className="ui-visually-hidden">{tr(nye.tv)}</h1>
        <div className="tv-head"><Wordmark /></div>
        <Countdown tv />
      </main>
    </Fit>
  );
}
