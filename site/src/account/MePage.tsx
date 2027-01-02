import { IdCard, Pencil, Shirt } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { api } from "../lib/api";
import { LIGHTS, setLight } from "../lib/motion";
import { sfx } from "../lib/sfx";
import { go } from "../router";
import { useStore } from "../store";
import { PageLoading } from "../games/GameLoading";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { LangSwitch } from "../ui/LangSwitch";
import { Skeleton } from "../ui/Skeleton";
import { ToastProvider } from "../ui/Toast";
import { useAccount, useLive, type SelfUser } from "./AccountContext";
import { BirthdayGift } from "./BirthdayGift";
import { DeletePending } from "./DeletePending";
import { EmailPending } from "./EmailChange";
import { FriendsPage } from "./Friends";
import type { HistoryRow } from "./History";
import { MeLinks } from "./MeLinks";
import { MemberMark } from "./MemberMark";
import { PrivacyNews } from "./PrivacyNews";
import { AddFriend } from "./me/AddFriend";
import { Cabinet, shelfOf } from "./me/Cabinet";
import { EditProfile } from "./me/EditProfile";
import { FriendsRow } from "./me/FriendsRow";
import { Head } from "./me/Head";
import { InviteHero } from "./me/InviteHero";
import { Nights } from "./me/Nights";
import { useFriends, useMet } from "./me/people";
import type { There } from "./me/photo";
import { Safety } from "./me/Safety";
import { Tags } from "./me/Tags";
import { trimmed } from "./me/trim";
import { BigName, colorOfUser, cutOf, FaceStage, ToyHero } from "./me/ToyHero";
import { MOVE } from "./toy/moves";
import type { ToyStage } from "./toy/stage";
import "../styles/toy.css";
import "../styles/me.css";

export type Stats = { games: number; drinks: number; favorite: string | null; friends: number };
type Record_ = { history: HistoryRow[]; stats: Stats; games?: Record<string, number>; with?: Record<string, string[]>; people?: Record<string, There> };

/** /me, one of the site's four places (home/Dock.tsx): your 公仔, your friends (all of them at /me/friends), the evenings you played, the toy shelf, and this phone's settings. */
export function MePage({ tab }: { tab?: "friends" }) {
  return (
    <ToastProvider>
      <Profile tab={tab} />
    </ToastProvider>
  );
}

/** The same bar as the home page's, with the page's name in the wordmark's place. */
function MeHead({ children }: { children?: ReactNode }) {
  const { lang, setLang } = useStore();
  const zh = lang === "zh";
  return (
    <header className="home-head">
      <h1 className="me-title">{zh ? "我的" : "Me"}</h1>
      <div className="home-head-right">
        {children}
        <LangSwitch lang={lang} onSwitch={() => setLang(zh ? "en" : "zh")} />
      </div>
    </header>
  );
}

function Profile({ tab }: { tab?: "friends" }) {
  const { me, status, openSignIn } = useAccount();
  const { lang } = useStore();
  useEffect(() => setLight(me ? colorOfUser(me) : LIGHTS.me), [me?.ac, !me]);
  if (status === "loading") return <PageLoading lang={lang} />;
  if (!me)
    return (
      <div className="screen me">
        <MeHead />
        <div className="me-grid">
          <div className="me-top">
            <InviteHero me={null} lang={lang} onSignIn={() => openSignIn()} />
          </div>
          <div className="me-rest">
            <MeLinks />
          </div>
        </div>
      </div>
    );
  return tab === "friends" ? <FriendsPage me={me} /> : <Mine me={me} />;
}

function Mine({ me }: { me: SelfUser }) {
  const { status, setMe } = useAccount();
  const { lang } = useStore();
  const zh = lang === "zh";
  const [rec, setRec] = useState<Record_ | null>(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [safety, setSafety] = useState(false);
  const { lists, load, failed: friendsFailed } = useFriends();
  const { met, load: loadMet } = useMet();
  const stage = useRef<ToyStage | null>(null);

  const loadRecord = useCallback(async () => {
    setFailed(false);
    try {
      setRec(await api<Record_>("/me/history"));
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    if (status === "in") void loadRecord();
  }, [status, loadRecord]);
  useLive((e) => {
    if (e.t === "friends") void loadRecord();
  });

  // (an older rooms server doesn't say how often each game was played: counted from the rows it gives)
  const played = useMemo(() => rec?.games ?? (rec?.history ?? []).reduce<Record<string, number>>((n, r) => ({ ...n, [r.game]: (n[r.game] ?? 0) + 1 }), {}), [rec]);
  const shelf = useMemo(() => shelfOf(played), [played]);
  const color = colorOfUser(me);
  const toy = me.face === "toy" || (!me.face && me.toy) ? me.toy : undefined;

  // (a toy from before there was a picture of it at a table: drawn now, once, when it has said hello)
  useEffect(() => {
    if (!toy || me.seated !== false) return;
    const id = window.setTimeout(() => {
      const s = stage.current;
      if (s?.loaded) void import("./toy/pictures").then((m) => m.seatNow(s)).then(setMe, () => {});
    }, 6000);
    return () => window.clearTimeout(id);
  }, [toy, me.seated, setMe]);

  /** the toy as it stands, for the card */
  const snap = () => {
    const s = stage.current;
    if (!s?.loaded || !me.toy) return null;
    return trimmed(s.shot({ w: 900, h: 1080, view: "full", yaw: 10, move: me.toy.move, at: s.stillOf(me.toy.move) * MOVE[me.toy.move].loop }));
  };

  return (
    <div className="screen me" style={{ "--av": color, "--gel": color } as CSSProperties}>
      <MeHead>
        <Button tone="icon" icon={Pencil} label={zh ? "编辑资料" : "Edit profile"} onClick={() => setEditing(true)} />
      </MeHead>
      <div className="me-grid">
        <div className="me-top">
          {!toy && me.face !== "anime" && me.face !== "photo" ? (
            <InviteHero me={me} lang={lang} onKept={setMe} />
          ) : (
            <>
              <div className="me-hero">
                <BigName name={me.name} behind={!!toy}>{me.member && <MemberMark lang={lang} />}</BigName>
                {toy ? (
                  <ToyHero key="toy" toy={toy} color={color} still={cutOf(me)} label={zh ? "你的公仔，点一点，左右拖动可以转" : "Your Mini. Tap it, or drag sideways to turn it"} onStage={(s) => (stage.current = s)} />
                ) : (
                  <FaceStage user={me} label={zh ? "你的头像" : "Your avatar"} />
                )}
              </div>
              <div className="hero-foot">
                <Tags user={me} code={me.handle} lang={lang} />
                {me.bio && <p className="hero-bio">{me.bio}</p>}
                <div className="two">
                  <Button tone="quiet" block icon={IdCard} onClick={() => (sfx.tap(), setAdding(true))}>
                    {zh ? "名片" : "My card"}
                  </Button>
                  <Button block icon={Shirt} onClick={() => (sfx.tap(), go({ kind: "toy" }))}>
                    {me.toy ? (zh ? "换装" : "Dress up") : zh ? "捏个公仔" : "Make a Mini"}
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="me-rest">
          {/* a 换邮箱 waiting its three days, where whoever has this phone sees it (a change they didn't ask for, too) */}
          <EmailPending me={me} onChanged={setMe} />
          {/* a deletion waiting its 7 days, on every phone signed in to the account */}
          <DeletePending me={me} onChanged={setMe} />
          <BirthdayGift me={me} />
          <PrivacyNews me={me} onLook={() => setSafety(true)} />

          <FriendsRow lists={lists} met={met} failed={friendsFailed} lang={lang} onAdd={() => setAdding(true)} />

          <section className="me-sec">
            <Head title={zh ? "最近的局" : "Recent nights"} note={rec && rec.stats.games > 0 ? [zh ? `一共 ${rec.stats.games} 局` : `${rec.stats.games} games so far`, rec.stats.drinks ? (zh ? `喝了 ${rec.stats.drinks} 次` : `${rec.stats.drinks} drinks`) : ""].filter(Boolean).join(" · ") : undefined} />
            {rec ? (
              rec.history.length ? (
                <Nights rows={rec.history} me={me.name} lang={lang} mine={{ me, with: rec.with, people: rec.people }} />
              ) : (
                <EmptyState title={zh ? "还没有记录" : "Nothing yet"} body={zh ? "玩完一局，那一晚就记在这里。" : "Finish a game and that night is kept here."} action={{ label: zh ? "去开一局" : "Start a game", onClick: () => go({ kind: "home", tab: "party" }) }} />
              )
            ) : failed ? (
              <EmptyState tone="error" title={zh ? "没连上，检查一下网络" : "Couldn't connect. Check your connection"} action={{ label: zh ? "再试一次" : "Try again", onClick: () => void loadRecord() }} />
            ) : (
              <Skeleton lang={lang} lines={2} height="calc(var(--tap) * 2.6)" slowText={zh ? "网有点慢，马上就好" : "Slow connection, nearly there"} />
            )}
          </section>

          {rec && (
            <section className="me-sec">
              <Head title={zh ? "玩具架" : "Toy shelf"} note={shelf.dark.length ? (zh ? `玩过 ${shelf.lit.length} / ${shelf.all.length}，玩一个亮一个` : `${shelf.lit.length} of ${shelf.all.length}. Play one to light it up`) : zh ? `${shelf.all.length} 个全亮了` : `All ${shelf.all.length} lit`} />
              <Cabinet played={played} lang={lang} />
            </section>
          )}

          <MeLinks me={me} onSafety={() => setSafety(true)} />
        </div>
      </div>

      <EditProfile open={editing} onClose={() => setEditing(false)} me={me} setMe={setMe} lang={lang} />
      <AddFriend open={adding} onClose={() => setAdding(false)} me={me} met={met} lang={lang} snap={snap} onAsked={() => (void load(), void loadMet())} />
      <Safety open={safety} onClose={() => setSafety(false)} me={me} lang={lang} />
    </div>
  );
}
