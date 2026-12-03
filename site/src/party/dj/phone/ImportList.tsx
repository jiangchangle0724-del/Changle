/**
 * 导入歌单 (Steve on Dec 2): a YouTube playlist's link pasted in the 点歌 box shows its songs that can
 * play on the TV (the first 50, in its order), the first ones this player has room for ticked; they
 * go onto the night's 歌单 together, theirs, in that order.
 */
import { Check, ListPlus, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { YtHit } from "../../../shared/dj/youtube";
import { EmptyState } from "../../../ui/EmptyState";
import { Skeleton } from "../../../ui/Skeleton";
import { ytList } from "./youtube";

type Got = { name: string; hits: YtHit[] } | "none" | "nokey" | "quota" | "offline" | null;

export function ImportList({ id, zh, room, send, cancel }: { id: string; zh: boolean; room: number; send: (hits: YtHit[]) => void; cancel: () => void }) {
  const [got, setGot] = useState<Got>(null);
  const [tries, setTries] = useState(0);
  const [on, setOn] = useState<Set<string>>(new Set());
  useEffect(() => {
    let gone = false;
    setGot(null);
    ytList(id).then(
      (r) => {
        if (gone) return;
        setGot(r);
        if (typeof r === "object") setOn(new Set(r.hits.slice(0, room).map((h) => h.id)));
      },
      () => !gone && setGot("offline"),
    );
    return () => {
      gone = true;
    };
    // (room: the ticks are set once, as the list comes)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, tries]);
  const head = (
    <span className="djk-import-head">
      <ListPlus size={18} aria-hidden="true" />
      <span>{zh ? "导入 YouTube 歌单" : "Import a YouTube playlist"}</span>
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
  if (typeof got === "string")
    return (
      <div className="djk-import">
        {head}
        {got === "offline" ? (
          <EmptyState tone="error" title={zh ? "没连上 YouTube，检查一下网络" : "Couldn't reach YouTube. Check your connection"} action={{ label: zh ? "再试一次" : "Try again", onClick: () => setTries((n) => n + 1) }} />
        ) : (
          <EmptyState
            title={
              got === "none"
                ? zh
                  ? "这个歌单打不开：可能是私人的，或者删了"
                  : "This playlist won't open: it may be private, or gone"
                : got === "quota"
                  ? zh
                    ? "今天 YouTube 的查询用完了，明天再导入"
                    : "Today's YouTube lookups are used up. Import it tomorrow"
                  : zh
                    ? "导入歌单要先开通 YouTube 搜索"
                    : "Importing needs YouTube search switched on first"
            }
          />
        )}
      </div>
    );
  const picked = got.hits.filter((h) => on.has(h.id));
  const flip = (h: YtHit) =>
    setOn((x) => {
      const n = new Set(x);
      if (n.has(h.id)) n.delete(h.id);
      else if (n.size < room) n.add(h.id);
      return n;
    });
  return (
    <div className="djk-import">
      {head}
      <span className="djk-import-name">
        {got.name || (zh ? "这个歌单" : "This playlist")}
        <small>
          {zh ? `${got.hits.length} 首能在电视上放` : `${got.hits.length} can play on the TV`}
          {got.hits.length > room ? (zh ? ` · 你还能点 ${room} 首` : ` · you have room for ${room}`) : ""}
        </small>
      </span>
      {got.hits.length > 0 ? (
        <ol className="djk-import-rows">
          {got.hits.map((h) => {
            const ticked = on.has(h.id);
            return (
              <li key={h.id}>
                <button type="button" className="djk-import-row" aria-pressed={ticked} disabled={!ticked && on.size >= room} onClick={() => flip(h)}>
                  <span className="djk-import-tick" aria-hidden="true">
                    {ticked && <Check size={16} strokeWidth={3} />}
                  </span>
                  <span className="djk-import-song">
                    <span className="djk-import-t">{h.t}</span>
                    {h.a && <span className="djk-import-a">{h.a}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      ) : (
        <EmptyState title={zh ? "这个歌单里没有能在电视上放的歌" : "Nothing in this playlist can play on the TV"} />
      )}
      <button type="button" className="djk-req-send" disabled={!picked.length} onClick={() => send(picked)}>
        {zh ? `加进歌单（${picked.length} 首）` : `Add ${picked.length} to the playlist`}
      </button>
    </div>
  );
}
