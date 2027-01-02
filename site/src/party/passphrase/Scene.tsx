import { useLayoutEffect, useRef } from "react";
import { reduced } from "../../lib/motion";
import type { Team } from "../../shared/passphrase/rules";
import { isEve } from "./eve";
import { streakSays, teamName, wideInk } from "./say";
import { agentOf, art, LINES, operation, type Line } from "./who";
import "./scene.css";

/**
 * The night round the building: a sky that keeps still, and rain on it. Behind everything, and nothing to press. `house`:
 * the building stands in front of most of it (the big screen), and it rains only where it can be seen, beside it and over
 * the roof: a layer as large as a television, moving, is the dearest thing on the page.
 */
export function Night({ night, house }: { night?: boolean; house?: boolean }) {
  const rain = (
    <>
      <i className="psp-rain" />
      <i className="psp-rain is-near" />
    </>
  );
  // (the night the year turns it is dry, and what comes down is gold)
  return (
    <div className="psp-night" data-night={night || undefined} data-house={house || undefined} data-eve={isEve() || undefined} aria-hidden="true">
      <i className="psp-sky" />
      <span className="psp-rains">{rain}</span>
      {house && <span className="psp-rains is-roof">{rain}</span>}
    </div>
  );
}

/** A searchlight in the colour of the team that is up now, once across the building. */
export const Beam = ({ team }: { team: Team }) => <i className="psp-beam" data-team={team} aria-hidden="true" />;

/** What somebody says at their window: above it, or below it on the two top floors, and never past the edge of the building. */
export function Bubble({ i, line, zh }: { i: number; line: Line; zh: boolean }) {
  const col = i % 5;
  const row = Math.floor(i / 5);
  return (
    <p className="psp-bubble" data-low={row < 2 || undefined} data-side={col < 2 ? "start" : col > 2 ? "end" : "mid"} data-from={/^(agent|wrong)/.exec(line)?.[1]} style={{ "--col": col, "--floor": row } as React.CSSProperties} aria-hidden="true">
      <span>{LINES[line][zh ? "zh" : "en"]}</span>
    </p>
  );
}

/**
 * An agent who has been found is out of the window, on a parachute in the team's colours, down to the team's van
 * (Parts.tsx, Score). It is drawn over the building and flies to wherever the van is on this screen.
 */
export function Flight({ i, team }: { i: number; team: Team }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const board = el?.closest<HTMLElement>(".psp-board");
    const van = board?.parentElement?.querySelector<HTMLElement>(`.psp-side[data-team="${team}"]`);
    const card = board?.querySelectorAll<HTMLElement>(".psp-card")[i];
    if (!el || !board || !van || !card || !el.animate || reduced()) return;
    const b = board.getBoundingClientRect();
    // (the big screen's canvas is scaled as a whole)
    const k = b.width / board.offsetWidth || 1;
    const at = (r: DOMRect, x: number, y: number) => [(r.left + r.width * x - b.left) / k, (r.top + r.height * y - b.top) / k];
    const [x0, y0] = at(card.getBoundingClientRect(), 0.5, 0.45);
    const [x1, y1] = at((van.querySelector(".psp-van") ?? van).getBoundingClientRect(), 0.5, 0.35);
    const s = card.offsetWidth / 110;
    const p = (x: number, y: number, size: number, turn: number) => `translate3d(${x}px, ${y}px, 0) scale(${size * s}) rotate(${turn}deg)`;
    const mid = (f: number) => x0 + (x1 - x0) * f;
    const fall = (f: number) => y0 + (y1 - y0) * f;
    const move = el.animate(
      [
        { transform: p(x0, y0, 0.7, 0), opacity: 1, easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
        { transform: p(mid(0.06), y0 - 46 * s, 1.1, -9), opacity: 1, offset: 0.2, easing: "ease-in-out" },
        { transform: p(mid(0.36), fall(0.22), 1.05, 8), opacity: 1, offset: 0.48, easing: "ease-in-out" },
        { transform: p(mid(0.74), fall(0.62), 0.9, -7), opacity: 1, offset: 0.76, easing: "ease-in" },
        { transform: p(x1, y1, 0.5, 0), opacity: 1, offset: 0.97 },
        { transform: p(x1, y1, 0.3, 0), opacity: 0 },
      ],
      { duration: 1700, fill: "both" },
    );
    const hop = van.animate([{ transform: "none" }, { transform: "translateY(3px) scale(1.02, 0.96)", offset: 0.35 }, { transform: "translateY(-3px)", offset: 0.65 }, { transform: "none" }], { duration: 420, delay: 1620 });
    return () => {
      move.cancel();
      hop.cancel();
    };
  }, [i, team]);
  return (
    <span className="psp-flight" ref={ref} aria-hidden="true">
      <img className="psp-chute" src={art(`chute-${team}`)} alt="" width={320} height={320} />
      <img className="psp-jumper" src={art(`${team}${agentOf(i)}`)} alt="" width={288} height={288} />
    </span>
  );
}

/** Two, three, four of them in one go: shouted over the building, clear of the window everybody is looking at. */
export const Streak = ({ n, i, team, zh }: { n: number; i: number; team: Team; zh: boolean }) => (
  <p className="psp-streak" data-team={team} data-n={Math.min(n, 5)} data-low={i < 10 || undefined} aria-hidden="true">
    <strong style={{ "--w": wideInk(streakSays(n, zh)).toFixed(2) } as React.CSSProperties}>{streakSays(n, zh)}</strong>
  </p>
);

/** As the lights come on: what tonight's operation is called, and who starts. `top`, `says`: other words over and under it. `stays`: until it is told otherwise. */
export function Title({ words, first, night, coop, zh, top, says, stays }: { words: readonly string[]; first?: Team; night?: boolean; coop?: boolean; zh: boolean; top?: string; says?: string; stays?: boolean }) {
  const name = operation(words, night)[zh ? "zh" : "en"];
  return (
    <div className="psp-title" data-team={first} data-stays={stays || undefined} aria-hidden="true">
      <small>{top ?? (isEve() ? (zh ? "跨年行动" : "New Year operation") : zh ? "行动代号" : "Operation")}</small>
      <strong style={{ "--w": Math.max(...(zh ? [name] : name.split(" ")).map(wideInk)).toFixed(2) } as React.CSSProperties}>
        {(zh ? [...name] : name.split(" ")).map((c, k) => (
          <i key={k} style={{ "--k": k } as React.CSSProperties}>
            {c}
          </i>
        ))}
      </strong>
      {first && <span>{says ?? (coop ? (zh ? "全员一队" : "All on one team") : zh ? `${teamName(first, true)}先手` : `${teamName(first, false)} starts`)}</span>}
    </div>
  );
}
