// The stylesheet for a round that lies on its side (src/client/turned.ts): on a phone whose page won't turn, the
// round's picture is turned a quarter by itself, and the page round it is still upright. Every rule that asks how
// wide, how high or which way up the page is would then answer for the page, not the picture. So the build says each
// of those twice: once for a page that isn't turned, as it's written, and once for one that is (`is-turned` on the
// root), asking the same of the other side.
//
//   @media (orientation: landscape) and (max-height: 600px) { .controls { … } }
//
//     @media (orientation: landscape) and (max-height: 600px) { :where(:root:not(.is-turned)) .controls { … } }
//     @media (orientation: portrait) and (max-width: 600px) { :where(:root.is-turned) .controls { … } }
//
// (`:where` weighs nothing, so what wins over what stays as it was.) Sizes by the screen are written with --dvh and
// --vw, and its edges with --safe-*: styles.css has them the other way round for a turned page (tests/turned.test.ts
// looks after both).

const ASKS = /\b(?:min-|max-)?(?:width|height)\b|\borientation\b/;
const SIDES = { width: "height", height: "width", landscape: "portrait", portrait: "landscape" };
const swap = (query) => query.replace(/\b(width|height|landscape|portrait)\b/g, (word) => SIDES[word]);

/** The statements of a stylesheet, or of a block in one: each its text up to the block, and what's in it (null: no block). */
function statements(css) {
  const out = [];
  let from = 0;
  let depth = 0;
  let open = -1;
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === "/" && css[i + 1] === "*") {
      i = css.indexOf("*/", i + 2) + 1;
      if (i === 0) throw new Error("a comment that never ends");
    } else if (c === '"' || c === "'") {
      for (i++; css[i] !== c; i++) {
        if (css[i] === "\\") i++;
        if (i >= css.length) throw new Error("a string that never ends");
      }
    } else if (c === "{") {
      if (depth++ === 0) open = i;
    } else if (c === "}") {
      if (--depth < 0) throw new Error(`one } too many: ${css.slice(Math.max(0, i - 60), i + 1)}`);
      if (depth === 0) {
        out.push({ head: css.slice(from, open), body: css.slice(open + 1, i) });
        from = i + 1;
      }
    } else if (c === ";" && depth === 0) {
      out.push({ head: css.slice(from, i + 1), body: null });
      from = i + 1;
    }
  }
  if (depth) throw new Error("a { that never closes");
  if (css.slice(from).trim()) out.push({ head: css.slice(from), body: null });
  return out;
}

/** A list's parts, at its own commas (not those in :is(…) or [data-x="a,b"]). */
function parts(list) {
  const out = [""];
  let depth = 0;
  for (const c of list) {
    if (c === "(" || c === "[") depth++;
    if (c === ")" || c === "]") depth--;
    if (c === "," && depth === 0) out.push("");
    else out[out.length - 1] += c;
  }
  return out;
}

const bare = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "").trim();

/** The rules of a block, each only for a page that is (or isn't) turned. */
function only(body, turned) {
  const root = turned ? ".is-turned" : ":not(.is-turned)";
  return statements(body)
    .map(({ head, body: inside }) => {
      const said = bare(head);
      if (inside === null) return said;
      if (said.startsWith("@media") || said.startsWith("@supports")) return `${said} {${only(inside, turned)}}`;
      if (said.startsWith("@")) throw new Error(`${said}: not inside a rule about the screen's size`);
      const selectors = parts(said).map((one) => {
        const selector = one.trim();
        const top = /^(:root|html)(?![\w-])/.exec(selector);
        return top ? `${top[0]}:where(${root})${selector.slice(top[0].length)}` : `:where(:root${root}) ${selector}`;
      });
      return `${selectors.join(", ")} {${inside}}`;
    })
    .join("\n");
}

export function turnable(css) {
  return statements(css)
    .map(({ head, body }) => {
      const said = bare(head);
      if (body === null || !said.startsWith("@media") || !ASKS.test(said)) return body === null ? head : `${head}{${body}}`;
      return `\n${said} {\n${only(body, false)}\n}\n${swap(said)} {\n${only(body, true)}\n}`;
    })
    .join("");
}
