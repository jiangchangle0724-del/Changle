// Split screens keep their own heading and Back button while their code arrives.
// Share both the in-flight request and its result with idle tab warming.
import type { FunctionComponent } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { t, type Key } from "../first-words";
import { screenStyles, stylesheet } from "../screenStyles";
import { Head, Title } from "./common";
import { navigation } from "./motion";

// An open vault owns its in-memory presentation state. A new vault, a sign-out
// or a remount discards the gesture listeners and any snapshots of the old one.
export function useNavigation(vault: string | null, depth: number) {
  const [motion] = useState(navigation);
  useLayoutEffect(() => {
    if (!vault) return;
    const session = motion.listen(depth);
    const cancel = warmTabs([session]);
    return () => { cancel(); session.stop(); };
  }, [vault]);
  return motion;
}

/** On a computer or a tablet, files dropped on any page of an open vault, and what is pasted there, go to the import screen (brought.ts). `go`: to it; null: there is none now. */
export function useBrought(go: (() => void) | null): void {
  const to = useRef(go), on = !!go;
  to.current = go;
  useEffect(() => {
    if (!on || window.screen.width < 700) return;
    // (with the import screen, which is fetched ahead anyway: a piece of its own would part the first download in two. Not as late
    // as a browser may find itself idle, with flowers opening: somebody comes here with a file in hand)
    let stop: (() => void) | undefined, gone = false;
    const timer = setTimeout(() => void import("./Import").then(({ bringing }) => { if (!gone) stop = bringing(() => to.current?.()); }).catch(() => undefined), 1200);
    return () => { gone = true; clearTimeout(timer); stop?.(); };
  }, [on]);
}

// A failed module URL can stay failed in the browser's module map. Retry the
// same build's file under a fresh URL, never a script from another build.
export async function checkBuild(): Promise<"changed" | "same" | "unknown"> {
  try {
    const response = await fetch(location.pathname, { cache: "no-store" });
    if (!response.ok) return "unknown";
    const latest = new DOMParser().parseFromString(await response.text(), "text/html");
    const script = (doc: Document) => doc.querySelector<HTMLScriptElement>('script[type="module"]');
    const next = script(latest);
    const current = script(document);
    if (!next?.src) return "unknown";
    return next.src === current?.src && next.dataset.screens === current.dataset.screens ? "same" : "changed";
  } catch {
    return "unknown";
  }
}

// `quiet`: a part of a screen that nobody asked for. Where it cannot be fetched, there is nothing to say about it.
export function screen<M, P extends object>(
  load: () => Promise<M>,
  file: string,
  pick: (module: M) => FunctionComponent<P>,
  heading: Key | ((props: P) => Key) | null,
  DeferredPlaceholder?: FunctionComponent,
  quiet = false,
) {
  let ready: FunctionComponent<P> | undefined;
  let pending: Promise<void> | undefined;
  let failures = 0;
  const preload = async (): Promise<void> => {
    if (ready) return;
    if (pending) return pending;
    const files = document.querySelector<HTMLScriptElement>("script[data-screens]")?.dataset.screens?.split(" ") ?? [];
    const asset = (name: string, ext: string) => files.find((path) =>
      path === name + ext || (path.startsWith(name + "-") && path.endsWith(ext)));
    const retry = failures && asset(file, ".js");
    const request = retry ? import(`/assets/${retry}?retry=${failures}`) : load();
    const styles = screenStyles(file).map((name) => {
      const path = asset(name, ".css");
      return path ? stylesheet(path) : Promise.reject(new Error("Missing stylesheet: " + name));
    });
    pending = Promise.all([request, ...styles]).then(([module]) => { ready = pick(module); }, (error) => {
      failures++;
      pending = undefined;
      throw error;
    });
    return pending;
  };

  function Screen(props: P) {
    const [attempt, setAttempt] = useState(0);
    const [state, setState] = useState(ready ? "ready" : "loading");
    useLayoutEffect(() => {
      if (ready) return;
      let live = true;
      const start = async () => {
        const build = attempt ? await checkBuild() : "unknown";
        if (build === "changed") {
          if (live) location.reload();
          return;
        }
        if (!live) return;
        try {
          await preload();
          if (live) setState("ready");
        } catch {
          if (!live) return;
          // A shared dependency may also have a cached failure. Only reset
          // that module map after an explicit retry and a successful probe.
          if (build === "same") location.reload();
          else setState("failed");
        }
      };
      // Inline findings can wait for the first paint. Screens opened by a
      // tap and explicit retries should start their requests immediately.
      const cancel = DeferredPlaceholder && !attempt ? afterPaint(start, true) : void start();
      return () => { live = false; cancel?.(); };
    }, [attempt]);

    const Loaded = ready;
    if (Loaded) return <Loaded {...props} />;
    if (DeferredPlaceholder && (quiet || state !== "failed")) return <DeferredPlaceholder />;
    const retry = () => { setState("loading"); setAttempt(attempt + 1); };
    const body = state === "failed" ? (
      <div class="screen-failed" role="alert">
        {t("screenFailed")} · <button type="button" class="link-btn" onClick={retry}>{t("retry")}</button>
      </div>
    ) : (
      <div class="screen-loading" aria-busy="true">
        <div class="skeleton" aria-hidden="true" />
        <div class="skeleton skeleton-short" aria-hidden="true" />
      </div>
    );
    // ClosingNotice is an inline notice, with no heading or navigation of its own.
    if (!heading) return <div class="closing">{body}</div>;
    const title = t(typeof heading === "function" ? heading(props) : heading);
    const { back } = props as { back?: () => void };
    return <section class="hero">
      {back ? <Head back={back}>{title}</Head> : <Title>{title}</Title>}
      {body}
    </section>;
  }
  return Object.assign(Screen, { preload });
}

// Don't compete with the first paint. Safari without requestIdleCallback
// gets a short delay after the paint instead. A failed warm-up is silent.
export function warmTabs(tabs: readonly { preload: () => Promise<void> }[]): () => void {
  return afterPaint(() => { for (const tab of tabs) void tab.preload().catch(() => {}); });
}

// A visible placeholder must also resolve when idle callbacks never run.
function afterPaint(start: () => void, visible = false): () => void {
  let idle: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cancel = () => {
    cancelAnimationFrame(frame);
    if (idle !== undefined) cancelIdleCallback(idle);
    clearTimeout(timer);
  };
  const run = () => { cancel(); start(); };
  const frame = requestAnimationFrame(() => {
    if (typeof requestIdleCallback === "function") idle = requestIdleCallback(run);
    if (visible || idle === undefined) timer = setTimeout(run, 300);
  });
  return cancel;
}
