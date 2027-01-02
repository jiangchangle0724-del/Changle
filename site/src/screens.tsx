import { lazy, useEffect } from "react";
import { loadTools } from "./home/Home";
import { langIn } from "./i18n";
import { back, go, type Route } from "./router";
import { useStore } from "./store";
import { titleOf } from "./titles";

/*
 * Every screen but the front door, the online table and the big screen, each in a file of its own. The list of
 * them is a file too (elsewhere.ts fetches it): with the names of all their files it was 5 KB of the front
 * door's first download, and grew with every game that was split up better. A new game or page goes in here.
 */
// each game loads when it is opened
const Rogue13 = lazy(() => import("./games/Rogue13").then((m) => ({ default: m.Rogue13 })));
const TruthDare = lazy(() => import("./games/TruthDare").then((m) => ({ default: m.TruthDare })));
const Undercover = lazy(() => import("./games/Undercover").then((m) => ({ default: m.Undercover })));
const StraightFace = lazy(() => import("./party/straightface/StraightFace").then((m) => ({ default: m.StraightFace })));
const SoloStraightFace = lazy(() => import("./party/straightface/SoloStraightFace").then((m) => ({ default: m.SoloStraightFace })));
const Spill = lazy(() => import("./party/spill/Spill").then((m) => ({ default: m.Spill })));
const InTheShot = lazy(() => import("./party/shot/InTheShot").then((m) => ({ default: m.InTheShot })));
const SayNext = lazy(() => import("./party/saynext/SayNext").then((m) => ({ default: m.SayNext })));
const TopOff = lazy(() => import("./party/topoff/TopOff").then((m) => ({ default: m.TopOff })));
const Strike = lazy(() => import("./party/strike/Strike").then((m) => ({ default: m.Strike })));
const Crack = lazy(() => import("./party/crack/Crack").then((m) => ({ default: m.Crack })));
const Passphrase = lazy(() => import("./party/passphrase/Passphrase").then((m) => ({ default: m.Passphrase })));
const PassphraseKey = lazy(() => import("./party/passphrase/KeyPage").then((m) => ({ default: m.KeyPage })));
const PassphraseSolo = lazy(() => import("./party/passphrase/Solo").then((m) => ({ default: m.Solo })));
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
const DjTestPage = lazy(() => import("./party/dj/TestPage").then((m) => ({ default: m.DjTestPage })));
const ShowPreview = import.meta.env.DEV ? lazy(() => import("./party/punchline/show/Preview").then((m) => ({ default: m.ShowPreview }))) : null;
// accounts: profile, someone else's page, chat
// (asked for ahead by the home page, home/Home.tsx: from here, or it would carry the names of that page's files too)
export const loadMe = () => import("./account/MePage");
const MePage = lazy(() => loadMe().then((m) => ({ default: m.MePage })));
/** The big screen and an online table, which App.tsx draws itself: here for the same reason. */
export const loadTv = () => import("./tv/TvApp");
export const loadTable = () => import("./online/OnlineRoom");
const UserPage = lazy(() => import("./account/UserPage").then((m) => ({ default: m.UserPage })));
const ChatPage = lazy(() => import("./account/ChatPage").then((m) => ({ default: m.ChatPage })));
const AdminPage = lazy(() => import("./account/AdminPage").then((m) => ({ default: m.AdminPage })));
const MemberPage = lazy(() => import("./member/MemberPage").then((m) => ({ default: m.MemberPage })));
// the 3D figure's prototype (/me/figure): its page here, three.js and the model once it opens
const FigurePage = lazy(() => import("./account/figure/FigurePage").then((m) => ({ default: m.FigurePage })));
// everyone's 公仔 (/me/toy): the page here, three.js and the parts once it opens
const ToyMaker = lazy(() => import("./account/toy/ToyMaker").then((m) => ({ default: m.ToyMaker })));
const EmailCancelPage = lazy(() => import("./account/EmailCancelPage").then((m) => ({ default: m.EmailCancelPage })));
const SignInPage = lazy(() => import("./account/SignInPage").then((m) => ({ default: m.SignInPage })));
const LegalPage = lazy(() => import("./account/LegalPage").then((m) => ({ default: m.LegalPage })));
// 两清 (changle.ca/split): its screens and its arithmetic load when someone opens it
const SplitApp = lazy(() => import("./split/SplitApp").then((m) => ({ default: m.SplitApp })));
// a tool on its page (/tools/currency, /tools/clock, /tools/price): it and the tools' styles load when it opens
const ToolPage = lazy(() => loadTools().then((m) => ({ default: m.ToolPage })));
const CollectionPage = lazy(() => import("./collections/CollectionPage"));
// 心里有数 · MoneyLens's page here (/tools/finance): the way in to money.changle.ca. Loads when it opens
const Finance = lazy(() => import("./tools/Finance").then((m) => ({ default: m.Finance })));
// and 见山's (/tools/jian): the way in for a member who wants Claude to write there
const Jian = lazy(() => import("./tools/Jian").then((m) => ({ default: m.Jian })));
// the seasonal pages
const Nye = lazy(() => import("./season/Nye"));
const NyeTv = lazy(() => import("./season/NyeTv"));
const Cny = lazy(() => import("./season/Cny"));

/** The screen at an address. */
export function Screen({ route }: { route: Route }) {
  const { lang } = useStore();
  useEffect(() => {
    // (a page in one language has a title of its own: App.tsx)
    if (langIn(location.pathname) !== lang) document.title = titleOf(route, lang);
  }, [route, lang]);
  if (route.kind === "me") return <MePage tab={route.tab} />;
  if (route.kind === "admin") return <AdminPage next={route.next} desk={route.desk} onBack={back} />;
  if (route.kind === "member") return <MemberPage onBack={back} paid={route.paid} />;
  if (route.kind === "figure") return <FigurePage onBack={back} />;
  if (route.kind === "toy") return <ToyMaker onBack={back} />;
  if (route.kind === "signin") return <SignInPage next={route.next} onBack={back} />;
  if (route.kind === "privacy" || route.kind === "terms") return <LegalPage what={route.kind} onBack={back} />;
  if (route.kind === "emailCancel") return <EmailCancelPage onBack={back} />;
  if (route.kind === "deleteCancel") return <EmailCancelPage onBack={back} what="delete" />;
  if (route.kind === "user") return <UserPage key={route.id} id={route.id} onBack={back} />;
  if (route.kind === "chat") return <ChatPage key={route.id} id={route.id} onBack={back} />;
  if (route.kind === "split") return <SplitApp id={route.id} onBack={back} />;
  if (route.kind === "tool") return <ToolPage key={route.id} id={route.id} q={route.q} />;
  if (route.kind === "collection") return <CollectionPage id={route.id} />;
  if (route.kind === "finance") return <Finance handoff={route.handoff} />;
  if (route.kind === "jian") return <Jian handoff={route.handoff} />;
  if (route.kind === "cny") return <Cny tv={route.tv} />;
  if (route.kind === "nye") return route.tv ? <NyeTv /> : <Nye />;
  if (route.kind === "game") {
    switch (route.id) {
      case "rogue":
        return <Rogue13 onBack={back} />;
      case "truth":
        return <TruthDare onBack={back} />;
      case "undercover":
        return <Undercover onBack={back} />;
      case "spill":
        return <Spill onBack={back} />;
      case "shot":
        return <InTheShot onBack={back} />;
      case "saynext":
        return <SayNext onBack={back} />;
      case "topoff":
        return <TopOff onBack={back} />;
      case "strike":
        return <Strike onBack={back} />;
      case "crack":
        return <Crack onBack={back} />;
      case "passphrase":
        // (?c=: a captain's own phone, with the key of the game on the table)
        // (?c=solo: 今晚的案子, for one; with solo_z12-1-5, the case a friend sends)
        if (route.c?.startsWith("solo")) return <PassphraseSolo asked={route.c.slice(5)} onBack={back} onFriends={() => go({ kind: "game", id: "passphrase" })} />;
        return route.c ? <PassphraseKey key={route.c} code={route.c} onBack={back} onPlay={() => go({ kind: "game", id: "passphrase" })} /> : <Passphrase onBack={back} />;
      case "straightface":
        // (一个人当裁判, for one: ?c=solo, or with a word to begin with, ?c=solo_pineapple-express)
        return route.c?.startsWith("solo") ? <SoloStraightFace first={route.c.slice(5)} onBack={back} onMore={() => go({ kind: "home", tab: "party", game: "straightface" })} /> : <StraightFace onBack={back} />;
      case "draw":
        return <DrawGuess onBack={back} alone={route.c === "solo"} friend={route.guess && { code: route.c }} />;
      case "king":
        return <KingsGame onBack={back} />;
      case "prompts":
        return <PromptDecks onBack={back} />;
      case "dice":
        return <Dice789 onBack={back} />;
      case "wheel":
        return <WheelOfFate onBack={back} gift={route.c} />;
      case "superlatives":
        return <Superlatives onBack={back} />;
      case "drama":
        return <Drama onBack={back} />;
      case "punchline":
        return <Punchline onBack={back} />;
      case "postit":
        return <Postit onBack={back} />;
      case "freeze":
        return <Freeze onBack={back} />;
      case "limbo":
        return <Limbo onBack={back} />;
      case "tune":
        return <Tune onBack={back} challenge={route.c} />;
      case "euchre":
        return <Euchre onBack={back} />;
      case "trip":
        return <TripSolo onBack={back} />;
      case "hide":
        return <HideSolo onBack={back} />;
      case "lastcard":
        return <LastCardStart onBack={back} />;
    }
  }
  if (route.kind === "djtest") return <DjTestPage />;
  // development only: the Punchline show with made-up data
  if (ShowPreview && route.kind === "dev") return <ShowPreview key={route.search} />;
  return null;
}
