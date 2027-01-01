// Every color-mix() of colours that never change, worked out while the pages are built, with the colour it makes in its
// place (T219; the same step 心里有数 has, tools/moneylens/scripts/mix.mjs). A browser without color-mix (an iPhone before
// iOS 16.2, Chrome before 111, so some phones' WeChat too) drops whatever has one: no field had a box there, the bar at
// the bottom let the goods show through, and the sun over the home page's headline was a black half-moon. It is also less
// to send, and less for a phone to work out. What mixes a colour that is only known on the page (a shop's own, a kind's)
// stays a color-mix, with the nearest plain colour behind it.

/** Where the parenthesis opened just before `from` closes. */
function closing(text, from) {
  for (let depth = 1, at = from; at < text.length; at++) if ((depth += text[at] === "(" ? 1 : text[at] === ")" ? -1 : 0) === 0) return at;
  throw new Error(`A color-mix that does not end: ${text.slice(from, from + 60)}`);
}
/** `text` at its commas that are in no parenthesis. */
function parts(text) {
  const found = [""];
  let depth = 0;
  for (const c of text) {
    depth += c === "(" ? 1 : c === ")" ? -1 : 0;
    if (c === "," && depth === 0) found.push("");
    else found[found.length - 1] += c;
  }
  return found.map((part) => part.trim());
}

const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const encoded = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
/** The two ways the styles mix, from sRGB (0 to 1) and back. */
const SPACES = {
  srgb: [(rgb) => rgb, (rgb) => rgb],
  oklab: [
    (rgb) => {
      const [r, g, b] = rgb.map(linear);
      const [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map(Math.cbrt);
      return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
    },
    ([L, a, b]) => {
      const [l, m, s] = [L + 0.3963377774 * a + 0.2158037573 * b, L - 0.1055613458 * a - 0.0638541728 * b, L - 0.0894841775 * a - 1.291485548 * b].map((c) => c ** 3);
      return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(encoded);
    },
  ],
};

/** A colour as [red, green, blue, alpha], 0 to 1, or null when it is known only on the page. `fixed` holds the tokens that never change. */
function colour(text, fixed) {
  if (text === "transparent") return [0, 0, 0, 0];
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(text)?.[1];
  if (hex) return [...(hex.length === 3 ? hex.replace(/./g, "$&$&") : hex).padEnd(8, "f").matchAll(/../g)].map(([two]) => parseInt(two, 16) / 255);
  const token = /^var\((--[\w-]+)\)$/.exec(text)?.[1];
  if (token) return fixed.has(token) ? colour(fixed.get(token), fixed) : null;
  if (!text.startsWith("color-mix(") || closing(text, 10) !== text.length - 1) return null;
  const [space, ...two] = parts(text.slice(10, -1));
  const [to, from] = SPACES[/^in (\w+)$/.exec(space)?.[1]] ?? [];
  const [first, second] = two.map((part) => /^(.*?)(?: ([\d.]+)%)?$/s.exec(part));
  if (!to || two.length !== 2 || first[2] === undefined || second[2] !== undefined) throw new Error(`A color-mix written another way than the others: ${text}`);
  const a = colour(first[1], fixed), b = colour(second[1], fixed), share = first[2] / 100;
  if (!a || !b) return null;
  // (what is see-through weighs as little as it is seen)
  const alpha = a[3] * share + b[3] * (1 - share), [x, y] = [a, b].map((c) => to(c.slice(0, 3)));
  return [...from(x.map((v, i) => (alpha ? (v * a[3] * share + y[i] * b[3] * (1 - share)) / alpha : 0))).map((c) => Math.min(1, Math.max(0, c))), alpha];
}
const written = ([r, g, b, alpha]) => {
  const rgb = [r, g, b].map((c) => Math.round(c * 255));
  return alpha > 0.9999 ? `#${rgb.map((c) => c.toString(16).padStart(2, "0")).join("")}` : `rgba(${rgb.join(", ")}, ${Number(alpha.toFixed(4))})`;
};

/** A stylesheet as its rules, one inside the other: `[what stands before the brace, the rules or the text in it]`; what stands between them as text. */
function rulesIn(css) {
  const found = [];
  for (let at = 0; at < css.length; ) {
    const open = css.indexOf("{", at), stop = css.indexOf(";", at);
    if (open < 0) { found.push(css.slice(at)); break; }
    // (a line of its own, as @charset)
    if (stop >= 0 && stop < open) { found.push(css.slice(at, stop + 1)); at = stop + 1; continue; }
    let depth = 1, end = open + 1;
    for (; depth; end++) depth += css[end] === "{" ? 1 : css[end] === "}" ? -1 : 0;
    const before = css.slice(at, open).trim(), inside = css.slice(open + 1, end - 1);
    found.push([before, /^@(?:media|supports|container)/.test(before) ? rulesIn(inside) : inside]);
    at = end;
  }
  return found;
}
const bare = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");

/** The tokens a stylesheet sets on :root, and which of them stay so on every element, whatever the page does. */
function tokensIn(css) {
  const root = new Map(), moving = new Set();
  const read = (rules, free) => {
    for (const rule of rules) {
      if (typeof rule === "string") continue;
      const [before, inside] = rule;
      if (typeof inside !== "string") { read(inside, false); continue; }
      for (const [, name, value] of inside.matchAll(/(--[\w-]+)\s*:\s*([^;]+)/g)) {
        if (free && before === ":root") root.set(name, value.trim());
        else moving.add(name);
        // (what the whole app sets stands for it where no one colour does)
        if (free && before === "#app") root.set(name, value.trim());
      }
    }
  };
  read(rulesIn(bare(css)), true);
  return { root, fixed: new Map([...root].filter(([name]) => !moving.has(name))) };
}

/** `text` with each of its color-mixes changed to what `make` says of it; one it says nothing of stays, those inside it changed. */
function each(text, make) {
  let made = "", at = 0;
  for (let next; (next = text.indexOf("color-mix(", at)) >= 0; ) {
    const end = closing(text, next + 10) + 1, now = make(text.slice(next, end));
    made += text.slice(at, next) + (now ?? "color-mix(");
    at = now === null ? next + 10 : end;
  }
  return made + text.slice(at);
}

/**
 * What to do to each of the app's stylesheets: `every` is all of them, one after the other, in the order they load. A
 * rule that still mixes has another behind it, for the browsers that cannot: the same with the colour that has the
 * larger part in the mix.
 */
export function mixer(every) {
  const { root, fixed } = tokensIn(every);
  const exact = (whole) => { const made = colour(whole, fixed); return made && written(made); };
  const near = (whole) => {
    const made = colour(whole, root);
    if (made) return written(made);
    const [, first, second] = parts(whole.slice(10, -1)), [, one, share] = /^(.*) ([\d.]+)%$/s.exec(first);
    return each(share >= 50 ? one : second, near);
  };
  const sheet = (rules) => {
    let made = "", without = "";
    // (rules that follow each other share one)
    const close = () => { if (without) made += `@supports not (color: color-mix(in srgb, red, red)) {${without}}`; without = ""; };
    for (const rule of rules) {
      if (typeof rule === "string") { if (rule.trim()) close(); made += rule; continue; }
      const [before, inside] = rule;
      if (typeof inside !== "string") { close(); made += `${before} {${sheet(inside)}}`; continue; }
      const now = each(inside, exact), left = now.split(";").filter((line) => line.includes("color-mix("));
      if (!left.length) close();
      made += `${before} {${now}}`;
      if (left.length && !before.startsWith("@")) without += `${before} {${left.map((line) => each(line, near)).join(";")}}`;
    }
    close();
    return made;
  };
  return (css) => sheet(rulesIn(bare(css)));
}
