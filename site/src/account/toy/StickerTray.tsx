import { Shirt } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Lang } from "../../i18n";
import { go } from "../../router";
import { TOY_MOVES, type MoveId, type Toy } from "../../shared/toy";
import { Button } from "../../ui/Button";
import { glOf } from "../../party/dj/robot3d";
import { MOVE } from "./moves";

/** the ones for a chat, the ones people reach for first in front (standing still says nothing) */
const ORDER: readonly MoveId[] = ["wave", "laugh", "cheers", "heart", "cry", "angry", "shy", "cheer", "think", "sleep", "photo", "tea", "dance", "bless", "sing", "kungfu", "sword", "flip", "spin", "disco", "robot", "twist", "dj", "zombie"];
const LIST = [...ORDER, ...TOY_MOVES.filter((m) => m !== "idle" && !ORDER.includes(m))];

/** Your own toy in every move, to send with one tap. */
export function StickerTray({ toy, lang, onPick }: { toy?: Toy; lang: Lang; onPick: (m: MoveId) => void }) {
  const zh = lang === "zh";
  const [pics, setPics] = useState<HTMLCanvasElement[] | null>(null);
  const none = !toy || glOf() === "none";
  useEffect(() => {
    if (!toy || none) return;
    let off = false;
    const px = Math.round(84 * Math.min(3, Math.max(2, window.devicePixelRatio || 1)));
    void import("./studio")
      .then((s) => s.everyMove(toy, LIST, px))
      .then(
        (p) => !off && setPics(p),
        () => {},
      );
    return () => {
      off = true;
    };
  }, [toy, none]);
  if (!toy)
    return (
      <div className="tray is-empty">
        <p>{zh ? "捏一个公仔，它的动作就是你的表情" : "Make a Mini, and its moves are your stickers"}</p>
        <Button size="sm" icon={Shirt} onClick={() => go({ kind: "toy" })}>
          {zh ? "捏一个" : "Make mine"}
        </Button>
      </div>
    );
  return (
    <div className="tray" role="group" aria-label={zh ? "公仔表情" : "Mini stickers"}>
      {LIST.map((m, i) => (
        <button key={m} type="button" className="tray-pick" aria-label={zh ? `发送${MOVE[m].zh}` : `Send ${MOVE[m].en}`} onClick={() => onPick(m)}>
          {!none && <Pic c={pics?.[i]} />}
          <span>{MOVE[m][lang]}</span>
        </button>
      ))}
    </div>
  );
}

function Pic({ c }: { c?: HTMLCanvasElement }) {
  const box = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (c) box.current!.replaceChildren(c);
  }, [c]);
  return <span ref={box} className={`toy-pic${c ? "" : " is-waiting"}`} aria-hidden="true" />;
}
