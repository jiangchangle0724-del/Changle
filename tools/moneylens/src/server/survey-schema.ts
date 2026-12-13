/** Fixed, optional C57 answers. No account or financial fields are accepted. */
export const SURVEY = {
  age: ["19-24", "25-34", "35-44", "45-54", "55-64", "65+"],
  work: ["student", "employed", "business", "freelance", "retired", "caring", "looking", "other"],
  household: ["1", "2", "3", "4", "5+"],
  home: ["rented", "owned", "family", "other"],
  city: ["vancouver", "burnaby", "richmond", "surrey", "tricities", "northwest", "newwest", "delta", "langley", "otherbc"],
  income: ["under40", "40-69", "70-99", "100-149", "150-199", "200+"],
  gender: ["woman", "man", "another"],
  wants: ["bank", "ai", "family", "alipay", "investments", "reminders", "tax", "other"],
  price: ["free", "2-3", "5", "8-10", "more"],
  recommend: ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"],
} as const;
export type Question = keyof typeof SURVEY;
export const QUESTIONS = Object.keys(SURVEY) as Question[];
export type Answers = Partial<Record<Exclude<Question, "wants">, string>> & { wants?: string[]; other?: string };
export type Count = { question: Question | "other"; answer: string; n: number };
export type SurveyTotals = { counts: Count[]; answered: Record<Question, number>; nps: number | null };

/** Missing / prefer-not-to-say values are omitted; reject rather than store unexpected personal fields. */
export function answersOf(value: unknown): Answers | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  if (Object.keys(input).some(key => key !== "other" && !QUESTIONS.includes(key as Question))) return null;
  const answers: Answers = {};
  for (const q of QUESTIONS) {
    const choice = input[q];
    if (choice === undefined || choice === "") continue;
    const options: readonly string[] = SURVEY[q];
    if (q === "wants") {
      if (!Array.isArray(choice) || choice.length > 3 || new Set(choice).size !== choice.length || choice.some(v => typeof v !== "string" || !options.includes(v))) return null;
      if (choice.length) answers.wants = choice;
    } else {
      if (typeof choice !== "string" || !options.includes(choice)) return null;
      answers[q] = choice;
    }
  }
  if (input.other !== undefined) {
    if (typeof input.other !== "string" || [...input.other].length > 100) return null;
    if (input.other.trim() && !answers.wants?.includes("other")) return null;
    if (input.other.trim()) answers.other = input.other.trim();
  }
  return answers;
}

export function answerCounts(answers: Answers, n: number): Count[] {
  const counts: Count[] = [];
  for (const question of QUESTIONS) {
    const value = answers[question];
    if (!value || (Array.isArray(value) && !value.length)) continue;
    // One denominator per respondent, even for the multiple-choice question.
    counts.push({question, answer: "", n});
    for (const answer of Array.isArray(value) ? value : [value]) counts.push({question, answer, n});
  }
  if (answers.other) counts.push({question: "other", answer: answers.other, n});
  return counts;
}

/** The owner sees a question's answers, and the NPS, once this many people answered it: below that, a total is a person. */
export const SHOWN_FROM = 5;

/** What the owner page gets (C57 review): how many answered each question, and its answers only from SHOWN_FROM. */
export function forOwner(totals: SurveyTotals): SurveyTotals {
  const shown = (question: Question | "other") => question === "other" || totals.answered[question] >= SHOWN_FROM;
  return {counts: totals.counts.filter(c => shown(c.question)), answered: totals.answered, nps: shown("recommend") ? totals.nps : null};
}

export function totalsOf(counts: Count[]): SurveyTotals {
  const answered = Object.fromEntries(QUESTIONS.map(q => [q, counts.find(c => c.question === q && c.answer === "")?.n ?? 0])) as Record<Question, number>;
  const scores = counts.filter(c => c.question === "recommend" && c.answer !== "");
  const promoters = scores.filter(c => Number(c.answer) >= 9).reduce((n,c) => n+c.n,0);
  const detractors = scores.filter(c => Number(c.answer) <= 6).reduce((n,c) => n+c.n,0);
  return {counts: counts.filter(c => c.answer !== ""), answered, nps: answered.recommend ? Math.round(1000 * (promoters - detractors) / answered.recommend) / 10 : null};
}
