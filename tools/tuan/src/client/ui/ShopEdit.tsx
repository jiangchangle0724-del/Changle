// A shop's own page to dress, and what it says about itself, for its own people to change
// (/tuan/my/s/<shop>). How its page looks (src/engine/look.ts; Steve 2026-11-29: each shop decorates
// its own, from a style it picks and then its own touches): the style, the color, the type, a cover
// and a logo, a line under its name, the parts of its page and their order, more photos, its hours
// and how to reach it, with a preview of the top of its page as it changes. Then its name, its kind,
// about it, how to reach it and pay it, its permit, and whether the home shows it. Its address, who
// runs it and whether it's taking orders stay the site owner's to change. Its helpers (店员账号:
// src/engine/helpers.ts) are its own people's to add and take out, each at once, under the form.
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { HelpersPage, MyShopPage, ShopCard } from "../../api";
import { BASE } from "../../base";
import { COLORS, FONTS, GALLERY_MAX, HOURS_MAX, LOOK, PARTS, THEMES, type Color, type Part, type ShopLook } from "../../engine/look";
import { readEmail } from "../../engine/shop";
import { SHOP_KINDS, type ShopKind } from "../../engine/types";
import type { StampTerms } from "../../engine/stamps";
import { GIFT_DAYS, giftUntil } from "../../engine/gifts";
import type { InviteTerms } from "../../engine/invite";
import { giveLink } from "../../engine/give";
import { ANNOUNCE_DAYS_MAX, ANNOUNCE_MAX, type Announcement } from "../../engine/announce";
import { CLERK, HELPERS_MAX, MANAGER, RIGHTS, given, wasEmail, type Helper, type Right } from "../../engine/helpers";
import { vancouverDay } from "../../engine/time";
import { fetched } from "../again";
import { ApiFail, dropDraft, getHelpers, getMy, getMyShop, moveHelper, photoUrl, savedDraft, saveDraft, saveMyShop } from "../api";
import { cents, centsText } from "../cents";
import { t, type Key } from "../i18n";
import { nowish } from "../now";
import { Announce, brandStyle, IconCheck, IconNext, IconTongues, kindWord, PayHow, payLabels, permitLabels, Sheet, Skeleton, svg, Toast, useLang, useTitle } from "./common";
import { PhotoAlbum, PhotoField } from "./Editor";
import { useWide } from "./Frame";
import type { Worn } from "./Mirror";
import { SaveBar, useLeaving } from "./Unsaved";
import { StampCard } from "./Stamps";
import { GiftTicket } from "./Deals";
import { BackLink, useMerchant, onReturn, shutOut, troubleOf, TroublePanel, type Trouble } from "./My";
import { factsOf, needsVouch, PayFields, paymentOf, payProblem, PermitFields, type Facts } from "./ShopFacts";

// The look is stored together, but editing the hours should not replace a newer logo.
const lookFields = (look: ShopLook) => Object.fromEntries(Object.entries(look).map(([key, value]) => [`look.${key}`, value]));
/** The whole form, field by field. */
type Fields = Record<string, unknown>;
/** Changes not saved yet, kept on this phone (T98, ui/Unsaved.tsx): each field, and what the shop had there as it was changed. */
interface LeftFields {
  was: Fields;
  now: Fields;
}
const alike = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** 装修 on a computer (T97, ui/Mirror.tsx): where on the shop's page each thing changed here shows; what isn't here (a color, a letter) is all over it. */
const SHOWS: Partial<Record<keyof Words | keyof ShopLook, Worn["at"]>> = {
  name: "top", kind: "top", tagline: "top", permits: "top", permit: "top", cover: "top", logo: "top", wechat: "top", instagram: "top", phone: "top", email: "top",
  about: "about", hours: "hours", gallery: "gallery", contact: "contact", pay: "contact", pays: "contact",
};
type Words = Pick<ShopCard, "name" | "kind" | "about" | "contact" | "tagline"> & Facts;
const wordsOf = (shop: ShopCard): Words => {
  const { name, kind, about, contact, tagline } = shop;
  return { name, kind, about, contact, tagline, ...factsOf(shop) };
};

/** 集点卡 as the page holds it: on or not, how many orders, and the coupon's amounts as typed. */
interface StampsTyped {
  on: boolean;
  need: number;
  off: string;
  min: string;
  /** the least an order's goods come to, to count (blank: any order) */
  each: string;
}
const STAMP_NEEDS = [2, 3, 4, 5, 6, 8, 10];
const stampsTyped = (terms: StampTerms | null): StampsTyped => ({ on: terms !== null, need: terms?.need ?? 5, off: terms ? centsText(terms.off) : "5", min: terms?.min ? centsText(terms.min) : "", each: terms?.each ? centsText(terms.each) : "" });
/** The terms typed, or "bad" where they don't hold (a coupon takes something off, less than its minimum). */
function stampsOf(typed: StampsTyped): StampTerms | null | "bad" {
  if (!typed.on) return null;
  const off = cents(typed.off);
  const min = typed.min.trim() ? cents(typed.min) : 0;
  const each = typed.each.trim() ? cents(typed.each) : 0;
  return off !== null && min !== null && each !== null && off > 0 && (min === 0 || min > off) ? { need: typed.need, off, min, ...(each > 0 ? { each } : {}) } : "bad";
}

/** 邀请有礼 as the page holds it: on or not, the coupon's amounts as typed, and how long it's good for. */
interface InviteTyped {
  on: boolean;
  off: string;
  min: string;
  days: number;
}
const inviteTyped = (terms: InviteTerms | null): InviteTyped => ({ on: terms !== null, off: terms ? centsText(terms.off) : "5", min: terms?.min ? centsText(terms.min) : "", days: terms?.days ?? 14 });
/** The reward typed, or "bad" where it doesn't hold (as 集点卡's coupon). */
function inviteOf(typed: InviteTyped): InviteTerms | null | "bad" {
  if (!typed.on) return null;
  const off = cents(typed.off);
  const min = typed.min.trim() ? cents(typed.min) : 0;
  return off !== null && min !== null && off > 0 && (min === 0 || min > off) ? { off, min, days: typed.days } : "bad";
}

/** 店铺公告 as the page holds it: hung or not, what it says, its last day as its field writes it ("" for none); `over`: the one kept has had its last day. */
interface NoticeTyped {
  on: boolean;
  text: string;
  until: string;
  over: boolean;
}
const today = (): string => vancouverDay(nowish());
function noticeTyped(notice: Announcement | null): NoticeTyped {
  const over = notice !== null && notice.until !== null && notice.until < today();
  // (one whose day has passed isn't hanging: its words stay to hang again, its day doesn't)
  return { on: notice !== null && !over, text: notice?.text ?? "", until: over ? "" : (notice?.until ?? ""), over };
}
/** The notice typed, or "bad" where it doesn't hold (it says something; its last day isn't behind us). */
function noticeOf(typed: NoticeTyped): Announcement | null | "bad" {
  if (!typed.on) return null;
  const text = typed.text.trim();
  return text && (!typed.until || typed.until >= today()) ? { text, until: typed.until || null } : "bad";
}

const THEME_WORDS: Record<ShopLook["theme"], Key> = { clean: "themeClean", warm: "themeWarm", bold: "themeBold" };
const COLOR_WORDS: Record<Color, Key> = { amber: "colorAmber", coral: "colorCoral", rose: "colorRose", jade: "colorJade", sky: "colorSky", violet: "colorViolet", ink: "colorInk" };
const FONT_WORDS: Record<ShopLook["font"], Key> = { sans: "fontSans", serif: "fontSerif" };
const PART_WORDS: Record<Part, Key> = { goods: "shopGoods", buys: "shopBuys", about: "shopAbout", gallery: "shopGallery", hours: "shopHours", contact: "shopReach" };

/** Native named disclosures keep a single panel open, including the separately saved helpers. */
function ShopSection({ title, caption, first, children }: { title: Key; caption: string; first?: boolean; children: ComponentChildren }) {
  return (
    <details
      class="shop-section"
      name="shop-settings"
      id={title}
      open={first}
      onToggle={(event) => {
        const section = event.currentTarget;
        if (section.open && section.firstElementChild === document.activeElement && section.getBoundingClientRect().top < 0) section.scrollIntoView();
      }}
    >
      <summary>
        <span>
          <strong>{t(title)}</strong>
          <span class="hint">{caption}</span>
        </span>
        {svg(20, <path d="M6.5 9.5L12 15l5.5-5.5" />)}
      </summary>
      <div class="stack">{children}</div>
    </details>
  );
}

export function ShopEdit({ slug }: { slug: string }) {
  const lang = useLang();
  const helpersOnly = new URLSearchParams(location.search).get("helpers") === "1";
  const title = t(helpersOnly ? "rightPeople" : "shopEditTitle");
  useTitle(title);
  const [original, setOriginal] = useState<ShopCard>();
  const [typed, setTyped] = useState<Words | null>(null);
  const [look, setLook] = useState<ShopLook>(LOOK);
  const [owner, setOwner] = useState(false);
  const [demo, setDemo] = useState(false);
  const [listed, setListed] = useState(true);
  // 每日小结: yesterday's business by mail each morning, off unless asked for
  const [summary, setSummary] = useState(false);
  // 集点卡: a coupon for every so many orders a buyer gets here
  const [stamps, setStamps] = useState<StampsTyped>(() => stampsTyped(null));
  // 邀请有礼: a coupon for a buyer whose link brings a new customer
  const [invite, setInvite] = useState<InviteTyped>(() => inviteTyped(null));
  // 店铺公告: the line hung at the top of its page
  const [notice, setNotice] = useState<NoticeTyped>(() => noticeTyped(null));
  // 店员账号: the accounts that help at it
  const [staff, setStaff] = useState<HelpersPage>();
  const { page, trouble: readTrouble, load } = useMerchant<MyShopPage | HelpersPage>(
    `/my/shops/${slug}${helpersOnly ? "/helpers" : ""}`,
    () => helpersOnly ? getHelpers(slug) : getMyShop(slug),
  );
  const [saveTrouble, setTrouble] = useState<Trouble | null>(null);
  const trouble = saveTrouble ?? readTrouble;
  // (帮人开店, T122: one that waits to be taken has its page by its link alone)
  const give = page && "give" in page ? page.give : undefined;
  const front = give ? `${giveLink(slug, give.key)}&own` : `${BASE}/s/${slug}`;
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const dirty = useRef(false);
  const revision = useRef(0);
  const baseline = useRef<Fields>({});
  // the shop as it was last read or saved, for 不要了
  const last = useRef<MyShopPage>();
  const form: Fields | null = typed && { ...typed, demo, listed, summary, stamps, invite, notice, ...lookFields(look) };
  const different = form ? Object.keys(form).filter((key) => !alike(form[key], baseline.current[key])) : [];
  const unsaved = different.length > 0;
  // (what was left unsaved last time is back)
  const [again, setAgain] = useState(false);
  const retry = () => {
    setTrouble(null);
    load();
  };
  // (示例店: the tick is the site owner's only)
  useEffect(() => {
    void getMy().then((home) => setOwner(home.me.owner), () => setOwner(false));
  }, []);
  useEffect(() => {
    if (trouble) return onReturn(retry);
  }, [trouble, load]);
  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(null), 3500);
    return () => clearTimeout(timer);
  }, [said]);

  /** The form as the shop is, with the changes left over it (each where the shop still has what it was changed from). */
  function fill(mine: MyShopPage, left?: LeftFields | null) {
    last.current = mine;
    const own: Fields = (baseline.current = {
      ...wordsOf(mine.shop), demo: mine.shop.demo, listed: mine.listed, summary: mine.summary,
      stamps: stampsTyped(mine.stamps), invite: inviteTyped(mine.invite ?? null), notice: noticeTyped(mine.notice ?? null),
      ...lookFields(mine.shop.look),
    });
    const kept = Object.keys(left?.now ?? {}).filter((key) => key in own && alike(own[key], left!.was[key]));
    const at = <T,>(key: string): T => (kept.includes(key) ? left!.now[key] : own[key]) as T;
    setOriginal(mine.shop);
    setTyped(Object.fromEntries(Object.keys(wordsOf(mine.shop)).map((key) => [key, at(key)])) as unknown as Words);
    setLook(Object.fromEntries(Object.keys(mine.shop.look).map((key) => [key, at(`look.${key}`)])) as unknown as ShopLook);
    setDemo(at("demo"));
    setListed(at("listed"));
    setSummary(at("summary"));
    setStamps(at("stamps"));
    setInvite(at("invite"));
    setNotice(at("notice"));
    setAgain(kept.length > 0);
  }
  // Fill before paint. Never let a slow refresh replace edits made over a kept answer (what was left from last time is
  // looked at again: the kept answer may be older than somebody else's change).
  useLayoutEffect(() => {
    if (!page || dirty.current) return;
    setStaff(page.helpers && { helpers: page.helpers, me: page.me });
    if ("shop" in page) fill(page, savedDraft<LeftFields>(`${slug}.shop`));
  }, [page]);
  // by the time a change shows it is kept (a layout effect); what's said to be true is said again with the save
  useLayoutEffect(() => {
    if (!form || !last.current) return;
    const keys = different.filter((key) => key !== "vouch");
    const pick = (from: Fields) => Object.fromEntries(keys.map((key) => [key, from[key]]));
    if (keys.length) saveDraft(`${slug}.shop`, { was: pick(baseline.current), now: pick(form) } satisfies LeftFields);
    else dropDraft(`${slug}.shop`);
  });

  function invalid(title: Key, message: string): false {
    const section = document.getElementById(title);
    if (section instanceof HTMLDetailsElement) {
      section.open = true;
      section.scrollIntoView();
    }
    setSaid(message);
    return false;
  }

  /** Saved, or what's wrong said. */
  async function save(): Promise<boolean> {
    if (!typed || !form || !unsaved || busy) return false;
    const saving = revision.current;
    if (!typed.name.trim()) return invalid("lookWords", t("editErrName"));
    if (look.email.trim() && !readEmail(look.email)) return invalid("lookWords", t("signInErrEmail"));
    const pays = paymentOf(typed);
    if (typeof pays === "string") return invalid("shopPayPermits", payProblem(pays));
    if (!typed.vouch && needsVouch(typed, original)) return invalid("shopPayPermits", t("shopErrVouch"));
    const terms = stampsOf(stamps);
    if (terms === "bad") return invalid("shopRewards", t("stampErr"));
    const reward = inviteOf(invite);
    if (reward === "bad") return invalid("shopRewards", t("inviteErr"));
    const hung = noticeOf(notice);
    if (hung === "bad") return invalid("shopAnnouncements", t("shopNoticeErr"));
    dirty.current = true;
    setBusy(true);
    setSaid(null);
    try {
      const words = { ...typed, changed: different, demo, pays, permits: { kinds: typed.permits, at: 0 } };
      const saved = await saveMyShop(slug, words, look, listed, summary, terms, reward, hung);
      // Further edits are relative to what we sent, even if this page wasn't refilled.
      baseline.current = form;
      // Don't replace edits made while this save was in flight.
      if (saving === revision.current) {
        fill(saved);
        setSaid(t("shopSaved"));
      }
      setBusy(false);
      return true;
    } catch (e) {
      const why = troubleOf(e);
      const code = e instanceof ApiFail ? e.code : "failed";
      if (shutOut(why)) setTrouble(why);
      else if (code === "vouch" || code === "payemail" || code === "payown") setSaid(t(code === "vouch" ? "shopErrVouch" : code === "payown" ? "shopPayOwn" : "shopErrPayEmail"));
      else setSaid(t(code === "name" ? "editErrName" : code === "stamps" ? "stampErr" : code === "invite" ? "inviteErr" : code === "notice" ? "shopNoticeErr" : code === "bad" ? "lookErr" : code === "photo" ? "lookErrPhoto" : code === "network" ? "netDown" : "editErrFailed"));
    }
    setBusy(false);
    return false;
  }
  /** 不要了: as the shop is. */
  const discard = () => {
    if (last.current) fill(last.current);
    dirty.current = false;
    setSaid(null);
  };
  const leaving = useLeaving(unsaved && !busy, save, discard);
  // where on its page the last change shows, for the mirror to go to
  const shows = useRef<Worn["at"]>(null);
  const changed = (where: Worn["at"] = null) => {
    shows.current = where;
    revision.current++;
    dirty.current = true;
    setSaid(null);
  };
  const set = (more: Partial<Words>) => {
    if (typed) setTyped({ ...typed, ...more });
    changed(SHOWS[Object.keys(more)[0] as keyof Words]);
  };
  const dress = (more: Partial<ShopLook>, where = SHOWS[Object.keys(more)[0] as keyof ShopLook]) => {
    setLook({ ...look, ...more });
    changed(where);
  };
  /** A part of the page shown or not, or moved one place up or down. */
  const toggle = (part: Part) => dress({ parts: look.parts.includes(part) ? look.parts.filter((one) => one !== part) : [...look.parts, part] }, part);
  const move = (part: Part, by: -1 | 1) => {
    const at = look.parts.indexOf(part);
    const to = at + by;
    if (at < 0 || to < 0 || to >= look.parts.length) return;
    const parts = [...look.parts];
    [parts[at], parts[to]] = [parts[to], parts[at]];
    dress({ parts }, part);
  };
  // 顾客手机上的样子 (T97): on a computer the shop's own page stands beside all this, wearing it as it's picked
  const wide = useWide(1200);
  const [mirror, setMirror] = useState<typeof import("./Mirror") | null>(null);
  useEffect(() => {
    if (wide && !helpersOnly && !mirror) void fetched(() => import("./Mirror"), true).then(setMirror, () => {});
  }, [wide]);
  // (what's typed and doesn't hold yet isn't on it)
  const worn = useMemo<Partial<ShopCard> | null>(() => {
    if (!typed) return null;
    const { name, kind, tagline, about, contact, pay, permit } = typed;
    const [pays, hung, card, gift] = [paymentOf(typed), noticeOf(notice), stampsOf(stamps), inviteOf(invite)];
    return { name, kind, tagline, about, contact, pay, permit, look, permits: { kinds: typed.permits, at: 0 }, ...(typeof pays !== "string" && { pays }), notice: hung === "bad" ? null : hung, stamps: card === "bad" ? null : card, invite: gift === "bad" ? null : gift };
  }, [typed, look, notice, stamps, invite]);
  const mirrored = wide && !trouble && worn && mirror;
  // the parts shown, in their order, then the ones left out
  const listedParts = [...look.parts, ...PARTS.filter((part) => !look.parts.includes(part))];

  return (
    <div class={unsaved ? "page page-grouped page-wide page-with-dock" : "page page-grouped page-wide"}>
      <header class="bar">
        <BackLink or={`${BASE}/my/shop`} />
      </header>
      <div class="beside" data-mirror={mirrored ? "" : undefined}>
      <div>
      <section class="hero">
        <h1>{title}</h1>
        {!helpersOnly && <p>{t("lookLead")}</p>}
        {again && unsaved && <p class="hint">{t("editStillHere")}</p>}
      </section>
      {trouble === "forbidden" || trouble === "notfound" ? (
        <div class="empty">
          <p>{t("editNoShop")}</p>
          <a class="btn btn-quiet" href={`${BASE}/my`}>
            {t("myTitle")}
          </a>
        </div>
      ) : trouble ? (
        <TroublePanel trouble={trouble} onRetry={retry} />
      ) : helpersOnly && staff ? null : !typed && <Skeleton />}
      {typed && !trouble && !(helpersOnly && staff) && (
        <form
          noValidate
          class="stack"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <ShopSection title="shopFront" caption={[t(THEME_WORDS[look.theme]), t(COLOR_WORDS[look.color]), look.cover && t("shopHasCover")].filter(Boolean).join(" · ")} first>
            {/* the top of its page as it is now */}
            <div class={`preview ${look.theme === "warm" ? "theme-warm" : look.theme === "bold" ? "theme-bold" : "theme-clean"}${look.font === "serif" ? " font-serif" : ""}`} style={brandStyle(look.color)} aria-label={t("lookPreview")} role="img">
              <span class="preview-cover">{look.cover ? <img src={photoUrl(look.cover, false)} alt="" /> : <span class="store-blank" />}</span>
              <span class="preview-body">
                <span class="shop-logo">{look.logo ? <img src={photoUrl(look.logo, true)} alt="" /> : ([...typed.name.trim()][0] ?? "")}</span>
                <strong class="preview-name">{typed.name}</strong>
                {typed.tagline && <span class="preview-line">{typed.tagline}</span>}
              </span>
            </div>

            <section class="panel">
              <h2 class="panel-title">{t("lookTheme")}</h2>
              <div class="picks" role="radiogroup" aria-label={t("lookTheme")}>
                {THEMES.map((theme) => (
                  <label key={theme} class={look.theme === theme ? "pick pick-on" : "pick"}>
                    <input type="radio" name="theme" value={theme} checked={look.theme === theme} onChange={() => dress({ theme })} />
                    <span class={theme === "warm" ? "pick-art theme-warm" : theme === "bold" ? "pick-art theme-bold" : "pick-art theme-clean"} style={brandStyle(look.color)} aria-hidden="true">
                      <span class="pick-band" />
                      <span class="pick-dot" />
                      <span class="pick-line" />
                      <span class="pick-line pick-line-short" />
                    </span>
                    {t(THEME_WORDS[theme])}
                  </label>
                ))}
              </div>
            </section>

            <section class="panel">
              <h2 class="panel-title">{t("lookColor")}</h2>
              <div class="swatches" role="radiogroup" aria-label={t("lookColor")}>
                {COLORS.map((color) => (
                  <label key={color} class={look.color === color ? "swatch swatch-on" : "swatch"} style={brandStyle(color)}>
                    <input type="radio" name="color" value={color} checked={look.color === color} aria-label={t(COLOR_WORDS[color])} onChange={() => dress({ color })} />
                    {look.color === color && <IconCheck size={18} />}
                  </label>
                ))}
              </div>
            </section>

            <section class="panel">
              <h2 class="panel-title">{t("lookFont")}</h2>
              <div class="picks picks-two" role="radiogroup" aria-label={t("lookFont")}>
                {FONTS.map((font) => (
                  <label key={font} class={look.font === font ? "pick pick-on" : "pick"}>
                    <input type="radio" name="font" value={font} checked={look.font === font} onChange={() => dress({ font })} />
                    <span class={font === "serif" ? "pick-type font-serif" : "pick-type"} aria-hidden="true">
                      {typed.name.trim() ? [...typed.name.trim()].slice(0, 4).join("") : t("brand")} Aa
                    </span>
                    {t(FONT_WORDS[font])}
                  </label>
                ))}
              </div>
            </section>

            <section class="panel stack">
              <PhotoField slug={slug} photo={look.cover} onChange={(cover) => dress({ cover })} label="lookCover" name="cover" wide />
              <p class="hint">{t("lookCoverHint")}</p>
              <PhotoField slug={slug} photo={look.logo} onChange={(logo) => dress({ logo })} label="lookLogo" name="logo" />
            </section>

            <section class="panel">
              <h2 class="panel-title">{t("lookParts")}</h2>
              <p class="hint">{t("lookPartsHint")}</p>
              <ul class="parts">
                {listedParts.map((part) => {
                  const on = look.parts.includes(part);
                  const at = look.parts.indexOf(part);
                  return (
                    <li key={part} class={on ? "part" : "part part-off"}>
                      <label class="choice choice-tick part-pick">
                        <input type="checkbox" name={`part-${part}`} checked={on} onChange={() => toggle(part)} />
                        <span class="tick" aria-hidden="true">
                          <IconCheck size={14} />
                        </span>
                        <span class="choice-what">{t(PART_WORDS[part])}</span>
                      </label>
                      <button type="button" class="icon-btn" aria-label={t("lookPartUp", { part: t(PART_WORDS[part]) })} disabled={!on || at === 0} onClick={() => move(part, -1)}>
                        {svg(20, <path d="M6.5 14.5L12 9l5.5 5.5" />)}
                      </button>
                      <button type="button" class="icon-btn" aria-label={t("lookPartDown", { part: t(PART_WORDS[part]) })} disabled={!on || at === look.parts.length - 1} onClick={() => move(part, 1)}>
                        {svg(20, <path d="M6.5 9.5L12 15l5.5-5.5" />)}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>

            <Gallery slug={slug} photos={look.gallery} onChange={(gallery) => dress({ gallery })} />

            <section class="panel stack">
              <label class="choice choice-tick">
                <input
                  type="checkbox"
                  name="listed"
                  checked={listed}
                  onChange={(event) => {
                    setListed(event.currentTarget.checked);
                    changed();
                  }}
                />
                <span class="tick" aria-hidden="true">
                  <IconCheck size={14} />
                </span>
                <span class="choice-what">
                  {t("shopListed")}
                  <span class="hint">{t("shopListedHint")}</span>
                </span>
              </label>
              {owner && (
                <label class="choice choice-tick">
                  <input
                    type="checkbox"
                    name="demo"
                    checked={demo}
                    onChange={(event) => {
                      setDemo(event.currentTarget.checked);
                      changed();
                    }}
                  />
                  <span class="tick" aria-hidden="true">
                    <IconCheck size={14} />
                  </span>
                  <span class="choice-what">
                    {t("demoTick")}
                    <span class="hint">{t("demoTickHint")}</span>
                  </span>
                </label>
              )}
              <p class="hint">{t("shopEditNote")}</p>
            </section>
          </ShopSection>

          <ShopSection title="lookWords" caption={[typed.name, kindWord(typed.kind)].filter(Boolean).join(" · ")}>
            <section class="panel stack">
              <label class="field">
                <span class="field-label">{t("ownerName")}</span>
                <input type="text" name="shopname" maxLength={40} autocomplete="off" value={typed.name} onInput={(event) => set({ name: event.currentTarget.value })} />
              </label>
              <label class="field">
                <span class="field-label">{t("ownerKind")}</span>
                <select name="kind" value={typed.kind} onChange={(event) => set({ kind: event.currentTarget.value as ShopKind })}>
                  {SHOP_KINDS.map((each) => (
                    <option key={each} value={each}>
                      {kindWord(each)}
                    </option>
                  ))}
                </select>
              </label>
              <label class="field">
                <span class="field-label">{t("lookTagline")}</span>
                <input type="text" name="tagline" maxLength={60} autocomplete="off" value={typed.tagline} onInput={(event) => set({ tagline: event.currentTarget.value })} />
                <span class="hint">{t("lookTaglineHint")}</span>
              </label>
              <label class="field">
                <span class="field-label">{t("ownerAbout")}</span>
                <textarea name="about" rows={3} maxLength={600} value={typed.about} onInput={(event) => set({ about: event.currentTarget.value })} />
              </label>
              {original?.contact && (
                <label class="field">
                  <span class="field-label">{t("ownerContactOld")}</span>
                  <textarea name="contact" rows={2} maxLength={300} value={typed.contact} onInput={(event) => set({ contact: event.currentTarget.value })} />
                  <span class="hint">{t("ownerContactOldHint")}</span>
                </label>
              )}
              <label class="field">
                <span class="field-label">{t("shopHours")}</span>
                <textarea name="hours" rows={2} maxLength={HOURS_MAX} value={look.hours} onInput={(event) => dress({ hours: event.currentTarget.value })} />
                <span class="hint">{t("lookHoursHint")}</span>
              </label>
              <label class="field">
                <span class="field-label">{t("lookWechat")}</span>
                <input type="text" name="wechat" maxLength={40} autocomplete="off" autocapitalize="off" value={look.wechat} onInput={(event) => dress({ wechat: event.currentTarget.value })} />
              </label>
              <label class="field">
                <span class="field-label">{t("lookInstagram")}</span>
                <input type="text" name="instagram" maxLength={60} autocomplete="off" autocapitalize="off" value={look.instagram} onInput={(event) => dress({ instagram: event.currentTarget.value })} />
              </label>
              <label class="field">
                <span class="field-label">{t("lookPhone")}</span>
                <input type="tel" name="phone" maxLength={20} autocomplete="off" value={look.phone} onInput={(event) => dress({ phone: event.currentTarget.value })} />
              </label>
              <label class="field">
                <span class="field-label">{t("lookEmail")}</span>
                <input type="email" name="email" maxLength={80} autocomplete="off" value={look.email} onInput={(event) => dress({ email: event.currentTarget.value })} />
                <span class="hint">{t("lookReachHint")}</span>
              </label>
            </section>
          </ShopSection>

          <ShopSection title="shopPayPermits" caption={[...typed.pays.ways.map((way) => t(payLabels[way])), ...typed.permits.map((kind) => t(permitLabels[kind]))].join(lang === "zh" ? "、" : ", ") || typed.pay || typed.permit || t("shopUnset")}>
            <section class="panel stack">
              {last.current?.helps ? (
                <div class="field">
                  <span class="field-label">{t("shopPayWays")}</span>
                  <PayHow shop={last.current.shop} heading={null} />
                  <span class="hint">{t("shopPayOwn")}</span>
                </div>
              ) : (
                <PayFields typed={typed} onChange={set} />
              )}
              <PermitFields typed={typed} onChange={set} required={needsVouch(typed, original)} />
            </section>
          </ShopSection>

          <ShopSection title="shopRewards" caption={[stamps.on && t("shopStamps"), invite.on && t("shopInvite")].filter(Boolean).join(" · ") || t("shopOff")}>
            <StampsPanel
              name={typed.name}
              typed={stamps}
              onChange={(more) => {
                setStamps({ ...stamps, ...more });
                changed("top");
              }}
            />

            <InviteGiftPanel
              slug={slug}
              name={typed.name}
              typed={invite}
              onChange={(more) => {
                setInvite({ ...invite, ...more });
                changed("top");
              }}
            />
          </ShopSection>

          <ShopSection title="shopAnnouncements" caption={notice.on ? notice.text.trim() || t("shopOn") : t("shopOff")}>
            <NoticePanel
              typed={notice}
              onChange={(more) => {
                setNotice({ ...notice, ...more });
                changed("top");
              }}
            />
          </ShopSection>

          <ShopSection title="shopDaily" caption={t(summary ? "shopOn" : "shopOff")}>
            <section class="panel stack">
              <label class="choice choice-tick">
                <input
                  type="checkbox"
                  name="summary"
                  checked={summary}
                  onChange={(event) => {
                    setSummary(event.currentTarget.checked);
                    changed();
                  }}
                />
                <span class="tick" aria-hidden="true">
                  <IconCheck size={14} />
                </span>
                <span class="choice-what">
                  {t("shopSummary")}
                  <span class="hint">{t("shopSummaryHint")}</span>
                </span>
              </label>
            </section>
          </ShopSection>

          <Toast text={said} action={!unsaved ? t("shopView") : undefined} onAction={() => location.assign(front)} />
          {unsaved && <SaveBar busy={busy} onDrop={discard} />}
          {leaving}
        </form>
      )}
      {staff && !trouble && (
        <ShopSection title="helpersTitle" caption={String(staff.helpers.length)} first={helpersOnly}>
          <HelpersPanel slug={slug} staff={staff} onChange={(next) => { dirty.current = true; setStaff(next); }} />
        </ShopSection>
      )}
      {/* 中英对照 (T82): how what's written here reads in the other language */}
      {typed && !trouble && (
        <a class="panel words-door" href={`${BASE}/my/s/${slug}/words`}>
          <IconTongues size={22} />
          <span class="words-door-what">
            <strong>{t("wordsTitle")}</strong>
            <span class="hint">{t("wordsCard")}</span>
          </span>
          <IconNext size={16} />
        </a>
      )}
      {typed && !trouble && (
        <a class="btn btn-quiet btn-block" href={front}>
          {t("shopViewPublic")}
        </a>
      )}
      </div>
      {mirrored && <mirror.Mirror slug={slug} page={front} worn={worn!} at={shows.current} />}
      </div>
    </div>
  );
}

/**
 * 店员账号 (src/engine/helpers.ts): the shop's helpers, each to take out, and one more by the email of
 * their changle.ca account. Kept at once, each by itself (not with the page's save); what a helper
 * may do, and that they see buyers' names, numbers and addresses, said before the field. A helper who
 * manages them gives only the rights they have, and their own stay as they are (T173).
 */
function HelpersPanel({ slug, staff: { helpers, me }, onChange }: { slug: string; staff: HelpersPage; onChange: (staff: HelpersPage) => void }) {
  const mine = me?.rights ?? RIGHTS;
  const any = mine.length === RIGHTS.length;
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const [manager, setManager] = useState(false);
  const [editing, setEditing] = useState<Helper | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  async function move(what: "add" | "remove" | "rights", who: string, rights?: readonly Right[]) {
    setBusy(true);
    setSaid(null);
    try {
      const next = what === "add" ? given(mine, manager ? MANAGER : CLERK) : rights;
      onChange(await moveHelper(slug, what, who, next));
      if (what === "add") {
        setEmail("");
        setManager(false);
      } else if (what === "rights") {
        setEditing(null);
        setToast(t("rightsSaved"));
      }
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setSaid(why === "email" ? t("helperErrEmail") : why === "helper" ? t("helperErrOwn") : why === "helpers" ? t("helperErrMany", { n: HELPERS_MAX }) : t(why === "network" ? "netDown" : "failed"));
    }
    setBusy(false);
  }
  return (
    <section class="panel stack" aria-labelledby="helpers-title">
      <h2 class="panel-title" id="helpers-title">
        {t("helpersTitle")}
      </h2>
      <p class="hint">{t("helperRightsHint")}</p>
      <p class="helpers-see">{t("helpersSee")}</p>
      {helpers.length > 0 && (
        <ul class="helpers">
          {helpers.map((one) => (
            <li key={one.email}>
              <span class="helper-email">
                {wasEmail(one.email) ?? one.email}
                <br />
                {wasEmail(one.email) && (
                  <>
                    <span class="hint">{t("helperMoved")}</span>
                    <br />
                  </>
                )}
                {one.email === me?.email && (
                  <>
                    <span class="hint">{t("helperYou")}</span>
                    <br />
                  </>
                )}
                <span class="chip">{t(one.rights.length === MANAGER.length ? "presetManager" : one.rights.length === 1 && one.rights.includes("handle") ? "presetClerk" : "presetCustom")}</span>
              </span>
              {one.email !== me?.email && (
                <button
                  type="button"
                  class="btn btn-quiet btn-sm"
                  disabled={busy}
                  onClick={() => {
                    setSaid(null);
                    setEditing(one);
                  }}
                >
                  {t("helperRights")}
                </button>
              )}
              <button type="button" class="btn btn-quiet btn-sm" disabled={busy} aria-label={t("helperRemoveOf", { email: wasEmail(one.email) ?? one.email })} onClick={() => void move("remove", one.email)}>
                {t("helperRemove")}
              </button>
            </li>
          ))}
        </ul>
      )}
      {helpers.length < HELPERS_MAX && (
        <>
          <label class="field">
            <span class="field-label">{t("helperEmail")}</span>
            <input
              type="email"
              name="helper-email"
              inputMode="email"
              autoComplete="off"
              autoCapitalize="none"
              spellcheck={false}
              maxLength={254}
              placeholder="name@example.com"
              value={email}
              onInput={(event) => {
                setEmail(event.currentTarget.value);
                setSaid(null);
              }}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                event.preventDefault();
                if (email.trim() && !busy) void move("add", email);
              }}
            />
            <span class="hint">{t("helpersHow")}</span>
          </label>
          <fieldset class="choices">
            <legend class="field-label">{t("helperRights")}</legend>
            <div class="fields-two">
              <label class="choice" title={mine.includes("handle") ? t("helpersLine") : undefined}>
                <input type="radio" name="helper-preset" value="clerk" checked={!manager} onChange={() => setManager(false)} />
                <span class="choice-what">
                  {t("presetClerk")}
                  <span class="hint">{t(mine.includes("handle") ? "presetClerkHint" : "presetLookHint")}</span>
                </span>
              </label>
              <label class="choice">
                <input type="radio" name="helper-preset" value="manager" checked={manager} onChange={() => setManager(true)} />
                <span class="choice-what">
                  {t(any ? "presetManager" : "presetMine")}
                  <span class="hint">{t(any ? "presetManagerHint" : "presetMineHint")}</span>
                </span>
              </label>
            </div>
          </fieldset>
          <button type="button" class="btn btn-quiet btn-block" disabled={busy || !email.trim()} onClick={() => void move("add", email)}>
            {t("helperAdd")}
          </button>
        </>
      )}
      {editing ? (
        <RightsSheet helper={editing} mine={mine} busy={busy} error={said} onClose={() => setEditing(null)} onSave={(rights) => void move("rights", editing.email, rights)} />
      ) : said && (
        <p class="problem" role="alert">
          {said}
        </p>
      )}
      <Toast text={toast} />
    </section>
  );
}

const RIGHT_WORDS: Record<Right, [Key, Key]> = {
  handle: ["rightHandle", "rightHandleHint"],
  cancel: ["rightCancel", "rightCancelHint"],
  goods: ["rightGoods", "rightGoodsHint"],
  page: ["rightPage", "rightPageHint"],
  customers: ["rightCustomers", "rightCustomersHint"],
  talk: ["rightTalk", "rightTalkHint"],
  numbers: ["rightNumbers", "rightNumbersHint"],
  people: ["rightPeople", "rightPeopleHint"],
};

function RightsSheet({ helper, mine, busy, error, onClose, onSave }: { helper: Helper; mine: readonly Right[]; busy: boolean; error: string | null; onClose: () => void; onSave: (rights: readonly Right[]) => void }) {
  const [rights, setRights] = useState<readonly Right[]>(helper.rights);
  const any = mine.length === RIGHTS.length;
  return (
    <Sheet
      title={t("helperRights")}
      onClose={onClose}
      footer={
        <>
          {error && <p class="problem" role="alert">{error}</p>}
          <button type="button" class="btn btn-primary btn-block" aria-busy={busy} disabled={busy} onClick={() => onSave(rights)}>
            {t("rightsSave")}
          </button>
        </>
      }
    >
      <p class="helper-email">{wasEmail(helper.email) ?? helper.email}</p>
      <div class="fields-two">
        <button type="button" class="btn btn-quiet" onClick={() => setRights(given(mine, CLERK, rights))}>{t("presetClerk")}</button>
        <button type="button" class="btn btn-quiet" onClick={() => setRights(given(mine, MANAGER, rights))}>{t(any ? "presetManager" : "presetMine")}</button>
      </div>
      {!any && <p class="hint">{t("rightsNotYours")}</p>}
      <div class="choices">
        {RIGHTS.map((right) => {
          const [label, hint] = RIGHT_WORDS[right];
          const checked = rights.includes(right);
          return (
            <label key={right} class="choice choice-tick">
              <input type="checkbox" name={right} checked={checked} disabled={!mine.includes(right)} onChange={() => setRights(checked ? rights.filter((one) => one !== right) : [...rights, right])} />
              <span class="tick" aria-hidden="true">
                <IconCheck size={14} />
              </span>
              <span class="choice-what">
                {t(label)}
                <span class="hint">{t(hint)}</span>
              </span>
            </label>
          );
        })}
      </div>
    </Sheet>
  );
}

/** The shop's album: its photos (up to nine), each to take out, and one more from the phone, sent at once. */
/**
 * 集点卡: on or off; how many orders fill a card, what its coupon takes off and from how much; and
 * the card as buyers see it on 我的, a few in, to see it before saving.
 */
function StampsPanel({ name, typed, onChange }: { name: string; typed: StampsTyped; onChange: (more: Partial<StampsTyped>) => void }) {
  const terms = stampsOf(typed);
  return (
    <section class="panel stack" aria-labelledby="stamps-title">
      <h2 class="panel-title" id="stamps-title">
        {t("shopStamps")}
      </h2>
      <label class="choice choice-tick">
        <input type="checkbox" name="stamps-on" checked={typed.on} onChange={(event) => onChange({ on: event.currentTarget.checked })} />
        <span class="tick" aria-hidden="true">
          <IconCheck size={14} />
        </span>
        <span class="choice-what">
          {t("shopStampsOn")}
          <span class="hint">{t("shopStampsHint")}</span>
        </span>
      </label>
      {typed.on && (
        <>
          <div class="fields-two">
            <label class="field">
              <span class="field-label">{t("shopStampsNeed")}</span>
              <select name="stamps-need" value={typed.need} onChange={(event) => onChange({ need: Number(event.currentTarget.value) })}>
                {(STAMP_NEEDS.includes(typed.need) ? STAMP_NEEDS : [...STAMP_NEEDS, typed.need].sort((a, b) => a - b)).map((need) => (
                  <option key={need} value={need}>
                    {t("shopStampsNeedN", { n: need })}
                  </option>
                ))}
              </select>
            </label>
            <label class="field">
              <span class="field-label">{t("shopStampsOff")}</span>
              <input type="text" name="stamps-off" inputMode="decimal" maxLength={9} autocomplete="off" value={typed.off} aria-invalid={terms === "bad" && !(cents(typed.off) ?? 0) ? "true" : undefined} onInput={(event) => onChange({ off: event.currentTarget.value })} />
            </label>
          </div>
          <label class="field">
            <span class="field-label">{t("shopStampsEach")}</span>
            <input type="text" name="stamps-each" inputMode="decimal" maxLength={9} autocomplete="off" value={typed.each} aria-invalid={terms === "bad" && typed.each.trim() !== "" && cents(typed.each) === null ? "true" : undefined} onInput={(event) => onChange({ each: event.currentTarget.value })} />
            <span class="hint">{t("shopStampsEachHint")}</span>
          </label>
          <label class="field">
            <span class="field-label">{t("shopStampsMin")}</span>
            <input type="text" name="stamps-min" inputMode="decimal" maxLength={9} autocomplete="off" value={typed.min} onInput={(event) => onChange({ min: event.currentTarget.value })} />
            <span class="hint">{t("shopStampsMinHint")}</span>
          </label>
          {terms === "bad" ? (
            <p class="problem">{t("stampErr")}</p>
          ) : (
            terms && (
              <div class="stack">
                <span class="field-label">{t("shopStampsPreview")}</span>
                <StampCard name={name || t("shopStamps")} terms={terms} have={Math.min(2, terms.need - 1)} rewards={0} href={null} />
              </div>
            )
          )}
          <p class="hint">{t("shopStampsOffNote")}</p>
        </>
      )}
    </section>
  );
}

/** 店铺公告: hung or not; what it says, its last day (or none: until it's taken down), and how buyers see it at the top of the shop's page. */
function NoticePanel({ typed, onChange }: { typed: NoticeTyped; onChange: (more: Partial<NoticeTyped>) => void }) {
  const hung = noticeOf(typed);
  const first = today();
  return (
    <section class="panel stack" aria-labelledby="notice-title">
      <h2 class="panel-title" id="notice-title">
        {t("shopNotice")}
      </h2>
      <label class="choice choice-tick">
        <input type="checkbox" name="notice-on" checked={typed.on} onChange={(event) => onChange({ on: event.currentTarget.checked })} />
        <span class="tick" aria-hidden="true">
          <IconCheck size={14} />
        </span>
        <span class="choice-what">
          {t("shopNoticeOn")}
          <span class="hint">{t("shopNoticeHint")}</span>
        </span>
      </label>
      {typed.over && !typed.on && <p class="hint">{t("shopNoticeOver")}</p>}
      {typed.on && (
        <>
          <label class="field">
            <span class="field-label">{t("shopNoticeText")}</span>
            <textarea name="notice-text" rows={2} maxLength={ANNOUNCE_MAX} placeholder={t("shopNoticePlaceholder")} value={typed.text} aria-invalid={hung === "bad" && !typed.text.trim() ? "true" : undefined} onInput={(event) => onChange({ text: event.currentTarget.value })} />
          </label>
          <label class="field">
            <span class="field-label">{t("shopNoticeUntil")}</span>
            <input type="date" name="notice-until" min={first} max={vancouverDay(nowish() + ANNOUNCE_DAYS_MAX * 86_400_000)} value={typed.until} aria-invalid={hung === "bad" && typed.until !== "" && typed.until < first ? "true" : undefined} onInput={(event) => onChange({ until: event.currentTarget.value })} />
            <span class="hint">{t("shopNoticeUntilHint")}</span>
          </label>
          {hung !== "bad" && hung && (
            <div class="stack">
              <span class="field-label">{t("shopNoticePreview")}</span>
              <Announce notice={hung} />
            </div>
          )}
        </>
      )}
    </section>
  );
}

/** 邀请有礼: on or off; the coupon (as 集点卡's) and how long it's good for; the ticket the one who invited gets. */
function InviteGiftPanel({ slug, name, typed, onChange }: { slug: string; name: string; typed: InviteTyped; onChange: (more: Partial<InviteTyped>) => void }) {
  const terms = inviteOf(typed);
  return (
    <section class="panel stack" aria-labelledby="invite-title">
      <h2 class="panel-title" id="invite-title">
        {t("shopInvite")}
      </h2>
      <label class="choice choice-tick">
        <input type="checkbox" name="invite-on" checked={typed.on} onChange={(event) => onChange({ on: event.currentTarget.checked })} />
        <span class="tick" aria-hidden="true">
          <IconCheck size={14} />
        </span>
        <span class="choice-what">
          {t("shopInviteOn")}
          <span class="hint">{t("shopInviteHint")}</span>
        </span>
      </label>
      {typed.on && (
        <>
          <div class="fields-two">
            <label class="field">
              <span class="field-label">{t("shopStampsOff")}</span>
              <input type="text" name="invite-off" inputMode="decimal" maxLength={9} autocomplete="off" value={typed.off} aria-invalid={terms === "bad" && !(cents(typed.off) ?? 0) ? "true" : undefined} onInput={(event) => onChange({ off: event.currentTarget.value })} />
            </label>
            <label class="field">
              <span class="field-label">{t("giftDays")}</span>
              <select name="invite-days" value={typed.days} onChange={(event) => onChange({ days: Number(event.currentTarget.value) })}>
                {GIFT_DAYS.map((days) => (
                  <option key={days} value={days}>
                    {t("giftDaysN", { n: days })}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label class="field">
            <span class="field-label">{t("shopStampsMin")}</span>
            <input type="text" name="invite-min" inputMode="decimal" maxLength={9} autocomplete="off" value={typed.min} onInput={(event) => onChange({ min: event.currentTarget.value })} />
            <span class="hint">{t("shopStampsMinHint")}</span>
          </label>
          {terms === "bad" ? (
            <p class="problem">{t("inviteErr")}</p>
          ) : (
            terms && (
              <div class="stack">
                <span class="field-label">{t("shopStampsPreview")}</span>
                <ul class="me-coupons">
                  <GiftTicket gift={{ id: "preview", shop: { slug, name: name || t("shopInvite") }, off: terms.off, min: terms.min, until: giftUntil(nowish(), terms.days), note: "", invite: true, tail: "", proof: "" }} />
                </ul>
              </div>
            )
          )}
        </>
      )}
    </section>
  );
}

function Gallery({ slug, photos, onChange }: { slug: string; photos: string[]; onChange: (photos: string[]) => void }) {
  return (
    <section class="panel">
      <h2 class="panel-title">{t("lookGallery", { n: GALLERY_MAX })}</h2>
      <PhotoAlbum slug={slug} photos={photos} max={GALLERY_MAX} name="gallery-photo" onChange={onChange} />
    </section>
  );
}
