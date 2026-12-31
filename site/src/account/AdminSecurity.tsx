import { Copy, KeyRound, Lock, ScanFace, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import { OTPInput } from "../ui/OTPInput";
import { Skeleton } from "../ui/Skeleton";
import { useToast } from "../ui/Toast";
import { useAccount, type SelfUser } from "./AccountContext";
import { AdminTraps } from "./AdminTraps";
import { addKey, canUseKeys, keyTrouble, refusal, useKey } from "./passkey";

/**
 * 安全 in the back office (worker/passkeys.ts): a key behind the phone's own lock, without which a
 * sign-in no longer opens these pages, and a list of what was done here.
 */
type Key = { id: string; name: string; at: number; used: number };
type Line = { at: number; what: string; who: string; email: string; gone: boolean; detail: string; place: string };
type Reply = { keys: Key[]; locked: boolean; open: boolean; phones: number; log: Line[] };

const when = (at: number, zh: boolean) => new Intl.DateTimeFormat(zh ? "zh-CN" : "en-CA", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(at);

/** The back office on a phone no key has opened yet (or not since yesterday). */
export function AdminLocked() {
  const { setMe } = useAccount();
  const { lang } = useStore();
  const zh = lang === "zh";
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const open = async () => {
    setBusy(true);
    setError("");
    try {
      setMe((await useKey()).user);
    } catch (e) {
      setError(keyTrouble(e, zh));
    } finally {
      setBusy(false);
    }
  };
  const copy = () =>
    navigator.clipboard.writeText(`${location.origin}/admin`).then(
      () => toast(zh ? "复制好了，去浏览器里打开" : "Copied. Open it in your browser"),
      () => toast(`${location.origin}/admin`),
    );
  return (
    <section className="adm-locked">
      <span className="adm-locked-icon" aria-hidden="true">
        <Lock size={30} />
      </span>
      <h1>{zh ? "后台锁着" : "The back office is locked"}</h1>
      {canUseKeys() ? (
        <>
          <p>{zh ? "用你的面容或指纹打开。打开以后，这台手机一天内不用再开。" : "Open it with your face or fingerprint. This phone then stays open for a day."}</p>
          <Button icon={ScanFace} busy={busy} onClick={() => void open()}>
            {zh ? "用面容打开" : "Unlock"}
          </Button>
        </>
      ) : (
        <>
          <p>{zh ? "这个浏览器用不了面容（微信里就不行）。复制地址，去 Safari 或 Chrome 里打开。" : "This browser can't use your face or fingerprint (WeChat's can't). Copy the address and open it in Safari or Chrome."}</p>
          <Button icon={Copy} onClick={() => void copy()}>
            {zh ? "复制后台地址" : "Copy the address"}
          </Button>
        </>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <details className="adm-lost">
        <summary>{zh ? "钥匙都丢了？" : "Lost every key?"}</summary>
        <p>
          {zh
            ? "在 Cloudflare 打开 changle-rooms，设置里的 Variables and Secrets 加一个 Secret，名字 PASSKEYS_OFF，值 1。回来重新登录就能进，拿掉旧钥匙，加一把新的，再把那个 Secret 删掉。"
            : "In Cloudflare, open changle-rooms, Settings, Variables and Secrets, and add a Secret named PASSKEYS_OFF with the value 1. Sign in again and you're in: take the old key off, add a new one, then delete that Secret."}
        </p>
      </details>
    </section>
  );
}

type Step = { k: "idle" } | { k: "code"; ask: string; dev?: string } | { k: "ready"; ticket?: string };

export function AdminSecurity() {
  const { me, setMe, signedIn } = useAccount();
  const { lang } = useStore();
  const zh = lang === "zh";
  const toast = useToast();
  const [data, setData] = useState<Reply | null>(null);
  const [step, setStep] = useState<Step>({ k: "idle" });
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sure, setSure] = useState("");
  const [all, setAll] = useState(false);

  const load = useCallback(() => api<Reply>("/me/passkeys").then(setData, () => {}), []);
  useEffect(() => void load(), [load]);

  const during = async (f: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await f();
    } catch (e) {
      const why = refusal(e);
      setError(
        why === "wrong" || why === "no-code" ? (zh ? "验证码不对" : "That code isn't right") : why === "expired" || why === "too-many" ? (zh ? "验证码不能用了，重新发一个" : "That code no longer works. Send a new one") : keyTrouble(e, zh),
      );
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    const r = await api<{ ask?: string; dev?: string }>("/auth/code", { body: { email: me!.email, lang, v: 2 } });
    setCode("");
    setStep({ k: "code", ask: r.ask ?? "", dev: r.dev });
  };
  const add = () =>
    during(async () => {
      try {
        const user = await addKey(step.k === "ready" ? step.ticket : undefined);
        setMe(user);
        setStep({ k: "idle" });
        toast(zh ? "加好了" : "Added", { tone: "success" });
        await load();
      } catch (e) {
        // the first key: right after a code from the mailbox. The next ones: right after one was used.
        if (refusal(e) === "fresh") return send();
        if (refusal(e) !== "again") throw e;
        const r = await useKey(true);
        setMe(r.user);
        setStep({ k: "ready", ticket: r.ticket });
      }
    });
  const confirm = (typed: string) =>
    during(async () => {
      if (step.k !== "code") return;
      const r = await api<{ token?: string; user?: SelfUser }>("/auth/verify", { body: { email: me!.email, code: typed, ask: step.ask } });
      if (!r.token || !r.user) throw new Error("verify");
      signedIn(r.token, r.user);
      setStep({ k: "ready" });
    });
  const takeOff = (id: string) =>
    during(async () => {
      if (sure !== id) return setSure(id);
      setSure("");
      const go = (ticket?: string) => api<{ user: SelfUser }>("/me/passkeys/remove", { body: { id, ticket } });
      const r = await go().catch(async (e) => {
        if (refusal(e) === "fresh") {
          await send();
          return null;
        }
        if (refusal(e) !== "again") throw e;
        return go((await useKey(true)).ticket);
      });
      if (!r) return;
      setMe(r.user);
      await load();
    });
  const lockAll = () => during(async () => setMe((await api<{ user: SelfUser }>("/me/passkeys/lock", { body: {} })).user));

  const keys = data?.keys ?? [];
  const log = data?.log ?? [];
  return (
    <section className="adm-security" data-copy-off>
      <h2 className="adm-h">{zh ? "安全" : "Security"}</h2>
      {!data ? (
        <Skeleton lang={lang} shape="block" height="var(--tap)" slowText={zh ? "网有点慢，马上就好" : "Slow connection, nearly there"} />
      ) : (
        <>
          <div className={`adm-key${keys.length ? "" : " is-none"}`}>
            <span className="adm-key-icon" aria-hidden="true">
              {keys.length ? <Lock size={20} /> : <KeyRound size={20} />}
            </span>
            <div className="adm-switch-text">
              <strong>{keys.length ? (zh ? "后台上锁了" : "The back office is locked") : zh ? "给后台上把锁" : "Put a lock on the back office"}</strong>
              <span>
                {keys.length
                  ? zh
                    ? "要用你的面容或指纹才能打开，一台手机一天开一次。别人就算拿到你的登录或邮箱，也进不来。"
                    : "It takes your face or fingerprint, once a day on each phone. Someone with your sign-in, or your mailbox, still can't get in."
                  : zh
                    ? "现在登录了你的账号就能进后台。加一把面容钥匙，别人就算拿到你的登录或邮箱，也进不来。"
                    : "Anyone signed in as you can open it. With a key behind your face or fingerprint, your sign-in or your mailbox alone gets no one in."}
              </span>
            </div>
          </div>

          {step.k === "code" ? (
            <form
              className="stack adm-key-step"
              onSubmit={(e) => {
                e.preventDefault();
                if (code.length === 6) void confirm(code);
              }}
            >
              <p className="hint">{zh ? `先确认是你：验证码发到 ${me?.email} 了，填进来。` : `First, a code to be sure it's you. It went to ${me?.email}.`}</p>
              <OTPInput value={code} onChange={(v) => (setCode(v), setError(""))} onComplete={(v) => void confirm(v)} label={zh ? "验证码" : "The code"} autoFocus />
              {step.dev && <p className="hint">dev code {step.dev}</p>}
              <div className="adm-key-actions">
                <Button tone="quiet" onClick={() => (setStep({ k: "idle" }), setError(""))}>
                  {zh ? "先不加" : "Not now"}
                </Button>
                <Button tone="quiet" busy={busy} onClick={() => void during(send)}>
                  {zh ? "重新发" : "Send again"}
                </Button>
              </div>
            </form>
          ) : (
            <div className="adm-key-actions">
              {canUseKeys() ? (
                <Button icon={ScanFace} tone={keys.length && step.k === "idle" ? "quiet" : "primary"} busy={busy} onClick={() => void add()}>
                  {step.k === "ready" ? (zh ? "认出你了，点这里加钥匙" : "It's you. Tap to add the key") : keys.length ? (zh ? "再加一把" : "Add another") : zh ? "加面容钥匙" : "Add a key"}
                </Button>
              ) : (
                <p className="hint">{zh ? "这个浏览器加不了钥匙（微信里就不行）。用 Safari 或 Chrome 打开这一页。" : "This browser can't add a key (WeChat's can't). Open this page in Safari or Chrome."}</p>
              )}
              {!!keys.length && (
                <Button tone="quiet" icon={Lock} busy={busy} onClick={() => void lockAll()}>
                  {zh ? "全部锁上" : "Lock every phone"}
                </Button>
              )}
            </div>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          {!!keys.length && (
            <ul className="adm-list">
              {keys.map((k) => (
                <li key={k.id} className="adm-row">
                  <span className="adm-device" aria-hidden="true">
                    <KeyRound size={17} />
                  </span>
                  <div className="adm-who">
                    <span className="adm-name">{k.name || (zh ? "一把钥匙" : "A key")}</span>
                    <span className="adm-sub">{zh ? `${when(k.at, zh)} 加的 · 上次用 ${when(k.used, zh)}` : `Added ${when(k.at, zh)} · last used ${when(k.used, zh)}`}</span>
                  </div>
                  <div className="seat-row-actions">
                    <button type="button" className={`btn btn-sm ${sure === k.id ? "btn-porcelain" : "btn-ghost"}`} disabled={busy} onClick={() => void takeOff(k.id)}>
                      <Trash2 size={14} aria-hidden="true" /> {sure === k.id ? (zh ? "确定拿掉" : "Really remove") : zh ? "拿掉" : "Remove"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="hint adm-empty">
            {zh ? `${data.phones} 台手机或电脑登录着你的账号。不认识的，去「我的」点「退出其他手机」。` : `You're signed in on ${data.phones} ${data.phones === 1 ? "phone or computer" : "phones and computers"}. One you don't know? Tap "Sign out other phones" on your page.`}
          </p>

          {!!log.length && (
            <>
              <h3 className="adm-log-h">{zh ? "这里做过的事" : "What was done here"}</h3>
              <ul className="adm-log">
                {(all ? log : log.slice(0, 5)).map((l, i) => (
                  <li key={`${l.at}-${i}`}>
                    <span>{sayLine(l, zh)}</span>
                    <small>{[when(l.at, zh), l.place].filter(Boolean).join(" · ")}</small>
                  </li>
                ))}
              </ul>
              {log.length > 5 && (
                <button type="button" className="link-btn" onClick={() => setAll(!all)}>
                  {all ? (zh ? "收起来" : "Show fewer") : zh ? `全部 ${log.length} 条` : `All ${log.length}`}
                </button>
              )}
            </>
          )}
          <AdminTraps />
        </>
      )}
    </section>
  );
}

const SAID: Record<string, [string, string]> = {
  unlock: ["打开了后台", "Opened the back office"],
  "new-phone": ["你的账号在一台新设备上登录了", "Your account signed in on a new device"],
  "key-add": ["加了一把钥匙", "Added a key"],
  "key-remove": ["拿掉了一把钥匙", "Removed a key"],
  kick: ["踢出", "Kicked"],
  "ban on": ["拉黑", "Banned"],
  "ban off": ["解除拉黑", "Unbanned"],
  "pause on": ["暂停了全站", "Paused the site"],
  "pause off": ["恢复了全站", "Reopened the site"],
  members: ["送会员", "Gave a membership"],
  "members end": ["结束会员", "Ended a membership"],
  copy: ["改字", "Changed words"],
  "doors on": ["进门先登录，打开", "Sign-in at the door, on"],
  "doors off": ["进门先登录，关掉", "Sign-in at the door, off"],
  scenes: ["审剧本", "Decided on a scene"],
  "sf/reports": ["审一本正经的题", "Decided on card reports"],
  "delete/cancel": ["取消了删号", "Cancelled an account deletion"],
  "email/cancel": ["取消了换邮箱", "Cancelled an email change"],
  "email/revert": ["把邮箱改了回去", "Put an email back"],
  "stripe/setup": ["设置了 Stripe", "Set up Stripe"],
  "traps/in": ["放行了一个网络", "Let a network back in"],
};
/** One line of the list: what, to whom, and the few words that go with it. */
export function sayLine(l: Pick<Line, "what" | "who" | "email" | "gone" | "detail">, zh: boolean): string {
  const parts = l.detail.split(" · ").filter(Boolean);
  const turn = parts.find((p) => p === "on" || p === "off" || p === "end");
  const said = SAID[`${l.what} ${turn}`] ?? SAID[l.what];
  const rest = parts
    .filter((p) => p !== turn)
    .map((p) => (p === "life" ? (zh ? "终身" : "lifetime") : /^\d+m$/.test(p) ? (zh ? `${p.slice(0, -1)} 个月` : `${p.slice(0, -1)} months`) : p));
  const who = l.gone ? (zh ? "（账号已删）" : "(account gone)") : [l.who, l.email && l.email !== l.who ? l.email : ""].filter(Boolean).join(" ");
  const about = [who, ...rest].filter(Boolean).join(" · ");
  return `${said ? said[zh ? 0 : 1] : l.what}${about ? `${zh ? "：" : ": "}${about}` : ""}`;
}
