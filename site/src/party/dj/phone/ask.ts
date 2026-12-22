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
import type { YtHit } from "../../../shared/dj/youtube";
import type { DjView, ReqView } from "../../../shared/protocol";
import { karaoke, ytSearch } from "./youtube";

/** What a phone tells the room: the game action `{ x, ...data }`. */
export type G = (x: string, data?: Record<string, unknown>) => void;

/** A song a phone can ask for: `yt`, its video, when it's known; `song`, its number on the site's list;
 *  `local`, a file on the big screen's computer; `again`, one played tonight (its id there). */
export type Pick = { t: string; a: string; yt?: string; song?: number; local?: string; again?: string };
export const pickId = (p: Pick) => (p.local ? `f:${p.local}` : p.yt ? `y:${p.yt}` : p.song !== undefined ? `s:${p.song}` : `t:${p.t}|${p.a}`);

/** Why a song has no video from YouTube: the search isn't on (the owner's key), today's searches are used up, none came up, no connection. */
export type NoTube = "nokey" | "quota" | "none" | "network";
export type Need = { pick: Pick; why: NoTube };

/** The song just asked for, for the card that offers the rest (点给谁, 我来唱, 撤回). */
export type Asked = { key: string; pick: Pick; at: number };

const mark = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => (b % 36).toString(36)).join("");
/** songs go out no faster than the room takes them */
const GAP_MS = DECK.reqGapMs + 60;
/** the room hasn't got it by then: said again once, then given up */
const WAIT_MS = 3500;
const LOOK_MS = 6000;

/** YouTube's videos for some words, or why none. */
export async function look(words: string): Promise<{ hits: YtHit[] } | { why: NoTube }> {
  const late = new Promise<"late">((ok) => window.setTimeout(() => ok("late"), LOOK_MS));
  try {
    const r = await Promise.race([ytSearch(words), late]);
    if (r === "late") return { why: "network" };
    if (r === "nokey" || r === "quota") return { why: r };
    return r.length ? { hits: r } : { why: "none" };
  } catch {
    return { why: "network" };
  }
}

type Sent = { key: string; id: string; pick: Pick; data: Record<string, unknown>; x: "req" | "redo"; at: number; tries: number };

export function useAsk({ v, me, g, each = DECK.reqEach }: { v: DjView; me: string; g: G; each?: number }) {
  const d = v.deck;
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

  const send = (p: Pick, data: Record<string, unknown>, id: string, x: "req" | "redo" = "req") => {
    const key = mark();
    mark1(id, "sending");
    out.current.push({ key, id, pick: p, data, x, at: 0, tries: 0 });
    setLast({ key, pick: p, at: Date.now() });
    pump();
  };

  /** Ask for it: at once when its video is known, else once it's found. */
  const add = (p: Pick, opts: { remix?: boolean } = {}) => {
    const id = pickId(p);
    if (shut || busy[id] === "finding" || busy[id] === "sending") return;
    haptic(15);
    if (p.again) return send(p, { id: p.again }, id, "redo");
    if (p.local) return send(p, { local: p.local }, id);
    if (p.yt) return send(p, { ...(p.song !== undefined ? { song: p.song, text: p.t } : {}), yt: [p.yt, p.t, p.a] }, id);
    // (the DJ's remix alone: no video, said so by whoever asked)
    if (opts.remix) return send(p, p.song !== undefined ? { song: p.song, text: p.t } : { text: p.t }, id);
    mark1(id, "finding");
    void look(`${p.t} ${p.a}`.trim()).then((r) => {
      if ("why" in r) {
        mark1(id, null);
        setNeed({ pick: p, why: r.why });
        return;
      }
      const h = r.hits[0];
      const found: Pick = { ...p, yt: h.id };
      send(found, { ...(p.song !== undefined ? { song: p.song, text: p.t } : {}), yt: p.song !== undefined ? [h.id, h.t, h.a] : [h.id, p.t || h.t, p.a || h.a] }, id);
    });
  };

  /** Where a song stands in the line now (0: up next), or null. */
  const line = useMemo(() => {
    const order: ReqView[] = [...(d.up ? [d.up] : []), ...(v.shuffle ? d.reqs : reqOrder(d.reqs, d.reqOn ?? {}, Date.now()))];
    return order;
  }, [d.up, d.reqs, d.reqOn, v.shuffle]);
  const inLine = (p: Pick): { r: ReqView; n: number } | null => {
    const n = line.findIndex((r) => (p.yt && r.yt === p.yt) || (p.song !== undefined && r.song === p.song) || (p.local && r.local === p.local));
    return n >= 0 ? { r: line[n], n } : null;
  };

  return { add, busy, last, dismiss: () => setLast(null), need, dropNeed: () => setNeed(null), inLine, line, shut, enough, full, ended, mine };
}
export type Ask = ReturnType<typeof useAsk>;

/** 我来唱 for a song on the 歌单: its karaoke video found and put on it (none found: they sing over the one it has). */
export async function singIt(g: G, r: ReqView): Promise<"ktv" | "own"> {
  const got = await look(karaoke(`${r.text ?? ""} ${r.artist ?? ""}`.trim()));
  const h = "hits" in got ? got.hits[0] : null;
  g("dress", { id: r.id, sing: true, ...(h ? { yt: [h.id, r.text ?? h.t, r.artist ?? h.a] } : {}) });
  return h ? "ktv" : "own";
}

/* ------------------------------------------------------------------ the site's song list */

/** A song on the site's list (or a file on the big screen's computer: `local`), folded for searching. */
export type Entry = { id: number; t: string; a: string; c: number; tk: string; key: string; local?: string; yt?: string };
export type Book = { list: Entry[]; fold: (x: string) => string };
let book: Promise<Book> | null = null;

const folder = (simple: (x: string) => string) => (x: string) => simple(x.toLowerCase()).replace(/[\s'"’.,!?·・\-_/()（）《》「」【】]+/g, "");

/** The song list (loaded the first time someone types a song: it's big), the ones with a video known first. */
export function loadBook(): Promise<Book> {
  book ??= (async () => {
    const [{ SONG_ROWS }, { toSimplified }, { DJ_SONGS }] = await Promise.all([import("../../../data/songs"), import("../../../data/t2s"), import("../../../data/djSongs")]);
    const fold = folder(toSimplified);
    const known = DJ_SONGS.map(([yt, t, a], i): Entry => ({ id: -1 - i, t, a, c: 2, tk: fold(t), key: fold(`${t} ${a}`), yt }));
    const has = new Set(known.map((k) => k.key));
    const rest = SONG_ROWS.map((r): Entry => ({ id: r[0], t: r[1], a: r[2], c: r[9], tk: fold(r[1]), key: fold(`${r[1]} ${r[2]} ${r[3] || ""}`) })).filter((e) => !has.has(fold(`${e.t} ${e.a}`)));
    return { list: [...known, ...rest], fold };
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

/** The songs a few typed letters could mean: the title itself first, then titles that start so, then the rest; known and chart songs first. */
export function searchBook(b: Book, q: string, most = 8): Entry[] {
  const k = b.fold(q);
  if (!k) return [];
  // (周杰伦 晴天, 周杰伦的晴天: the singer said first)
  const [who, ...rest] = q.trim().split(/\s+|的/u);
  const turned = rest.length ? b.fold(rest.join("") + who) : "";
  const hits: [number, Entry][] = [];
  for (const e of b.list) {
    const rank = e.tk === k ? 0 : (turned && e.key.startsWith(turned)) || e.tk.startsWith(k) ? 1 : e.tk.includes(k) ? 2 : e.key.includes(k) ? 3 : -1;
    if (rank >= 0) hits.push([rank * 3 + (2 - e.c), e]);
  }
  hits.sort((x, y) => x[0] - y[0]);
  return hits.slice(0, most).map((h) => h[1]);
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
