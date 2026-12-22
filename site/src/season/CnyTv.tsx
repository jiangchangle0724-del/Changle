import { memo, useEffect } from "react";
import { useWakeLock } from "../party/sensors";
import { useStore } from "../store";
import { Fit } from "../tv/Frame";
import { useQr, Wordmark } from "../tv/parts";
import { Art } from "../ui/Art";
import "../ui/base.css";
import { cny, cnyClock, cnyLink, dinnerGames } from "./cnyText";
import { Confetti, FullScreen, Units, useClock, useGameIndex } from "./shared";
import "./cny.css";

export const dinner = dinnerGames();

// One paper pattern for the web and the exported PNG. The curved horns frame a goat's face.
const goat = "M49 53C40 36 20 48 25 62Q29 72 38 64Q30 65 31 57Q35 48 44 58L42 63L32 61L42 71L46 81L52 85L58 81L62 71L72 61L62 63L60 58Q69 48 73 57Q74 65 66 64Q75 72 79 62C84 48 64 36 55 53L52 49ZM44 66L50 68L49 72ZM60 66L54 68L55 72ZM48 76H56L52 81Z";
export const lanternCuts = [
  ["gold", "M51 0H53V35H51ZM51 99H53V127H51ZM52 113L59 121L52 129L45 121ZM48 130H56L58 154L54 157L52 138L50 157L46 154Z"],
  ["red-deep", "M52 26C-11 26 -11 104 52 104S115 26 52 26Z"],
  ["red", "M52 26C1 26 1 104 52 104S103 26 52 26Z"],
  ["gold", "M34 21H70V30H34ZM34 100H70V109H34ZM35 32Q-2 65 35 98Q-7 65 35 32ZM69 32Q106 65 69 98Q111 65 69 32ZM52 32L56 37L52 42L48 37ZM52 88L56 93L52 98L48 93Z"],
  ["paper", goat],
  ["red", "M35 24H69V26H35ZM35 104H69V106H35ZM50 129H54V152H50Z"],
] as const;

export function Lantern() {
  return (
    <svg className="cny-lantern" viewBox="0 0 104 160" aria-hidden="true">
      {lanternCuts.map(([color, d], i) => <path key={i} fill={`var(--cny-${color})`} fillRule="evenodd" d={d} />)}
    </svg>
  );
}

export function Cloud() {
  return (
    <svg className="cny-cloud" viewBox="0 0 120 52" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M1 36H74a7 7 0 1 0-7-7m-46 0H53a20 20 0 0 1 39-8a12 12 0 1 1 4 23H37m25-18a11 11 0 0 1 22 1v3a6 6 0 1 0 12 0" />
      <path d="M26 12l6 6-6 6-6-6Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

const Scan = memo(function Scan() {
  const { tr } = useStore();
  const index = useGameIndex(dinner.length);
  const game = dinner[index];
  const qr = useQr(cnyLink + "tv");
  return (
    <div className="cny-scan">
      <div>
        <h1>{tr(cny.title)}</h1>
        {game && <strong><Art name={game.id} />{tr(game.name)}</strong>}
      </div>
      <div>
        {qr ? <div className="cny-qr" role="img" aria-label={tr(cny.scan)} dangerouslySetInnerHTML={{ __html: qr }} /> : <b>changle.ca/cny</b>}
        <p>{tr(cny.scan)}</p>
      </div>
    </div>
  );
});

export function Countdown({ tv = false }: { tv?: boolean }) {
  const { tr } = useStore();
  const { phase, left } = cnyClock(useClock());
  const solo = tv && left <= 10 && left > -10;
  return (
    <>
      <div className="cny-clock">
        {tv && <div className="cny-year"><Cloud />2027 羊年<Cloud /></div>}
        {phase !== "until" ? (
          <div className="cny-greeting" role="status">{tr(cny[phase])}</div>
        ) : solo ? (
          <div className="cny-final" role="timer">{left}</div>
        ) : (
          <>
            <div className="cny-until">{tr(cny.until)}</div>
            <Units season="cny" left={left} />
          </>
        )}
        {tv && <svg className="cny-seal" viewBox="20 34 64 64" aria-hidden="true">
          <circle cx="52" cy="66" r="31" stroke="currentColor" fill="none" />
          <path d={goat} fill="currentColor" fillRule="evenodd" />
        </svg>}
      </div>
      {tv && !solo && <Scan />}
      {solo && phase === "happy" && <Confetti season="cny" />}
    </>
  );
}

export default function CnyTv() {
  useWakeLock(true);
  useEffect(() => {
    document.documentElement.classList.add("tv-mode");
    return () => document.documentElement.classList.remove("tv-mode");
  }, []);
  return (
    <Fit outside={<FullScreen season="cny" />}>
      <main className="cny-tv">
        <div className="tv-head"><Wordmark /></div>
        <Lantern /><Lantern />
        <Countdown tv />
      </main>
    </Fit>
  );
}
