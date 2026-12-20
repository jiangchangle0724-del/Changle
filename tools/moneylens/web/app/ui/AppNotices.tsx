import { useLayoutEffect, useState } from "preact/hooks";
import type { Store } from "../../../src/vault/sync";
import { t } from "../first-words";
import { Note, todayHere } from "./common";
import { dismissInstall, install, installHint } from "./install";

declare const APP_VERSION: string;

// Home unmounts whenever the person opens a sheet. Keep the limit and the result
// across those trips, even if the request finishes while a sheet is on screen.
let nextCheck = 0;
let newer = false;
const clear = () => document.visibilityState === "visible" && !document.querySelector('form, dialog[open], [role="dialog"]');

async function checkVersion(): Promise<void> {
  const now = Date.now();
  if (newer || now < nextCheck) return;
  nextCheck = now + 10 * 60_000;
  try {
    const reply = await fetch("/version", { cache: "no-store", credentials: "omit" });
    if (!reply.ok) return;
    const id = (await reply.text()).trim();
    if (/^[a-z0-9]{1,12}$/i.test(id) && id !== APP_VERSION) newer = true;
  } catch { /* Offline: the next foreground visit can try again. */ }
}

export function AppNotices({ store, sync }: { store: Store; sync: () => Promise<void> }) {
  const [hint, setHint] = useState<ReturnType<typeof installHint>>(null);
  const [ready, setReady] = useState(newer);
  const [update, setUpdate] = useState<"idle" | "waiting" | "failed">("idle");
  useLayoutEffect(() => {
    const visit = () => setHint(installHint(todayHere()));
    const returned = async () => {
      if (!clear()) return;
      visit();
      await checkVersion();
      if (clear()) setReady(newer);
    };
    visit();
    document.addEventListener("visibilitychange", returned);
    window.addEventListener("beforeinstallprompt", visit);
    window.addEventListener("appinstalled", visit);
    return () => {
      document.removeEventListener("visibilitychange", returned);
      window.removeEventListener("beforeinstallprompt", visit);
      window.removeEventListener("appinstalled", visit);
    };
  }, []);

  useLayoutEffect(() => {
    if (update !== "waiting") return;
    let here = true;
    // Store.flush queues behind any sync in progress. It never submits a form.
    // Don't reload over unsent changes, a failed write or a newly opened screen.
    void store.flush().then(async () => {
      if (!here) return;
      if (store.status().pending && clear()) await sync();
      if (!here) return;
      if (store.status().pending) setUpdate("failed");
      else if (clear()) location.reload();
      else setUpdate("idle");
    }).catch(() => { if (here) setUpdate("failed"); });
    return () => { here = false; };
  }, [update, store]);

  return <>
    {ready && <button type="button" class="update-ready" disabled={update === "waiting"} onClick={() => setUpdate("waiting")}>
      {t(update === "waiting" ? "updateWaiting" : "updateReady")}
    </button>}
    {update === "failed" && <Note tone="warn">{t("updateFailed")}</Note>}
    {hint && <aside class="panel install-hint">
      <p>{t(hint === "safari" ? "installSafari" : "installAndroid")}</p>
      <button type="button" class="install-close" aria-label={t("installClose")} onClick={() => { dismissInstall(); setHint(null); }}>×</button>
      {hint === "chrome" && <button type="button" class="btn btn-primary btn-small" onClick={() => { install(); setHint(null); }}>{t("installButton")}</button>}
    </aside>}
  </>;
}
