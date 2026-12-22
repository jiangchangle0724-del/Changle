import type { T } from "../../i18n";
import { useStore } from "../../store";
import { S } from "./text";

const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));

/** A score as it is written: a real minus sign, not a hyphen. */
export const num = (n: number) => (n < 0 ? `−${-n}` : `${n}`);
/** "3 points", "1 point", "−1 point". */
export const points = (say: Say, n: number) => say(Math.abs(n) === 1 ? S.scorePoint : S.scorePoints, { n: num(n) });

/** A bilingual line in the reader's language, with `{vars}` filled in. */
export type Say = (t: T, vars?: Record<string, string | number>) => string;
export function useSay(): Say {
  const { lang } = useStore();
  return (t, vars) => fill(lang === "zh" ? t.zh : t.en, vars ?? {});
}
