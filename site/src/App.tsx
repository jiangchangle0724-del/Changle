import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import { StoreProvider, useStore } from "./store";
import { setSoundEnabled } from "./lib/sound";
import { initAudio, startMusic, stopMusic } from "./lib/sfx";
import { EASE, play, setLight } from "./lib/motion";
import { Dock, type Place } from "./home/Dock";
import { Home, loadTools } from "./home/Home";
import { toPlace } from "./home/places";
import { GAME_BY_ID, type GameId } from "./games/registry";
import type * as LoadingShapes from "./games/GameLoading";
import { GameRun } from "./games/GameRun";
import { back, go, titleOf, useRoute, type Route } from "./router";
import { AccountProvider, useAccount, useLive, type Ring } from "./account/AccountContext";
import { ScreenGuard } from "./components/ScreenGuard";
import { loadRoom, roomHere } from "./online/door";
import { SiteGate } from "./components/SiteGate";
import { api } from "./lib/api";
// each game loads when it is opened: the front door stays light
const Rogue13 = lazy(() => import("./games/Rogue13").then((m) => ({ default: m.Rogue13 })));
const TruthDare = lazy(() => import("./games/TruthDare").then((m) => ({ default: m.TruthDare })));
const Undercover = lazy(() => import("./games/Undercover").then((m) => ({ default: m.Undercover })));
const StraightFace = lazy(() => import("./party/straightface/StraightFace").then((m) => ({ default: m.StraightFace })));
const DrawGuess = lazy(() => import("./games/DrawGuess").then((m) => ({ default: m.DrawGuess })));
const KingsGame = lazy(() => import("./games/KingsGame").then((m) => ({ default: m.KingsGame })));
const PromptDecks = lazy(() => import("./games/PromptDecks").then((m) => ({ default: m.PromptDecks })));
const Dice789 = lazy(() => import("./games/Dice789").then((m) => ({ default: m.Dice789 })));
const WheelOfFate = lazy(() => import("./games/WheelOfFate").then((m) => ({ default: m.WheelOfFate })));
const Superlatives = lazy(() => import("./party/superlatives/Superlatives").then((m) => ({ default: m.Superlatives })));
const Drama = lazy(() => import("./party/drama/Drama").then((m) => ({ default: m.Drama })));
const Punchline = lazy(() => import("./party/punchline/Punchline").then((m) => ({ default: m.Punchline })));
const Postit = lazy(() => import("./party/postit/Postit").then((m) => ({ default: m.Postit })));
const Freeze = lazy(() => import("./party/freeze/Freeze").then((m) => ({ default: m.Freeze })));
const Limbo = lazy(() => import("./party/limbo/Limbo").then((m) => ({ default: m.Limbo })));
const Tune = lazy(() => import("./party/tune/Tune").then((m) => ({ default: m.Tune })));
const Euchre = lazy(() => import("./party/euchre/Euchre").then((m) => ({ default: m.Euchre })));
const TripSolo = lazy(() => import("./party/trip/TripSolo").then((m) => ({ default: m.TripSolo })));
const HideSolo = lazy(() => import("./party/hide/HideSolo").then((m) => ({ default: m.HideSolo })));
// 最后一张 plays only online: its own address opens a table for it
const LastCardStart = lazy(() => import("./party/lastcard/Start").then((m) => ({ default: m.LastCardStart })));
// the big screen (a TV or computer showing a table) lives outside the phone frame
const TvApp = lazy(() => import("./tv/TvApp").then((m) => ({ default: m.TvApp })));
const DjTestPage = lazy(() => import("./party/dj/TestPage").then((m) => ({ default: m.DjTestPage })));
const ShowPreview = import.meta.env.DEV ? lazy(() => import("./party/punchline/show/Preview").then((m) => ({ default: m.ShowPreview }))) : null;
// online tables load only when someone sits at one: the front door stays light
const LateRoom = lazy(() => loadRoom().then((Room) => ({ default: Room })));
/** An online table: at once if its file is here already (online/door.ts), and the same one for as long as it's open. */
function OnlineRoom(props: ComponentProps<typeof LateRoom>) {
  const [Room] = useState(() => roomHere() ?? LateRoom);
  return <Room {...props} />;
}
// accounts: profile, someone else's page, chat, and the sign-in sheet
const MePage = lazy(() => import("./account/MePage").then((m) => ({ default: m.MePage })));
const UserPage = lazy(() => import("./account/UserPage").then((m) => ({ default: m.UserPage })));
const ChatPage = lazy(() => import("./account/ChatPage").then((m) => ({ default: m.ChatPage })));
const AdminPage = lazy(() => import("./account/AdminPage").then((m) => ({ default: m.AdminPage })));
const MemberPage = lazy(() => import("./member/MemberPage").then((m) => ({ default: m.MemberPage })));
// the 3D figure's prototype (/me/figure): its page here, three.js and the model once it opens
// everyone's 公仔 (/me/toy): the page here, three.js and the parts once it opens
const ToyMaker = lazy(() => import("./account/toy/ToyMaker").then((m) => ({ default: m.ToyMaker })));
const FigurePage = lazy(() => import("./account/figure/FigurePage").then((m) => ({ default: m.FigurePage })));
const EmailCancelPage = lazy(() => import("./account/EmailCancelPage").then((m) => ({ default: m.EmailCancelPage })));
const SignInSheet = lazy(() => import("./account/SignIn").then((m) => ({ default: m.SignInSheet })));
const SignInPage = lazy(() => import("./account/SignInPage").then((m) => ({ default: m.SignInPage })));
const LegalPage = lazy(() => import("./account/LegalPage").then((m) => ({ default: m.LegalPage })));
// 两清 (changle.ca/split): its screens and its arithmetic load when someone opens it
const SplitApp = lazy(() => import("./split/SplitApp").then((m) => ({ default: m.SplitApp })));
// a tool on its page (/tools/currency, /tools/clock, /tools/price): it and the tools' styles load when it opens
const ToolPage = lazy(() => loadTools().then((m) => ({ default: m.ToolPage })));
const CollectionPage = lazy(() => import("./collections/CollectionPage"));
// 心里有数 · MoneyLens's page here (/tools/finance): the way in to money.changle.ca. Loads when it opens
const Finance = lazy(() => import("./tools/Finance").then((m) => ({ default: m.Finance })));
// Keep the front door light: the seasonal pages load on their own routes.
const Nye = lazy(() => import("./season/Nye"));
const NyeTv = lazy(() => import("./season/NyeTv"));
const Cny = lazy(() => import("./season/Cny"));
// Only signed-in accounts receive wish rewards. Guests don't need that sheet on the first download.
const PerkNews = lazy(() => import("./account/PerkNews").then((m) => ({ default: m.PerkNews })));
const Called = lazy(() => import("./account/Called").then((m) => ({ default: m.Called })));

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
      if (localStorage.getItem("lazysusan.settings.v1")) return;
    } catch { /* no saved preference */ }
    setLang("zh");
  }, []);
  // a game opened by a link with fewer players than it needs on this phone: its card on the home
  // page first, to add people (or play online), instead of a game that can't work (a link of the
  // game's own, a 猜歌名 challenge, opens the game: one person can take it on)
  const short = route.kind === "game" && !route.c && players.length < (GAME_BY_ID[route.id].solo?.min ?? GAME_BY_ID[route.id].minPlayers);
  const { me, signInOpen, openSignIn } = useAccount();
  // 再来一局 in a game's tally: the same game again from nothing (a new key mounts it afresh)
  const [restarts, setRestarts] = useState(0);
  const gel = route.kind === "game" ? GAME_BY_ID[route.id].gel : "";
  // (and 下一道: the next game takes this one's place, so ‹ in it goes home as from any other)
  const run = useMemo(() => ({ gel, restart: () => setRestarts((n) => n + 1), next: (id: GameId) => go({ kind: "game", id }, true) }), [gel]);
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
  // a friend calling you over to their table: over whatever page is open
  const [ring, setRing] = useState<Ring | null>(null);
  useLive((e) => e.t === "msg" && e.who && setRing(e));
  const loginShown = useRef(false);
  useEffect(() => {
    if (!wantsLogin || loginShown.current) return;
    loginShown.current = true;
    openSignIn();
  }, [wantsLogin, openSignIn]);
  useEffect(() => {
    document.title = titleOf(route, lang);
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
        onTab={(tab) => go({ kind: "home", tab }, true)}
        onCard={(id) => (id ? go({ kind: "home", tab: "party", game: id }) : back())}
        // the card's entry becomes the game's: ‹ in the game goes home, as before
        onPlay={(id) => go({ kind: "game", id }, true)}
      />
    );
  else if (route.kind === "room") screen = <OnlineRoom key={route.code} code={route.code} onExit={() => go({ kind: "home", tab: "party" }, true)} />;
  else if (route.kind === "me") screen = <MePage tab={route.tab} />;
  else if (route.kind === "admin") screen = <AdminPage next={route.next} desk={route.desk} onBack={back} />;
  else if (route.kind === "member") screen = <MemberPage onBack={back} paid={route.paid} />;
  else if (route.kind === "figure") screen = <FigurePage onBack={back} />;
  else if (route.kind === "toy") screen = <ToyMaker onBack={back} />;
  else if (route.kind === "signin") screen = <SignInPage next={route.next} onBack={back} />;
  else if (route.kind === "privacy" || route.kind === "terms") screen = <LegalPage what={route.kind} onBack={back} />;
  else if (route.kind === "emailCancel") screen = <EmailCancelPage onBack={back} />;
  else if (route.kind === "deleteCancel") screen = <EmailCancelPage onBack={back} what="delete" />;
  else if (route.kind === "user") screen = <UserPage key={route.id} id={route.id} onBack={back} />;
  else if (route.kind === "chat") screen = <ChatPage key={route.id} id={route.id} onBack={back} />;
  else if (route.kind === "split") screen = <SplitApp id={route.id} onBack={back} />;
  else if (route.kind === "tool") screen = <ToolPage key={route.id} id={route.id} q={route.q} />;
  else if (route.kind === "collection") screen = <CollectionPage id={route.id} />;
  else if (route.kind === "finance") screen = <Finance handoff={route.handoff} />;
  else if (route.kind === "cny") screen = <Cny tv={route.tv} />;
  else if (route.kind === "nye") screen = route.tv ? <NyeTv /> : <Nye />;
  else if (route.kind === "game") {
    switch (route.id) {
      case "rogue":
        screen = <Rogue13 onBack={back} />;
        break;
      case "truth":
        screen = <TruthDare onBack={back} />;
        break;
      case "undercover":
        screen = <Undercover onBack={back} />;
        break;
      case "straightface":
        screen = <StraightFace onBack={back} />;
        break;
      case "draw":
        screen = <DrawGuess onBack={back} alone={route.c === "solo"} />;
        break;
      case "king":
        screen = <KingsGame onBack={back} />;
        break;
      case "prompts":
        screen = <PromptDecks onBack={back} />;
        break;
      case "dice":
        screen = <Dice789 onBack={back} />;
        break;
      case "wheel":
        screen = <WheelOfFate onBack={back} gift={route.c} />;
        break;
      case "superlatives":
        screen = <Superlatives onBack={back} />;
        break;
      case "drama":
        screen = <Drama onBack={back} />;
        break;
      case "punchline":
        screen = <Punchline onBack={back} />;
        break;
      case "postit":
        screen = <Postit onBack={back} />;
        break;
      case "freeze":
        screen = <Freeze onBack={back} />;
        break;
      case "limbo":
        screen = <Limbo onBack={back} />;
        break;
      case "tune":
        screen = <Tune onBack={back} challenge={route.c} />;
        break;
      case "euchre":
        screen = <Euchre onBack={back} />;
        break;
      case "trip":
        screen = <TripSolo onBack={back} />;
        break;
      case "hide":
        screen = <HideSolo onBack={back} />;
        break;
      case "lastcard":
        screen = <LastCardStart onBack={back} />;
        break;
      default:
        screen = null;
    }
  }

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
        <Suspense fallback={null}>
          <TvApp key={`${route.code ?? "new"}:${route.game ?? ""}`} code={route.code} game={route.game} />
        </Suspense>
      </SiteGate>
    );
  if (route.kind === "djtest" || (seasonal && route.tv))
    return (
      <SiteGate signIn={null}>
        <Suspense fallback={null}>
          {route.kind === "djtest" ? <DjTestPage /> : <><CopyEditing />{screen}</>}
        </Suspense>
      </SiteGate>
    );
  // cancelling a waiting 换邮箱 or deletion from the mailed link works whatever the site's state: a
  // pause or a banned phone mustn't keep an owner from it (the hub keeps its routes open too)
  if (route.kind === "emailCancel" || route.kind === "deleteCancel")
    return (
      <>
        <div className="room-light" aria-hidden="true" />
        <main className="app">
          <Suspense fallback={Loading && <Loading.PageLoading lang={lang} />}>{screen}</Suspense>
        </main>
      </>
    );
  // development only: the Punchline show with made-up data
  if (ShowPreview && route.kind === "dev")
    return (
      <Suspense fallback={null}>
        <ShowPreview key={route.search} />
      </Suspense>
    );
  return (
    <SiteGate
      signIn={
        signInUsed && (
          <Suspense fallback={signInOpen && Loading && <Loading.SignInLoading lang={lang} onClose={() => openSignIn(false)} />}>
            <SignInSheet />
          </Suspense>
        )
      }
    >
      <div className="room-light" aria-hidden="true" />
      {hadNews.current && <Suspense fallback={null}><PerkNews /></Suspense>}
      {ring && <Suspense fallback={null}><Called ring={ring} /></Suspense>}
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
              <Suspense fallback={route.kind !== "room" && Loading && <Loading.PageLoading lang={lang} />}>{screen}</Suspense>
            )}
          </ScreenGuard>
        </Scene>
      </main>
      {place && <Dock at={place} />}
    </SiteGate>
  );
}

const CopyEditor = lazy(() => import("./account/CopyEditor").then((m) => ({ default: m.CopyEditor })));
/** The master account's long-press editing of the site's words (account/CopyEditor.tsx). */
function CopyEditing() {
  const { me } = useAccount();
  return me?.master ? (
    <Suspense fallback={null}>
      <CopyEditor />
    </Suspense>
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
