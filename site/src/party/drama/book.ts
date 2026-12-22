import { useEffect, useSyncExternalStore } from "react";
import type { RoleGuide, SceneGuide } from "../../data/dramaGuide";
import type { RoleScript, SceneScript } from "../../data/dramaScripts";
import type { T } from "../../i18n";

/*
 * The book (every scene's lines, and how to play each role) is most of what the game weighs, and
 * nobody needs it before a card is turned over. Each screen opens it once it is in, and whatever
 * reads from it is drawn again when it comes. Until then a card says less, and a line says it's on
 * its way (CueCard.tsx).
 */

let book: typeof import("../../data/dramaBook") | null = null;
let opening: Promise<void> | null = null;
const readers = new Set<() => void>();

export function openBook(): Promise<void> {
  return (opening ??= import("../../data/dramaBook").then(
    (b) => {
      book = b;
      readers.forEach((f) => f());
    },
    // (no signal just now: whoever needs it next asks again)
    () => {
      opening = null;
    },
  ));
}

const watch = (f: () => void) => {
  readers.add(f);
  return () => {
    readers.delete(f);
  };
};

/** Opens the book and draws this again when it's here. `moment`: each new one asks again, if it never came. */
export function useBook(moment: string): boolean {
  useEffect(() => {
    void openBook();
  }, [moment]);
  return useSyncExternalStore(watch, () => book !== null);
}

export const sceneGuide = (id: string | null | undefined): SceneGuide | undefined => book?.sceneGuide(id);
export const roleGuide = (id: string | null | undefined, role: T | null | undefined): RoleGuide | undefined => book?.roleGuide(id, role);
export const roleScript = (id: string | null | undefined, role: T | null | undefined): RoleScript | undefined => book?.roleScript(id, role);
export const sceneScript = (id: string | null | undefined): SceneScript | undefined => (id ? book?.SCRIPTS[id] : undefined);
