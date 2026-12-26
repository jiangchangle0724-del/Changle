import type { CSSProperties, ReactNode } from "react";
import { useStore } from "../store";
import { useOnceToday } from "./today";
import "./snow.css";
import "./petals.css";

/*
 * The Lunar New Year over the table: plum petals coming down. The first time the front page is opened of a day a red 福
 * comes down with them, stops over the table and turns on its head, as people hang it on their doors: 福倒了, "it's
 * upside down", is said just as 福到了, "luck has come". The browser moves all of it: nothing here runs while it falls.
 */
// (spread by the golden angle, as the snow is: the same every time, and no two fall as a pair)
const PETALS = Array.from({ length: 20 }, (_, i) => {
  const at = (i * 0.618034) % 1;
  const near = i % 5 === 0;
  const long = near ? 9 + (i % 3) : 12 + ((i * 7) % 8);
  return {
    "--x": `${(at * 104 - 2).toFixed(1)}%`,
    "--size": `${near ? 27 : 15 + (i % 4) * 2}px`,
    // (which of the six in the picture)
    "--k": i % 6,
    "--long": `${long}s`,
    "--from": `${(-long * ((i * 0.381966) % 1)).toFixed(1)}s`,
    "--sway": `${i % 2 ? "" : "-"}${16 + ((i * 3) % 5) * 7}px`,
    "--swing": `${2.6 + (i % 4) * 0.7}s`,
    "--axis": `${(0.3 + ((i * 0.37) % 0.6)).toFixed(2)} ${(0.9 - ((i * 0.23) % 0.5)).toFixed(2)} 0.5`,
    "--flip": `${3 + ((i * 5) % 7) * 0.5}s`,
  } as CSSProperties;
});
/** flecks of gold leaf that come off it as it turns: which way, how far */
const FLECKS = Array.from({ length: 18 }, (_, i) => ({ "--way": `${(i * 137.5) % 360}deg`, "--far": `${62 + ((i * 31) % 48)}%`, "--w": `${4 + (i % 4) * 1.5}px` }) as CSSProperties);

/** how long 福 is there, ms (petals.css) */
const PASSING = 7000;

function Luck() {
  const { lang } = useStore();
  if (!useOnceToday("changle:cny", PASSING)) return null;
  return (
    <div className="luck-comes" aria-hidden="true">
      <span>
        {FLECKS.map((style, i) => (
          <i key={i} style={style} />
        ))}
        <img src="/art/cny/v1/fu.webp" alt="" width={480} height={480} draggable={false} />
      </span>
      <b>{lang === "zh" ? "福到了" : "Luck has landed"}</b>
    </div>
  );
}

export default function Petals({ home }: { home?: boolean }): ReactNode {
  return (
    <>
      <div className="snow petals" aria-hidden="true">
        {PETALS.map((style, i) => (
          <i key={i} style={style}>
            <b />
          </i>
        ))}
      </div>
      {home && <Luck />}
    </>
  );
}
