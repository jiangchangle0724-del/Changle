import { useEffect, useState } from "preact/hooks";
import type { HomePage, OfferPage } from "../../api";
import { BASE } from "../../base";
import { fullName } from "../../engine/types";
import { WEEKLY_DAYS, weeklyPicks, weeklyPost, type WeeklyInput, type WeeklyWords } from "../../engine/weekly";
import { XHS_TITLE_MAX, xhsText } from "../../engine/xhs";
import { getHome, getMy, getOffer, getShop } from "../api";
import { dayText, inWeChat, t, whenText } from "../i18n";
import { IconBack, Skeleton, useLang, useTitle } from "./common";
import { useMerchant, troubleOf, TroublePanel, type Trouble } from "./My";
import type { PosterParts } from "./poster";
import { posterHeading, posterItem, shopParts } from "./ShopPoster";
import { addressOf, XhsFields, xhsWords } from "./XhsSheet";

function words(): WeeklyWords {
  const { city, and, tags } = xhsWords();
  const short = [...t("weeklyPostShort")];
  return {
    title: (n) => t("weeklyPostTitle", { n }),
    short: short.length > XHS_TITLE_MAX ? short.slice(0, XHS_TITLE_MAX - 1).join("") + "…" : short.join(""),
    intro: t("weeklyIntro"),
    buyLine: (shop, title, when, places) => t("weeklyBuyLine", { shop, title, when, places: places ? t("weeklyPlaces", { places }) : "" }),
    newShops: (shops) => t("weeklyNew", { shops }),
    find: t("weeklyFind"),
    and,
    city,
    tags: { kind: tags.kind, always: t("weeklyTags").split(" ") },
  };
}

function buyParts({ shop, offer, items }: OfferPage, when: string): PosterParts {
  const now = Date.now();
  return {
    shop: posterHeading(shop.name, now),
    title: offer.title,
    closes: when,
    items: items.filter((item) => item.left === null || item.left >= item.least)
      .map((item) => posterItem(fullName(item), item, now)),
    brand: t("posterBrand"),
    more: (n) => t("xhsMore", { n }),
    link: "",
    scan: "",
  };
}

type Picture = { name: string; url: string; file: File };

async function picture(blob: Blob, name: string, n: number): Promise<Picture> {
  // Like PosterPicture, use data URLs so a long press in WeChat saves the picture.
  const url = await new Promise<string>((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(blob);
  });
  return { name, url, file: new File([blob], `${n} ${name}.png`, { type: "image/png" }) };
}

async function roundup(home: HomePage, progress: (text: string) => void, stopped: () => boolean) {
  const { buys, shops } = weeklyPicks(home, home.now);
  const picks = [...buys, ...shops];
  if (!picks.length) return null;
  const { drawPoster, drawCover } = await import("./poster");
  const from = dayText(home.now);
  const to = dayText(home.now + (WEEKLY_DAYS - 1) * 86_400_000);
  const input: WeeklyInput = { from, to, buys: [], shops: [], kinds: [] };
  const photos: { shop: string; photo: string | null }[] = [];
  const pictures: Picture[] = [];
  const seen = new Set<string>();
  const of = picks.length + 1;
  for (const [i, pick] of picks.entries()) {
    if (stopped()) return null;
    progress(t("weeklyBusy", { n: i + 1, of }));
    const shop = "id" in pick ? pick.shop : pick;
    const name = xhsText(shop.name);
    if (!seen.has(shop.slug)) {
      seen.add(shop.slug);
      input.kinds.push(shop.kind);
    }
    const tile = { shop: name, photo: "id" in pick ? pick.photo : pick.cover ?? pick.shots[0] ?? null };
    photos.push(tile);
    try {
      let parts: PosterParts;
      if ("id" in pick) {
        const when = pick.opensAt === null ? t("posterCloses", { when: whenText(pick.closesAt) }) : t("posterOpens", { when: whenText(pick.opensAt) });
        const buy: WeeklyInput["buys"][number] = { shop: shop.name, title: pick.title, when, places: [] };
        input.buys.push(buy);
        const page = await getOffer(pick.id);
        buy.places = [
          ...page.points.map((p) => p.name + " " + p.address),
          ...page.rules.filter((r) => r.kind === "area").map((r) => r.label),
        ];
        parts = buyParts(page, when);
      } else {
        input.shops.push(shop.name);
        parts = shopParts(await getShop(pick.slug));
      }
      tile.photo = parts.cover ?? parts.items.find((item) => item.photo)?.photo ?? null;
      const blob = await drawPoster({
        ...parts, code: false, find: t("posterOpen"), address: addressOf(shop.slug),
        shop: xhsText(parts.shop), title: xhsText(parts.title), closes: xhsText(parts.closes),
        story: xhsText(parts.story ?? ""),
        items: parts.items.map((item) => ({ ...item, name: xhsText(item.name) })),
        more: (n) => t("xhsMore", { n }),
      });
      pictures.push(await picture(blob, name, i + 2));
    } catch (e) {
      console.error("tuan weekly poster", e);
    }
  }
  if (stopped()) return null;
  progress(t("weeklyBusy", { n: of, of }));
  const title = t("weeklyCoverTitle");
  try {
    const cover = await drawCover({
      title, dates: t("weeklyCoverDates", { from, to }),
      count: t("weeklyCoverCount", { shops: input.kinds.length, buys: buys.length }),
      photos, brand: posterHeading(t("posterBrand"), home.now), find: t("weeklyOpen"), address: "changle.ca/tuan",
    });
    pictures.unshift(await picture(cover, title, 1));
  } catch (e) {
    console.error("tuan weekly cover", e);
  }
  return { pictures, post: weeklyPost(input, words()) };
}

export function Weekly() {
  const lang = useLang();
  useTitle(t("weeklyTitle"));
  return (
    <div class="page page-grouped">
      <header class="bar">
        <a class="bar-back" href={`${BASE}/my`}><IconBack />{t("myTitle")}</a>
      </header>
      <section class="hero">
        <h1>{t("weeklyTitle")}</h1>
        <p>{t("weeklyLead")}</p>
      </section>
      <Roundup key={lang} />
    </div>
  );
}

function Roundup() {
  const { page, trouble: readTrouble, load, loading, error } = useMerchant("/my", getMy);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<Awaited<ReturnType<typeof roundup>>>(null);
  useEffect(() => {
    // Only a fresh owner check starts building the pictures.
    if (loading || error || !page?.me.owner) return;
    let gone = false;
    async function build() {
      const made = await roundup(await getHome("weekly=1"), setMessage, () => gone);
      if (gone) return;
      if (!made) return setMessage(t("weeklyNone"));
      setResult(made);
    }
    void build().catch((e) => { if (!gone) setTrouble(troubleOf(e)); });
    return () => { gone = true; };
  }, [page, loading, error]);

  const why = trouble ?? readTrouble ?? (error ? troubleOf(error) : null);
  if (why) return <TroublePanel trouble={why} onRetry={() => { setTrouble(null); setMessage(null); load(); }} />;
  if (!loading && page && !page.me.owner) return <p role="status">{t("weeklyOnlyOwner")}</p>;
  if (!result) return message ? <p class="loading" role="status">{message}</p> : <Skeleton />;
  const { pictures, post } = result;
  const files = pictures.map((pic) => pic.file);
  const wechat = inWeChat();
  return (
    <>
      <section class="weekly-pics">
        <p class="hint">{pictures.length ? t("weeklyHold") : t("posterFailed")}</p>
        {!wechat && files.length > 0 && navigator.canShare?.({ files }) && (
          <button type="button" class="btn btn-primary" onClick={() => void navigator.share({ files }).catch(() => undefined)}>
            {t("weeklySaveAll")}
          </button>
        )}
        {pictures.map(({ name, url, file }) => (
          <div class="stack" key={file.name}>
            <img class="poster-img" src={url} alt={name} width={1080} height={1440} />
            {!wechat && <div class="row"><a class="btn btn-quiet" href={url} download={file.name}>{t("posterSave")}</a></div>}
          </div>
        ))}
      </section>
      <section class="panel stack"><XhsFields initial={post} /></section>
    </>
  );
}
