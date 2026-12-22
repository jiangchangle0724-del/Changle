import { useEffect, useRef, useState } from "preact/hooks";
import type { HomePage, OfferPage } from "../../api";
import { BASE } from "../../base";
import { fullName } from "../../engine/types";
import { WEEKLY_DAYS, weeklyPicks, weeklyPost, type WeeklyInput, type WeeklyWords } from "../../engine/weekly";
import { XHS_TITLE_MAX, xhsText } from "../../engine/xhs";
import { getHome, getMy, getOffer, getShop, photoUrl } from "../api";
import { dayText, inWeChat, t, whenText } from "../i18n";
import { IconBack, LangSwitch, Skeleton, useLang, useTitle } from "./common";
import { useMerchant, troubleOf, TroublePanel, type Trouble } from "./My";
import type { PosterParts } from "./poster";
import { posterHeading, posterItem, shopParts } from "./ShopPoster";
import { addressOf, XhsFields, xhsWords } from "./XhsSheet";
import { OwnerLocked } from "./Owner";

function words(): WeeklyWords {
  const { city, and, tags } = xhsWords();
  const short = [...t("weeklyPostShort")];
  return {
    title: (shops, buys) => t("weeklyPostTitle", { shops, buys }),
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

function roundup(home: HomePage) {
  const { buys, shops } = weeklyPicks(home, home.now);
  const picks = [...buys, ...shops];
  const unique = new Map(picks.map(pick => {
    const shop = "id" in pick ? pick.shop : pick;
    return [shop.slug, shop.kind];
  }));
  const input: WeeklyInput = {
    from: dayText(home.now),
    to: dayText(home.now + (WEEKLY_DAYS - 1) * 86_400_000),
    kinds: [...unique.values()],
    shops: shops.map(s => s.name),
    buys: buys.map(buy => ({
      shop: buy.shop.name, title: buy.title, places: buy.areas,
      when: buy.opensAt === null ? t("posterCloses", { when: whenText(buy.closesAt) }) : t("posterOpens", { when: whenText(buy.opensAt) }),
    })),
  };
  const count = t("weeklyCoverCount", { shops: unique.size, buys: buys.length });
  const photos = picks.map(pick => "id" in pick
    ? { shop: xhsText(pick.shop.name), photo: pick.photo }
    : { shop: xhsText(pick.name), photo: pick.cover ?? pick.shots[0] ?? null });
  return { input, picks, count, photos, now: home.now };
}

type Plan = ReturnType<typeof roundup>;
type Slot = Picture | "failed" | null;

// The shared poster drawing tolerates missing photos. A weekly slot needs to offer a retry
// instead. Keep the decoded sources available to the drawing, one slot at a time per worker.
async function sources(ids: (string | null | undefined)[]) {
  for (const id of new Set(ids)) {
    if (!id) continue;
    const img = new Image();
    img.src = photoUrl(id, false);
    await img.decode();
  }
}

async function prepare(plan: Plan, index: number, places: (list: string[]) => void) {
  const { input, picks, count, photos, now } = plan;
  if (!index) {
    const title = t("weeklyCoverTitle");
    await sources(photos.slice(0, 4).map(tile => tile.photo));
    return async () => {
      const { drawCover } = await import("./poster");
      return picture(await drawCover({
        title, dates: t("weeklyCoverDates", { from: input.from, to: input.to }), count, photos,
        brand: posterHeading(t("posterBrand"), now), find: t("weeklyOpen"), address: "changle.ca/tuan",
      }), title, 1);
    };
  }
  const pick = picks[index - 1];
  let parts: PosterParts;
  if ("id" in pick) {
    const page = await getOffer(pick.id);
    places([...page.points.map(p => p.name + " " + p.address), ...page.rules.filter(r => r.kind === "area").map(r => r.label)]);
    parts = buyParts(page, input.buys[index - 1].when);
  } else {
    parts = shopParts(await getShop(pick.slug));
  }
  const slug = "id" in pick ? pick.shop.slug : pick.slug;
  await sources([parts.cover, parts.logo, ...parts.items.slice(0, parts.tiles ? 6 : 4).map(item => item.photo)]);
  return async () => {
    const { drawPoster } = await import("./poster");
    const blob = await drawPoster({
      ...parts, code: false, find: t("posterOpen"), address: addressOf(slug),
      shop: xhsText(parts.shop), title: xhsText(parts.title), closes: xhsText(parts.closes),
      story: xhsText(parts.story ?? ""),
      items: parts.items.map(item => ({ ...item, name: xhsText(item.name) })),
      more: n => t("xhsMore", { n }),
    });
    return picture(blob, photos[index - 1].shop, index + 1);
  };
}

export function Weekly() {
  const lang = useLang();
  useTitle(t("weeklyTitle"));
  return (
    <div class="page page-grouped">
      <header class="bar">
        <a class="bar-back" href={`${BASE}/my`}><IconBack />{t("myTitle")}</a>
        <LangSwitch />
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
  const [plan, setPlan] = useState<Plan | null>(null);
  useEffect(() => {
    if (loading || error || !page?.me.owner) return;
    let gone = false;
    void getHome("weekly=1").then(home => {
      if (!gone) setPlan(roundup(home));
    }).catch(e => { if (!gone) setTrouble(troubleOf(e)); });
    return () => { gone = true; };
  }, [page, loading, error]);

  const why = trouble ?? readTrouble ?? (error ? troubleOf(error) : null);
  if (why) return <TroublePanel trouble={why} onRetry={() => { setTrouble(null); load(); }} />;
  if (!loading && page?.me.locked) return <OwnerLocked />;
  if (!loading && page && !page.me.owner) return <p role="status">{t("weeklyOnlyOwner")}</p>;
  if (!plan) return <Skeleton />;
  if (!plan.picks.length) return <p role="status">{t("weeklyNone")}</p>;
  return <Draft plan={plan} />;
}

function Draft({ plan }: { plan: Plan }) {
  const [post, setPost] = useState(() => weeklyPost(plan.input, words()));
  const [slots, setSlots] = useState<Slot[]>(() => Array(plan.picks.length + 1).fill(null));
  const retry = useRef<(index: number) => void>();
  useEffect(() => {
    let gone = false;
    const input = { ...plan.input, buys: [...plan.input.buys] };
    const queue = slots.map((_, index) => index);
    let active = 0;
    let drawing = Promise.resolve();
    function put(index: number, slot: Slot) {
      if (!gone) setSlots(all => all.map((old, i) => i === index ? slot : old));
    }
    async function make(index: number) {
      try {
        const draw = await prepare(plan, index, places => {
          if (gone) return;
          // Pickup cities aren't in the list. Enrich the template, never the owner's edits.
          input.buys[index - 1] = { ...input.buys[index - 1], places };
          setPost(weeklyPost(input, words()));
        });
        // Two reads can overlap. Only one full-size canvas is in use at a time.
        drawing = drawing.then(async () => {
          if (!gone) put(index, await draw());
        }).catch(() => put(index, "failed"));
        await drawing;
      } catch {
        put(index, "failed");
      } finally {
        active--;
        pump();
      }
    }
    function pump() {
      while (!gone && active < 2 && queue.length) {
        active++;
        void make(queue.shift()!);
      }
    }
    retry.current = index => {
      put(index, null);
      queue.push(index);
      pump();
    };
    pump();
    return () => { gone = true; };
  }, [plan]);

  const files = slots.flatMap(slot => slot && slot !== "failed" ? [slot.file] : []);
  const wechat = inWeChat();
  return (
    <>
      <section class="panel stack">
        <h2 class="panel-title">{plan.count}</h2>
        <XhsFields initial={post} />
      </section>
      <section class="weekly-pics">
        <strong role="status">{t("weeklyBusy", { n: files.length, of: slots.length })}</strong>
        <p class="hint">{t("weeklyHold")}</p>
        {slots.map((slot, i) => (
          <div class="stack" key={i}>
            <div class="weekly-slot">
              {slot === "failed" ? (
                <button type="button" class="btn btn-quiet" onClick={() => retry.current?.(i)}>{t("weeklyRetry", { n: i + 1 })}</button>
              ) : slot && <img class="poster-img" src={slot.url} alt={slot.name} width={1080} height={1440} />}
            </div>
            {!wechat && <div class="row">{slot && slot !== "failed" &&
              <a class="btn btn-quiet" href={slot.url} download={slot.file.name}>{t("posterSave")}</a>}</div>}
          </div>
        ))}
        {!wechat && files.length === slots.length && navigator.canShare?.({ files }) && (
          <button type="button" class="btn btn-primary" onClick={() => void navigator.share({ files }).catch(() => undefined)}>
            {t("weeklySaveAll")}
          </button>
        )}
      </section>
    </>
  );
}
