// A picture only some may see (订单有问题's, and 定制's since T83): it's asked for with whoever is asking said in
// the request (an order's last four digits, or a merchant's sign-in), never by an address anyone could open,
// and it stays in the page that asked. The page permits data: pictures, so it's drawn as one.
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { BASE } from "../../base";
import { TAIL_HEADER } from "../../api";
import { session } from "../api";
import { t } from "../i18n";

/** The last few drawn, so one opened large, or drawn again as its page changes, is there at once. */
const drawn = new Map<string, string>();
const DRAWN_MOST = 40;
const keepDrawn = (url: string, data: string) => {
  drawn.delete(url);
  drawn.set(url, data);
  for (const old of [...drawn.keys()].slice(0, Math.max(0, drawn.size - DRAWN_MOST))) drawn.delete(old);
};
const urlOf = (path: string, small: boolean): string => `${BASE}/api${path}${small ? "/s" : ""}`;
/** One this phone has just sent: its small copy needn't be fetched back. */
export const drewSmall = (path: string, data: string): void => keepDrawn(urlOf(path, true), data);

/** `path`: under /tuan/api, ending in its id; its small copy is at `/s` after it. */
export function PrivatePicture({ path, tail, small, alt }: { path: string; tail?: string; small: boolean; alt: string }) {
  const url = urlOf(path, small);
  const [attempt, setAttempt] = useState(0);
  const [src, setSrc] = useState<string | null>(() => drawn.get(url) ?? null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const kept = drawn.get(url);
    setSrc(kept ?? null);
    setFailed(false);
    if (kept) return;
    const controller = new AbortController();
    const { signal } = controller;
    const headers = new Headers();
    if (tail) headers.set(TAIL_HEADER, tail);
    else headers.set("authorization", `Bearer ${session()}`);
    const fail = () => {
      if (!signal.aborted) setFailed(true);
    };
    async function load() {
      const response = await fetch(url, { headers, cache: "no-store", signal });
      if (!response.ok) return fail();
      const reader = new FileReader();
      reader.onerror = fail;
      reader.onload = () => {
        if (signal.aborted) return;
        keepDrawn(url, String(reader.result));
        setSrc(String(reader.result));
      };
      reader.readAsDataURL(await response.blob());
    }
    void load().catch(fail);
    return () => controller.abort();
  }, [url, tail, attempt]);

  const retry = () => setAttempt((n) => n + 1);
  // PhotoRow owns the thumbnail button. While failed, the same button retries for touch and keyboard.
  const fallback = useRef<HTMLSpanElement>(null);
  const label = t("issuePhotoRetry");
  useLayoutEffect(() => {
    if (!failed || !small) return;
    const button = fallback.current?.closest("button");
    if (!button) return;
    const original = button.ariaLabel;
    const onRetry = (event: MouseEvent) => {
      event.stopImmediatePropagation();
      retry();
    };
    button.ariaLabel = label;
    button.addEventListener("click", onRetry, true);
    return () => {
      button.ariaLabel = original;
      button.removeEventListener("click", onRetry, true);
    };
  }, [failed, label, small]);
  if (failed)
    return small ? (
      <span ref={fallback} class="photo-retry">
        {label}
      </span>
    ) : (
      <button type="button" class="btn btn-quiet photo-retry" onClick={retry}>
        {label}
      </button>
    );
  // (a small one is a square of its own while it comes; a large one says so)
  if (!src) return small ? <span class="photo-coming" /> : <span class="hint" role="status">{t("loading")}</span>;
  return <img class={small ? undefined : "look-photo look-whole"} src={src} alt={alt} onError={() => setFailed(true)} />;
}
