import { useEffect, useSyncExternalStore } from "react";
import type { RoleGuide, SceneGuide } from "../../data/dramaGuide";
import type { BookPage } from "../../data/dramaPages";
import { hasScript, pagePath } from "../../data/dramaScriptIds";
import type { RoleScript, SceneScript } from "../../data/dramaScripts";
import type { T } from "../../i18n";
import type { DramaView } from "../../shared/protocol";

/*
 * The book (every scene's lines, and how to play each role) is most of what the game weighs, and a
 * table reads one page of it at a time. So a screen fetches the page that's on as the scene is dealt
 * (3 KB, where the book and the library behind it were 600), and whatever reads from it is drawn again
 * when it comes. Until then a card says less, and a line says it's on its way (CueCard.tsx). On a slow
 * line that used to be the whole first act (the iPhone film of Dec 22).
 */

const pages = new Map<string, BookPage>();
const asked = new Map<string, Promise<void>>();
let book: typeof import("../../data/dramaBook") | null = null;
let opening: Promise<void> | null = null;
let version = 0;
const readers = new Set<() => void>();
const came = () => {
  version++;
  readers.forEach((f) => f());
};

/** All of it, at once. */
export function openBook(): Promise<void> {
  return (opening ??= import("../../data/dramaBook").then(
    (b) => {
      book = b;
      came();
    },
    // (no signal just now: whoever needs it next asks again)
    () => {
      opening = null;
    },
  ));
}

const isPage = (x: unknown): x is BookPage => !!x && Array.isArray((x as BookPage).roles);

/** One scene's page; where the build hasn't written them (a dev server), or it can't be had, the book. */
function openPage(id: string): Promise<void> {
  if (book || pages.has(id)) return Promise.resolve();
  const had = asked.get(id);
  if (had) return had;
  const p = fetch(`/${pagePath(id)}`, { cache: "no-cache" })
    .then((r) => (r.ok ? (r.json() as Promise<unknown>) : null))
    .catch(() => null)
    .then((page) => {
      asked.delete(id);
      if (!isPage(page)) return openBook();
      pages.set(id, page);
      came();
    });
  asked.set(id, p);
  return p;
}

const watch = (f: () => void) => {
  readers.add(f);
  return () => {
    readers.delete(f);
  };
};

/**
 * Fetches the page of the scene that's on, and draws this again when it's here. Each new moment of the
 * act asks again, if it never came. `whole`: this phone holds the whole game, and may be somewhere with
 * no signal by the next act: it gets the rest of the book too, once the first page is in.
 */
export function useBook(v: Pick<DramaView, "round" | "phase" | "scene">, whole = false) {
  // (one written at the table, or by the AI, brings its own lines)
  const id = v.scene && !v.scene.lines && hasScript(v.scene.id) ? v.scene.id : null;
  useEffect(() => {
    if (id) void openPage(id);
  }, [id, v.round, v.phase]);
  const rest = whole && v.phase === "act";
  useEffect(() => {
    if (!rest) return;
    const t = window.setTimeout(() => void openBook(), 4000);
    return () => window.clearTimeout(t);
  }, [rest, v.round]);
  useSyncExternalStore(watch, () => version);
}

const pageFor = (id: string | null | undefined): BookPage | null => (id ? (pages.get(id) ?? book?.pageOf(id) ?? null) : null);
const place = (p: BookPage | null, role: T | null | undefined) => (p && role ? p.roles.indexOf(role.zh) : -1);

export const sceneGuide = (id: string | null | undefined): SceneGuide | undefined => pageFor(id)?.guide;
export const sceneScript = (id: string | null | undefined): SceneScript | undefined => pageFor(id)?.script;
export function roleGuide(id: string | null | undefined, role: T | null | undefined): RoleGuide | undefined {
  const p = pageFor(id);
  return p?.guide?.roles[place(p, role)];
}
export function roleScript(id: string | null | undefined, role: T | null | undefined): RoleScript | undefined {
  const p = pageFor(id);
  return p?.script?.roles[place(p, role)];
}
