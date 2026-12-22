import { Download, Link2, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { recapDate, recapLink } from "../../games/recapPoster";
import { GAME_BY_ID } from "../../games/registry";
import { haptic } from "../../lib/sfx";
import { trackShare } from "../../lib/track";
import { useStore } from "../../store";
import { Button } from "../../ui/Button";
import { Sheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { useToast } from "../../ui/Toast";
import { DumplingArt } from "../dj/crowd/Dumpling";
import { challengeScore, challengeUrl } from "./challenge";
import { drawPoster, POSTER_H, POSTER_W } from "./poster";
import { cutsOf, headline, mostOf, type Result } from "./result";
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

function ShareBody({ r }: { r: Result }) {
  const { title, people: ranked, solo, day, challenge: c } = r;
  const { lang } = useStore();
  const zh = lang === "zh";
  const toast = useToast();
  const line = headline(r, zh);
  const box = useRef<HTMLDivElement>(null);
  const [made, setMade] = useState<{ url: string; blob: Blob } | null>(null);
  const [failed, setFailed] = useState(false);
  const [link, setLink] = useState("");
  const home = `https://changle.ca/g/${GAME_BY_ID.tune.slug}`;
  const url = c ? challengeUrl(c) : home;

  useEffect(() => {
    let gone = false;
    let made = "";
    const id = window.setTimeout(async () => {
      const art = box.current ? Array.from(box.current.querySelectorAll<SVGSVGElement>("svg")) : [];
      const blob = await drawPoster({
        zh,
        rec: r.rec,
        title,
        when: day ? `${zh ? "今日唱片" : "Today's Record"} ${day.slice(5).replace("-", ".")}` : recapDate(Date.now()).replaceAll("-", "."),
        cuts: cutsOf(r),
        line,
        score: ranked[0]?.score ?? 0,
        most: mostOf(r),
        guests: solo ? [] : ranked.map((x, i) => ({ name: x.name, score: x.score, color: x.look.color, art: art[i] ?? null })),
        link: c ? from(challengeUrl(c, "https://changle.ca"), "poster") : recapLink(GAME_BY_ID.tune.slug),
        same: !!c,
      }).catch(() => null);
      if (gone) return;
      if (!blob) return setFailed(true);
      made = URL.createObjectURL(blob);
      setMade({ url: made, blob });
    }, 40);
    return () => {
      gone = true;
      window.clearTimeout(id);
      if (made) URL.revokeObjectURL(made);
    };
    // once, as the sheet opens (the language switches the page behind it, not the sheet)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zh]);

  const file = made ? new File([made.blob], `changle-name-that-tune-${recapDate(Date.now())}.jpg`, { type: "image/jpeg" }) : null;
  const canShare = !!file && !!navigator.canShare?.({ files: [file] });
  const save = async () => {
    if (!made || !file) return;
    haptic(15);
    if (canShare) {
      try {
        await navigator.share({ files: [file], title: zh ? "猜歌名" : "Name That Tune" });
        trackShare("tune");
        return;
      } catch (e) {
        if ((e as { name?: string }).name === "AbortError") return;
      }
    }
    const a = document.createElement("a");
    a.href = made.url;
    a.download = file.name;
    a.click();
    trackShare("tune");
    toast(zh ? "存好了" : "Saved", { tone: "success" });
  };

  const best = c ? challengeScore(c) : (ranked[0]?.score ?? 0);
  const who = solo || !ranked.length ? "" : ranked[0].name;
  const squares = r.worth.map(({ got }) => ["⬛", "🟧", "🟨", "🟩"][Math.max(0, ...got.map((g) => g.pts))]).join("");
  const songs = c?.ids.length ?? r.worth.length;
  const words = day
    ? zh
      ? `猜歌名 · 今日唱片 ${day.slice(5).replace("-", "/")}\n${squares} ${best}/${mostOf(r)}\n同样的五首歌，你能拿几分？`
      : `Name That Tune · Today's Record ${day.slice(5).replace("-", "/")}\n${squares} ${best}/${mostOf(r)}\nSame five songs. Your score?`
    : zh
      ? `猜歌名「${title}」：${songs} 首歌，${who || "我"}拿了 ${best} 分。同样的歌，你来试试：`
      : `Name That Tune, "${title}": ${who || "I"} got ${best} on ${songs} songs. Same songs, your turn:`;
  const send = async () => {
    const to = from(url, "friend");
    haptic(15);
    if (navigator.share) {
      try {
        await navigator.share({ title: zh ? "猜歌名" : "Name That Tune", text: words, url: to });
        trackShare("tune");
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${words}\n${to}`);
      trackShare("tune");
      toast(zh ? "复制好了，去粘贴给朋友" : "Copied. Paste it to a friend.", { tone: "success" });
    } catch {
      setLink(to);
    }
  };

  return (
    <div className="shr">
      <div ref={box} hidden>
        {!solo && ranked.map((x) => <DumplingArt key={x.id} prop={x.look.prop} />)}
      </div>
      <div className="shr-pic">
        {made ? (
          <img src={made.url} width={POSTER_W} height={POSTER_H} alt={`${title}: ${line}`} />
        ) : failed ? (
          <p>{zh ? "这台手机画不了海报，链接还能发" : "This phone can't draw the poster. The link still works"}</p>
        ) : (
          <Skeleton lang={lang} lines={1} height="100%" />
        )}
      </div>
      <div className="shr-acts">
        <Button tone="quiet" size="lg" icon={Link2} onClick={() => void send()}>
          {c ? (zh ? "发挑战" : "Challenge") : zh ? "发链接" : "Send a link"}
        </Button>
        <Button size="lg" disabled={!made} icon={canShare ? Share2 : Download} onClick={() => void save()}>
          {canShare ? (zh ? "发图片" : "Send it") : zh ? "存图片" : "Save it"}
        </Button>
      </div>
      <p className="shr-say">{c ? (zh ? "朋友打开就是同样的歌，看谁分高。长按图片也能存" : "They get the same songs, and try to beat it. Hold the picture to keep it") : zh ? "长按图片也能存" : "Hold the picture to keep it"}</p>
      {link && (
        <label className="field">
          <input readOnly value={link} aria-label={zh ? "链接，长按复制" : "The link: press and hold to copy"} onFocus={(e) => e.currentTarget.select()} />
        </label>
      )}
    </div>
  );
}
