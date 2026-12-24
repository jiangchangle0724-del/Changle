// 翻页不闪白 (T107): a page that opens from another holds its first frame until it's drawn (`blocking="render"`, put on
// its scripts by src/server/worker.ts `held`), so the one before stays in sight and nothing blank is seen between the
// two. But only on a phone that has that page's scripts already: on any other there would be nothing to look at while
// they come, and there the opening screen is better. Which ones it has, the phone says in a cookie, which goes along
// when a page is asked for: a build, and the names of its pages. The buyer's app and the merchant's are built apart (b…
// and m…), so it may say two. It says nothing of whose phone it is, and is counted nowhere.
export const HAS_COOKIE = "tuan-has";
export const HAS_DAYS = 7;

/** …and that it can take a page the browser may keep whole to go back to (T124, src/client/has.ts saysItKeeps). */
export const KEEPS = "k";

/** By build, the pages whose scripts are there (and KEEPS, with none). */
export type Has = Map<string, Set<string>>;

const SAID_RE = new RegExp(`(?:^|;\\s*)${HAS_COOKIE}=([\\w.~]{1,600})(?:;|$)`);
const BUILD_RE = /^[bm][A-Z0-9]{8}$/;
const NAME_RE = /^[a-z]{1,12}$/;

/** What the phone said, from its cookies. */
export function readHas(cookies: string | null | undefined): Has {
  const has: Has = new Map();
  for (const one of (SAID_RE.exec(cookies ?? "")?.[1] ?? "").split("~")) {
    const [build, ...names] = one.split(".");
    if (one === KEEPS) has.set(KEEPS, new Set());
    else if (BUILD_RE.test(build)) has.set(build, new Set(names.filter((name) => NAME_RE.test(name))));
  }
  return has;
}

/** …as the cookie's text. */
const hasText = (has: Has): string => [...has].map(([one, pages]) => [one, ...pages].join(".")).join("~");
export const withKeeps = (had: Has): string => hasText(new Map([...had, [KEEPS, new Set()]]));
/** …with these pages of this build too: an older build of the same app is forgotten. */
export function withPages(had: Has, build: string, names: readonly string[]): string {
  const has: Has = new Map([...had].filter(([one]) => one === build || one[0] !== build[0]));
  has.set(build, new Set([...(has.get(build) ?? []), ...names]));
  return hasText(has);
}
