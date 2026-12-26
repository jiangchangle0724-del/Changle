import { Flag, Flame, RotateCcw, SlidersHorizontal, Undo2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Sheet } from "../components/Sheet";
import type { Heat } from "../data/truthDare";
import { useStore } from "../store";
import { Button } from "../ui";
import { GAME_BY_ID } from "./registry";
import "./GameShell.css";
import "./TruthDare.css";

/**
 * What else this game is set to, in a line above the button, and the sheet behind it: who is at the
 * table, the table's own cards (how hot it is has keys of its own on top, HeatBar). The same line and
 * the same sheet as in every other game (GameShell's `setup`), one phone or online; here the line keeps
 * its place while someone is up (`away`), so the table never moves.
 */
export function TruthSetup({ says, away, children }: { says: (string | false | undefined)[]; away: boolean; children: ReactNode }) {
  const zh = useStore().lang === "zh";
  const [open, setOpen] = useState(false);
  // the game went on with the sheet still up (online, somebody else's spin): it goes too
  useEffect(() => {
    if (away) setOpen(false);
  }, [away]);
  // (with 加题 or 这桌的人 open over it, Esc is theirs)
  const shut = () => {
    if (!document.querySelector("dialog[open]")) setOpen(false);
  };
  return (
    <>
      <button type="button" className="game-setup td-setup" aria-haspopup="dialog" inert={away || undefined} onClick={() => setOpen(true)}>
        <SlidersHorizontal aria-hidden="true" />
        <span className="game-setup-says">{says.filter(Boolean).join(" · ")}</span>
        <span className="game-setup-change">{zh ? "换" : "Change"}</span>
      </button>
      <Sheet open={open} onClose={shut} title={zh ? "这局怎么玩" : "This game"} gel={GAME_BY_ID.truth?.gel}>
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

/** 结束: how it went, and what next (TruthFinale). Online only the host has it; nothing is lost, there's a way back. */
export function EndButton({ away, onEnd }: { away: boolean; onEnd: () => void }) {
  const zh = useStore().lang === "zh";
  return (
    <button type="button" className="td-end" inert={away || undefined} onClick={onEnd} aria-label={zh ? "结束，看结算" : "End the game and see how it went"}>
      <Flag aria-hidden="true" />
      {zh ? "结束" : "End"}
    </button>
  );
}

/** ...and from the scoreboard: on with the same game, or a new one. */
export function EndChoice({ onBack, onAgain }: { onBack: () => void; onAgain: () => void }) {
  const zh = useStore().lang === "zh";
  return (
    <>
      <Button tone="quiet" size="lg" icon={Undo2} onClick={onBack}>
        {zh ? "接着玩" : "Keep playing"}
      </Button>
      <Button size="lg" icon={RotateCcw} onClick={onAgain}>
        {zh ? "再来一局" : "Play again"}
      </Button>
    </>
  );
}

const HEATS: Heat[] = [1, 2, 3];

/** Whom a heat is for, in a few words (the line under the table says it for a moment after a change). */
export const heatNote = (h: Heat, zh: boolean) =>
  h === 1 ? (zh ? "温和：谁都能玩，不尴尬" : "Mild: easy, for everyone") : h === 2 ? (zh ? "辣：大胆一点，熟人局" : "Spicy: braver, for good friends") : zh ? "特辣：只给成年人，更狠" : "Extreme: adults only, much bolder";

/**
 * How far the cards go, over the table where nobody looks past it (Steve, 2026-12-25: in the line by the
 * button it was too easy to miss): three big keys with one, two and three flames, one tap and the whole
 * room changes its light. Whoever can't change it (online, everyone but the host: no `onPick`) sees what
 * it's at and nothing that looks like a key. It steps back while somebody is up, and keeps its place.
 */
export function HeatBar({ heat, away, onPick }: { heat: Heat; away: boolean; onPick?: (h: Heat) => void }) {
  const { ui, lang } = useStore();
  const zh = lang === "zh";
  const flames = (h: Heat) => (
    <span className="td-heat-flames" aria-hidden="true">
      {HEATS.slice(0, h).map((i) => (
        <Flame key={i} />
      ))}
    </span>
  );
  if (!onPick)
    return (
      <p className="td-heat is-said" data-heat={heat} data-away={away || undefined} aria-label={`${ui("heat")}: ${heatName(heat, zh)}`}>
        {flames(heat)}
        <b>{heatName(heat, zh)}</b>
        <small>{zh ? "桌主能换" : "The host can change it"}</small>
      </p>
    );
  return (
    <div className="td-heat" data-heat={heat} data-away={away || undefined} role="group" aria-label={ui("heat")} inert={away || undefined}>
      <span className="td-heat-thumb" aria-hidden="true" />
      {HEATS.map((h) => (
        <button key={h} type="button" aria-pressed={h === heat} onClick={() => h !== heat && onPick(h)}>
          {flames(h)}
          {heatName(h, zh)}
        </button>
      ))}
    </div>
  );
}

/** For a moment after the heat has changed (online, on every phone), whom it's for. */
export function useTurned(heat: Heat) {
  const [turned, setTurned] = useState(false);
  const was = useRef(heat);
  useEffect(() => {
    if (was.current === heat) return;
    was.current = heat;
    setTurned(true);
    const t = setTimeout(() => setTurned(false), 2600);
    return () => clearTimeout(t);
  }, [heat]);
  return turned;
}

const GROWN = "changle.truth.grown";
const grown = () => {
  try {
    return localStorage.getItem(GROWN) === "1";
  } catch {
    return false;
  }
};

/**
 * 特辣 asks about sex and has people kiss: the first time on this phone, whoever turns it up says that
 * everyone at the table is an adult (19 in B.C.), and reads that anyone may say no. Give it to whatever
 * changes the heat, and put `gate` on the page.
 */
export function useGrownUps(onPick: (h: Heat) => void) {
  const zh = useStore().lang === "zh";
  const [asking, setAsking] = useState(false);
  const pick = (h: Heat) => (h === 3 && !grown() ? setAsking(true) : onPick(h));
  const gate = (
    <Sheet open={asking} onClose={() => setAsking(false)} title={zh ? "特辣只给成年人" : "Extreme is for adults only"} gel="var(--stop)">
      <ul className="td-grown">
        <li>{zh ? "会问床上的事，会亲、会咬、会坐到腿上。" : "It asks about sex. There is kissing, biting and sitting on laps."}</li>
        <li>{zh ? "谁都能说不。被点到的人说不，就换下一个，TA 不罚。" : "Anyone can say no. Then it moves to the next person, and whoever said no takes no penalty."}</li>
        <li>{zh ? "有人不想玩这么大？在「底线」里给 TA 关掉。" : "Does someone want less? Turn it off for them under limits."}</li>
      </ul>
      <div className="game-setup-done td-grown-done">
        <Button tone="quiet" size="lg" onClick={() => setAsking(false)}>
          {zh ? "先不玩" : "Not now"}
        </Button>
        <Button
          tone="danger"
          size="lg"
          onClick={() => {
            try {
              localStorage.setItem(GROWN, "1");
            } catch {
              // a phone that keeps nothing is asked again next time
            }
            setAsking(false);
            onPick(3);
          }}
        >
          {zh ? "都满 19 岁，来" : "We're all 19 or older"}
        </Button>
      </div>
    </Sheet>
  );
  return { pick, gate };
}

export const heatName = (h: Heat, zh: boolean) => (h === 1 ? (zh ? "温和" : "Mild") : h === 2 ? (zh ? "辣" : "Spicy") : zh ? "特辣" : "Extreme");
