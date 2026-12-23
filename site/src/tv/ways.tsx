import { Gamepad2, LogOut } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { savedName, setIntent } from "../online/config";
import { navigate, useBackCloses } from "../router";
import { useStore } from "../store";
import "./ways.css";

/**
 * The two ways off the big screen (Steve, 2026-12-22: 「电视的屏幕要有选项可以退出和可以选择变回玩家」): `play`, this
 * device sits down at the same table as a player; `exit`, it goes back to the hall and the table goes on without it.
 * The same two, in the same words, on a TV or a computer (TvApp.tsx) and on a phone that is mirrored (Watch.tsx).
 */
export type Way = "play" | "exit";

const WORDS = {
  play: { zh: "变回玩家", en: "Play instead", icon: Gamepad2 },
  exit: { zh: "退出", en: "Exit", icon: LogOut },
} as const;

export function Ways({ play, look, main = look, onWay }: { /** there is a table to play at */ play: boolean; look: string; /** 变回玩家's own look */ main?: string; onWay: (way: Way) => void }) {
  const { lang } = useStore();
  return (["play", "exit"] as const)
    .filter((way) => way === "exit" || play)
    .map((way) => {
      const { icon: Icon, [lang]: word } = WORDS[way];
      return (
        <button key={way} type="button" className={way === "play" ? main : look} data-way={way} onClick={() => onWay(way)}>
          <Icon size={22} aria-hidden="true" />
          {word}
        </button>
      );
    });
}

/** Back to the hall is a page load of its own: full screen and the music end with this page, and the table goes on without the screen. */
export const toHall = () => window.location.assign("/");

/** This device plays at the table it was showing: in the seat it had there, or a new one. */
export function playHere(code: string) {
  setIntent({ code, create: false, name: savedName(), play: true });
  navigate(`/t/${code}`, true);
}

/** Whether anyone has moved the mouse (or pressed a key of a remote) in the last few seconds. */
export function useAwake(ms: number) {
  const [awake, setAwake] = useState(true);
  useEffect(() => {
    let id = 0;
    const wake = () => {
      setAwake(true);
      window.clearTimeout(id);
      id = window.setTimeout(() => setAwake(false), ms);
    };
    wake();
    const events = ["pointermove", "pointerdown", "keydown"] as const;
    events.forEach((e) => window.addEventListener(e, wake));
    return () => {
      window.clearTimeout(id);
      events.forEach((e) => window.removeEventListener(e, wake));
    };
  }, [ms]);
  return awake;
}

/**
 * The screen's buttons fade while nobody touches it, and would still be there under a finger. The tap that brings
 * them back does only that: it goes through to the picture (`is-unseen`, ways.css), and doesn't press the one it
 * happened to land on, which nobody could see.
 */
export function useUnseen(hidden: boolean) {
  const [held, setHeld] = useState(false);
  const now = useRef(hidden);
  now.current = hidden;
  useEffect(() => {
    let id = 0;
    // (before anything else hears of it: a phone sends the click of a tap when the finger is up again)
    const down = () => {
      if (!now.current) return;
      setHeld(true);
      window.clearTimeout(id);
      id = window.setTimeout(() => setHeld(false), 500);
    };
    window.addEventListener("pointerdown", down, true);
    return () => {
      window.removeEventListener("pointerdown", down, true);
      window.clearTimeout(id);
    };
  }, []);
  return hidden || held ? "is-unseen" : "";
}

/** Asked first when others are looking at this screen. Staying is the big button, and what Enter, Esc, 返回 and a tap beside it do. */
export function AskWay({ way, text, onYes, onStay }: { way: Way; text: string; onYes: () => void; onStay: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const id = useId();
  const stay = useRef<HTMLButtonElement>(null);
  useBackCloses(true, onStay);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    stay.current?.focus();
    return () => {
      if (before?.isConnected) before.focus();
    };
  }, []);
  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === "Escape") onStay();
    // (two buttons, and nothing behind them to go to)
    if (e.key !== "Tab") return;
    e.preventDefault();
    const other = [...e.currentTarget.querySelectorAll("button")].find((b) => b !== document.activeElement);
    other?.focus();
  };
  return (
    <div className="ask-way" role="dialog" aria-modal="true" aria-labelledby={id} onKeyDown={onKey} onClick={(e) => e.target === e.currentTarget && onStay()}>
      <div className="ask-way-card">
        <h2 id={id}>{way === "exit" ? (zh ? "退出大屏？" : "Exit the big screen?") : zh ? "这台变回玩家？" : "Play here instead?"}</h2>
        <p>{text}</p>
        <div>
          <button type="button" className="ask-way-yes" onClick={onYes}>
            {WORDS[way][lang]}
          </button>
          <button type="button" className="ask-way-stay" ref={stay} onClick={onStay}>
            {zh ? "接着当大屏" : "Keep the big screen"}
          </button>
        </div>
      </div>
    </div>
  );
}
