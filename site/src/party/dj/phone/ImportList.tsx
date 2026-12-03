/**
 * 导入歌单 (Steve on Dec 2): a playlist's link pasted in the 点歌 box shows its songs, the first ones
 * this player has room for ticked; they go onto the night's 歌单 together, theirs, in that order.
 * A YouTube playlist: its videos that can play on the TV (the first 50). A 网易云, QQ 音乐 or Spotify
 * one (a share text with its link in it too): its songs' names and singers (the first 50), each found
 * on YouTube when its turn comes (party/dj/find.ts).
 */
import { Check, ListPlus, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { ListFrom, NamedSong } from "../../../shared/dj/playlists";
import type { YtHit } from "../../../shared/dj/youtube";
import { EmptyState } from "../../../ui/EmptyState";
import { Skeleton } from "../../../ui/Skeleton";
import { otherList, ytList } from "./youtube";

export type ListSource = { kind: "yt"; id: string } | { kind: "other"; url: string; from: ListFrom };
/** what goes in: YouTube's videos, or another app's songs by name */
export type ListPicked = { yt: YtHit[] } | { from: ListFrom; names: NamedSong[] };

const APP: Record<ListFrom | "yt", { zh: string; en: string }> = {
  yt: { zh: "YouTube", en: "YouTube" },
  ne: { zh: "网易云音乐", en: "NetEase Cloud Music" },
  qq: { zh: "QQ 音乐", en: "QQ Music" },
  sp: { zh: "Spotify", en: "Spotify" },
};

type Row = { key: string; t: string; a: string };
type Got = { name: string; rows: Row[]; pick: (keys: Set<string>) => ListPicked } | "none" | "nokey" | "quota" | "link" | "read" | "offline" | null;

async function load(src: ListSource): Promise<Exclude<Got, null>> {
  if (src.kind === "yt") {
    const r = await ytList(src.id);
    if (typeof r === "string") return r;
    return { name: r.name, rows: r.hits.map((h) => ({ key: h.id, t: h.t, a: h.a })), pick: (keys) => ({ yt: r.hits.filter((h) => keys.has(h.id)) }) };
  }
  const r = await otherList(src.url);
  if (typeof r === "string") return r;
  const rows = r.songs.map((s, i) => ({ key: String(i), t: s.t, a: s.a }));
  return { name: r.name, rows, pick: (keys) => ({ from: r.from, names: r.songs.filter((_, i) => keys.has(String(i))) }) };
}

export function ImportList({ src, zh, room, send, cancel }: { src: ListSource; zh: boolean; room: number; send: (p: ListPicked) => void; cancel: () => void }) {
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
        setGot(r);
        if (typeof r === "object") setOn(new Set(r.rows.slice(0, room).map((x) => x.key)));
      },
      () => !gone && setGot("offline"),
    );
    return () => {
      gone = true;
    };
    // (room: the ticks are set once, as the list comes)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src.kind === "yt" ? src.id : src.url, tries]);
  const head = (
    <span className="djk-import-head">
      <ListPlus size={18} aria-hidden="true" />
      <span>{zh ? `导入${app.zh}歌单` : `Import a ${app.en} playlist`}</span>
      <button type="button" className="djk-import-x" aria-label={zh ? "不导入了" : "Don't import"} onClick={cancel}>
        <X size={18} aria-hidden="true" />
      </button>
    </span>
  );
  if (got === null)
    return (
      <div className="djk-import">
        {head}
        <Skeleton lang={zh ? "zh" : "en"} lines={3} height="var(--tap)" slowText={zh ? "网有点慢，马上就好" : "Slow connection, nearly there"} />
      </div>
    );
  if (typeof got === "string") {
    const retry = { label: zh ? "再试一次" : "Try again", onClick: () => setTries((n) => n + 1) };
    const say: Record<Exclude<Got, null | object>, { zh: string; en: string }> = {
      offline: { zh: `没连上${app.zh}，检查一下网络`, en: `Couldn't reach ${app.en}. Check your connection` },
      read: { zh: `${app.zh}这会儿没回应，过一会儿再试`, en: `${app.en} didn't answer just now. Try again in a while` },
      none: { zh: "这个歌单打不开：可能是私人的、空的，或者删了", en: "This playlist won't open: it may be private, empty, or gone" },
      link: { zh: "这个链接打不开歌单，换一个歌单的分享链接试试", en: "That link doesn't open a playlist. Try the playlist's share link" },
      quota: { zh: "今天 YouTube 的查询用完了，明天再导入", en: "Today's YouTube lookups are used up. Import it tomorrow" },
      nokey: { zh: "导入歌单要先开通 YouTube 搜索", en: "Importing needs YouTube search switched on first" },
    };
    return (
      <div className="djk-import">
        {head}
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
  return (
    <div className="djk-import">
      {head}
      <span className="djk-import-name">
        {got.name || (zh ? "这个歌单" : "This playlist")}
        <small>
          {src.kind === "yt" ? (zh ? `${got.rows.length} 首能在电视上放` : `${got.rows.length} can play on the TV`) : zh ? `${got.rows.length} 首，轮到时在 YouTube 上找整首` : `${got.rows.length} songs, each found on YouTube when its turn comes`}
          {got.rows.length > room ? (zh ? ` · 你还能点 ${room} 首` : ` · you have room for ${room}`) : ""}
        </small>
      </span>
      {got.rows.length > 0 ? (
        <ol className="djk-import-rows">
          {got.rows.map((x) => {
            const ticked = on.has(x.key);
            return (
              <li key={x.key}>
                <button type="button" className="djk-import-row" aria-pressed={ticked} disabled={!ticked && on.size >= room} onClick={() => flip(x)}>
                  <span className="djk-import-tick" aria-hidden="true">
                    {ticked && <Check size={16} strokeWidth={3} />}
                  </span>
                  <span className="djk-import-song">
                    <span className="djk-import-t">{x.t}</span>
                    {x.a && <span className="djk-import-a">{x.a}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      ) : (
        <EmptyState title={zh ? "这个歌单里没有能在电视上放的歌" : "Nothing in this playlist can play on the TV"} />
      )}
      <button type="button" className="djk-req-send" disabled={!picked.length} onClick={() => send(got.pick(new Set(picked.map((x) => x.key))))}>
        {zh ? `加进歌单（${picked.length} 首）` : `Add ${picked.length} to the playlist`}
      </button>
    </div>
  );
}
