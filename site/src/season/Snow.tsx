import type { CSSProperties, ReactNode } from "react";
import "./snow.css";

/**
 * Snow over the home page's table, the week of Christmas (home/Hero.tsx). A few large flakes close by and out of
 * focus, the rest small and further away. The browser moves them by itself: nothing here runs while they fall.
 */
const FLAKES = Array.from({ length: 38 }, (_, i) => {
  // (the same snowfall every time, spread by the golden angle so that no two fall as a pair)
  const at = (i * 0.618034) % 1;
  const near = i % 7 === 0;
  const size = near ? 20 + (i % 4) * 4 : 6 + (i % 5) * 1.5;
  const long = near ? 7 + (i % 3) : 10 + ((i * 7) % 9);
  return {
    "--x": `${(at * 104 - 2).toFixed(1)}%`,
    "--size": `${size}px`,
    "--faint": near ? 0.4 : 0.7 + (i % 4) / 10,
    "--long": `${long}s`,
    // (halfway through its fall from the start: it was snowing before you came)
    "--from": `${(-long * ((i * 0.381966) % 1)).toFixed(1)}s`,
    "--sway": `${i % 2 ? "" : "-"}${10 + ((i * 3) % 5) * 5}px`,
    "--swing": `${2.6 + (i % 4) * 0.7}s`,
  } as CSSProperties;
});

export default function Snow(): ReactNode {
  return (
    <div className="snow" aria-hidden="true">
      {FLAKES.map((style, i) => (
        <i key={i} style={style}>
          <b />
        </i>
      ))}
    </div>
  );
}
