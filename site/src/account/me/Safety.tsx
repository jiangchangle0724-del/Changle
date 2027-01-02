import { LogOut, Smartphone, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { Lang } from "../../i18n";
import { api, ApiError } from "../../lib/api";
import { Button } from "../../ui/Button";
import { Sheet } from "../../ui/Sheet";
import { useToast } from "../../ui/Toast";
import { useAccount, type SelfUser } from "../AccountContext";
import { EmailChange } from "../EmailChange";
import { SeenList, type Seen } from "../SeenList";

/** 账号与安全: the address you sign in with, the phones and places your account is used from, signing the others out, and leaving for good. */
export function Safety({ open, onClose, me, lang }: { open: boolean; onClose: () => void; me: SelfUser; lang: Lang }) {
  const zh = lang === "zh";
  const toast = useToast();
  const { setMe, signOut } = useAccount();
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState<"" | "others" | "out" | "delete">("");
  // (what the owner sees of where you sign in, you see too; nothing is said while it can't be read)
  const [seen, setSeen] = useState<Seen[]>([]);
  useEffect(() => {
    if (open) void api<{ seen: Seen[] }>("/me/seen").then((r) => setSeen(r.seen), () => {});
  }, [open]);

  const signOutOthers = async () => {
    setBusy("others");
    try {
      const waiting = !!me.emailPending;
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
            ? ` 还有 ${r.left} 部是在这部之后登录的，退不掉。能收到 ${me.email} 的信的话：在这部手机上退出，重新登录，再点一次。`
            : ` ${r.left} signed in after this phone and stay. If you still get mail at ${me.email}: sign out here, sign in again, then tap this once more.`;
      const gone = r.cancelled ? (zh ? " 等着的换邮箱是从退出的手机上发起的，也取消了。" : " The waiting email change was asked from a phone that's now signed out, so it's cancelled too.") : "";
      const kept = r.deleteCancelled ? (zh ? " 等着的删号是从退出的手机上发起的，也取消了。" : " The waiting deletion was asked from a phone that's now signed out, so it's cancelled too.") : "";
      toast(said + newer + gone + kept, r.left || r.cancelled || r.deleteCancelled ? { duration: 10000 } : { tone: "success" });
    } catch {
      toast(zh ? "没退出成，再试一次" : "That didn't go through. Try again", { tone: "danger" });
    } finally {
      setBusy("");
    }
  };

  const remove = async () => {
    setBusy("delete");
    let locked = false;
    const r = await api<{ waiting?: boolean; user?: SelfUser }>("/me", { method: "DELETE" }).catch((e) => ((locked = e instanceof ApiError && e.code === "locked"), null));
    setBusy("");
    // (nothing deleted or asked: the phone stays signed in, and says so)
    if (!r) return toast(locked ? (zh ? "站长的账号要先去后台用面容打开" : "The owner's account: unlock the back office first") : zh ? "没删成，再试一次" : "That didn't go through. Try again", { tone: "danger" });
    setDeleting(false);
    onClose();
    // (an account that has used MoneyLens waits 7 days, still signed in: the top of /me says when)
    if (r.waiting && r.user) {
      setMe(r.user);
      return toast(zh ? "7 天后删除。这期间随时可以取消。" : "It'll be deleted in 7 days. You can cancel any time before then.", { tone: "success" });
    }
    await signOut();
  };

  return (
    <>
      <Sheet open={open} onClose={onClose} lang={lang} title={zh ? "账号与安全" : "Account and security"} gel="var(--color-text)">
        <EmailChange me={me} onChanged={setMe} />
        {seen.length > 0 && (
          <section className="safe-seen">
            <h3>{zh ? "最近在哪里用过" : "Where it's been used lately"}</h3>
            <p className="hint">{zh ? "不认识的？先退出其他手机，再换个邮箱。地点是按网络估的。" : "Don't know one? Sign out the other phones, then change the email. Places are estimated from the network."}</p>
            <SeenList seen={seen} lang={lang} />
          </section>
        )}
        <div className="safe-list">
          {/* (a phone left signed in somewhere, or someone else's: this one stays, the rest sign out) */}
          <Button tone="quiet" block icon={Smartphone} busy={busy === "others"} onClick={() => void signOutOthers()}>
            {zh ? "退出其他手机" : "Sign out other phones"}
          </Button>
          <Button
            tone="quiet"
            block
            icon={LogOut}
            busy={busy === "out"}
            onClick={() => {
              setBusy("out");
              onClose();
              void signOut().finally(() => setBusy(""));
            }}
          >
            {zh ? "退出登录" : "Sign out"}
          </Button>
          {!me.deletePending && (
            <button type="button" className="link-btn danger" onClick={() => setDeleting(true)}>
              <Trash2 size={16} aria-hidden="true" /> {zh ? "删除账号" : "Delete account"}
            </button>
          )}
        </div>
      </Sheet>
      <Sheet
        open={deleting}
        onClose={() => setDeleting(false)}
        lang={lang}
        title={zh ? "删除账号？" : "Delete your account?"}
        footer={
          <div className="two">
            <Button tone="quiet" block onClick={() => setDeleting(false)}>
              {zh ? "算了" : "Keep it"}
            </Button>
            <Button tone="danger" block busy={busy === "delete"} onClick={() => void remove()}>
              {me.deleteWaits ? (zh ? "7 天后删除" : "Delete in 7 days") : zh ? "删除" : "Delete"}
            </Button>
          </div>
        }
      >
        <p className="say">
          {me.deleteWaits
            ? zh
              ? "这个账号用过心里有数，删除要等 7 天：这期间每部登录着的手机都看得到、能取消，你的邮箱也会收到一封可以取消的信。7 天后主页、公仔、头像、游戏记录、好友、聊天和心里有数里的记录都会删掉，找不回来。"
              : "This account has used MoneyLens, so deleting it waits 7 days: every phone you're signed in on shows it and can cancel it, and your email gets a mail that can cancel it too. After that, your profile, Mini, photo, game history, friends, chats and MoneyLens records are deleted for good."
            : zh
              ? "主页、公仔、头像、游戏记录、好友和聊天都会删掉，找不回来。"
              : "Your profile, Mini, photo, game history, friends and chats are deleted for good."}
        </p>
      </Sheet>
    </>
  );
}
