import { Maximize, X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { withGlyphs } from "../components/InstallSteps";
import { canGrow, goFull, hideHere } from "../lib/toolbar";
import { Button } from "./Button";
import { ToolbarDemo } from "./ToolbarDemo";
import type { ScreenHintsProps } from "./types";
import "./ScreenHints.css";

// said once a visit, on three visits at most; × or 不再提醒 and it's never said again on this phone
const OFF = "changle.hint.toolbar.off";
const SEEN = "changle.hint.toolbar.seen";
const TIMES = "changle.hint.toolbar.times";
const MOST = 3;
/** the line at the top goes away by itself; the card has steps to read, and stays */
const STAYS = 12_000;
function had() {
  try {
    return localStorage.getItem(OFF) === "1" || Number(localStorage.getItem(TIMES) ?? 0) >= MOST || sessionStorage.getItem(SEEN) === "1";
  } catch {
    return false;
  }
}
function put(store: () => Storage, key: string, value: string) {
  try {
    store().setItem(key, value);
  } catch {
    /* a private window: it just comes again */
  }
}
/** It has been said on this visit (here, or by the sheet somebody opened themselves). */
export function saidBigger() {
  put(() => sessionStorage, SEEN, "1");
}
const never = () => put(() => localStorage, OFF, "1");

const sideways = () => window.matchMedia("(orientation: landscape)").matches;

/**
 * On a phone in a game (GameShell, NetFrame), in a browser whose bars can go: that the picture can be bigger. Held
 * upright, as every game here is played (Steve, 2026-12-24: only 到此一游, 藏在人群里 and 抓紧了 want the phone on its
 * side, and they say so themselves), it is one line under the top bar, clear of the game's buttons, and `onMore` opens
 * the sheet with both ways (components/BiggerSheet). Sideways, where Safari's bar takes a third of the screen, a card
 * shows where to tap, a phone in 3D going through it beside the steps.
 */
export function ScreenHints({ lang, onMore }: ScreenHintsProps) {
  const zh = lang === "zh";
  const [shown, setShown] = useState<"line" | "card" | null>(null);
  const [stop, setStop] = useState(false);
  const [step, setStep] = useState(-1);
  const titleId = useId();
  const card = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (shown !== "card" || !card.current) return;
    // (how high it stands: what pops up from the screen's edge meanwhile pops up over it, like a shout at an online table)
    const root = document.documentElement.style;
    root.setProperty("--hint-h", `${card.current.offsetHeight}px`);
    return () => void root.removeProperty("--hint-h");
  }, [shown, lang]);
  useEffect(() => {
    // (a browser a script drives, like the screenshot tests and the games' checks, gets no hints)
    const hide = hideHere();
    if (navigator.webdriver || !hide || hide.how === "out") return;
    let timer = 0;
    const decide = () => {
      window.clearTimeout(timer);
      // (林波舞 is on somebody's chest, and turns the page back when the phone turns: party/limbo/portrait.ts)
      if (document.documentElement.dataset.portrait !== undefined || !canGrow()) return setShown(null);
      const want = sideways() ? "card" : "line";
      setShown((now) => (now && now !== want ? null : now));
      if (had()) return;
      // once the phone has settled, not mid-turn
      timer = window.setTimeout(() => {
        if (document.documentElement.dataset.portrait !== undefined || !canGrow()) return;
        saidBigger();
        put(() => localStorage, TIMES, `${Number(localStorage.getItem(TIMES) ?? 0) + 1}`);
        setStop(false);
        setShown(want);
      }, 1500);
    };
    decide();
    const turn = window.matchMedia("(orientation: landscape)");
    turn.addEventListener("change", decide);
    return () => {
      window.clearTimeout(timer);
      turn.removeEventListener("change", decide);
    };
  }, []);
  useEffect(() => {
    if (shown !== "line") return;
    const id = window.setTimeout(() => setShown(null), STAYS);
    return () => window.clearTimeout(id);
  }, [shown]);

  const hide = shown && hideHere();
  if (!hide) return null;
  const full = hide.how === "full";
  const close = () => {
    if (stop) never();
    setShown(null);
  };

  if (shown === "line")
    return (
      <div className="ui-hint-line" role="status">
        <Maximize aria-hidden="true" />
        <span>{full ? (zh ? "全屏玩，画面更大" : "Play full screen") : zh ? "藏起工具栏，画面更大" : "Hide the toolbar, see more"}</span>
        <button
          type="button"
          className="ui-hint-do"
          onClick={() => {
            setShown(null);
            if (full) goFull();
            else onMore();
          }}
        >
          {full ? (zh ? "全屏" : "Go") : zh ? "怎么藏" : "How"}
        </button>
        <button
          type="button"
          className="ui-hint-x"
          aria-label={zh ? "不用了" : "No, thanks"}
          onClick={() => {
            never();
            setShown(null);
          }}
        >
          <X aria-hidden="true" />
        </button>
      </div>
    );

  return (
    <div ref={card} className="ui-hint" role="dialog" aria-modal="false" aria-labelledby={titleId}>
      {hide.kind && <ToolbarDemo lang={lang} kind={hide.kind} onStep={setStep} />}
      <div className="ui-hint-body">
        <p id={titleId} className="ui-hint-title">
          {full ? (zh ? "全屏玩，画面更大" : "Play full screen") : zh ? "把工具栏藏起来，画面更大" : "Hide the toolbar for a bigger picture"}
        </p>
        <ol className="ui-hint-steps">
          {hide.steps.map((s, i) => (
            <li key={s.en} data-on={i === step ? "" : undefined}>
              <span>{withGlyphs(s[lang])}</span>
            </li>
          ))}
        </ol>
        <div className="ui-hint-row">
          <label className="ui-hint-never">
            <input type="checkbox" checked={stop} onChange={(e) => setStop(e.target.checked)} />
            <span>{zh ? "不再提醒" : "Don't remind me again"}</span>
          </label>
          {full ? (
            <Button
              tone="primary"
              size="sm"
              icon={Maximize}
              onClick={() => {
                goFull();
                close();
              }}
            >
              {zh ? "全屏" : "Full screen"}
            </Button>
          ) : (
            <Button tone="primary" size="sm" onClick={close}>
              {zh ? "知道了" : "Got it"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
