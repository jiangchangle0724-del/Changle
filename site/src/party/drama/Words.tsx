import { useMemo } from "react";
import { pieces } from "../king/words";
import type { Bit } from "./cues";

/*
 * Chinese has no spaces, so a browser breaks a line between any two characters: 对不 / 起, 麦克 / 风. On a
 * card read out loud that's a stumble. Here a line only breaks between words (the browser's own
 * dictionary knows them; one without breaks where it always did).
 */

/** can't start a line, or end one */
const CLOSES = /^[，。！？、：；”》）」』…—～·!?,.:;)%]/;
const OPENS = /[“《（「『(]$/;
/** anything longer isn't kept in one piece: it might not fit */
const LONGEST = 8;

const NUMBER = /^\d[\d,.]*$/;
const COUNTED = /^[㐀-鿿]{1,3}(?![㐀-鿿])/;
const ONE = /^[㐀-鿿]$/;
const HAN_ONLY = /^[㐀-鿿]+$/;

/**
 * Chinese cut where its lines may break: whole words, each with the marks that stay with it. A character on
 * its own goes with the word before (发言的, 工作着) or else the one after (天台): the dictionary cuts 麦克风
 * into 麦克 and 风, and a line that starts with 的 reads badly anyway. A number stays with what it counts (2 票).
 */
export function phrases(text: string): string[] {
  const out: string[] = [];
  for (const p of pieces(text)) {
    const before = out[out.length - 1] ?? "";
    const n = Array.from(before).length;
    const marks = !!before && !/^\s/.test(p) && !/\s$/.test(before) && (CLOSES.test(p) || OPENS.test(before));
    const lone = HAN_ONLY.test(before) && ((ONE.test(p) && n <= 3) || (n === 1 && /^[㐀-鿿]{1,3}/.test(p)));
    // (with or without the space between them)
    const gap = /^\s$/.test(before) ? 1 : 0;
    const counts = COUNTED.test(p) && NUMBER.test(out[out.length - 1 - gap] ?? "");
    if (counts && gap) out.splice(-2, 2, out[out.length - 2] + before + p);
    else if (marks || lone || counts) out[out.length - 1] += p;
    else out.push(p);
  }
  return out;
}

const whole = (w: string) => !/^\s+$/.test(w) && Array.from(w).length <= LONGEST;

/** A few words of somebody's in an English line: “We knew,” */
const QUOTED = /(“[^”]{1,16}”)/;

/** A sentence or a title whose lines break between words. English is left as it is, but for a short quotation, which stays in one piece. */
export function Words({ text }: { text: string }) {
  const cut = useMemo(() => (/[㐀-鿿]/.test(text) ? phrases(text) : text.split(QUOTED)), [text]);
  if (cut.length < 2) return <>{text}</>;
  return (
    <>
      {cut.map((w, i) =>
        whole(w) || (w.length < 19 && QUOTED.test(w)) ? (
          <span key={i} className="dm-word">
            {w}
          </span>
        ) : (
          w
        ),
      )}
    </>
  );
}

/** The same for a line of karaoke, whose characters light up one by one (Ktv.tsx): which of them stay together. */
export function byWord(bits: Bit[]): { bits: Bit[]; whole: boolean }[] {
  const out: { bits: Bit[]; whole: boolean }[] = [];
  let run: Bit[] = [];
  const flush = () => {
    let k = 0;
    for (const w of run.length ? phrases(run.map((b) => b.s).join("")) : []) {
      const n = Array.from(w).length;
      out.push({ bits: run.slice(k, k + n), whole: whole(w) });
      k += n;
    }
    run = [];
  };
  for (const b of bits) {
    // (a direction in brackets is one piece already, and may wrap)
    if (b.dir) {
      flush();
      out.push({ bits: [b], whole: false });
    } else run.push(b);
  }
  flush();
  return out;
}
