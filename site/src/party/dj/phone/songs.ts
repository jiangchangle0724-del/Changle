/**
 * 打碟 · a song as a phone names it (Dec 21): what can be asked for, the site's list searched as it's
 * typed, a video's title as people say the song, and what someone said out loud. Pure: the phones and
 * the tests.
 */
import { singersIn } from "../../../shared/dj/plan";
import { KARAOKE, type YtHit, type YtNo } from "../../../shared/dj/youtube";

/** A song a phone can ask for: `yt`, its video, when it's known; `song`, its number on the site's list;
 *  `local`, a file on the big screen's computer; `again`, one played tonight (its id there). */
/** `out`: YouTube plays it only on its own site or in its app (SongReq `out`); `ktv`: its video is one to sing to already, or "none": looked for, and there's none */
export type Pick = { t: string; a: string; yt?: string; song?: number; local?: string; again?: string; out?: true; ktv?: true | "none"; /** in the place of a video of it that can't play here, and why that one can't */ kept?: YtNo };
export const pickId = (p: Pick) => (p.local ? `f:${p.local}` : p.yt ? `y:${p.yt}` : p.song !== undefined ? `s:${p.song}` : `t:${p.t}|${p.a}`);

/** A song on the site's list (or a file on the big screen's computer: `local`), folded for searching. */
export type Entry = { id: number; t: string; a: string; c: number; tk: string; key: string; local?: string; yt?: string };
export type Book = { list: Entry[]; fold: (x: string) => string; /** a name by its pinyin (data/pinyin.ts), once it's here */ typedAs?: (letters: string, name: string) => 0 | 1 | 2 };
/** Letters alone, as pinyin is typed: gbqq, gao bai. */
const lettersOf = (q: string) => (/^[a-z][a-z\s'’]*$/i.test(q) ? q.toLowerCase().replace(/[^a-z]/g, "") : "");

/** How a name is folded for searching: simplified, small letters, no spaces or marks. */
export const folder = (simple: (x: string) => string) => (x: string) => simple(x.toLowerCase()).replace(/[\s'"’.,!?·・\-_/()（）《》「」【】]+/g, "");

/** The songs a few typed letters could mean: the title itself first, then titles that start so, by their pinyin too (gbqq: 告白气球), then the rest; known and chart songs first. */
export function searchBook(b: Book, q: string, most = 8): Entry[] {
  const k = b.fold(q);
  if (!k) return [];
  // (周杰伦 晴天, 周杰伦的晴天: the singer said first)
  const [who, ...rest] = q.trim().split(/\s+|的/u);
  const turned = rest.length ? b.fold(rest.join("") + who) : "";
  const letters = lettersOf(q);
  const hits: [number, Entry][] = [];
  for (const e of b.list) {
    const typed = letters && b.typedAs ? b.typedAs(letters, e.tk) : 0;
    const rank = e.tk === k ? 0 : (turned && e.key.startsWith(turned)) || e.tk.startsWith(k) ? 1 : typed ? (typed === 2 ? 1.2 : 1.6) : e.tk.includes(k) ? 2 : e.key.includes(k) ? 3 : -1;
    if (rank >= 0) hits.push([rank * 3 + (2 - e.c), e]);
  }
  hits.sort((x, y) => x[0] - y[0]);
  return hits.slice(0, most).map((h) => h[1]);
}

/** Whose name was typed, and nothing else: a singer of ours, as our list has it, by a name people call them (周董, Jay Chou), or by three letters of pinyin and more (zjl). */
export function singerTyped(songs: readonly (readonly [string, string, string, string])[], q: string, b?: Book | null): string | null {
  const words = q.trim();
  if (Array.from(words).length < 2) return null;
  const fold = b?.fold ?? ((x: string) => x.toLowerCase());
  const k = fold(words);
  const all = [...new Set(songs.map((s) => s[2]))];
  const same = all.find((a) => fold(a) === k);
  if (same) return same;
  const [one] = singersIn(songs, words);
  if (one && one.said.length === words.length) return one.a;
  const letters = lettersOf(words);
  return (letters.length > 2 && b?.typedAs && all.find((a) => b.typedAs!(letters, fold(a)) === 2)) || null;
}

const HAN = /\p{Script=Han}/u;
/** What to ask YouTube for, for what was typed: pinyin means nothing there, so the name it stands for (`singer`: whose name it is). */
export function wordsFor(q: string, top: Entry | undefined, singer: string | null, b?: Book | null): string {
  if (!lettersOf(q) || !b) return q;
  if (singer) return HAN.test(singer) ? singer : q;
  return top && !top.key.includes(b.fold(q)) ? `${top.t} ${top.a}` : q;
}
export const pickOf = (e: Entry): Pick => ({ t: e.t, a: e.a, ...(e.local ? { local: e.local } : e.yt ? { yt: e.yt } : { song: e.id }) });

/** A video's title as people say the song: less (Official Video), 【MV】 and the like, its singer apart when the title says it first. */
export function tidy(h: YtHit): { t: string; a: string } {
  const plain = h.t
    .replace(/[([【「『〖[][^)\]】」』〗]*(official|video|audio|lyrics?|visuali[sz]er|m\/?v|hd|hq|4k|官方|歌词|歌詞|字幕|高音质|高音質|动态|動態|完整版)[^)\]】」』〗]*[)\]】」』〗]/gi, " ")
    .replace(/\b(official\s*)?(music\s*|lyrics?\s*)?(video|audio|mv|m\/v)\b|官方\s*(完整版|高画质|高畫質)?\s*(mv)?/gi, " ")
    .replace(/[|｜].*$/, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s\-–—:：]+|[\s\-–—:：]+$/g, "")
    .trim();
  const cut = plain.match(/^(.{2,40}?)\s*[-–—]\s+(.{1,80})$/) ?? plain.match(/^(.{2,40}?)\s*[【《「『]\s*(.{1,60}?)\s*[】》」』]/);
  const a = (cut?.[1] ?? h.a.replace(/\s*-\s*Topic$|VEVO$/i, "")).trim();
  const t = (cut?.[2] ?? plain).replace(/^[《【「『"“]+|[》】」』"”]+$/g, "").trim();
  return { t: t || h.t, a: a || h.a };
}

const SINGS = new RegExp(`[([【「『〖[][^)\\]】」』〗]*(?:${KARAOKE})[^)\\]】」』〗]*[)\\]】」』〗]|(?:${KARAOKE})(?:\\s*(?:version|版本?|视频|影片))?`, "gi");
/** The same for a version to sing to (KTV 模式), less what says it is one: "周杰倫【晴天】KTV 導唱" is 晴天. */
export function tidySung(h: YtHit): { t: string; a: string } {
  const t = h.t.replace(SINGS, " ").replace(/\s+/g, " ").replace(/^[\s\-–—:：/]+|[\s\-–—:：/]+$/g, "");
  return tidy({ ...h, t: t || h.t });
}

/** What was said, less how people ask for it: 我想听…, 来一首…, "play …" (a song that starts so, 听妈妈的话, stays whole). */
export function saidSong(words: string): string {
  return words
    .trim()
    .replace(/[。.!！?？,，]+$/g, "")
    .replace(/^(?:请|帮我|给我|麻烦)?(?:我想|我要|想|要)?(?:听|放|点|唱|播放|来)(?:一下|一首|首)\s*/u, "")
    .replace(/^(?:请|帮我|给我|麻烦)?(?:我想|我要)(?:听|放|点|唱|播放)\s*/u, "")
    .replace(/^(?:请|帮我|给我)(?:放|点|唱|播放)\s*/u, "")
    .replace(/^(?:please\s+)?(?:play|put on|can you play|i want to hear)\s+/i, "")
    .trim();
}
