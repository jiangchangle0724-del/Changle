import { Component, Suspense, useState, type ErrorInfo, type ReactNode } from "react";
import { readPlayed } from "../games/played";
import { GAME_BY_ID } from "../games/registry";
import { isStaleBuild, loadAfresh, reload } from "../lib/freshness";
import { oops } from "../lib/oops";
import { Guest } from "../online/table/Guest";
import { go, pathOf } from "../router";
import { useStore } from "../store";
import { Art } from "../ui/Art";
import { Sheet } from "./Sheet";

type Door = { open: boolean; onClose: () => void };
type Props = {
  children: ReactNode;
  onHome?: () => void;
  compact?: boolean;
  /** what it guards is a sheet: the note comes in a sheet too, and the page behind it stays */
  sheet?: Door;
  /** an extra nobody asked for: nothing in its place, and nothing waits for it */
  quiet?: boolean;
};
type State = { failed: boolean; error?: unknown; /** what it waits for before it opens by itself */ wait: "" | "version" | "signal" };
const FINE: State = { failed: false, error: undefined, wait: "" };

/**
 * When something on a screen breaks, the rest of the app keeps going: a calm note with a way back
 * in place of the screen, instead of a blank page. (What broke goes to the back office: lib/oops.ts.) When
 * what broke is a file of the site's that didn't load (the site was updated, no signal), it waits until
 * the file or the new version is there and opens it by itself (lib/freshness.ts); trying again then means
 * loading the page afresh, as the old file won't come back.
 */
export class ScreenGuard extends Component<Props, State> {
  state: State = FINE;
  here = true;

  static getDerivedStateFromError(error: unknown): State {
    return { failed: true, error, wait: isStaleBuild(error) ? "version" : "" };
  }

  componentDidMount() {
    this.here = true;
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("screen", error, info.componentStack);
    oops(isStaleBuild(error) ? "file" : "screen", error);
    this.wait(error);
  }

  componentDidUpdate(before: Props) {
    // (its sheet is opened again)
    if (this.state.failed && this.props.sheet?.open && !before.sheet?.open) this.wait(this.state.error);
  }

  componentWillUnmount() {
    this.here = false;
  }

  /** For the file, or for the new version. Someone who went on to something else isn't taken away from it. */
  wait(error: unknown) {
    const { quiet } = this.props;
    if (quiet || !isStaleBuild(error)) return;
    const still = () => this.here && this.state.failed && this.props.sheet?.open !== false;
    const say = (wait: State["wait"]) => still() && (this.setState({ wait }), true);
    say("version");
    void loadAfresh(error, (offline) => say(offline ? "signal" : "version")).then((ok) => ok || say(""));
  }

  render() {
    const { children, quiet, compact, sheet, onHome } = this.props;
    if (!this.state.failed) return children;
    if (quiet) return null;
    const retry = () => (isStaleBuild(this.state.error) ? void reload(this.state.error) : this.setState(FINE));
    // (from the home page to the home page it's the same guard: it has to forget what broke)
    const home = onHome && (() => (this.setState(FINE), onHome()));
    const note = <Broken compact={compact || !!sheet} wait={this.state.wait} onRetry={retry} onHome={home} />;
    return sheet ? <Sheet {...sheet}>{note}</Sheet> : note;
  }
}

/** A sheet from a file of its own. When that doesn't come, there is a sheet all the same, and it says why. */
export function LateSheet({ children, fallback = null, ...sheet }: Door & { children: ReactNode; fallback?: ReactNode }) {
  return (
    <ScreenGuard sheet={sheet}>
      <Suspense fallback={fallback}>{children}</Suspense>
    </ScreenGuard>
  );
}

function Broken({ wait, onRetry, onHome, compact }: { wait: State["wait"]; onRetry: () => void; onHome?: () => void; compact?: boolean }) {
  const { lang, players } = useStore();
  const zh = lang === "zh";
  // (someone of tonight's: their pictures are on this phone already, signal or not)
  const { c = 0, h } = players[0] ?? {};
  const [here] = useState(() => (navigator.serviceWorker?.controller ? readPlayed().filter((id) => pathOf({ kind: "game", id }) !== location.pathname).slice(0, 3) : []));
  const [title, line] =
    wait === "version"
      ? zh ? ["网站刚更新", "正在打开新版本……"] : ["The site was just updated", "Opening the new version…"]
      : wait === "signal"
        ? zh ? ["没连上", "有信号以后，这里会自己打开。"] : ["No connection", "This opens by itself once there's a signal."]
        : zh ? ["这里出了点问题", "再试一次一般就好了。"] : ["Something went wrong here", "Trying again usually sorts it out."];
  return (
    <div className={compact ? "broken broken-compact" : "screen notice-screen broken"} role={wait ? "status" : "alert"}>
      <div className="notice-body">
        <span className="broken-one">
          <Guest c={c} hat={h} mood={wait ? "sleep" : "dizzy"} />
        </span>
        <p className="notice-title">{title}</p>
        <p className="hint" style={{ textAlign: "center" }}>
          {line}
        </p>
        {/* (what this phone has played, its worker keeps: scripts/sw.template.js; an app's own browser may have no worker) */}
        {wait === "signal" && onHome && here.length > 0 && (
          <div className="broken-here">
            <p className="hint">{zh ? "玩过的这几个，没信号也能玩" : "You've played these before: they work without one"}</p>
            {here.map((id) => (
              <button key={id} type="button" className="btn" onClick={() => go({ kind: "game", id }, true)}>
                <Art name={id} eager />
                {GAME_BY_ID[id].name[lang]}
              </button>
            ))}
          </div>
        )}
        {wait !== "version" && (
          <div className="stack" style={{ gap: 10, width: "100%" }}>
            {!wait && (
              <button type="button" className="btn btn-primary btn-lg btn-block" onClick={onRetry}>
                {zh ? "再试一次" : "Try again"}
              </button>
            )}
            {onHome && (
              <button type="button" className="btn btn-ghost btn-block" onClick={onHome}>
                {zh ? "回大厅" : "Home"}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
