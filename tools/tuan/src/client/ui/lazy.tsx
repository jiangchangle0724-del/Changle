// Pages that come in a script of their own, with their words: 在线预约's (T80, ui/Book.tsx), 排队等位's
// (T85, ui/Line.tsx) and 定制's (T83, ui/Custom.tsx). Most phones that open the site never book a table,
// wait for one or ask for a cake. The script is
// asked for as a link to one is pressed (main.tsx warms it with the page's answer), so by the time the page
// turns it's usually here and draws whole; else its shape shows while it comes.
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { t } from "../i18n";
import { Ghosts, TopBar } from "./common";

interface Pages<T> {
  (): Promise<T>;
  /** what has come already, or null */
  ready: () => T | null;
}

function apart<T>(load: () => Promise<T>): { pages: Pages<T>; Lazy: (props: { render: (pages: T) => ComponentChildren }) => ComponentChildren } {
  let here: T | null = null;
  let coming: Promise<T> | null = null;
  const pages: Pages<T> = Object.assign(
    () =>
      (coming ??= load().then(
        (got) => (here = got),
        (e) => {
          // (no network just then: asked for again next time)
          coming = null;
          throw e;
        },
      )),
    { ready: () => here },
  );
  function Lazy({ render }: { render: (pages: T) => ComponentChildren }) {
    const [got, setGot] = useState<{ pages: T } | null>(() => (here ? { pages: here } : null));
    const [failed, setFailed] = useState(false);
    useEffect(() => {
      if (!got) pages().then((came) => setGot({ pages: came }), () => setFailed(true));
    }, []);
    if (got) return <>{render(got.pages)}</>;
    return (
      <div class="page page-grouped" data-waiting={failed ? undefined : ""}>
        <TopBar />
        {failed ? (
          <div class="empty">
            <p>{t("netDown")}</p>
            <button type="button" class="btn btn-quiet" onClick={() => location.reload()}>
              {t("retry")}
            </button>
          </div>
        ) : (
          <Ghosts kind="list" />
        )}
      </div>
    );
  }
  return { pages, Lazy };
}

export const { pages: bookPages, Lazy: LazyBook } = apart(() => import("./Book"));
export const { pages: linePages, Lazy: LazyLine } = apart(() => import("./Line"));
export const { pages: customPages, Lazy: LazyCustom } = apart(() => import("./Custom"));
export const { pages: tablePages, Lazy: LazyTable } = apart(() => import("./TableTop"));
