import { Hand, Play as PlayIcon, RotateCcw, SkipForward } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { themeOf, type OurTheme } from "../../data/ourThemes";
import { REC } from "../../data/records";
import { useKeepProgress } from "../../games/Resume";
import { haptic, sfx } from "../../lib/sfx";
import { OURS_LEAST } from "../../shared/ours";
import { useStore } from "../../store";
import { Buddy, useFigures, useLooks } from "./Buzzers";
import { needleDrop, sleeveSlide } from "./deckSound";
import { boxOf, type From } from "./flight";
import type { Found } from "./find";
import type { Dressed, Look } from "./looks";
import { Picker } from "./Pick";
import { ScoreDisc, type Cut } from "./ScoreDisc";
import { TuneAction } from "./ShellActions";
import "./gather.css";

export type Put = { pid: string; found: Found };
export type GatherKept = { put: Put[]; turn: number };

/** everyone's stretch of the record so far, in their colours, and the places still empty */
export function cutsFrom(colors: (string | undefined)[], all: number): Cut[] {
  return Array.from({ length: Math.max(all, colors.length) }, (_, i) => (colors[i] ? { pts: 3, colors: [colors[i]!] } : { pts: 0, colors: [] }));
}

/** The record so far, a stretch of its groove for every song that has gone in. */
export function OurDisc({ cuts, n, of, zh, discRef, children }: { cuts: Cut[]; n: number; of: number; zh: boolean; discRef?: RefObject<HTMLDivElement | null>; children?: ReactNode }) {
  return (
    <div className="ga-disc" ref={discRef}>
      <ScoreDisc cuts={cuts} gel={REC.ours.gel} deep={REC.ours.deep}>
        <strong className="tabular">{n}</strong>
        <small className="tabular">{zh ? `共 ${of} 首` : `of ${of}`}</small>
      </ScoreDisc>
      {children}
    </div>
  );
}

/**
 * 一人一首 on one phone: it goes round, and everyone sneaks a song in. Whose turn it is, a screen nobody else
 * looks at, on to the next; then it lies down in the middle of the table and the record they've made goes on.
 */
export function Gather({ people, theme, each, saved, keepWith, onTurn, onDone }: { people: (Dressed & { name: string })[]; theme: OurTheme; each: number; saved: GatherKept | null; keepWith: (k: GatherKept) => unknown; onTurn: (turn: number) => void; onDone: (put: Put[], from: From) => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const looks = useLooks(people);
  useFigures(looks);
  const [put, setPut] = useState<Put[]>(saved?.put ?? []);
  const [turn, setTurn] = useState(saved?.turn ?? 0);
  /** it's in their hands: the screen only they look at */
  const [open, setOpen] = useState(false);
  const disc = useRef<HTMLDivElement>(null);
  useKeepProgress(keepWith({ put, turn }), true);
  useEffect(() => onTurn(turn), [turn, onTurn]);

  const has = (pid: string, list = put) => list.filter((p) => p.pid === pid);
  const who = people[turn];
  const songs = new Set(put.map((p) => p.found.id)).size;
  const cuts = cutsFrom(
    put.map((p) => looks.get(p.pid)?.color),
    people.length * each,
  );
  /** the next one along who still has a song to give */
  const after = (from: number, list: Put[]) => {
    for (let i = from; i < people.length; i++) if (has(people[i].id, list).length < each) return i;
    return people.length;
  };
  const pass = (list = put) => {
    setOpen(false);
    setTurn(after(turn + 1, list));
  };
  const add = (found: Found) => {
    const list = [...put, { pid: who.id, found }];
    setPut(list);
    sleeveSlide();
    if (has(who.id, list).length >= each) pass(list);
  };

  if (who && open) {
    const mine = has(who.id);
    return (
      <Picker
        key={`${who.id}-${mine.length}`}
        ask={
          <>
            <Buddy look={looks.get(who.id)!} className="pk-me" />
            <span>
              {themeOf(theme, null, zh)}
              {each > 1 && <em className="tabular">{zh ? `第 ${mine.length + 1} 首，共 ${each} 首` : `${mine.length + 1} of ${each}`}</em>}
            </span>
          </>
        }
        theme={theme}
        taken={mine.map((m) => m.found.id)}
        onPut={add}
        Act={TuneAction}
        other={
          <button type="button" className="btn btn-ghost btn-lg btn-block" onClick={() => pass()}>
            <SkipForward size={18} aria-hidden="true" />
            {mine.length ? (zh ? "就这些" : "That's all") : zh ? "跳过我" : "Skip me"}
          </button>
        }
      />
    );
  }

  if (who)
    return (
      <Turn key={turn} zh={zh} theme={theme} name={who.name} look={looks.get(who.id)!} first={!put.length && turn === 0}>
        <OurDisc cuts={cuts} n={put.length} of={people.length * each} zh={zh} discRef={disc}>
          <Buddy look={looks.get(who.id)!} mood="up" className="ga-next" />
        </OurDisc>
        <TuneAction>
          <button
            type="button"
            className="btn btn-primary btn-lg btn-block"
            onClick={() => {
              sfx.tick(0.9);
              haptic(10);
              setOpen(true);
            }}
          >
            <Hand size={19} aria-hidden="true" />
            {zh ? `我是 ${who.name}` : `I'm ${who.name}`}
          </button>
        </TuneAction>
      </Turn>
    );

  const enough = songs >= OURS_LEAST;
  return (
    <div className="ga is-ready">
      <h2 className="ga-ask">{enough ? (zh ? `收齐了，${songs} 首` : `${songs} songs are in`) : zh ? `才 ${songs} 首，凑够 ${OURS_LEAST} 首才能放` : `${songs} so far. It takes ${OURS_LEAST}`}</h2>
      <OurDisc cuts={cuts} n={put.length} of={people.length * each} zh={zh} discRef={disc} />
      <Rules zh={zh} />
      {people.some((p) => has(p.id).length < each) && (
        <TuneAction>
          <button type="button" className={`btn btn-lg btn-block ${enough ? "btn-ghost" : "btn-primary"}`} onClick={() => setTurn(after(0, put))}>
            <RotateCcw size={18} aria-hidden="true" />
            {zh ? "再传一圈" : "Round again"}
          </button>
        </TuneAction>
      )}
      {enough && (
        <TuneAction>
          <button
            type="button"
            className="btn btn-primary btn-lg btn-block"
            onClick={() => {
              needleDrop();
              onDone(put, { deck: null, disc: boxOf(disc.current) });
            }}
          >
            <PlayIcon size={18} aria-hidden="true" />
            {zh ? "开始放" : "Play it"}
          </button>
        </TuneAction>
      )}
    </div>
  );
}

/** Whose hands it goes to next. */
function Turn({ zh, theme, name, look, first, children }: { zh: boolean; theme: OurTheme; name: string; look: Look; first: boolean; children: ReactNode }) {
  return (
    <div className="ga" style={{ ["--tc" as string]: look.color } as CSSProperties}>
      <p className="ga-lead">{first ? (zh ? "手机传一圈，每人偷偷放一首" : "Pass the phone. Everyone sneaks one in") : zh ? "这轮放的是" : "This round"}</p>
      <h2 className="ga-ask">{zh ? theme.zh : themeOf(theme, null, false)}</h2>
      {children}
      <p className="ga-hand">
        <small>{zh ? "手机交给" : "Pass the phone to"}</small>
        <strong>{name}</strong>
      </p>
    </div>
  );
}

/** What's different about this record, said once it's made: three short lines. */
export function Rules({ zh, net = false }: { zh: boolean; net?: boolean }) {
  return (
    <ol className="ga-rules">
      <li>{zh ? (net ? "歌响了，选出对的歌名" : "手机放桌子中间，听出来就拍自己的团子") : net ? "When it plays, pick the right title" : "Phone in the middle. Know it? Slap your own dumpling"}</li>
      <li>{zh ? "自己放的那首别出声，装作没听过" : "Your own song: keep a straight face"}</li>
      <li>{zh ? (net ? "再猜这首是谁放的，猜中加一分" : "谁答对，谁来猜这首是谁放的") : net ? "Then guess whose it was: a point if you're right" : "Whoever gets it guesses whose it was"}</li>
    </ol>
  );
}
