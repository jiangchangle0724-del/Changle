import { ArrowDown, CalendarCheck, Dices, ReceiptText, RotateCcw, Users } from "lucide-react";
import { useState, type CSSProperties } from "react";
import type { GameId, GameMeta } from "../games/registry";
import { reduced } from "../lib/motion";
import { useStore } from "../store";
import { SPLIT } from "../tools/Split";
import { WHEN } from "../tools/When";
import { Mascot } from "./Mascot";
import "./turntable.css";

const GROUPS = [[4, "smallGroup"], [6, "mediumGroup"], [10, "largeGroup"]] as const;

type Picks = {
  picks: GameMeta[];
  onOpen: (game: GameMeta) => void;
  onStart: (id: GameId) => void;
};

function Plate({ picks, onOpen, onStart }: Picks) {
  const { ui, tr } = useStore();
  // Keep counting past a full revolution so the fifth step never spins backwards.
  const [turn, setTurn] = useState(0);
  const [landed, setLanded] = useState(0);
  const top = landed % picks.length;
  const pick = picks[top];
  const step = 360 / picks.length;
  const another = () => {
    setTurn(turn + 1);
    if (reduced()) setLanded(turn + 1);
  };

  return (
    <>
      <div className="pick-plate">
        <ol
          className="pick-orbit"
          role="list"
          style={{ "--turn": `${turn * step}deg` } as CSSProperties}
          onTransitionEnd={(event) => {
            if (event.target === event.currentTarget) setLanded(turn);
          }}
          onTransitionCancel={() => {
            if (reduced()) setLanded(turn);
          }}
        >
          {picks.map((game, i) => (
            <li key={game.id} style={{ "--angle": `${i * step}deg` } as CSSProperties}>
              <button
                type="button"
                className={`pick-dish ui-category-${game.category}`}
                onClick={() => onOpen(game)}
                aria-label={ui("openPick", { name: tr(game.name) })}
                aria-current={game === pick}
                data-slot={(i - top + picks.length) % picks.length}
              >
                <game.icon aria-hidden="true" />
                <span>{tr(game.name)}</span>
              </button>
            </li>
          ))}
        </ol>
        <button
          type="button"
          className="ui-tile pick-start"
          aria-label={ui("startPick", { name: tr(pick.name) })}
          disabled={turn !== landed}
          onClick={() => onStart(pick.id)}
        >
          <strong>{ui("startNow")}</strong>{" "}
          <span aria-live="polite" aria-atomic="true">{tr(pick.name)}</span>
        </button>
      </div>
      <button type="button" className="pick-another" onClick={another}>
        <RotateCcw aria-hidden="true" />
        {ui("another")}
      </button>
    </>
  );
}

export default function Turntable({ count, onCount, ...props }: Picks & { count: number; onCount?: (n: number) => void }) {
  const { ui, family } = useStore();
  return (
    <section className="now" aria-labelledby="pick-hint">
      {onCount && (
        <div className="seg party-count" role="group" aria-label={ui("players")}>
          {GROUPS.map(([size, label]) => (
            <button type="button" key={size} aria-pressed={count === size} onClick={() => onCount(size)}>
              <Users size={16} aria-hidden="true" />
              {ui(label)}
            </button>
          ))}
        </div>
      )}
      <div className="turntable">
        {/* Changing the group or family setting also cancels a turn in progress. */}
        <Plate key={`${count}-${family}`} {...props} />
        <Mascot />
      </div>
      <p className="hint" id="pick-hint">{ui("fivePicks", { n: count })}</p>
      <div className="party-doors">
        <a
          href="#games"
          onClick={(event) => {
            // The site's router handles page links. Keep this one on the current tab.
            event.preventDefault();
            document.getElementById("games")?.scrollIntoView({ behavior: reduced() ? "instant" : "smooth" });
          }}
        >
          <Dices aria-hidden="true" />
          {ui("games")}
          <ArrowDown aria-hidden="true" />
        </a>
        <a href={WHEN}>
          <CalendarCheck aria-hidden="true" />
          {ui("meetUp")}
          <small>{ui("findTime")}</small>
        </a>
        <a href={SPLIT}>
          <ReceiptText aria-hidden="true" />
          {ui("split")}
          <small>{ui("snapReceipt")}</small>
        </a>
      </div>
    </section>
  );
}
