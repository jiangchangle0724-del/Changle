import { SlidersHorizontal, Trophy } from "lucide-react";
import { useState, type ReactNode } from "react";
import { FAMILY_ALL, isFamily, isHot, MILD, type Way } from "../../data/prompts";
import { CatTiles, FestToggle, hotSays, HotNote, PromptsRecap, toggled } from "../../games/PromptCard";
import type { One } from "../../games/PromptPeople";
import { Ways } from "../../games/Setup";
import { WAY_TOY, wayName } from "../../games/WayTabs";
import { afterTap, Tick } from "../../lib/tick";
import type { T } from "../../i18n";
import type { PromptsView } from "../../shared/protocol";
import { asFingers } from "../../shared/prompts";
import { WHO_PLAYERS } from "../../shared/whodid";
import { usePenaltyText, useStore } from "../../store";
import { Button, Sheet } from "../../ui";
import { useRoom } from "../RoomContext";

/**
 * The line over 我从来没有's card online: how this table plays, and 这局小结. For the host the line opens the sheet
 * where it's changed: which of the three ways, which cards, and whatever else that way has to set (`children`).
 */
export function PromptsTop({ v, people, setup: [setup, setSetup], own, onWrite, children }: { v: PromptsView; people: One[]; /** whether that sheet is open */ setup: [boolean, (on: boolean) => void]; /** the table's own cards so far, and the way to write one (not in 谁干的, where everyone hands in theirs) */ own?: number; onWrite?: () => void; children?: ReactNode }) {
  const { isHost, g } = useRoom();
  const { lang } = useStore();
  const pen = usePenaltyText();
  const zh = lang === "zh";
  const [recap, setRecap] = useState(false);
  const packs = v.packs?.length ? v.packs : MILD;
  const family = isFamily(packs);
  const fingers = asFingers(v.fingers);
  const way: Way = v.hunt ? "who" : v.mode;
  const line = (drink: T, custom: T, fold: T) => (family ? fold[lang] : pen.line(drink, custom));
  const says = [
    wayName(way, lang),
    family ? (zh ? "全家版" : "Family") : hotSays(packs, lang) || (packs.length === MILD.length && (zh ? "不带辣" : "Nothing spicy")),
    packs.length < (family ? FAMILY_ALL : MILD).length && !isHot(packs) && (zh ? `${packs.length} 类题` : `${packs.length} categor${packs.length > 1 ? "ies" : "y"}`),
    way !== "who" && fingers > 0 && (zh ? `${family ? "" : "数 "}${fingers} 根手指` : `${fingers} fingers`),
  ]
    .filter(Boolean)
    .join(" · ");
  const few = people.length < WHO_PLAYERS;
  return (
    <div className="pdn-top">
      {isHost ? (
        <button type="button" className="game-setup" aria-haspopup="dialog" onClick={() => afterTap(() => setSetup(true))}>
          <SlidersHorizontal aria-hidden="true" />
          <span className="game-setup-says">{says}</span>
          <span className="game-setup-change">{zh ? "换" : "Change"}</span>
          <Tick />
        </button>
      ) : (
        <p className="pdn-says">{says}</p>
      )}
      <button type="button" className="pd-undo" onClick={() => afterTap(() => setRecap(true))} aria-label={zh ? "这局小结" : "This game so far"}>
        <Trophy size={20} aria-hidden="true" />
        <Tick />
      </button>

      <Sheet open={setup && isHost} onClose={() => setSetup(false)} lang={lang} title={zh ? "这局怎么玩" : "This game"} gel="var(--gel-mint)" footer={<Button tone="primary" size="lg" block onClick={() => setSetup(false)}>{zh ? "好了" : "Done"}</Button>}>
        <div className="game-setup-body">
          <Ways<Way>
            label={zh ? "玩法" : "Way to play"}
            value={way}
            onPick={(m) => g("mode", { mode: m })}
            options={[
              {
                value: "never",
                toy: WAY_TOY.never,
                label: wayName("never", lang),
                note: line({ zh: "每人偷偷选，做过的喝", en: "Everyone answers in secret. Whoever has, drinks" }, { zh: "每人偷偷选，做过的受罚", en: "Everyone answers in secret. Whoever has takes the penalty" }, { zh: "每人偷偷选，做过的弯一根手指", en: "Everyone answers in secret. Whoever has folds a finger" }),
              },
              {
                value: "likely",
                toy: WAY_TOY.likely,
                label: wayName("likely", lang),
                note: line({ zh: "每人偷偷点一个，票最多的喝", en: "Everyone secretly picks someone. The most votes drinks" }, { zh: "每人偷偷点一个，票最多的受罚", en: "Everyone secretly picks someone. The most votes takes the penalty" }, { zh: "每人偷偷点一个，票最多的弯一根", en: "Everyone secretly picks someone. The most votes folds a finger" }),
              },
              {
                value: "who",
                toy: WAY_TOY.who,
                label: wayName("who", lang),
                note: few ? (zh ? "要三个人" : "Needs three players") : zh ? "每人交一件真干过的事，大家猜是谁" : "Everyone hands in something they've really done. Guess whose it is",
                off: few,
              },
            ]}
          />
          <section className="set-item">
            <h3 className="set-label">{way === "who" ? (zh ? "翻哪些题来挑" : "Cards to look through") : zh ? "抽哪些题" : "Which cards"}</h3>
            <CatTiles packs={packs} onToggle={(c) => g("packs", { packs: toggled(packs, c) })} own={own} onWrite={way === "who" ? undefined : onWrite} />
            <HotNote packs={packs} />
            {family && <p className="set-note">{zh ? "全家版：不喝酒，也没有大人的题" : "The family edition: no drinks, nothing for adults only"}</p>}
          </section>
          {v.fest && <FestToggle fest={v.fest} on={v.festive !== false} onChange={(on) => g("festive", { on })} />}
          {way !== "who" && children}
        </div>
      </Sheet>
      <Sheet open={recap} onClose={() => setRecap(false)} lang={lang} title={zh ? "这局小结" : "This game so far"}>
        <PromptsRecap lang={lang} people={people} tally={v.tally ?? {}} />
      </Sheet>
    </div>
  );
}
