import { fill } from "../i18n";
import { useStore } from "../store";
import { nye } from "./nyeText";

/** What the clock says of the year to come, or of the one that has just begun. */
export function newYear(now: Date) {
  const happy = now.getMonth() === 0 && now.getDate() === 1;
  const year = now.getFullYear() + (happy ? 0 : 1);
  /** whole seconds until it (after midnight: since then, below zero) */
  const left = Math.ceil((new Date(year, 0, 1).getTime() - now.getTime()) / 1000);
  return { happy, year, left };
}

/** (each digit has a place of its own, so nothing beside it moves when it changes) */
const Digits = ({ n }: { n: number }) => (
  <>
    {String(n).padStart(2, "0").split("").map((d, i) => (
      <span className="nye-digit" key={`${i}${d}`}>{d}</span>
    ))}
  </>
);

/**
 * How long still: the days large while there are any, the hours on the day itself, the last ten seconds one at a time.
 * `done`: it has come, and what stands there now. (The Lunar New Year's page has the same: Cny.tsx.)
 */
export function Clock({ left, until, done }: { left: number; until: string; done?: { big: string; line: string } }) {
  const { tr } = useStore();
  if (done)
    return (
      <div className="nye-clock is-happy">
        <strong className="nye-gold nye-year">{done.big}</strong>
        <p className="nye-until">{done.line}</p>
      </div>
    );
  if (left <= 10) return <div className="nye-clock is-final" role="timer"><strong className="nye-gold nye-final" key={left}>{left}</strong></div>;
  const days = Math.floor(left / 86400);
  const [h, m, s] = [Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60];
  return (
    <div className="nye-clock" role="timer" data-near={!days || undefined}>
      <p className="nye-until">{until}</p>
      {days > 0 && (
        <p className="nye-days">
          <b className="nye-gold">{days}</b>
          <span>{tr(days === 1 ? nye.oneDay : nye.days)}</span>
        </p>
      )}
      <p className={`nye-hms${days ? "" : " nye-gold"}`}>
        <Digits n={h} />
        <i>:</i>
        <Digits n={m} />
        <i>:</i>
        <Digits n={s} />
      </p>
    </div>
  );
}

export function Countdown({ happy, year, left }: ReturnType<typeof newYear>) {
  const { tr } = useStore();
  return <Clock left={left} until={fill(tr(nye.until), { year })} done={happy ? { big: String(year), line: tr(nye.happyNewYear) } : undefined} />;
}
