import { Maximize } from "lucide-react";
import { memo, useEffect, useState, type CSSProperties } from "react";
import { fill } from "../i18n";
import { reduced } from "../lib/motion";
import { useWakeLock } from "../party/sensors";
import { nyeNow } from "../router";
import { useStore } from "../store";
import { Fit } from "../tv/Frame";
import { useQr, Wordmark } from "../tv/parts";
import { Button } from "../ui/Button";
import "../ui/base.css";
import { nye, tonight } from "./nyeText";
import "./nye.css";

// Read the wall clock at each whole second, including after the browser suspends a background tab.
function useClock() {
  const [now, setNow] = useState(nyeNow);
  useEffect(() => {
    let timer: number;
    const tick = () => {
      window.clearTimeout(timer);
      const date = nyeNow();
      setNow(date);
      timer = window.setTimeout(tick, 1000 - date.getMilliseconds());
    };
    tick();
    document.addEventListener("visibilitychange", tick);
    return () => {
      document.removeEventListener("visibilitychange", tick);
      window.clearTimeout(timer);
    };
  }, []);
  return now;
}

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

const Confetti = memo(function Confetti() {
  if (reduced()) return null;
  return (
    <div className="nye-confetti" aria-hidden="true">
      {Array.from({ length: 72 }, (_, i) => (
        <i key={i} style={{
          left: (i * 37) % 100 + "%",
          "--delay": (i % 16) - 5,
          "--drift": ((i * 17) % 31 - 15) * 100 + "%",
        } as CSSProperties} />
      ))}
    </div>
  );
});

const Scan = memo(function Scan() {
  const { tr } = useStore();
  const [index, setIndex] = useState(0);
  const qr = useQr("https://changle.ca/nye?from=tv");
  const game = tonight[index];
  useEffect(() => {
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % tonight.length), 20_000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div className="nye-scan">
      {qr ? <div className="nye-qr" role="img" aria-label={tr(nye.scan)} dangerouslySetInnerHTML={{ __html: qr }} /> : <strong>changle.ca/nye</strong>}
      <div>
        <strong><game.icon aria-hidden="true" />{tr(game.name)}</strong>
        <p>{tr(nye.scan)}</p>
      </div>
    </div>
  );
});

function Units({ left }: { left: number }) {
  const { tr } = useStore();
  const values = [Math.floor(left / 86400), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60];
  return (
    <div className="nye-units" role="timer">
      {(["days", "hours", "minutes", "seconds"] as const).map((unit, i) => (
        <div key={unit} className={values[i] >= 100 ? "nye-unit nye-triple" : "nye-unit"}>
          <div className="nye-value">
            {String(values[i]).padStart(2, "0").split("").map((digit, j) => (
              <span className="nye-digit" key={j + digit}>{digit}</span>
            ))}
          </div>
          <small>{tr(nye[unit])}</small>
        </div>
      ))}
    </div>
  );
}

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

function FullScreen() {
  const { tr } = useStore();
  const [full, setFull] = useState(Boolean(document.fullscreenElement));
  useEffect(() => {
    const sync = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  if (full || !document.fullscreenEnabled) return null;
  return (
    <div className="nye-fullscreen">
      <Button tone="quiet" icon={Maximize} onClick={() => void document.documentElement.requestFullscreen().catch(() => {})}>
        {tr(nye.fullscreen)}
      </Button>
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
