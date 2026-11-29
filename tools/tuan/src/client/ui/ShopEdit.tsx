// A shop's own page to dress, and what it says about itself, for its own people to change
// (/tuan/my/s/<shop>). How its page looks (src/engine/look.ts; Steve 2026-11-29: each shop decorates
// its own, from a style it picks and then its own touches): the style, the color, the type, a cover
// and a logo, a line under its name, the parts of its page and their order, more photos, its hours
// and how to reach it, with a preview of the top of its page as it changes. Then its name, its kind,
// about it, how to reach it and pay it, its permit, and whether the home shows it. Its address, who
// runs it and whether it's taking orders stay the site owner's to change.
import { useEffect, useRef, useState } from "preact/hooks";
import type { ShopCard } from "../../api";
import { BASE } from "../../base";
import { COLORS, FONTS, GALLERY_MAX, HOURS_MAX, LOOK, PARTS, THEMES, type Color, type Part, type ShopLook } from "../../engine/look";
import { SHOP_KINDS, type ShopKind } from "../../engine/types";
import { ApiFail, getMyShop, photoUrl, saveMyShop, session } from "../api";
import { t, type Key } from "../i18n";
import { brandStyle, IconBack, IconCheck, IconClose, IconPlus, kindWord, svg, useLang, useTitle } from "./common";
import { PhotoField } from "./Editor";
import { onReturn, shutOut, troubleOf, TroublePanel, type Trouble } from "./My";
import { sendPhoto } from "./photos";

type Words = Omit<ShopCard, "slug" | "look">;
const wordsOf = ({ slug: _slug, look: _look, ...words }: ShopCard): Words => words;

const THEME_WORDS: Record<ShopLook["theme"], Key> = { clean: "themeClean", warm: "themeWarm", bold: "themeBold" };
const COLOR_WORDS: Record<Color, Key> = { amber: "colorAmber", coral: "colorCoral", rose: "colorRose", jade: "colorJade", sky: "colorSky", violet: "colorViolet", ink: "colorInk" };
const FONT_WORDS: Record<ShopLook["font"], Key> = { sans: "fontSans", serif: "fontSerif" };
const PART_WORDS: Record<Part, Key> = { goods: "shopGoods", buys: "shopBuys", about: "shopAbout", gallery: "shopGallery", hours: "shopHours", contact: "shopReach" };

export function ShopEdit({ slug }: { slug: string }) {
  useLang();
  useTitle(t("shopEditTitle"));
  const [typed, setTyped] = useState<Words | null>(null);
  const [look, setLook] = useState<ShopLook>(LOOK);
  const [listed, setListed] = useState(true);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);
  const loaded = useRef(false);

  async function load() {
    if (!session()) return setTrouble("signin");
    try {
      const mine = await getMyShop(slug);
      setTyped(wordsOf(mine.shop));
      setLook(mine.shop.look);
      setListed(mine.listed);
      loaded.current = true;
      setTrouble(null);
    } catch (e) {
      setTrouble(troubleOf(e));
    }
  }
  useEffect(() => {
    void load();
    // back from signing in: read it then, but never over what's being typed
    return onReturn(() => void (loaded.current || load()));
  }, []);

  async function save() {
    if (!typed) return;
    if (!typed.name.trim()) return setSaid({ ok: false, text: t("editErrName") });
    setBusy(true);
    setSaid(null);
    try {
      const saved = await saveMyShop(slug, typed, look, listed);
      setTyped(wordsOf(saved.shop));
      setLook(saved.shop.look);
      setListed(saved.listed);
      setSaid({ ok: true, text: t("shopSaved") });
    } catch (e) {
      const why = troubleOf(e);
      const code = e instanceof ApiFail ? e.code : "failed";
      if (shutOut(why)) setTrouble(why);
      else setSaid({ ok: false, text: t(code === "name" ? "editErrName" : code === "bad" ? "lookErr" : code === "photo" ? "lookErrPhoto" : code === "network" ? "netDown" : "editErrFailed") });
    }
    setBusy(false);
  }
  const set = (more: Partial<Words>) => {
    if (typed) setTyped({ ...typed, ...more });
    setSaid(null);
  };
  const dress = (more: Partial<ShopLook>) => {
    setLook({ ...look, ...more });
    setSaid(null);
  };
  /** A part of the page shown or not, or moved one place up or down. */
  const toggle = (part: Part) => dress({ parts: look.parts.includes(part) ? look.parts.filter((one) => one !== part) : [...look.parts, part] });
  const move = (part: Part, by: -1 | 1) => {
    const at = look.parts.indexOf(part);
    const to = at + by;
    if (at < 0 || to < 0 || to >= look.parts.length) return;
    const parts = [...look.parts];
    [parts[at], parts[to]] = [parts[to], parts[at]];
    dress({ parts });
  };
  // the parts shown, in their order, then the ones left out
  const listedParts = [...look.parts, ...PARTS.filter((part) => !look.parts.includes(part))];

  return (
    <div class="page">
      <header class="bar">
        <a class="bar-back" href={`${BASE}/my`}>
          <IconBack />
          {t("myTitle")}
        </a>
      </header>
      <section class="hero">
        <h1>{t("shopEditTitle")}</h1>
        <p>{t("lookLead")}</p>
      </section>
      {trouble === "forbidden" || trouble === "notfound" ? (
        <div class="empty">
          <p>{t("editNoShop")}</p>
          <a class="btn btn-quiet" href={`${BASE}/my`}>
            {t("myTitle")}
          </a>
        </div>
      ) : trouble ? (
        <TroublePanel trouble={trouble} onRetry={() => void load()} />
      ) : !typed ? (
        <p class="loading">{t("loading")}</p>
      ) : (
        <form
          class="stack"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          {/* the top of its page as it is now */}
          <div class={`preview ${look.theme === "warm" ? "theme-warm" : look.theme === "bold" ? "theme-bold" : "theme-clean"}${look.font === "serif" ? " font-serif" : ""}`} style={brandStyle(look.color)} aria-label={t("lookPreview")} role="img">
            <span class="preview-cover">{look.cover ? <img src={photoUrl(look.cover, false)} alt="" /> : <span class="store-blank" />}</span>
            <span class="preview-body">
              <span class="shop-logo">{look.logo ? <img src={photoUrl(look.logo, true)} alt="" /> : ([...typed.name.trim()][0] ?? "")}</span>
              <strong class="preview-name">{typed.name}</strong>
              {typed.tagline && <span class="preview-line">{typed.tagline}</span>}
              <span class="shop-kind-chip">{kindWord(typed.kind)}</span>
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
            <label class="field">
              <span class="field-label">{t("lookTagline")}</span>
              <input type="text" name="tagline" maxLength={60} autocomplete="off" value={typed.tagline} onInput={(event) => set({ tagline: event.currentTarget.value })} />
              <span class="hint">{t("lookTaglineHint")}</span>
            </label>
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
              <span class="hint">{t("lookReachHint")}</span>
            </label>
          </section>

          <section class="panel stack">
            <h2 class="panel-title">{t("lookWords")}</h2>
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
              <span class="field-label">{t("ownerAbout")}</span>
              <textarea name="about" rows={3} maxLength={600} value={typed.about} onInput={(event) => set({ about: event.currentTarget.value })} />
            </label>
            <label class="field">
              <span class="field-label">{t("ownerContact")}</span>
              <textarea name="contact" rows={2} maxLength={300} value={typed.contact} onInput={(event) => set({ contact: event.currentTarget.value })} />
            </label>
            <label class="field">
              <span class="field-label">{t("ownerPay")}</span>
              <textarea name="pay" rows={3} maxLength={600} value={typed.pay} onInput={(event) => set({ pay: event.currentTarget.value })} />
            </label>
            <label class="field">
              <span class="field-label">{t("shopPermitField")}</span>
              <input type="text" name="permit" maxLength={200} autocomplete="off" value={typed.permit} onInput={(event) => set({ permit: event.currentTarget.value })} />
              <span class="hint">{t("shopPermitHint")}</span>
            </label>
            <label class="choice choice-tick">
              <input
                type="checkbox"
                name="listed"
                checked={listed}
                onChange={(event) => {
                  setListed(event.currentTarget.checked);
                  setSaid(null);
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
            <p class="hint">{t("shopEditNote")}</p>
          </section>

          {said && (
            <p class={said.ok ? "hint" : "problem"} role="status">
              {said.text}
            </p>
          )}
          <button type="submit" class="btn btn-primary btn-block" disabled={busy}>
            {t("editSave")}
          </button>
          <a class="btn btn-quiet btn-block" href={`${BASE}/s/${slug}`}>
            {t("shopViewPublic")}
          </a>
        </form>
      )}
    </div>
  );
}

/** The shop's album: its photos (up to nine), each to take out, and one more from the phone, sent at once. */
function Gallery({ slug, photos, onChange }: { slug: string; photos: string[]; onChange: (photos: string[]) => void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  async function add(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setProblem(null);
    try {
      const id = await sendPhoto(slug, file);
      if (!photos.includes(id)) onChange([...photos, id].slice(0, GALLERY_MAX));
    } catch (e) {
      const code = e instanceof ApiFail ? e.code : e instanceof Error && e.message === "big" ? "big" : "failed";
      setProblem(t(code === "limit" ? "editPhotoLimit" : code === "network" ? "netDown" : code === "big" ? "editPhotoBig" : code === "signin" || code === "down" ? "signInStale" : "editPhotoErr"));
    }
    setBusy(false);
  }
  return (
    <section class="panel">
      <h2 class="panel-title">{t("lookGallery", { n: GALLERY_MAX })}</h2>
      <ul class="album">
        {photos.map((photo, at) => (
          <li key={photo} class="album-pic">
            <img src={photoUrl(photo, true)} alt="" />
            <button type="button" class="icon-btn album-out" aria-label={t("lookGalleryRemove", { n: at + 1 })} onClick={() => onChange(photos.filter((one) => one !== photo))}>
              <IconClose size={18} />
            </button>
          </li>
        ))}
        {photos.length < GALLERY_MAX && (
          <li>
            <label class="album-add" aria-busy={busy ? "true" : undefined}>
              <input
                type="file"
                accept="image/*"
                name="gallery-photo"
                disabled={busy}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";
                  void add(file);
                }}
              />
              <IconPlus />
              {t(busy ? "editPhotoBusy" : "lookGalleryAdd")}
            </label>
          </li>
        )}
      </ul>
      {problem && (
        <p class="problem" role="alert">
          {problem}
        </p>
      )}
    </section>
  );
}
