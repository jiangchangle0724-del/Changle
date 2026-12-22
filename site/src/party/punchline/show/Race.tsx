import { Flip } from "gsap/Flip";
import { useLayoutEffect, useRef, useState } from "react";
import { gsap, reduced } from "../../../lib/anim";
import { sfx } from "../../../lib/sfx";
import { cue, countUp, usePassed, usePhaseTimeline } from "./clock";
import { hemOf, roomy, type Box } from "./fit";
import { pic, type StageProps, type Tx } from "./pieces";
import { say } from "./voice";

// Flip is registered here, the one place it is used, so it stays out of the home page's download
gsap.registerPlugin(Flip);

const REORDER_AT = 2.9;

/** After a round: everybody's bar runs from where it stood to where it stands, then they change places. */
export function Race({ v, who, now, sound, voice = false, tx, mode, me, lang, box }: StageProps & { tx: Tx; box: Box }) {
  const root = useRef<HTMLDivElement>(null);
  const tv = mode === "tv";
  const by = (s: Record<string, number>) => v.players.slice().sort((a, b) => (s[b] ?? 0) - (s[a] ?? 0));
  const before = by(v.before);
  const after = by(v.scores);
  const [flipped, setFlipped] = useState(false);
  const moved = usePassed(v.phaseAt + REORDER_AT * 1000, now) || flipped;
  const max = Math.max(1, ...v.players.map((p) => v.scores[p] ?? 0));
  const flip = useRef<ReturnType<typeof Flip.getState> | null>(null);
  const n = v.players.length;

  usePhaseTimeline(
    (tl, q) => {
      tl.fromTo(q(".pn-race-title"), { y: -40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: "back.out(1.8)" }, 0.1);
      q(".pn-lane").forEach((lane, i) => {
        const pid = lane.dataset.pid!;
        const from = v.before[pid] ?? 0;
        const to = v.scores[pid] ?? 0;
        tl.fromTo(lane, { xPercent: -30, autoAlpha: 0 }, { xPercent: 0, autoAlpha: 1, duration: 0.4, ease: "power3.out" }, 0.2 + i * 0.06);
        const bar = lane.querySelector<HTMLElement>(".pn-lane-bar")!;
        tl.fromTo(bar, { width: `${wide(from, max, tv)}%` }, { width: `${wide(to, max, tv)}%`, duration: 1.7, ease: "power2.inOut" }, 0.9);
        countUp(tl, lane.querySelector(".pn-lane-n"), from, to, 0.9, 1.7);
      });
      for (let i = 0; i < 11; i++) cue(tl, sound, 0.95 + i * 0.15, () => sfx.count());
      tl.call(
        () => {
          if (root.current && !reduced()) flip.current = Flip.getState(root.current.querySelectorAll(".pn-lane"));
          setFlipped(true);
        },
        [],
        REORDER_AT,
      );
      cue(tl, sound, REORDER_AT, () => sfx.whoosh(0.4));
      cue(tl, sound, REORDER_AT + 0.6, () => sfx.crown());
      if ((v.scores[after[0]] ?? 0) > (v.scores[after[1]] ?? 0)) cue(tl, voice, REORDER_AT + 0.7, () => say(tx(`${who(after[0]).name} 领先`, `${who(after[0]).name} is in the lead`), lang));
      tl.fromTo(q(".pn-race-next"), { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.5 }, REORDER_AT + 1);
    },
    root,
    v.phaseAt,
    now,
    [v.phaseAt, box.ready],
  );
  useLayoutEffect(() => {
    if (!flip.current || !root.current) return;
    Flip.from(flip.current, { duration: 0.8, ease: "power3.inOut", targets: root.current.querySelectorAll(".pn-lane") });
    flip.current = null;
  }, [moved]);

  const order = moved ? after : before;
  // a lane each, as tall as the room between the bars allows; with little of it, only the lanes
  const top = box.top + hemOf(box);
  const room = box.bottom - top;
  const bare = !tv && room < 320;
  const lane = tv ? Math.min(100, Math.floor(546 / n - 12)) : Math.round(Math.min(roomy(box) ? 84 : 60, Math.max(19, (room - (bare ? 12 : 116)) / n - 8)));
  const face = tv ? lane - 4 : lane - 3;
  return (
    <div className={`pn-race ${bare ? "is-bare" : ""}`} ref={root} style={{ paddingTop: tv ? 172 : top, paddingBottom: tv ? 24 : box.h - box.bottom, ["--lane" as string]: `${lane}px` } as React.CSSProperties}>
      <h2 className="pn-race-title">{tx(`第 ${v.round} 轮打完`, `After round ${v.round}`)}</h2>
      <ol className="pn-lanes">
        {order.map((pid) => {
          const lead = moved && (v.scores[pid] ?? 0) > 0 && (v.scores[pid] ?? 0) === (v.scores[after[0]] ?? 0);
          return (
            <li key={pid} className={`pn-lane ${pid === me ? "is-me" : ""} ${lead ? "is-lead" : ""}`} data-pid={pid} style={{ ["--c" as string]: who(pid).color } as React.CSSProperties}>
              <span className="pn-lane-bar" style={{ width: `${wide(v.scores[pid] ?? 0, max, tv)}%` }}>
                <b className="pn-lane-n tabular">{v.scores[pid] ?? 0}</b>
                <span className="pn-lane-face">
                  {who(pid).face(face)}
                  {lead && <img className="pn-crown" src={pic("crown")} alt="" width={240} height={200} draggable={false} />}
                </span>
              </span>
              <span className="pn-lane-name">{pid === me ? tx("你", "You") : who(pid).name}</span>
            </li>
          );
        })}
      </ol>
      <p className="pn-race-next">{v.round + 1 >= v.rounds ? tx("最后一轮：所有人答同一题，每人选三个", "Next, the last word: one prompt for everyone, three picks each") : tx("下一轮，分数翻倍", "Next round, everything counts double")}</p>
    </div>
  );
}

/** How long a bar is, in % of its lane: the last place still has a stump to stand on, and the first leaves room for its name. */
const wide = (n: number, max: number, tv: boolean) => (tv ? 24 + (n / max) * 52 : 26 + (n / max) * 38);
