/** 国王游戏 · an order's words, with its blanks, its numbers or its people in them (tests/king.test.ts). */
import type { Lang, T } from "../../i18n";

export type Named = { n: number; name: string; color: string };

/** The words with no 号 or No. round the blanks (names go in them), and no full stop: an edict isn't a sentence in a letter. */
export function wordsOf(text: T, lang: Lang, named: boolean) {
  const t = named ? (lang === "zh" ? text.zh.replace(/(\{[a-f]\})号/g, "$1") : text.en.replace(/\bNos?\. (?=\{)/g, "")) : text[lang];
  return t.replace(/[。.]$/, "");
}

/** What's said out loud by a screen reader: the plain sentence. */
export function plainWords(text: T, lang: Lang, nums: (number | undefined)[], who: (Named | undefined)[] = []) {
  return wordsOf(text, lang, who.some(Boolean)).replace(/\{([a-f])\}/g, (_, x: string) => {
    const k = "abcdef".indexOf(x);
    return who[k] ? who[k]!.name : nums[k] !== undefined ? String(nums[k]) : lang === "zh" ? "几" : "blank";
  });
}

/** Chinese has no spaces to break at: where a word ends, a line may (where the browser knows words; elsewhere only after a comma). */
type Cutter = { segment(s: string): Iterable<{ segment: string }> };
let cutter: Cutter | null | undefined;
export function pieces(s: string): string[] {
  if (cutter === undefined) {
    const S = (Intl as unknown as { Segmenter?: new (l: string, o: { granularity: "word" }) => Cutter }).Segmenter;
    cutter = S ? new S("zh", { granularity: "word" }) : null;
  }
  if (!cutter) return s.match(/[^，。！？、：；]+[，。！？、：；]*|[，。！？、：；]+/g) ?? [s];
  const out: string[] = [];
  const all = [...cutter.segment(s)].map((x) => x.segment);
  const han = /^[\u4e00-\u9fff]/;
  all.forEach((w, i) => {
    // (the last character before a comma doesn't start a line on its own: 一句|话，)
    const alone = i > 0 && w.length === 1 && han.test(w) && (i === all.length - 1 || /^[，。！？、：；”》）]/.test(all[i + 1])) && /[\u4e00-\u9fff]$/.test(all[i - 1]);
    // (nor does one start with a word that only leans on the one before: 不用|的那只手)
    const leans = i > 0 && /^[的了着过得地吗呢吧]$/.test(w) && /[\u4e00-\u9fff]$/.test(all[i - 1]);
    // (and a little word doesn't end one: 不|说, 全|桌, 抢|歌名, 没人|猜中; nor does one that has only just begun the clause: ，举|一个例子)
    const led = i > 0 && han.test(w) && (/^[不没别全每各第最很太再就都只也还才一两三抢]$/.test(all[i - 1]) || /^[没有]人$/.test(out[out.length - 1]) || (/^[\u4e00-\u9fff]$/.test(all[i - 1]) && i > 1 && /[，。！？、：；]$/.test(all[i - 2])));
    // (nor is a title cut in two: 《第三|套广播体操》. One with spaces in it may be, there)
    const titled = i > 0 && !/\s/.test(w) && /《[^》\s]*$/.test(out[out.length - 1]);
    if (alone || led || leans || titled) out[out.length - 1] += w;
    else out.push(w);
  });
  return out;
}
/** May a line of Chinese begin with this, after that? */
export const breaks = (before: string, next: string) => !/^[，。！？、：；”》）]/.test(next) && !/[“《（]$/.test(before);

/** An order's words cut where its lines may break: each a word, or (`k`) one of its blanks. `glue`: stays with the one before; `gap`: a space before it. */
export type Bit = { s: string; k?: number; glue: boolean; gap: boolean };
export function bitsOf(text: T, lang: Lang, named: boolean): Bit[] {
  const out: Bit[] = [];
  let gap = false;
  const add = (s: string, k?: number) => {
    const before = out[out.length - 1];
    out.push({ s, k, gap: gap && !!before, glue: !!before && !gap && (lang === "en" || !breaks(before.s, s)) });
    gap = false;
  };
  for (const p of wordsOf(text, lang, named).split(/(\{[a-f]\}(?:号|'s)?)/)) {
    const m = /^\{([a-f])\}(号|'s)?$/.exec(p);
    if (m) {
      add("", "abcdef".indexOf(m[1]));
      if (m[2]) {
        add(m[2]);
        out[out.length - 1].glue = true;
      }
    } else for (const w of lang === "zh" ? pieces(p).flatMap((x) => x.split(/(\s+)/)) : p.split(/(\s+)/)) if (/^\s+$/.test(w)) gap = true; else if (w) add(w);
  }
  return out;
}

/** Which bits go on which line: none wider than `most`, and as even as they can be without taking another line (what text-wrap: balance does on a page). */
export function linesOf(bits: readonly Bit[], wide: readonly number[], space: number, most: number): number[][] {
  // (what's stuck together goes to the next line together)
  const runs: number[][] = [];
  bits.forEach((b, i) => (b.glue && runs.length ? runs[runs.length - 1].push(i) : runs.push([i])));
  const long = runs.map((r) => r.reduce((x, i) => x + wide[i], 0));
  const lay = (w: number) => {
    const out: number[][] = [];
    let x = Infinity;
    runs.forEach((r, j) => {
      const gap = bits[r[0]].gap ? space : 0;
      if (x + gap + long[j] > w) {
        out.push([]);
        x = long[j];
      } else x += gap + long[j];
      out[out.length - 1].push(...r);
    });
    return out;
  };
  const n = lay(most).length;
  let lo = Math.min(most, Math.max(0, ...long));
  let hi = most;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    if (lay(mid).length > n) lo = mid;
    else hi = mid;
  }
  return lay(hi);
}
