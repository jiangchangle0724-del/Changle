/**
 * A song the search couldn't find a video for (Steve on Nov 4: a song picked from the list played as
 * the DJ's remix, not the song): the TV plays it whole only from YouTube, so the phone asks for its
 * link. A button opens YouTube's own search for it; the link copied there is pasted back; or it goes
 * in as the DJ's remix alone. A sheet of its own since Dec 21.
 */
import { ClipboardPaste, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { lengthOf, ytIdOf, type YtHit } from "../../../shared/dj/youtube";
import { useStore } from "../../../store";
import { Button } from "../../../ui/Button";
import { EmptyState } from "../../../ui/EmptyState";
import { Sheet } from "../../../ui/Sheet";
import type { Ask, Need } from "./ask";
import { cant, NOT_HERE, ytInfo, type YtNot } from "./youtube";

export function NeedSheet({ ask, zh, gel }: { ask: Ask; zh: boolean; gel?: string }) {
  const { lang } = useStore();
  const need = ask.need;
  return (
    <Sheet open={!!need} onClose={ask.dropNeed} lang={lang} title={need ? (zh ? `《${need.pick.t}》还差个视频` : `${need.pick.t} needs its video`) : ""} gel={gel}>
      {need && <Body key={need.pick.t} need={need} ask={ask} zh={zh} />}
    </Sheet>
  );
}

function Body({ need, ask, zh }: { need: Need; ask: Ask; zh: boolean }) {
  const { pick, why } = need;
  const [pasted, setPasted] = useState("");
  const [tries, setTries] = useState(0);
  const [hit, setHit] = useState<YtHit | YtNot | "none" | "finding" | "offline" | null>(null);
  useEffect(() => {
    const id = ytIdOf(pasted);
    if (!id) {
      setHit(pasted.trim() ? "none" : null);
      return;
    }
    let gone = false;
    setHit("finding");
    void ytInfo(id).then(
      (h) => !gone && setHit(h),
      () => !gone && setHit("offline"),
    );
    return () => {
      gone = true;
    };
  }, [pasted, tries]);
  const canPaste = typeof navigator !== "undefined" && !!navigator.clipboard?.readText;
  const words = `${pick.t} ${pick.a}`.trim();
  const ok = hit && typeof hit === "object" && !cant(hit) ? hit : null;
  const not = hit && typeof hit === "object" && cant(hit) ? hit : null;
  if (why === "network")
    return (
      <EmptyState
        tone="error"
        title={zh ? "没连上 YouTube，检查一下网络" : "Couldn't reach YouTube. Check your connection"}
        action={{
          label: zh ? "再试一次" : "Try again",
          onClick: () => {
            ask.dropNeed();
            ask.add(pick);
          },
        }}
      />
    );
  return (
    <div className="djr-need">
      <p>
        {why === "none"
          ? zh
            ? "YouTube 上没搜到这首。去 YouTube 找找，复制链接贴回来。"
            : "No video came up for it. Look on YouTube, copy its link and paste it here."
          : zh
            ? "今天的自动搜索用完了。去 YouTube 找到它，复制链接贴回来，照样放整首。"
            : "Today's searches are used up. Find it on YouTube, copy its link and paste it here: it still plays whole."}
      </p>
      <a className="djr-need-go" href={`https://www.youtube.com/results?search_query=${encodeURIComponent(words)}`} target="_blank" rel="noopener noreferrer">
        <Search size={20} aria-hidden="true" />
        {zh ? "去 YouTube 找这首" : "Find it on YouTube"}
      </a>
      <span className="djr-need-paste">
        <input className="djr-field" type="url" inputMode="url" value={pasted} placeholder={zh ? "把链接贴在这里" : "Paste the link here"} aria-label={zh ? "这首歌的 YouTube 链接" : "The song's YouTube link"} autoComplete="off" onChange={(e) => setPasted(e.target.value)} />
        {canPaste && (
          <button
            type="button"
            className="djr-chip"
            onClick={() =>
              navigator.clipboard
                .readText()
                .then((t) => t && setPasted(t.trim()))
                .catch(() => {})
            }
          >
            <ClipboardPaste size={18} aria-hidden="true" />
            {zh ? "粘贴" : "Paste"}
          </button>
        )}
      </span>
      {hit === "offline" ? (
        <EmptyState tone="error" title={zh ? "没连上，检查一下网络" : "Couldn't connect. Check your connection"} action={{ label: zh ? "再试一次" : "Try again", onClick: () => setTries((n) => n + 1) }} />
      ) : (
        hit && (
          <p className={ok ? "is-ok" : undefined} aria-live="polite">
            {hit === "finding" ? (zh ? "在看这个链接…" : "Checking the link…") : ok ? (zh ? `找到了：${ok.t}` : `Found: ${ok.t}`) + (ok.s ? ` (${lengthOf(ok.s)})` : "") : not ? NOT_HERE[not.no][zh ? "zh" : "en"] : zh ? "这个链接放不了，换一个试试" : "That link can't play here. Try another"}
          </p>
        )
      )}
      <Button
        tone="primary"
        size="lg"
        block
        disabled={!ok}
        onClick={() => {
          if (!ok) return;
          ask.dropNeed();
          ask.add({ ...pick, yt: ok.id });
        }}
      >
        {zh ? "点这首" : "Ask for it"}
      </Button>
      <Button
        tone="quiet"
        block
        onClick={() => {
          ask.dropNeed();
          ask.add(pick, { remix: true });
        }}
      >
        {zh ? "不用视频，放 DJ 的 Remix" : "No video: the DJ's remix"}
      </Button>
    </div>
  );
}
