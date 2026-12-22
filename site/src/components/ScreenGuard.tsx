import { Component, type ErrorInfo, type ReactNode } from "react";
import { isStaleBuild, loadNewVersion, waitForNewVersion } from "../lib/freshness";
import { useStore } from "../store";

/** `compact`: a part of a screen. `whole`: the page itself, on a phone or on a TV: without it, an empty page. */
type Look = { compact?: boolean; whole?: boolean };
type Props = Look & { children: ReactNode; onHome?: () => void };
/** `stale`: a file of the site's is gone. `gaveUp`: opening the new version didn't bring it back. */
type State = { failed: boolean; stale: boolean; gaveUp: boolean };

/**
 * When something on a screen breaks, the rest of the app keeps going: a calm note with a way back
 * in place of the screen, instead of a blank page. (The error goes to the console for us.) When
 * what broke is a file of the site's that is gone because the site was updated, it opens the new
 * version instead: at once, and if the file isn't there then either, once the update has reached every
 * server (lib/freshness.ts). Trying again after that means loading the page afresh, as the old file
 * won't come back.
 */
export class ScreenGuard extends Component<Props, State> {
  state: State = { failed: false, stale: false, gaveUp: false };
  private callOff = () => {};

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { failed: true, stale: isStaleBuild(error), gaveUp: false };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("screen", error, info.componentStack);
    this.callOff();
    if (isStaleBuild(error) && !loadNewVersion()) this.callOff = waitForNewVersion(() => this.setState({ gaveUp: true }));
  }

  componentWillUnmount() {
    this.callOff();
  }

  private look = (): Look => ({ compact: this.props.compact, whole: this.props.whole });

  render() {
    if (!this.state.failed) return this.props.children;
    if (this.state.stale && !this.state.gaveUp) return <Updating {...this.look()} onHome={this.props.onHome} />;
    const retry = () => (this.state.stale ? location.reload() : this.setState({ failed: false, stale: false }));
    return <Broken {...this.look()} onRetry={retry} onHome={this.props.onHome} />;
  }
}

const box = ({ compact, whole }: Look) => (whole ? "broken broken-whole" : compact ? "broken broken-compact" : "screen notice-screen broken");

function Updating({ onHome, ...look }: Look & { onHome?: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <div className={box(look)} role="status">
      <div className="notice-body">
        <p className="notice-title">{zh ? "网站刚更新" : "The site was just updated"}</p>
        <p className="hint" style={{ textAlign: "center" }}>
          {zh ? "正在打开新版本，几秒就好……" : "Opening the new version. A few seconds…"}
        </p>
        {onHome && (
          <button type="button" className="btn btn-ghost btn-block" onClick={onHome}>
            {zh ? "回首页" : "Home"}
          </button>
        )}
      </div>
    </div>
  );
}

function Broken({ onRetry, onHome, ...look }: Look & { onRetry: () => void; onHome?: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <div className={box(look)} role="alert">
      <div className="notice-body">
        <p className="notice-title">{zh ? "这里出了点问题" : "Something went wrong here"}</p>
        <p className="hint" style={{ textAlign: "center" }}>
          {zh ? "再试一次一般就好了。" : "Trying again usually sorts it out."}
        </p>
        <div className="stack" style={{ gap: 10, width: "100%" }}>
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={onRetry}>
            {zh ? "再试一次" : "Try again"}
          </button>
          {onHome && (
            <button type="button" className="btn btn-ghost btn-block" onClick={onHome}>
              {zh ? "回首页" : "Home"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
