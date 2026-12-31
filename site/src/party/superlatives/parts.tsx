import { useEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from "react";
import type { T } from "../../i18n";
import { AV_COLORS } from "../../lib/people";
import { haptic, sfx } from "../../lib/sfx";
import { flavorOf } from "./flavor";
import type { LastTitle, Won } from "./last";
import type { Mood } from "./art";
import { Doll, widthOf, type Star } from "./night/Cast";
import { Finale } from "./night/Finale";
import { useRoom } from "./night/room";
import { Sign } from "./night/Sign";
import { paperFor, usePaper } from "./night/Theatre";
import { play } from "./sounds";
import { Winner, type WinnerHandle, type WinnerStar } from "./night/Winner";
import { Called } from "./night/Words";

/** The button that sends the winners their sip (or whatever this table does): by name, or how many they are (more than two, or two long names). */
export function payLine(names: string, n: number, zh: boolean, custom: boolean): string {
  if (n > 2 || (n > 1 && widthOf(names) > 20)) return zh ? `${n > 2 ? `${n} ` : "两"}个人一起${custom ? "受罚" : "喝"}` : `${n > 2 ? `All ${n}` : "Both"} ${custom ? "pay up" : "drink"}`;
  return zh ? `${names} ${custom ? "受罚" : "喝一口"}` : `${names}, ${custom ? "pay up" : "drink"}`;
}

/** 偷偷问, on to the next title: whoever was named asks it (by name, unless that is too long for a button with others beside it). */
export function askLine(name: string, zh: boolean, you = false): string {
  if (you) return zh ? "下一题，你来问" : "Next: you ask";
  if (widthOf(name) > 9) return zh ? "下一题" : "Next title";
  return zh ? `下一题，${name} 来问` : `Next: ${name} asks`;
}

/** The winner on the podium with the house in front (`children`), and paper over all of it as they land. */
export function WinScene({ winners, names, title, handle, said, again, quiet, children }: { winners: WinnerStar[]; names: string; title: string; handle: RefObject<WinnerHandle | null>; said?: ReactNode; again?: string; quiet?: boolean; children?: ReactNode }) {
  const paper = usePaper();
  const rain = () => {
    const colors = paperFor(AV_COLORS[winners[0]?.color ?? 0]);
    paper({ count: 80, x: 0, y: 0.72, spread: 34, power: 25, angle: -66, colors });
    paper({ count: 80, x: 1, y: 0.72, spread: 34, power: 25, angle: -114, colors });
  };
  return (
    <>
      <Winner ref={handle} stars={winners} names={names} title={title} said={said} again={again} quiet={quiet} onLand={rain} />
      {children}
    </>
  );
}

/** Under the winner: what the vote said beyond the name, the count, who else was in it; or else the floor is theirs. */
export function Said({ zh, winners, counts, voted, streak, name, plain = true }: { /** nothing to say about the vote: the floor is theirs (not when something else is asked of them) */ plain?: boolean; zh: boolean; winners: string[]; counts: Record<string, number>; voted: string[]; streak: number; name: (id: string) => string }) {
  const f = flavorOf({ winners, counts, voted, streak, name });
  const n = counts[winners[0]];
  // (every vote but the winner's own, and "Jay 1" beside "unanimous" reads as a mistake)
  const others = f?.kind === "unanimous" ? [] : Object.entries(counts).filter(([id]) => !winners.includes(id)).sort((a, b) => b[1] - a[1]);
  return (
    <>
      {f && <span className={`aw-flavor is-${f.kind}`}>{zh ? f.text.zh : f.text.en}</span>}
      {!!n && <span>{zh ? `${n} 票` : `${n} vote${n > 1 ? "s" : ""}`}</span>}
      {others.length > 0 && <span className="is-quiet">{others.slice(0, 4).map(([id, k]) => `${name(id)} ${k}`).join(" · ")}</span>}
      {plain && !f && !n && <span>{zh ? "请发表获奖感言" : "Acceptance speech, please"}</span>}
    </>
  );
}

/** AI 写你们的奖: the table had them, and nobody else */
export const hitBy = (winners: string[], about: string | null | undefined) => winners.length === 1 && winners[0] === about;
/** AI 写你们的奖: who it was really about, in place of what the vote said (`you`: on their own phone). */
export function Told({ zh, name, hit, you = false }: { zh: boolean; name: string; hit: boolean; you?: boolean }) {
  const says = hit ? (zh ? `写的就是${you ? "你" : " TA"}，全场认出来了` : `Yes, it was about ${you ? "you" : "them"}!`) : zh ? `其实写的是${you ? "你" : ` ${name}`}！` : `It was about ${you ? "you" : name}!`;
  return <span className="aw-flavor is-told">{says}</span>;
}

/** Who it was about is out: a hit on the drums for whoever is caught, or the house for a table that knew. */
export function tellTitle(hit: boolean, quiet = false) {
  if (!quiet) hit ? sfx.cheer() : play("point");
  haptic(hit ? [12, 40, 12] : [30, 40, 90]);
}

/** Who drinks for an award: whoever the table gave it to, and whoever it was really about. */
export const drinksFor = (winners: string[], about: string | null | undefined) => (about && !winners.includes(about) ? [...winners, about] : winners);

/** A name as large as the screen takes: a long one is set smaller, never cut. */
export function BigName({ children }: { children: string }) {
  return (
    <h2 className="aw-pass-name" style={{ "--wide": widthOf(children) } as CSSProperties}>
      <Called>{children}</Called>
    </h2>
  );
}

/** 偷偷问: whose turn it is to squirm. */
export function Named({ star, name, lead, line, mood }: { star: Star; name: string; lead: string; line?: string; mood?: Mood }) {
  const root = useRef<HTMLDivElement>(null);
  useRoom(root, { least: 0.6, keep: [".aw-doll", 60], whole: true, again: `${lead} ${name} ${line}` });
  return (
    <div className="aw-named" ref={root}>
      <p className="aw-pass-lead">{lead}</p>
      <BigName>{name}</BigName>
      <Doll star={star} mood={mood} />
      {line && <p className="aw-ask">{line}</p>}
    </div>
  );
}

/** The group photo, with a sign over it. */
export function FinaleScene({ people, last, awards, best, tr, zh, onPick, quiet }: { people: Star[]; last: Record<string, LastTitle>; awards: Record<string, Won[]>; best: string[]; tr: (t: T) => string; zh: boolean; onPick?: (id: string) => void; quiet?: boolean }) {
  const paper = usePaper();
  useEffect(() => {
    const t = window.setTimeout(() => {
      const colors = paperFor(AV_COLORS[0]);
      paper({ count: 90, x: 0, y: 0.75, spread: 34, power: 26, angle: -66, colors });
      paper({ count: 90, x: 1, y: 0.75, spread: 34, power: 26, angle: -114, colors });
    }, 1900);
    return () => window.clearTimeout(t);
  }, [paper]);
  return (
    <>
      <Sign className="is-small is-line" main={zh ? "今晚的称号" : "Tonight's Titles"} />
      <Finale people={people} titles={last} awards={awards} best={best} tr={tr} onPick={onPick} quiet={quiet} label={zh ? "每个人今晚的称号" : "Everyone's title tonight"} />
    </>
  );
}
