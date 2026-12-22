import { Download, Link2, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Rec } from "../../data/records";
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
import { useLooks } from "./Buzzers";
import { CHALLENGE_MAX, challengeScore, challengeUrl, type Challenge } from "./challenge";
import { headline } from "./Finale";
import { drawPoster, POSTER_H, POSTER_W } from "./poster";
import { PTS_COLOR, type Cut } from "./ScoreDisc";
import type { RoundLog } from "./Table";
import type { Track } from "./tracks";
import "./share.css";

type Person = { id: string; name: string };
type Props = {
  rec: Rec;
  /** the record's name, or the singer's */
  title: string;
  people: Person[];
  scores: Record<string, number>;
  log: RoundLog[];
  tracks: Track[];
  /** today's record: the day it was */
  day: string;
  game: { pool: string; way: string; hard: boolean; seed: number } | null;
};

/** The game as a challenge: its songs that every phone has, and the best score on them. */
export function challengeOf({ people, scores, log, tracks, game }: Pick<Props, "people" | "scores" | "log" | "tracks" | "game">): Challenge | null {
  if (!game || game.way === "tune" || !log.length) return null;
  const top = people.reduce((b, p) => ((scores[p.id] ?? 0) > (scores[b.id] ?? 0) ? p : b), people[0]);
  const mine = log.filter((r, i) => tracks.find((t) => t.id === r.id)?.base && log.findIndex((x) => x.id === r.id) === i).slice(0, CHALLENGE_MAX);
  if (!mine.length) return null;
  return { pool: game.pool, quiz: true, hard: game.hard, snap: game.way === "snap", seed: game.seed, name: people.length < 2 && top.id === "me" ? "" : top.name, pts: mine.map((r) => (r.pid === top.id ? r.pts : 0)), ids: mine.map((r) => r.id) };
}

const from = (url: string, by: "friend" | "poster") => `${url}${url.includes("?") ? "&" : "?"}from=${by}`;

/** 分享: the poster, and the same songs as a link. */
export function ShareButton(p: Props) {
  const { lang } = useStore();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn btn-ghost btn-lg btn-block" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Share2 size={18} aria-hidden="true" />
        {lang === "zh" ? "分享" : "Share"}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} lang={lang} title={lang === "zh" ? "发给朋友" : "Send it on"} gel={p.rec.gel}>
        {open && <ShareBody {...p} />}
      </Sheet>
    </>
  );
}

function ShareBody(p: Props) {
  const { rec, title, people, scores, log, day } = p;
  const { lang } = useStore();
  const zh = lang === "zh";
  const toast = useToast();
  const looks = useLooks(people);
  const solo = people.length < 2;
  const c = challengeOf(p);
  const ranked = people.map((x) => ({ ...x, score: scores[x.id] ?? 0 })).sort((a, b) => b.score - a.score);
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
      const cuts: Cut[] = log.map((r) => ({ pts: r.pts, color: r.pts ? (solo ? PTS_COLOR[r.pts] : (looks.get(r.pid ?? "")?.color ?? null)) : null }));
      const blob = await drawPoster({
        zh,
        rec,
        title,
        when: day ? `${zh ? "今日唱片" : "Today's Record"} ${day.slice(5).replace("-", ".")}` : recapDate(Date.now()).replaceAll("-", "."),
        cuts,
        line: headline(ranked, log.length, zh),
        score: ranked[0]?.score ?? 0,
        most: log.length * 3,
        guests: solo ? [] : ranked.map((x, i) => ({ name: x.name, score: x.score, color: looks.get(x.id)!.color, art: art[i] ?? null })),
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
  const squares = log.map((r) => ["⬛", "🟧", "🟨", "🟩"][r.pts]).join("");
  const words = day
    ? zh
      ? `猜歌名 · 今日唱片 ${day.slice(5).replace("-", "/")}\n${squares} ${best}/${log.length * 3}\n同样的五首歌，你能拿几分？`
      : `Name That Tune · Today's Record ${day.slice(5).replace("-", "/")}\n${squares} ${best}/${log.length * 3}\nSame five songs. Your score?`
    : zh
      ? `猜歌名「${title}」：${c?.ids.length ?? log.length} 首歌，${who || "我"}拿了 ${best} 分。同样的歌，你来试试：`
      : `Name That Tune, "${title}": ${who || "I"} got ${best} on ${c?.ids.length ?? log.length} songs. Same songs, your turn:`;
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
        {!solo && ranked.map((x) => <DumplingArt key={x.id} prop={looks.get(x.id)!.prop} />)}
      </div>
      <div className="shr-pic">
        {made ? (
          <img src={made.url} width={POSTER_W} height={POSTER_H} alt={`${title}: ${headline(ranked, log.length, zh)}`} />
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
