// Asking to open a shop (docs/tuan.md: 申请入驻). On the merchant's home (/tuan/my), an account
// without a shop sees the way in (`ApplyIntro`), and a phone signed out a line under signing in
// (`ApplyAsk`). The asking is a page of its own (/tuan/my/apply, `ApplyPage`), a step at a time, the
// way delivery apps take a new shop in (Steve 2026-12-02: the one long form was "过于繁琐太多文字"):
// what it sells (one tap, and on), its name and link (the card buyers will see, drawn as it's typed),
// optionally how buyers reach it and pay, and last a word for the site's owner with the
// declaration. A bar along the top says how far along it is. The signed-in account can resume
// the shop details and step, but contact and payment details stay in the open form only.
// Once sent, where it stands shows in the shop's panel on the
// merchant's home (`Asked`): sent, being looked at, open; or what to change; or no.
// The shop is made at once and waits for the site's owner: no page, its group buys hidden from
// buyers, no orders; its merchant can get a first group buy ready meanwhile.
// The rules are the server's (src/engine/apply.ts); the page checks the same before it sends.
import type { ComponentChildren, RefObject } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { Application, MyHome } from "../../api";
import { BASE } from "../../base";
import { declarationOf } from "../../engine/apply";
import { readLook, type ShopLook } from "../../engine/look";
import { booksFirst, readEmail } from "../../engine/shop";
import { suggestSlug } from "../../engine/slug";
import { SLUG_RE } from "../../engine/ids";
import { SHOP_KINDS, type ShopKind } from "../../engine/types";
import { ApiFail, applyForShop, applyKey, clearApplyDrafts, dropApply, getMy, saveApply, savedApply } from "../api";
import { useMerchant } from "./My";
import { t, type Key } from "../i18n";
import { IconBack, IconCheck, IconNext, KindIcon, kindWord, LangSwitch, Lines, Mark, Skeleton, Toast, useLang, useTitle } from "./common";
import { confetti } from "./confetti";
import { IconLink } from "./icons-my";
import { SignInForm } from "./SignIn";
import { factsOf, needsVouch, PayFields, paymentOf, payProblem, PermitFields, PublicTag, type Facts } from "./ShopFacts";

interface Typed extends Facts {
  name: string;
  /** "" until one is chosen */
  kind: ShopKind | "";
  slug: string;
  about: string;
  contact: string;
  reach: Pick<ShopLook, "wechat" | "phone" | "email">;
  note: string;
}
type Step = 1 | 2 | 3;
const STEPS = 3;
type Draft = Partial<Typed> & { step?: number; editedSlug?: boolean; reachOpen?: boolean };
const EMPTY: Typed = { name: "", kind: "", slug: "", about: "", contact: "", reach: { wechat: "", phone: "", email: "" }, ...factsOf(), note: "" };
// (the rest of what the shop says, its line and its looks, goes back as it was)
const typedOf = (application: Application): Typed => {
  const { look, ...words } = application.shop;
  const { wechat, phone, email } = look;
  return { ...words, ...factsOf(application.shop), reach: { wechat, phone, email }, note: application.note };
};
/** What a shop's link may be, from what was typed: lower case, no spaces. */
const slugOf = (typed: string): string => typed.trim().toLowerCase().replace(/\s+/g, "-");
const suggestion = (name: string, kind: Typed["kind"]) => kind && name.trim() ? suggestSlug(name, kind) : "";
const linkOf = (slug: string): string => `changle.ca/tuan/s/${slug}`;
/** The first step not yet done: what it sells, then its name and link. */
const gapOf = (typed: Typed): Step => (!typed.kind ? 1 : !typed.name.trim() || !SLUG_RE.test(slugOf(typed.slug)) ? 2 : 3);
/** What a shop of each kind might be called, and its link: shown in the empty fields. */
const CALLED: Record<ShopKind, { name: Key; slug: string }> = {
  kitchen: { name: "applyNameHint", slug: "wednesday-kitchen" },
  bakery: { name: "applyNameBakery", slug: "wheatfield-bakery" },
  handmade: { name: "applyNameHandmade", slug: "moonlight-crafts" },
  care: { name: "applyNameCare", slug: "camellia-soap" },
  farm: { name: "applyNameFarm", slug: "river-bend-farm" },
  leader: { name: "applyNameLeader", slug: "friday-fruit" },
  play: { name: "applyNamePlay", slug: "old-street-pool" },
  salon: { name: "applyNameSalon", slug: "little-rain-nails" },
  other: { name: "applyNameHint", slug: "wednesday-kitchen" },
};
/** The kinds in their order; whoever comes from the page for halls (/tuan/hall) finds theirs first. */
const kindsShown = (): readonly ShopKind[] => (new URLSearchParams(location.search).has("book") ? [...SHOP_KINDS].sort((a, b) => Number(booksFirst(b)) - Number(booksFirst(a))) : SHOP_KINDS);
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Out of the asking: back where they came from (or the merchant's home, opened straight). */
const leave = () => (history.length > 1 ? history.back() : location.assign(`${BASE}/my`));

/** As in runsOrAsked, helping at another shop does not count as running it. */
export const mayApply = (home: MyHome) => !home.me.owner && !home.me.locked && home.shops.every((shop) => shop.role !== "full" && !shop.application);

/** On the merchant's home, for an account that runs no shop: what opening one is, and the way in. */
export function ApplyIntro() {
  return (
    <section class="panel apply-intro" aria-labelledby="apply-intro-title">
      <span class="apply-kinds" aria-hidden="true">
        {(["kitchen", "bakery", "handmade", "farm"] as const).map((kind) => (
          <span key={kind} class="apply-kind-dot tint" data-kind={kind}>
            <KindIcon kind={kind} size={22} />
          </span>
        ))}
      </span>
      <h2 class="apply-intro-title" id="apply-intro-title">
        {t("applyIntroTitle")}
      </h2>
      <ul class="whys">
        <Perk icon={<IconPercent />} title="applyPerkFree" line="applyPerkFreeLine" />
        <Perk icon={<IconLink />} title="applyPerkLink" line="applyPerkLinkLine" />
        <Perk icon={<IconShield />} title="applyPerkReview" line="applyPerkReviewLine" />
      </ul>
      <a class="btn btn-primary btn-block btn-lg" href={`${BASE}/my/apply`}>
        {t("applyStart")}
      </a>
      <p class="hint center">{t("applyTime")}</p>
    </section>
  );
}

function Perk({ icon, title, line }: { icon: ComponentChildren; title: Key; line: Key }) {
  return (
    <li class="why">
      <span class="why-icon" aria-hidden="true">
        {icon}
      </span>
      <span class="why-words">
        <strong>{t(title)}</strong>
        <span class="hint">{t(line)}</span>
      </span>
    </li>
  );
}

const draw = (path: string) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d={path} />
  </svg>
);
const IconPercent = () => draw("M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9 15l6-6M9.5 9.5h0M14.5 14.5h0");
const IconShield = () => draw("M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6zM9 12l2 2 4-4");

/** Signed out on the merchant's home, under signing in: the way in for one who has no shop yet. */
export function ApplyAsk() {
  return (
    <a class="apply-ask" href={`${BASE}/my/apply`}>
      <Mark size={40} />
      <span class="apply-ask-words">
        <strong>{t("applyAskTitle")}</strong>
        <span class="hint">{t("applyAskLine")}</span>
      </span>
      <IconNext />
    </a>
  );
}

/** Where a shop's asking stands, as the merchant who sent it sees it: sent, being looked at, open. `place`: one people come to, which has its bookings to set up meanwhile. */
function Track({ email, place }: { email: string | null; place: boolean }) {
  return (
    <ol class="asked-track">
      <li class="asked-step" data-state="done">
        <span class="asked-dot" aria-hidden="true">
          <IconCheck size={14} />
        </span>
        <span class="asked-what">
          <strong>{t("applyStepSent")}</strong>
        </span>
      </li>
      <li class="asked-step" data-state="now" aria-current="step">
        <span class="asked-dot" aria-hidden="true" />
        <span class="asked-what">
          <strong>{t("applyStepReview")}</strong>
          {email && <span class="hint">{t("applyStepReviewLine", { email })}</span>}
        </span>
      </li>
      <li class="asked-step" data-state="next">
        <span class="asked-dot" aria-hidden="true" />
        <span class="asked-what">
          <strong>{t(place ? "applyStepOpenPlace" : "applyStepOpen")}</strong>
          <span class="hint">{t(place ? "applyStepOpenBook" : "applyStepOpenLine")}</span>
        </span>
      </li>
    </ol>
  );
}

/** In the shop's panel on the merchant's home: waiting (and the way to change it), sent back (what to change), or turned down. */
export function Asked({ application, email }: { application: Application; email: string }) {
  if (application.state === "declined") {
    return (
      <div class="apply-said">
        <p class="problem">{t("applyDeclined")}</p>
        {application.reply && <Lines class="hint" text={application.reply} />}
      </div>
    );
  }
  if (application.state === "returned") {
    return (
      <div class="apply-said">
        <p class="apply-said-title">{t("applyReturned")}</p>
        <Lines class="said-back" text={application.reply} />
        <a class="btn btn-primary btn-block" href={`${BASE}/my/apply`}>
          {t("applyFix")}
        </a>
      </div>
    );
  }
  return (
    <div class="stack">
      <Track email={email} place={booksFirst(application.shop.kind)} />
      <a class="link-btn" href={`${BASE}/my/apply`}>
        {t("applyChange")}
      </a>
    </div>
  );
}

type Who = { state: "loading" } | { state: "out"; stale: boolean } | { state: "in"; home: MyHome } | { state: "trouble" };

/**
 * /tuan/my/apply: signed in first (Steve, 2026-12-13: an account, and its profile, before the
 * asking; an address with no account signs up right there, SignIn.tsx), then the asking, a step at
 * a time; or, for an account that has asked or has a shop, what to do instead.
 */
export function ApplyPage() {
  useLang();
  useTitle(t("applyTitle"));
  const { page, trouble, load, setPage } = useMerchant("/my", getMy);
  // Only carry the non-sensitive draft across an in-page sign-in, and only
  // after the server has confirmed the same account on the new session.
  const [resume, setResume] = useState<{ email: string; draft: Draft }>();
  const who: Who = trouble === "signin" || trouble === "stale" ? { state: "out", stale: trouble === "stale" }
    : trouble ? { state: "trouble" } : page ? { state: "in", home: page } : { state: "loading" };

  const email = who.state === "in" ? who.home.me.email : null;
  const [draft, setDraft] = useState<{ email: string; key: string }>();
  useEffect(() => {
    if (who.state === "out") clearApplyDrafts();
    if (!email) return;
    if (resume && resume.email !== email) setResume(undefined);
    let active = true;
    void applyKey(email).then(key => active && setDraft({ email, key }));
    return () => { active = false; };
  }, [email, who.state]);

  if (who.state === "loading" || (email && draft?.email !== email))
    return (
      <Frame>
        <Skeleton />
      </Frame>
    );
  if (who.state === "trouble")
    return (
      <Frame>
        <div class="empty">
          <p>{t("failed")}</p>
          <button type="button" class="btn btn-quiet" onClick={() => void load()}>
            {t("retry")}
          </button>
        </div>
      </Frame>
    );
  if (who.state === "in") {
    const { home } = who;
    if (home.me.owner) return <Elsewhere words="applyOwner" owner />;
    const asked = home.shops.find((shop) => shop.application && shop.application.state !== "accepted")?.application;
    if (asked?.state === "declined")
      return (
        <Frame>
          <div class="apply-step">
            <Asked application={asked} email={home.me.email} />
            <a class="btn btn-quiet btn-block" href={`${BASE}/my`}>
              {t("myTitle")}
            </a>
          </div>
        </Frame>
      );
    const flow = {
      email: home.me.email,
      resume: resume?.email === home.me.email ? resume.draft : undefined,
      onIn: (draft: Draft) => {
        clearApplyDrafts();
        setResume({ email: home.me.email, draft });
        setDraft(undefined);
        setPage(null);
        void load();
      },
    };
    if (asked) return <Flow key={home.me.email} start={asked} again={asked.state === "returned"} {...flow} />;
    if (!mayApply(home)) return <Elsewhere words="applyHave" />;
    return <Flow key={home.me.email} draftKey={draft?.key ?? ""} {...flow} />;
  }
  return (
    <Frame>
      <div class="apply-step">
        <h1 class="apply-title">{t("applySignInFirst")}</h1>
        <p class="apply-line">{t("applySignInFirstLine")}</p>
        {who.stale && <p class="problem">{t("signInStale")}</p>}
        <SignInForm onIn={() => void load()} />
      </div>
    </Frame>
  );
}

/** The page around a step: back, how far along, the language. */
export function Frame({ step, onBack = leave, children }: { step?: Step; onBack?: () => void; children: ComponentChildren }) {
  return (
    <div class="page apply">
      <header class="apply-bar">
        <button type="button" class="icon-btn" aria-label={t("back")} onClick={onBack}>
          <IconBack />
        </button>
        {step ? (
          <div class="progress-segs" role="progressbar" aria-label={t("applyTitle")} aria-valuemin={1} aria-valuemax={STEPS} aria-valuenow={step} aria-valuetext={t("applyProgress", { n: step, of: STEPS })}>
            {[1, 2, 3].map((n) => (
              <span key={n} class="progress-seg" data-done={n <= step ? "" : undefined} />
            ))}
          </div>
        ) : (
          <span class="apply-gap" />
        )}
        <LangSwitch />
      </header>
      {children}
    </div>
  );
}

/** An account this isn't for: it has a shop already, or it's the site's owner's. */
function Elsewhere({ words, owner = false }: { words: Key; /** the site's own: straight to 站长 */ owner?: boolean }) {
  return (
    <Frame>
      <div class="apply-step">
        <h1 class="apply-title">{t(words)}</h1>
        <a class="btn btn-primary btn-block btn-lg" href={owner ? `${BASE}/my/owner` : `${BASE}/my`}>
          {t(owner ? "ownerTitle" : "myTitle")}
        </a>
      </div>
    </Frame>
  );
}

type Problem = { field: "name" | "slug" | "declare" | "send"; text: string };
/** 帮人开店 (T122): a shop that was got ready for them, looked over and taken instead of asked for (ui/TakeShop.tsx): where it goes, and its own words. */
export interface Taking {
  send: (application: unknown) => Promise<unknown>;
  check: readonly [title: string, line: string];
  last: readonly [title: string, line: string];
  yes: string;
  /** what's said of a refusal that only this has, or null */
  refused: (code: string) => string | null;
  /** it's theirs */
  done: (shop: { slug: string; name: string; kind: ShopKind | "" }, mark: RefObject<HTMLSpanElement>, heading: RefObject<HTMLHeadingElement>) => ComponentChildren;
}

/**
 * The steps. `start`: the asking as it was sent, to change it (`again`: it was sent back), opened at
 * the last step; without one, a new asking, kept on this phone as it's typed, opened where it was left.
 */
export function Flow({ start, draftKey = "", again = false, email, resume, onIn, taking }: {
  draftKey?: string; start?: Application; again?: boolean; email: string; resume?: Draft; onIn: (draft: Draft) => void; taking?: Taking;
}) {
  const [draft] = useState<Draft>(() => resume ?? (start ? {} : savedApply<Draft>(draftKey) ?? {}));
  // Older drafts had a separate contact step (3), followed by the declaration (4).
  const { step: was, editedSlug: edited, reachOpen, ...fields } = draft;
  const [editedSlug, setEditedSlug] = useState(!!start || (edited ?? !!fields.slug));
  // (one that's taken says there how it's paid, which only whoever takes it knows)
  const [open, setOpen] = useState(reachOpen ?? (!!taking || was === 3));
  const [typed, setTyped] = useState<Typed>(() => {
    if (start) return { ...typedOf(start), ...fields, vouch: false };
    const typed = { ...EMPTY, ...fields, vouch: false };
    if (!editedSlug) typed.slug = suggestion(typed.name, typed.kind);
    return typed;
  });
  const [oldContact] = useState(Boolean(typed.contact));
  const [step, setStep] = useState<Step>(() => {
    if (resume || taking) return 2;
    if (start) return 3;
    if (was === 4 || (was === 3 && reachOpen !== undefined)) return gapOf(typed);
    return typed.kind && (was === 2 || was === 3) ? 2 : 1;
  });
  // the declaration is ticked anew each time the asking is sent
  const [declared, setDeclared] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  useEffect(() => {
    if (problem?.field !== "send") return;
    const timer = setTimeout(() => setProblem(null), 3500);
    return () => clearTimeout(timer);
  }, [problem]);
  const [expired, setExpired] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const unseen = useRef<HTMLInputElement>(null);
  const mark = useRef<HTMLSpanElement>(null);
  const moved = useRef(false);

  function draftOf(): Draft {
    const { kind, name, slug, about, permit, permits, note } = typed;
    return { kind, name, slug, about, permit, permits, note, step, editedSlug, reachOpen: open };
  }
  useEffect(() => {
    if (start || sent) return;
    saveApply(draftKey, draftOf());
  }, [draftKey, typed, step, editedSlug, open, sent]);
  // a new step: from its top, its title said (and read out)
  useLayoutEffect(() => {
    if (!moved.current) return;
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [step, sent]);
  useEffect(() => {
    if (sent && (!start || taking)) confetti(mark.current);
  }, [sent]);
  const set = (more: Partial<Typed>) => {
    setTyped((was) => ({ ...was, ...more }));
    setProblem(null);
  };
  /** To another step (or to the end), sliding: on to the left, back to the right. */
  function turn(to: Step | "sent", said: Problem | null = null, sentSlug?: string) {
    const move = () => {
      moved.current = true;
      setProblem(said);
      if (to === "sent") setSent(sentSlug ?? "");
      else setStep(to);
    };
    if (typeof document.startViewTransition !== "function" || reduced()) return move();
    const root = document.documentElement;
    root.dataset.step = to === "sent" || to > step ? "on" : "back";
    const flip = document.startViewTransition(async () => {
      move();
      await new Promise((done) => setTimeout(done));
      window.scrollTo(0, 0);
    });
    void flip.finished.finally(() => delete root.dataset.step);
  }
  const back = () => (step > 1 ? turn((step - 1) as Step) : leave());

  /** One tap: the kind, its tick, and on. */
  function choose(kind: ShopKind) {
    set({ kind, slug: editedSlug ? typed.slug : suggestion(typed.name, kind) });
    if (reduced()) turn(2);
    else window.setTimeout(() => turn(2), 160);
  }

  const reach = (more: Partial<Typed["reach"]>) => set({ reach: { ...typed.reach, ...more } });
  const filled = Object.values(typed.reach).some((value) => value.trim()) || typed.contact.trim() || typed.pays.ways.length || typed.pay.trim() || typed.about.trim();
  const mustVouch = needsVouch(typed, start?.shop);
  const [kinds] = useState(kindsShown);
  /** a hall, a salon: people come to it, and its words are about that */
  const place = booksFirst(typed.kind);

  function reachError(text: string) {
    setOpen(true);
    const error = { field: "send", text } as const;
    if (step === 2) setProblem(error);
    else turn(2, error);
  }

  function next() {
    if (step === 1) return typed.kind && turn(2);
    if (step === 2) {
      if (!typed.name.trim()) return setProblem({ field: "name", text: t("editErrName") });
      if (!SLUG_RE.test(slugOf(typed.slug))) return setProblem({ field: "slug", text: t("applyErrSlug") });
      if (typed.reach.email.trim() && !readEmail(typed.reach.email)) return reachError(t("signInErrEmail"));
      if (!readLook(typed.reach).ok) return reachError(t("lookErr"));
      const pays = paymentOf(typed);
      if (typeof pays === "string") return reachError(payProblem(pays));
      return turn(3);
    }
    void send();
  }

  async function send() {
    const slug = slugOf(typed.slug);
    if (!typed.kind) return turn(1);
    if (!typed.name.trim()) return turn(2, { field: "name", text: t("editErrName") });
    if (!SLUG_RE.test(slug)) return turn(2, { field: "slug", text: t("applyErrSlug") });
    const pays = paymentOf(typed);
    if (typeof pays === "string") return reachError(payProblem(pays));
    if (mustVouch && !typed.vouch) return setProblem({ field: "send", text: t("shopErrVouch") });
    if (!declared) return setProblem({ field: "declare", text: t("applyErrDeclare") });
    setBusy(true);
    setProblem(null);
    try {
      // (the box nobody sees: emptied as it goes, so a phone that filled it in by itself gets through the second time)
      const subject = unseen.current?.value;
      if (unseen.current) unseen.current.value = "";
      await (taking?.send ?? applyForShop)({ ...typed, slug, pays, declared: declarationOf(typed.kind), ...(subject ? { subject } : {}) });
      if (!start) dropApply(draftKey);
      setBusy(false);
      return turn("sent", null, slug);
    } catch (e) {
      const code = e instanceof ApiFail ? e.code : "failed";
      setBusy(false);
      if (code === "payemail") return reachError(t("shopErrPayEmail"));
      if (code === "vouch") return setProblem({ field: "send", text: t("shopErrVouch") });
      if (code === "name") return turn(2, { field: "name", text: t("editErrName") });
      if (code === "slug" || code === "taken") return turn(2, { field: "slug", text: t(code === "taken" ? "applyErrTaken" : "applyErrSlug") });
      if (code === "signin") return setExpired(true);
      setProblem({
        field: code === "declare" ? "declare" : "send",
        text: taking?.refused(code) ?? t(code === "declare" ? "applyErrDeclare" : code === "applied" ? "applyErrApplied" : code === "limit" ? "limit" : code === "again" ? "applyErrAgain" : code === "network" ? "netDown" : code === "down" ? "signInStale" : "editErrFailed"),
      });
    }
  }

  const said = (field: Problem["field"]) =>
    problem?.field === field && (
      <p class="problem" role="alert">
        {problem.text}
      </p>
    );
  const slug = slugOf(typed.slug);

  if (expired) return (
    <Frame>
      <div class="apply-step apply-signin">
        <h1 class="apply-title">{t("applySignInFirst")}</h1>
        <p class="problem" role="alert">{t("signInStale")}</p>
        <SignInForm onIn={() => onIn({ ...draftOf(), step: 2, reachOpen: true })} />
      </div>
    </Frame>
  );

  if (sent !== null && taking) return <Frame step={3} onBack={() => location.assign(`${BASE}/my`)}>{taking.done({ slug: sent, name: typed.name.trim(), kind: typed.kind }, mark, heading)}</Frame>;
  if (sent !== null)
    return (
      <Frame step={3} onBack={() => location.assign(`${BASE}/my`)}>
        <div class="apply-step apply-done">
          <span class="apply-done-mark" ref={mark} aria-hidden="true">
            <svg width="44" height="44" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
              <path class="apply-done-tick" d="M13 25l7.5 7.5L35 17" />
            </svg>
          </span>
          <h1 class="apply-title" tabIndex={-1} ref={heading}>
            {t(start ? "applyDoneAgain" : "applyDoneTitle")}
          </h1>
          {email && <p class="apply-line">{t("applyDoneLine", { email })}</p>}
          <Track email={null} place={booksFirst(typed.kind)} />
          <p class="hint">{t("firstFree")}</p>
          <div class="apply-done-do">
            {!start && booksFirst(typed.kind) ? (
              <>
                <a class="btn btn-primary btn-block btn-lg" href={`${BASE}/my/s/${sent}/booking`}>
                  {t("applyDoneBook")}
                </a>
                <a class="btn btn-quiet btn-block" href={`${BASE}/my`}>
                  {t("myTitle")}
                </a>
              </>
            ) : (
              // (T108: every way to sell is there, to get one ready meanwhile)
              <a class="btn btn-primary btn-block btn-lg" href={`${BASE}/my`}>
                {t(start ? "myTitle" : "applyDoneReady")}
              </a>
            )}
          </div>
        </div>
      </Frame>
    );

  const head = (title: string, line: string) => (
    <div class="apply-head">
      <h1 class="apply-title" tabIndex={-1} ref={heading}>
        {title}
      </h1>
      <p class="apply-line">{line}</p>
    </div>
  );
  // the card buyers will see: its kind, its name, its link
  const card = (change: boolean) => (
    <div class="apply-card tint" data-kind={typed.kind || "leader"}>
      <span class="apply-card-icon" aria-hidden="true">
        <KindIcon kind={typed.kind || "leader"} />
      </span>
      <span class="apply-card-words">
        <strong class="apply-card-name" data-blank={typed.name.trim() ? undefined : ""}>
          {typed.name.trim() || t("applyNameBlank")}
        </strong>
        <span class="apply-card-link">{linkOf(slug || "…")}</span>
      </span>
      {change && (
        <button type="button" class="btn btn-quiet btn-sm" onClick={() => turn(2)}>
          {t("applyEditName")}
        </button>
      )}
    </div>
  );

  return (
    <Frame step={step} onBack={back}>
      <div class="apply-step">
      <form
        class="apply-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          next();
        }}
      >
        {step === 1 && (
          <>
            {head(t("applyKindTitle"), t("applyKindLine"))}
            <div class="kind-tiles">
              {kinds.map((kind) => (
                <button key={kind} type="button" class="kind-tile tint" data-kind={kind} aria-pressed={typed.kind === kind} onClick={() => choose(kind)}>
                  <span class="kind-tile-icon" aria-hidden="true">
                    <KindIcon kind={kind} />
                  </span>
                  {kindWord(kind)}
                  <span class="kind-tile-tick" aria-hidden="true">
                    <IconCheck size={14} />
                  </span>
                </button>
              ))}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            {taking ? head(...taking.check) : head(t("applyNameTitle"), t("applyNameLine"))}
            {resume && <p class="apply-line" role="status">{t("applyResume")}</p>}
            {card(false)}
            <div class="apply-fields">
              <label class="field field-big">
                <span class="field-label">{t("ownerName")} <PublicTag /></span>
                <input
                  type="text"
                  name="shopname"
                  maxLength={40}
                  autocomplete="organization"
                  placeholder={t(CALLED[typed.kind || "other"].name)}
                  aria-invalid={problem?.field === "name"}
                  value={typed.name}
                  onInput={(event) => {
                    const name = event.currentTarget.value;
                    set({ name, slug: editedSlug ? typed.slug : suggestion(name, typed.kind) });
                  }}
                />
                {said("name")}
              </label>
              <label class="field">
                <span class="field-label">{t("applySlug")} <PublicTag /></span>
                <span class="slug-field" data-bad={problem?.field === "slug" ? "" : undefined}>
                  <span class="slug-pre">changle.ca/tuan/s/</span>
                  <input
                    type="text"
                    name="slug"
                    maxLength={40}
                    autocomplete="off"
                    autocapitalize="none"
                    spellcheck={false}
                    inputMode="url"
                    placeholder={CALLED[typed.kind || "other"].slug}
                    aria-invalid={problem?.field === "slug"}
                    value={typed.slug}
                    onInput={(event) => {
                      setEditedSlug(true);
                      set({ slug: event.currentTarget.value });
                    }}
                  />
                </span>
                {!editedSlug && slug && <span class="hint">{t("applySlugSuggested")}</span>}
                {said("slug") || <span class="hint">{t("applySlugHint")}</span>}
              </label>
            </div>
            <details class="panel wiz-more" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
              <summary>
                {t("applyReachTitle")} <span class="apply-tag">{t("editOptional")}</span>
              </summary>
              <p class="hint">{t("applyReachLine")}</p>
              <div class="apply-fields">
                <label class="field">
                  <span class="field-label">{t("lookWechat")} <PublicTag /></span>
                  <input type="text" name="wechat" maxLength={40} autocomplete="off" autocapitalize="off" value={typed.reach.wechat} onInput={(event) => reach({ wechat: event.currentTarget.value })} />
                </label>
                <label class="field">
                  <span class="field-label">{t("lookPhone")} <PublicTag /></span>
                  <input type="tel" name="phone" maxLength={20} autocomplete="off" value={typed.reach.phone} onInput={(event) => reach({ phone: event.currentTarget.value })} />
                </label>
                <label class="field">
                  <span class="field-label">{t("lookEmail")} <PublicTag /></span>
                  <input type="email" name="email" maxLength={80} autocomplete="off" value={typed.reach.email} onInput={(event) => reach({ email: event.currentTarget.value })} />
                </label>
                {oldContact && (
                  <label class="field">
                    <span class="field-label">{t("applyContact")} <PublicTag /></span>
                    <textarea name="contact" rows={2} maxLength={300} placeholder={t("applyContactHint")} value={typed.contact} onInput={(event) => set({ contact: event.currentTarget.value })} />
                  </label>
                )}
                <PayFields applying typed={typed} onChange={set} />
                <label class="field">
                  <span class="field-label">{t("applyAbout")} <PublicTag /></span>
                  <textarea name="about" rows={3} maxLength={600} placeholder={t(place ? "applyAboutPlace" : "applyAboutHint")} value={typed.about} onInput={(event) => set({ about: event.currentTarget.value })} />
                </label>
              </div>
            </details>
          </>
        )}

        {step === 3 && (
          <>
            {taking ? head(...taking.last) : head(t("applyLastTitle"), t("applyLastLine"))}
            {again && start && (
              <div class="apply-said">
                <p class="apply-said-title">{t("applyReturned")}</p>
                <Lines class="said-back" text={start.reply} />
              </div>
            )}
            {card(true)}
            <div class="apply-fields">
              <PermitFields kind={typed.kind || undefined} typed={typed} onChange={set} required={mustVouch} foodHint={typed.kind === "kitchen" || typed.kind === "farm"} />
              {!taking && (
                <label class="field">
                  <span class="field-label">
                    {t("applyNote")} <span class="apply-tag">{t("applyNoteTag")}</span>
                  </span>
                  <textarea name="note" rows={4} maxLength={600} placeholder={t(place ? "applyNotePlace" : "applyNoteHint")} value={typed.note} onInput={(event) => set({ note: event.currentTarget.value })} />
                </label>
              )}
              {/* a robot fills in whatever it finds: nobody sees this one (site/worker/traps.ts) */}
              <div class="hidden-words" aria-hidden="true">
                <input ref={unseen} type="text" name="subject" tabIndex={-1} autocomplete="off" />
              </div>
              <label class="choice choice-tick apply-declare">
                <input
                  type="checkbox"
                  name="declared"
                  checked={declared}
                  onChange={(event) => {
                    setDeclared(event.currentTarget.checked);
                    setProblem(null);
                  }}
                />
                <span class="tick" aria-hidden="true">
                  <IconCheck size={14} />
                </span>
                <span class="choice-what">
                  <strong>{t(place ? "applyDeclarePlace" : "applyDeclare")}</strong>
                  <span class="hint">{t(place ? "applyDeclarePlaceMore" : "applyDeclareMore")}</span>
                </span>
              </label>
              {said("declare")}
            </div>
          </>
        )}

        {(step !== 1 || typed.kind) && (
          <div class="apply-foot">
            <Toast text={problem?.field === "send" ? problem.text : null} />
            <button type="submit" class="btn btn-primary btn-block btn-lg" aria-busy={busy} disabled={busy}>
              {step < 3 ? t(step === 2 && open && !filled && !taking ? "applySkip" : "applyNext") : (taking?.yes ?? t(!start ? "applySend" : again ? "applySendAgain" : "applySave"))}
            </button>
          </div>
        )}
      </form>
      </div>
    </Frame>
  );
}
