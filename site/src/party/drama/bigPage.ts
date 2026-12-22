import type { T } from "../../i18n";
import { ACT, ALOUD, AS, BY, DUEL, DUEL_LINE, DUEL_STYLE, FROM_LEFT, MOTTO, PAPER, PHOTO_BY, REVIEW, SCAN, STAMP, STARS, STORY, TWIST, VOTES } from "../../data/dramaPaper";
import { GAME_BY_ID } from "../../games/registry";
import type { DramaView } from "../../shared/protocol";
import type { FrontPage } from "./frontPage";
import type { BigPage } from "./pagePicture";
import { art, dressOf, setsOf, stageOf, type Actor } from "./parts";
import { colorOfSeat } from "./Puppet";
import { lookFor, puppetSvg, type Mood } from "./puppetArt";

/*
 * 客厅日报, the whole page (pagePicture.ts draws it): what's on it for the act at its reveal, in one language.
 */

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

export function bigPage(v: DramaView, page: FrontPage, actors: Actor[], lang: "zh" | "en"): BigPage {
  const zh = lang === "zh";
  const tx = (t: T) => (zh ? t.zh : t.en);
  const say = (t: T, words: Record<string, string | number>) => tx(t).replace(/\{(\w)\}/g, (_, k: string) => String(words[k] ?? ""));
  const and = zh ? "，" : ", ";
  const r = v.result!;
  const palace = stageOf(v).kind === "palace";
  let k = 0;
  const cast = actors.map((a) => {
    const about = a.pid === page.pid;
    const look = lookFor(dressOf(v) ?? a.dress ?? a.role, a.seat.uid ?? a.seat.id, colorOfSeat(a.seat), a.palace ?? palace);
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
  const votes = v.mode === "show" && !v.options ? ranked(r.counts, 0) : "";
  const acting = actors.length > 1 ? ranked(r.stars, 1) : "";
  if (votes) notes.push(say(VOTES, { x: votes }));
  if (acting) notes.push(say(STARS, { x: acting }));
  const story =
    v.mode === "pk" && v.pk
      ? { title: tx(DUEL), text: `${say(DUEL_LINE, { x: tx(v.pk.line) })}${zh ? "" : " "}${actors.map((a) => say(DUEL_STYLE, { n: a.name, x: tx(v.pk!.styles[a.pid] ?? { zh: "", en: "" }) })).join(and)}${zh ? "。" : "."}` }
      : v.classic
        ? { title: tx(v.classic.title), text: `${tx(v.classic.show)}${zh ? "。" : ". "}${tx(v.classic.setup)}` }
        : v.read
          ? { title: tx(v.read.title), text: tx(ALOUD) }
          : { title: v.scene ? tx(v.scene.title) : "", text: v.scene ? tx(v.scene.setup) : "", more: v.twist ? `${zh ? "" : " "}${say(TWIST, { x: tx(v.twist) })}` : undefined };
  const day = new Date();
  const game = GAME_BY_ID.drama;
  const [, adLabel, ad] = /^(.*?)(?:：|: )(.*)$/.exec(tx(page.filler)) ?? ["", "", tx(page.filler)];
  return {
    lang,
    name: tx(PAPER),
    date: day.toLocaleDateString(zh ? "zh-CN" : "en-CA", { year: "numeric", month: "long", day: "numeric", weekday: "long" }),
    act: say(ACT, { k: v.round }),
    motto: tx(MOTTO),
    extra: tx(STAMP),
    head: tx(page.head),
    sets: setsOf(stageOf(v)).map(art),
    cast,
    caption: `${tx(page.caption)}${zh ? "。" : "."}${names} ${tx(PHOTO_BY)}`,
    review: { label: tx(REVIEW), quote: tx(page.quote), critic: say(BY, { x: tx(page.critic) }), stars: page.stars },
    story: { label: tx(STORY), title: zh && v.mode !== "pk" ? `《${story.title}》` : story.title, text: story.text, more: "more" in story ? story.more : undefined, notes },
    ad: { label: adLabel, text: ad.charAt(0).toUpperCase() + ad.slice(1) },
    scan: tx(SCAN),
    url: `${window.location.origin}/g/${game.slug}?from=poster`,
    site: `${window.location.host}/g/${game.slug}`,
    file: `changle-paper-${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}-${v.round}.png`,
  };
}
