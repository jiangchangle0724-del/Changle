// Signing in to changle.ca, as a sheet over wherever it's needed: a code by email (which works inside
// WeChat too), or Google (over the site's own page, /signin, and back here). A friend's table needs
// neither; opening one does past the day's few free ones, or as soon as the door is shut
// (site/src/lib/door.ts).
import { Mail } from "lucide-preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { goToGoogle, googleWorks } from "../../../../../site/src/account/google";
import { getLang, t, type Key } from "../i18n";
import { keepSession, signIn } from "../session";
import { Btn, Message } from "./common";
import { Sheet } from "./Sheet";

/** What the site's sign-in answers when it says no, as words. */
const WHY: Record<string, Key> = {
  email: "signErrEmail",
  wait: "signErrWait",
  "slow-down": "signErrSlow",
  "too-many": "signErrMany",
  wrong: "signErrWrong",
  expired: "signErrExpired",
  "no-code": "signErrExpired",
  banned: "signErrBanned",
  network: "offline",
};

/** This page, to come back to: with what its link said (which ticket, what day), without a failed sign-in's word. */
const here = () => {
  const q = new URLSearchParams(location.search);
  q.delete("login");
  const said = q.toString();
  return location.pathname + (said && `?${said}`);
};

export function SignIn({ why, close, done }: { why?: Key; close: () => void; done: () => void }) {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Key | null>(null);
  /** The address has no account yet. */
  const [fresh, setFresh] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const leave = useRef<(() => void) | null>(null);
  useEffect(() => { if (sentTo) field.current?.focus(); }, [sentTo]);

  const fail = (error: string) => setProblem(WHY[error] ?? "signErrOther");
  const send = async () => {
    const to = email.trim();
    if (!to || busy) return;
    setBusy(true);
    setProblem(null);
    const got = await signIn<{ sent: boolean; dev?: string }>("code", { email: to, lang: getLang() });
    setBusy(false);
    if (!got.ok) return fail(got.error);
    setCode(got.data.dev ?? "");
    setSentTo(to);
  };
  const check = async (typed: string) => {
    if (!sentTo || busy) return;
    setBusy(true);
    setProblem(null);
    const got = await signIn<{ token?: string; ticket?: string }>("verify", { email: sentTo, code: typed });
    setBusy(false);
    if (!got.ok) {
      setCode("");
      return fail(got.error);
    }
    if (!got.data.token) return setFresh(true);
    if (!keepSession(got.data.token)) return setProblem("signErrStore");
    done();
    leave.current?.();
  };

  return (
    <Sheet title={t("signIn")} close={close} leave={leave}>
      <div class="signin">
        <p class="muted center">{t(why ?? "signWhy")}</p>
        {googleWorks() && (
          <>
            <button type="button" class="btn wide press google-btn" onClick={() => goToGoogle(here())}><GoogleMark />{t("login")}</button>
            <p class="or"><span>{t("or")}</span></p>
          </>
        )}
        {fresh ? (
          <>
            <Message>{t("signNew", { email: sentTo ?? "" })}</Message>
            <a class="btn primary wide press" href={`/signin?next=${encodeURIComponent(here())}`}>{t("signUp")}</a>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void (sentTo ? check(code) : send());
            }}
          >
            {!sentTo ? (
              <>
                <input type="email" name="email" inputMode="email" autocomplete="email" autocapitalize="none" enterKeyHint="send" maxLength={200} placeholder={t("signEmail")} aria-label={t("signEmail")} value={email} onInput={(e) => setEmail((e.target as HTMLInputElement).value)} />
                <button type="submit" class="btn wide press" disabled={busy || !email.trim()}><Mail aria-hidden="true" />{t(busy ? "signBusy" : "signSend")}</button>
              </>
            ) : (
              <>
                <p class="small muted">{t("signSent", { email: sentTo })}</p>
                <input
                  ref={field} type="text" name="code" class="code-input" inputMode="numeric" autocomplete="one-time-code" pattern="[0-9]*" maxLength={6} aria-label={t("signCode")} placeholder="······" value={code}
                  onInput={(e) => {
                    const v = (e.target as HTMLInputElement).value.replace(/\D/g, "");
                    setCode(v);
                    // Six digits are the whole code: no button to look for.
                    if (v.length === 6) void check(v);
                  }}
                />
                <Btn wide disabled={busy || code.length < 6} onClick={() => void check(code)}>{t(busy ? "signBusy" : "signCheck")}</Btn>
                <Btn kind="quiet" wide onClick={() => (setSentTo(null), setProblem(null))}>{t("signOther")}</Btn>
              </>
            )}
          </form>
        )}
        {problem && <Message error>{t(problem)}</Message>}
      </div>
    </Sheet>
  );
}

/** Google's own mark, in its own colors, as its sign-in rules ask. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" class="google-mark" aria-hidden="true" focusable="false">
      <path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z" />
      <path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z" />
      <path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.970-6.190z" />
      <path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z" />
    </svg>
  );
}
