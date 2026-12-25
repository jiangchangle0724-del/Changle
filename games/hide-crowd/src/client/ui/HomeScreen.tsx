// An iPhone can't make a web page full screen: Safari keeps its bars. Two ways round it: hide
// Safari's toolbar (the page menu, two taps, any time), or open changle.ca from the Home Screen,
// where the game gets the whole screen. This shows both, with a little iPhone that acts out the four
// taps to the Home Screen: from the lobby's line, the menu and the full-screen button (it used to open
// by itself over an iPhone's first lobby, before its owner had seen what they'd come to: 2026-12-21). In a round, while Safari's bars take part of
// the screen, a line under the top bar says how to hide them.
import { useEffect, useState } from "preact/hooks";
import { browserBarsShowing, inAppBrowser, pageMenu, wantsHomeScreen } from "../device";
import { t, type Key } from "../i18n";
import { Icon, Sheet } from "./chrome";

/** the round's line about Safari's bars, closed for good */
const BARS_SEEN = "hc.barsTip";

export interface HomeGuide {
  /** this device would gain the whole screen from it (an iPhone in Safari, not opened from the Home Screen) */
  wanted: boolean;
  open: boolean;
  show: () => void;
  close: () => void;
}

/** The guide, opened by whoever asks for it: the lobby's line, the menu, the full-screen button. */
export function useHomeGuide(): HomeGuide {
  const [wanted] = useState(wantsHomeScreen);
  const [open, setOpen] = useState(false);
  return { wanted, open, show: () => setOpen(true), close: () => setOpen(false) };
}

/** The little iPhone: Safari's menu, the share sheet, Open as Web App, the Home Screen. */
function MiniPhone() {
  return (
    <div class="mini-phone" aria-hidden="true">
      <div class="mini-screen">
        <div class="mini-scene mini-1">
          <span class="mini-page">
            <i />
            <i />
            <i class="is-short" />
          </span>
          <span class="mini-pop">
            <span class="mini-row is-target">
              <Icon name="share" size={14} />
              {t("homeShare")}
            </span>
          </span>
          <span class="mini-bar">
            <span class="mini-address">changle.ca</span>
            <span class="mini-more">···</span>
          </span>
          <span class="mini-tap" />
        </div>
        <div class="mini-scene mini-2">
          <span class="mini-page">
            <i />
            <i class="is-short" />
          </span>
          <span class="mini-sheet">
            <span class="mini-row">{t("homeCopy")}</span>
            <span class="mini-row">{t("homeBookmark")}</span>
            <span class="mini-row is-target">
              <Icon name="addSquare" size={14} />
              {t("homeAdd")}
            </span>
          </span>
          <span class="mini-tap" />
        </div>
        <div class="mini-scene mini-3">
          <span class="mini-sheet is-full">
            <span class="mini-addbar">
              <b class="is-target">{t("homeAddButton")}</b>
            </span>
            <span class="mini-app">
              <span class="mini-icon" />
              {t("homeIcon")}
            </span>
            <span class="mini-row mini-switch">
              {t("homeWebApp")}
              <i />
            </span>
          </span>
          <span class="mini-tap" />
        </div>
        <div class="mini-scene mini-4">
          <span class="mini-home">
            {Array.from({ length: 5 }, (_, index) => (
              <span key={index} class="mini-app is-other">
                <span class="mini-icon" />
              </span>
            ))}
            <span class="mini-app is-new">
              <span class="mini-icon" />
              {t("homeIcon")}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

/** The button that opens Safari's page menu, as this iPhone's Safari draws it. */
function PageMenu() {
  const button = pageMenu();
  return button === "aA" ? <b>aA</b> : <Icon name={button === "box" ? "pageBox" : "pageMenu"} size={18} />;
}

/** The guide itself (in its own sheet, or inside the menu's). */
export function HomeGuideBody(props: { onDone: () => void; doneLabel?: string }) {
  const steps: { key: Key; scene: number }[] = [
    ...(inAppBrowser() ? [{ key: "homeSafari" as Key, scene: 0 }] : []),
    { key: "homeStep1", scene: 1 },
    { key: "homeStep2", scene: 2 },
    { key: "homeStep3", scene: 3 },
    { key: "homeStep4", scene: 4 }
  ];
  return (
    <div class="home-guide">
      <MiniPhone />
      <div class="home-guide-text">
        <p class="sheet-text">{t("homeWhy")}</p>
        <h3 class="home-way">
          <PageMenu />
          {t("homeQuickTitle")}
        </h3>
        <p class="sheet-text home-quick">{t({ lines: "homeQuick", box: "homeQuickBox", aA: "homeQuickAa" }[pageMenu()] as Key)}</p>
        <h3 class="home-way">
          <Icon name="addSquare" size={18} />
          {t("homeFullTitle")}
        </h3>
        <ol class="home-steps">
          {steps.map((step) => (
            <li key={step.key} class={`home-step${step.scene ? ` home-step-${step.scene}` : ""}`}>
              {t(step.key)}
            </li>
          ))}
        </ol>
        <button type="button" class="btn btn-primary btn-block" onClick={props.onDone}>
          {props.doneLabel ?? t("homeGotIt")}
        </button>
      </div>
    </div>
  );
}

export function HomeScreenGuide(props: { guide: HomeGuide }) {
  return (
    <Sheet open={props.guide.open} title={t("homeTitle")} onClose={props.guide.close} wide>
      <HomeGuideBody onDone={props.guide.close} />
    </Sheet>
  );
}

/** Whether the browser's bars are taking part of the screen now (held sideways, in Safari). */
function useBrowserBars(): boolean {
  const [showing, setShowing] = useState(browserBarsShowing);
  useEffect(() => {
    const update = () => setShowing(browserBarsShowing());
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    window.visualViewport?.addEventListener("resize", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
      window.visualViewport?.removeEventListener("resize", update);
    };
  }, []);
  return showing;
}

/**
 * In a round on an iPhone in Safari, while its bars take part of the screen: how to hide them (and the
 * whole guide behind "more ways"). It goes when the bars do, after 15 s in a round, or for good with ×.
 * `wait`: a first round's tip stands there now (Coach.tsx), and is said first.
 */
export function BarsHint(props: { onMore: () => void; wait: boolean }) {
  const showing = useBrowserBars();
  const [closed, setClosed] = useState(() => {
    try {
      return localStorage.getItem(BARS_SEEN) === "1";
    } catch {
      return false;
    }
  });
  const [later, setLater] = useState(false);
  useEffect(() => {
    if (!showing || closed || props.wait) return;
    const timer = window.setTimeout(() => setLater(true), 15_000);
    return () => window.clearTimeout(timer);
  }, [showing, closed, props.wait]);
  if (!showing || closed || later || props.wait) return null;
  const close = () => {
    setClosed(true);
    try {
      localStorage.setItem(BARS_SEEN, "1");
    } catch {
      // fine: gone for this round
    }
  };
  return (
    <div class="bars-hint" role="note">
      <p class="bars-hint-text">
        {t("barsHintA")}
        <span class="bars-hint-icon">
          <PageMenu />
        </span>
        {t(pageMenu() === "box" ? "barsHintBox" : "barsHintB")}
      </p>
      <button type="button" class="bars-hint-more" onClick={props.onMore}>
        {t("barsMore")}
      </button>
      <button type="button" class="bars-hint-close" aria-label={t("homeGotIt")} onClick={close}>
        <Icon name="close" size={18} />
      </button>
    </div>
  );
}

/** The lobby's line about it, on an iPhone that would gain the whole screen. */
export function HomeTip(props: { onShow: () => void }) {
  return (
    <section class="panel home-tip">
      <span class="panel-icon">
        <Icon name="phone" />
      </span>
      <p class="panel-line">{t("homeTip")}</p>
      <button type="button" class="btn btn-quiet" onClick={props.onShow}>
        {t("homeShow")}
      </button>
    </section>
  );
}
