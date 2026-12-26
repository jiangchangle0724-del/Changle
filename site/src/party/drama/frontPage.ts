import type { T } from "../../i18n";
import { CAPTIONS, CRITICS, FILLERS, HEADS, QUOTES, type Beat, type Verdict } from "../../data/dramaPaper";
import { ngSide, ngTime } from "../../data/dramaNg";
import { READ_PASS } from "../../data/dramaReadingKinds";
import type { DramaNgEnd, DramaView } from "../../shared/protocol";
import { bowing } from "./awards";
import { hash, type Mood } from "./puppetArt";

/*
 * 客厅日报: what goes on the front page about an act (its words are in data/dramaPaper.ts). Pure, and the
 * same on every phone, on the big screen and again at the end of the night: the rules number the papers
 * (`result.paper`, from a number of the night's own), and each list is gone through in that order.
 */

/** An act, as the paper has it: from the reveal, or from the night's log. */
export type Story = {
  /** which paper this is */
  no: number;
  mode: "show" | "pk" | "classic" | "read";
  cast: { pid: string; role: T }[];
  culprit: string | null;
  /** what the culprit is called: 饼干窃贼 / The cookie thief */
  label?: T;
  caught: boolean;
  quiet?: boolean;
  /** an innocent with most of the votes, and how many */
  framed?: { pid: string; votes: number };
  best: string[];
  stars: Record<string, number>;
  /** roses and tomatoes by the end of the act */
  thrown?: Record<string, [number, number]>;
  /** 不 NG 挑战: the board (`cast` is whoever takes the bow) */
  ng?: DramaNgEnd;
};

export type FrontPage = {
  head: T;
  /** whose photograph it is */
  pid: string;
  role: T;
  mood: Mood;
  caption: T;
  /** a suspect: a black bar over the eyes */
  barred: boolean;
  quote: T;
  critic: T;
  stars: number;
  filler: T;
};

/** A part in the middle of an English sentence: the emperor, a mom, an IT guy. */
const inside = (role: string) => {
  const r = role.replace(/^the /i, "");
  return /^[A-Z][a-z]/.test(r) ? r[0].toLowerCase() + r.slice(1) : r;
};
/** What the culprit is called, with its article: the cookie thief. */
const known = (label: string) => (/^(the|a|an) /i.test(label) ? label.replace(/^The /, "the ") : `the ${label}`);

/** A team, in a sentence: 红队 / the Reds. */
const sideName = (k: number, g: "zh" | "en", cap: (x: string) => string) => (g === "zh" ? ngSide(k).who.zh : cap(ngSide(k).who.en));

/** As a headline has it: Was the Masked Dancer All Along. */
const titled = (x: string) => x.replace(/(^|[\s-])([a-z])(\S*)/g, (all, gap: string, a: string, rest: string) => (/^(the|a|an|and|or|of|in|on|at|to|for|by|with|who|as)$/.test(a + rest) ? all : gap + a.toUpperCase() + rest));

/** What the front page is about, and whom. */
export function beatOf(s: Story): { beat: Beat; pid: string } | null {
  const first = s.cast[0]?.pid;
  if (!first) return null;
  if (s.ng) {
    const won = s.ng.rows.find((r) => r.team === s.ng!.win);
    return { beat: !won ? "ngNone" : won.whys.length ? "ng" : "ngOne", pid: s.cast[s.no % s.cast.length].pid };
  }
  const star = s.best.find((p) => s.cast.some((c) => c.pid === p));
  if (s.mode === "show") {
    const culprit = s.culprit && s.cast.some((c) => c.pid === s.culprit) ? s.culprit : null;
    if (!culprit) return null;
    if (s.quiet) return { beat: "quiet", pid: culprit };
    if (s.cast.length === 1) return { beat: s.caught ? "guessed" : "kept", pid: culprit };
    if (s.caught) return { beat: "caught", pid: culprit };
    // (half the time it's the wronged who make the front page)
    if (s.framed && s.no % 2 === 0) return { beat: "framed", pid: s.framed.pid };
    return { beat: "escaped", pid: culprit };
  }
  if (s.mode === "read") return { beat: (s.stars[first] ?? 0) >= READ_PASS ? "read" : "polite", pid: first };
  if (!star) return s.cast.length > 1 && !s.quiet ? { beat: "tie", pid: first } : null;
  if (s.mode === "pk" && s.best.length > 1) return { beat: "tie", pid: star };
  return { beat: s.mode, pid: star };
}

/** The front page, or none (an act that nobody saw to the end). */
export function frontPage(s: Story, nameOf: (pid: string) => string): FrontPage | null {
  const about = beatOf(s);
  if (!about) return null;
  const { beat, pid } = about;
  const pick = <X,>(list: X[], k = 0): X => list[(s.no + k) % list.length];
  // (a duel's part is a style, a reading's is the piece: nobody plays those)
  const parts = s.mode === "show" || s.mode === "classic";
  const quotes = (list: T[]) => (parts ? list : list.filter((q) => !q.zh.includes("{r}")));
  const role = s.cast.find((c) => c.pid === pid)!.role;
  const stars = s.stars[pid] ?? 0;
  const [roses, tomatoes] = s.thrown?.[pid] ?? [0, 0];
  // (不 NG 挑战: who won, and who came last, if that wasn't them too)
  const won = s.ng?.rows.find((r) => r.team === s.ng!.win);
  const last = won && s.ng!.rows.length > 1 ? s.ng!.rows[s.ng!.rows.length - 1] : undefined;
  const heads = HEADS[beat].filter((h) => (last && !last.out && last.whys.length ? true : !/\{[bkm]\}/.test(h.zh)));
  const verdict: Verdict =
    beat === "ng" || beat === "ngOne" ? "ng" : beat === "ngNone" ? beat : beat === "caught" || beat === "escaped" || beat === "framed" ? beat : tomatoes >= 4 && tomatoes > roses ? "tomatoes" : roses >= 5 ? "roses" : stars >= 4.3 ? "five" : stars >= 3.3 || !stars ? "four" : "less";
  const label = s.label ?? { zh: "坏人", en: "The culprit" };
  const say = (t: T, headline = false): T => {
    const cap = headline ? titled : (x: string) => x;
    const fill = (x: string, g: "zh" | "en") => {
      const words: Record<string, string> = { n: nameOf(pid), c: g === "zh" ? label.zh : cap(known(label.en)), r: g === "zh" ? role.zh : cap(inside(role.en)), v: String(s.framed?.votes ?? 0), l: s.culprit ? nameOf(s.culprit) : "", f: String(roses), t: String(tomatoes), ...(won ? { g: sideName(won.team, g, cap), s: g === "zh" ? ngTime(won.ms, true) : ngTime(won.ms, false).replace(/ s$/, cap(" seconds")) } : {}), ...(last ? { b: sideName(last.team, g, cap), k: String(last.takes), m: String(last.whys.length) } : {}) };
      return x.replace(/\{(\w)\}/g, (_, k: string) => words[k] ?? "");
    };
    return { zh: fill(t.zh, "zh"), en: fill(t.en, "en").replace(/(^|[:.?!] )the /g, "$1The ") };
  };
  if (beat === "ngNone") return { head: say(pick(heads), true), pid, role, mood: "sad", caption: say(pick(CAPTIONS.other)), barred: false, quote: say(pick(QUOTES.ngNone, 1)), critic: pick(CRITICS), stars: 0, filler: pick(FILLERS, 2) };
  const face = beat === "caught" || beat === "escaped" || beat === "framed" ? beat : s.best.includes(pid) || stars >= 4 ? "best" : "other";
  const mood: Mood = beat === "caught" ? "scared" : beat === "escaped" ? "sly" : beat === "framed" ? "sad" : face === "best" ? "proud" : "shy";
  return { head: say(pick(heads), true), pid, role, mood, caption: say(pick(CAPTIONS[face])), barred: beat === "caught", quote: say(pick(quotes(QUOTES[verdict]), 1)), critic: pick(CRITICS), stars, filler: pick(FILLERS, 2) };
}

/** The act on now, at its reveal. */
export function storyOf(v: DramaView): Story | null {
  const r = v.result;
  if (!r) return null;
  // (a rooms server from before Dec 23 doesn't number them)
  return { no: r.paper ?? hash(v.cast.map((c) => c.pid).join()) + v.round, mode: v.mode, cast: v.cast.map((c) => ({ pid: c.pid, role: c.role })), culprit: r.culprit, label: v.scene?.culprit, caught: r.caught, quiet: r.quiet, framed: r.framed, best: r.best, stars: r.stars, thrown: r.thrown, ng: r.ng };
}

/** And one of the night's, from its log. */
export function storyOfAct(a: NonNullable<DramaView["acts"]>[number], i: number): Story {
  return { no: a.paper ?? i, mode: a.mode, cast: bowing(a.ng, a.cast).map((c) => ({ pid: c.pid, role: c.role })), culprit: a.culprit, label: a.label, caught: a.caught, quiet: a.quiet, framed: a.framed, best: a.best, stars: a.stars, thrown: a.thrown, ng: a.ng };
}
