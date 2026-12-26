import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import { StoreProvider, useStore } from "./store";
import { setSoundEnabled } from "./lib/sound";
import { initAudio, startMusic, stopMusic } from "./lib/sfx";
import { EASE, play, setLight } from "./lib/motion";
import { Dock, type Place } from "./home/Dock";
import { Home } from "./home/Home";
import { toPlace } from "./home/places";
import { GAME_BY_ID, type GameId } from "./games/registry";
import type * as LoadingShapes from "./games/GameLoading";
import { GameRun } from "./games/GameRun";
import { loadScreens } from "./elsewhere";
import { back, go, goPlace, titleHere, useRoute, type Route } from "./router";
import { AccountProvider, useAccount, useLive, type Hand, type Ring } from "./account/AccountContext";
import { LateSheet, ScreenGuard } from "./components/ScreenGuard";
import { loadRoom, roomHere } from "./online/door";
import { SiteGate } from "./components/SiteGate";
import { langIn } from "./i18n";
import { api } from "./lib/api";
import { pageAgain } from "./ui/footEdge";
// every screen that isn't the front door, an online table or the big screen (screens.tsx): the list of them is
// a file too, or this one would grow by every file of every game
const Screen = lazy(() => loadScreens().then((m) => ({ default: m.Screen })));
// the big screen (a TV or computer showing a table) lives outside the phone frame
const TvApp = lazy(() => loadScreens().then((m) => m.loadTv()).then((m) => ({ default: m.TvApp })));
// online tables load only when someone sits at one: the front door stays light
const LateRoom = lazy(() => loadRoom().then((Room) => ({ default: Room })));
/** An online table: at once if its file is here already (online/door.ts), and the same one for as long as it's open. */
function OnlineRoom(props: ComponentProps<typeof LateRoom>) {
  const [Room] = useState(() => roomHere() ?? LateRoom);
  return <Room {...props} />;
}
// the sign-in sheet
const SignInSheet = lazy(() => import("./account/SignIn").then((m) => ({ default: m.SignInSheet })));
// Only signed-in accounts receive wish rewards. Guests don't need that sheet on the first download.
const PerkNews = lazy(() => import("./account/PerkNews").then((m) => ({ default: m.PerkNews })));
const Called = lazy(() => import("./account/Called").then((m) => ({ default: m.Called })));
const Asked = lazy(() => import("./account/Asked").then((m) => ({ default: m.Asked })));

/** A one-phone game that ran a minute or more goes into the signed-in player's history. */
function useSoloHistory(route: Route) {
  const { status } = useAccount();
  const { players } = useStore();
  const run = useRef<{ game: GameId; started: number } | null>(null);
  const names = useRef<string[]>([]);
  names.current = players.map((p) => p.name).filter(Boolean);
  const signedIn = status === "in";
  const gameId = route.kind === "game" ? route.id : null;
  useEffect(() => {
    if (!gameId || !signedIn) return;
    run.current = { game: gameId, started: Date.now() };
    let sent = false;
    const finish = () => {
      const r = run.current;
      if (!r || sent) return;
      const ms = Date.now() - r.started;
      if (ms < 60_000) return;
      sent = true;
      // keepalive: the page is often going away right now (the tab closed, another address typed),
      // and an ordinary request would be dropped with it
      void api("/me/history", { body: { game: r.game, players: names.current.slice(0, 15), minutes: Math.round(ms / 60_000) }, keepalive: true }).catch(() => {});
    };
    window.addEventListener("pagehide", finish);
    return () => {
      window.removeEventListener("pagehide", finish);
      finish();
      run.current = null;
    };
  }, [gameId, signedIn]);
}

function Shell() {
  const route = useRoute();
  const seasonal = route.kind === "nye" || route.kind === "cny";
  const { sound, music, players, lang, setLang } = useStore();
  // First visit in WeChat: check before StoreProvider saves the phone's default language.
  useEffect(() => {
    if (!seasonal || !/MicroMessenger/i.test(navigator.userAgent)) return;
    try {
      if (localStorage.getItem("lazysusan.settings.v1") || langIn(location.pathname)) return;
    } catch { /* no saved preference */ }
    setLang("zh");
  }, []);
  // a game opened by a link with fewer players than it needs on this phone: its card on the home
  // page first, to add people (or play online), instead of a game that can't work (a link of the
  // game's own, a 猜歌名 challenge, opens the game: one person can take it on). Only as it opens: somebody
  // who goes home in the middle of a game doesn't end it for the others
  const playing = useRef<GameId | null>(null);
  const short = route.kind === "game" && !route.c && !route.guess && playing.current !== route.id && players.length < (GAME_BY_ID[route.id].solo?.min ?? GAME_BY_ID[route.id].minPlayers);
  playing.current = route.kind === "game" && !short && !route.guess ? route.id : null;
  const { me, signInOpen, openSignIn } = useAccount();
  // 再来一局 in a game's tally: the same game again from nothing (a new key mounts it afresh)
  const [restarts, setRestarts] = useState(0);
  const gel = route.kind === "game" ? GAME_BY_ID[route.id].gel : "";
  // (and 下一道: the next game takes this one's place, so ‹ in it goes home as from any other)
  const run = useMemo(() => ({ gel, restart: () => setRestarts((n) => n + 1), next: (id: GameId) => {
    // (counted with 再来一局, as going on at an online table is; as "next", so the back office can tell them apart)
    void import("./lib/track").then((m) => m.track("again", "next", "one"), () => {});
    go({ kind: "game", id }, true);
  } }), [gel]);
  // a game's or a page's shape while its own file downloads (GameLoading, PageLoading): a small file of
  // its own, fetched once this page has settled (at once when it opens on a game or a page of its own in
  // the phone frame; the big screen and an online table never show it), so the front door doesn't carry it; if even that
  // fails, the old blank wait
  const [Loading, setLoading] = useState<typeof LoadingShapes | null>(null);
  const opensElsewhere = useRef(route.kind !== "home" && route.kind !== "room" && route.kind !== "tv" && route.kind !== "djtest" && route.kind !== "dev");
  useEffect(() => {
    let live = true;
    const timer = window.setTimeout(
      () => void import("./games/GameLoading").then((m) => live && setLoading(m), () => {}),
      opensElsewhere.current ? 0 : 1500,
    );
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, []);
  const [signInUsed, setSignInUsed] = useState(false);
  useEffect(() => {
    if (signInOpen) setSignInUsed(true);
  }, [signInOpen]);
  // the address is the card's, not the game's, while people are missing
  useEffect(() => {
    if (short && route.kind === "game") go({ kind: "home", tab: "party", game: route.id }, true);
  }, [short, route]);
  // changle.ca/login: the sign-in sheet over home, once
  const wantsLogin = route.kind === "home" && route.open === "login";
  // (only an account with news needs the sheet it comes in; it stays to be closed)
  const hadNews = useRef(false);
  if (me?.wish) hadNews.current = true;
  // a friend calling you over to their table, or somebody who wants to be one: over whatever page is open
  const [ring, setRing] = useState<Ring | null>(null);
  const [hand, setHand] = useState<Hand | null>(null);
  useLive((e) => (e.t === "msg" ? e.who && setRing(e) : e.t === "friends" && (e.ask || e.yes) && setHand(e)));
  const loginShown = useRef(false);
  useEffect(() => {
    if (!wantsLogin || loginShown.current) return;
    loginShown.current = true;
    openSignIn();
  }, [wantsLogin, openSignIn]);
  useEffect(() => {
    // (a page in one language has a title of its own, and keeps it for as long as it's that page)
    if (langIn(location.pathname) !== lang) document.title = titleHere(route, lang) ?? document.title;
  }, [route, lang]);
  useSoloHistory(short ? { kind: "home", tab: "party" } : route);
  useEffect(() => initAudio(), []);
  useEffect(() => setSoundEnabled(sound), [sound]);
  useEffect(() => {
    const sync = () => {
      if (music && sound && document.visibilityState === "visible") startMusic();
      else stopMusic();
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      stopMusic();
    };
  }, [music, sound]);

  useEffect(() => {
    if (route.kind === "game") setLight(GAME_BY_ID[route.id].gel);
  }, [route]);

  // ‹ goes back only to a page of this site: a game opened from a link elsewhere (a chat, another
  // site) goes to the home page instead of leaving the site (router.ts: back)

  let screen: React.ReactNode;
  if (route.kind === "home" || short)
    screen = (
      <Home
        tab={route.kind === "home" ? route.tab : "party"}
        game={route.kind === "home" ? route.game : route.kind === "game" ? route.id : undefined}
        wish={route.kind === "home" ? route.wish : undefined}
        openSettings={route.kind === "home" && route.open === "settings"}
        onTab={(tab) => goPlace({ kind: "home", tab })}
        onCard={(id) => (id ? go({ kind: "home", tab: "party", game: id }) : back())}
        // a card's entry becomes the game's: ‹ in the game goes home. Started straight from the table there is no card,
        // and the home page keeps its own entry: without it the phone's back button left the site
        onPlay={(id) => go({ kind: "game", id }, route.kind !== "home" || !!route.game)}
      />
    );
  else if (route.kind === "room") screen = <OnlineRoom key={route.code} code={route.code} onExit={() => go({ kind: "home", tab: "party" }, true)} />;
  else screen = <Screen route={route} />;

  // the four places of the front door have the bar at the bottom; anywhere else has its own way back
  const place: Place | null = route.kind === "home" ? route.tab : short ? "party" : route.kind === "me" && !route.tab ? "me" : null;
  const key =
    route.kind === "home" || short
      ? "home"
      : route.kind === "room"
        ? `room-${route.code}`
        : route.kind === "game"
          ? `${route.id}.${restarts}`
          : "id" in route || route.kind === "split"
            ? `${route.kind}-${route.id}`
            : route.kind;
  if (route.kind === "tv")
    return (
      <SiteGate signIn={null}>
        <ScreenGuard>
          <Suspense fallback={null}>
            <TvApp key={`${route.code ?? "new"}:${route.game ?? ""}`} code={route.code} game={route.game} />
          </Suspense>
        </ScreenGuard>
      </SiteGate>
    );
  if (route.kind === "djtest" || (seasonal && route.tv))
    return (
      <SiteGate signIn={null}>
        <ScreenGuard>
          <Suspense fallback={null}>
            {route.kind !== "djtest" && <CopyEditing />}
            {screen}
          </Suspense>
        </ScreenGuard>
      </SiteGate>
    );
  // cancelling a waiting 换邮箱 or deletion from the mailed link works whatever the site's state: a
  // pause or a banned phone mustn't keep an owner from it (the hub keeps its routes open too)
  if (route.kind === "emailCancel" || route.kind === "deleteCancel")
    return (
      <>
        <div className="room-light" aria-hidden="true" />
        <main className="app">
          <ScreenGuard>
            <Suspense fallback={Loading && <Loading.PageLoading lang={lang} />}>{screen}</Suspense>
          </ScreenGuard>
        </main>
      </>
    );
  // development only: the Punchline show with made-up data (screens.tsx)
  if (import.meta.env.DEV && route.kind === "dev") return <Suspense fallback={null}>{screen}</Suspense>;
  return (
    <SiteGate
      signIn={
        signInUsed && (
          <LateSheet open={signInOpen} onClose={() => openSignIn(false)} fallback={signInOpen && Loading && <Loading.SignInLoading lang={lang} onClose={() => openSignIn(false)} />}>
            <SignInSheet />
          </LateSheet>
        )
      }
    >
      <div className="room-light" aria-hidden="true" />
      {hadNews.current && <ScreenGuard quiet><Suspense fallback={null}><PerkNews /></Suspense></ScreenGuard>}
      {ring && <ScreenGuard quiet><Suspense fallback={null}><Called ring={ring} /></Suspense></ScreenGuard>}
      {hand && <ScreenGuard quiet><Suspense fallback={null}><Asked hand={hand} /></Suspense></ScreenGuard>}
      <CopyEditing />
      <main className="app" style={route.kind === "game" ? ({ ["--gel" as string]: GAME_BY_ID[route.id].gel } as React.CSSProperties) : undefined}>
        <Scene sceneKey={key}>
          <ScreenGuard key={key} onHome={() => go({ kind: "home", tab: "party" })}>
            {route.kind === "game" && !short ? (
              // a game: its shape while its file downloads, and what its shell can ask of the page
              <Suspense fallback={Loading && <Loading.GameLoading id={route.id} lang={lang} />}>
                <GameRun.Provider value={run}>{screen}</GameRun.Provider>
              </Suspense>
            ) : (
              // (an online table opened by its link has its own first picture until its file is here: scripts/openings.ts)
              <Suspense fallback={route.kind !== "room" && Loading && <Loading.PageLoading lang={lang} hall={HALLS.has(route.kind)} />}>{screen}</Suspense>
            )}
          </ScreenGuard>
        </Scene>
      </main>
      {place && <Dock at={place} />}
    </SiteGate>
  );
}

/** (pages whose way back is the hall's own button, while they load too) */
const HALLS = new Set<Route["kind"]>(["tool", "finance", "jian", "collection", "split", "nye", "cny"]);
const CopyEditor = lazy(() => import("./account/CopyEditor").then((m) => ({ default: m.CopyEditor })));
/** The master account's long-press editing of the site's words (account/CopyEditor.tsx). */
function CopyEditing() {
  const { me } = useAccount();
  return me?.master ? (
    <ScreenGuard quiet>
      <Suspense fallback={null}>
        <CopyEditor />
      </Suspense>
    </ScreenGuard>
  ) : null;
}

/** Each screen arrives with a short rise; the previous one is simply replaced. */
function Scene({ sceneKey, children }: { sceneKey: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!ref.current) return;
    toPlace();
    pageAgain();
    // no transform may stay behind (play() leaves none): it would pin every full-screen layer in the game to this box
    play(ref.current, [{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }], { duration: 450, easing: EASE.settle });
  }, [sceneKey]);
  return (
    <div className="screen" ref={ref} key={sceneKey}>
      {children}
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <AccountProvider>
        <Shell />
      </AccountProvider>
    </StoreProvider>
  );
}
