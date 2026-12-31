/**
 * The round's word as a dictionary prints it: a slip of paper, the word, how it is read, and the meaning
 * under black bars until the reveal, when the bars run off it. The meaning itself is never in the page
 * before that: what is under the bars is filler.
 */
import { PenLine } from "lucide-react";
import { useEffect, type CSSProperties, type ReactNode } from "react";
import { PACK_NAMES, PACKS, type Pack } from "../../data/straightfacePacks";
import type { Lang, T } from "../../i18n";
import { OWN_PACK } from "../../shared/straightface/engine";
import type { Level } from "../../shared/straightface/types";
import { useStore } from "../../store";
import { PACK_ART } from "./art";
import { serifEms } from "./fit";
import { moreSong } from "./song";
import { S } from "./text";
import { THING } from "./things";
import { Words } from "./Words";
import "./dictionary.css";

const isPack = (p: string | null | undefined): p is Pack => !!p && (PACKS as readonly string[]).includes(p);
const ascii = (s: string) => /^[\x20-\x7e’“”é]+$/.test(s);

/** A Chinese original (锅包肉 / 锅包肉 guō bāo ròu) keeps its characters in both languages, its reading under them. */
export function headword(term: T, lang: Lang): { main: string; sub: string } {
  const original = term.zh.trim() !== "" && term.en.startsWith(term.zh);
  const main = original ? term.zh : lang === "zh" ? term.zh : term.en;
  const sub = original ? term.en.slice(term.zh.length).trim() : lang === "zh" ? term.en : term.zh;
  // (奥古布古 Ogopogo, "Ogopogo": once is enough)
  return { main, sub: main.includes(sub) ? "" : sub.split(main).join(" ").trim() };
}

/** A Chinese word in one piece: there is no good place to break it, so it is set in one line, as large as that goes. */
const inOne = (word: string) => /\p{Script=Han}/u.test(word) && !/\s/.test(word);

/** How wide the word is, in letters: a long one (Hippopotomonstrosesquipedaliophobia) is set smaller, never cut. */
export function fitOf(word: string): "" | "is-long" | "is-xlong" {
  const longest = Math.max(...word.split(/\s+/).map((w) => [...w].reduce((n, c) => n + (c > "⺀" ? 1.9 : 1), 0)));
  const all = [...word].reduce((n, c) => n + (c > "⺀" ? 1.9 : 1), 0);
  return longest >= 17 || all > 34 ? "is-xlong" : longest >= 10.5 || all > 22 ? "is-long" : "";
}

/** One or two Chinese characters: there is room to see them stroke by stroke (a rare one, 鬻, was a blot). */
export const few = (word: string): "" | "is-char" | "is-pair" => (/^\p{Script=Han}{1,2}$/u.test(word) ? ([...word].length === 1 ? "is-char" : "is-pair") : "");

/** What stands beside a word: how it is read, leaning as a dictionary prints it; or what it is called in Chinese, and Chinese never leans. */
export const beside = (sub: string) => (/\p{Script=Han}/u.test(sub) ? "zh-Hans" : undefined);

/** The word on its own, for a screen where something else is the matter. */
export function WordLine({ term, className = "" }: { term: T; className?: string }) {
  const { lang } = useStore();
  const w = headword(term, lang);
  return (
    <p className={`wordline ${fitOf(w.main) || few(w.main)} ${className}`}>
      <strong lang={ascii(w.main) ? "en" : undefined}>{w.main}</strong>
      {w.sub && <span lang={beside(w.sub)}>{w.sub}</span>}
    </p>
  );
}

export function LevelDots({ level }: { level: Level }) {
  return (
    <span className="sf-dots" aria-label={`${level}/3`} role="img">
      {[1, 2, 3].map((i) => (
        <i key={i} className={i <= level ? "is-on" : ""} />
      ))}
    </span>
  );
}

/** The slip's top line: which pack, how hard. */
export function EntryHead({ pack, level }: { pack: string | null; level: Level | null }) {
  const { lang } = useStore();
  return (
    <span className="entry-head">
      <span className="entry-pack">
        {isPack(pack) && (
          <>
            <img src={PACK_ART[pack]} alt="" width={24} height={24} />
            {PACK_NAMES[pack][lang]}
          </>
        )}
        {pack === OWN_PACK && (
          <>
            <PenLine size={16} aria-hidden="true" />
            {S.ownPack[lang]}
          </>
        )}
      </span>
      {level && pack !== OWN_PACK && <LevelDots level={level} />}
    </span>
  );
}

/** About as much text as a meaning has, for under the bars. */
const FILLER = { zh: "一".repeat(40), en: "nnnn nnnnnnn nn nnnnn nnnnnnnn nnn nnnnnn nn nnnnnnn nnn nnnnnnnnn nnnnn nn nnn nnnnnn nnnn" };

export function Entry({
  term,
  pack,
  level,
  definition,
  shown = false,
  wiping = false,
  children,
  className = "",
  style,
}: {
  term: T;
  pack: string | null;
  level: Level | null;
  /** the meaning: only ever given once it is out */
  definition?: T | null;
  /** the bars are off */
  shown?: boolean;
  /** …or running off right now */
  wiping?: boolean;
  /** under the meaning: the fun fact, who wrote it */
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  const { lang } = useStore();
  const w = headword(term, lang);
  const state = definition ? (wiping ? "is-wiping" : shown ? "is-shown" : "is-barred") : "is-barred";
  // (a word somebody set themselves may have characters the cards don't)
  const theirs = pack === OWN_PACK;
  useEffect(() => {
    if (theirs) void moreSong(w.main);
  }, [theirs, w.main]);
  return (
    <article className={`entry ${state} ${inOne(w.main) ? `is-one ${few(w.main)}` : fitOf(w.main)} ${className}`} style={{ backgroundImage: `url(${THING.page})`, ["--ems" as string]: serifEms(w.main), ...style } as CSSProperties}>
      <EntryHead pack={pack} level={level} />
      <h2 className="entry-word" lang={ascii(w.main) ? "en" : undefined}>
        {w.main}
      </h2>
      {w.sub && (
        <p className="entry-read" lang={beside(w.sub)}>
          {w.sub}
        </p>
      )}
      <p className="entry-def">
        {definition ? (
          <span className="entry-run">
            <Words>{definition[lang]}</Words>
          </span>
        ) : (
          <>
            <span className="entry-run" aria-hidden="true">
              {FILLER[lang]}
            </span>
            <span className="ui-visually-hidden">{S.barred[lang]}</span>
          </>
        )}
      </p>
      {children}
    </article>
  );
}
