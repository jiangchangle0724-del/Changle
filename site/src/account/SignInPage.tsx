import { useEffect, useRef, useState, type ReactNode } from "react";
import { TopBar } from "../components/TopBar";
import { PageLoading } from "../games/GameLoading";
import { api, ApiError } from "../lib/api";
import { LIGHTS, setLight } from "../lib/motion";
import { ours } from "../router";
import type { Toy } from "../shared/toy";
import { useStore } from "../store";
import { Art } from "../ui/Art";
import { ToastProvider } from "../ui/Toast";
import { useAccount, type SelfUser } from "./AccountContext";
import { backFromGoogle } from "./google";
import { said, SignInSteps, type Step } from "./SignIn";
import { readToy } from "./toy/keep";

/** What waits behind the door: named, so it's clear why a sign-in is asked for. */
const DOORS: { at: RegExp; art: string; zh: [string, string]; en: [string, string] }[] = [
  { at: /^\/eat(\/|$|\?)/, art: "eat", zh: ["先登录，再选吃什么", "登录一次，这台手机以后都不用再登。你的忌口也会记住。"], en: ["Sign in, then pick where to eat", "Once on this phone, and it remembers what you don't eat."] },
  { at: /^\/go(\/|$|\?)/, art: "go", zh: ["先登录，再看玩什么", "登录一次，这台手机以后都不用再登。收藏的活动跟着账号走。"], en: ["Sign in, then see what's on", "Once on this phone, and what you save follows your account."] },
  { at: /^\/tuan\/t\/[^?]+\?go=checkout/, art: "tuan", zh: ["登录一下，回来结算", "购物车里的都留着。以后这台手机不用再登，换了手机也找得到订单。"], en: ["Sign in, then check out", "Your cart is waiting. It's just once on this phone, and your orders follow you to a new one."] },
  { at: /^\/tuan(\/|$|\?)/, art: "tuan", zh: ["先登录，再逛好物", "登录一次，这台手机以后都不用再登。订单和优惠都在账号里。"], en: ["Sign in, then shop", "Once on this phone. Your orders and coupons stay with your account."] },
];

/** The 公仔 they made before there was an account for it (toy/keep.ts), waving where the mascot stands. */
function TheirToy({ toy, instead }: { toy: Toy; instead: ReactNode }) {
  const [pic, setPic] = useState<string | null>();
  useEffect(() => {
    let gone = false;
    void import("./toy/studio")
      .then((m) => m.stillOf(toy, "wave"))
      .then(
        (c) => !gone && setPic(c.toDataURL()),
        () => !gone && setPic(null),
      );
    return () => {
      gone = true;
    };
  }, [toy]);
  return pic === null ? instead : <span className="signin-toy">{pic && <img src={pic} alt="" draggable={false} />}</span>;
}

/**
 * changle.ca/signin: signing in on a page of its own. A tool's door sends people here (`next`: where
 * they were going), and Google brings them back here with a code (google.ts).
 */
export function SignInPage({ next, onBack }: { next?: string; onBack(): void }) {
  return (
    <ToastProvider>
      <Page next={next} onBack={onBack} />
    </ToastProvider>
  );
}

function Page({ next, onBack }: { next?: string; onBack(): void }) {
  const { me, status, signedIn } = useAccount();
  const { lang } = useStore();
  const zh = lang === "zh";
  const back = backFromGoogle();
  // (what was kept on the phone is looked at again: only a page of ours)
  const to = (back && "next" in back ? ours(back.next) : next) || "/me";
  const [first, setFirst] = useState<{ step?: Step; trouble?: string } | null>(back ? ("trouble" in back ? { trouble: back.trouble === "cancelled" ? "cancelled" : "google" } : null) : {});
  const [profile, setProfile] = useState(false);
  const [toy] = useState(readToy);
  const [asked, setAsked] = useState(false);
  const once = useRef(false);
  useEffect(() => setLight(LIGHTS.me), []);

  useEffect(() => {
    if (!back || "trouble" in back || once.current) return;
    once.current = true;
    api<{ token?: string; user?: SelfUser; ticket?: string; email?: string; name?: string; confirm?: string; tie?: string }>("/auth/google", { body: { code: back.code, nonce: back.nonce } }).then(
      (d) => {
        if (d.token && d.user) {
          signedIn(d.token, d.user);
          setAsked(true);
        } else if (d.ticket && d.email) {
          setProfile(true);
          setFirst({ step: { k: "profile", email: d.email, ticket: d.ticket, name: d.name } });
        } else if (d.confirm) setFirst({ step: { k: "code", email: d.confirm, tie: d.tie } });
        else setFirst({ trouble: "google" });
      },
      (e) => setFirst({ trouble: e instanceof ApiError && said(e.code, true) !== said("", true) ? e.code : "google" }),
    );
  }, [back, signedIn]);

  // signed in (just now, or before): on to where they were going
  const leaving = status === "in" && !!me && (!back || "trouble" in back || asked || !!first);
  useEffect(() => {
    if (leaving) location.replace(to);
  }, [leaving, to]);

  if (status === "loading" || leaving || !first) return <PageLoading lang={lang} />;
  const door = DOORS.find((d) => d.at.test(to));
  const [title, line] = door ? door[zh ? "zh" : "en"] : [zh ? "登录 / 注册" : "Sign in or sign up", toy ? (zh ? "登录以后，这就是你" : "Sign in, and this is you") : ""];
  const art = <Art name={door?.art ?? "wave"} set={door ? "hero" : "mascot"} eager />;
  return (
    <div className="screen signin-page">
      <TopBar onBack={onBack} />
      <header className="signin-door">
        {profile ? null : toy && !door ? <TheirToy toy={toy} instead={art} /> : art}
        <h1>{profile ? (zh ? "就差这一步" : "One last step") : title}</h1>
        {!profile && line && <p>{line}</p>}
      </header>
      <SignInSteps first={first.step} trouble={first.trouble} next={to} onStep={(s) => setProfile(s.k === "profile")} onDone={() => {}} />
    </div>
  );
}
