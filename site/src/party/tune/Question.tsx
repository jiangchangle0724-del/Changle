import { themeOf, unbroken, type OurTheme } from "../../data/ourThemes";

/**
 * 一人一首's question in words: as it is, to whoever is picking (`of` null: 你今年…), or of someone (小美今年…).
 * In Chinese it breaks where it reads when it needs two lines (`cut`), and never in the middle of a word.
 */
export function Question({ theme, of, zh }: { theme: OurTheme; of?: string | null; zh: boolean }) {
  if (!zh) return of === undefined ? unbroken(theme.en).replace(/^./, (c) => c.toUpperCase()) : themeOf(theme, of, false);
  const all = of === undefined ? theme.zh : themeOf(theme, of, true);
  const at = all.length - theme.zh.length + theme.cut;
  const first = all.slice(0, at);
  return (
    <>
      <span className="ga-half">{first.trimEnd()}</span>
      {/\s$/.test(first) ? " " : ""}
      <span className="ga-half">{all.slice(at).trimStart()}</span>
    </>
  );
}
