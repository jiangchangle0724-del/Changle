/** C58 wire allowlists. No user-provided names or arbitrary dimensions cross this boundary. */
import { addMonths, isDay } from "../core/dates";
import { SURVEY, type Answers } from "./survey-schema";
export const DIMENSIONS = ["age", "work", "household", "home", "city", "income", "gender"] as const;
export type Dimension = typeof DIMENSIONS[number];
export type Demographics = Partial<Record<Dimension, string>>;
export const SPENDING = ["housing", "utilities", "groceries", "dining", "transport", "shopping", "health", "entertainment", "subscriptions", "travel", "education", "family", "gifts", "insurance", "fees", "taxes", "other", "unsorted"];
export const MIN_PEOPLE = 20;
export const RELEASE_EPSILON = 1;
export const RESEARCH_VERSION = 2;
export const RESEARCH_HASH: Record<"zh" | "en", string> = {zh: "81f0e88babd40e4176e666104b32bffd7bc40f82797df2e7a846864154822ec3", en: "8beeb346bb40c650b9f446a02ce38e4f172579a9f13f495d9271342b25cfba0e"};
export type Contribution = {month: string; currency: string; totals: Record<string, number>};
export type ResearchRow = Contribution & {answers: Demographics};
export type ResearchQuery = {dimensions: Dimension[]; months: 3 | 12};
export type Figure = {group: (string | null)[]; currency: string; category: string; peopleRounded: number; average: number; margin: number};
export type ResearchReport = {from: string; to: string; dimensions: Dimension[]; months: 3 | 12; releaseMonth: string | null; made: number | null; figures: Figure[]};
export const monthAt = (now: number): string => new Date(now).toISOString().slice(0,7);
export const shiftMonth = (month: string, n: number): string => addMonths(month + "-01", n).slice(0,7);
export function demographics(answers: Answers): Demographics {
  return Object.fromEntries(DIMENSIONS.flatMap(q => answers[q] ? [[q,answers[q]]] : []));
}
export function queryOf(value: unknown): ResearchQuery | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const q = value as Record<string, unknown>;
  if (Object.keys(q).some(k => k !== "dimensions" && k !== "months") || !Array.isArray(q.dimensions) || q.dimensions.length > 2 || new Set(q.dimensions).size !== q.dimensions.length || q.dimensions.some(d => !DIMENSIONS.includes(d as Dimension)) || (q.months !== 3 && q.months !== 12)) return null;
  return {dimensions: [...q.dimensions].sort() as Dimension[], months: q.months};
}
export function contributionsOf(value: unknown, since: string, now: number): Contribution[] | null {
  if (!Array.isArray(value) || !value.length || value.length > 13) return null;
  const current = monthAt(now), earliest = [shiftMonth(since,-12), shiftMonth(current,-13)].sort().at(-1)!;
  const seen = new Set<string>();
  const out: Contribution[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item) || Object.keys(item).sort().join() !== "currency,month,totals") return null;
    const r = item as Contribution;
    if (typeof r.month !== "string" || !isDay(r.month + "-01") || r.month < earliest || r.month >= current || typeof r.currency !== "string" || !/^[A-Z]{3}$/.test(r.currency) || !r.totals || typeof r.totals !== "object" || Array.isArray(r.totals)) return null;
    if (seen.has(r.month + r.currency)) return null;
    seen.add(r.month + r.currency);
    if (Object.keys(r.totals).length !== SPENDING.length || SPENDING.some(c => !Object.hasOwn(r.totals,c)) || Object.values(r.totals).some(n => !Number.isSafeInteger(n) || Math.abs(n) > 1_000_000_000_000)) return null;
    out.push({month:r.month,currency:r.currency,totals:Object.fromEntries(SPENDING.map(c=>[c,r.totals[c]!]))});
  }
  return out;
}
export function validDemographics(a: Demographics): boolean {
  return Object.entries(a).every(([q,v]) => DIMENSIONS.includes(q as Dimension) && (SURVEY[q as Dimension] as readonly string[]).includes(v));
}
/** Export receives the already released response, never the underlying rows. Integers are minor currency units. */
export function researchCsv(report: ResearchReport): string {
  const cell = (v: unknown) => '"' + String(v ?? "").replaceAll('"','""') + '"';
  return [[...report.dimensions,"release_month","from","to","currency","category","people_rounded","average_minor_units","margin_minor_units"], ...report.figures.map(f=>[...f.group,report.releaseMonth,report.from,report.to,f.currency,f.category,f.peopleRounded,f.average,f.margin])].map(r=>r.map(cell).join(",")).join("\r\n") + "\r\n";
}
