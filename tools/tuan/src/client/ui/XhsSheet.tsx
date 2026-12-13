import { useEffect, useState } from "preact/hooks";
import type { MyOfferPage, ShopPage } from "../../api";
import { XHS_TITLE_MAX, xhsPost, xhsText, type XhsWords } from "../../engine/xhs";
import { getShop } from "../api";
import { t } from "../i18n";
import { CopyButton, kindWord, Sheet, useLang } from "./common";
import { IconLink, IconNote } from "./icons-my";
import type { PosterParts } from "./poster";
import { PosterPicture } from "./PosterView";
import { shopLine, shopParts } from "./ShopPoster";

/** A shop's page as words to type (a post's picture and text carry no link and no code): Steve, 2026-12-13. */
export const addressOf = (slug: string): string => `changle.ca/tuan/s/${slug}`;

export const xhsWords = (): XhsWords => ({
  buyTitle: (shop, title) => t("xhsBuyTitle", { shop, title }),
  shopTitle: (city, kind, shop) => city ? t("xhsShopTitle", { city, kind, shop }) : t("xhsShopTitleNoCity", { kind, shop }),
  kindWord,
  thisTime: (title) => t("xhsThisTime", { title }),
  goodsHead: t("xhsGoods"),
  more: (n) => t("xhsMore", { n }),
  how: (ways) => t("xhsHow", { ways }),
  pickup: (places) => places ? t("xhsPickup", { places }) : t("xhsPickupSome"),
  delivery: t("xhsDelivery"),
  post: t("xhsPost"),
  find: (_shop, address) => t("xhsFind", { address }),
  and: t("chainAnd"),
  ways: t("xhsWays"),
  city: {
    "north-vancouver": t("xhsCityNorthVancouver"),
    "west-vancouver": t("xhsCityWestVancouver"),
    "port-coquitlam": t("xhsCityPortCoquitlam"),
    "port-moody": t("xhsCityPortMoody"),
    "new-westminster": t("xhsCityNewWestminster"),
    richmond: t("xhsCityRichmond"),
    burnaby: t("xhsCityBurnaby"),
    coquitlam: t("xhsCityCoquitlam"),
    surrey: t("xhsCitySurrey"),
    delta: t("xhsCityDelta"),
    langley: t("xhsCityLangley"),
    "white-rock": t("xhsCityWhiteRock"),
    "maple-ridge": t("xhsCityMapleRidge"),
    vancouver: t("xhsCityVancouver"),
  },
  tags: {
    always: t("xhsTagsAlways").split(" "),
    groupBuy: t("xhsTagsGroupBuy").split(" "),
    kind: {
      kitchen: t("xhsTagsKitchen").split(" "),
      bakery: t("xhsTagsBakery").split(" "),
      handmade: t("xhsTagsHandmade").split(" "),
      care: t("xhsTagsCare").split(" "),
      farm: t("xhsTagsFarm").split(" "),
      leader: t("xhsTagsLeader").split(" "),
      other: t("xhsTagsOther").split(" "),
    },
  },
});

/** To the end of its first sentence, an English one too ("We bake. Pickup Fridays." → "We bake."). (No look-behind:
    an iPhone before iOS 16.4 can't read one.) */
const firstSentence = (text: string): string => /^.*?\.(?=\s)/.exec(text)?.[0] ?? text;

export function XhsButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" class="act" onClick={onClick}>
      <IconNote />
      <span>{t("xhsButton")}</span>
    </button>
  );
}

type Group = { page: MyOfferPage; parts: PosterParts };

export function XhsSheet({ slug, group, onClose }: { slug: string; group?: Group; onClose: () => void }) {
  useLang();
  const [page, setPage] = useState<ShopPage | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (group) return;
    let gone = false;
    void getShop(slug).then(
      (shop) => { if (!gone) setPage(shop); },
      () => { if (!gone) setFailed(true); },
    );
    return () => { gone = true; };
  }, [slug]);
  return (
    <Sheet title={t("xhsTitle")} onClose={onClose}>
      {group ? <Post {...group} /> : page ? <Post page={page} parts={shopParts(page)} /> :
        failed ? <p class="problem">{t("posterFailed")}</p> : <p class="loading">{t("posterBusy")}</p>}
    </Sheet>
  );
}

function Post({ page, parts }: { page: MyOfferPage | ShopPage; parts: PosterParts }) {
  const { shop } = page;
  const [post] = useState(() => {
    const places = "store" in page ? page.store : page;
    const rules = places?.rules ?? [];
    return xhsPost({
      shop: shop.name,
      address: addressOf(shop.slug),
      kind: shop.kind,
      title: "offer" in page ? page.offer.title : null,
      line: shop.tagline || firstSentence(shopLine(shop)),
      goods: parts.items,
      when: "offer" in page ? parts.closes : page.store ? t("xhsAnyDay") : null,
      pickup: places?.points.map((point) => point.name + " " + point.address) ?? [],
      delivery: rules.filter((rule) => rule.kind === "area").map((rule) => rule.label),
      posts: rules.some((rule) => rule.kind === "post"),
    }, xhsWords());
  });
  const link = new URL(parts.link);
  link.searchParams.set("from", "xhs");

  async function draw() {
    const { drawPoster } = await import("./poster");
    return drawPoster({
      ...parts,
      code: false,
      more: (n) => t("xhsMore", { n }),
      find: t("posterOpen"),
      address: addressOf(shop.slug),
      shop: xhsText(parts.shop),
      title: xhsText(parts.title),
      closes: xhsText(parts.closes),
      story: xhsText(parts.story ?? ""),
      items: parts.items.map((item) => ({ ...item, name: xhsText(item.name) })),
    });
  }

  return (
    <div class="stack">
      <PosterPicture name={parts.title} draw={draw} />
      <XhsFields initial={post} />
      <CopyButton label={t("copyLink")} text={link.href} icon={<IconLink />} />
    </div>
  );
}

export function XhsFields({ initial }: { initial: { title: string; body: string } }) {
  const [post, setPost] = useState(initial);
  return (
    <>
      <label class="field">
        <span class="field-label xhs-label">{t("xhsTitleLabel")}<span aria-hidden="true">{[...post.title].length}/{XHS_TITLE_MAX}</span></span>
        <input type="text" maxLength={XHS_TITLE_MAX} value={post.title} onInput={(e) => setPost({ ...post, title: e.currentTarget.value })} />
      </label>
      <CopyButton label={t("xhsCopyTitle")} text={post.title} />
      <label class="field">
        <span class="field-label">{t("xhsBodyLabel")}</span>
        <textarea class="xhs-body" rows={10} value={post.body} onInput={(e) => setPost({ ...post, body: e.currentTarget.value })} />
      </label>
      <CopyButton label={t("xhsCopyBody")} text={post.body} />
      <p class="hint">{t("xhsHint")}</p>
    </>
  );
}
