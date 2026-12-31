/**
 * The end: tonight's dictionary. The one who came first in a scholar's cap, and a pile of slips to swipe
 * through: everyone at the table is an entry (what their name has come to mean, and how to use it), and
 * after them the words the table learned.
 */
import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { SENSES, type Sense } from "../../data/straightfaceNight";
import type { Lang, T } from "../../i18n";
import { sfx } from "../../lib/sfx";
import { cardOf, type Deps } from "../../shared/straightface/engine";
import { careers, traits } from "../../shared/straightface/night";
import type { Career, GameState, Level } from "../../shared/straightface/types";
import { useStore } from "../../store";
import { Entry } from "./Entry";
import { serifEms } from "./fit";
import { points, useSay, type Say } from "./say";
import { S } from "./text";
import { THING } from "./things";
import { Worn, type Who } from "./who";
import { Words } from "./Words";
import "./night.css";

export type NightWord = { term: T; definition: T; pack: string; level: Level };
export type NightData = { words: NightWord[]; careers: Record<string, Career>; seed: number };
export type NightRow = { id: string; score: number; place: number };

/** What the end needs, out of a finished game on this phone. */
export function nightOf(game: GameState, deps: Deps): NightData {
  return {
    words: game.rounds.flatMap((r) => {
      const c = cardOf(game, deps, r.cardId, r.level);
      return c ? [{ term: c.term, definition: c.definition, pack: c.pack, level: c.level }] : [];
    }),
    careers: careers(game),
    seed: game.seed,
  };
}

/** A name set into a sentence: a space either side where Latin letters meet Chinese ones. */
export function named(line: string, name: string): string {
  const latin = (c: string | undefined) => !!c && /[\p{Script=Latin}\d]/u.test(c);
  const han = (c: string | undefined) => !!c && /\p{Script=Han}/u.test(c);
  return line.replace(/(.?)\{name\}(.?)/gu, (_, a: string, b: string) => {
    const [first, final] = [name[0], name.at(-1)];
    return `${a}${(han(a) && latin(first)) || (latin(a) && han(first)) ? " " : ""}${name}${(latin(final) && han(b)) || (han(final) && latin(b)) ? " " : ""}${b}`;
  });
}

/** …and never broken in two at the end of a line (小/雨’d). */
export function inOnePiece(use: string, name: string): ReactNode {
  const at = use.indexOf(name);
  if (at < 0) return <Words>{use}</Words>;
  return (
    <>
      <Words>{use.slice(0, at)}</Words>
      <span className="sf-slip-name">{name}</span>
      <Words>{use.slice(at + name.length)}</Words>
    </>
  );
}

export type Page = { id: string; name: string; score: number; place: number; sense: Sense; means: string; use: string; kind: string; did: string[] };

/** Everyone's entry, best score first. */
export function pagesOf(night: NightData, board: NightRow[], nameOf: (id: string) => string, lang: Lang, say: Say): Page[] {
  const trait = traits(night.careers);
  return board.map((b, i) => {
    const c = night.careers[b.id];
    const sense = SENSES[trait[b.id] ?? "came"][(night.seed + i) % 2];
    const name = nameOf(b.id);
    const did = c ? [c.fooled > 0 && say(S.dFooled, { n: c.fooled }), c.sawThrough > 0 && say(S.dSaw, { n: c.sawThrough }), c.spotted > 0 && say(S.dSpotted, { n: c.spotted })].filter((x): x is string => !!x) : [];
    return { id: b.id, name, score: b.score, place: b.place, sense, kind: sense.kind[lang], means: sense.means[lang], use: named(sense.use[lang], name), did };
  });
}

export function Night({ night, who, board, penalty }: { night: NightData; who: (id: string) => Who; board: NightRow[]; penalty: string }) {
  const say = useSay();
  const { lang } = useStore();
  const pages = useMemo(() => pagesOf(night, board, (id) => who(id).name, lang, say), [night, board, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const top = board.filter((b) => b.place === 1);
  const deck = useRef<HTMLOListElement>(null);
  const [at, setAt] = useState(0);
  const total = pages.length + night.words.length;

  const seen = () => {
    const el = deck.current;
    if (!el) return;
    const mid = el.scrollLeft + el.clientWidth / 2;
    let best = 0;
    let d = Infinity;
    [...el.children].forEach((c, i) => {
      const li = c as HTMLElement;
      const x = Math.abs(li.offsetLeft + li.offsetWidth / 2 - mid);
      if (x < d) [best, d] = [i, x];
    });
    if (best !== at) {
      setAt(best);
      sfx.cardSlide();
    }
  };
  const go = (i: number) => {
    const el = deck.current;
    const li = el?.children[i] as HTMLElement | undefined;
    if (el && li) el.scrollTo({ left: li.offsetLeft - (el.clientWidth - li.offsetWidth) / 2, behavior: "smooth" });
  };
  const words = at >= pages.length;

  return (
    <div className="sf-night">
      <div className="sf-night-top side-picture">
        <span className="sf-night-faces">
          {top.slice(0, 3).map((b) => (
            <Worn key={b.id} who={who(b.id)} as="winner" size={top.length > 1 ? 64 : 84} />
          ))}
        </span>
        <h2>{top.length === 1 ? say(S.nightWon, { name: who(top[0].id).name }) : say(S.tie, { names: top.map((b) => who(b.id).name).join(lang === "zh" ? "、" : ", "), penalty })}</h2>
      </div>
      <div className="seg sf-night-tabs" role="group" aria-label={say(S.nightTitle)}>
        <button type="button" aria-pressed={!words} onClick={() => go(0)}>
          {say(S.nightPeople, { n: pages.length })}
        </button>
        <button type="button" aria-pressed={words} onClick={() => go(pages.length)}>
          {say(S.nightWords, { n: night.words.length })}
        </button>
      </div>
      <ol className="sf-night-deck" ref={deck} onScroll={seen} tabIndex={0} aria-label={say(S.nightTitle)}>
        {pages.map((p) => (
          <li key={p.id}>
            <article className="entry sf-slip" style={{ backgroundImage: `url(${THING.page})` }}>
              <span className="entry-head">
                <span className="entry-pack">{say(S.nightTitle)}</span>
                <b className="sf-slip-score tabular">{points(say, p.score)}</b>
              </span>
              <span className="sf-slip-who">
                <Worn who={who(p.id)} as={p.place === 1 ? "winner" : null} size={52} />
                <span>
                  <strong className="entry-word" style={{ ["--ems" as string]: serifEms(p.name) } as CSSProperties}>{p.name}</strong>
                  <i>{p.kind}</i>
                </span>
              </span>
              <p className="entry-def">
                <Words>{p.means}</Words>
              </p>
              <p className="sf-slip-use">
                <b>{say(S.nightUse)}</b>
                {inOnePiece(p.use, p.name)}
              </p>
              {p.did.length > 0 && <p className="sf-slip-did">{p.did.join(" · ")}</p>}
            </article>
          </li>
        ))}
        {night.words.map((w, i) => (
          <li key={i}>
            <Entry term={w.term} pack={w.pack} level={w.level} definition={w.definition} shown className="sf-slip" />
          </li>
        ))}
      </ol>
      <p className="sf-night-at tabular" aria-hidden="true">
        {at + 1} / {total}
      </p>
    </div>
  );
}
