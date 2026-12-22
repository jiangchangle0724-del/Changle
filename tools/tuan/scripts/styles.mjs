// One stylesheet is written for all of the tool's pages (src/client/styles.css), and a third of it is the
// merchant's own. A buyer's phone downloads only what a buyer's pages can use: the same rules in the same
// order, without the ones that need a class no buyer's script has a word of. Nothing is moved, so what wins
// over what stays as it is; the merchant's pages get all of it.

/** The end of the string that starts at `at`. */
function stringEnd(css, at) {
  for (let i = at + 1; i < css.length; i++) {
    if (css[i] === "\\") i++;
    else if (css[i] === css[at]) return i;
  }
  return css.length;
}
/** Where one of `stops` comes next from `at`, outside of strings and brackets. */
function next(css, at, stops) {
  let depth = 0;
  for (let i = at; i < css.length; i++) {
    const ch = css[i];
    if (ch === "\\") i++;
    else if (ch === '"' || ch === "'") i = stringEnd(css, i);
    else if (depth === 0 && stops.includes(ch)) return i;
    else if (ch === "(" || ch === "[") depth++;
    else if (ch === ")" || ch === "]") depth--;
  }
  return css.length;
}
/** The "}" that closes the "{" at `at`. */
function blockEnd(css, at) {
  let depth = 0;
  for (let i = at; i < css.length; i++) {
    if (css[i] === "\\") i++;
    else if (css[i] === '"' || css[i] === "'") i = stringEnd(css, i);
    else if (css[i] === "{") depth++;
    else if (css[i] === "}" && --depth === 0) return i;
  }
  throw new Error("styles: a block that never closes");
}
function split(text) {
  const parts = [];
  for (let at = 0; at <= text.length; ) {
    const end = next(text, at, ",");
    parts.push(text.slice(at, end));
    at = end + 1;
  }
  return parts;
}
/** A selector without what stands in brackets: `.a:is(.b, .c)[x]` needs `.a`, and either of the others. */
function outside(selector) {
  let out = "";
  for (let i = 0; i < selector.length; i++) {
    if (selector[i] === "(" || selector[i] === "[") {
      const close = selector[i] === "(" ? ")" : "]";
      let depth = 1;
      while (depth && ++i < selector.length) {
        if (selector[i] === '"' || selector[i] === "'") i = stringEnd(selector, i);
        else if (selector[i] === (close === ")" ? "(" : "[")) depth++;
        else if (selector[i] === close) depth--;
      }
    } else out += selector[i];
  }
  return out;
}
const classesOf = (selector) => [...outside(selector).matchAll(/\.((?:[\w-]|\\.)+)/g)].map((m) => m[1].replace(/\\/g, ""));

/** The rules of `css` whose classes `has` knows. */
export function stylesFor(css, has) {
  let out = "";
  for (let at = 0; at < css.length; ) {
    const end = next(css, at, "{;");
    if (end >= css.length) {
      out += css.slice(at);
      break;
    }
    const head = css.slice(at, end);
    if (css[end] === ";") {
      out += css.slice(at, end + 1);
      at = end + 1;
      continue;
    }
    const close = blockEnd(css, end);
    const body = css.slice(end + 1, close);
    const name = /^\s*@([\w-]+)/.exec(head)?.[1];
    if (name && ["media", "supports", "layer", "container"].includes(name)) {
      const inside = stylesFor(body, has);
      if (inside.trim()) out += `${head}{${inside}}`;
    } else if (name) out += css.slice(at, close + 1);
    else {
      const kept = split(head).filter((selector) => classesOf(selector).every(has));
      if (kept.length) out += `${kept.join(",")}{${body}}`;
    }
    at = close + 1;
  }
  return out;
}

/** …and without the motion nothing left asks for (`used`: the pages' scripts, which may name one too). */
export function motionFor(css, used) {
  const plain = css.replace(/@(?:-webkit-)?keyframes [\w-]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "");
  return css.replace(/@(?:-webkit-)?keyframes ([\w-]+)\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, (block, name) => (new RegExp(`(?<![\\w-])${name}(?![\\w-])`).test(plain) || used.includes(name) ? block : ""));
}

/** Every word a class could be in some scripts. */
export const wordsIn = (texts) => new Set(texts.flatMap((text) => text.match(/[A-Za-z][\w-]*/g) ?? []));
