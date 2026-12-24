// 求职就业 (`career`), the ninth category (Steve, 2 December 2026: "local career development, career
// fairs… WorkBC, MOSAIC"): job fairs and hiring events, help with résumés and interviews, job-search
// workshops, career planning, employment services' sessions. Few sources say so in a category of
// their own, so a source's label or the event's name decides, and that wins over what the AI chose
// (src/publish.ts). Something made for children stays `family`. The AI doesn't choose it: on its
// first morning (3 December) it gave it to a citizenship class, a cancer-screening talk, a video-game
// workshop and a newcomers' volunteer programme; a `career` it chose then is published with none.
import type { Category } from "./types";

/** A source's label that says so: VPL's "Career & Employment", RPL's "Business & Employment", ISSofBC's "Find Work". */
const LABEL = /\b(careers?|employment|jobs?|job search|find work|hiring)\b/i;

/**
 * Names that say so, each with the roots it has: a name is only set against the rules one of whose
 * roots is in it (all of them for every name took a quarter of a publish's CPU). Each part needs its
 * second word: "Interview with the author", "Career retrospective" and "The Book of Job" aren't.
 */
const NAMES: readonly (readonly [roots: readonly string[], rule: RegExp])[] = [
  [
    ["job", "career", "hiring", "recruit", "employ"],
    /\b(jobs?|careers?|hiring|recruit(ment|ing)?|employment|employers?)[ -](fairs?|expos?|events?|days?|nights?|fest(ival)?s?|info(rmation)? sessions?|sessions?|clinics?|workshops?|drop-ins?|services?|readiness|strateg(y|ies)|search(es)?|seekers?|planning|exploration|development|pathways?|paths?|change|transitions?|coaching|counsell?(ing|ors?)|success|skills|connections?|club|support|centres?|centers?)\b/i,
  ],
  [["sum", "cv"], /\b(r[eé]sum[eé]s?|cvs?)[ -](clinics?|writing|reviews?|workshops?|help|building|critiques?|tips|labs?|essentials|drop-ins?)\b/i],
  [["cover letter"], /\bcover letters?\b/i],
  [["interview"], /\b(job|mock) interviews?\b|\binterview(ing)? (skills|prep(aration)?|practice|tips|workshops?|coaching|techniques?)\b/i],
  [["linkedin"], /\blinkedin (profiles?|workshops?|basics|tips|for)\b/i],
  [["job", "labor", "labour"], /\b(job|labou?r) (markets?|ads?|search(es)?|hunt(ing)?|applications?|offers?|boards?)\b/i],
  [["work bc", "workbc"], /\bwork ?bc\b/i],
  [["employer"], /\bmeet the employers?\b/i],
  [["career"], /\b(launch|start|advance|grow|build|boost|change|kick-?start|jump-?start) (your|a|my) careers?\b/i],
  [["networking"], /\b(professional|business|career|industry) networking\b|\bnetworking (for|with) (newcomers?|immigrants?|professionals?|job seekers?)\b/i],
  [["credential"], /\b(foreign )?credential recognition\b/i],
  [["招聘", "求职", "简历", "面试", "职业规划", "职业发展", "就业"], /./],
];

/** Whether an event is about work: its name, or one of its source's labels, says so. */
export function isCareer(title: string, labels: readonly string[] = []): boolean {
  const t = title.toLowerCase();
  return NAMES.some(([roots, rule]) => roots.some((r) => t.includes(r)) && rule.test(title)) || labels.some((l) => LABEL.test(l));
}

/**
 * The category an event is published in: `career` when it's about work (unless it's made for
 * children), else the one it has; none for a `career` the AI chose on its own (`by` "ai").
 */
export function withCareer(category: Category | null, title: string, labels: readonly string[] = [], by: string | null = null): Category | null {
  if (isCareer(title, labels)) return category === "family" ? "family" : "career";
  return category === "career" && by === "ai" ? null : category;
}

/** The labels as stored (events.source_categories, a JSON list). */
export function storedLabels(stored: string | null | undefined): string[] {
  try {
    const list: unknown = JSON.parse(stored ?? "[]");
    return Array.isArray(list) ? list.filter((l): l is string => typeof l === "string") : [];
  } catch {
    return [];
  }
}
