import { useEffect, useState } from "preact/hooks";
import type { AiXhs, MyOfferPage, ShopPage } from "../../api";
import { XHS_GOODS, type XhsInput, XHS_TITLE_MAX, xhsPost, xhsText, type XhsWords } from "../../engine/xhs";
import { useMerchant } from "./My";
import { ApiFail, getMy, getShop, writeXhs } from "../api";
import { BASE } from "../../base";
import { t, whenText } from "../i18n";
import { CopyButton, kindWord, Sheet, useLang } from "./common";
import { IconLink, IconNote } from "./icons-my";
import type { FlyerParts } from "./flyer";
import { dated, shopLine } from "./flyers";
import { flyerOf, PosterPicture } from "./PosterView";
import { shopLink, shopParts } from "./ShopPoster";

/** A shop's page as words to type (a post's picture and text carry no link and no code): Steve, 2026-12-13. */
export const addressOf = (slug: string): string => `changle.ca/tuan/s/${slug}`;

/** "截单 11月21日 周五 20:00", or when one that's to open does */
export const closesWords = ({ closesAt, opensAt }: { closesAt: number; opensAt?: number | null }, now: number): string =>
  opensAt != null && now < opensAt ? t("posterOpens", { when: whenText(opensAt) }) : t("posterCloses", { when: whenText(closesAt) });

/** A picture as 小红书 takes one: no code and no link on it, but the shop's address as words to type; and no word it takes amiss. */
export const xhsFlyer = (parts: FlyerParts, slug: string): FlyerParts => ({
  ...parts,
  code: null,
  find: `${t("posterOpen")} · ${t("picDay", { day: dated(Date.now()) })}`,
  address: addressOf(slug),
  name: xhsText(parts.name),
  detail: parts.detail.split("\n").map(xhsText).join("\n"),
  shop: xhsText(parts.shop),
  facts: parts.areas ? [t("picPlaces", { places: parts.areas })] : [],
  items: parts.items.map((item) => ({ ...item, name: xhsText(item.name) })),
  more: (n) => t("xhsMore", { n }),
  brand: t("posterBrand"),
});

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
      play: t("xhsTagsPlay").split(" "),
      salon: t("xhsTagsSalon").split(" "),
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

type Group = { page: MyOfferPage; parts: FlyerParts };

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

function Post({ page, parts }: { page: MyOfferPage | ShopPage; parts: FlyerParts }) {
  const { shop } = page;
  const { page: home } = useMerchant("/my", getMy);
  const ai = home?.ai && home.shops.some(s => s.slug === shop.slug && s.rights.includes("page"));
  const [{ input, draft }] = useState(() => {
    const places = "store" in page ? page.store : page;
    const rules = places?.rules ?? [];
    const facts: XhsInput = {
      shop: shop.name,
      address: addressOf(shop.slug),
      kind: shop.kind,
      title: "offer" in page ? page.offer.title : null,
      line: shop.tagline || firstSentence(shopLine(shop)),
      goods: parts.items,
      when: "offer" in page ? closesWords(page.offer, page.now) : page.store ? t("xhsAnyDay") : null,
      pickup: places?.points.map((point) => point.name + " " + point.address) ?? [],
      delivery: rules.filter((rule) => rule.kind === "area").map((rule) => rule.label),
      posts: rules.some((rule) => rule.kind === "post"),
    };
    const limit = (text: string) => [...text].slice(0, 200).join("");
    const input = {
      ...facts,
      line: limit(facts.line),
      goods: facts.goods.slice(0, XHS_GOODS).map(({ name, price }) => ({ name: limit(name), price })),
      pickup: facts.pickup.slice(0, 6).map(limit),
      delivery: facts.delivery.slice(0, 6).map(limit),
    };
    return { input, draft: xhsPost(facts, xhsWords()) };
  });
  const link = new URL("offer" in page ? `${location.origin}${BASE}/t/${page.offer.id}` : shopLink(shop.slug));
  link.searchParams.set("from", "xhs");

  return (
    <div class="stack">
      <PosterPicture name={parts.name} draw={() => flyerOf(xhsFlyer(parts, shop.slug))} />
      <XhsFields initial={draft} write={ai ? () => writeXhs(shop.slug, input, draft) : undefined} />
      <CopyButton label={t("copyLink")} text={link.href} icon={<IconLink />} />
    </div>
  );
}

const graphemes = typeof Intl.Segmenter === "function" ? new Intl.Segmenter() : null;
function titleCharacters(text: string) {
  const chars: string[] = [];
  for (const part of graphemes?.segment(text) ?? text) {
    chars.push(typeof part === "string" ? part : part.segment);
    if (chars.length === XHS_TITLE_MAX) break;
  }
  return chars;
}

export function XhsFields({ initial, write }: { initial: AiXhs; write?: () => Promise<AiXhs> }) {
  // Weekly pickup cities can arrive later. The first edit freezes the draft.
  const [edited, setPost] = useState<AiXhs | null>(null);
  const post = edited ?? initial;
  const [writing, setWriting] = useState(false);
  const [generated, setGenerated] = useState(false);
  const [problem, setProblem] = useState<"editAiBusy" | "editAiFailed" | null>(null);

  async function generate() {
    if (!write || writing) return;
    setWriting(true);
    setProblem(null);
    try {
      setPost(await write());
      setGenerated(true);
    } catch (e) {
      setProblem(e instanceof ApiFail && e.code === "busy" ? "editAiBusy" : "editAiFailed");
    } finally {
      setWriting(false);
    }
  }

  function restore() {
    setPost(initial);
    setGenerated(false);
    setProblem(null);
  }

  return (
    <>
      {write && <button type="button" class="btn btn-quiet btn-block" disabled={writing} aria-busy={writing} onClick={generate}>
        {t(generated ? "xhsAgain" : "xhsAi")}
      </button>}
      {generated && <div><button type="button" class="btn btn-quiet btn-sm" disabled={writing} onClick={restore}>{t("xhsTemplate")}</button></div>}
      {problem && <p class="problem" role="alert">{t(problem)}</p>}
      <label class="field">
        <span class="field-label xhs-label">{t("xhsTitleLabel")}<span aria-hidden="true">{titleCharacters(post.title).length}/{XHS_TITLE_MAX}</span></span>
        <span class={writing ? "ghost" : undefined}>
          {/* Native maxlength counts UTF-16 units. Limit the same characters the counter shows. */}
          <input disabled={writing} type="text" value={post.title} onInput={(e) => {
            const field = e.currentTarget;
            const title = titleCharacters(field.value).join("");
            if (field.value !== title) field.value = title;
            setPost({ ...post, title });
          }} />
        </span>
      </label>
      <CopyButton label={t("xhsCopyTitle")} text={post.title} />
      <label class="field">
        <span class="field-label">{t("xhsBodyLabel")}</span>
        <span class={writing ? "ghost" : undefined}>
          <textarea disabled={writing} class="xhs-body" rows={10} value={post.body} onInput={(e) => setPost({ ...post, body: e.currentTarget.value })} />
        </span>
      </label>
      <CopyButton label={t("xhsCopyBody")} text={post.body} />
      <p class="hint">{t("xhsHint")}{generated && <><br />{t("xhsCheck")}</>}</p>
    </>
  );
}
