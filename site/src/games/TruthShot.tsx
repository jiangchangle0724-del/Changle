/**
 * 存图: the question on the card (or the one just played) as a picture to send. The painter
 * (truthPicture.ts) is fetched when it's asked for; everything happens on this phone. Two ways of it: for
 * friends, with a code to come and play and whose card it was; and for 小红书, which takes down pictures
 * with codes and addresses on them, with neither, and no name where strangers look. A photo of it being
 * done can take the table's place. Handing it over works as the site's other pictures do (split/share.ts).
 */
import { Camera, Download, ImageDown, Share, Undo2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { T } from "../i18n";
import { saidNow } from "../lib/copy";
import { trackShare } from "../lib/track";
import { haptic } from "../lib/sfx";
import { byFinger, canShareFile, inWeChat, saveFile, shareFile } from "../split/share";
import { useStore } from "../store";
import { Button, Sheet } from "../ui";
import { GAME_BY_ID } from "./registry";
import { Choice } from "./Setup";
import type { Photo, Shot } from "./truthPicture";
import { truthSfx } from "./truthSound";
import "./TruthDare.css";

/** a card there can be a picture of: what it says, whose it was, how it went */
export type Kept = Omit<Shot, "lang" | "words" | "code" | "photo"> & { words: T };
type Made = { file: File; url: string };

/** The picture as a data: address: what WeChat's long press saves and sends (it doesn't take a blob: one). */
const dataUrlOf = (blob: Blob): Promise<string> =>
  new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(blob);
  });

/** nobody has given this seat a name */
const NUMBERED = /^(?:seat \d+|\d+号)$/i;

/** The button on the card, the card left lying after its round, and the sheet they open. */
export function useShot() {
  const { lang, sound } = useStore();
  const zh = lang === "zh";
  const [shown, setShown] = useState<Kept | null>(null);
  /** the card of the round just over */
  const [last, setLast] = useState<Kept | null>(null);
  const show = (what: Kept) => {
    haptic(14);
    if (sound) truthSfx.snap();
    setShown(what);
  };
  return {
    show,
    last,
    /** the round is over: this card stays within reach (null: nothing to keep of it) */
    over: setLast,
    onCard: (what: Kept) => (
      <button type="button" className="td-swap td-keep" onClick={() => show(what)} aria-label={zh ? "存图，发给朋友" : "Save as a picture"}>
        <ImageDown aria-hidden="true" />
        <span>{zh ? "存图" : "Save"}</span>
      </button>
    ),
    onTable: last && (
      <button type="button" className="td-lastcard" data-kind={last.kind} onClick={() => show(last)} aria-label={zh ? "把刚才那张存成图片" : "Save the last card as a picture"}>
        <span>
          <ImageDown aria-hidden="true" />
        </span>
      </button>
    ),
    sheet: <ShotSheet kept={shown} onClose={() => setShown(null)} />,
  };
}

function ShotSheet({ kept, onClose }: { kept: Kept | null; onClose: () => void }) {
  const { lang, sound } = useStore();
  const zh = lang === "zh";
  // (what's in the sheet stays in it while it goes down)
  const [card, setCard] = useState<Kept | null>(kept);
  if (kept && kept !== card) setCard(kept);
  /** for friends (a code, the name) or for strangers (neither) */
  const [code, setCode] = useState(true);
  const [photo, setPhoto] = useState<Photo | null>(null);
  /** being made (undefined), couldn't be (null), or made */
  const [made, setMade] = useState<Made | null | undefined>(undefined);
  /** the phone said it could share the picture, then didn't */
  const [unshared, setUnshared] = useState(false);
  const pick = useRef<HTMLInputElement>(null);

  // another card starts afresh; the same one after its round keeps the photo taken while it was being done
  const whose = card && `${card.kind} ${card.words.zh} ${card.name}`;
  useEffect(() => {
    setPhoto(null);
    setCode(true);
  }, [whose]);
  useEffect(() => {
    if (!card) return;
    let gone = false;
    setMade(undefined);
    setUnshared(false);
    void (async () => {
      try {
        const { paintShot, fileOf } = await import("./truthPicture");
        const name = code && card.name && !NUMBERED.test(card.name) ? card.name : undefined;
        const file = await fileOf(await paintShot({ ...card, name, words: saidNow(card.words[lang], lang), lang, code, photo: photo ?? undefined }));
        const url = await dataUrlOf(file);
        if (gone) return;
        setMade({ file, url });
      } catch {
        if (!gone) setMade(null);
      }
    })();
    return () => {
      gone = true;
    };
  }, [card, code, photo, lang]);
  const ready = !!made;
  useEffect(() => {
    if (ready && sound) truthSfx.developed();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const took = async (file: File | undefined) => {
    if (!file) return;
    const before = made;
    setMade(undefined);
    try {
      const { photoOf } = await import("./truthPicture");
      setPhoto(await photoOf(file));
    } catch {
      // (not a picture this phone can open: what was there stays)
      setMade(before);
    }
  };

  if (!card) return null;
  const shareable = !!made && !unshared && canShareFile(made.file);
  const weChat = inWeChat();
  const share = async () => {
    if (!made) return;
    if (!shareable) {
      saveFile(made.file);
      trackShare("truth");
      return;
    }
    const how = await shareFile(made.file);
    if (how === "sent") trackShare("truth");
    if (how === "refused") setUnshared(true);
  };
  const loud = weChat || unshared;
  const hint = !made ? null : loud ? (zh ? "长按图片，保存或者发给朋友" : "Press and hold the picture to save it or send it") : byFinger() ? (zh ? "长按图片也能保存" : "You can also press and hold it to save") : null;

  return (
    <Sheet
      open={!!kept}
      onClose={onClose}
      lang={lang}
      gel={GAME_BY_ID.truth.gel}
      title={zh ? "把这张发出去" : "Send this card"}
      footer={
        <div className="td-shot-foot">
          {photo ? (
            <Button size="lg" tone="quiet" icon={Undo2} onClick={() => setPhoto(null)}>
              {zh ? "不要照片" : "No photo"}
            </Button>
          ) : (
            <Button size="lg" tone="quiet" icon={Camera} onClick={() => pick.current?.click()}>
              {zh ? "加照片" : "Photo"}
            </Button>
          )}
          {!weChat && (
            <Button size="lg" icon={shareable || !made ? Share : Download} disabled={!made} onClick={() => void share()}>
              {shareable || !made ? (zh ? "发出去" : "Send it") : zh ? "保存" : "Save it"}
            </Button>
          )}
        </div>
      }
    >
      <div className="td-shot" data-loud={loud ? "" : undefined}>
        {/* (its own shape from the start, so nothing jumps when the picture arrives) */}
        <div className="td-shot-frame" data-kind={card.kind} aria-busy={made === undefined}>
          {made ? (
            <img key={made.url.length} src={made.url} alt={zh ? "这张题卡的图片" : "A picture of this card"} width={1080} height={1440} />
          ) : (
            <span role="status">{made === null ? (zh ? "这台手机画不出来，截个屏也行。" : "This phone can't make the picture. A screenshot works too.") : zh ? "正在画…" : "Drawing it…"}</span>
          )}
        </div>
        {hint && <p className={`hint${loud ? " is-loud" : ""}`}>{hint}</p>}
        <Choice<boolean>
          label={zh ? "发到哪" : "Where it's going"}
          value={code}
          onPick={setCode}
          options={[
            { value: true, label: zh ? "发给朋友" : "To friends" },
            { value: false, label: zh ? "发小红书" : "Public post" },
          ]}
          note={
            code
              ? zh ? "带二维码，朋友长按就能玩" : "It has a QR code, so your friends can play too"
              : zh ? "那边不让放二维码，这张没有，名字也没写" : "No QR code and no names on it"
          }
        />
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
