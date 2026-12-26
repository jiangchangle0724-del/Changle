/**
 * 打碟 · 点歌台 on a phone (Dec 21): party songs by mood or by singer, one tap each; a search that finds
 * as it's typed (a name, a singer, pinyin or its first letters) or said; a link or a playlist pasted in
 * the same box; a song file from this phone. KTV 模式 under the box (Steve on Dec 25: "这里第一张图应该也要有一个KTV 模式"):
 * on, every song asked for is its KTV version, or it's said there's none. A song's
 * + turns to ✓ and its place in the line, and what else to do with it comes after (AskedCard.tsx).
 * Also on the shared phone's sheet (`me`: the table's own, SHARED_BY).
 */
import { Check, ChevronDown, ChevronRight, ExternalLink, ListPlus, Loader2, Mic, Plus, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useRoom } from "../../../online/RoomContext";
import { DECK } from "../../../shared/dj/types";
import { hasSongs, moodsOn, singersOf, songsOf, type MoodKey } from "../../../shared/dj/moods";
import { firstOf, listLinkOf, namesSong, sharedSong, wordsOf, type NamedSong } from "../../../shared/dj/playlists";
import { isKaraoke, standIns, ytIdOf, ytListOf, type YtHit } from "../../../shared/dj/youtube";
import type { DjView } from "../../../shared/protocol";
import type { DjSong } from "../../../data/djSongs";
import { EmptyState } from "../../../ui/EmptyState";
import { Skeleton } from "../../../ui/Skeleton";
import { haptic } from "../../../lib/sfx";
import { Cover, Singer } from "../art";
import { Toy } from "../toys";
import type { Near } from "../midnight/clock";
import { FirstCard } from "../midnight/PhoneMidnight";
import { loadBook, loadCrate, look, pickId, pickOf, searchBook, tidy, tidySung, type Ask, type Book, type G, type Pick } from "./ask";
import { ImportList, type ListSource } from "./ImportList";
import { SendSongs } from "./SendSongs";
import { FACES, SingerHead, Singers } from "./Singers";
import { singerTyped, wordsFor } from "./songs";
import { useSpeech } from "./speech";
import { cant, karaoke, named, NOT_HERE, playsThere, sameSong, ytFind, ytInfo, ytNamed, type YtNot } from "./youtube";

/** a mood's toy (docs/ART.md) and its light */
const MOOD_LOOK: Record<MoodKey | "singers", { toy: string; gel: string }> = {
  hot: { toy: "fire", gel: "--gel-coral" },
  singers: { toy: "star", gel: "--gel-periwinkle" },
  xmas: { toy: "xmas", gel: "--gel-mint" },
  nye: { toy: "nye", gel: "--gel-lemon" },
  cny: { toy: "cny", gel: "--gel-vermilion" },
  bday: { toy: "cake", gel: "--gel-rose" },
  ktv: { toy: "mic", gel: "--gel-violet" },
  party: { toy: "speaker", gel: "--gel-tangerine" },
  en: { toy: "guitar", gel: "--gel-cyan" },
  yue: { toy: "taxi", gel: "--gel-pink" },
  kpop: { toy: "lightstick", gel: "--gel-orchid" },
  duet: { toy: "duet", gel: "--gel-blue" },
  old: { toy: "tape", gel: "--gel-honey" },
  kids: { toy: "family", gel: "--gel-lime" },
};
/** What came back is the pasted link's own video. */
const isLinked = (t: { q: string }, link: string | null) => !!link && ytIdOf(t.q) === link;

/** songs a mood shows, and how many more each time (its list goes on where it was: nothing already seen moves) */
const SHELF = 12;

/** 跨年: a tap puts the song forward as the new year's first instead (midnight/PhoneMidnight.tsx); `finding`, the one whose video is being looked for. */
type Wish = { kind: string; add: (p: Pick) => void; finding: string | null };

/** One song, its picture and its +: a tap on the row asks for it. */
export function SongRow({ p, ask, zh, note, wish, s }: { p: Pick; ask: Ask; zh: boolean; note?: string; wish?: Wish; s?: number }) {
  const id = pickId(p);
  const busy = wish ? (wish.finding === id ? "finding" : undefined) : ask.busy[id];
  const at = wish ? null : ask.inLine(p);
  const row = useRef<HTMLButtonElement>(null);
  const press = () => {
    if (wish) {
      if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
      if (!wish.finding) wish.add(p);
      return;
    }
    if (at || busy === "finding" || busy === "sending" || ask.shut) return;
    // (the keyboard goes: what else to do with the song comes up where it was)
    if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
    fly(row.current);
    ask.add(p);
  };
  const place = at ? (at.n === 0 ? (zh ? "下一首" : "Up next") : zh ? `第 ${at.n + 1} 首` : `No. ${at.n + 1}`) : null;
  return (
    <li>
      <button ref={row} type="button" className={`djr-song${at ? " is-in" : ""}`} onClick={press} disabled={!wish && ask.shut && !at}>
        <Cover yt={p.yt} name={p.t} />
        <span className="djr-song-text">
          <span className="djr-song-t">{p.t}</span>
          {busy === "failed" ? <span className="djr-song-a">{zh ? "没点上，再点一次" : "That didn't go through. Tap again"}</span> : busy === "finding" && ask.ktv && !wish ? <span className="djr-song-a">{zh ? "在找 KTV 版…" : "Finding karaoke…"}</span> : <Singer a={note ?? p.a} s={s} zh={zh} />}
        </span>
        {at ? (
          <span className="djr-song-in">
            <Check size={16} strokeWidth={3} aria-hidden="true" />
            {place}
          </span>
        ) : (
          <span className={`djr-plus${busy === "finding" || busy === "sending" ? " is-busy" : ""}`}>
            {busy === "finding" || busy === "sending" ? <Loader2 size={22} aria-hidden="true" /> : wish ? <Toy name={wish.kind} /> : ask.ktv ? <Mic size={22} strokeWidth={2.4} aria-hidden="true" /> : <Plus size={24} strokeWidth={2.6} aria-hidden="true" />}
            <span className="ui-visually-hidden">{busy === "finding" || busy === "sending" ? (zh ? "正在点" : "Asking") : wish ? (zh ? "推荐这首" : "Put it forward") : ask.ktv ? (zh ? "点来唱" : "Ask to sing it") : zh ? "点这首" : "Ask for it"}</span>
          </span>
        )}
      </button>
    </li>
  );
}

/** A song YouTube only plays itself: its name, and how it plays all the same (out.ts). */
function ThereBody({ name, zh }: { name: string; zh: boolean }) {
  return (
    <>
      {name && <b>{`${name}\n`}</b>}
      <span>{zh ? "照样能点。轮到它，在电视上点一下，就去 YouTube 里放，放完回来接着下一首。" : "You can still add it. When its turn comes, one tap on the TV plays it on YouTube, and the next song follows when you come back."}</span>
    </>
  );
}

/** A YouTube link whose video can't play on the TV: why; it plays on YouTube itself (`ask`), or the same song from a video that plays here (`other`). */
function NotHere({ x, zh, ask, other }: { x: YtNot; zh: boolean; ask: (() => void) | null; other: () => void }) {
  const find = { label: zh ? "找一个能放的" : "Find one that plays", onClick: other };
  return (
    <>
      <EmptyState title={NOT_HERE[x.no][zh ? "zh" : "en"]} body={ask ? <ThereBody name={x.t} zh={zh} /> : x.t || undefined} action={ask ? { label: zh ? "照样点" : "Add it anyway", onClick: ask } : x.t ? find : undefined} />
      {ask && x.t && (
        <button type="button" className="djr-more" onClick={other}>
          <Search size={20} aria-hidden="true" />
          <span>{zh ? "找同一首歌，电视上直接能放的" : "Find the same song from a video the TV can play"}</span>
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      )}
    </>
  );
}

/** The song's picture flies into 歌单 at the bottom of the page (nothing flies with reduced motion). */
function fly(row: HTMLElement | null) {
  const from = row?.querySelector<HTMLElement>(".djx-cover");
  const to = document.querySelector<HTMLElement>("[data-fly-to]");
  if (!from || !to || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !from.animate) return;
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  const c = from.cloneNode(true) as HTMLElement;
  c.classList.add("djr-fly");
  Object.assign(c.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` });
  document.body.append(c);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  c.animate(
    [
      { transform: "translate(0,0) scale(1)", opacity: 1, easing: "cubic-bezier(0.33,0,0.4,1)" },
      { transform: `translate(${dx * 0.25}px, ${Math.min(-36, dy * 0.12 - 40)}px) scale(1.12)`, opacity: 1, offset: 0.32, easing: "cubic-bezier(0.5,0,0.8,0.5)" },
      { transform: `translate(${dx}px, ${dy}px) scale(0.28)`, opacity: 0.25 },
    ],
    { duration: 560 },
  ).onfinish = () => {
    c.remove();
    to.animate?.([{ transform: "scale(1)" }, { transform: "scale(1.28)" }, { transform: "scale(1)" }], { duration: 260, easing: "cubic-bezier(0.34,1.56,0.64,1)" });
  };
}

export function SongBox({ v, g, zh, ask, shared = false, near = null, plan }: { v: DjView; g: G; zh: boolean; ask: Ask; shared?: boolean; near?: Near | null; plan?: () => void }) {
  const d = v.deck;
  const { code, me } = useRoom();
  const [q, setQ] = useState("");
  const typed = q.trim();
  const box = useRef<HTMLInputElement>(null);
  const [date] = useState(() => new Date());
  const [mood, setMood] = useState<MoodKey | "singers">("hot");
  const [pages, setPages] = useState(1);
  // 歌手: whose songs are listed (none: their faces)
  const [star, setStar] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [songs, setSongs] = useState<DjSong[] | null>(null);
  useEffect(() => {
    let gone = false;
    void import("../../../data/djSongs").then(
      (m) => !gone && setSongs(m.DJ_SONGS),
      () => !gone && setSongs([]),
    );
    return () => {
      gone = true;
    };
  }, []);
  const moods = useMemo(() => moodsOn(date.getMonth() + 1, date.getDate(), zh).filter((m) => !songs || hasSongs(songs, m.key)), [date, zh, songs]);
  const all = useMemo(() => (!songs ? [] : mood !== "singers" ? songsOf(songs, mood, zh) : star ? songs.filter((s) => s[2] === star) : []), [songs, mood, zh, star]);
  const shelf = star ? all : all.slice(0, SHELF * pages);
  const faces = useMemo(() => (songs && mood === "singers" ? singersOf(songs, zh).length : 0), [songs, mood, zh]);
  const left = star ? 0 : mood === "singers" ? faces - FACES * pages : all.length - shelf.length;

  // the site's own list, or on a night of the big screen's own files, those
  const [book, setBook] = useState<Book | null>(null);
  const [crate, setCrate] = useState<{ v: number; book: Book } | null>(null);
  const [failed, setFailed] = useState(false);
  const open = () => {
    if (d.local) {
      if (!crate || crate.v !== v.crateV) loadCrate(code, v.crateV).then(setCrate, () => setFailed(true));
    } else if (!book) loadBook().then(setBook, () => setFailed(true));
  };
  useEffect(() => {
    if (d.local) open();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.local, v.crateV]);
  const using = d.local ? (crate?.book ?? null) : book;
  // (a singer's name typed and nothing else: all of theirs we have first, free and at once)
  const whose = useMemo(() => (songs && typed && !d.local ? singerTyped(songs, typed, book) : null), [songs, typed, d.local, book]);
  const theirs = useMemo(() => (whose && songs ? songs.filter((s) => s[2] === whose) : []), [songs, whose]);
  const hits = useMemo(() => (using && typed ? searchBook(using, typed).filter((e) => !theirs.some((s) => s[0] === e.yt)) : []), [using, typed, theirs]);

  // 跨年: a song put forward as the new year's first
  const [picking, setPicking] = useState(false);
  const [finding, setFinding] = useState<string | null>(null);
  const [lost, setLost] = useState(false);
  const first = near && near.left > 0 && !shared && !d.local && !ask.ended ? near : null;
  const wish: Wish | undefined =
    picking && first
      ? {
          kind: first.on.kind,
          finding,
          add: (p) => {
            haptic(15);
            setLost(false);
            const put = (yt: string) => {
              g("first", { yt: [yt, p.t, p.a] });
              setPicking(false);
              setQ("");
              window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
            };
            if (p.yt) return put(p.yt);
            setFinding(pickId(p));
            void look(`${p.t} ${p.a}`.trim()).then((r) => {
              setFinding(null);
              if ("hits" in r && r.hits[0]) put(r.hits[0].id);
              else setLost(true);
            });
          },
        }
      : undefined;

  // (one song shared from another app: looked for by its name, like any other; its link plays nothing here.
  // Steve, Dec 22: "单曲不能播放")
  // one song's own link pasted (网易云's, QQ 音乐's, Spotify's, Apple Music's; YouTube's is `link`), or an app's share
  // text of one: it's asked for as soon as its video's found, no + to look for (Steve on Dec 24: "Spotify的链接放进来也听不了？")
  // (`kept`: a YouTube link whose own video can't play here. YouTube's reason isn't got round: the same song from another
  // video goes on in its place, by itself; Steve on Dec 26: "得帮我想个办法饶过youtube 成人类视频的限制")
  const [one, setOne] = useState<(NamedSong & { q: string; kept?: YtNot }) | null>(null);
  const byName = (s: NamedSong, words = wordsOf(s), kept?: YtNot) => {
    setOne({ ...s, q: words, ...(kept ? { kept } : {}) });
    setQ(words);
  };
  // (no video of it plays here: its file from this phone does; the button for that, at the page's foot)
  const sendIt = () => {
    setQ("");
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(() => document.querySelector(".djr-send")?.scrollIntoView({ block: "center", behavior: calm ? "instant" : "smooth" }), 80);
  };
  const put = (text: string) => {
    const s = d.local ? null : ytIdOf(text) ? null : sharedSong(text);
    if (s) byName(s);
    else setQ(text);
  };

  const link = ytIdOf(typed);
  const theOne = one && one.q === typed && !d.local ? one : null;
  // (its characters as the list has them, simplified; the spaces between words stay)
  const fold = (x: string) => (using ? x.replace(/\p{Script=Han}/gu, (c) => using.fold(c)) : x);
  // (the song list has it: no search for it)
  const ours = theOne ? (hits.find((e) => (e.yt || e.local) && namesSong(e.t, theOne, fold) && (!theOne.a || namesSong(e.a, firstOf(theOne.a), fold))) ?? null) : null;
  const list: ListSource | null = useMemo(() => {
    if (d.local) return null;
    const id = ytListOf(typed);
    if (id) return { kind: "yt", id };
    const other = listLinkOf(typed);
    return other ? { kind: "other", url: other.url, from: other.from } : null;
  }, [d.local, typed]);

  // YouTube: a pasted link's video at once; a search by itself only when the list has nothing (each
  // one costs the day's allowance), or when asked for with its own button
  const [tube, setTube] = useState<{ q: string; hits: YtHit[]; not?: YtNot; out?: YtNot[]; any?: boolean; ktv?: boolean } | null>(null);
  /** KTV 模式: the search is for versions to sing to, too */
  const ktv = ask.ktv && !picking && !d.local;
  const [looking, setLooking] = useState(false);
  const [trouble, setTrouble] = useState<"nokey" | "quota" | "network" | null>(null);
  const seq = useRef(0);
  const searchTube = (words: string, isLink = false, any = false) => {
    const n = ++seq.current;
    setLooking(true);
    setTrouble(null);
    const job = isLink ? ytInfo(words).then((r) => (cant(r) ? { hits: [], not: r } : { hits: [r] })) : theOne && !theOne.kept ? ytNamed(words, (t) => namesSong(t, theOne, fold)) : ytFind(ktv ? karaoke(words) : words, theOne ? "free" : any ? "any" : undefined);
    void job
      .then((r) => {
        if (n !== seq.current) return;
        if (typeof r === "string") setTrouble(r);
        else if ("not" in r && r.not?.t && !picking) byName(named(r.not), sameSong(r.not), r.not);
        else setTube({ q: typed, any, ...(ktv && !isLink ? { ktv: true } : {}), ...r });
      })
      .catch(() => n === seq.current && setTrouble("network"))
      .finally(() => n === seq.current && setLooking(false));
  };
  useEffect(() => {
    seq.current++;
    setLooking(false);
    setTrouble(null);
    if (d.local || list || !typed) return;
    if (link) {
      searchTube(link, true);
      return;
    }
    // (one song's name, in KTV 模式: asked for straight away, which looks for its KTV version itself)
    if (ktv && theOne) return;
    if (!(book || (theOne && failed)) || (theOne ? ours : hits.length || theirs.length) || Array.from(typed).length < 2) return;
    const id = window.setTimeout(() => searchTube(typed), theOne ? 0 : 900);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typed, link, !!list, d.local, !!book, failed, hits.length > 0 || theirs.length > 0, !!ours, ktv]);
  // (a named song's: the videos with its name on them first, the others only when there are some; none, and it's said)
  const got = tube && tube.q === typed && (isLinked(tube, link) || !!tube.ktv === ktv) ? tube : null;
  const toSing = !!got?.ktv && got.hits.some(isKaraoke);
  const found = got ? got.hits.filter((h) => !toSing || isKaraoke(h)).map((h) => ({ h, ...(toSing ? tidySung(h) : tidy(h)) })) : [];
  const sung = (x: YtHit) => !!theOne?.a && namesSong(`${x.t} ${x.a}`, firstOf(theOne.a), fold);
  const ofIt = theOne ? found.filter((x) => namesSong(x.h.t, theOne, fold)) : [];
  const its = theOne?.kept ? standIns(ofIt.map((x) => x.h), theOne.kept.t, (h) => !theOne.a || sung(h)).map((h) => ofIt.find((x) => x.h === h)!) : ofIt.sort((x, y) => Number(sung(y.h)) - Number(sung(x.h)));
  const tubeRows = theOne ? [...its, ...(its.length ? found.filter((x) => !its.includes(x) && sung(x.h)) : [])] : found;
  const none = theOne && tube?.q === typed && !its.length && !ours ? (tube.out ?? []).filter((x) => namesSong(x.t, theOne, fold)) : [];
  const missed = theOne?.kept ?? none.find((x) => playsThere(x) && !!theOne?.a && namesSong(`${x.t} ${x.a}`, firstOf(theOne.a), fold)) ?? none.find(playsThere) ?? none[0] ?? null;
  // what YouTube only plays itself: asked for all the same, and opened there from the TV when its turn comes (out.ts;
  // Steve on Dec 25: "我希望这个网站可以放所有的音乐，不需要自己上传的那种"). Under the ones that play here, two at most
  const outs = (link || theOne || !tube || tube.q !== typed ? [] : (tube.out ?? [])).filter(playsThere).slice(0, 2);
  const thereOf = (x: YtNot): Pick => ({ ...((n) => ({ t: n.t || x.t, a: n.a || x.a }))(tidy({ id: x.id!, t: x.t, a: x.a })), yt: x.id!, out: true });
  const askThere = (x: YtNot) => {
    setQ("");
    ask.add(thereOf(x));
  };
  // it's found: asked for, once
  const asked = useRef("");
  const picked: Pick | null = link && found[0] ? { t: found[0].t, a: found[0].a, yt: found[0].h.id, ktv: true } : ktv && theOne && (ours || book || failed) ? (ours ? pickOf(ours) : { t: theOne.t, a: firstOf(theOne.a) }) : ours ? pickOf(ours) : theOne && its[0] ? { ...(theOne.kept ? { t: theOne.t, a: theOne.a } : { t: its[0].t, a: its[0].a }), yt: its[0].h.id } : null;
  const pickIt = picked && theOne?.kept ? { ...picked, kept: theOne.kept.no } : picked;
  /** the link's own video, when YouTube itself plays it */
  const own = theOne?.kept && playsThere(theOne.kept) ? theOne.kept : null;
  // (that very video after all: the one in its place comes off the 歌单 again, if it's still on it)
  const askKept = (x: YtNot) => {
    const r = pickIt && ask.inLine(pickIt)?.r;
    if (r?.by === me) g("unreq", { id: r.id });
    askThere(x);
  };
  useEffect(() => {
    if (!typed) asked.current = "";
    if (!pickIt || picking || ask.shut || asked.current === typed) return;
    asked.current = typed;
    if (!ask.inLine(pickIt)) ask.add(pickIt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickIt && pickId(pickIt), typed, picking]);
  const words = wordsFor(typed, hits[0], whose, using);

  const speech = useSpeech(zh, (words) => {
    open();
    setQ(words);
  });
  const clear = () => {
    setQ("");
    box.current?.focus();
  };
  const paste = () => {
    haptic(8);
    box.current?.focus();
    navigator.clipboard
      ?.readText?.()
      .then((t) => t && put(t.trim()))
      .catch(() => {});
  };

  return (
    <div className="djr-box">
      {first && <FirstCard near={first} v={v} me={me} g={g} zh={zh} picking={picking} setPicking={setPicking} />}
      {picking && lost && (
        <p className="djr-note" role="status">
          {zh ? "这首没找到视频，换一首，或者贴它的 YouTube 链接" : "No video came up for that one. Try another, or paste its YouTube link"}
        </p>
      )}
      <form
        className="djr-search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          box.current?.blur();
          // (songs of ours under it: the key only puts the keyboard away. A search of YouTube is one of the
          // site's hundred a day, and has its own button there)
          if (typed && !d.local && !list && !link && !tubeRows.length && !looking && !hits.length && !theirs.length) searchTube(typed);
        }}
      >
        <Search size={22} aria-hidden="true" />
        <input
          ref={box}
          type="search"
          value={q}
          maxLength={480}
          placeholder={d.local ? (zh ? "搜电视上的歌" : "Search the TV's songs") : ktv ? (zh ? "想唱什么？歌名、歌手" : "What will you sing?") : zh ? "歌名、歌手，或者贴链接" : "A song, an artist or a link"}
          aria-label={zh ? "找歌" : "Find a song"}
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          onFocus={() => {
            open();
            setFocused(true);
          }}
          onBlur={() => setFocused(false)}
          onChange={(e) => {
            open();
            put(e.target.value);
          }}
          disabled={ask.ended}
        />
        {typed ? (
          <button type="button" className="djr-search-btn" onClick={clear} aria-label={zh ? "清掉" : "Clear"}>
            <X size={20} aria-hidden="true" />
          </button>
        ) : (
          speech.can && (
            <button type="button" className={`djr-search-btn is-mic${speech.on ? " is-on" : ""}`} onClick={speech.toggle} aria-pressed={speech.on} aria-label={zh ? "说歌名" : "Say the song"}>
              <Mic size={22} aria-hidden="true" />
            </button>
          )
        )}
      </form>
      {focused && !typed && !d.local && !speech.on && (
        <p className="djr-tip">
          {zh ? (
            <>
              拼音首字母也行：<b>gbqq</b> 就是告白气球
            </>
          ) : (
            <>
              Pinyin works too, or its first letters: <b>gbqq</b> is 告白气球
            </>
          )}
        </p>
      )}
      {speech.on && (
        <p className="djr-hear" role="status">
          <i aria-hidden="true" />
          {speech.heard || (zh ? "说吧：歌名，或者歌手加歌名" : "Go on: a song, or an artist and a song")}
        </p>
      )}
      {!d.local && !picking && !ask.ended && (
        <button
          type="button"
          role="switch"
          aria-checked={ask.ktv}
          className="djr-switch djr-ktv"
          onClick={() => {
            haptic(12);
            const on = !ask.ktv;
            ask.setKtv(on);
            setTube(null);
            // (the songs people sing first, while nothing else was picked)
            if (mood === (on ? "hot" : "ktv")) {
              setMood(on ? "ktv" : "hot");
              setPages(1);
            }
          }}
        >
          <Toy name="mic" />
          <span>
            {zh ? "KTV 模式" : "Karaoke mode"}
            <small>{ask.ktv ? (zh ? "点的歌都放 KTV 版" : "Every song comes as karaoke") : zh ? "想唱歌就打开" : "Turn it on to sing"}</small>
          </span>
          <i aria-hidden="true" />
        </button>
      )}
      {(ask.enough || ask.full) && !ask.ended && !picking && (
        <p className="djr-note" role="status">
          {ask.enough ? (zh ? `你在歌单里有 ${DECK.reqEach} 首了，放掉一首再点` : `You have ${DECK.reqEach} on the playlist. Ask again once one has played`) : zh ? "歌单排满了，放掉几首再点" : "The playlist is full. Try again in a bit"}
        </p>
      )}

      {typed ? (
        <div className="djr-found" aria-live="polite">
          {list ? (
            <ImportList
              key={list.kind === "yt" ? list.id : list.url}
              src={list}
              zh={zh}
              room={Math.max(0, DECK.reqEach - ask.mine)}
              send={(p) => {
                haptic(15);
                if ("yt" in p) g("import", { yt: p.yt.map((h) => [h.id, h.t, h.a]) });
                else g("import", { from: p.from, names: p.names.map((x) => [x.t, x.a]), ...(ktv ? { sing: true } : {}) });
                setQ("");
              }}
              one={byName}
              cancel={() => setQ("")}
            />
          ) : (
            <>
              {/* (KTV 模式: YouTube looked through, and nothing there says it's one to sing to) */}
              {got?.ktv && !toSing && tubeRows.length > 0 && (
                <p className="djr-note" role="status">
                  {zh ? "没找到 KTV 版，只有原版" : "No karaoke version. These are the originals"}
                </p>
              )}
              {ktv && theOne && pickIt && !ours && (
                <ul className="djr-songs">
                  <SongRow p={pickIt} ask={ask} zh={zh} />
                </ul>
              )}
              {(theOne ? (ours ? 1 : 0) : theirs.length + hits.length) + tubeRows.length + (wish ? 0 : outs.length) > 0 && (
                <ul className="djr-songs">
                  {!link && !theOne && theirs.map(([yt, t, a]) => <SongRow key={yt} p={{ t, a, yt }} ask={ask} zh={zh} wish={wish} />)}
                  {!link && (theOne ? (ours ? [ours] : []) : hits).map((e) => <SongRow key={e.local ?? e.id} p={pickOf(e)} ask={ask} zh={zh} wish={wish} />)}
                  {tubeRows.map(({ h, t, a }) => (
                    <SongRow key={h.id} p={{ t, a, yt: h.id, ...(link ? { ktv: true as const } : got?.ktv ? { ktv: toSing ? (true as const) : ("none" as const) } : {}) }} s={h.s} ask={ask} zh={zh} wish={wish} />
                  ))}
                  {!wish && outs.map((x) => <SongRow key={x.id} p={thereOf(x)} note={zh ? "电视上点一下，去 YouTube 放" : "Plays on YouTube, tap the TV"} ask={ask} zh={zh} />)}
                </ul>
              )}
              {looking && <Skeleton lang={zh ? "zh" : "en"} lines={3} height="64px" slowText={zh ? "网有点慢，马上就好" : "Slow connection, nearly there"} />}
              {!looking && !link && !d.local && !tubeRows.length && hits.length + theirs.length > 0 && !trouble && (
                <button type="button" className="djr-more" onClick={() => searchTube(words)}>
                  <Search size={20} aria-hidden="true" />
                  <span>{ktv ? (zh ? `不是这些？去 YouTube 搜「${words}」的 KTV 版` : `Not these? Search YouTube for "${words}" karaoke`) : zh ? `不是这些？去 YouTube 搜「${words}」` : `Not these? Search YouTube for "${words}"`}</span>
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              )}
              {/* (YouTube searched for the words, and it still isn't there: one more look, with nothing left out) */}
              {!looking && !trouble && !link && !theOne && !d.local && !wish && !ktv && tube?.q === typed && !tube.any && !tube.not && (
                <button type="button" className="djr-more" onClick={() => searchTube(typed, false, true)}>
                  <Search size={20} aria-hidden="true" />
                  <span>{zh ? "还是没有？连只能在 YouTube 里放的一起找" : "Still not there? Look for ones that only play on YouTube too"}</span>
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              )}
              {/* (a link's own video can't play here, and another of the song does: that one's asked for) */}
              {!looking && own && !ktv && (!!ours || its.length > 0) && (
                <button type="button" className="djr-more" onClick={() => askKept(own)}>
                  <ExternalLink size={20} aria-hidden="true" />
                  <span>{zh ? "要原来那个？轮到时去 YouTube 放" : "Want that very video? Add it, and it opens on YouTube in its turn"}</span>
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              )}
              {!looking && trouble === "network" && <EmptyState tone="error" title={zh ? "没搜成，检查一下网络" : "The search didn't go through. Check your connection"} action={{ label: zh ? "再试一次" : "Try again", onClick: () => searchTube(link ?? typed, !!link) }} />}
              {/* (no search left to find another with: that very video can still be asked for) */}
              {!looking && own && (trouble === "quota" || trouble === "nokey") && <EmptyState title={NOT_HERE[own.no][zh ? "zh" : "en"]} body={<ThereBody name={own.t} zh={zh} />} action={{ label: zh ? "照样点" : "Add it anyway", onClick: () => askThere(own) }} />}
              {!looking && !own && (trouble === "quota" || trouble === "nokey") && (
                <EmptyState
                  title={zh ? "今天的 YouTube 搜索用完了" : "Today's YouTube searches are used up"}
                  body={zh ? "去 YouTube 找到这首，复制链接贴到上面，照样放。下面的热门歌也都能点。" : "Find it on YouTube, copy its link and paste it above: it still plays. The songs below work too."}
                  action={{ label: zh ? "去 YouTube 找" : "Open YouTube", onClick: () => window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(typed)}`, "_blank", "noopener") }}
                />
              )}
              {/* (one song's link, and no video of it plays here: why, and the way it still can) */}
              {!looking && !trouble && theOne && !ktv && !ours && tube?.q === typed && !its.length && (
                <EmptyState
                  title={missed ? NOT_HERE[missed.no][zh ? "zh" : "en"] : zh ? "YouTube 上没找到这首能放的视频" : "No video of this one that can play came up on YouTube"}
                  body={
                    missed && playsThere(missed) ? (
                      <ThereBody name={missed.t} zh={zh} />
                    ) : (
                      `${missed?.t ?? [theOne.t, firstOf(theOne.a)].filter(Boolean).join(" · ")}${shared ? "" : zh ? "。手机里有这首歌的文件，传上去电视照样放" : ". Have its file on your phone? Send it, and the TV plays it"}`
                    )
                  }
                  action={missed && playsThere(missed) ? { label: zh ? "照样点" : "Add it anyway", onClick: () => askThere(missed) } : shared ? undefined : { label: zh ? "从手机传这首歌" : "Send it from this phone", onClick: sendIt }}
                />
              )}
              {/* (a link whose video can't play: why, and the same song from one that can; Steve on Dec 24) */}
              {!looking && !trouble && !theOne && !hits.length && tube?.q === typed && !tube.hits.length && !outs.length && (tube.not ? <NotHere x={tube.not} zh={zh} ask={playsThere(tube.not) && !wish ? () => askThere(tube.not!) : null} other={() => byName(named(tube.not!), sameSong(tube.not!))} /> : <EmptyState title={zh ? "没搜到这首，换个说法试试" : "Nothing came up. Try other words"} />)}
              {failed && !using && <p className="djr-note">{zh ? "曲库没加载出来，等一下再试" : "The song list didn't load. Try again in a moment"}</p>}
            </>
          )}
        </div>
      ) : d.local ? (
        <ul className="djr-songs">
          {(crate?.book.list ?? []).slice(0, 60).map((e) => (
            <SongRow key={e.local} p={pickOf(e)} ask={ask} zh={zh} />
          ))}
        </ul>
      ) : (
        <>
          <div className="djr-moods" role="group" aria-label={zh ? "选一类歌" : "Pick a kind"}>
            {plan && !ask.ended && (
              <button
                type="button"
                className="djr-mood is-plan"
                aria-haspopup="dialog"
                onClick={() => {
                  haptic(8);
                  plan();
                }}
              >
                <Toy name="crate" />
                <span>{zh ? "DJ 配歌" : "DJ picks"}</span>
              </button>
            )}
            {/* (歌手 right after what's popular: the two ways people look first) */}
            {/* (in KTV 模式 what people sing comes first) */}
            {((all) => (ask.ktv ? [...all.filter((m) => m.key === "ktv"), ...all.filter((m) => m.key !== "ktv")] : all))([...moods.slice(0, 1), { key: "singers" as const, zh: "歌手", en: "Artists" }, ...moods.slice(1)]).map((m) => {
              const { toy, gel } = MOOD_LOOK[m.key];
              return (
                <button
                  key={m.key}
                  type="button"
                  className="djr-mood"
                  aria-pressed={mood === m.key}
                  style={{ "--m": `var(${gel})` } as CSSProperties}
                  onClick={(e) => {
                    haptic(8);
                    setMood(m.key);
                    setPages(1);
                    setStar(null);
                    e.currentTarget.scrollIntoView({ inline: "center", block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
                  }}
                >
                  <Toy name={toy} />
                  <span>{zh ? m.zh : m.en}</span>
                </button>
              );
            })}
          </div>
          {star && <SingerHead a={star} songs={shelf} zh={zh} back={() => setStar(null)} />}
          {songs === null ? (
            <Skeleton lang={zh ? "zh" : "en"} lines={6} height="64px" />
          ) : mood === "singers" && !star ? (
            <Singers songs={songs} zh={zh} n={FACES * pages} pick={setStar} />
          ) : (
            <ul key={`${mood}:${star ?? ""}`} className="djr-songs is-shelf">
              {shelf.map(([yt, t, a]) => (
                <SongRow key={yt} p={{ t, a, yt }} ask={ask} zh={zh} wish={wish} />
              ))}
            </ul>
          )}
          {left > 0 && (
            <button
              type="button"
              className="djr-turn"
              onClick={() => {
                haptic(8);
                setPages((n) => n + 1);
              }}
            >
              <ChevronDown size={20} aria-hidden="true" />
              {mood === "singers" ? (zh ? "更多歌手" : "More artists") : zh ? `再看 ${Math.min(SHELF, left)} 首` : `${Math.min(SHELF, left)} more`}
            </button>
          )}
          <div className="djr-ways">
            <button type="button" className="djr-way" onClick={paste}>
              <ListPlus size={22} aria-hidden="true" />
              <span>
                {zh ? "粘贴歌曲或歌单链接" : "Paste a song or a playlist"}
                <small>{zh ? "网易云、QQ 音乐、Spotify、Apple Music、YouTube 都行" : "From Spotify, Apple Music, YouTube, NetEase or QQ Music"}</small>
              </span>
            </button>
            {!shared && <SendSongs v={v} zh={zh} />}
          </div>
        </>
      )}
    </div>
  );
}
