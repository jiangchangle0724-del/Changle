/**
 * The night's pictures, from the group photo's button: everyone together, or one person's own card (the
 * faces over it switch). Made on the phone when the sheet opens. Handing one over works as the 两清 settle
 * picture does: the phone's own share sheet where it takes a picture (iPhone's Safari, Android's Chrome), a
 * download on a computer, and in WeChat's own browser, which does neither, a long press on the picture.
 */
import { Download, PenLine, Share } from "lucide-react";
import { useEffect, useState } from "react";
import { isHotTitle } from "../../data/superlatives";
import { GAME_BY_ID } from "../../games/registry";
import { Toggle } from "../../games/Setup";
import { track } from "../../lib/track";
import { byFinger, canShareFile, inWeChat, saveFile, shareFile } from "../../split/share";
import { useStore } from "../../store";
import { Button } from "../../ui/Button";
import { Sheet } from "../../ui/Sheet";
import type { NightPoster } from "./poster";

type Made = { file: File; url: string };

/** The picture as a data: address: what WeChat's long press saves and sends (it doesn't take a blob: one). */
const dataUrlOf = (blob: Blob): Promise<string> =>
  new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(blob);
  });

export function PosterSheet({ open, who, onWho, onClose, night, mode, nameless }: { open: boolean; /** whose card; null is everyone's photo */ who: string | null; onWho: (id: string | null) => void; onClose: () => void; night: NightPoster; mode: "one" | "net"; /** how many on it are still a number (3号), and the way to write their names down first */ nameless?: { n: number; ask: () => void } }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  /** each picture once made, by whose it is ("" everyone's); null: this phone couldn't */
  const [made, setMade] = useState<Record<string, Made | null>>({});
  /** the phone said it could share the picture, then didn't */
  const [unshared, setUnshared] = useState(false);
  /** 打码: somebody's name beside an 18+ title goes out pixelated, until the table says it needn't */
  const [cover, setCover] = useState(true);
  const hot = Object.values(night.titles).some((t) => isHotTitle(t.title)) || Object.values(night.awards).flat().some(isHotTitle);
  const key = `${lang}:${who ?? ""}:${hot && cover ? "covered" : ""}`;
  const now = made[key];

  // (the night is over: what it was doesn't change while the sheet is open, so each picture is made once)
  useEffect(() => {
    if (open) setMade({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => {
    if (!open || key in made) return;
    let gone = false;
    void (async () => {
      try {
        const { paintNight, pngOf, posterName } = await import("./poster");
        const png = await pngOf(await paintNight({ ...night, cover: hot && cover }, who));
        const url = await dataUrlOf(png);
        if (!gone) setMade((m) => ({ ...m, [key]: { file: new File([png], posterName(Date.now()), { type: "image/png" }), url } }));
      } catch {
        if (!gone) setMade((m) => ({ ...m, [key]: null }));
      }
    })();
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, key, made]);

  const shareable = !!now && !unshared && canShareFile(now.file);
  const weChat = inWeChat();
  const share = async () => {
    if (!now) return;
    const how = await shareFile(now.file);
    if (how === "sent") track("share", "superlatives", mode);
    if (how === "refused") setUnshared(true);
  };
  const save = () => {
    if (!now) return;
    saveFile(now.file);
    track("share", "superlatives", mode);
  };
  const hold = zh ? "长按图片保存，或者发给朋友" : "Press and hold the picture to save it or send it";
  const holdToo = zh ? "也可以长按图片保存" : "You can also press and hold the picture to save it";
  const hint = weChat || unshared ? hold : shareable || byFinger() ? holdToo : null;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      category="brain"
      gel={GAME_BY_ID.superlatives.gel}
      title={zh ? "今晚的合照" : "Tonight's photo"}
      footer={
        weChat ? undefined : shareable ? (
          <Button size="lg" block icon={Share} onClick={() => void share()}>
            {zh ? "发给朋友" : "Send it"}
          </Button>
        ) : (
          <Button size="lg" block icon={Download} disabled={!now} onClick={save}>
            {zh ? "保存图片" : "Save the picture"}
          </Button>
        )
      }
    >
      <div className="sup-poster">
        <div className="sup-poster-who" role="group" aria-label={zh ? "谁的" : "Whose"}>
          <button type="button" className="chip" aria-pressed={who === null} onClick={() => onWho(null)}>
            {zh ? "大合照" : "Everyone"}
          </button>
          {night.people.map((p) => (
            <button key={p.id} type="button" className="chip" aria-pressed={who === p.id} onClick={() => onWho(p.id)}>
              {p.name}
            </button>
          ))}
        </div>
        {nameless && (
          <button type="button" className="sup-poster-names" onClick={nameless.ask}>
            <PenLine size={18} aria-hidden="true" />
            <span>{zh ? `${nameless.n} 个人还没写名字` : `${nameless.n} ${nameless.n > 1 ? "people have" : "person has"} no name yet`}</span>
            <b>{zh ? "写上" : "Add"}</b>
          </button>
        )}
        {hot && <Toggle label={zh ? "18+ 的称号打码" : "Pixelate the 18+ titles"} note={zh ? "名字还在，称号糊掉，发群里不尴尬" : "The names stay, the titles don't: safe for the group chat"} on={cover} onChange={setCover} />}
        {now === null ? (
          <p className="hint">{zh ? "这台手机画不出图。截个屏也行。" : "This phone couldn't draw the picture. A screenshot works too."}</p>
        ) : (
          <div className="sup-poster-frame" aria-busy={!now || undefined}>
            {now && <img src={now.url} alt={who ? night.people.find((p) => p.id === who)?.name ?? "" : zh ? "今晚的合照，每个人和他们的称号" : "Tonight's photo: everyone with their title"} width={1080} height={1440} />}
          </div>
        )}
        {now && hint && <p className={`sup-poster-hint ${weChat || unshared ? "is-loud" : ""}`}>{hint}</p>}
      </div>
    </Sheet>
  );
}
