import { Check, Download, Link2, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { recapDate, recapLink } from "../../games/recapPoster";
import { GAME_BY_ID } from "../../games/registry";
import { withLink } from "../../lib/passOn";
import { haptic } from "../../lib/sfx";
import { trackShare } from "../../lib/track";
import { canShare, copyText } from "../../online/share";
import { byFinger, canShareFile, inWeChat, saveFile, shareFile } from "../../split/share";
import { useStore } from "../../store";
import { Button } from "../../ui/Button";
import { Sheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { challengeScore, challengeUrl } from "./challenge";
import { drawOurPoster } from "./ourPoster";
import { drawPoster, POSTER_H, POSTER_W } from "./poster";
import { cutsOf, headline, joined, mostOf, type Result } from "./result";
import "./share.css";

const from = (url: string, by: "friend" | "poster") => `${url}${url.includes("?") ? "&" : "?"}from=${by}`;

/** 分享: the poster, and the same songs as a link. */
export function ShareButton({ r }: { r: Result }) {
  const { lang } = useStore();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn btn-ghost btn-lg btn-block" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Share2 size={18} aria-hidden="true" />
        {lang === "zh" ? "分享" : "Share"}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} lang={lang} title={lang === "zh" ? "发给朋友" : "Send it on"} gel={r.rec.gel}>
        {open && <ShareBody r={r} />}
      </Sheet>
    </>
  );
}

/** A picture with its address in itself: WeChat's long press keeps one of these, and not one that points at a blob. */
const dataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

function ShareBody({ r }: { r: Result }) {
  const { title, people: ranked, solo, day, challenge: c } = r;
  const { lang } = useStore();
  const zh = lang === "zh";
  const line = headline(r, zh);
  const [made, setMade] = useState<{ url: string; file: File } | null>(null);
  const [failed, setFailed] = useState(false);
  /** the phone said it could send the picture, then wouldn't */
  const [refused, setRefused] = useState(false);
  /** what has just worked where no share menu showed it: said on its own button (a toast would lie under this sheet) */
  const [did, setDid] = useState<"" | "link" | "picture">("");
  const [link, setLink] = useState("");
  useEffect(() => {
    if (!did) return;
    const id = window.setTimeout(() => setDid(""), 4000);
    return () => window.clearTimeout(id);
  }, [did]);
  const home = `https://changle.ca/g/${GAME_BY_ID.tune.slug}`;
  const url = c ? challengeUrl(c) : home;

  useEffect(() => {
    let gone = false;
    const id = window.setTimeout(async () => {
      try {
        const blob = r.ours
          ? await drawOurPoster({ zh, theme: r.ours.theme, when: recapDate(Date.now()).replaceAll("-", "."), songs: r.songs, people: ranked, link: recapLink(GAME_BY_ID.tune.slug) })
          : await drawPoster({
          zh,
          rec: r.rec,
          title,
          when: day ? `${zh ? "今日唱片" : "Today's Record"} ${day.slice(5).replace("-", ".")}` : recapDate(Date.now()).replaceAll("-", "."),
          cuts: cutsOf(r),
          line,
          score: ranked[0]?.score ?? 0,
          most: mostOf(r),
          guests: solo ? [] : ranked.map((x) => ({ name: x.name, score: x.score, look: x.look })),
          link: c ? from(challengeUrl(c, "https://changle.ca"), "poster") : recapLink(GAME_BY_ID.tune.slug),
          same: !!c,
        });
        if (!blob) throw new Error("no picture");
        const url = await dataUrl(blob);
        if (!gone) setMade({ url, file: new File([blob], `changle-name-that-tune-${recapDate(Date.now())}.jpg`, { type: "image/jpeg" }) });
      } catch {
        if (!gone) setFailed(true);
      }
    }, 40);
    return () => {
      gone = true;
      window.clearTimeout(id);
    };
    // once, as the sheet opens (the language switches the page behind it, not the sheet)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zh]);

  const weChat = inWeChat();
  const sends = !!made && !refused && canShareFile(made.file);
  const picture = async () => {
    if (!made) return;
    haptic(15);
    if (sends) {
      const how = await shareFile(made.file);
      if (how === "sent") trackShare("tune");
      if (how === "refused") setRefused(true);
      return;
    }
    saveFile(made.file);
    trackShare("tune");
    setDid("picture");
  };

  const namesOf = (ids?: string[]) => (ids ?? []).map((id) => ranked.find((p) => p.id === id)?.name).filter((x) => !!x).join(zh ? "、" : ", ");
  const best = c ? challengeScore(c) : (ranked[0]?.score ?? 0);
  const who = solo || !ranked.length ? "" : ranked[0].name;
  const squares = r.worth.map(({ got }) => ["⬛", "🟧", "🟨", "🟩"][Math.max(0, ...got.map((g) => g.pts))]).join("");
  const songs = c?.ids.length ?? r.worth.length;
  const words = r.ours
    ? zh
      ? `猜歌名 · 一人一首\n我们这桌${r.ours.theme.zh}：\n${r.songs.map((x) => `《${x.t}》${namesOf(x.from)}`).join("\n")}\n你们会放哪首？`
      : `Name That Tune · Our Mixtape\nEveryone's ${r.ours.theme.en}:\n${r.songs.map((x) => `${x.t}: ${namesOf(x.from)}`).join("\n")}\nWhat would yours be?`
    : day
    ? zh
      ? `猜歌名 · 今日唱片 ${day.slice(5).replace("-", "/")}\n${squares} ${best}/${mostOf(r)}\n同样的五首歌，你能拿几分？`
      : `Name That Tune · Today's Record ${day.slice(5).replace("-", "/")}\n${squares} ${best}/${mostOf(r)}\nSame five songs. Your score?`
    : zh
      ? `猜歌名「${title}」：${songs} 首歌，${joined(who || "我", "拿了")} ${best} 分。同样的歌，你来试试：`
      : `Name That Tune, "${title}": ${who || "I"} got ${best} on ${songs} songs. Same songs, your turn:`;
  const send = async () => {
    const to = from(url, "friend");
    haptic(15);
    if (canShare()) {
      try {
        await navigator.share(withLink(words, to));
        trackShare("tune");
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    if (!(await copyText(`${words}\n${to}`))) return setLink(to);
    trackShare("tune");
    setDid("link");
  };

  // WeChat neither sends a picture nor saves one from a button: held down, it does both
  const held = weChat || refused;
  const say = (
    did === "link"
      ? [zh ? "去聊天里粘贴，朋友点开就能玩" : "Now paste it into a chat"]
      : [
          c && (zh ? "朋友打开就是同样的歌，看谁分高" : "They get the same songs, and try to beat it"),
          held ? (zh ? "长按图片，存下来或者发给朋友" : "Hold the picture to keep it or send it") : byFinger() && (zh ? "长按图片也能存" : "Hold the picture to keep it"),
        ]
  ).filter((x) => !!x);

  return (
    <div className="shr">
      <div className="shr-pic">
        {made ? (
          <img src={made.url} width={POSTER_W} height={POSTER_H} alt={r.ours ? words : `${title}: ${line}`} />
        ) : failed ? (
          <p>{zh ? "这台手机画不了海报，链接还能发" : "This phone can't draw the poster. The link still works"}</p>
        ) : (
          <Skeleton lang={lang} lines={1} height="100%" />
        )}
      </div>
      <div className={`shr-acts ${weChat ? "is-one" : ""}`}>
        <Button tone={weChat ? "primary" : "quiet"} size="lg" icon={did === "link" ? Check : Link2} onClick={() => void send()}>
          {did === "link" ? (zh ? "复制好了" : "Copied") : c ? (zh ? "发挑战" : "Challenge") : zh ? "发链接" : "Send a link"}
        </Button>
        {!weChat && (
          <Button size="lg" disabled={!made} icon={did === "picture" ? Check : sends ? Share2 : Download} onClick={() => void picture()}>
            {did === "picture" ? (zh ? "存好了" : "Saved") : sends ? (zh ? "发图片" : "Send it") : zh ? "存图片" : "Save it"}
          </Button>
        )}
      </div>
      <p className={`shr-say ${did === "link" || held ? "is-loud" : ""}`} role="status">
        {/* (two sentences: each stays whole when they take two lines) */}
        {say.map((x, i) => (
          <span key={i}>
            {x}
            {i < say.length - 1 && (zh ? "。" : ". ")}
          </span>
        ))}
      </p>
      {link && (
        <label className="field">
          <input readOnly value={link} aria-label={zh ? "链接，长按复制" : "The link: press and hold to copy"} onFocus={(e) => e.currentTarget.select()} />
        </label>
      )}
    </div>
  );
}
