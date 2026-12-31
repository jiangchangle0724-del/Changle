import { Crown } from "lucide-react";
import { lazy, Suspense, useEffect, useRef } from "react";
import { More } from "../../games/Setup";
import { art } from "../../lib/art";
import { Tick } from "../../lib/tick";
import type { Made } from "../../shared/engine/games/superlatives";
import { piece } from "./art";
import type { Star } from "./night/Cast";
import type { OursAi } from "./oursAi";
import "./ours.css";

export const TITLE = { zh: "AI 写你们的奖", en: "Awards about you" };

/** The way to it, in the settings and in the middle of the night (`waiting`: how many of them are still to come). */
export function OursRow({ ai, zh, waiting, onOpen }: { ai: OursAi; zh: boolean; waiting: number; onOpen: () => void }) {
  if (!ai.on) return null;
  return (
    <div className="set-list">
      <More
        icon={<img className="ours-toy" src={art("thumb", "oracle")} alt="" width={288} height={288} draggable={false} />}
        label={zh ? "AI 写你们的奖" : "Awards about you"}
        note={
          ai.members ? (
            <span className="ours-members">
              <Crown aria-hidden="true" />
              {zh ? "会员专用，照着你们每个人写" : "For members: written about each of you"}
            </span>
          ) : zh ? (
            "每人说一句，今晚的奖就写你们"
          ) : (
            "Say a line about each of you. The awards are about that"
          )
        }
        count={waiting}
        onOpen={onOpen}
      />
    </div>
  );
}

/** The same on the front page, for whoever has it: how many are written, or the way to them. */
export function OursPill({ ai, zh, waiting, onOpen }: { ai: OursAi; zh: boolean; waiting: number; onOpen: () => void }) {
  if (!waiting && (!ai.on || ai.members)) return null;
  return (
    <button type="button" className={`ours-pill ${waiting ? "is-full" : ""}`} aria-haspopup="dialog" onClick={onOpen}>
      <img src={waiting ? piece("seal") : art("thumb", "oracle")} alt="" width={28} height={28} draggable={false} />
      {waiting ? (zh ? `${waiting} 个写你们的奖，封好了` : `${waiting} awards about you, sealed`) : TITLE[zh ? "zh" : "en"]}
      <Tick />
    </button>
  );
}

export type OursProps = {
  open: boolean;
  onClose: () => void;
  ai: OursAi;
  people: Star[];
  zh: boolean;
  family: boolean;
  /** 辣 or 特辣 is in play: bolder ones */
  spicy: boolean;
  /** They are written, `spoken` people were spoken of. The night takes them in; how many awards it has now, if that is more than before. */
  onTitles: (made: Made[], spoken: number) => number | undefined;
  /** straight on to the show, from the end of it */
  go?: () => void;
};

const load = () => import("./Interview");
const Interview = lazy(load);

/** Fetched once there is an AI to ask; on the page from the first time it is asked for. */
export function OursSheet(props: OursProps) {
  const asked = useRef(false);
  if (props.open) asked.current = true;
  const { on } = props.ai;
  useEffect(() => {
    if (on) void load().catch(() => {});
  }, [on]);
  return asked.current ? (
    <Suspense fallback={null}>
      <Interview {...props} />
    </Suspense>
  ) : null;
}
