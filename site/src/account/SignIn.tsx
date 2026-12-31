import { ArrowLeft, Mail } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Sheet } from "../components/Sheet";
import { GOOGLE_SIGN_IN } from "../config";
import { api, ApiError } from "../lib/api";
import { sfx } from "../lib/sfx";
import { savedName } from "../online/config";
import { useStore } from "../store";
import { BlankBox, boxed } from "../ui/BlankBox";
import { ToastProvider } from "../ui/Toast";
import { useAccount, type SelfUser } from "./AccountContext";
import { goToGoogle, googleWorks } from "./google";
import { SignUpForm, type SignUpValues } from "./SignUpForm";

/** `ask`: which asking the code typed back is for; `busy`: the site has sent all the codes it can to newcomers today; `tie`: the Google account waiting for this mailbox's word */
export type Step = { k: "start" } | { k: "code"; email: string; ask?: string; busy?: boolean; dev?: string; tie?: string } | { k: "profile"; email: string; ticket: string; name?: string };

/** Sign in or sign up, over whatever page asked for it. */
export function SignInSheet() {
  return (
    <ToastProvider>
      <InSheet />
    </ToastProvider>
  );
}

function InSheet() {
  const { signInOpen, openSignIn } = useAccount();
  const { lang } = useStore();
  const zh = lang === "zh";
  const [profile, setProfile] = useState(false);
  // (a new start each time it opens; the old one stays up while the sheet slides away)
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (signInOpen) return;
    const id = window.setTimeout(() => (setTurn((n) => n + 1), setProfile(false)), 400);
    return () => window.clearTimeout(id);
  }, [signInOpen]);
  return (
    <Sheet open={signInOpen} onClose={() => openSignIn(false)} title={profile ? (zh ? "就差这一步" : "One last step") : zh ? "登录 / 注册" : "Sign in or sign up"} gel="#ff9cc5">
      <SignInSteps key={turn} next={location.pathname + location.search} onStep={(s) => setProfile(s.k === "profile")} onDone={() => openSignIn(false)} />
    </Sheet>
  );
}

const SAID: Record<string, [string, string]> = {
  email: ["邮箱格式不对", "That email doesn't look right"],
  wait: ["刚发过，稍等一下再试", "Just sent one. Give it a moment"],
  "slow-down": ["试得太频繁了，过一会儿再来", "Too many tries. Come back in a bit"],
  "no-mail": ["发邮件的服务还没设置好，过几天再来", "Email sign-in isn't set up yet. Check back soon"],
  "mail-failed": ["邮件没发出去，再试一次", "The email didn't go out. Try again"],
  wrong: ["验证码不对", "That code isn't right"],
  expired: ["验证码过期了，重新发一个", "That code expired. Send a new one"],
  "no-code": ["先发一个验证码", "Send a code first"],
  "too-many": ["错太多次了，重新发一个", "Too many wrong tries. Send a new one"],
  ticket: ["太久没完成，重新登录一次", "That took a while. Start again"],
  banned: ["这个账号被站长拉黑了", "The site's owner has shut this account out"],
  again: ["没发出去，再点一次", "That didn't go out. Press once more"],
  "shut-out": ["这个网络暂时登录不了。换个网络再试，比如用手机流量", "This network can't sign in for now. Try another, such as your phone's own data"],
  google: ["Google 那边没登成，再点一次，或者用邮箱", "Google didn't sign you in. Try again, or use your email"],
  cancelled: ["在 Google 那边取消了。再点一次，或者用邮箱", "You cancelled at Google. Try again, or use your email"],
};
export const said = (code: string, zh: boolean) => SAID[code]?.[zh ? 0 : 1] ?? (zh ? "出错了，检查一下网络" : "Something went wrong. Check your connection");

/**
 * Google, or an email code; then, for someone new, who they are. In a sheet, and on a page of its own
 * (/signin: SignInPage.tsx). `first`: a step to start at (back from Google); `next`: where Google
 * brings them back to.
 */
export function SignInSteps({ first, trouble, next, onStep, onDone }: { first?: Step; trouble?: string; next: string; onStep?(s: Step): void; onDone(): void }) {
  const { signedIn } = useAccount();
  const { lang } = useStore();
  const zh = lang === "zh";
  const [step, setStep] = useState<Step>(first ?? { k: "start" });
  const [email, setEmail] = useState(first && first.k !== "start" ? first.email : "");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(trouble ? said(trouble, zh) : "");
  const [wait, setWait] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLInputElement>(null);
  const [codeFocus, setCodeFocus] = useState(false);
  const goTo = (s: Step) => {
    setStep(s);
    onStep?.(s);
  };

  useEffect(() => {
    if (wait <= 0) return;
    const id = window.setTimeout(() => setWait((w) => w - 1), 1000);
    return () => window.clearTimeout(id);
  }, [wait]);

  const during = async (f: () => Promise<void>, onError?: () => void) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await f();
    } catch (e) {
      setError(said(e instanceof ApiError ? e.code : "", zh));
      onError?.();
    } finally {
      setBusy(false);
    }
  };

  const send = (to = email.trim(), tie = step.k === "code" ? step.tie : undefined) =>
    during(async () => {
      const d = await api<{ sent: boolean; ask?: string; busy?: boolean; dev?: string }>("/auth/code", { body: { email: to, lang, v: 2, ...boxed(box) } });
      goTo({ k: "code", email: to, ask: d.ask, busy: d.busy, dev: d.dev, tie });
      setCode(d.dev ?? "");
      setWait(45);
      sfx.pop();
      window.setTimeout(() => codeRef.current?.focus(), 350);
    });

  // back from Google with an address its mailbox has to answer for: the code goes out by itself
  const sentFirst = useRef(false);
  useEffect(() => {
    if (first?.k !== "code" || sentFirst.current) return;
    sentFirst.current = true;
    void send(first.email, first.tie);
  }, []);

  const verify = (c: string) =>
    during(
      async () => {
        if (step.k !== "code") return;
        const d = await api<{ token?: string; user?: SelfUser; ticket?: string }>("/auth/verify", { body: { email: step.email, code: c, ask: step.ask, tie: step.tie } });
        sfx.correct();
        if (d.token && d.user) {
          signedIn(d.token, d.user);
          onDone();
        } else if (d.ticket) goTo({ k: "profile", email: step.email, ticket: d.ticket });
      },
      () => {
        setCode("");
        sfx.wrong();
      },
    );

  const signUp = (v: SignUpValues) =>
    during(async () => {
      if (step.k !== "profile") return;
      const d = await api<{ token: string; user: SelfUser }>("/auth/signup", { body: { v: 2, ticket: step.ticket, ...v, phone: "", city: "", bio: "", ac: Math.floor(Math.random() * 10), adult: true } });
      signedIn(d.token, d.user);
      sfx.win();
      onDone();
    });

  if (step.k === "profile") return <SignUpForm name={step.name || savedName()} busy={busy} error={error} onSubmit={(v) => void signUp(v)} />;

  if (step.k === "code")
    return (
      <form
        className="stack signin"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.length === 6) void verify(code);
        }}
      >
        <button type="button" className="link-btn signin-back" onClick={() => (goTo({ k: "start" }), setError(""))}>
          <ArrowLeft size={14} /> {step.email}
        </button>
        <p className="signin-lead">
          {step.busy
            ? zh ? "今天来注册的人太多了。已经有账号的话，验证码发到你的邮箱了；还没有账号的，明天再来。" : "Lots of people signed up today. If you have an account, your code is in your email. If you don't yet, come back tomorrow."
            : step.tie
              ? zh ? "这个邮箱不是 Google 自己的，要确认一次现在还是你的：验证码发过去了，填进来。以后就不用了。" : "This address isn't Google's own, so once, a code to be sure it's still yours. It's in your email. You won't need it again."
              : zh ? "验证码发到你的邮箱了，填进来。看不到的话，查一下垃圾邮件。" : "We emailed you a 6-digit code. Not there? Check spam."}
        </p>
        <div className={`otp ${codeFocus ? "is-focused" : ""}`}>
          <input
            ref={codeRef}
            className="otp-input"
            value={code}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            aria-label={zh ? "验证码" : "Code"}
            onFocus={() => setCodeFocus(true)}
            onBlur={() => setCodeFocus(false)}
            onChange={(e) => {
              const c = e.target.value.replace(/\D/g, "").slice(0, 6);
              setCode(c);
              setError("");
              if (c.length === 6) void verify(c);
            }}
          />
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} className={`otp-box ${code[i] ? "is-filled" : ""} ${i === Math.min(code.length, 5) ? "is-next" : ""}`} aria-hidden="true">
              {code[i] ?? ""}
            </span>
          ))}
        </div>
        {step.dev && <p className="hint">dev code {step.dev}</p>}
        {error && <p className="form-error">{error}</p>}
        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={code.length !== 6 || busy}>
          {busy ? (zh ? "验证中" : "Checking") : zh ? "确认" : "Confirm"}
        </button>
        <button type="button" className="link-btn" disabled={wait > 0 || busy} onClick={() => void send(step.email)}>
          {wait > 0 ? (zh ? `${wait} 秒后可以重发` : `Resend in ${wait}s`) : zh ? "重发验证码" : "Send a new code"}
        </button>
      </form>
    );

  const google = GOOGLE_SIGN_IN && googleWorks();
  return (
    <form
      className="stack signin"
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <p className="signin-lead">{zh ? "没注册过也从这里走，一分钟就好。" : "New here? Same way in. It takes a minute."}</p>
      {google && (
        <>
          <button type="button" className="btn btn-moon btn-lg btn-block signin-google" disabled={busy} onClick={() => goToGoogle(next)}>
            {zh ? "用 Google 账号登录" : "Sign in with Google"}
          </button>
          <p className="signin-or">{zh ? "或者用邮箱" : "or with your email"}</p>
        </>
      )}
      <label className="field-label" htmlFor="si-email">
        {zh ? "邮箱" : "Email"}
      </label>
      <div className="field">
        <Mail size={18} className="muted" />
        <input id="si-email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => (setEmail(e.target.value), setError(""))} placeholder="you@example.com" enterKeyHint="send" />
      </div>
      <BlankBox box={box} />
      {error && <p className="form-error">{error}</p>}
      <button type="submit" className={`btn btn-lg btn-block ${google ? "btn-ghost" : "btn-primary"}`} disabled={!email.includes("@") || busy}>
        {busy ? (zh ? "发送中" : "Sending") : zh ? "发验证码" : "Send me a code"}
      </button>
    </form>
  );
}
