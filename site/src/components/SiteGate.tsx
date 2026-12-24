import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { isOwner, useAccount } from "../account/AccountContext";
import { API } from "../config";
import type { SiteNotice } from "../lib/api";
import { useStore } from "../store";

/**
 * The owner can pause the whole site, and ban a phone. Every phone asks now and then whether the
 * site is open (and hears it at once through the live socket when signed in); a paused site shows
 * everyone a closed sign instead of the app, except the owner, who sees a strip saying so.
 */
export function useSiteState() {
  const [paused, setPaused] = useState(false);
  const [banned, setBanned] = useState(false);
  useEffect(() => {
    let dead = false;
    const check = () =>
      fetch(`${API}/status`, { cache: "no-store" })
        .then((r) => (r.ok ? (r.json() as Promise<{ paused?: boolean }>) : null))
        .then((d) => {
          if (!dead && d) setPaused(!!d.paused);
        })
        .catch(() => {});
    void check();
    const id = window.setInterval(() => document.visibilityState === "visible" && void check(), 60_000);
    const vis = () => document.visibilityState === "visible" && void check();
    const on = (e: Event) => {
      const n = (e as CustomEvent<SiteNotice>).detail;
      if (n === "paused") setPaused(true);
      if (n === "open") setPaused(false);
      if (n === "banned") setBanned(true);
    };
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("changle:site", on);
    return () => {
      dead = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener("changle:site", on);
    };
  }, []);
  return { paused, banned };
}

const ClosedSign = lazy(() => import("./ClosedSign").then((m) => ({ default: m.ClosedSign })));

/** Wraps the app: the closed sign while paused (for everyone but the owner), a strip for the owner. */
export function SiteGate({ children, signIn }: { children: ReactNode; signIn: ReactNode }) {
  const { paused, banned } = useSiteState();
  const { me, status, openSignIn } = useAccount();
  const { lang } = useStore();
  const zh = lang === "zh";
  const master = status === "in" && isOwner(me);
  if ((banned || paused) && !master)
    return (
      <>
        <Suspense fallback={null}>
          <ClosedSign kind={banned ? "banned" : "paused"} onSignIn={() => openSignIn()} />
        </Suspense>
        {!banned && signIn}
      </>
    );
  return (
    <>
      {paused && master && (
        <a className="paused-strip" href="/admin">
          {zh ? "全站暂停中，只有你能用。去后台恢复" : "The site is paused. Only you can use it. Reopen it in the back office"}
        </a>
      )}
      {children}
      {signIn}
    </>
  );
}
