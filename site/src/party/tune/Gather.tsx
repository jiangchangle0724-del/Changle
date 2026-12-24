import { Check, Hand, PenLine, Play as PlayIcon, RotateCcw, SkipForward } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { OurTheme } from "../../data/ourThemes";
import { useKeepProgress } from "../../games/Resume";
import { seatNumber } from "../../lib/people";
import { remember } from "../../lib/regulars";
import { LONGEST, renamed } from "../../lib/roster";
import { haptic, sfx } from "../../lib/sfx";
import { differentOf, OURS_SONGS } from "../../shared/ours";
import { useStore } from "../../store";
import { Buddy, useFigures, useLooks } from "./Buzzers";
import { needleDrop, sleeveSlide } from "./deckSound";
import { boxOf, type From } from "./flight";
import type { Found } from "./find";
import type { Dressed, Look } from "./looks";
import { cutsFrom, OurDisc } from "./OurDisc";
import { Picker } from "./Pick";
import { Question } from "./Question";
import { TuneAction } from "./ShellActions";
import "./gather.css";

export type Put = { pid: string; found: Found };
export type GatherKept = { put: Put[]; turn: number };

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
  const songs = differentOf(put.map((p) => p.found));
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
              <Question theme={theme} of={null} zh={zh} />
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
      <Turn key={turn} zh={zh} theme={theme} who={who} look={looks.get(who.id)!} first={!put.length && turn === 0}>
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

  const enough = songs >= OURS_SONGS;
  const short = people.some((p) => has(p.id).length < each);
  return (
    <div className="ga is-ready">
      <h2 className="ga-ask">{enough ? (zh ? `收齐了，${songs} 首` : `${songs} songs are in`) : put.length > 1 ? (zh ? "你们放的是同一首！" : "You all picked the same song!") : zh ? "歌还不够，再传一圈" : "Not enough songs yet"}</h2>
      <OurDisc cuts={cuts} n={put.length} of={people.length * each} zh={zh} discRef={disc} />
      <Rules zh={zh} />
      {(short || !enough) && (
        <TuneAction>
          <button
            type="button"
            className={`btn btn-lg btn-block ${enough ? "btn-ghost" : "btn-primary"}`}
            onClick={() => {
              // (all in, and all the same: from the start)
              if (!short) setPut([]);
              setTurn(short ? after(0, put) : 0);
            }}
          >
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
function Turn({ zh, theme, who, look, first, children }: { zh: boolean; theme: OurTheme; who: { id: string; name: string }; look: Look; first: boolean; children: ReactNode }) {
  // (asked for once: whoever has just been given a name keeps the room it was written in)
  const [bare] = useState(() => !!seatNumber(who.name));
  return (
    <div className={`ga ${bare ? "is-bare" : ""}`} style={{ ["--tc" as string]: look.color } as CSSProperties}>
      <p className="ga-lead">{first ? (zh ? "手机传一圈，每人偷偷放一首" : "Pass the phone. Everyone sneaks one in") : zh ? "这轮放的是" : "This round"}</p>
      <h2 className="ga-ask">
        <Question theme={theme} of={zh ? undefined : null} zh={zh} />
      </h2>
      {children}
      <p className="ga-hand">
        <small>{zh ? "手机交给" : "Pass the phone to"}</small>
        <strong>{who.name}</strong>
      </p>
      {bare && <NameIt id={who.id} named={!seatNumber(who.name)} zh={zh} />}
    </div>
  );
}

/** Still a number: their name, if they like. The table will be guessing whose song it was, and "3号" is nobody. */
function NameIt({ id, named, zh }: { id: string; named: boolean; zh: boolean }) {
  const { players, setPlayers } = useStore();
  const [on, setOn] = useState(false);
  const [text, setText] = useState("");
  const done = () => {
    setOn(false);
    if (!text.trim()) return;
    const list = renamed(players, id, text);
    setPlayers(() => list);
    remember(list);
    setText("");
  };
  if (!on)
    return (
      <button type="button" className="hw-pill ga-name" onClick={() => setOn(true)}>
        <PenLine size={16} aria-hidden="true" />
        <span>{named ? (zh ? "改名字" : "Change it") : zh ? "写上名字，等会儿好猜" : "Add a name to guess by"}</span>
      </button>
    );
  return (
    <form
      className="field ga-name"
      onSubmit={(e) => {
        e.preventDefault();
        done();
      }}
    >
      <input autoFocus value={text} onChange={(e) => setText(e.target.value)} onBlur={done} maxLength={LONGEST * 8} placeholder={zh ? "名字" : "Name"} aria-label={zh ? "名字" : "Name"} autoComplete="off" autoCorrect="off" enterKeyHint="done" />
      <button type="submit" className="icon-btn" aria-label={zh ? "好了" : "Done"}>
        <Check size={20} />
      </button>
    </form>
  );
}

/** What's different about this record, said once it's made: three short lines. */
export function Rules({ zh, net = false, race = false }: { zh: boolean; /** at a table of phones */ net?: boolean; /** ...where they slap, and don't all pick */ race?: boolean }) {
  return (
    <ol className="ga-rules">
      <li>{zh ? (!net ? "手机放桌子中间，听出来就拍自己的团子" : race ? "听出来就拍，再选出歌名" : "歌响了，选出对的歌名") : !net ? "Phone in the middle. Know it? Slap your own dumpling" : race ? "Know it? Slap, then pick the title" : "When it plays, pick the right title"}</li>
      <li>{zh ? "自己放的那首别出声，装作没听过" : "Your own song: keep a straight face"}</li>
      <li>{zh ? (net ? "再猜这首是谁放的，猜中加一分" : "谁答对，谁来猜这首是谁放的") : net ? "Then guess whose it was: a point if you're right" : "Whoever gets it guesses whose it was"}</li>
    </ol>
  );
}
