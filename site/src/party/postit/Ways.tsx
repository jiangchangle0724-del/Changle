import { ChevronRight } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Sheet } from "../../components/Sheet";
import { afterTap, Tick } from "../../lib/tick";
import type { Player } from "../../store";
import { initialOf, personColor } from "../../lib/people";
import { Tabs } from "../../ui/Tabs";
import { paperHex } from "./art";
import { BUZZ, buzz, paper as sound, tick } from "./feel";
import { TEAMS } from "./teams";
import { WAYS, type Way } from "./ways";
import "./ways.css";

/** Over the button that starts: which way it's played, and beside it what else can be chosen. */
export function Ways({ way, zh, says, onPick, children }: { way: Way; zh: boolean; /** what is chosen now, in a word (60 秒); null when there is nothing to choose */ says: string | null; onPick: (w: Way) => void; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="pi-ways">
      <Tabs
        variant="segmented"
        label={zh ? "怎么玩" : "How to play"}
        value={way}
        onChange={(w) => {
          if (w === way) return;
          tick();
          sound.slide(1);
          onPick(w);
        }}
        items={WAYS.map((w) => ({
          key: w.id,
          label: (
            <>
              {zh ? w.name.zh : w.name.en}
              <Tick />
            </>
          ),
        }))}
      />
      {says !== null && (
        <button type="button" className="pi-ways-more" aria-haspopup="dialog" aria-label={`${zh ? "这局怎么玩" : "This game"}: ${says}`} onClick={() => (tick(), afterTap(() => setOpen(true)))}>
          <span className="tabular">{says}</span>
          <Tick />
        </button>
      )}
      <Sheet open={open && says !== null} onClose={() => setOpen(false)} title={zh ? "这局怎么玩" : "This game"} gel="var(--gel-lemon)">
        <div className="game-setup-body">{children}</div>
        <div className="game-setup-done">
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => (tick(), afterTap(() => setOpen(false)))}>
            {zh ? "好了" : "Done"}
            <Tick />
          </button>
        </div>
      </Sheet>
    </div>
  );
}

/** Who is with whom, each side on its own paper. A tap takes somebody over to the next one. */
export function Sides({ teams, players, zh, onCross }: { teams: string[][]; players: Player[]; zh: boolean; onCross: (id: string) => void }) {
  return (
    <section className="pi-camps">
      <h2 className="pl-board-title">{zh ? (teams.length === 2 ? "分两队" : `分 ${teams.length} 队`) : `${["Two", "Three", "Four"][teams.length - 2]} sides`}</h2>
      <ul className="pi-camps-all" data-n={teams.length}>
        {teams.map((ids, n) => (
          <li key={TEAMS[n].paper} className="pi-camp" style={{ "--paper": paperHex(TEAMS[n].paper) } as React.CSSProperties}>
            <strong>{zh ? TEAMS[n].name.zh : TEAMS[n].name.en}</strong>
            <span className="pi-camp-people">
              {ids.map((id) => {
                const i = players.findIndex((p) => p.id === id);
                if (i < 0) return null;
                const { name } = players[i];
                return (
                  <button
                    key={id}
                    type="button"
                    className="pi-camp-one"
                    aria-label={zh ? `${name}，换到下一队` : `${name}: to the next side`}
                    onClick={() => {
                      sound.stick();
                      buzz(BUZZ.tick);
                      onCross(id);
                    }}
                  >
                    <i style={{ background: personColor(i) }} aria-hidden="true">
                      {initialOf(name)}
                    </i>
                    <span>{name}</span>
                    <Tick />
                  </button>
                );
              })}
            </span>
          </li>
        ))}
      </ul>
      <p className="pi-camps-hint">
        <ChevronRight size={16} strokeWidth={2.6} aria-hidden="true" />
        {zh ? "点名字，换到旁边那队" : "Tap a name to move them over"}
      </p>
    </section>
  );
}
