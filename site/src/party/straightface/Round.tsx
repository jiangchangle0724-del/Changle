/**
 * A round's screens that one phone and a table of phones share: the word going up, somebody big in what
 * they wear, somebody at the lectern, the judge deciding, and what it all meant. Each names the part of it
 * that fills the left half of a phone held sideways (`side-picture`, styles/landscape.css).
 */
import type { CSSProperties, ReactNode } from "react";
import { PlayerPicker } from "../../components/PlayerPicker";
import type { T } from "../../i18n";
import { haptic, sfx } from "../../lib/sfx";
import type { Level } from "../../shared/straightface/types";
import { useStore } from "../../store";
import { DictBook, useOpening } from "./Dictionary";
import { Entry, WordLine } from "./Entry";
import { ReportCard } from "./parts";
import { Said, useSay } from "./say";
import { Standings, type Standing } from "./Show";
import { AskCard, Lectern, Speakers } from "./Stage";
import { S } from "./text";
import { CAST, type Costume } from "./things";
import { Words } from "./Words";
import { Worn, type Who } from "./who";

const vars = (v: Record<string, string | number>) => v as CSSProperties;

/** What the whole table may see of the round's word. */
export type Word = { term: T; pack: string | null; level: Level | null };

/** Somebody's dictionary, shut: for a deal, and for passing the phone when there is nothing to look at yet. */
export function ShutBook({ who }: { who: Who }) {
  const { p } = useOpening();
  const say = useSay();
  return <DictBook p={p} color={who.color} face={who.face(100)} title={say(S.dictName, { name: who.name })} sub={say(S.dictOf)} />;
}

/** A hand of dictionaries, one for each: they are dealt one after another, and one more drops in when somebody sits down. */
export function Fan({ people }: { people: Who[] }) {
  return (
    <div className="sf-fan" aria-hidden="true" style={vars({ "--n": people.length })}>
      {people.map((x, i) => (
        <span key={x.id} style={vars({ "--i": i })}>
          <ShutBook who={x} />
        </span>
      ))}
    </div>
  );
}

/** The word goes up for the whole table, its meaning blacked out, and the books are dealt. */
export function WordUp({ word, readers, judge, line, children }: { word: Word; readers: Who[]; judge: Who; line: ReactNode; children?: ReactNode }) {
  return (
    <div className="sf-word">
      <div className="sf-side side-picture">
        <Entry term={word.term} pack={word.pack} level={word.level} className="is-dealt" />
      </div>
      <Fan people={readers} />
      <p className="sf-judge">
        <Worn who={judge} as="judge" size={44} />
        <span>{line}</span>
      </p>
      {children}
    </div>
  );
}

/** Somebody, big, in what they have on (or a picture in their place); what there is to say; what to do. */
export function Moment({ who, as, art, title, lead, children }: { who?: Who; as?: Costume; art?: ReactNode; title: ReactNode; lead?: ReactNode; children?: ReactNode }) {
  return (
    <div className="sf-hand">
      <div className="sf-hand-art side-picture">{art ?? (who && <Worn who={who} as={as} size={132} className="sf-hand-face" />)}</div>
      <h2 className="sf-title">{title}</h2>
      {lead && <p className="sf-lead">{lead}</p>}
      {children}
    </div>
  );
}

/** Whoever explains, at the lectern; for the judge, something to ask and the one tag. */
export function Talk({
  word,
  people,
  at,
  seconds,
  resetKey,
  endsAt,
  offset,
  tagged,
  seed,
  onTag,
  line,
  name,
  backing,
  quiet,
  children,
}: {
  word: Word;
  people: Who[];
  at: number;
  seconds: number;
  resetKey: string | number;
  endsAt?: number;
  offset?: number;
  tagged: string | null;
  /** the judge's phone: which pile of questions, and what a tag does */
  seed?: number;
  onTag?: (id: string) => void;
  line: ReactNode;
  /** under the lectern in place of their name ("your turn") */
  name?: ReactNode;
  /** the audience: whom this phone backs as the honest one, by tapping a face */
  backing?: { picked: string | null; onPick?: (id: string) => void };
  quiet?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className={`sf-talk ${onTag ? "" : "is-plain"}`}>
      <WordLine term={word.term} />
      <Lectern who={people[at]} seconds={seconds} resetKey={resetKey} endsAt={endsAt} offset={offset} tagged={tagged === people[at].id} line={line} name={name} quiet={quiet} />
      {onTag && <AskCard seed={seed ?? 1} />}
      <Speakers people={people} at={at} tagged={tagged} onTag={onTag} backing={backing} />
      {children}
    </div>
  );
}

/** The judge taps a face; the gavel is a button of its own, so that a slip of the thumb decides nothing. */
export function Decide({ word, judge, people, tagged, pick, onPick }: { word: Word; judge: Who; people: Who[]; tagged: string | null; pick: string | null; onPick: (id: string | null) => void }) {
  const say = useSay();
  const all = new Map(people.map((x) => [x.id, x]));
  return (
    <div className="sf-accuse">
      <div className="sf-ask side-picture">
        <WordLine term={word.term} />
        <h2 className="sf-title sf-title-face">
          <Worn who={judge} as="judge" size={56} />
          <span><Said t={S.accuseWho} name={judge.name} /></span>
        </h2>
      </div>
      <PlayerPicker
        players={people.map((x) => ({ id: x.id, name: x.name }))}
        selected={pick ? [pick] : []}
        exclude={tagged ? [tagged] : []}
        face={(p, size) => <Worn who={all.get(p.id)!} size={size} tagged={tagged === p.id} />}
        onPick={(p) => {
          onPick(p.id === pick ? null : p.id);
          sfx.tap();
          haptic(8);
        }}
      />
      <p className="sf-lead">{tagged && all.has(tagged) ? <Said t={S.accuseNotTagged} name={all.get(tagged)!.name} /> : say(S.accuseHint)}</p>
    </div>
  );
}

/** What it all meant: who got the better of whom, the meaning with the bars running off it, what it was worth. */
export function Result({
  word,
  definition,
  fact,
  author,
  numbers,
  judge,
  accused,
  right,
  rows,
  fresh,
  cardId,
  hint,
  pointed,
  onPoint,
  children,
}: {
  word: Word;
  definition: T;
  fact: T;
  /** a player's own word (自己出题): whose */
  author: string | null;
  /** how often the card has been played here, and fooled the judge */
  numbers: [number, number];
  judge: string;
  accused: string;
  right: boolean;
  rows: Standing[];
  /** it has just come out (not a phone that came back to it) */
  fresh: boolean;
  /** the card, for "something off with it?"; none for a player's own word */
  cardId: string | null;
  hint?: ReactNode;
  pointed?: string[];
  onPoint?: (id: string) => void;
  children?: ReactNode;
}) {
  const say = useSay();
  const { lang } = useStore();
  const [plays, fooled] = numbers;
  return (
    <div className="sf-result">
      <h2 className={`sf-title sf-title-art ${right ? "is-right" : "is-fooled"}`}>
        <img src={right ? CAST.right : CAST.fooled} alt="" width={480} height={480} />
        <span>{say(right ? S.resultRight : S.resultFooled, { judge, name: accused })}</span>
      </h2>
      <div className="sf-side side-picture">
        <Entry term={word.term} pack={word.pack} level={word.level} definition={definition} wiping={fresh} shown>
          {(fact[lang] || author) && (
            <p className="entry-fact">
              {author && <b><Said t={S.ownBy} name={author} /></b>}
              <Words>{fact[lang]}</Words>
              {plays >= 3 && <small className="tabular">{say(S.numbers, { n: plays, k: fooled })}</small>}
            </p>
          )}
        </Entry>
      </div>
      {hint && <p className="sf-note">{hint}</p>}
      <Standings rows={rows} pointed={pointed} onPoint={onPoint} />
      {children}
      {cardId && (
        <p className="sf-note" data-follow="no">
          <ReportCard card={cardId} term={word.term} />
        </p>
      )}
    </div>
  );
}
