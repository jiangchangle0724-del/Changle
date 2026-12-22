/**
 * 留影: the edict just done, as a picture to send (edictPicture.ts, fetched when it's asked for). It
 * opens on the court as it stood when the button was pressed; a photo of the real thing, taken from
 * here, can take the court's place. Handing it over works as the site's other pictures do: the
 * phone's own share sheet, a download on a computer, a long press in WeChat's browser.
 */
import { Camera, Download, Share, Undo2 } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { GAME_BY_ID } from "../../games/registry";
import { reduced } from "../../lib/anim";
import { Tick } from "../../lib/tick";
import { trackShare } from "../../lib/track";
import { byFinger, canShareFile, inWeChat, saveFile, shareFile } from "../../split/share";
import { useStore } from "../../store";
import { Button } from "../../ui/Button";
import { Sheet } from "../../ui/Sheet";
import type { CourtRef } from "./Court";
import type { EdictPicture } from "./edictPicture";
import { playDevelop, playShutter } from "./sound";

/** what there is to make a picture of: the order, whoever it was about, and the court then */
export type Kept = Omit<EdictPicture, "photo" | "lang">;
type Made = { file: File; url: string };

/** The picture as a data: address: what WeChat's long press saves and sends (it doesn't take a blob: one). */
const dataUrlOf = (blob: Blob): Promise<string> =>
  new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(blob);
  });

/** The camera: its button, and what it puts on the page (which stays there through whatever moment comes next). */
export function useKeep(court: RefObject<CourtRef | null>) {
  const [kept, setKept] = useState<Kept | null>(null);
  const [flash, setFlash] = useState(0);
  const { sound, lang } = useStore();
  const zh = lang === "zh";
  const keep = (what: Omit<Kept, "still">) => {
    playShutter(sound);
    setKept({ ...what, still: court.current?.picture() ?? null });
    if (!reduced()) setFlash((n) => n + 1);
  };
  /** the button, in the corner of the court: `what` it would keep (null: nothing to keep just now) */
  const button = (what: Omit<Kept, "still"> | null) =>
    what && (
      <span className="kg-keepit" aria-live="off" data-small={what.called.length > (zh ? 2 : 1) || undefined}>
        <button type="button" onClick={() => keep(what)}>
          <Camera size={20} aria-hidden="true" />
          <span>{zh ? "留影" : "Picture"}</span>
          <Tick />
        </button>
      </span>
    );
  const page = (
    <>
      {flash > 0 && createPortal(<i key={flash} className="kg-flash" aria-hidden="true" />, document.body)}
      <Keep kept={kept} onClose={() => setKept(null)} />
    </>
  );
  return [button, page] as const;
}

function Keep({ kept, onClose }: { kept: Kept | null; onClose: () => void }) {
  const { lang, sound } = useStore();
  const zh = lang === "zh";
  // (what's in the sheet stays in it while it goes down)
  const [shown, setShown] = useState<Kept | null>(kept);
  if (kept && kept !== shown) setShown(kept);
  const [photo, setPhoto] = useState<EdictPicture["photo"] | null>(null);
  /** being made (undefined), couldn't be (null), or made */
  const [made, setMade] = useState<Made | null | undefined>(undefined);
  /** the phone said it could share the picture, then didn't */
  const [unshared, setUnshared] = useState(false);
  const pick = useRef<HTMLInputElement>(null);

  useEffect(() => setPhoto(null), [shown]);
  useEffect(() => {
    if (!shown) return;
    let gone = false;
    setMade(undefined);
    setUnshared(false);
    void (async () => {
      try {
        const { paintEdict, fileOf } = await import("./edictPicture");
        const file = await fileOf(await paintEdict({ ...shown, lang, photo: photo ?? undefined }));
        const url = await dataUrlOf(file);
        if (gone) return;
        setMade({ file, url });
        playDevelop(sound);
      } catch {
        if (!gone) setMade(null);
      }
    })();
    return () => {
      gone = true;
    };
  }, [shown, photo, lang, sound]);

  const took = async (file: File | undefined) => {
    if (!file) return;
    const before = made;
    setMade(undefined);
    try {
      const { photoOf } = await import("./edictPicture");
      setPhoto(await photoOf(file));
    } catch {
      // (not a picture this phone can open: what was there stays)
      setMade(before);
    }
  };

  if (!shown) return null;
  const shareable = !!made && !unshared && canShareFile(made.file);
  const weChat = inWeChat();
  const share = async () => {
    if (!made) return;
    if (!shareable) {
      saveFile(made.file);
      trackShare("king");
      return;
    }
    const how = await shareFile(made.file);
    if (how === "sent") trackShare("king");
    if (how === "refused") setUnshared(true);
  };
  const loud = weChat || unshared;
  const hint = !made ? null : loud ? (zh ? "长按图片，保存或者发给朋友" : "Press and hold the picture to save it or send it") : byFinger() ? (zh ? "长按图片也能保存" : "You can also press and hold it to save") : null;

  return (
    <Sheet
      open={!!kept}
      onClose={onClose}
      lang={lang}
      gel={GAME_BY_ID.king.gel}
      title={zh ? "圣旨留影" : "Keep this edict"}
      footer={
        <div className="kg-keep-foot">
          {photo ? (
            <Button size="lg" tone="quiet" icon={Undo2} onClick={() => setPhoto(null)}>
              {zh ? "换回大殿" : "The court"}
            </Button>
          ) : (
            <Button size="lg" tone="quiet" icon={Camera} onClick={() => pick.current?.click()}>
              {zh ? "拍现场" : "Real photo"}
            </Button>
          )}
          {!weChat && (
            <Button size="lg" icon={shareable || !made ? Share : Download} disabled={!made} onClick={() => void share()}>
              {shareable || !made ? (zh ? "发给朋友" : "Send it") : zh ? "保存图片" : "Save it"}
            </Button>
          )}
        </div>
      }
    >
      <div className="kg-keep">
        {/* (its own shape from the start, so nothing jumps when the picture arrives) */}
        <div className="kg-keep-frame" aria-busy={made === undefined}>
          {made ? (
            <img key={made.url.length} src={made.url} alt={zh ? "这道圣旨的图" : "A picture of this edict"} width={1080} height={1440} />
          ) : (
            <span role="status">{made === null ? (zh ? "这台手机画不出来，截个屏也行。" : "This phone couldn't draw it. A screenshot works too.") : zh ? "正在盖章…" : "Sealing it…"}</span>
          )}
        </div>
        {hint && <p className={`hint${loud ? " is-loud" : ""}`}>{hint}</p>}
        <input
          ref={pick}
          type="file"
          accept="image/*"
          // (Android's picker leaves its camera out unless it's asked for)
          capture={/Android/i.test(navigator.userAgent) ? "environment" : undefined}
          hidden
          aria-hidden="true"
          tabIndex={-1}
          onChange={(e) => {
            void took(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
    </Sheet>
  );
}
