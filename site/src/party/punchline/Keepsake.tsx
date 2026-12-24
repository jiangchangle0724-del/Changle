import { Download, RefreshCw, Share } from "lucide-react";
import { useRef, useState } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { art } from "../../lib/art";
import { haptic, sfx } from "../../lib/sfx";
import { trackShare } from "../../lib/track";
import type { PunchView } from "../../shared/protocol";
import { byFinger, canShareFile, inWeChat, saveFile, shareFile } from "../../split/share";
import { useStore } from "../../store";
import { Button } from "../../ui/Button";
import { Sheet } from "../../ui/Sheet";
import type { Poster } from "./poster";
import type { Who } from "./show/Stage";
import { joined, Line } from "./show/pieces";

/**
 * 存海报: the night's best line as a picture to send to the group chat, and the next best ones a tap away.
 * It is drawn when it's asked for (poster.ts, loaded then). Handing it over works as the site's other
 * posters do: the phone's own share sheet where it takes a picture, a download on a computer, and in
 * WeChat's own browser, which does neither, a long press. A line that was said and never written (开口说)
 * is asked for first, in the words of whoever remembers it.
 */

type Made = { file: File; url: string };

/** The picture as a data: address: what WeChat's long press saves and sends (it doesn't take a blob: one). */
const dataUrlOf = (blob: Blob): Promise<string> =>
  new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(blob);
  });

export function Keepsake({ v, who }: { v: PunchView; who: Who }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const lines = v.best ?? [];
  const [open, setOpen] = useState(false);
  /** being made (undefined), couldn't be (null), or made */
  const [made, setMade] = useState<Made | null | undefined>(undefined);
  /** the phone said it could share the picture, then didn't */
  const [unshared, setUnshared] = useState(false);
  const [at, setAt] = useState(0);
  /** 开口说: the words somebody put to a line at the end */
  const [words, setWords] = useState<Record<number, string>>({});
  const [asking, setAsking] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const turn = useRef(0);
  if (!lines.length) return null;

  const make = async (i: number) => {
    const mine = ++turn.current;
    const line = lines[i];
    const text = line.text || (words[i] ?? "").trim();
    setOpen(true);
    setAt(i);
    setMade(undefined);
    setUnshared(false);
    setAsking(!text);
    if (!text) return;
    const d = new Date();
    const names = v.winners?.length ? joined(v.winners.map((p) => who(p).name), lang) : "";
    const p: Poster = {
      lang,
      prompt: zh ? line.prompt.zh : line.prompt.en,
      line: text,
      gloss: line.gloss,
      by: { name: who(line.by).name, color: who(line.by).color, mark: line.sweep ? (zh ? `${line.votes} 票，全票通过` : `All ${line.votes} votes`) : zh ? `${line.of} 个人里 ${line.votes} 个投了它` : `${line.votes} of ${line.of} voted for it` },
      sweep: line.sweep,
      king: names ? { name: names, score: zh ? `${v.scores[v.winners![0]] ?? 0} 分` : `${v.scores[v.winners![0]] ?? 0} points` } : null,
      day: `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`,
      side: (i % 2) as 0 | 1,
    };
    try {
      const { paintPoster, pictureOf } = await import("./poster");
      const blob = await pictureOf(await paintPoster(p));
      const url = await dataUrlOf(blob);
      if (turn.current !== mine) return;
      const two = (n: number) => String(n).padStart(2, "0");
      setMade({ file: new File([blob], `changle-punchline-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.jpg`, { type: "image/jpeg" }), url });
      sfx.shutter();
      haptic(12);
    } catch {
      if (turn.current === mine) setMade(null);
    }
  };

  const shareable = !!made && !unshared && canShareFile(made.file);
  const weChat = inWeChat();
  const share = async () => {
    if (!made) return;
    const how = await shareFile(made.file);
    if (how === "sent") trackShare("punchline");
    if (how === "refused") setUnshared(true);
  };
  const hold = zh ? "长按图片，保存或者发给朋友" : "Press and hold the picture to save it or send it";
  const hint = !made ? null : weChat || unshared ? hold : byFinger() ? (zh ? "长按图片也能保存" : "You can also press and hold it to save") : null;

  return (
    <>
      <button type="button" className="pn-go is-keep" onClick={() => void make(0)}>
        <img src={art("thumb", "punchline")} alt="" width={30} height={30} draggable={false} />
        <span>{zh ? "存海报" : "Poster"}</span>
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        lang={lang}
        gel={GAME_BY_ID.punchline.gel}
        title={zh ? "今晚最佳神回复" : "Line of the night"}
        footer={
          asking ? (
            <Button size="lg" block onClick={() => (words[at]?.trim() ? void make(at) : field.current?.focus())}>
              {zh ? "做成海报" : "Make the poster"}
            </Button>
          ) : made && !weChat ? (
            <Button size="lg" block icon={shareable ? Share : Download} onClick={() => (shareable ? void share() : (saveFile(made.file), trackShare("punchline")))}>
              {shareable ? (zh ? "发给朋友" : "Send it") : zh ? "保存图片" : "Save the picture"}
            </Button>
          ) : undefined
        }
      >
        <div className={`pn-poster ${made ? "is-made" : ""}`}>
          {asking ? (
            <form
              className="pn-recall"
              onSubmit={(e) => {
                e.preventDefault();
                if (words[at]?.trim()) void make(at);
              }}
            >
              <Line as="span" text={zh ? lines[at].prompt.zh : lines[at].prompt.en} />
              <label htmlFor="pn-recall">{zh ? `${who(lines[at].by).name}那句是怎么说的？` : `What did ${who(lines[at].by).name} say?`}</label>
              <textarea
                id="pn-recall"
                ref={field}
                rows={2}
                maxLength={80}
                enterKeyHint="done"
                autoCorrect="off"
                spellCheck={false}
                placeholder={zh ? "记得多少写多少" : "As close as you remember"}
                value={words[at] ?? ""}
                onChange={(e) => {
                  const text = e.target.value.replace(/\n/g, " ");
                  setWords((w) => ({ ...w, [at]: text }));
                }}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" || e.nativeEvent.isComposing || e.keyCode === 229) return;
                  e.preventDefault();
                  if (words[at]?.trim()) void make(at);
                }}
              />
            </form>
          ) : made === null ? (
            <p className="hint">{zh ? "这台手机画不出海报，截个屏也行。" : "This phone couldn't draw the poster. A screenshot works too."}</p>
          ) : (
            <>
              {/* (its own shape from the start, so nothing jumps when the picture arrives) */}
              <div className="pn-poster-frame">{made ? <img key={made.url} src={made.url} alt={zh ? "今晚最佳神回复的海报" : "Tonight's best line, as a poster"} width={1080} height={1440} /> : <span role="status">{zh ? "正在画…" : "Drawing it…"}</span>}</div>
              <div className="pn-poster-foot">
                {lines.length > 1 && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => void make((at + 1) % lines.length)}>
                    <RefreshCw size={16} aria-hidden="true" />
                    {zh ? `换一句（${at + 1}/${lines.length}）` : `Another line (${at + 1}/${lines.length})`}
                  </button>
                )}
                {hint && <p className={`hint ${weChat || unshared ? "is-loud" : ""}`}>{hint}</p>}
              </div>
            </>
          )}
        </div>
      </Sheet>
    </>
  );
}
