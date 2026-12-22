import type { T } from "../../i18n";
import { useStore } from "../../store";

const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));

/** A bilingual line in the reader's language, with `{vars}` filled in. */
export function useSay() {
  const { lang } = useStore();
  return (t: T, vars?: Record<string, string | number>) => fill(lang === "zh" ? t.zh : t.en, vars ?? {});
}
