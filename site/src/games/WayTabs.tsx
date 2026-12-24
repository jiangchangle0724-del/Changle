import type { Way } from "../data/prompts";
import type { Lang } from "../i18n";
import { art } from "../lib/art";
import { afterTap, Tick } from "../lib/tick";
import { WHO_PLAYERS } from "../shared/whodid";
import { TOY } from "./PromptCard";
import "./PromptDecks.css";

/** The three ways to play, by name. */
export const wayName = (way: Way, lang: Lang) =>
  way === "who" ? (lang === "zh" ? "谁干的" : "Who did it?") : way === "never" ? (lang === "zh" ? "我从来没有" : "Never have I ever") : lang === "zh" ? "谁最有可能" : "Most likely to";
/** Each one's toy, wherever it's picked. */
export const WAY_TOY: Record<Way, string> = { never: "prompts", likely: "count-1", who: TOY.who };

/** 谁干的 is marked 新 up to this day. */
const NEW_UNTIL = "2027-02-10";

/** Over the cover, before the first card: which of the three it is. (Once the game is on it's changed in the sheet: nobody wants it under their thumb.) */
export function WayTabs({ way, players, lang, onPick }: { way: Way; /** how many are playing: 谁干的 needs three */ players: number; lang: Lang; onPick: (way: Way) => void }) {
  const few = players < WHO_PLAYERS;
  const fresh = way !== "who" && !few && new Date().toISOString().slice(0, 10) < NEW_UNTIL;
  return (
    <div className="pd-ways" role="group" aria-label={lang === "zh" ? "玩法" : "Way to play"}>
      {(["never", "likely", "who"] as const).map((w) => (
        <button key={w} type="button" aria-pressed={way === w} disabled={w === "who" && few} onClick={() => way !== w && afterTap(() => onPick(w))}>
          <img src={art("thumb", WAY_TOY[w])} alt="" width={288} height={288} draggable={false} />
          <span>
            {wayName(w, lang)}
            {w === "who" && few && <small>{lang === "zh" ? "要三个人" : "Needs 3+"}</small>}
          </span>
          {w === "who" && fresh && <em>{lang === "zh" ? "新" : "New"}</em>}
          {way !== w && <Tick />}
        </button>
      ))}
    </div>
  );
}
