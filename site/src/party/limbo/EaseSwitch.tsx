import { Check } from "lucide-react";
import { EASE_NOTCHES } from "../../shared/engine/games/limbo";
import { useStore } from "../../store";
import { Switch } from "../../ui/Switch";
import { easeWord, namesOf } from "./ease";

/**
 * The switch for a bar two notches higher (ease.ts), in the three places it is wanted: for whoever was
 * just tapped on the stage, for everybody in the sheet with the ways to play, and after a game for
 * whoever was out at one of the first bars and sat through the rest of it. Nobody is called stiff
 * anywhere: it says what the bar does.
 */

/** Whoever was just tapped on the stage before a game: their switch, where the three pictures were. */
export function EaseCard({ name, color, on, onChange }: { /** nobody's name: it's their own phone */ name?: string; color: string; on: boolean; onChange: (on: boolean) => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const who = name && <em>{name}</em>;
  return (
    <div className="lb-ease" style={{ ["--who" as string]: color }}>
      <Switch block on={on} onChange={onChange}>
        <b>{zh ? <>{who ?? "我"}的横杆高两格</> : <>{who ? <>{who}'s</> : "My"} bar two notches up</>}</b>
        <small>{zh ? "腰硬、老人小孩，少仰一截" : "For stiff backs, kids and grandparents"}</small>
      </Switch>
    </div>
  );
}

/** Everyone's, in the sheet: a tap on a name turns it on or off. */
export function EasePicks({ people, onChange }: { people: { id: string; name: string; color: string; on: boolean }[]; onChange: (id: string, on: boolean) => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <section className="lb-picks" aria-labelledby="lb-picks">
      <h3 id="lb-picks">{zh ? "谁的横杆高两格？" : "Whose bar goes two notches up?"}</h3>
      <p>{zh ? "腰硬的、老人小孩点上，每一杆少仰一截，能多玩几轮" : "For stiff backs, kids and grandparents: every bar asks less of them"}</p>
      <div>
        {people.map((p) => (
          <button key={p.id} type="button" className="lb-pick" aria-pressed={p.on} style={{ ["--who" as string]: p.color }} onClick={() => onChange(p.id, !p.on)}>
            <span>{p.name}</span>
            {p.on && <Check size={16} strokeWidth={3.5} aria-hidden="true" />}
          </button>
        ))}
      </div>
    </section>
  );
}

/** After a game, for whoever was out early: the same switch for the next one. */
export function EaseOffer({ names, on, onChange }: { /** nobody's: it's their own phone */ names?: string[]; on: boolean; onChange: (on: boolean) => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  // (a big table: how many, not a list)
  const many = names && names.length > 2 ? names.length : 0;
  const who = names && namesOf(names, zh);
  return (
    <div className="lb-offer">
      <Switch block on={on} onChange={onChange}>
        {many
          ? zh ? `下一局，先出局的 ${many} 个人横杆高两格` : `Next game: two notches up for the first ${many} out`
          : zh ? `下一局，${who ?? "我"}的横杆高两格` : `Next game: ${who ? `${who}'s` : "my"} bar two notches up`}
      </Switch>
    </div>
  );
}

/** By a name in a list: this one's bar is two notches higher. */
export function EaseMark() {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <i className="lb-up" title={zh ? `横杆高 ${EASE_NOTCHES} 格` : `Bar ${EASE_NOTCHES} notches up`}>
      {easeWord(zh)}
    </i>
  );
}
