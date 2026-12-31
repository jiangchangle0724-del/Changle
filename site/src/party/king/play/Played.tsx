/** 国王游戏 · what the edict says of a turn of another game: which one, and once it's over what was drawn and the way to a rematch. */
import { Palette, RotateCcw, Disc3 } from "lucide-react";
import type { ReactNode } from "react";
import type { Play } from "../../../data/kingKit";
import type { Lang, T } from "../../../i18n";
import { Tick } from "../../../lib/tick";
import { Replay, type Ink } from "../../draw/Replay";
import "../../../styles/draw.css";
import "./play.css";

/** Over an order that's a turn of another game (Origin's place, in Edict.tsx). */
export function PlayMark({ game, lang }: { game: Play["game"]; lang: Lang }) {
  const zh = lang === "zh";
  const Icon = game === "draw" ? Palette : Disc3;
  return (
    <span className="kg-from is-dance">
      <Icon size={17} aria-hidden="true" />
      <span>
        <b>{game === "draw" ? (zh ? "你画我猜" : "Draw & Guess") : zh ? "猜歌名" : "Name That Tune"}</b> {game === "draw" ? (zh ? "画一分钟" : "one minute") : zh ? "三首歌" : "three songs"}
      </span>
    </span>
  );
}

/** Once it's over: the drawing, as it was drawn, with what it was; and once more, for whoever can't let it go. */
export function Played({ lang, word, ink, onAgain, off = false, children }: { lang: Lang; word?: T; ink?: readonly Ink[] | null; onAgain?: () => void; off?: boolean; children?: ReactNode }) {
  const zh = lang === "zh";
  const drawn = !!ink?.length;
  if (!word && !onAgain && !children) return null;
  return (
    <div className="kp-played" data-drawn={drawn || undefined}>
      {drawn && <Replay ink={ink} ms={1500} delay={420} label={word ? word[lang] : undefined} />}
      <div className="kp-played-side">
        {word && (
          <p>
            <small>{zh ? "画的是" : "It was"}</small>
            <b lang={zh ? "zh-CN" : "en"}>{word[lang]}</b>
          </p>
        )}
        {onAgain && (
          <button type="button" className="kg-clock kg-again" onClick={onAgain}>
            <RotateCcw size={18} aria-hidden="true" />
            <span>{off ? (zh ? "再来一次" : "Go again") : zh ? "不服，再来" : "Rematch"}</span>
            <Tick />
          </button>
        )}
        {children}
      </div>
    </div>
  );
}

/** Who's on, across the curtain: 小美 画，大家猜. */
export function castLine({ game, who, lead, only, all, lang, name, me }: { game: Play["game"]; who: readonly string[]; lead?: string | null; only?: boolean; all?: boolean; lang: Lang; name: (id: string) => string; me?: string }): string {
  const zh = lang === "zh";
  /** (小美 draws; you draw) */
  const s = (id: string) => (id === me ? "" : "s");
  if (game === "draw") {
    const a = lead ?? who[0];
    const b = only && who.length === 2 ? who.find((id) => id !== a) : undefined;
    return b ? (zh ? `${name(a)} 画，${name(b)} 猜` : `${name(a)} draw${s(a)}, ${name(b)} guess${b === me ? "" : "es"}`) : zh ? `${name(a)} 画，大家猜` : `${name(a)} draw${s(a)}, everyone guesses`;
  }
  if (all || who.length > 4) return zh ? `${all ? "全体" : `${who.length} 个人`}抢三首歌` : `${all ? "Everyone" : `${who.length} of you`}, three songs`;
  if (who.length === 1) return zh ? `${name(who[0])} 一个人闯三首` : `${name(who[0])} against three songs`;
  if (who.length === 2) return zh ? `${name(who[0])} 对 ${name(who[1])}` : `${name(who[0])} vs ${name(who[1])}`;
  return zh ? `${who.map(name).join("、")} 抢三首歌` : `${who.slice(0, -1).map(name).join(", ")} and ${name(who[who.length - 1])}: three songs`;
}
