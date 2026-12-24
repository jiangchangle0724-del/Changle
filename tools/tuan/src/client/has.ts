// Which pages' scripts this phone has, said to the server (src/engine/has.ts): a page it can draw at once holds its
// first frame until it's drawn, so nothing blank shows between two pages.
import { BASE } from "../base";
import { HAS_COOKIE, HAS_DAYS, readHas, withPages } from "../engine/has";

/** The app this document runs, by its script's name ("": npm run dev, whose names stay the same whatever is in them). */
const build = document.querySelector<HTMLMetaElement>('meta[name="build"]')?.content ?? "";
const said = new Set<string>();

/** These pages' scripts are here, and the styles they wear. `of`: the app they're of, where it isn't this one (ahead.ts). */
export function hasPages(names: readonly string[], of = build): void {
  if (!of || names.every((name) => said.has(of + name))) return;
  for (const name of names) said.add(of + name);
  try {
    document.cookie = `${HAS_COOKIE}=${withPages(readHas(document.cookie), of, names)}; path=${BASE}; max-age=${HAS_DAYS * 86_400}; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
  } catch {
    // (a phone that keeps nothing: its pages open as they did)
  }
}
