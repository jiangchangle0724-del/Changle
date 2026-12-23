import { useEffect, useRef, useState } from "react";
import { PlayerPicker } from "../components/PlayerPicker";
import { UI } from "../i18n";
import { useLit } from "../online/useLit";
import { usePenaltyText, useStore } from "../store";
import { useLocalDice, type Kept } from "./dice/local";
import { DiceRecap } from "./dice/Recap";
import type { Sip } from "./dice/useTable";
import { DrinkButton, useDice } from "./dice/useDice";
import { rulesOf } from "./dice/words";
import { GameShell, usePenalty } from "./GameShell";
import { Resume, useKeepProgress } from "./Resume";
import { Ways } from "./Setup";

/**
 * 七八九 on one phone, passed round the table: the same rules (dice/local.ts) and the same table
 * (dice/useDice.tsx) as when everyone has their own.
 */
export function Dice789({ onBack }: { onBack: () => void }) {
  return (
    <Resume<Kept> game="dice" version={2}>
      {(saved) => <DiceGame onBack={onBack} saved={saved} />}
    </Resume>
  );
}

/** the page's clock, from the wall clock the game runs on */
const at = (t: number) => performance.now() + (t - Date.now());

function DiceGame({ onBack, saved }: { onBack: () => void; saved: Kept | null }) {
  const { players, lang, tr } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const penalty = usePenalty();
  useLit(true);
  const [sip, setSip] = useState<Sip | null>(null);
  const sips = useRef(0);
  const name = (id: string) => players.find((p) => p.id === id)?.name ?? "";

  const game = useLocalDice(saved, players, custom, (p, done) => {
    setSip({ id: String(++sips.current), from: p.glass?.[0] ?? 1, to: p.glass?.[1] ?? 0, take: p.times, mine: true });
    penalty.show({ who: p.who.map(name), kind: p.kind, note: p.note && tr(p.note), much: p.much && tr(p.much), glass: p.glass, times: p.times }, () => {
      setSip(null);
      done();
    });
  });
  const { v, act, close, told } = game;
  useEffect(() => close, [close]);
  useKeepProgress<Kept>(game.kept, told.throws > 0);

  const dice = useDice({
    v,
    at,
    send: act,
    name,
    custom,
    mine: true,
    many: players.length,
    sip,
    picker: (pick) => <PlayerPicker players={players} exclude={[v.turn]} onPick={(p) => pick(p.id)} />,
  });

  const full = v.full !== false;
  const setup =
    told.throws === 0
      ? {
          says: [full ? (zh ? "全套规矩" : "All the rules") : zh ? "只玩七八九" : "Just 7, 8, 9"],
          children: (
            <Ways
              label={zh ? "规矩" : "Rules"}
              value={full ? "full" : "plain"}
              onPick={(w) => act("rules", { full: w === "full" })}
              options={[
                { value: "full", label: zh ? "全套规矩" : "All the rules", note: custom ? (zh ? "放几颗自己定，对子反转，受罚的接着掷" : "Add as many as you like, pairs reverse, whoever took it throws again") : zh ? "倒多少自己定，对子反转，喝了的接着掷" : "Pour as much as you like, pairs reverse, whoever drank throws again" },
                { value: "plain", label: zh ? "只玩七八九" : "Just 7, 8, 9", note: custom ? (zh ? "掷到 7 放一颗，掷完就传给下一个" : "A 7 adds one, and the dice always move on") : zh ? "掷到 7 加一点，掷完就传给下一个" : "A 7 pours a little, and the dice always move on" },
              ]}
            />
          ),
        }
      : undefined;

  return (
    <GameShell
      title={UI.gameDice}
      rules={rulesOf(custom, full).map((r) => (
        <p key={r.en}>{tr(r)}</p>
      ))}
      onBack={onBack}
      penalty={penalty.call}
      onPenaltyDone={penalty.done}
      roster={{ turn: v.turn }}
      actions={dice.actions}
      setup={setup}
      recap={<DiceRecap told={told} name={name} custom={custom} />}
      scene={!!sip}
      drink={sip && !custom ? <DrinkButton table={dice.table} drunk={dice.drunk} onDone={penalty.done} /> : undefined}
      bleed
    >
      {dice.body}
    </GameShell>
  );
}
