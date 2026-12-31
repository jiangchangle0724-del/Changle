import { wordsOf } from "../punchline/show/words";

/**
 * Text broken into lines for a picture, where no browser does it: between words, the Chinese ones too. A comma or a
 * closing bracket stays with what comes before it, hanging over the edge if it has to; an opening one goes along with
 * what it opens.
 */
const CLOSING = "，。、；：！？）」』”’》〉…,.;:!?)\\]";
const NO_START = new RegExp(`^[${CLOSING}]`);
const HANGING = new RegExp(`[${CLOSING}]+$`);
const NO_END = /[（「『“‘《〈([]+$/;

export function wrap(width: (text: string) => number, text: string, max: number): string[] {
  const tokens = wordsOf(text).flatMap((w) => w.match(/\S+|\s+/g) ?? []);
  const lines: string[] = [];
  let line = "";
  for (const tk of tokens) {
    const next = line + tk;
    if (!line.trim() || width(next.replace(HANGING, "")) <= max || NO_START.test(tk)) {
      line = next;
      continue;
    }
    const open = NO_END.exec(line)?.[0] ?? "";
    lines.push(line.slice(0, line.length - open.length).trimEnd());
    line = open + tk.trimStart();
  }
  lines.push(line.trimEnd());
  // a single word wider than the line (a long English word, a long title in 《》): cut it by letters
  return lines.flatMap((l) => {
    if (!l) return [];
    if (width(l.replace(HANGING, "")) <= max) return [l];
    const out: string[] = [];
    let part = "";
    for (const ch of l) {
      if (part && width(part + ch) > max && !NO_START.test(ch)) {
        const open = NO_END.exec(part)?.[0] ?? "";
        const kept = part.slice(0, part.length - open.length);
        out.push(kept || part);
        part = kept ? open : "";
      }
      part += ch;
    }
    return part ? [...out, part] : out;
  });
}
