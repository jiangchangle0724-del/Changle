import type { OurTheme } from "../../data/ourThemes";
import type { Finisher, Result } from "./result";

/** 一人一首's two prizes, when there is one person to give each to: who saw through the others most often, and who kept theirs from everyone. */
export function prizes(r: Result): { kind: "saw" | "hid"; who: Finisher }[] {
  const saw = new Map<string, number>();
  const hid = new Map<string, number>();
  for (const s of r.songs) {
    for (const id of s.saw ?? []) saw.set(id, (saw.get(id) ?? 0) + 1);
    // (someone knew the song, and still nobody knew whose it was)
    if (s.from?.length && s.got.some((g) => g.pts > 0) && !s.saw?.length) for (const id of s.from) hid.set(id, (hid.get(id) ?? 0) + 1);
  }
  const best = (m: Map<string, number>) => {
    const top = Math.max(0, ...m.values());
    const ids = [...m].filter(([, n]) => n === top).map(([id]) => id);
    return top && ids.length === 1 ? r.people.find((p) => p.id === ids[0]) : undefined;
  };
  const a = best(saw);
  const b = best(hid);
  return [...(a ? [{ kind: "saw" as const, who: a }] : []), ...(b ? [{ kind: "hid" as const, who: b }] : [])];
}

/** The question as the poster's title: in Chinese broken where it reads, in English into two lines of about the same length. */
export function linesOf(theme: OurTheme, zh: boolean): string[] {
  if (zh) return [theme.zh.slice(0, theme.cut).trim(), theme.zh.slice(theme.cut).trim()];
  const t = theme.en.replace(/^./, (x) => x.toUpperCase());
  const words = t.split(" ");
  if (t.length <= 16 || words.length < 2) return [t];
  const off = (i: number) => Math.abs(words.slice(0, i).join(" ").length - t.length / 2);
  let best = 1;
  for (let i = 2; i < words.length; i++) if (off(i) < off(best)) best = i;
  return [words.slice(0, best).join(" "), words.slice(best).join(" ")];
}
