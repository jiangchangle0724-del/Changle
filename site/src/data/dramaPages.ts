import { SCENES } from "./drama";
import { sceneGuide, type SceneGuide } from "./dramaGuide";
import { SCRIPTS, type SceneScript } from "./dramaScripts";

/**
 * 戏精大赏's book, a page a scene: what its roles are called (in Chinese, the same on every phone), their
 * lines, and how to play them. The build writes each page to a file of its own (scripts/postbuild.ts), so a
 * phone at the table fetches the one that's on, about 3 KB, and not the book (party/drama/book.ts).
 */
export type BookPage = { roles: string[]; script?: SceneScript; guide?: SceneGuide };

export function pageOf(id: string): BookPage | null {
  const s = SCENES.find((x) => x.id === id);
  return s ? { roles: s.roles.map((r) => r.name.zh), script: SCRIPTS[id], guide: sceneGuide(id) } : null;
}
