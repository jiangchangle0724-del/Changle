// What a computer brings to any page of the app: files let go of over it, and what was copied somewhere else and is pasted
// here, a screenshot or the transactions off a bank's own page (src/core/pasted.ts). It is on its way to 导入账单 (Import.tsx),
// which takes it as if it had been chosen there. Without this a browser opens a file dropped on a page in the page's place,
// and the app is gone. Fetched once the page stands, on a computer or a tablet (screen.tsx, `useBrought`); a phone has it with
// the import screen itself.
import type { Pasted } from "../../../src/core/pasted";
import { t } from "../i18n";

export type Brought = { files: File[] } | { pasted: Pasted };

let waiting: Brought | null = null, shut = false;
/** What was brought, once: for the import screen, when it comes. */
export function takeBrought(): Brought | null {
  const what = waiting;
  waiting = null;
  return what;
}
/** The import screen has another statement in hand: nothing is taken until it is done with that one. */
export function shutOut(is: boolean): void {
  shut = is;
}

/** Words with amounts in them, more than one: a list, or a table. (A copied file brings its name along, a picture of a table the table.) */
const isList = (text: string): boolean => (text.match(/\d[.,]\d\d(?!\d)/g)?.length ?? 0) > 1;
/** More of a page's making than this is no list of transactions. */
const MOST = 8_000_000;
const made = (text: string, html: string): Brought | null => (isList(text) ? { pasted: { text: text.slice(0, MOST), html: html.length > MOST ? "" : html } } : null);

/** The clipboard, asked for with the browser's own question; "asked": it may not be looked into, and the keys do it. */
export async function clipboard(): Promise<Brought | "asked" | null> {
  try {
    const items = await navigator.clipboard.read(), files: File[] = [];
    const said = async (type: string): Promise<string> => { for (const item of items) if (item.types.includes(type)) return (await item.getType(type)).text(); return ""; };
    const list = made(await said("text/plain"), await said("text/html"));
    if (list) return list;
    for (const item of items) for (const type of item.types) if (type.startsWith("image/") && !files.length) files.push(new File([await item.getType(type)], "pasted.png", { type }));
    return files.length ? { files } : null;
  } catch {
    return "asked";
  }
}

const hasFiles = (e: DragEvent): boolean => !!e.dataTransfer?.types.includes("Files");
const takes = (): boolean => !shut && !document.querySelector("dialog[open]");
const ways = new Set<() => void>();
const hand = (what: Brought): void => { waiting = what; for (const go of ways) go(); dispatchEvent(new Event("brought")); };
let timer = 0;
const away = (): void => { clearTimeout(timer); delete document.documentElement.dataset.drop; };
const over = (e: DragEvent): void => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  e.dataTransfer!.dropEffect = takes() ? "copy" : "none";
  if (!takes()) return away();
  document.documentElement.dataset.drop = t("dropHere");
  // (held over the page it says so several times a second; no browser says for certain when it has gone)
  clearTimeout(timer);
  timer = window.setTimeout(away, 500);
};
const drop = (e: DragEvent): void => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  away();
  const files = [...e.dataTransfer!.files];
  if (files.length && takes()) hand({ files });
};
const paste = (e: ClipboardEvent): void => {
  if (!takes() || (e.target instanceof Element && e.target.closest("input, textarea, [contenteditable]"))) return;
  const data = e.clipboardData, files = [...(data?.files ?? [])], what = made(data?.getData("text/plain") ?? "", data?.getData("text/html") ?? "") ?? (files.length ? { files } : null);
  if (what) e.preventDefault(), hand(what);
};

/** Taken from now on, until what comes back is called. `go`: to the import screen (which does it for itself while it is open, whatever is round it). */
export function bringing(go: () => void): () => void {
  if (!ways.size) addEventListener("dragover", over), addEventListener("drop", drop), addEventListener("paste", paste);
  ways.add(go);
  return () => {
    if (!ways.delete(go) || ways.size) return;
    away();
    removeEventListener("dragover", over);
    removeEventListener("drop", drop);
    removeEventListener("paste", paste);
  };
}
