// Signing in on a merchant's page, without going to the site and back: the site's own sign-in
// (a code by email, site/worker/hub.ts: POST /api/auth/code, then /api/auth/verify, at the rooms
// server, accountServer in ../api.ts), asked from here, and the session kept where the site keeps it,
// so both are signed in (the rooms server keeps it in its cookie too). An email with no account yet
// gets one right here (Steve, 2026-12-13: a merchant signs up before asking for a shop): the few
// things the site's sign-up needs (POST /api/auth/signup with the code's ticket: a name, a phone, a
// city, who they are, 19 or older); the rest of the profile (a picture) is at changle.ca, any time.

import { useEffect, useRef, useState } from "preact/hooks";
import { accountServer } from "../api";
import { getLang, t, type Key } from "../i18n";
import { typedDigits, typedEmail } from "../../engine/text";
import { IconCheck, useLang } from "./common";

/** What the site's sign-in answers when it says no, as words. */
const WORDS: Record<string, Parameters<typeof t>[0]> = {
  email: "signInErrEmail",
  wait: "signInErrWait",
  "slow-down": "signInErrSlow",
  "too-many": "signInErrTooMany",
  "no-mail": "signInErrMail",
  "mail-failed": "signInErrMail",
  wrong: "signInErrWrong",
  expired: "signInErrExpired",
  "no-code": "signInErrExpired",
  banned: "signInErrBanned",
  network: "netDown",
};

async function account<T>(path: "code" | "verify" | "signup", body: Record<string, unknown>): Promise<T> {
  let res: Response;
  try {
    // (the site's sign-in also keeps a cookie of its own, as when signing in on the site)
    res = await fetch(`${accountServer()}/api/auth/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), credentials: "include", cache: "no-store" });
  } catch {
    throw new Error("network");
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) throw new Error(String(data?.error ?? res.status));
  return data;
}

/**
 * The code is in the mail, and the way to it leads out of here: a phone short of memory opens the page afresh on the way
 * back (an app on an iPhone's home screen nearly always), and asked for the email again, with the code for it in hand. So
 * who was written to is kept as long as a code is good for (site/worker/hub.ts).
 */
const SENT = "tuan.signin";
const GOOD_FOR = 10 * 60_000;
function writtenTo(): string | null {
  try {
    const { email, at } = JSON.parse(localStorage.getItem(SENT) ?? "{}") as { email?: unknown; at?: unknown };
    return typeof email === "string" && typeof at === "number" && Date.now() >= at && Date.now() - at < GOOD_FOR ? email : null;
  } catch {
    return null;
  }
}
/** null: nobody, any more */
function keepWritten(email: string | null): void {
  try {
    if (email) localStorage.setItem(SENT, JSON.stringify({ email, at: Date.now() }));
    else localStorage.removeItem(SENT);
  } catch {
    // (a phone that keeps nothing asks again)
  }
}

export function SignInForm({ onIn }: { onIn: () => void }) {
  useLang();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState(writtenTo);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Key | null>(null);
  /** the code was right and the address has no account yet: the ticket to make one with */
  const [ticket, setTicket] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const codeField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const say = (e: unknown) => setProblem(WORDS[e instanceof Error ? e.message : ""] ?? "failed");

  async function send(to: string) {
    if (!to || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const got = await account<{ sent: boolean; dev?: string }>("code", { email: to, lang: getLang() });
      setSentTo(to);
      keepWritten(to);
      // (a test server says the code instead of mailing it)
      setCode(got.dev ?? "");
      setWait(45);
      setTimeout(() => codeField.current?.focus(), 50);
    } catch (e) {
      say(e);
    }
    setBusy(false);
  }

  async function check() {
    if (!sentTo || busy || !/^\d{4,8}$/.test(code.trim())) return void setProblem("signInErrWrong");
    setBusy(true);
    setProblem(null);
    try {
      const got = await account<{ token?: string; ticket?: string }>("verify", { email: sentTo, code: code.trim() });
      if (got.token) {
        try {
          localStorage.setItem("changle.session", got.token);
        } catch {
          setBusy(false);
          return void setProblem("signInErrStore");
        }
        keepWritten(null);
        setBusy(false);
        return onIn();
      }
      if (typeof got.ticket === "string") setTicket(got.ticket);
    } catch (e) {
      say(e);
      setCode("");
    }
    setBusy(false);
  }

  if (ticket) {
    return (
      <SignUp
        email={sentTo ?? ""}
        ticket={ticket}
        onIn={() => {
          keepWritten(null);
          onIn();
        }}
        onStale={() => {
          keepWritten(null);
          setTicket(null);
          setSentTo(null);
          setCode("");
          setProblem("signUpErrTicket");
        }}
      />
    );
  }

  return (
    <form
      class="signin"
      onSubmit={(event) => {
        event.preventDefault();
        void (sentTo ? check() : send(typedEmail(email)));
      }}
    >
      {!sentTo ? (
        <label class="field">
          <span class="field-label">{t("signInEmail")}</span>
          <input type="email" name="email" inputMode="email" autocomplete="email" maxLength={200} value={email} onInput={(event) => setEmail(event.currentTarget.value)} />
        </label>
      ) : (
        <>
          <p class="hint">{t("signInSent", { email: sentTo })}</p>
          <label class="field">
            <span class="field-label">{t("signInCode")}</span>
            <input ref={codeField} type="text" name="code" inputMode="numeric" autocomplete="one-time-code" pattern="[0-9]*" maxLength={8} value={code} onInput={(event) => setCode((event.currentTarget.value = typedDigits(event.currentTarget.value)))} />
          </label>
        </>
      )}
      {problem && (
        <p class="problem" role="alert">
          {t(problem)}
        </p>
      )}
      <button type="submit" class="btn btn-primary" disabled={busy || (!sentTo && !email.trim())}>
        {busy ? t("signInBusy") : sentTo ? t("signInCheck") : t("signInSend")}
      </button>
      {sentTo && (
        <div class="row">
          <button type="button" class="btn btn-quiet btn-sm" disabled={busy || wait > 0} onClick={() => void send(sentTo)}>
            {wait > 0 ? t("signInAgainIn", { n: wait }) : t("signInAgain")}
          </button>
          <button
            type="button"
            class="btn btn-quiet btn-sm"
            disabled={busy}
            onClick={() => {
              keepWritten(null);
              setSentTo(null);
              setCode("");
              setProblem(null);
            }}
          >
            {t("signInOther")}
          </button>
        </div>
      )}
    </form>
  );
}

/** The site's sign-up: who they are, as the site asks it (site/worker/hub.ts profileFields), "private" for rather not say. */
const GENDERS = [
  ["female", "signUpFemale"],
  ["male", "signUpMale"],
  ["nonbinary", "signUpNonbinary"],
  ["private", "signUpPrivate"],
] as const;
/** What the site's sign-up says no for, as words. */
const SIGN_UP_WORDS: Record<string, Parameters<typeof t>[0]> = {
  name: "signUpErrName",
  phone: "signUpErrPhone",
  city: "signUpErrCity",
  gender: "signUpErrGender",
  adult: "signUpErrAdult",
  exists: "signUpErrExists",
  banned: "signInErrBanned",
  network: "netDown",
};

/** An address with no account yet: the few things the site's sign-up needs, then in (the session kept as a sign-in's is). */
function SignUp({ email, ticket, onIn, onStale }: { email: string; ticket: string; onIn: () => void; onStale: () => void }) {
  useLang();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [gender, setGender] = useState("");
  const [adult, setAdult] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Key | null>(null);

  async function sign() {
    if (busy) return;
    if (!name.trim()) return setProblem("signUpErrName");
    if (!gender) return setProblem("signUpErrGender");
    if (!adult) return setProblem("signUpErrAdult");
    setBusy(true);
    setProblem(null);
    try {
      // (a picture's color for the profile, as the site picks one; the picture itself is at changle.ca)
      const got = await account<{ token?: string }>("signup", { ticket, name: name.trim(), phone: phone.trim(), city: city.trim(), gender, bio: "", ac: Math.floor(Math.random() * 10), adult: true });
      if (!got.token) throw new Error("failed");
      try {
        localStorage.setItem("changle.session", got.token);
      } catch {
        setBusy(false);
        return void setProblem("signInErrStore");
      }
      setBusy(false);
      return onIn();
    } catch (e) {
      const said = e instanceof Error ? e.message : "";
      setBusy(false);
      if (said === "ticket") return onStale();
      setProblem(SIGN_UP_WORDS[said] ?? "failed");
    }
  }

  return (
    <form
      class="signin"
      onSubmit={(event) => {
        event.preventDefault();
        void sign();
      }}
    >
      <p>{t("signUpLead", { email })}</p>
      <label class="field">
        <span class="field-label">{t("signUpName")}</span>
        <input type="text" name="signup-name" autocomplete="name" maxLength={20} value={name} onInput={(event) => setName(event.currentTarget.value)} />
      </label>
      <label class="field">
        <span class="field-label">{t("signUpPhone")}</span>
        <input type="tel" name="signup-phone" autocomplete="tel" inputMode="tel" maxLength={24} value={phone} onInput={(event) => setPhone(event.currentTarget.value)} />
      </label>
      <label class="field">
        <span class="field-label">{t("signUpCity")}</span>
        <input type="text" name="signup-city" autocomplete="address-level2" maxLength={40} value={city} onInput={(event) => setCity(event.currentTarget.value)} />
      </label>
      <fieldset class="choices">
        <legend class="field-label">{t("signUpGender")}</legend>
        {GENDERS.map(([value, words]) => (
          <label key={value} class="choice">
            <input type="radio" name="signup-gender" checked={gender === value} onChange={() => setGender(value)} />
            <span class="choice-what">
              <strong>{t(words)}</strong>
            </span>
          </label>
        ))}
      </fieldset>
      <label class="choice choice-tick">
        <input type="checkbox" name="signup-adult" checked={adult} onChange={(event) => setAdult(event.currentTarget.checked)} />
        <span class="tick" aria-hidden="true">
          <IconCheck size={14} />
        </span>
        <span class="choice-what">
          <strong>{t("signUpAdult")}</strong>
        </span>
      </label>
      {problem && (
        <p class="problem" role="alert">
          {t(problem)}
        </p>
      )}
      <button type="submit" class="btn btn-primary" disabled={busy}>
        {busy ? t("signUpBusy") : t("signUpGo")}
      </button>
      <p class="hint">{t("signUpLater")}</p>
    </form>
  );
}
