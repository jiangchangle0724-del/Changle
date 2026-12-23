import { Fragment, type CSSProperties } from "react";
import { partsOf } from "../words";

/** A Chinese line that ends in ！ or ？: the empty half of the mark's box is left out, or the line, centred, leans to the left. */
export function Called({ children }: { children: string }) {
  if (!/[！？]$/.test(children)) return <>{children}</>;
  return (
    <>
      {children.slice(0, -1)}
      <span className="aw-mark">{children.slice(-1)}</span>
    </>
  );
}

/** A title that breaks between words and not inside one (words.ts). */
export function Words({ children }: { children: string }) {
  // a title nobody is to see
  if (/^？+$/.test(children)) return <>{Array.from(children, (c, i) => <span key={i} className="aw-mark" style={{ "--i": i } as CSSProperties}>{c}</span>)}</>;
  const parts = partsOf(children);
  // (an English word with a hyphen in it stays whole too: Drunk- at the end of a line reads as a word)
  if (!parts && /\w-\w/.test(children)) return <>{children.split(/(\S*\w-\w\S*)/).map((p, i) => (i % 2 ? <span key={i} className="aw-word">{p}</span> : p))}</>;
  if (!parts || parts.length < 2) return <>{children}</>;
  return (
    <>
      {parts.map((p, i) => (
        <Fragment key={i}>
          <span className="aw-word">{p.trimEnd()}</span>
          {/* (a space inside a piece that doesn't wrap is no place to break: 一年四季 Lululemon stayed on one line, tiny) */}
          {/\s$/.test(p) && " "}
        </Fragment>
      ))}
    </>
  );
}
