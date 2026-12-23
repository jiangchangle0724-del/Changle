import { Sheet } from "../../components/Sheet";
import { HOW } from "../../games/how";
import type { GameMeta } from "../../games/registry";
import { FRAMES } from "../../games/rules/frames";
import { RuleStrip } from "../../games/rules/RuleStrip";
import { usePenaltyText, useStore } from "../../store";
import { Art } from "../../ui/Art";

/** 怎么玩: the dish at the front, in the three pictures its card on the home page has (or in its two lines). */
export default function HowSheet({ open, onClose, game: g }: { open: boolean; onClose: () => void; game: GameMeta }) {
  const { tr, lang, family } = useStore();
  const custom = usePenaltyText().isCustom;
  const frames = FRAMES[g.id];
  const how = (family && HOW[g.id].family) || (custom && HOW[g.id].custom) || HOW[g.id].how;
  return (
    <Sheet
      open={open}
      onClose={onClose}
      gel={g.gel}
      art={
        <div className="game-card-art" aria-hidden="true">
          <Art name={g.id} set="hero" eager />
        </div>
      }
      title={
        <span className="game-card-names">
          <span>{tr(g.name)}</span>
          <small lang={lang === "zh" ? "en" : "zh-CN"}>{lang === "zh" ? g.name.en : g.name.zh}</small>
        </span>
      }
    >
      <div className="lobby-how-sheet" style={{ ["--gel" as string]: g.gel }}>
        {frames && <RuleStrip id={g.id} frames={frames} gel={g.gel} />}
        <p className={frames ? "hint" : "game-card-how"}>{tr(how)}</p>
      </div>
    </Sheet>
  );
}
