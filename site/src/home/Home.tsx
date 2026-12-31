import { Music } from "lucide-react";
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { loadScreens } from "../elsewhere";
import type { GameId } from "../games/registry";
import { EASE, LIGHTS, play, setLight } from "../lib/motion";
import { unlockAudio } from "../lib/sfx";
import { useStore } from "../store";
import { labels } from "../ui/labels";
import { LangSwitch } from "../ui/LangSwitch";
import { loadSheetDrag } from "../ui/useSheetDrag";
import { LateSheet, ScreenGuard } from "../components/ScreenGuard";
import { fetchSleeper } from "../online/table/Guest";
import { loadModes } from "./GameSheet";
import { PartyTab } from "./PartyTab";
import { leavePlace, toPlace } from "./places";
import { SeasonTag } from "./SeasonTag";
// the tools and wishlist tabs aren't on the first screen: they load when opened, or once the home
// page has settled (below), so the first download is smaller
// (the app opens a tool's page from the same file: one import, one list of what it needs)
export const loadTools = () => import("../tools/ToolsTab");
const loadWishlist = () => import("./WishlistTab");
const ToolsTab = lazy(() => loadTools().then((m) => ({ default: m.ToolsTab })));
const WishlistTab = lazy(() => loadWishlist().then((m) => ({ default: m.WishlistTab })));
// the settings: downloaded when first opened (the first download stays under its budget)
const loadSettings = () => import("../components/SettingsSheet");
const SettingsSheet = lazy(() => loadSettings().then((m) => ({ default: m.SettingsSheet })));
// only with the music on: nothing else on the front door plays (and the first download stays small)
const SoundNudge = lazy(() => import("../components/SoundNudge").then((m) => ({ default: m.SoundNudge })));
// the third visit (lib/visits.ts, counted once the page is painted)
const ThirdTime = lazy(() => import("../account/ThirdTime").then((m) => ({ default: m.ThirdTime })));

export type HomeTab = "party" | "tools" | "wish";
const ORDER: HomeTab[] = ["party", "tools", "wish"];

/** The front door: the wordmark, and one of its places; the bar at the bottom (Dock.tsx) moves between them. */
export function Home({
  tab,
  game,
  wish,
  openSettings,
  onTab,
  onCard,
  onPlay,
}: {
  tab: HomeTab;
  /** the game whose card is open (its address is /g/<slug>) */
  game?: GameId;
  /** arrived at one wish's address (/wish/<id>), or to write one (/wish/new) */
  wish?: number | "new";
  /** arrived at changle.ca/settings */
  openSettings?: boolean;
  onTab: (t: HomeTab) => void;
  /** open a game's card, or close it (null) */
  onCard: (id: GameId | null) => void;
  onPlay: (id: GameId) => void;
}) {
  const { ui, lang, setLang, sound, setSound, music, setMusic, nameSeats } = useStore();
  // the background music, in sight (Steve 2026-11-25: a computer opened changle.ca and heard nothing,
  // the music being off on a new device and its switch in settings); switching it on is a tap, so the
  // browser lets the sound start right away
  const musicOn = sound && music;
  const toggleMusic = () => {
    if (musicOn) return setMusic(false);
    if (!sound) setSound(true);
    setMusic(true);
    unlockAudio();
  };
  // seats counted in one language say so in the other after a switch
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => nameSeats(), [lang]);
  const [settingsOpen, setSettingsOpen] = useState(!!openSettings);
  const prev = useRef(tab);
  const dir = ORDER.indexOf(tab) - ORDER.indexOf(prev.current);
  useEffect(() => {
    prev.current = tab;
  }, [tab]);

  useEffect(() => {
    if (tab === "tools") setLight(LIGHTS.tools);
    else if (tab === "wish") setLight(LIGHTS.wish);
  }, [tab]);

  // fetch the other places once the page is idle, one at a time, so opening them is instant and
  // turning the table meanwhile isn't held up
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    let live = true;
    // (Safari has no requestIdleCallback)
    const idle = (cb: () => void) => ("requestIdleCallback" in window ? window.requestIdleCallback(cb, { timeout: 4000 }) : (window as Window).setTimeout(cb, 700));
    const next = ([load, ...rest]: (() => Promise<unknown>)[]) =>
      idle(() => live && load && void load().then(() => next(rest), () => next(rest)));
    // what a tap on the table needs first
    const id = window.setTimeout(() => next([loadScreens, loadModes, loadSheetDrag, fetchSleeper, loadTools, loadWishlist, () => loadScreens().then((m) => m.loadMe()), async () => live && setSettled(true)]), 1500);
    return () => {
      live = false;
      window.clearTimeout(id);
    };
  }, []);

  return (
    <div className={`screen home home-${tab}`}>
      <header className="home-head">
        <Wordmark />
        {tab === "party" && <SeasonTag />}
        <div className="home-head-right">
          <button type="button" className="icon-btn home-music" aria-pressed={musicOn} onClick={toggleMusic} aria-label={ui("music")}>
            <Music size={20} />
          </button>
          <LangSwitch lang={lang} onSwitch={() => setLang(lang === "zh" ? "en" : "zh")} />
        </div>
      </header>
      {/* music on, but the browser waits for a tap (a computer just opened, a phone back from its lock screen) */}
      {musicOn && (
        <ScreenGuard quiet>
          <Suspense fallback={null}>
            <SoundNudge lang={lang} />
          </Suspense>
        </ScreenGuard>
      )}
      <Panel key={tab} dir={dir}>
        {tab === "party" && <PartyTab card={game} onCard={onCard} onPlay={onPlay} onWishlist={() => (leavePlace("party", "wish"), onTab("wish"))} />}
        {/* a tab whose file is still on the way (a slow network, right after opening): its shape, not a blank (C5) */}
        <ScreenGuard compact>
          <Suspense
            fallback={
              <div className={tab === "wish" ? "tab-loading is-jar" : "tab-loading"} aria-busy="true">
                <span className="ui-visually-hidden">{labels.loading[lang]}</span>
              </div>
            }
          >
            {tab === "tools" && <ToolsTab />}
            {tab === "wish" && <WishlistTab wish={wish} />}
          </Suspense>
        </ScreenGuard>
      </Panel>
      {settled && (
        <ScreenGuard quiet>
          <Suspense fallback={null}>
            <ThirdTime />
          </Suspense>
        </ScreenGuard>
      )}
      {openSettings && (
        <LateSheet open={settingsOpen} onClose={() => setSettingsOpen(false)}>
          <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
        </LateSheet>
      )}
    </div>
  );
}

function Wordmark() {
  return (
    <h1 className="wordmark" aria-label="changle">
      <span aria-hidden="true">changle</span>
      <span className="wordmark-dot" aria-hidden="true">
        .
      </span>
    </h1>
  );
}

function Panel({ children, dir }: { children: React.ReactNode; dir: number }) {
  const ref = useRef<HTMLDivElement>(null);
  // a new tab slides in from the side it sits on (the panel is keyed by tab, so this runs per tab)
  useLayoutEffect(() => {
    if (dir === 0) return;
    toPlace();
    play(ref.current, [{ transform: `translateX(${dir > 0 ? 28 : -28}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 420, easing: EASE.settle });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="home-panel" ref={ref}>
      {children}
    </div>
  );
}
