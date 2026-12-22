import { ChevronRight, Copy, LogOut, Pencil, PersonStanding, ShieldCheck, Smartphone, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Sheet } from "../components/Sheet";
import { api, ApiError } from "../lib/api";
import { LIGHTS, setLight } from "../lib/motion";
import { sfx } from "../lib/sfx";
import { useStore } from "../store";
import { API } from "../config";
import { isOwner, useAccount, useLive, type SelfUser } from "./AccountContext";
import type { Drawn } from "./avatar/Maker";
import { figureBody } from "./avatar/pics";
import { Face } from "./avatar/Face";
import { FriendsPanel, useFriends } from "./Friends";
import { FavoriteGame, HistoryList, type HistoryRow } from "./History";
import { BirthdayGift } from "./BirthdayGift";
import { DeletePending } from "./DeletePending";
import { EmailChange, EmailPending } from "./EmailChange";
import { ProfileForm } from "./ProfileForm";
import { MemberMark } from "./MemberMark";
import { MeLinks } from "./MeLinks";
import { MemberRow } from "./MemberRow";
import { Art } from "../ui/Art";
import { LangSwitch } from "../ui/LangSwitch";
import { PageLoading } from "../games/GameLoading";
import { EmptyState } from "../ui/EmptyState";
import { Skeleton } from "../ui/Skeleton";
import { ToastProvider, useToast } from "../ui/Toast";

export type Stats = { games: number; drinks: number; favorite: string | null; friends: number };

export const GENDER_LABEL: Record<string, [string, string]> = { female: ["女", "Female"], male: ["男", "Male"], nonbinary: ["非二元", "Non-binary"], private: ["", ""] };

/** /me, one of the site's four places (home/Dock.tsx): your profile, the games you played, your friends (/me/friends), this phone's settings. */
export function MePage() {
  return <ToastProvider><Profile /></ToastProvider>;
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

function Profile() {
  const toast = useToast();
  const { me, status, openSignIn, signOut, setMe } = useAccount();
  const { lang } = useStore();
  const zh = lang === "zh";
  const [tab, setTab] = useState<"history" | "friends">(() => (window.location.pathname.endsWith("/friends") ? "friends" : "history"));
  const [hist, setHist] = useState<{ history: HistoryRow[]; stats: Stats } | null>(null);
  const [historyFailed, setHistoryFailed] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const signOutOthers = async () => {
    try {
      const waiting = !!me?.emailPending;
      const r = await api<{ out: number; left: number; cancelled: boolean; deleteCancelled?: boolean; user: SelfUser }>("/me/sessions/others", { method: "POST", body: {} });
      setMe(r.user);
      const said = r.out ? (zh ? `别的 ${r.out} 部手机已经退出登录。` : `Signed out on ${r.out} other phone${r.out === 1 ? "" : "s"}.`) : zh ? "没有更早登录的手机。" : "No phone signed in before this one.";
      // (only phones signed in before this one go: one signed in later stays, so a stolen session can't
      // sign out the owner's new one. Signing in again gets the rest, but only with mail at the address:
      // not said while a change waits, when it may be lost)
      const newer = !r.left
        ? ""
        : waiting
          ? zh
            ? ` 还有 ${r.left} 部是在这部之后登录的，退不掉。`
            : ` ${r.left} signed in after this phone and stay.`
          : zh
            ? ` 还有 ${r.left} 部是在这部之后登录的，退不掉。能收到 ${me?.email} 的信的话：在这部手机上退出，重新登录，再点一次。`
            : ` ${r.left} signed in after this phone and stay. If you still get mail at ${me?.email}: sign out here, sign in again, then tap this once more.`;
      const gone = r.cancelled ? (zh ? " 等着的换邮箱是从退出的手机上发起的，也取消了。" : " The waiting email change was asked from a phone that's now signed out, so it's cancelled too.") : "";
      const kept = r.deleteCancelled ? (zh ? " 等着的删号是从退出的手机上发起的，也取消了。" : " The waiting deletion was asked from a phone that's now signed out, so it's cancelled too.") : "";
      toast(said + newer + gone + kept, r.left || r.cancelled || r.deleteCancelled ? { duration: 10000 } : { tone: "success" });
    } catch {
      toast(zh ? "没退出成，再试一次" : "That didn't go through. Try again", { tone: "danger" });
    }
  };
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const { lists, load, failed: friendsFailed, loading: friendsLoading } = useFriends();
  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryFailed(false);
    try {
      setHist(await api<{ history: HistoryRow[]; stats: Stats }>("/me/history"));
    } catch {
      setHistoryFailed(true);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => setLight(LIGHTS.me), []);
  useEffect(() => {
    if (status !== "in") return;
    void loadHistory();
  }, [status, loadHistory]);
  useLive((e) => {
    if (e.t === "friends") void loadHistory();
  });

  if (status === "loading") return <PageLoading lang={lang} />;
  if (!me)
    return (
      <div className="screen me">
        <MeHead />
        <section className="me-out">
          <Art name="wave" set="mascot" eager />
          <h2>{zh ? "给自己留个座" : "Save yourself a seat"}</h2>
          <p>{zh ? "登录以后，头像出现在每一桌上，玩过的都有记录，还能加好友聊天。不登录也能玩所有游戏。" : "Sign in and your face shows at every table, your games are saved, and you can add friends and chat. Every game works without it."}</p>
          <button type="button" className="btn btn-moon btn-lg btn-block" onClick={() => openSignIn()}>
            {zh ? "登录 / 注册" : "Sign in or sign up"}
          </button>
        </section>
        <MeLinks member />
      </div>
    );

  const incoming = lists?.incoming.length ?? 0;
  const unread = lists?.friends.reduce((n, f) => n + f.unread, 0) ?? 0;
  const gender = GENDER_LABEL[me.gender]?.[zh ? 0 : 1];

  const save = async (v: Parameters<Parameters<typeof ProfileForm>[0]["onSubmit"]>[0]) => {
    setBusy(true);
    setError("");
    try {
      const d = await api<{ user: SelfUser }>("/me", { method: "PUT", body: v });
      setMe(d.user);
      setEditing(false);
      sfx.correct();
    } catch (e) {
      setError(e instanceof ApiError && e.status < 500 ? (zh ? "没保存上，检查一下填的内容" : "Couldn't save. Check the fields") : (zh ? "没保存上，检查一下网络" : "Couldn't save. Check your connection"));
    } finally {
      setBusy(false);
    }
  };

  const photo = async (b: Blob) => {
    try {
      const d = await api<{ user: SelfUser }>("/me/avatar", { method: "PUT", raw: b, type: "image/jpeg" });
      setMe(d.user);
      sfx.pop();
    } catch {
      toast(zh ? "照片没传上去，换一张试试" : "The photo didn't upload. Try another");
    }
  };

  const keepFigure = async (f: Drawn) => {
    try {
      const body = await figureBody(f);
      const d = await api<{ user: SelfUser }>("/me/figure", { method: "PUT", body });
      setMe(d.user);
      sfx.pop();
    } catch {
      toast(zh ? "头像没存上，再试一次" : "The avatar didn't save. Try again");
    }
  };

  const showFigure = async () => {
    try {
      setMe((await api<{ user: SelfUser }>("/me/figure/use", { method: "POST", body: {} })).user);
      sfx.pop();
    } catch {
      toast(zh ? "没换过来，再试一次" : "That didn't switch. Try again");
    }
  };

  return (
    <div className="screen me">
      <MeHead>
        <button type="button" className="icon-btn" onClick={() => setEditing(true)} aria-label={zh ? "编辑主页" : "Edit profile"}>
          <Pencil size={19} />
        </button>
      </MeHead>
      <header className="me-head">
        <Face user={me} />
        <div className="me-id">
          <h2 className="me-name">
            {me.name}
            {me.member && <MemberMark lang={lang} />}
          </h2>
          <p className="me-tags">
            {me.city && <span className="tag">{me.city}</span>}
            {gender && <span className="tag">{gender}</span>}
            <button
              type="button"
              className="tag tag-code"
              onClick={() => {
                void navigator.clipboard?.writeText(me.handle).catch(() => {});
                setCopied(true);
                sfx.pop();
                window.setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? (zh ? "复制好了" : "Copied") : `${zh ? "好友码" : "Code"} ${me.handle}`}
              <Copy size={12} />
            </button>
          </p>
        </div>
      </header>
      {me.bio && <p className="me-bio">{me.bio}</p>}
      {/* a 换邮箱 waiting its three days, where whoever has this phone sees it (a change they didn't ask for, too) */}
      <EmailPending me={me} onChanged={setMe} />
      {/* a deletion waiting its 7 days, on every phone signed in to the account */}
      <DeletePending me={me} onChanged={setMe} />
      <BirthdayGift me={me} />
      {/* your membership, or the free uses you have left (docs/membership.md) */}
      <MemberRow me={me} lang={lang} />
      {/* the 3D figure, for the owner while it's a prototype: up here, where it's seen (Steve, Nov 18) */}
      {isOwner(me) && (
        <a className="me-3d" href="/me/figure">
          <span className="me-3d-icon" aria-hidden="true">
            <PersonStanding size={20} />
          </span>
          <span className="me-3d-text">
            <strong>{zh ? "3D 小人" : "3D figure"}</strong>
            <small>{zh ? "摆动作、捏脸、换衣服" : "Moves, face, build and clothes"}</small>
          </span>
          <ChevronRight size={18} aria-hidden="true" />
        </a>
      )}

      {!hist && historyLoading ? <Skeleton lang={lang} shape="block" height="var(--tap)" slowText={zh ? "网有点慢，马上就好" : "Slow connection, nearly there"} /> : <div className="stats">
        <div className="stat">
          <strong className="tabular">{hist?.stats.games ?? "–"}</strong>
          <span>{zh ? "局游戏" : "games"}</span>
        </div>
        <div className="stat">
          <strong className="tabular">{hist?.stats.drinks ?? "–"}</strong>
          <span>{zh ? "次惩罚" : "penalties"}</span>
        </div>
        <div className="stat">
          <strong className="tabular">{lists?.friends.length ?? "–"}</strong>
          <span>{zh ? "个好友" : "friends"}</span>
        </div>
      </div>}
      <FavoriteGame id={hist?.stats.favorite ?? null} />

      <div
        className="seg me-tabs"
        role="tablist"
        aria-label={zh ? "个人主页" : "Profile"}
        onKeyDown={(e) => {
          const tabs = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
          const current = tabs.indexOf(document.activeElement as HTMLButtonElement);
          if (current < 0) return;
          const next = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : e.key === "ArrowRight" ? (current + 1) % tabs.length : e.key === "ArrowLeft" ? (current + tabs.length - 1) % tabs.length : -1;
          if (next < 0) return;
          e.preventDefault();
          tabs[next].focus();
          setTab(next === 0 ? "history" : "friends");
        }}
      >
        <button type="button" role="tab" id="me-history-tab" aria-controls="me-history-panel" aria-selected={tab === "history"} tabIndex={tab === "history" ? 0 : -1} onClick={() => setTab("history")}>
          {zh ? "游戏记录" : "Games"}
        </button>
        <button type="button" role="tab" id="me-friends-tab" aria-controls="me-friends-panel" aria-selected={tab === "friends"} tabIndex={tab === "friends" ? 0 : -1} onClick={() => setTab("friends")}>
          {zh ? "好友" : "Friends"}
          {incoming + unread > 0 && <span className="badge">{incoming + unread}</span>}
        </button>
      </div>

      <div role="tabpanel" id="me-history-panel" aria-labelledby="me-history-tab" hidden={tab !== "history"} tabIndex={0}>
        {tab === "history" && (historyFailed ? <EmptyState tone="error" title={zh ? "没连上，检查一下网络" : "Couldn't connect. Check your connection"} action={{ label: zh ? "再试一次" : "Try again", onClick: () => void loadHistory() }} /> : historyLoading && !hist ? <Skeleton lang={lang} lines={4} height="var(--tap)" slowText={zh ? "网有点慢，马上就好" : "Slow connection, nearly there"} /> : <HistoryList rows={hist?.history ?? []} />)}
      </div>
      <div role="tabpanel" id="me-friends-panel" aria-labelledby="me-friends-tab" hidden={tab !== "friends"} tabIndex={0}>
        {tab === "friends" && <FriendsPanel lists={lists} failed={friendsFailed} loading={friendsLoading} reload={() => void load()} />}
      </div>

      <MeLinks />

      <div className="me-foot">
        {isOwner(me) && (
          <a className="btn btn-moon btn-sm" href="/admin">
            <ShieldCheck size={15} />
            {zh ? "后台" : "Back office"}
          </a>
        )}
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => void signOut()}>
          <LogOut size={15} />
          {zh ? "退出登录" : "Sign out"}
        </button>
        {/* (a phone left signed in somewhere, or someone else's: this one stays, the rest sign out) */}
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => void signOutOthers()}>
          <Smartphone size={15} />
          {zh ? "退出其他手机" : "Sign out other phones"}
        </button>
        {!me.deletePending && (
          <button type="button" className="link-btn danger" onClick={() => setDeleting(true)}>
            <Trash2 size={14} /> {zh ? "删除账号" : "Delete account"}
          </button>
        )}
      </div>

      <Sheet open={editing} onClose={() => setEditing(false)} title={zh ? "编辑主页" : "Edit profile"} gel="#ff9cc5">
        <EmailChange me={me} onChanged={setMe} />
        <ProfileForm
          uid={me.id}
          av={me.av}
          initial={{ name: me.name, phone: me.phone, city: me.city, gender: me.gender, bio: me.bio, ac: me.ac, age: me.age ?? "", birthday: me.birthday ?? "" }}
          show={me.figure ? "anime" : me.av > 0 ? "photo" : "none"}
          figure={me.figure ? { round: `${API}/avatar/${me.id}?v=${me.av}`, full: `${API}/figure/${me.id}?v=${me.av}` } : null}
          hasFigure={!!me.hasFigure}
          choices={me.choices}
          busy={busy}
          error={error}
          onFigure={(f) => void keepFigure(f)}
          onUseFigure={() => void showFigure()}
          onPhoto={(b) => void photo(b)}
          onRemovePhoto={() => void api<{ user: SelfUser }>("/me/avatar", { method: "DELETE" }).then((d) => setMe(d.user), () => toast(zh ? "没成功，再试一次" : "That didn't go through. Try again"))}
          onSubmit={(v) => void save(v)}
        />
      </Sheet>

      <Sheet open={deleting} onClose={() => setDeleting(false)} title={zh ? "删除账号" : "Delete account"}>
        <p style={{ marginBottom: 16 }}>
          {me.deleteWaits
            ? zh
              ? "这个账号用过心里有数，删除要等 7 天：这期间每部登录着的手机都看得到、能取消，你的邮箱也会收到一封可以取消的信。7 天后主页、头像、游戏记录、好友、聊天和心里有数里的记录都会删掉，找不回来。"
              : "This account has used MoneyLens, so deleting it waits 7 days: every phone you're signed in on shows it and can cancel it, and your email gets a mail that can cancel it too. After that, your profile, photo, game history, friends, chats and MoneyLens records are deleted for good."
            : zh
              ? "主页、头像、游戏记录、好友和聊天都会删掉，找不回来。"
              : "Your profile, photo, game history, friends and chats are deleted for good."}
        </p>
        <div className="row" style={{ gap: 10 }}>
          <button type="button" className="btn btn-ghost btn-block" onClick={() => setDeleting(false)}>
            {zh ? "算了" : "Keep it"}
          </button>
          <button
            type="button"
            className="btn btn-penalty btn-block"
            onClick={async () => {
              let locked = false;
              const r = await api<{ waiting?: boolean; user?: SelfUser }>("/me", { method: "DELETE" }).catch((e) => ((locked = e instanceof ApiError && e.code === "locked"), null));
              // (nothing deleted or asked: the phone stays signed in, and says so)
              if (!r) {
                toast(locked ? (zh ? "站长的账号要先去后台用面容打开" : "The owner's account: unlock the back office first") : zh ? "没删成，再试一次" : "That didn't go through. Try again", { tone: "danger" });
                return;
              }
              setDeleting(false);
              // (an account that has used MoneyLens waits 7 days, still signed in: the top of /me says when)
              if (r.waiting && r.user) {
                setMe(r.user);
                toast(zh ? "7 天后删除。这期间随时可以取消。" : "It'll be deleted in 7 days. You can cancel any time before then.", { tone: "success" });
                return;
              }
              await signOut();
            }}
          >
            {me.deleteWaits ? (zh ? "7 天后删除" : "Delete in 7 days") : zh ? "删除" : "Delete"}
          </button>
        </div>
      </Sheet>
    </div>
  );
}
