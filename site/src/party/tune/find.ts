/**
 * 一人一首: finding a song by typing, the way a KTV's screen does. Our own ten thousand come from a small
 * index on this phone (scripts/find_index.py): a title, a singer, or the first letters of how it's read
 * ("qt" is 晴天). A song that isn't one of ours comes from Apple's own search, asked only when it has to be:
 * Apple answers a home some twenty times a minute, and a whole party shares one home's address.
 */
import { APART } from "../../shared/ours";
import { checkRow, cleanTitle, guessLang, type Song, type SongRow } from "../../shared/songs";

/** A song as the list shows it. `row`: the whole of it, for one that came from Apple (ours are known by their id). */
export type Found = { id: number; t: string; a: string; ae: string; l: number; y: number; /** on one of our records */ known?: boolean; row?: SongRow };
type Entry = Found & { ft: string; fa: string; fe: string; /** singer and title run together */ fj: string; known: boolean; chart: boolean; /** has characters that are read in pinyin */ han: boolean };

const HAN = /[\u3400-\u9fff]/;
/** Case, accents, spaces and punctuation don't count (Beyoncé, APT., 爱在西元前). */
export const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .replace(/đ/g, "d")
    .replace(/[^\p{L}\p{N}]+/gu, "");

export type Finder = {
  find: (q: string, max?: number) => Found[];
  /** ours by id */
  byId: (id: number) => Found | undefined;
  /** these, or this year's well-known ones in the page's language */
  some: (ids: Iterable<number> | "new", zh: boolean) => Found[];
  /** all of them, as far as the index knows them (no preview, no cover): what the wrong titles are picked from */
  songs: Song[];
  simple: (s: string) => string;
};

let finder: Promise<Finder> | null = null;
export function loadFinder(): Promise<Finder> {
  finder ??= Promise.all([import("../../data/find"), import("../../data/pinyin"), import("../../data/t2s")])
    .then(([{ FIND }, pinyin, { toSimplified }]) => makeFinder(FIND, pinyin, toSimplified))
    .catch((e) => {
      finder = null;
      throw e;
    });
  return finder;
}

/** `pinyin`: how Chinese is typed in letters (data/pinyin.ts); `simple`: traditional characters as we write them. */
export function makeFinder(list: string, { typedAs, isSyllable }: Pick<typeof import("../../data/pinyin"), "typedAs" | "isSyllable">, simple: (s: string) => string): Finder {
  const all: Entry[] = [];
  let a = "";
  let ae = "";
  let fa = "";
  let fe = "";
  for (const line of list.split("\n")) {
    if (line[0] === ">") {
      [a, ae = ""] = line.slice(1).split("\t");
      fa = fold(a);
      fe = fold(ae);
      ae ||= a;
      continue;
    }
    const sp = line.indexOf(" ");
    const flag = parseInt(line[sp + 1], 36);
    const y = parseInt(line.slice(sp + 2, sp + 4), 36);
    const t = line.slice(sp + 4);
    const l = flag & 7;
    const han = (l === 0 || l === 2) && (HAN.test(t) || HAN.test(a));
    const ft = fold(t);
    all.push({ id: parseInt(line.slice(0, sp), 36), t, a, ae, l, y: y ? y + 1900 : 0, ft, fa, fe, fj: fa + ft, known: (flag & 8) > 0, chart: (flag & 16) > 0, han });
  }

  /** one typed word against one title or name: 3 the whole of it, 2 its beginning, 1 somewhere in it */
  const text = (of: string, w: string) => (!of ? 0 : of === w ? 3 : of.startsWith(w) ? 2 : of.includes(w) ? 1 : 0);
  const TITLE = [0, 48, 82, 100];
  const NAME = [0, 42, 60, 72];
  /** two run together: the whole of one and the beginning (or all) of the other (周杰伦晴天, 晴天周杰伦) */
  const joined = (a: string, b: string, w: string) => a.length > 1 && w.length > a.length && w.startsWith(a) && b.startsWith(w.slice(a.length));
  const score = (e: Entry, words: string[], whole: string, latin: boolean, spelled: boolean, mixed: RegExpExecArray | null): number => {
    const t = text(e.ft, whole);
    const n = Math.max(text(e.fa, whole), text(e.fe, whole));
    // (a word that is all of a title nobody here knows isn't worth more than the beginning of one everybody does)
    let best = Math.max(t === 3 && !e.known ? 88 : TITLE[t] - (t === 2 ? Math.min(12, e.ft.length - whole.length) : 0), NAME[n]);
    if (!t && !n && (joined(e.fa, e.ft, whole) || joined(e.ft, e.fa, whole) || joined(e.fe, e.ft, whole) || joined(e.ft, e.fe, whole))) best = 95;
    if (latin && e.han && best < 80) {
      const rt = typedAs(whole, e.ft);
      const rn = typedAs(whole, e.fa);
      best = Math.max(best, rt === 2 ? 80 : rt ? 66 - Math.min(10, e.ft.length - 2) : 0, rn === 2 ? 70 : rn ? 44 : 0);
      // (spelled out, syllable by syllable: that is the song, not something with those letters in it)
      if (spelled) best = Math.max(best, rt === 2 ? 96 : rt ? 84 - Math.min(10, e.ft.length - 2) : 0, rn === 2 ? 88 : 0);
      // (zjlqt: whose, and which)
      if (best < 80 && whole.length > 3 && e.fa.length < whole.length && typedAs(whole, e.fj) === 2) best = 92;
    }
    // (half chosen already: 晴t, 周杰伦qt)
    if (mixed && e.han) {
      const [, chosen, rest] = mixed;
      for (const of of [e.ft, e.fj]) if (of.startsWith(chosen)) best = Math.max(best, [0, 78, 94][typedAs(rest, of.slice(chosen.length), 1)]);
    }
    if (words.length > 1 && best < 90) {
      let inTitle = 0;
      const every = words.every((w) => {
        const ab = /^[a-z]+$/.test(w) && e.han;
        if (text(e.ft, w) || (ab && typedAs(w, e.ft))) return ++inTitle;
        return text(e.fa, w) || text(e.fe, w) || (ab && typedAs(w, e.fa));
      });
      if (every) best = Math.max(best, spelled ? 60 : inTitle ? 90 : 62);
    }
    return best ? best + (e.known ? 9 : 0) + (e.chart ? 3 : 0) : 0;
  };

  const shown = (es: Entry[], max: number): Found[] => {
    const seen = new Set<string>();
    const out: Found[] = [];
    for (const e of es) {
      // (one with its title in two languages, "昨日重现 · Yesterday Once More", is the same song as the one with either)
      const keys = [e.ft, ...(e.t.includes(" · ") ? e.t.split(" · ").map(fold) : [])].map((t) => `${t}|${e.fa}`);
      if (keys.some((k) => seen.has(k))) continue;
      keys.forEach((k) => seen.add(k));
      out.push({ id: e.id, t: e.t, a: e.a, ae: e.ae, l: e.l, y: e.y, known: e.known });
      if (out.length >= max) break;
    }
    return out;
  };

  const ids = new Map(all.map((e) => [e.id, e]));
  return {
    simple,
    byId: (id) => ids.get(id),
    songs: all.map((e) => ({ id: e.id, t: e.t, a: e.a, ae: e.ae, l: e.l, y: e.y, p: "", art: "", s: "", c: e.chart ? 1 : 0, k: 0, g: 0 })),
    find(q, max = 40) {
      let words = simple(q)
        .split(/[\s,，、·]+/)
        .map(fold)
        .filter(Boolean);
      const whole = words.join("");
      if (!whole) return [];
      const latin = /^[a-z]{2,}$/.test(whole);
      // An iPhone's own Chinese keyboard writes what is being spelled apart, until a word is chosen: qt is "q t" in the
      // field, and qingtian "qing tian". Single letters are no words at all then; syllables are the song's before anybody's
      if (latin && words.every((w) => w.length === 1)) words = [whole];
      const spelled = latin && words.length > 1 && words.every((w) => w.length === 1 || isSyllable(w));
      const mixed = /^([\u3400-\u9fff]+)([a-z]+)$/.exec(whole);
      const hits: { e: Entry; n: number; i: number }[] = [];
      all.forEach((e, i) => {
        const n = score(e, words, whole, latin, spelled, mixed);
        if (n) hits.push({ e, n, i });
      });
      hits.sort((x, y) => y.n - x.n || x.i - y.i);
      return shown(
        hits.map((h) => h.e),
        max,
      );
    },
    some(from, zh) {
      const mine = (e: Entry) => (zh ? e.l !== 5 : e.l === 1);
      const newest = Math.max(...all.map((e) => e.y));
      const es = from === "new" ? all.filter((e) => mine(e) && e.y >= newest - 1 && (e.chart || e.known)) : [...from].map((id) => ids.get(id)).filter((e): e is Entry => !!e);
      return shown(es, es.length);
    },
  };
}

/**
 * A few to start from when nothing comes to mind, in the page's own language first: from the question's records;
 * or this year's (`"new"`: no more than two by one singer, and no nursery rhyme that was only put out again), then
 * the ones everybody sings. `mix` shuffles.
 */
export function startersFor(f: Finder, lists: Record<string, readonly number[]>, from: readonly string[] | "new", zh: boolean, mix: <T>(xs: T[]) => T[]): Found[] {
  const home = (s: Found) => (zh ? s.l === 0 || s.l === 2 : s.l === 1);
  const of = (ls: readonly string[]) => f.some(ls.flatMap((l) => lists[l] ?? []), zh);
  if (from !== "new") {
    // (a page in English: that record's own English one, where there is one)
    const all = of(zh ? from : from.map((l) => (lists[`${l}-en`] ? `${l}-en` : l)));
    const mine = mix(all.filter(home));
    if (mine.length >= 12) return mine;
    // (a page in English has few of its own on some of our records: then what everybody knows; but a carol stays a carol)
    const more = zh || from.some((l) => APART.includes(l)) ? all.filter((s) => !home(s)) : of(["hits-en"]).filter((s) => !mine.some((x) => x.id === s.id));
    return [...mine, ...mix(more)];
  }
  const apart = new Set(APART.flatMap((l) => lists[l] ?? []));
  const by = new Map<string, number>();
  const fresh = mix(f.some("new", zh)).filter((s) => {
    if (!home(s) || apart.has(s.id)) return false;
    by.set(s.a, (by.get(s.a) ?? 0) + 1);
    return by.get(s.a)! <= 2;
  });
  // (known ones before the rest; Cantonese after Mandarin, there being far more of it)
  const rank = (s: Found) => (s.known ? 0 : s.l === 2 ? 2 : 1);
  const first = [0, 1].flatMap((k) => fresh.filter((s) => rank(s) === k));
  const seen = new Set(first.map((s) => s.id));
  const rest = mix(of(zh ? ["hits", "ktv"] : ["hits-en", "en"])).filter((s) => home(s) && !seen.has(s.id));
  return [...first, ...rest, ...fresh.filter((s) => rank(s) === 2)];
}

/* ------------------------------------------------------------------ Apple's own search */

const PRE = "https://audio-ssl.itunes.apple.com/itunes-assets/";
const SUF = ".plus.aac.p.m4a";
const ART = /^https:\/\/is(\d)-ssl\.mzstatic\.com\/image\/thumb\/(.+)\/\d+x\d+bb\.(?:jpg|png)$/;
/** not the song: nobody sings on these */
const EMPTY = /伴奏|伴唱|純音樂|纯音乐|卡拉\s?ok|karaoke|instrumental|backing track|made famous|in the style of|tribute|ringtone|鈴聲|铃声|鋼琴版|钢琴版|music box|八音盒|lullaby|8-?bit/i;
/** the song, but not as everyone knows it: after the others */
const OTHER = /(?:^|[^a-z])live(?![a-z])|現場|现场|演唱會|演唱会|remix|\bmix\)|sped up|slowed|acoustic|\bdemo\b|\bcover\b|翻唱|女聲|女声版|男声版|dj\s?版|version\)|\bedit\)/i;

type Hit = { trackId?: number; trackName?: string; artistName?: string; collectionName?: string; previewUrl?: string; artworkUrl100?: string; releaseDate?: string; kind?: string };

export function rowFromSearch(h: Hit, store: string, simple: (s: string) => string): SongRow | null {
  const { trackId: id, trackName: name = "", artistName: artist = "", previewUrl: url = "" } = h;
  if (!id || !Number.isSafeInteger(id) || !name || !artist || !url.startsWith(PRE) || EMPTY.test(name) || EMPTY.test(artist)) return null;
  const lang = guessLang(name, artist, store);
  const zh = lang === 0 || lang === 2;
  const title = cleanTitle(zh ? simple(name) : name, lang).slice(0, 120);
  const m = ART.exec(h.artworkUrl100 ?? "");
  const p = url.endsWith(SUF) ? url.slice(PRE.length, -SUF.length) : url;
  return [id, title, (HAN.test(artist) ? simple(artist) : artist).slice(0, 120), "", lang, Number((h.releaseDate ?? "").slice(0, 4)) || 0, p, m ? `${m[1]}|${m[2]}` : "", store, 0, 0, 0];
}

const asked = new Map<string, Found[]>();
/** where Apple is asked, one shop after the other while there's nothing: Taiwan's has most Chinese songs, and the world's */
export const shopsFor = (q: string, zh: boolean) => (zh || HAN.test(q) ? ["tw", "cn", "us"] : ["ca", "us", "tw"]);

/** What Apple has for these words; null when it wouldn't say (too many asking from this home, or no connection). */
export async function askApple(q: string, zh: boolean, simple: (s: string) => string, signal?: AbortSignal): Promise<Found[] | null> {
  const words = q.trim().replace(/\s+/g, " ").slice(0, 80);
  if (!words) return [];
  const key = `${zh ? "zh" : "en"}|${words.toLowerCase()}`;
  const kept = asked.get(key);
  if (kept) return kept;
  let refused = false;
  for (const store of shopsFor(words, zh)) {
    let hits: Hit[];
    try {
      // (never `media=music`: Apple sends an iPhone's browser that asks so to its Music app, and the page gets nothing)
      const r = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(words)}&entity=song&limit=30&country=${store}`, { signal });
      if (!r.ok) throw new Error(String(r.status));
      hits = ((await r.json()) as { results?: Hit[] }).results ?? [];
    } catch (e) {
      if (signal?.aborted) throw e;
      refused = true;
      break;
    }
    const seen = new Set<string>();
    const out: (Found & { other: boolean })[] = [];
    for (const h of hits) {
      const row = rowFromSearch(h, store, simple);
      const s = row && checkRow(row);
      if (!row || !s) continue;
      const k = `${fold(s.t)}|${fold(s.a)}`;
      const other = OTHER.test(h.trackName ?? "") || /(?:^|[^a-z])live(?![a-z])|演唱會|演唱会/i.test(h.collectionName ?? "");
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({ id: s.id, t: s.t, a: s.a, ae: s.ae, l: s.l, y: s.y, row, other });
    }
    if (!out.length) continue;
    const list = [...out.filter((x) => !x.other), ...out.filter((x) => x.other)].map(({ other: _, ...x }) => x);
    asked.set(key, list);
    return list;
  }
  return refused ? null : [];
}
