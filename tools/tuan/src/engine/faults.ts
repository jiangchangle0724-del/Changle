// 出错了我们自己知道 (T135): what breaks on somebody's phone, or on the server, is told to the site, so it's mended before anybody
// has to say so (most never would: they just leave). What's kept is what a mend needs and no more: the kind of fault, where in
// our own scripts, on which kind of page, in which browser, how many times that day. Never who, which address, or what was on
// the page: of an error's words, only the browser's own.

export interface Fault {
  /** "TypeError: Cannot read properties of null (reading 'length')" */
  what: string;
  /** where in our scripts, the innermost first: "chunk-AB12CD34.js:1:20345 < main-EF56GH78.js:1:99"; of the server's own, what it was doing */
  place: string;
  /** which kind of page: "home", "s/:/book", "my/t/:"; "server" */
  page: string;
}
/** A fault as the owner sees it: the last days' together. */
export interface FaultSeen extends Fault {
  n: number;
  browsers: string[];
  firstAt: number;
  lastAt: number;
}

const WHAT_MAX = 140;
/**
 * An error's words with nothing left in them that could be somebody's: addresses, what's in double quotes, long numbers and
 * whatever isn't in plain letters are cut. What's in single quotes stays where it's a name in a program ('length').
 */
export function plainWords(words: string): string {
  return words
    .replace(/[^\x20-\x7e]+/g, " … ")
    .replace(/[\w.+-]+@[\w.-]+/g, "…")
    .replace(/\b[a-z][a-z+.-]*:\/\/\S+/gi, "…")
    .replace(/"[^"]*(?:"|$)/g, "…")
    .replace(/'([^']*)(?:'|$)/g, (_, inside: string) => (/^[A-Za-z_$][\w$.-]{0,30}$/.test(inside) && !/\d{3}/.test(inside) ? `'${inside}'` : "…"))
    .replace(/\d{3,}/g, "#")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, WHAT_MAX);
}

/** Where in our own scripts an error came from, three places at most; "" where none is ours (a browser's extension, WeChat's own script). */
export const ourPlaces = (stack: string): string =>
  [...stack.matchAll(/\/tuan\/assets\/([\w-]{1,40}\.js):(\d{1,7}):(\d{1,7})/g)]
    .slice(0, 3)
    .map(([, file, line, column]) => `${file}:${line}:${column}`)
    .join(" < ");

/** Nothing of ours to mend: no network, a page left before its answer came, a script that couldn't be fetched (the page says so itself: src/client/ui/lazy.tsx). */
const NOT_OURS = /^(?:AbortError|NetworkError|TimeoutError)\b|failed to fetch|load failed|network ?error|network connection|cancell?ed|aborted|importing a module script|dynamically imported module/i;

/** What to tell of an error, or null: not one of ours. */
export function faultOf(error: Error, page: string): Fault | null {
  if ((error as { code?: unknown }).code === "network") return null;
  const said = `${error.name}: ${error.message}`;
  const place = ourPlaces(error.stack ?? "");
  return place && !NOT_OURS.test(said) ? { what: plainWords(said), place, page } : null;
}

/** The fixed words of the app's addresses (src/engine/routes.ts); anything else in one is a name or a code. */
const WORDS = new Set("shops privacy cart me s t o b q c book line custom sell hall my orders goods shop owner growth weekly apply take edit new customers pay report bookings booking screen codes customs words top run".split(" "));
const NAMED = new Set(["s", "t", "o", "b", "q", "c", "new", "take"]);
/** Which kind of page an address is, whose it is left out: "home", "s/:/book", "my/t/:/edit" (`parts`: after /tuan, split at "/"). */
export const kindOfPage = (parts: readonly string[]): string => parts.slice(0, 5).map((part, at) => (WORDS.has(part) && !NAMED.has(parts[at - 1]) ? part : ":")).join("/") || "home";

const PLACE_RE = /^[\w-]{1,40}\.js:\d{1,7}:\d{1,7}(?: < [\w-]{1,40}\.js:\d{1,7}:\d{1,7}){0,2}$/;
const PAGE_RE = /^(?:[a-z]{1,10}|:)(?:\/(?:[a-z]{1,10}|:)){0,4}$/;
/** What a phone tells, looked at again here. */
export function readFault(input: Record<string, unknown> | null): Fault | null {
  const { what, place, page } = input ?? {};
  if (typeof what !== "string" || typeof place !== "string" || typeof page !== "string" || !PLACE_RE.test(place) || !PAGE_RE.test(page)) return null;
  const plain = plainWords(what);
  return plain ? { what: plain, place, page } : null;
}

const major = (found: RegExpExecArray | null): string => found?.[1] ?? "";
/** Which browser on what, as somebody would say it: "WeChat 8.0 · iOS 17", "Chrome 131 · Android 14", "Safari 18 · Mac". */
export function browserOf(agent: string): string {
  const apps: [string, RegExp][] = [
    ["WeChat", /MicroMessenger\/(\d+\.\d+)/],
    ["RedNote", /xhsdiscover|discover\/(\d+)/i],
    ["Instagram", /Instagram (\d+)/],
    ["Facebook", /FBAV\/(\d+)/],
    ["Edge", /Edg(?:A|iOS)?\/(\d+)/],
    ["Samsung", /SamsungBrowser\/(\d+)/],
    ["Firefox", /(?:Firefox|FxiOS)\/(\d+)/],
    ["Chrome", /(?:Chrome|CriOS)\/(\d+)/],
    ["Safari", /Version\/(\d+)\S* (?:Mobile\/\S+ )?Safari/],
  ];
  const app = apps.find(([, found]) => found.test(agent));
  const on = /iPhone|iPad|iPod/.test(agent)
    ? `iOS ${major(/OS (\d+)[_\d]* like Mac/.exec(agent))}`
    : /Android/.test(agent)
      ? `Android ${major(/Android (\d+)/.exec(agent))}`
      : /Macintosh/.test(agent) ? "Mac" : /Windows/.test(agent) ? "Windows" : /Linux|CrOS/.test(agent) ? "Linux" : "";
  return [app && `${app[0]} ${major(app[1].exec(agent))}`, on].map((part) => (part || "").trim()).filter(Boolean).join(" · ") || "?";
}
