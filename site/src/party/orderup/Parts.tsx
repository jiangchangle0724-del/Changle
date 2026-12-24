import { ImageDown, Minus, Plus } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { haptic, sfx } from "../../lib/sfx";
import { trackShare } from "../../lib/track";
import { bestCall, FIRST, MOST, SECOND, type Owner, type Team, type Turn } from "../../shared/orderup/rules";
import { shareTable, type Menu } from "./poster";
import { teamName } from "./say";

/** Both teams and how many of their dishes are still to come. Playing together: the nine, and the rounds left. */
export function Score({ zh, waiting, first, turn, coop, rounds, names, big }: { zh: boolean; waiting: Record<Team, number>; first: Team; turn: Team | null; coop: boolean; rounds: number; names?: Partial<Record<Team, ReactNode>>; big?: boolean }) {
  const side = (team: Team) => {
    const all = team === first ? FIRST : SECOND;
    const left = waiting[team];
    return (
      <div className="ou-side" data-team={team} data-turn={turn === team || undefined}>
        <span className="ou-side-name">
          {teamName(team, zh)}
          {names?.[team] && <small>{names[team]}</small>}
        </span>
        <b className="tabular" aria-label={zh ? `还差 ${left} 道` : `${left} to go`}>
          {left}
        </b>
        <span className="ou-pips" aria-hidden="true">
          {Array.from({ length: all }, (_, i) => (
            <i key={i} data-done={i < all - left || undefined} />
          ))}
        </span>
      </div>
    );
  };
  return (
    <div className="ou-score" data-big={big || undefined}>
      {side("red")}
      {coop ? (
        <div className="ou-side" data-team="rounds">
          <span className="ou-side-name">{zh ? "剩下的回合" : "Rounds left"}</span>
          <b className="tabular">{Math.max(0, rounds)}</b>
        </div>
      ) : (
        side("clear")
      )}
    </div>
  );
}

/** The clue in the air: the word, how many, how many lids that still allows. */
export function Clue({ turn, left, zh }: { turn: Turn; left: number; zh: boolean }) {
  return (
    <p className="ou-clue" data-team={turn.team} key={`${turn.word}${turn.n}`}>
      <strong>{turn.word || (zh ? "口头说的暗号" : "Said out loud")}</strong>
      <b className="tabular">{turn.n}</b>
      <span>{zh ? `还能掀 ${left} 道` : left === 1 ? "1 lid left" : `${left} lids left`}</span>
    </p>
  );
}

/** 1 to 9, one at a time. */
export function Count({ n, onChange, zh }: { n: number; onChange: (n: number) => void; zh: boolean }) {
  const step = (by: number) => {
    onChange(n + by);
    sfx.tap();
    haptic(6);
  };
  return (
    <div className="ou-count" role="group" aria-label={zh ? "几道菜" : "How many dishes"}>
      <button type="button" onClick={() => step(-1)} disabled={n <= 1} aria-label={zh ? "少一道" : "One fewer"}>
        <Minus size={18} aria-hidden="true" />
      </button>
      <output className="tabular">{n}</output>
      <button type="button" onClick={() => step(1)} disabled={n >= MOST} aria-label={zh ? "多一道" : "One more"}>
        <Plus size={18} aria-hidden="true" />
      </button>
    </div>
  );
}

/** Every clue of the game and what it brought out; the best one first. */
export function Clues({ turns, words, owners, zh }: { turns: Turn[]; words: string[]; owners: (Owner | null)[]; zh: boolean }) {
  const best = bestCall(turns);
  const said = turns.filter((c) => !c.quiet);
  return (
    <section className="ou-clues">
      {best && (
        <div className="ou-best" data-team={best.team}>
          <span>{zh ? "最神暗号" : "Clue of the night"}</span>
          <strong>
            {best.word || (zh ? "（口头说的）" : "(said out loud)")} <b className="tabular">{best.n}</b>
          </strong>
          <small>{zh ? `一次带出 ${best.hits.length} 道：${best.hits.map((i) => words[i]).join("、")}` : `${best.hits.length} at once: ${best.hits.map((i) => words[i]).join(", ")}`}</small>
        </div>
      )}
      {said.length > 0 && (
        <ol aria-label={zh ? "这局的暗号" : "Every clue"}>
          {said.map((c, k) => (
            <li key={k} data-team={c.team}>
              <strong>
                {c.word || (zh ? "（口头）" : "(aloud)")} <b className="tabular">{c.n}</b>
              </strong>
              <span>
                {c.hits.map((i) => (
                  <em key={i} data-owner={c.team}>
                    {words[i]}
                  </em>
                ))}
                {c.miss !== undefined && <em data-owner={owners[c.miss] ?? "plain"}>{words[c.miss]}</em>}
                {c.foul !== undefined && <em data-owner="foul">{zh ? "犯规" : "Foul"}</em>}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** The table as a picture to send round. */
export function ShareTable({ make }: { make: () => Menu }) {
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const menu = make();
  const zh = menu.lang === "zh";
  return (
    <button
      type="button"
      className="btn btn-ghost ou-share"
      disabled={state === "busy"}
      onClick={() => {
        setState("busy");
        sfx.shutter();
        haptic(10);
        shareTable(menu)
          .then((out) => {
            if (out) trackShare("orderup");
            setState("idle");
          })
          .catch(() => setState("failed"));
      }}
    >
      <ImageDown size={18} aria-hidden="true" />
      {state === "failed" ? (zh ? "没画出来，再试一次" : "That didn't work. Try again") : state === "busy" ? (zh ? "正在画…" : "Drawing it…") : zh ? "存下这桌菜" : "Save this table"}
    </button>
  );
}

/** Pressed once it asks, pressed again it does it; left alone, it goes back. */
export function SureButton({ ask, children, onSure, disabled }: { ask: string; children: ReactNode; onSure: () => void; disabled?: boolean }) {
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const t = window.setTimeout(() => setSure(false), 3500);
    return () => window.clearTimeout(t);
  }, [sure]);
  return (
    <button
      type="button"
      className="ou-quiet"
      data-sure={sure || undefined}
      disabled={disabled}
      onClick={() => {
        haptic(8);
        if (sure) onSure();
        setSure(!sure);
      }}
    >
      {sure ? ask : children}
    </button>
  );
}
