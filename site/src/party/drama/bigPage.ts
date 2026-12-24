import type { T } from "../../i18n";
import { ACT, ALOUD, AS, BY, DUEL, DUEL_LINE, DUEL_STYLE, FROM_LEFT, MOTTO, PAPER, PHOTO_BY, REVIEW, SCAN, STAMP, STARS, STORY, TIMES, TWIST, VOTES } from "../../data/dramaPaper";
import { ngSide, ngTime } from "../../data/dramaNg";
import { GAME_BY_ID } from "../../games/registry";
import type { DramaNgEnd, DramaView } from "../../shared/protocol";
import type { FrontPage } from "./frontPage";
import type { BigPage } from "./pagePicture";
import { art, billed, dressOf, setsOf, stageOf, type Actor, type Set } from "./parts";
import { colorOfSeat } from "./Puppet";
import { lookFor, puppetSvg, type Mood } from "./puppetArt";

/*
 * 客厅日报, the whole page (pagePicture.ts draws it): what's on it about an act, in one language.
 */

/** An act as the page tells it: at its reveal, or from the night's log at the end. */
export type Told = {
  /** the act's number, as everyone saw it */
  k: number;
  mode: DramaView["mode"];
  set: Set;
  /** what a reader wears, by the kind of piece */
  dress?: T;
  /** the scene's name, the duel's line, the famous scene's or the piece's */
  title: T;
  setup?: T;
  twist?: T | null;
  /** the film or the show a famous scene is from */
  show?: T;
  /** who the table pointed at */
  counts?: Record<string, number>;
  stars: Record<string, number>;
  /** 不 NG 挑战: every team's time */
  ng?: DramaNgEnd;
};

type Act = NonNullable<DramaView["acts"]>[number];

export const toldOf = (v: DramaView): Told => ({
  k: v.round,
  mode: v.mode,
  set: stageOf(v),
  dress: dressOf(v),
  title: v.classic?.title ?? v.read?.title ?? v.pk?.line ?? v.scene?.title ?? { zh: "", en: "" },
  setup: v.classic?.setup ?? v.scene?.setup,
  twist: v.twist,
  show: v.classic?.show,
  // (a monologue's votes are for secrets, not people)
  counts: v.mode === "show" && !v.options ? v.result?.counts : undefined,
  stars: v.result?.stars ?? {},
  ng: v.result?.ng,
});

export function toldOfAct(a: Act, i: number): Told {
  const read = a.mode === "read" && a.set?.kind ? ({ mode: "read", scene: null, cast: a.cast, read: { kind: a.set.kind, art: a.set.scene } } as unknown as Pick<DramaView, "mode" | "scene" | "read" | "cast">) : null;
  return {
    k: i + 1,
    mode: a.mode,
    set: read ? stageOf(read) : { ...(a.mode === "show" ? a.set : {}), pk: a.mode === "pk", classic: a.mode === "classic" },
    dress: read ? dressOf(read) : undefined,
    title: a.title,
    setup: a.setup,
    twist: a.twist,
    show: a.show,
    counts: a.mode === "show" && a.cast.length > 1 ? a.counts : undefined,
    stars: a.stars,
    ng: a.ng,
  };
}

/** Whoever it's about, as the photographer caught them: arms up, one arm up, arms down... */
const POSE: Partial<Record<Mood, [number, number]>> = { scared: [122, 122], sly: [20, 104], sad: [36, 36], proud: [118, 118], shy: [14, 44] };
/** and the others: laughing at it, one after another */
const OTHERS: [Mood, [number, number]][] = [
  ["laugh", [30, 96]],
  ["proud", [100, 22]],
  ["laugh", [44, 44]],
  ["shy", [18, 60]],
  ["laugh", [112, 40]],
];

const two = (n: number) => String(n).padStart(2, "0");

export function bigPage(v: Told, page: FrontPage, actors: Actor[], lang: "zh" | "en"): BigPage {
  const zh = lang === "zh";
  const tx = (t: T) => (zh ? t.zh : t.en);
  const say = (t: T, words: Record<string, string | number>) => tx(t).replace(/\{(\w)\}/g, (_, k: string) => String(words[k] ?? ""));
  const and = zh ? "，" : ", ";
  const palace = v.set.kind === "palace";
  let k = 0;
  const cast = actors.map((a) => {
    const about = a.pid === page.pid;
    const look = lookFor(v.dress ?? a.dress ?? a.role, a.seat.uid ?? a.seat.id, colorOfSeat(a.seat), a.palace ?? palace);
    const [mood, arms] = about ? [page.mood, POSE[page.mood] ?? ([0, 0] as [number, number])] : OTHERS[k++ % OTHERS.length];
    return { puppet: puppetSvg(look, mood, !about && mood === "laugh", arms), about: about && actors.length > 1, barred: about && page.barred };
  });
  // (a duel's plaques are styles, a reading's is the piece: not who they were)
  const parts = v.mode === "show" || v.mode === "classic";
  const names = actors.length > 1 ? ` ${say(FROM_LEFT, { x: actors.map((a) => (parts && actors.length < 5 ? say(AS, { n: a.name, r: tx(a.role) }) : a.name)).join(zh ? "、" : ", ") })}` : "";
  const notes: string[] = [];
  /** The most first, and no more than fit. */
  const ranked = (of: Record<string, number>, digits: number) =>
    actors
      .filter((a) => of[a.pid] > 0)
      .sort((a, b) => of[b.pid] - of[a.pid])
      .slice(0, 4)
      .map((a) => `${a.name} ${of[a.pid].toFixed(digits)}`)
      .join(and);
  const votes = v.counts ? ranked(v.counts, 0) : "";
  const acting = actors.length > 1 ? ranked(v.stars, 1) : "";
  if (votes) notes.push(say(VOTES, { x: votes }));
  if (acting) notes.push(say(STARS, { x: acting }));
  if (v.ng) notes.push(say(TIMES, { x: v.ng.rows.map((r) => `${tx(ngSide(r.team).name)} ${r.out ? (zh ? "没拍完" : "didn't finish") : ngTime(r.ms, zh)}`).join(and) }));
  const story =
    v.mode === "pk"
      ? { title: tx(DUEL), text: `${say(DUEL_LINE, { x: tx(v.title) })}${zh ? "" : " "}${actors.map((a) => say(DUEL_STYLE, { n: a.name, x: tx(a.role) })).join(and)}${zh ? "。" : "."}` }
      : {
          title: tx(v.title),
          text: v.mode === "read" ? tx(ALOUD) : `${v.show ? `${tx(v.show)}${zh ? "。" : ". "}` : ""}${v.setup ? tx(v.setup) : ""}`,
          more: v.twist ? `${zh ? "" : " "}${say(TWIST, { x: tx(v.twist) })}` : undefined,
        };
  const day = new Date();
  const game = GAME_BY_ID.drama;
  const [, adLabel, ad] = /^(.*?)(?:：|: )(.*)$/.exec(tx(page.filler)) ?? ["", "", tx(page.filler)];
  return {
    lang,
    name: tx(PAPER),
    date: day.toLocaleDateString(zh ? "zh-CN" : "en-CA", { year: "numeric", month: "long", day: "numeric", weekday: "long" }),
    act: say(ACT, { k: v.k }),
    motto: tx(MOTTO),
    extra: tx(STAMP),
    head: tx(page.head),
    sets: setsOf(v.set).map(art),
    cast,
    caption: `${tx(page.caption)}${zh ? "。" : "."}${names}`,
    credit: tx(PHOTO_BY),
    review: { label: tx(REVIEW), quote: tx(page.quote), critic: say(BY, { x: tx(page.critic) }), stars: page.stars },
    story: { label: tx(STORY), title: zh && v.mode !== "pk" ? billed({ zh: story.title, en: story.title }, zh) : story.title, text: story.text, more: "more" in story ? story.more : undefined, notes },
    ad: { label: adLabel, text: ad.charAt(0).toUpperCase() + ad.slice(1) },
    scan: tx(SCAN),
    url: `${window.location.origin}/g/${game.slug}?from=poster`,
    site: `${window.location.host}/g/${game.slug}`,
    file: `changle-paper-${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}-${v.k}.png`,
  };
}
