import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Pack } from "../../data/superlatives";
import { GAME_BY_ID } from "../../games/registry";
import { Choice } from "../../games/Setup";
import { usePenaltyText, useStore } from "../../store";
import { Sheet } from "../../ui/Sheet";
import { Packs } from "./Packs";
import { modeName, modeNote, type Mode } from "./Rules";

/** what a night can be set to while it is under way: its packs of titles, and how the table chooses */
export type Taste = { packs: Pack[]; mode: Mode };
/** how many more awards the end of a night offers */
const MORE = [5, 8, 12];

export const samePacks = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((p) => b.includes(p));

type RetuneProps = { open: boolean; now: Taste; modes: readonly Mode[]; net?: boolean; family: boolean; /** when it takes over */ when?: string; more?: (to: Taste, n: number) => void; onDone: (to: Taste) => void; onClose: () => void; /** under the packs: the way to titles about the people here (Ours.tsx); `leave` puts this sheet away first, with what was picked on it */ ours?: (leave: () => void) => ReactNode; children?: ReactNode };

/**
 * Other packs, or another way to play, with the night under way (Steve, 2026-12-22: 没有办法在中途或者结束后换题型),
 * or before a few more awards at its end (`more`). What is picked is handed over once, as the sheet goes: the
 * title behind it changes once, not at every tap, and is read out once.
 */
export function Retune(props: RetuneProps) {
  // (a night that never asks for it never has it on the page)
  const asked = useRef(false);
  if (props.open) asked.current = true;
  return asked.current ? <TasteSheet {...props} /> : null;
}

function TasteSheet({ open, now, modes, net = false, family, when, more, onDone, onClose, ours, children }: RetuneProps) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const pen = usePenaltyText();
  const [to, setTo] = useState(now);
  const [n, setN] = useState(MORE[0]);
  useLayoutEffect(() => {
    if (open) setTo(now);
    // (what is on as it opens; the table goes on behind it)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const leave = () => (more ? onClose() : onDone(to));
  return (
    <Sheet
      open={open}
      onClose={leave}
      lang={lang}
      gel={GAME_BY_ID.superlatives.gel}
      title={more ? (zh ? "再来几个奖" : "More awards") : zh ? "换题库、换玩法" : "Switch it up"}
      footer={
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => (more ? more(to, n) : leave())}>
          {more ? (zh ? `再来 ${n} 个奖` : `${n} more awards`) : zh ? "好了" : "Done"}
        </button>
      }
    >
      <div className="game-setup-body">
        {when && <p className="set-note">{when}</p>}
        <Packs family={family} picked={to.packs} onChange={(packs) => setTo((x) => ({ ...x, packs }))} />
        {ours?.(leave)}
        {more && <Choice label={zh ? "几个奖" : "How many"} value={n} onPick={setN} options={MORE.map((k) => ({ value: k, label: k }))} />}
        <Choice label={zh ? "怎么评" : "How to choose"} value={to.mode} onPick={(mode) => setTo((x) => ({ ...x, mode }))} note={modeNote(to.mode, zh, pen.isCustom, net)} options={modes.map((m) => ({ value: m, label: modeName(m, zh) }))} />
        {children}
      </div>
    </Sheet>
  );
}
