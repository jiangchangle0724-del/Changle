import { useMemo, type CSSProperties, type ReactNode } from "react";
import { MARKED } from "../../data/postit";
import type { T } from "../../i18n";
import { noteArt, POSTIT_ART, type PaperColor } from "./art";
import { fit, pieces, type Layout } from "./paper/ink";
import { path, PEN, unpack } from "./scribble";
import "./notes.css";

let pen: CanvasRenderingContext2D | null = null;
/**
 * A word laid out on a small note: as big as it goes, broken only where it may be. Sizes are in
 * hundredths of the note's width (cqw), so one layout serves every size of note.
 */
export function layOut(word: T, zh: boolean, box: { w: number; h: number; most?: number } = { w: 80, h: 62 }): Layout {
  pen ??= document.createElement("canvas").getContext("2d");
  const text = (zh ? word.zh : word.en) || word.zh || word.en;
  if (!pen || !text) return { lines: [text], size: 20 };
  return fit(pen, pieces(text, zh ? MARKED.get(word.zh) : undefined), box, box.most ?? 36, 4);
}

/** Lines written in marker pen, sized by whatever they are on. */
export function Written({ word, zh, box, className = "" }: { word: T; zh: boolean; box?: { w: number; h: number; most?: number }; className?: string }) {
  const { lines, size } = useMemo(() => layOut(word, zh, box), [word, zh, box]);
  const text = zh ? word.zh : word.en;
  return (
    <span className={`pi-marker ${className}`} style={{ "--n": size } as CSSProperties} lang={zh ? "zh-CN" : "en"}>
      {/* (the space a line was broken at stays at its end: read aloud, the words don't run together) */}
      {lines.map((l, i) => (
        <span key={i}>{text.includes(`${l} ${lines[i + 1]}`) ? `${l} ` : l}</span>
      ))}
    </span>
  );
}

/** Something drawn on a note with a finger, in the same pen. */
export function Scribble({ ink }: { ink: string }) {
  const lines = useMemo(() => unpack(ink).map(path), [ink]);
  return (
    <svg className="pi-scribble" viewBox="0 0 1000 880" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth={PEN} strokeLinecap="round" strokeLinejoin="round">
        {lines.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
    </svg>
  );
}

/** nobody has told them yet: as big as the note takes it */
export const ASK: T = { zh: "?", en: "?" };
const ASK_BOX = { w: 90, h: 72, most: 60 };
/** What a note says: drawn, written, or a question mark for whoever is wearing it. */
export function NoteSays({ note, ink, zh, both = false }: { note: T | null | undefined; ink?: string; zh: boolean; /** the other language under it */ both?: boolean }) {
  if (ink) return <Scribble ink={ink} />;
  if (!note) return <Written word={ASK} zh={zh} box={ASK_BOX} />;
  const two = both && note.zh !== note.en;
  return (
    <>
      <Written word={note} zh={zh} box={two ? { w: 86, h: 50 } : { w: 86, h: 66 }} />
      {two && <Written word={note} zh={!zh} box={{ w: 80, h: 17, most: 13 }} className="is-other" />}
    </>
  );
}

/** One note of paper with something on it. */
export function NoteCard({ paper, children, className = "" }: { paper: PaperColor; children?: ReactNode; className?: string }) {
  return (
    <span className={`pi-note ${className}`}>
      <img src={noteArt(paper)} alt="" width={320} height={320} decoding="async" draggable={false} />
      <span className="pi-note-on">{children}</span>
    </span>
  );
}

/** Somebody's 团子 in their own colour, hands up to the note on their forehead, trying to read it. */
export function Who({ color, paper, children, bare, className = "" }: { color: number; paper: PaperColor; /** what the note says */ children?: ReactNode; /** no note (it has come off) */ bare?: boolean; className?: string }) {
  return (
    <span className={`pi-who ${className}`}>
      <img src={`${POSTIT_ART}/who-${((color % 15) + 15) % 15}.webp`} alt="" width={480} height={480} decoding="async" draggable={false} />
      {!bare && (
        <span className="pi-who-note">
          <img src={`${POSTIT_ART}/stuck-${paper}.webp`} alt="" width={480} height={480} decoding="async" draggable={false} />
          <span className="pi-who-on">{children}</span>
        </span>
      )}
    </span>
  );
}
