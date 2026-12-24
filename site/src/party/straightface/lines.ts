/**
 * Text broken into lines for a picture, where no browser does it: Chinese between characters, English between
 * words. A comma or a closing bracket stays with what comes before it, hanging over the edge if it has to; an
 * opening one goes along with what it opens.
 */
const CLOSING = "，。、；：！？）」』”’》〉…,.;:!?)\\]";
const NO_START = new RegExp(`^[${CLOSING}]`);
const HANGING = new RegExp(`[${CLOSING}]+$`);
const NO_END = /[（「『“‘《〈([]+$/;

export function wrap(width: (text: string) => number, text: string, max: number): string[] {
  const tokens = text.match(/[⺀-鿿豈-﫿　-〿＀-￯]|[^\s⺀-鿿豈-﫿　-〿＀-￯]+|\s+/g) ?? [];
  const lines: string[] = [];
  let line = "";
  for (const tk of tokens) {
    const next = line + tk;
    if (!line.trim() || width(next) <= max || NO_START.test(tk)) {
      line = next;
      continue;
    }
    const open = NO_END.exec(line)?.[0] ?? "";
    lines.push(line.slice(0, line.length - open.length).trimEnd());
    line = open + tk.trimStart();
  }
  lines.push(line.trimEnd());
  // a single word wider than the line (a long English word): cut it by letters
  return lines.flatMap((l) => {
    if (!l) return [];
    if (width(l.replace(HANGING, "")) <= max) return [l];
    const out: string[] = [];
    let part = "";
    for (const ch of l) {
      if (part && width(part + ch) > max && !NO_START.test(ch)) {
        out.push(part);
        part = "";
      }
      part += ch;
    }
    return part ? [...out, part] : out;
  });
}
