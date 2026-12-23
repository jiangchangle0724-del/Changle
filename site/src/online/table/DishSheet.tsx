import { useRef, type ReactNode } from "react";
import { Sheet } from "../../components/Sheet";
import { HOW } from "../../games/how";
import type { GameMeta } from "../../games/registry";
import { FRAMES } from "../../games/rules/frames";
import { RuleStrip } from "../../games/rules/RuleStrip";
import { Landing } from "../../home/GameSheet";
import { ONLINE_MIN, type SeatView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { Sitter } from "./Sitter";

/**
 * A game's card at the table, the one its dish and its tile open for everybody: how it goes, in the three
 * pictures its card on the home page has (or in its two lines), who would like it, and then the one button
 * (`children`). Nothing is picked by looking (Steve, 2026-12-22: 「点一下任何游戏都会先弹出游戏描述，然后再可以选定」).
 */
export default function DishSheet({ game, onClose, played, fans, children }: { game: GameMeta | null; onClose: () => void; /** it has been played tonight */ played: boolean; /** who would like it, by name */ fans: { seat: SeatView; name: string }[]; children: ReactNode }) {
  const { tr, lang, ui, family } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  // (it keeps its picture and its name while it slides away)
  const last = useRef(game);
  if (game) last.current = game;
  const g = last.current;
  if (!g) return null;
  const frames = FRAMES[g.id];
  const how = (family && HOW[g.id].family) || (custom && HOW[g.id].custom) || HOW[g.id].how;
  const min = ONLINE_MIN[g.id];
  return (
    <Sheet
      open={!!game}
      onClose={onClose}
      gel={g.gel}
      art={<Landing key={g.id} id={g.id} />}
      title={
        <span className="game-card-names">
          <span>{tr(g.name)}</span>
          <small lang={zh ? "en" : "zh-CN"}>{zh ? g.name.en : g.name.zh}</small>
          <small className="dish-facts">
            <span>{min === g.maxPlayers ? ui("playersExactly", { n: min }) : ui("playersRange", { min, max: g.maxPlayers })}</span>
            <span>{zh ? `${g.minutes} 分钟` : `${g.minutes} min`}</span>
            {played && <span>{zh ? "今晚玩过" : "Played tonight"}</span>}
          </small>
        </span>
      }
    >
      <div className="dish-card" style={{ ["--gel" as string]: g.gel }}>
        {frames && <RuleStrip id={g.id} frames={frames} gel={g.gel} />}
        <p className={frames ? "hint" : "game-card-how"}>{tr(how)}</p>
        {fans.length > 0 && (
          <p className="dish-fans">
            {fans.slice(0, 5).map((f) => (
              <Sitter key={f.seat.id} seat={f.seat} />
            ))}
            <span>
              {zh
                ? `${fans.map((f) => f.name).slice(0, 3).join("、")}${fans.length > 3 ? ` 等 ${fans.length} 人` : ""}想玩`
                : `${fans.map((f) => f.name).slice(0, 3).join(", ")}${fans.length > 3 ? ` and ${fans.length - 3} more` : ""} want${fans.length === 1 && fans[0].name !== "You" ? "s" : ""} this`}
            </span>
          </p>
        )}
        <div className="dish-do">{children}</div>
      </div>
    </Sheet>
  );
}
