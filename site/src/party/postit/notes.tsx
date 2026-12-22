import { useMemo, type CSSProperties, type ReactNode } from "react";
import { MARKED } from "../../data/postit";
import type { T } from "../../i18n";
import { noteArt, POSTIT_ART, type PaperColor } from "./art";
import { fit, pieces, type Layout } from "./paper/ink";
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
  return (
    <span className={`pi-marker ${className}`} style={{ "--n": size } as CSSProperties} lang={zh ? "zh-CN" : "en"}>
      {lines.map((l, i) => (
        <span key={i}>{l}</span>
      ))}
    </span>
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
