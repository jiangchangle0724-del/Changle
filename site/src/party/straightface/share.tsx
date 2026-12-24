/**
 * Tonight's dictionary as a picture: drawn in the phone (picture.ts) once the evening's page has come in, so
 * that it is there the moment someone asks for it; shared or saved from a sheet. On WeChat, where neither
 * works, pressing and holding it saves it.
 */
import { ImageDown, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { personColor } from "../../lib/people";
import { trackShare } from "../../lib/track";
import { useStore } from "../../store";
import { Sheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { headword } from "./Entry";
import { pagesOf, type NightData, type NightRow } from "./Night";
import type { NightPage } from "./picture";
import { points, useSay } from "./say";
import { useCalmSheet } from "./sheet";
import { moreSong } from "./song";
import { S } from "./text";
import type { Who } from "./who";
import { inWeChat } from "../../split/share";

const pad = (n: number) => String(n).padStart(2, "0");

/** What draws the picture, and the type everyone's name is set in there, fetched in the first round: by the end of the evening there may be no signal, or a newer site. */
export function warmPicture(names: string[]) {
  void import("./picture").catch(() => undefined);
  void moreSong(names.join(""));
}

/** The cheering at the top of the evening's page is over by then. */
const AHEAD = 3200;

/** (an address that holds the picture itself: WeChat saves that one, not a blob's) */
const addressOf = (file: Blob) =>
  new Promise<string>((done, fail) => {
    const r = new FileReader();
    r.onload = () => done(String(r.result));
    r.onerror = () => fail(r.error);
    r.readAsDataURL(file);
  });

export function NightPicture({ night, who, board }: { night: NightData; who: (id: string) => Who; board: NightRow[] }) {
  const say = useSay();
  const { lang } = useStore();
  return (
    <DictionaryPicture
      of={board.map((r) => `${who(r.id).name} ${r.score}`).join("|")}
      label={say(S.nightShare)}
      title={say(S.nightTitle)}
      page={() => ({
        people: pagesOf(night, board, (id) => who(id).name, lang, say).map((p) => ({ name: p.name, kind: p.kind, means: p.means, use: `${say(S.nightUse)} ${p.use}`, score: points(say, p.score), color: who(p.id).color || personColor(0), first: p.place === 1 })),
        words: night.words.map((w) => ({ ...headword(w.term, lang), means: w.definition[lang] })),
        wordsHeading: night.words.length === 1 ? say(S.learnedOne) : say(S.learned, { n: night.words.length }),
        scan: say(S.picScan),
        about: say(S.picAbout),
        url: `https://changle.ca/g/${GAME_BY_ID.straightface.slug}?from=poster`,
      })}
    />
  );
}

/** A button, and the sheet with the picture in it. `of`: what is on the picture; when that changes, it is another one. */
export function DictionaryPicture({ of: on, label, title, page }: { of: string; label: string; title: string; page: () => Omit<NightPage, "lang" | "game" | "title" | "date" | "site" | "gel"> }) {
  const say = useSay();
  const { lang } = useStore();
  const [open, setOpen] = useState(false);
  const [made, setMade] = useState<{ of: string; file: File; src: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const drawing = useRef("");
  const game = GAME_BY_ID.straightface;
  useCalmSheet(open);

  // what is on it: in the other language, or with someone's new name, it is another picture
  const of = `${lang}|${on}`;
  const ready = made?.of === of ? made : null;
  const draw = async () => {
    if (ready || drawing.current === of) return;
    drawing.current = of;
    setFailed(false);
    try {
      const now = new Date();
      const { drawNight } = await import("./picture");
      const canvas = await drawNight({
        ...page(),
        title,
        lang,
        game: game.name[lang],
        date: now.toLocaleDateString(lang === "zh" ? "zh-CN" : "en-CA", { year: "numeric", month: "long", day: "numeric" }),
        site: "changle.ca",
        gel: game.gel,
      });
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.92));
      if (!blob) throw new Error("picture: no image");
      // (an iPhone keeps a canvas's memory until it is told)
      canvas.width = canvas.height = 0;
      const file = new File([blob], `changle-${game.slug}-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.jpg`, { type: "image/jpeg" });
      const src = await addressOf(file);
      if (drawing.current === of) setMade({ of, file, src });
    } catch {
      if (drawing.current === of) setFailed(true);
    } finally {
      if (drawing.current === of) drawing.current = "";
    }
  };
  const drawNow = useRef(draw);
  drawNow.current = draw;
  useEffect(() => {
    const id = window.setTimeout(() => void drawNow.current(), open ? 0 : AHEAD);
    return () => window.clearTimeout(id);
  }, [open, of]);

  const file = ready?.file ?? null;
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
      <button type="button" className="btn btn-quiet btn-lg" onClick={() => setOpen(true)}>
        <ImageDown size={18} aria-hidden="true" /> {label}
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        lang={lang}
        gel={game.gel}
        title={title}
        footer={
          ready && file && !inWeChat() ? (
            <div className="row sf-share-actions">
              {canShare && (
                <button type="button" className="btn btn-primary btn-lg" onClick={() => void share()}>
                  <Share2 size={18} aria-hidden="true" /> {say(S.shareSend)}
                </button>
              )}
              <a className={`btn btn-lg ${canShare ? "btn-quiet" : "btn-primary"}`} href={ready.src} download={file.name} onClick={() => trackShare("straightface")}>
                <ImageDown size={18} aria-hidden="true" /> {say(S.shareSave)}
              </a>
            </div>
          ) : undefined
        }
      >
        <div className="stack sf-share">
          {!ready && !failed && <Skeleton lang={lang} lines={4} height="var(--tap)" />}
          {!ready && failed && (
            <>
              <p className="hint" role="alert">
                {say(S.shareFailed)}
              </p>
              <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => void draw()}>
                {say(S.shareRetry)}
              </button>
            </>
          )}
          {ready && (
            <>
              <p className="hint">{say(inWeChat() ? S.shareHold : S.shareHint)}</p>
              <img className="sf-share-img" src={ready.src} alt={say(S.shareAlt)} decoding="sync" />
            </>
          )}
        </div>
      </Sheet>
    </>
  );
}
