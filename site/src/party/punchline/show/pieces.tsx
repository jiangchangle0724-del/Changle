import { Fragment, useEffect, type HTMLAttributes, type ReactNode, type Ref } from "react";
import type { T } from "../../../i18n";
import { ART } from "../../../lib/art";
import { prop } from "../../../ui/props";
import type { PunchView } from "../../../shared/protocol";
import type { Tally } from "./hands";
import { bitsOf, glued, soft, wordsOf } from "./words";

/** Someone in the show: what they are called, their face, and the color they have all night. */
export type Who = (pid: string) => { name: string; face: (size: number) => ReactNode; color: string };
export type Lang = "zh" | "en";
export type Tx = (zh: string, en: string) => string;

export type StageProps = {
  v: PunchView;
  who: Who;
  /** the room's time now */
  now: () => number;
  mode: "tv" | "phone";
  /** this device plays the show's sounds and music */
  sound: boolean;
  /** this device reads the prompts and the answers out loud (one per room) */
  voice?: boolean;
  lang: Lang;
  me?: string | null;
  /** tap an answer to vote */
  onVote?: (slot: number) => void;
  /** one phone for the whole table: the votes are a show of hands, counted on it */
  tally?: Tally;
  /** goes up with every 哈哈 thrown at the table: the comedians feel it */
  laugh?: number;
};

/** The show's own pictures (public/art/v1/show, drawn by scripts/art/show.py). */
export const pic = (name: string) => `${ART}/show/${name}.webp`;

const HAN = /[\u3000-\u9fff\uff00-\uffef]/;

export const SIDES = ["var(--pn-a)", "var(--pn-b)"];
export const ROWS = ["var(--pn-a)", "var(--pn-b)", "var(--gel-amber)", "var(--gel-mint)", "var(--gel-coral)", "var(--gel-periwinkle)", "var(--gel-aqua)", "var(--gel-lemon)"];

export const POSES = ["idle", "talk", "wow", "win", "lose"] as const;
export type Pose = (typeof POSES)[number];

/** Ask for the show's pictures while everyone writes, so the first answer doesn't wait for its comedian. */
export function useShowPictures(lang: Lang) {
  useEffect(() => {
    const id = window.setTimeout(() => {
      for (const n of [...["a", "b"].flatMap((s) => POSES.map((p) => `${s}-${p}`)), "vs", "hook", `word-${lang}`]) new Image().src = pic(n);
      new Image().src = prop("hand-5");
    }, 600);
    return () => window.clearTimeout(id);
  }, [lang]);
}

/**
 * One of the two comedians who say the answers, so nobody knows whose it is yet. Every pose is there
 * at once and `data-pose` shows one: a timeline changes it without waiting for a picture.
 */
export function Comedian({ side, pose = "idle" }: { side: 0 | 1; pose?: Pose }) {
  return (
    <span className="pn-comic" data-pose={pose} aria-hidden="true">
      {POSES.map((p) => (
        <img key={p} src={pic(`${side ? "b" : "a"}-${p}`)} alt="" width={420} height={420} draggable={false} />
      ))}
    </span>
  );
}

/** The prompt, as the message everyone answers to: the reader's language, the other one under it. */
export function Bubble({ t, lang, ref, at, children }: { t: T; lang: Lang; ref?: Ref<HTMLDivElement>; /** where in the round this is (3/5) */ at?: string; children?: ReactNode }) {
  const main = lang === "zh" ? t.zh : t.en;
  const other = lang === "zh" ? t.en : t.zh;
  return (
    <div className="pn-bubble" ref={ref}>
      <Line className="pn-ask" text={main} />
      <span className="pn-ask-under">
        {at && <b className="tabular">{at}</b>}
        {other !== main && <Line as="span" className="pn-ask-other" lang={lang === "zh" ? "en" : "zh-CN"} text={other} />}
      </span>
      {children}
    </div>
  );
}

/** The words of an answer one by one (each character of the Chinese), for the timeline to let out as they are read. A line ends between words only. */
export function Letters({ text }: { text: string }) {
  return (
    <>
      <span className="pn-sr">{text}</span>
      <span aria-hidden="true">
        {wordsOf(text).map((word, i) => {
          const bits = bitsOf(word).map((b, k) => (
            <span key={k} className={`pn-bit ${HAN.test(b[0]) ? "" : "is-word"}`}>
              {b}
            </span>
          ));
          return bits.length > 1 ? (
            <span key={i} className="pn-whole">
              {bits}
            </span>
          ) : (
            <Fragment key={i}>{bits}</Fragment>
          );
        })}
      </span>
    </>
  );
}

/** Words that may take more than a line, each line ending between words. It stays one piece of text, so the owner can change it (lib/copyPatch.ts). */
export function Line({ as: Tag = "strong", text, className = "", style, ...rest }: { as?: "strong" | "p" | "span"; text: string } & Omit<HTMLAttributes<HTMLElement>, "children">) {
  const marked = soft(text);
  return (
    <Tag
      className={marked === text ? className : `${className} ${glued(marked) ? "pn-glued" : "pn-soft"}`}
      // (half of a 「 is empty: in the middle, or under another line, it starts where it looks to)
      style={/^[「『（《]/.test(text) ? { textIndent: "-0.5em", ...style } : style}
      lang={HAN.test(text) ? "zh-CN" : "en"}
      {...rest}
    >
      {marked}
    </Tag>
  );
}

/** What an answer says in the other language (party/punchline/gloss.ts), in small type under it. */
export function Gloss({ text }: { text?: string }) {
  return text ? (
    <small className="pn-gloss">
      <Line as="span" text={text} />
    </small>
  ) : null;
}

/** An answer as its button is called: what is on it, in both languages when it has both. */
export const called = (a: { text: string; gloss?: string }) => (a.gloss ? `${a.text}, ${a.gloss}` : a.text);

/** A raised hand (the glove of the drawing games): one vote on the shared phone. */
export function Glove({ size, className = "" }: { size: number; className?: string }) {
  return <img className={`pn-glove ${className}`} src={prop("hand-5")} alt="" width={size} height={size} draggable={false} />;
}

export const joined = (names: string[], lang: Lang) => (lang === "zh" ? names.join("、") : names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);
