// 在线预约's pages (T80, ui/Book.tsx) come in a script of their own: most phones that open the site never
// book a table. It's asked for as a link to one is pressed (main.tsx warms it with the page's answer),
// so by the time the page turns it's usually here and draws whole; else its shape shows while it comes.
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { t } from "../i18n";
import { Ghosts, TopBar } from "./common";

type Pages = typeof import("./Book");

let here: Pages | null = null;
let coming: Promise<Pages> | null = null;
export function bookPages(): Promise<Pages> {
  return (coming ??= import("./Book").then(
    (pages) => (here = pages),
    (e) => {
      // (no network just then: asked for again next time)
      coming = null;
      throw e;
    },
  ));
}
bookPages.ready = (): Pages | null => here;

export function LazyBook({ render }: { render: (pages: Pages) => ComponentChildren }) {
  const [pages, setPages] = useState(here);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!pages) bookPages().then(setPages, () => setFailed(true));
  }, []);
  if (pages) return <>{render(pages)}</>;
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
