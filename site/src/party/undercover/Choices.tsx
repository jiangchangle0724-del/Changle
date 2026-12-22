import { SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { Stepper, Toggle } from "../../games/Setup";
import { Sheet } from "../../ui/Sheet";
import "../../games/GameShell.css";

/** What can be chosen before the words are dealt, on one phone and online. */
export type Chosen = { people: number; uc: number; blank: boolean; adult: boolean };

/** All of it in a line: 7 人，2 个卧底 · 加一个白板 · 成人档 */
export function saysOf({ people, uc, blank, adult }: Chosen, zh: boolean): (string | false)[] {
  return [zh ? `${people} 人，${uc} 个卧底` : `${people} players, ${uc} undercover${uc > 1 ? "s" : ""}`, blank && (zh ? "加一个白板" : "One blank"), adult && (zh ? "成人档" : "Adults-only words")];
}

/** The choices themselves, for the sheet. `blankFits`: enough people that a blank may take the place of one undercover. */
export function Choices({ now, max, blankFits, zh, onUc, onBlank, onAdult }: { now: Chosen; max: number; blankFits: boolean; zh: boolean; onUc: (n: number) => void; onBlank: (on: boolean) => void; onAdult: (on: boolean) => void }) {
  return (
    <>
      <Stepper label={zh ? "卧底人数" : "Undercovers"} value={now.uc} min={1} max={max} onChange={onUc} />
      <Toggle
        label={zh ? "加一个白板" : "Add a blank"}
        note={
          blankFits
            ? zh
              ? "没有词，跟卧底一伙，全靠听和演。被投出去时能猜一次平民的词，猜中就一个人赢"
              : "Gets no word and sides with the undercover: listen and bluff. Voted out, it gets one guess at the civilians' word and wins alone if it's right"
            : zh
              ? "7 个人起才能加"
              : "Needs 7 or more players"
        }
        on={now.blank}
        onChange={onBlank}
        disabled={!blankFits}
      />
      <Toggle label={zh ? "成人档" : "Adults-only words"} note={zh ? "性、约会、夜生活和喝酒，只给成年人玩" : "Sex, dating, nights out and drinking. Strictly for grown-ups"} on={now.adult} onChange={onAdult} />
    </>
  );
}

/** Online, on the host's phone: the same line and the same sheet as a game on one phone has over its buttons (GameShell `setup`). */
export function ChoicesLine({ says, lang, children }: { says: (string | false)[]; lang: "zh" | "en"; children: React.ReactNode }) {
  const zh = lang === "zh";
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="game-setup" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <SlidersHorizontal aria-hidden="true" />
        <span className="game-setup-says">{says.filter(Boolean).join(" · ")}</span>
        <span className="game-setup-change">{zh ? "换" : "Change"}</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} lang={lang} title={zh ? "这局怎么玩" : "This game"}>
        <div className="game-setup-body">{children}</div>
        <div className="game-setup-done">
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => setOpen(false)}>
            {zh ? "好了" : "Done"}
          </button>
        </div>
      </Sheet>
    </>
  );
}
