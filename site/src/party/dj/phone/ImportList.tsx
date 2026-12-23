/**
 * 导入歌单 (Steve on Dec 2): a playlist's link pasted in the 点歌 box shows its songs, the first ones
 * this player has room for ticked; they go onto the night's 歌单 together, theirs, in that order.
 * A YouTube playlist: its videos that can play on the TV (the first 50). A 网易云, QQ 音乐, Spotify or
 * Apple Music one, or an album there (a share text with its link in it too): its songs' names and singers
 * (the first 50), each found on YouTube when its turn comes (party/dj/find.ts). A link that turns out to be
 * one song's goes back to the box as its name (`one`), and is looked for like any other.
 */
import { Check, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { ListFrom, NamedSong } from "../../../shared/dj/playlists";
import { LONG_S, type YtHit } from "../../../shared/dj/youtube";
import { EmptyState } from "../../../ui/EmptyState";
import { Skeleton } from "../../../ui/Skeleton";
import { Cover, Singer } from "../art";
import { tidy } from "./songs";
import { otherList, ytList } from "./youtube";

export type ListSource = { kind: "yt"; id: string } | { kind: "other"; url: string; from: ListFrom };
/** what goes in: YouTube's videos, or another app's songs by name */
export type ListPicked = { yt: YtHit[] } | { from: ListFrom; names: NamedSong[] };

const APP: Record<ListFrom | "yt", { zh: string; en: string }> = {
  yt: { zh: "YouTube", en: "YouTube" },
  ne: { zh: "网易云音乐", en: "NetEase Cloud Music" },
  qq: { zh: "QQ 音乐", en: "QQ Music" },
  sp: { zh: "Spotify", en: "Spotify" },
  am: { zh: "Apple Music", en: "Apple Music" },
};

/** `yt`: its picture's video, when it's known; `s`: how long that is */
type Row = { key: string; t: string; a: string; yt?: string; s?: number };
type Got = { name: string; rows: Row[]; pick: (keys: Set<string>) => ListPicked } | "none" | "nokey" | "quota" | "link" | "read" | "offline" | null;

async function load(src: ListSource): Promise<Exclude<Got, null> | { one: NamedSong }> {
  if (src.kind === "yt") {
    const r = await ytList(src.id);
    if (typeof r === "string") return r;
    return { name: r.name, rows: r.hits.map((h) => ({ key: h.id, yt: h.id, s: h.s, ...tidy(h) })), pick: (keys) => ({ yt: r.hits.filter((h) => keys.has(h.id)) }) };
  }
  const r = await otherList(src.url);
  if (typeof r === "string" || "one" in r) return r;
  const rows = r.songs.map((s, i) => ({ key: String(i), t: s.t, a: s.a }));
  return { name: r.name, rows, pick: (keys) => ({ from: r.from, names: r.songs.filter((_, i) => keys.has(String(i))) }) };
}

export function ImportList({ src, zh, room, send, one, cancel }: { src: ListSource; zh: boolean; room: number; send: (p: ListPicked) => void; one: (s: NamedSong) => void; cancel: () => void }) {
  const [got, setGot] = useState<Got>(null);
  const [tries, setTries] = useState(0);
  const [on, setOn] = useState<Set<string>>(new Set());
  const app = APP[src.kind === "yt" ? "yt" : src.from];
  const L = (x: { zh: string; en: string }) => (zh ? x.zh : x.en);
  useEffect(() => {
    let gone = false;
    setGot(null);
    load(src).then(
      (r) => {
        if (gone) return;
        if (typeof r === "object" && "one" in r) {
          one(r.one);
          return;
        }
        setGot(r);
        // (not what's longer than a song: a concert, an hour of one song over; a tap still adds it)
        if (typeof r === "object") setOn(new Set(r.rows.filter((x) => (x.s ?? 0) <= LONG_S).slice(0, room).map((x) => x.key)));
      },
      () => !gone && setGot("offline"),
    );
    return () => {
      gone = true;
    };
    // (room: the ticks are set once, as the list comes)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src.kind === "yt" ? src.id : src.url, tries]);
  const head = (title: string, small?: string) => (
    <div className="djr-list-head">
      <span>
        <b>{title}</b>
        {small && <small>{small}</small>}
      </span>
      <button type="button" className="djr-asked-x" aria-label={zh ? "不导入了" : "Don't import"} onClick={cancel}>
        <X size={20} aria-hidden="true" />
      </button>
    </div>
  );
  // (what the link opens isn't known until it's followed: a playlist, an album, one song)
  const what = src.kind === "yt" ? (zh ? "导入 YouTube 歌单" : "Import a YouTube playlist") : zh ? `打开${/^[A-Z]/.test(app.zh) ? " " : ""}${app.zh}的链接` : `Opening a ${app.en} link`;
  if (got === null)
    return (
      <div className="djr-list">
        {head(what)}
        <Skeleton lang={zh ? "zh" : "en"} lines={4} height="64px" slowText={zh ? "网有点慢，马上就好" : "Slow connection, nearly there"} />
      </div>
    );
  if (typeof got === "string") {
    const retry = { label: zh ? "再试一次" : "Try again", onClick: () => setTries((n) => n + 1) };
    const say: Record<Exclude<Got, null | object>, { zh: string; en: string }> = {
      offline: { zh: `没连上${app.zh}，检查一下网络`, en: `Couldn't reach ${app.en}. Check your connection` },
      read: { zh: `${app.zh}这会儿没回应，过一会儿再试`, en: `${app.en} didn't answer just now. Try again in a while` },
      none: { zh: "这个打不开：可能是私人的、空的，或者删了", en: "This won't open: it may be private, empty, or gone" },
      link: { zh: "这个链接里没有歌。歌单、专辑、单曲的分享链接都行", en: "No songs behind that link. A playlist's, an album's or a song's share link works" },
      quota: { zh: "今天 YouTube 的查询用完了，明天再导入", en: "Today's YouTube lookups are used up. Import it tomorrow" },
      nokey: { zh: "导入歌单要先开通 YouTube 搜索", en: "Importing needs YouTube search switched on first" },
    };
    return (
      <div className="djr-list">
        {head(what)}
        <EmptyState tone={got === "offline" || got === "read" ? "error" : undefined} title={L(say[got])} action={got === "offline" || got === "read" ? retry : undefined} />
      </div>
    );
  }
  const picked = got.rows.filter((x) => on.has(x.key));
  const flip = (x: Row) =>
    setOn((cur) => {
      const n = new Set(cur);
      if (n.has(x.key)) n.delete(x.key);
      else if (n.size < room) n.add(x.key);
      return n;
    });
  const n = got.rows.length;
  const about = src.kind === "yt" ? (zh ? `${n} 首能在电视上放` : `${n} can play on the TV`) : zh ? `${n} 首，轮到时自动找视频` : `${n} songs, each one's video found when its turn comes`;
  return (
    <div className="djr-list">
      {head(got.name || (zh ? "这个歌单" : "This playlist"), about + (n > room ? (zh ? ` · 一次最多放 ${room} 首` : ` · up to ${room} at once`) : ""))}
      {n > 0 ? (
        <ul className="djr-songs">
          {got.rows.map((x) => {
            const ticked = on.has(x.key);
            return (
              <li key={x.key}>
                <button type="button" className="djr-song" aria-pressed={ticked} disabled={!ticked && on.size >= room} onClick={() => flip(x)}>
                  <Cover yt={x.yt} name={x.t} />
                  <span className="djr-song-text">
                    <span className="djr-song-t">{x.t}</span>
                    {(x.a || x.s) && <Singer a={x.a} s={x.s} zh={zh} />}
                  </span>
                  <span className="djr-list-tick" aria-hidden="true">
                    {ticked && <Check size={20} strokeWidth={3} />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState title={zh ? "这个歌单里没有能在电视上放的歌" : "Nothing in this playlist can play on the TV"} />
      )}
      {n > 0 && (
        <div className="djr-list-go">
          <button type="button" className="djr-need-go" disabled={!picked.length} onClick={() => send(got.pick(new Set(picked.map((x) => x.key))))}>
            {zh ? `加进歌单（${picked.length} 首）` : `Add ${picked.length} to the playlist`}
          </button>
        </div>
      )}
    </div>
  );
}
