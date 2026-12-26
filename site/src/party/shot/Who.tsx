/** 追着镜头跑: who does what, said and shown (the words are in say.ts). One phone, a table's phones and the big screen all use these. */
import type { ReactNode } from "react";
import { jointsOf } from "../freeze/poses";
import { firstJob, squadGel, squadName } from "./say";
import { shapeOf } from "./shape";

/** the demo's two: arms that read at a glance, and stay inside the phone */
const [STRONG, CAT] = [5, 10];
function Figure({ pose }: { pose: number }) {
  const j = jointsOf(shapeOf(pose)!);
  return (
    <g className="sh-demo-fig">
      {j.lines.map((l, i) => (
        <polyline key={i} points={l.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")} />
      ))}
      <circle cx={j.head[0]} cy={j.head[1]} r="9" />
    </g>
  );
}
function Tag({ at, y, w, children }: { at: 1 | 2 | 3; y: number; w: number; children: string }) {
  return (
    <g className="sh-demo-tag" data-at={at} data-out={(at === 2 && y > 40) || undefined}>
      <rect x={-w / 2} y={y - 13} width={w} height="26" rx="13" />
      <text y={y}>{children}</text>
    </g>
  );
}
/**
 * A turn without a word: two hands of the other side carry a phone about, the squad keeps up in its poses, and three
 * pictures are taken. In the first both are in it, in the second one was too slow, in the third everybody is.
 */
export function Demo({ up, by, zh }: { up: string; by: string; zh: boolean }) {
  return (
    <svg
      className="sh-demo"
      viewBox="0 8 360 176"
      role="img"
      aria-label={zh ? "对手拿着手机走，两个人摆着动作跟着跑，没跟上的那个没拍到" : "The other side carries the phone about. Two people in poses run after it, and the slow one isn't in the photo"}
      style={{ ["--sh" as string]: up, ["--by" as string]: by }}
    >
      <ellipse className="sh-demo-floor" cx="180" cy="166" rx="172" ry="14" />
      <g className="sh-demo-one" data-who="a">
        <g transform="translate(95 62) scale(.9)">
          <Figure pose={STRONG} />
        </g>
        <g transform="translate(140 0)">
          <Tag at={1} y={24} w={44}>+2</Tag>
          <Tag at={2} y={24} w={44}>+2</Tag>
        </g>
      </g>
      <g className="sh-demo-one" data-who="b">
        <g transform="translate(175 62) scale(.9)">
          <Figure pose={CAT} />
        </g>
        <g transform="translate(220 0)">
          <Tag at={1} y={24} w={44}>+2</Tag>
          <Tag at={2} y={56} w={zh ? 78 : 86}>{zh ? "没拍到 0" : "missed 0"}</Tag>
        </g>
      </g>
      <g className="sh-demo-phone">
        <rect className="sh-demo-flash" x="96" y="42" width="168" height="128" rx="16" />
        <path className="sh-demo-arm" d="M97 126 L104 166 L146 200 M263 126 L256 166 L214 200" />
        <rect className="sh-demo-case" x="96" y="42" width="168" height="128" rx="16" />
        <circle className="sh-demo-lens" cx="180" cy="52" r="4" />
        <circle className="sh-demo-hand" cx="97" cy="126" r="11" />
        <circle className="sh-demo-hand" cx="263" cy="126" r="11" />
        <g transform="translate(180 0)">
          <Tag at={3} y={24} w={zh ? 104 : 92}>{zh ? "全队都对 +3" : "all in +3"}</Tag>
        </g>
      </g>
    </svg>
  );
}

/** Before the first turn: each squad, who is in it, and its three jobs. `who`: how its people are shown here. */
export function Roles({ squads, still, zh, who }: { squads: readonly (readonly string[])[]; still: boolean; zh: boolean; who: (squad: readonly string[]) => ReactNode }) {
  return (
    <div className="sh-squads">
      {squads.map((s, i) => {
        const job = firstJob(i, still, zh);
        return (
          <section key={i} style={{ ["--sh" as string]: squadGel(i) }}>
            <h3>
              {squadName(i, zh)} <i>{job.title}</i>
            </h3>
            {who(s)}
            <ol className="sh-do">
              {job.does.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

/** What each side does right now, a line each. */
export function Jobs({ jobs }: { jobs: readonly { who: string; gel: string; does: string }[] }) {
  return (
    <ul className="sh-jobs">
      {jobs.map((j) => (
        <li key={j.who} style={{ ["--sh" as string]: j.gel }}>
          <b>{j.who}</b>
          <span>{j.does}</span>
        </li>
      ))}
    </ul>
  );
}
/** One, two, three. */
export function Steps({ lines, gel }: { lines: readonly string[]; gel: string }) {
  return (
    <ol className="sh-steps" style={{ ["--sh" as string]: gel }}>
      {lines.map((l) => (
        <li key={l}>{l}</li>
      ))}
    </ol>
  );
}
