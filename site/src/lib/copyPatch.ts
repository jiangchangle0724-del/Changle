import { emptyCopy, type CopyMap } from "../shared/copy";

/**
 * Swaps the owner's edits into the page (lib/copy.ts): every text node whose words, spaces aside,
 * are exactly an edited text, now and whenever the page changes. An edit counts on pages in both
 * languages (the site often shows a name in both); where he edited the same words differently on
 * each, the page's language wins. A node keeps what it said before, so a reset puts it back.
 * A sentence cut in pieces for its line breaks (home/wish/Clauses.tsx) is one text: the new words go
 * in its first piece, and the others say nothing.
 */
const was = new WeakMap<Text, string>();
const wrote = new WeakMap<Text, string>();
let all: CopyMap = emptyCopy();
let words: Record<string, string> = {};
let watch: MutationObserver | null = null;
let langWatch: MutationObserver | null = null;
/** the editor's own sheet, and whatever people type into, stay as they are */
const SKIP = "script,style,textarea,[contenteditable],[data-copy-off]";

/** a text without the marks that say where its lines may end, or may not (a card's words: games/truthRules.ts, party/punchline/show/words.ts) */
const bare = (s: string) => s.replace(/[\u200b\u2060]/g, "");

const CUT = ".clauses";
/** the sentence a node is a piece of, if it is one */
const cutOf = (n: Text) => n.parentElement?.closest<HTMLElement>(CUT) ?? null;
function piecesOf(e: Element): Text[] {
  const out: Text[] = [];
  each(e, (n) => out.push(n));
  return out;
}

export const pageLang = (): "zh" | "en" => (document.documentElement.lang.startsWith("zh") ? "zh" : "en");

function put(n: Text, to: string) {
  was.set(n, n.nodeValue ?? "");
  wrote.set(n, to);
  n.nodeValue = to;
}

function swapCut(e: HTMLElement) {
  const pieces = piecesOf(e);
  if (pieces.every((n) => wrote.get(n) === n.nodeValue)) return;
  // (React wrote over one of them: the others say what they said again, and all of it is looked at anew)
  pieces.forEach(restore);
  const core = pieces.map((n) => n.nodeValue).join("").trim();
  const to = core ? words[bare(core)] : undefined;
  const mine = to !== undefined && to !== core && !e.closest(SKIP);
  e.toggleAttribute("data-said", mine);
  if (mine) pieces.forEach((n, i) => put(n, i ? "" : to));
}

function swap(n: Text) {
  const cut = cutOf(n);
  if (cut) return swapCut(cut);
  const v = n.nodeValue ?? "";
  if (bare(wrote.get(n) ?? "\0") === bare(v)) return;
  // React wrote over a node we had changed: what it says now is the original
  was.delete(n);
  wrote.delete(n);
  const core = v.trim();
  const to = core ? words[bare(core)] : undefined;
  if (to === undefined || to === core || n.parentElement?.closest(SKIP)) return;
  put(n, v.replace(core, to));
}

function restore(n: Text) {
  const w = wrote.get(n);
  if (w === undefined) return;
  if (bare(n.nodeValue ?? "") === bare(w)) n.nodeValue = was.get(n) ?? w;
  was.delete(n);
  wrote.delete(n);
}

function each(root: Node, f: (n: Text) => void) {
  if (root.nodeType === Node.TEXT_NODE) return f(root as Text);
  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) f(n as Text);
}

function relang() {
  const l = pageLang();
  words = { ...all[l === "zh" ? "en" : "zh"], ...all[l] };
  // (our own writes below aren't news to the observer)
  watch?.disconnect();
  each(document.body, restore);
  document.querySelectorAll(`${CUT}[data-said]`).forEach((e) => e.removeAttribute("data-said"));
  if (!Object.keys(words).length) return;
  each(document.body, swap);
  watch ??= new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === "characterData") swap(r.target as Text);
      else r.addedNodes.forEach((n) => each(n, swap));
    }
  });
  watch.observe(document.body, { subtree: true, childList: true, characterData: true });
}

export function applyCopy(m: CopyMap) {
  all = m;
  relang();
  if (!langWatch) {
    langWatch = new MutationObserver(relang);
    langWatch.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  }
}

const allOf = (n: Text) => {
  const cut = cutOf(n);
  return cut ? piecesOf(cut) : [n];
};
/** What a text says now, and what it said before an edit, spaces aside (for the editor, account/CopyEditor.tsx). */
export const sayingOf = (n: Text) => bare(allOf(n).map((x) => x.nodeValue).join("")).trim();
export const originalOf = (n: Text) => bare(allOf(n).map((x) => was.get(x) ?? x.nodeValue).join("")).trim();
