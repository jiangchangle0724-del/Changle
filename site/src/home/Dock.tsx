import { LayoutGrid, ScanLine, Sparkles, UserRound, Wine } from "lucide-react";
import { lazy, Suspense, useState, type MouseEvent, type ReactNode } from "react";
import { useAccount } from "../account/AccountContext";
import { Avatar } from "../account/Avatar";
import { homeSfx as sfx } from "../lib/homeAudio";
import { goPlace, pathOf, type Route } from "../router";
import { lastRoom } from "../online/phone";
import { useStore } from "../store";
import { leavePlace } from "./places";
import "./dock.css";

const OnlineSheet = lazy(() => import("../online/OnlineSheet").then((m) => ({ default: m.OnlineSheet })));
// scan a table's QR code to join it: the camera and the decoder download when it first opens
const ScanSheet = lazy(() => import("../online/ScanSheet").then((m) => ({ default: m.ScanSheet })));

// the way back to a table this phone dropped out of, or to a room of a game with a page of its own
// (online/roomLeft.ts): fetched only by a phone that was at one
const BackToTable = lazy(() => import("../online/table/BackToTable"));
const wasIn = () => lastRoom(undefined, true) || /\/(hide\/r|trip\/r|party\/join|hang-on\/pad)\b/.test(document.referrer);

export type Place = "party" | "tools" | "wish" | "me";
const ROUTES: Record<Place, Route> = {
  party: { kind: "home", tab: "party" },
  tools: { kind: "home", tab: "tools" },
  wish: { kind: "home", tab: "wish" },
  me: { kind: "me" },
};

/** The site's four places by the thumb, and in the middle the way to a friend's table. On a computer it is the bar at the top. */
export function Dock({ at }: { at: Place }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const { me, unread, requests } = useAccount();
  const waiting = unread + requests;
  const [join, setJoin] = useState<boolean>();
  const [scan, setScan] = useState<boolean>();

  const place = (id: Place, label: string, icon: ReactNode, badge?: ReactNode) => (
    <a
      href={pathOf(ROUTES[id])}
      className="dock-item"
      aria-current={at === id ? "page" : undefined}
      onClick={(e: MouseEvent) => {
        // a new tab or window stays the browser's business
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
        e.preventDefault();
        if (at === id) return window.scrollTo({ top: 0, behavior: "smooth" });
        sfx.tap();
        leavePlace(at, id);
        goPlace(ROUTES[id]);
      }}
    >
      <span className="dock-icon">
        {icon}
        {badge}
      </span>
      <span>{label}</span>
    </a>
  );

  return (
    <>
      {wasIn() && (
        <Suspense fallback={null}>
          <BackToTable />
        </Suspense>
      )}
      <nav className="dock" aria-label={zh ? "主导航" : "Main"}>
        {place("party", zh ? "聚会" : "Party", <Wine aria-hidden="true" />)}
        {place("tools", zh ? "工具" : "Tools", <LayoutGrid aria-hidden="true" />)}
        <button type="button" className="dock-item dock-join" onClick={() => (sfx.tap(), setJoin(true))}>
          <span className="dock-icon">
            <ScanLine aria-hidden="true" />
          </span>
          <span>{zh ? "入座" : "Join"}</span>
        </button>
        {place("wish", zh ? "心愿" : "Wishes", <Sparkles aria-hidden="true" />)}
        {place(
          "me",
          zh ? "我的" : "Me",
          me ? <Avatar uid={me.id} name={me.name} av={me.av} ac={me.ac} size={28} frame={me.frame} /> : <UserRound aria-hidden="true" />,
          me?.deletePending ? <span className="badge dock-badge">!</span> : waiting > 0 ? <span className="badge dock-badge tabular">{waiting > 99 ? "99+" : waiting}</span> : null,
        )}
      </nav>
      <i className="foot-edge" />
      {join !== undefined && (
        <Suspense fallback={null}>
          <OnlineSheet
            open={join}
            join
            onClose={() => setJoin(false)}
            onScan={() => {
              setJoin(false);
              setScan(true);
            }}
          />
        </Suspense>
      )}
      {scan !== undefined && (
        <Suspense fallback={null}>
          <ScanSheet
            open={scan}
            lang={lang}
            onClose={() => setScan(false)}
            onTypeCode={() => {
              setScan(false);
              setJoin(true);
            }}
          />
        </Suspense>
      )}
    </>
  );
}
