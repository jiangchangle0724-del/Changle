/**
 * 木头人蹦迪 · the end (Dec 21): who it was, who kept stillest and who couldn't, and the night's four
 * frozen moments (人生四格) in a wooden frame to keep or send (the picture itself: stripPoster.ts).
 */
import { Download, Share2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { track } from "../../lib/track";
import { useStore } from "../../store";
import { Button } from "../../ui/Button";
import { poseName } from "./poses";
import { holdAwards, bestShots, type Fallen, type Shot } from "./shots";

function Photo({ shot }: { shot: Shot }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { lang } = useStore();
  const zh = lang === "zh";
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = c.height = 240;
    c.getContext("2d")!.drawImage(shot.picture, 0, 0, 240, 240);
  }, [shot]);
  return (
    <figure className="fz-photo">
      <canvas ref={ref} role="img" aria-label={zh ? `第 ${shot.round} 轮定住的样子` : `Round ${shot.round}, frozen`} />
      <figcaption>{shot.moved.length ? (zh ? `${shot.moved.join("、")} 动了` : `${shot.moved.join(", ")} moved`) : shot.pose >= 0 ? poseName(shot.pose, zh) : zh ? `第 ${shot.round} 轮` : `Round ${shot.round}`}</figcaption>
    </figure>
  );
}

export function FreezeEnd({ winner, people, rounds, shots, mode, net = false, film, children }: { winner: string | null; people: Fallen[]; rounds: number; shots: Shot[]; mode: "out" | "drink"; net?: boolean; /** the button for the film of it (film/Keep.tsx) */ film?: ReactNode; /** what comes after the photos */ children?: ReactNode }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const four = useMemo(() => bestShots(shots), [shots]);
  const a = holdAwards(people, mode, winner);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const canShare = typeof navigator !== "undefined" && !!navigator.share;
  const names = (list: string[]) => (list.length > 3 ? `${list.slice(0, 3).join(zh ? "、" : ", ")}${zh ? ` 等 ${list.length} 人` : ` +${list.length - 3}`}` : list.join(zh ? "、" : ", "));
  const save = async () => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const { shareStrip } = await import("./stripPoster");
      if (await shareStrip({ shots: four, winner, stillest: a.stillest, fidgets: a.fidgets, rounds, mode, lang })) track("share", "freeze", net ? "net" : "one");
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="fz-end">
      <p className="fz-end-title">{winner ? (zh ? `最后的木头人：${winner}` : `Last one standing: ${winner}`) : zh ? `${rounds} 轮，都是好木头` : `${rounds} rounds, all good wood`}</p>
      <p className="fz-end-line">
        {[
          !winner && a.stillest.length ? (zh ? `最稳：${names(a.stillest)}` : `Stillest: ${names(a.stillest)}`) : "",
          a.fidgets.length ? (mode === "out" ? (zh ? `第一个倒：${names(a.fidgets)}` : `First down: ${names(a.fidgets)}`) : zh ? `最坐不住：${names(a.fidgets)}，倒了 ${a.times} 次` : `Fidget: ${names(a.fidgets)}, down ${a.times}×`) : "",
        ]
          .filter(Boolean)
          .join(zh ? "　" : " · ")}
      </p>
      {four.length > 0 && (
        <div className="fz-strip">
          {four.map((s) => (
            <Photo key={s.round} shot={s} />
          ))}
        </div>
      )}
      {(film || four.length > 0) && (
        <div className="fz-keep">
          {film}
          {four.length > 0 && (
            <Button tone="quiet" icon={canShare ? Share2 : Download} busy={busy} onClick={save}>
              {four.length === 4 ? (zh ? "存下这四格" : "Keep these four") : zh ? "存下照片" : "Keep the photos"}
            </Button>
          )}
        </div>
      )}
      {failed && (
        <p className="hint fz-center" role="status">
          {zh ? "没存成，再点一次" : "That didn't work. Try again"}
        </p>
      )}
      {children}
    </div>
  );
}
