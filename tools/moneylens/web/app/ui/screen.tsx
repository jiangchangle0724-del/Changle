// Split screens keep their own heading and Back button while their code arrives.
// Share both the in-flight request and its result with idle tab warming.
import type { FunctionComponent } from "preact";
import { useLayoutEffect, useState } from "preact/hooks";
import { t, type Key } from "../i18n";
import { Head, Title } from "./common";

type Navigation = ReturnType<typeof import("./motion").navigation>;

// Start loading motion alongside the vault. The ledger and home stay in the first
// bundle, and no tap or history change has to wait for this optional enhancement.
export function useNavigation(vault: string | null, depth: number, overview: () => void) {
  const [motion] = useState(() => ({
    current: undefined as Navigation | undefined,
    depth,
    travel(...args: Parameters<Navigation["travel"]>) {
      this.depth = args[1];
      if (this.current) this.current.travel(...args);
      else args[2]();
    },
    home() { this.current?.home(); },
  }));
  useLayoutEffect(() => { void import("./motion").catch(() => {}); }, []);
  useLayoutEffect(() => {
    if (!vault) return;
    let live = true;
    let stop: (() => void) | undefined;
    motion.depth = depth;
    void import("./motion").then(({ navigation, observeAmounts }) => {
      if (!live) return;
      const current = navigation();
      const remove = current.listen(motion.depth, overview);
      const amounts = observeAmounts(document.getElementById("app")!);
      motion.current = current;
      stop = () => { remove(); amounts(); };
    }, () => { /* The app still navigates if the module is unavailable. */ });
    return () => { live = false; motion.current = undefined; stop?.(); };
  }, [vault]);
  return motion;
}

// A failed module URL can stay failed in the browser's module map. Retry the
// same build's file under a fresh URL, never a script from another build.
async function checkBuild(): Promise<"changed" | "same" | "unknown"> {
  try {
    const response = await fetch(location.pathname, { cache: "no-store" });
    if (!response.ok) return "unknown";
    const latest = new DOMParser().parseFromString(await response.text(), "text/html");
    const script = (doc: Document) => doc.querySelector('script[type="module"]')?.getAttribute("src");
    const next = script(latest);
    return !next ? "unknown" : next === script(document) ? "same" : "changed";
  } catch {
    return "unknown";
  }
}

export function screen<M, P extends object>(
  load: () => Promise<M>,
  file: string,
  pick: (module: M) => FunctionComponent<P>,
  heading: Key | ((props: P) => Key) | null,
) {
  let ready: FunctionComponent<P> | undefined;
  let pending: Promise<void> | undefined;
  let failures = 0;
  const preload = async (): Promise<void> => {
    if (ready) return;
    if (pending) return pending;
    const files = document.querySelector<HTMLScriptElement>("script[data-screens]")?.dataset.screens;
    const retry = failures && files?.split(" ").find((path) => path.startsWith(file + "-"));
    const request = retry ? import(`/assets/${retry}?retry=${failures}`) : load();
    pending = request.then((module) => { ready = pick(module); }, (error) => {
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
      void (async () => {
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
      })();
      return () => { live = false; };
    }, [attempt]);

    const Loaded = ready;
    if (Loaded) return <Loaded {...props} />;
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
  const warm = () => { for (const tab of tabs) void tab.preload().catch(() => {}); };
  let cancel = () => {};
  const frame = requestAnimationFrame(() => {
    if (typeof requestIdleCallback === "function") {
      const id = requestIdleCallback(warm);
      cancel = () => cancelIdleCallback(id);
    } else {
      const id = setTimeout(warm, 300);
      cancel = () => clearTimeout(id);
    }
  });
  return () => { cancelAnimationFrame(frame); cancel(); };
}
