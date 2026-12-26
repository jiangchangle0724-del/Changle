/**
 * 打碟 · DJ Booth on a phone: asking for a song in one tap (Dec 21; before: type, pick, then 点这首).
 * A song whose video is known goes straight on the 歌单; one from the site's song list has its video
 * found on YouTube first; one with none found asks for its link (`need`). Taps in a row go out one
 * after another, each with this phone's own mark, so a tap is only done once the room has it.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { dataUrl } from "../../../online/config";
import { haptic } from "../../../lib/sfx";
import { reqOrder } from "../../../shared/dj/deck";
import { DECK, type CrateSong } from "../../../shared/dj/types";
import type { DjView, ReqView } from "../../../shared/protocol";
import { folder, pickId, type Book, type Entry, type Pick } from "./songs";
import { playsThere, ytKtv, ytNamed, type Found } from "./youtube";

export { pickId, pickOf, searchBook, tidy, tidySung, type Book, type Entry, type Pick } from "./songs";

/** What a phone tells the room: the game action `{ x, ...data }`. */
export type G = (x: string, data?: Record<string, unknown>) => void;

/** Why a song has no video from YouTube: the search isn't on (the owner's key), today's searches are used up, none came up, no connection. */
export type NoTube = "nokey" | "quota" | "none" | "network";
export type Need = { pick: Pick; why: NoTube };

/** The song just asked for, for the card that offers the rest (点给谁, 我来唱, 撤回). `ktv`: asked for in KTV 模式: its KTV version is what plays, or why it's the original. */
export type Asked = { key: string; pick: Pick; at: number; ktv?: "ktv" | NoTube };

const mark = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => (b % 36).toString(36)).join("");
/** songs go out no faster than the room takes them */
const GAP_MS = DECK.reqGapMs + 60;
/** the room hasn't got it by then: said again once, then given up */
const WAIT_MS = 3500;
const LOOK_MS = 6000;

/** YouTube's videos for some words, or why none. (None that plays here, and the ones YouTube only plays itself: `out`, party/dj/out.ts) */
export async function look(words: string): Promise<Found | { why: NoTube }> {
  const late = new Promise<"late">((ok) => window.setTimeout(() => ok("late"), LOOK_MS));
  try {
    const r = await Promise.race([ytNamed(words, () => true), late]);
    if (r === "late") return { why: "network" };
    if (r === "nokey" || r === "quota") return { why: r };
    return r.hits.length || r.out.some(playsThere) ? r : { why: "none" };
  } catch {
    return { why: "network" };
  }
}

/** A song's KTV version, or why it has none (`none`: YouTube has nothing made to be sung to with this song's name on it). */
export async function lookKtv(p: Pick): Promise<{ id: string } | { why: NoTube }> {
  const late = new Promise<"late">((ok) => window.setTimeout(() => ok("late"), LOOK_MS));
  try {
    const r = await Promise.race([ytKtv(p.t, p.a), late]);
    if (r === "late") return { why: "network" };
    return typeof r === "string" ? { why: r } : { id: r.id };
  } catch {
    return { why: "network" };
  }
}

type Sent = { key: string; id: string; pick: Pick; data: Record<string, unknown>; x: "req" | "redo"; at: number; tries: number };

/** KTV 模式 on this phone, for this table's night: kept by the table's code, so another night starts without. */
const KTV_KEY = "changle.dj.ktv";
function wasKtv(code: string): boolean {
  try {
    return localStorage.getItem(KTV_KEY) === code;
  } catch {
    return false;
  }
}

export function useAsk({ v, me, g, code, each = DECK.reqEach }: { v: DjView; me: string; g: G; code: string; each?: number }) {
  const d = v.deck;
  const [ktv, setOn] = useState(() => wasKtv(code));
  const setKtv = (on: boolean) => {
    setOn(on);
    try {
      if (on) localStorage.setItem(KTV_KEY, code);
      else localStorage.removeItem(KTV_KEY);
    } catch {
      /* private mode: till the page closes */
    }
  };
  const [busy, setBusy] = useState<Record<string, "finding" | "sending" | "failed">>({});
  const [last, setLast] = useState<Asked | null>(null);
  const [need, setNeed] = useState<Need | null>(null);
  const out = useRef<Sent[]>([]);
  const sent = useRef<Sent[]>([]);
  const clock = useRef(0);
  const say = useRef(g);
  say.current = g;
  const mark1 = (id: string, x: "finding" | "sending" | "failed" | null) =>
    setBusy((b) => {
      const { [id]: _was, ...rest } = b;
      return x ? { ...rest, [id]: x } : rest;
    });

  const pump = useCallback(() => {
    if (clock.current) return;
    const step = () => {
      const one = out.current.shift();
      if (!one) {
        clock.current = 0;
        return;
      }
      one.at = Date.now();
      one.tries++;
      say.current(one.x, { ...one.data, key: one.key });
      sent.current.push(one);
      clock.current = window.setTimeout(step, GAP_MS);
    };
    step();
  }, []);
  useEffect(() => () => window.clearTimeout(clock.current), []);

  // every song in the room now, newest news first: which taps it has
  const here = useMemo(() => [...(d.up ? [d.up] : []), ...d.reqs, ...(d.now ? [d.now] : []), ...d.heard.slice(-3)], [d.up, d.reqs, d.now, d.heard]);
  useEffect(() => {
    if (!sent.current.length) return;
    sent.current = sent.current.filter((s) => {
      // (a rooms server a moment behind the site leaves the mark off: the song itself, then)
      const got = here.some((r) => r.key === s.key || (r.by === me && !r.key && ((s.pick.yt && r.yt === s.pick.yt) || r.text === s.pick.t)));
      if (got) mark1(s.id, null);
      return !got;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [here, me]);
  useEffect(() => {
    const id = window.setInterval(() => {
      const t = Date.now();
      const late = sent.current.filter((s) => t - s.at > WAIT_MS);
      if (!late.length) return;
      sent.current = sent.current.filter((s) => t - s.at <= WAIT_MS);
      for (const s of late) {
        if (s.tries < 2) out.current.push(s);
        else {
          mark1(s.id, "failed");
          setLast((l) => (l?.key === s.key ? null : l));
        }
      }
      pump();
    }, 500);
    return () => window.clearInterval(id);
  }, [pump]);

  const mine = d.reqs.filter((r) => r.by === me).length + (d.up?.by === me ? 1 : 0);
  const enough = mine >= each;
  const full = d.reqs.length >= DECK.reqMax;
  const ended = v.phase === "end";
  const shut = ended || enough || full;

  const send = (p: Pick, data: Record<string, unknown>, id: string, x: "req" | "redo" = "req", ktv?: Asked["ktv"]) => {
    const key = mark();
    mark1(id, "sending");
    out.current.push({ key, id, pick: p, data: ktv ? { ...data, sing: true } : data, x, at: 0, tries: 0 });
    setLast({ key, pick: p, at: Date.now(), ...(ktv ? { ktv } : {}) });
    pump();
  };

  /** Ask for it: at once when its video is known, else once it's found. In KTV 模式 its KTV version, theirs to sing; none, the original, and it's said. */
  const add = (p: Pick, opts: { remix?: boolean } = {}) => {
    const id = pickId(p);
    if (shut || busy[id] === "finding" || busy[id] === "sending") return;
    haptic(15);
    if (p.again) return send(p, { id: p.again }, id, "redo");
    if (p.local) return send(p, { local: p.local }, id);
    if (ktv && !p.ktv && !p.out && !opts.remix) {
      mark1(id, "finding");
      void lookKtv(p).then((k) => {
        if ("id" in k) return send({ ...p, yt: k.id }, { ...(p.song !== undefined ? { song: p.song, text: p.t } : {}), yt: [k.id, p.t, p.a] }, id, "req", "ktv");
        whole(p, id, k.why);
      });
      return;
    }
    whole(p, id, ktv ? (p.ktv === true ? "ktv" : "none") : undefined, opts.remix);
  };

  const whole = (p: Pick, id: string, ktv?: Asked["ktv"], remix = false) => {
    if (p.yt) return send(p, { ...(p.song !== undefined ? { song: p.song, text: p.t } : {}), yt: [p.yt, p.t, p.a], ...(p.out ? { out: true } : {}) }, id, "req", ktv);
    // (the DJ's remix alone: no video, said so by whoever asked)
    if (remix) return send(p, p.song !== undefined ? { song: p.song, text: p.t } : { text: p.t }, id);
    mark1(id, "finding");
    void look(`${p.t} ${p.a}`.trim()).then((r) => {
      if ("why" in r) {
        mark1(id, null);
        setNeed({ pick: p, why: r.why });
        return;
      }
      const x = r.hits.length ? undefined : r.out.find(playsThere);
      const h = x ? { id: x.id!, t: x.t, a: x.a } : r.hits[0];
      const found: Pick = { ...p, yt: h.id, ...(x ? { out: true } : {}) };
      send(found, { ...(p.song !== undefined ? { song: p.song, text: p.t } : {}), yt: p.song !== undefined ? [h.id, h.t, h.a] : [h.id, p.t || h.t, p.a || h.a], ...(x ? { out: true } : {}) }, id, "req", ktv);
    });
  };

  /** Where a song stands in the line now (0: up next), or null. */
  const line = useMemo(() => {
    const order: ReqView[] = [...(d.up ? [d.up] : []), ...(v.shuffle ? d.reqs : reqOrder(d.reqs, d.reqOn ?? {}, Date.now()))];
    return order;
  }, [d.up, d.reqs, d.reqOn, v.shuffle]);
  const inLine = (p: Pick): { r: ReqView; n: number } | null => {
    // (its KTV version is another video of the same song; and in KTV 模式 the original on the 歌单, the DJ's say, isn't the one they'd sing)
    const n = line.findIndex((r) => (p.local ? r.local === p.local : ktv && !r.sing ? false : (p.yt && r.yt === p.yt) || (p.song !== undefined && r.song === p.song) || (r.sing && r.text === p.t && r.artist === p.a)));
    return n >= 0 ? { r: line[n], n } : null;
  };

  // the one just asked for is on already (nothing was playing: it starts within seconds)
  const aired = !!last && !line.some((r) => r.key === last.key) && [...(d.now ? [d.now] : []), ...d.heard.slice(-3)].some((r) => r.key === last.key);

  return { ktv, setKtv, add, busy, last, aired, dismiss: () => setLast(null), need, dropNeed: () => setNeed(null), inLine, line, shut, enough, full, ended, mine };
}
export type Ask = ReturnType<typeof useAsk>;

/** 我来唱 for a song on the 歌单: its KTV version found and put on it (none found: they sing over the one it has). */
export async function singIt(g: G, r: ReqView): Promise<"ktv" | NoTube> {
  const got = await lookKtv({ t: r.text ?? "", a: r.artist ?? "" });
  g("dress", { id: r.id, sing: true, ...("id" in got ? { yt: [got.id, r.text ?? "", r.artist ?? ""] } : {}) });
  return "id" in got ? "ktv" : got.why;
}

/** Said wherever a KTV version was wanted and the original plays (Steve on Dec 25: "如果没有搜到的话你要告诉用户没有找到ktv 版本只能原版"). */
export const NO_KTV: Record<NoTube, { zh: string; en: string }> = {
  none: { zh: "没找到 KTV 版，只有原版", en: "No karaoke version. It's the original" },
  quota: { zh: "今天的 YouTube 搜索用完了，先放原版", en: "Today's searches are used up. It's the original" },
  nokey: { zh: "现在找不了 KTV 版，先放原版", en: "Can't look for karaoke now. It's the original" },
  network: { zh: "网不好，没查到 KTV 版，先放原版", en: "Slow connection, no karaoke found. It's the original" },
};

/* ------------------------------------------------------------------ the site's song list */

let book: Promise<Book> | null = null;

/** The song list (loaded the first time someone types a song: it's big), the ones with a video known first. */
export function loadBook(): Promise<Book> {
  book ??= (async () => {
    const [{ SONG_ROWS }, { toSimplified }, { DJ_SONGS }, { typedAs }] = await Promise.all([import("../../../data/songs"), import("../../../data/t2s"), import("../../../data/djSongs"), import("../../../data/pinyin")]);
    const fold = folder(toSimplified);
    const known = DJ_SONGS.map(([yt, t, a], i): Entry => ({ id: -1 - i, t, a, c: 2, tk: fold(t), key: fold(`${t} ${a}`), yt }));
    const has = new Set(known.map((k) => k.key));
    const rest = SONG_ROWS.map((r): Entry => ({ id: r[0], t: r[1], a: r[2], c: r[9], tk: fold(r[1]), key: fold(`${r[1]} ${r[2]} ${r[3] || ""}`) })).filter((e) => !has.has(fold(`${e.t} ${e.a}`)));
    return { list: [...known, ...rest], fold, typedAs };
  })().catch((e) => {
    book = null;
    throw e;
  });
  return book;
}

/** The files on the big screen's computer (a night of them), from the room, folded the same way. */
export async function loadCrate(code: string, ver: number): Promise<{ v: number; book: Book }> {
  const [res, { toSimplified }] = await Promise.all([fetch(dataUrl(code), { cache: "no-store" }), import("../../../data/t2s")]);
  if (!res.ok) throw new Error(String(res.status));
  const data = (await res.json()) as { v?: number; crate?: CrateSong[] } | null;
  const fold = folder(toSimplified);
  const list = (data?.crate ?? []).map((s, i): Entry => ({ id: i, t: s.t, a: s.a, c: 1, tk: fold(s.t), key: fold(`${s.t} ${s.a}`), local: s.id }));
  return { v: data?.v ?? ver, book: { list, fold } };
}
