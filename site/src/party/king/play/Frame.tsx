import { ArrowLeft, Volume2, VolumeX } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { BiTitle } from "../../../components/TopBar";
import { GAME_BY_ID } from "../../../games/registry";
import type { Play } from "../../../data/kingKit";
import { setLight } from "../../../lib/motion";
import { useBackCloses } from "../../../router";
import { useStore } from "../../../store";
import { COURT, type Home } from "./lending";
import { LangSwitch } from "../../../ui/LangSwitch";
import "../../../games/GameShell.css";
import "./play.css";

/**
 * On one phone, the screen a borrowed game has for its turn: the same bar, middle and foot as any game's
 * (games/GameShell.tsx, which is still the court's, out of sight), except that the way back is an arrow, to the court.
 */
export function PlayFrame({ game, gel, center, actions, home = COURT, onStop, children }: { home?: Home; game: Play["game"]; gel?: string; center?: ReactNode; actions?: ReactNode; /** back to the court: it doesn't count */ onStop: () => void; children: ReactNode }) {
  const { lang, setLang, sound, setSound } = useStore();
  const zh = lang === "zh";
  const screen = useRef<HTMLDivElement>(null);
  useBackCloses(true, onStop);
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  const color = gel ?? GAME_BY_ID[game].gel;
  useEffect(() => {
    setLight(color);
  }, [color]);
  useEffect(() => () => setLight(home.gel), [home.gel]);
  return (
    <div ref={screen} className={`screen game-screen kp-frame${actions ? " has-actions" : ""}`} style={{ "--gel": color } as React.CSSProperties}>
      <header className="topbar topbar-fit">
        <div className="topbar-side">
          <button type="button" className="icon-btn" onClick={onStop} aria-label={home.stop[lang]}>
            <ArrowLeft size={22} aria-hidden="true" />
          </button>
          <LangSwitch lang={lang} onSwitch={() => setLang(zh ? "en" : "zh")} />
        </div>
        <div className="topbar-title" {...(!center && { role: "heading", "aria-level": 1 })}>
          {center && <h1 className="ui-visually-hidden">{GAME_BY_ID[game].name[lang]}</h1>}
          {center ?? <BiTitle name={GAME_BY_ID[game].name} size="sm" />}
        </div>
        <div className="topbar-side topbar-right">
          <button type="button" className="icon-btn" aria-pressed={sound} onClick={() => setSound(!sound)} aria-label={zh ? "声音" : "Sound"}>
            {sound ? <Volume2 size={21} aria-hidden="true" /> : <VolumeX size={21} aria-hidden="true" />}
          </button>
        </div>
      </header>
      <div className="game-body">{children}</div>
      {actions && (
        <div className="game-foot">
          <div className="game-actions">{actions}</div>
          <i className="foot-edge" />
        </div>
      )}
    </div>
  );
}
