/**
 * Tonight's dictionary as a picture: drawn in the phone when asked for (picture.ts, loaded then),
 * shared or saved from a sheet. On WeChat, where neither works, pressing and holding it saves it.
 */
import { ImageDown, Share2 } from "lucide-react";
import { useRef, useState } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { personColor } from "../../lib/people";
import { trackShare } from "../../lib/track";
import { useStore } from "../../store";
import { Sheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { headword } from "./Entry";
import { pagesOf, type NightData, type NightRow } from "./Night";
import { points, useSay } from "./say";
import { useCalmSheet } from "./sheet";
import { S } from "./text";
import type { Who } from "./who";
import { inWeChat } from "../../split/share";

const pad = (n: number) => String(n).padStart(2, "0");

export function NightPicture({ night, who, board }: { night: NightData; who: (id: string) => Who; board: NightRow[] }) {
  const say = useSay();
  const { lang } = useStore();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"drawing" | "ready" | "failed">("drawing");
  const [src, setSrc] = useState("");
  const made = useRef<{ lang: string; file: File } | null>(null);
  const game = GAME_BY_ID.straightface;
  useCalmSheet(open);

  const make = async () => {
    setOpen(true);
    if (made.current?.lang === lang) return;
    setState("drawing");
    try {
      const now = new Date();
      const { drawNight } = await import("./picture");
      const canvas = await drawNight({
        lang,
        game: game.name[lang],
        title: say(S.nightTitle),
        date: now.toLocaleDateString(lang === "zh" ? "zh-CN" : "en-CA", { year: "numeric", month: "long", day: "numeric" }),
        people: pagesOf(night, board, (id) => who(id).name, lang, say).map((p) => ({ name: p.name, kind: p.kind, means: p.means, use: `${say(S.nightUse)} ${p.use}`, score: points(say, p.score), color: who(p.id).color || personColor(0), first: p.place === 1 })),
        words: night.words.map((w) => ({ ...headword(w.term, lang), means: w.definition[lang] })),
        wordsHeading: night.words.length === 1 ? say(S.learnedOne) : say(S.learned, { n: night.words.length }),
        scan: say(S.picScan),
        about: say(S.picAbout),
        url: `https://changle.ca/g/${game.slug}?from=poster`,
        site: "changle.ca",
        gel: game.gel,
      });
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.92));
      if (!blob) throw new Error("picture: no image");
      made.current = { lang, file: new File([blob], `changle-${game.slug}-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.jpg`, { type: "image/jpeg" }) };
      setSrc(canvas.toDataURL("image/jpeg", 0.92));
      setState("ready");
    } catch {
      made.current = null;
      setState("failed");
    }
  };

  const file = made.current?.file ?? null;
  const canShare = !!file && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
  const share = async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file], title: game.name[lang] });
      trackShare("straightface");
    } catch {
      /* the player closed the share sheet */
    }
  };

  return (
    <>
      <button type="button" className="btn btn-quiet btn-lg" onClick={() => void make()}>
        <ImageDown size={18} aria-hidden="true" /> {say(S.nightShare)}
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        lang={lang}
        gel={game.gel}
        title={say(S.nightTitle)}
        footer={
          state === "ready" && file && !inWeChat() ? (
            <div className="row sf-share-actions">
              {canShare && (
                <button type="button" className="btn btn-primary btn-lg" onClick={() => void share()}>
                  <Share2 size={18} aria-hidden="true" /> {say(S.shareSend)}
                </button>
              )}
              <a className={`btn btn-lg ${canShare ? "btn-quiet" : "btn-primary"}`} href={src} download={file.name} onClick={() => trackShare("straightface")}>
                <ImageDown size={18} aria-hidden="true" /> {say(S.shareSave)}
              </a>
            </div>
          ) : undefined
        }
      >
        <div className="stack sf-share">
          {state === "drawing" && <Skeleton lang={lang} lines={4} height="var(--tap)" />}
          {state === "failed" && (
            <>
              <p className="hint" role="alert">
                {say(S.shareFailed)}
              </p>
              <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => void make()}>
                {say(S.shareRetry)}
              </button>
            </>
          )}
          {state === "ready" && file && (
            <>
              <p className="hint">{say(inWeChat() ? S.shareHold : S.shareHint)}</p>
              <img className="sf-share-img" src={src} alt={say(S.shareAlt)} />
            </>
          )}
        </div>
      </Sheet>
    </>
  );
}
