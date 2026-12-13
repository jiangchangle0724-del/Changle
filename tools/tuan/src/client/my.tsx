// 跟一单 · Count Me In: the merchant's pages, in a script of their own that src/client/main.tsx
// loads only for these addresses, so a buyer's phone never downloads them:
//   /tuan/my                     a merchant's home: their shops and group buys (signed in)
//   /tuan/my/t/<group buy>       a group buy's orders and sheets, for its merchant
//   /tuan/my/t/<group buy>/edit  changing it
//   /tuan/my/new/<shop>          starting one in a shop (…?from=<group buy> starts from that one)
//   /tuan/my/s/<shop>            what a shop says about itself
//   /tuan/my/s/<shop>/customers  顾客名单: its customers, to find, sort, call, and send some a coupon
//   /tuan/my/s/<shop>/report     销售报表: what came in a day, a week or a month at a time, and what sold
//   /tuan/my/s/<shop>/pay        收款对账: the bank's notices pasted, matched to its orders, marked paid together
//   /tuan/my/apply               asking to open a shop, a step at a time
import { useLayoutEffect, useState } from "preact/hooks";
import { address, navigate, partsOf } from "./nav";
export { prepareMerchant } from "./api";
import { OFFER_RE, SLUG_RE } from "../engine/ids";
import "./i18n-my";
import { ApplyPage } from "./ui/Apply";
import { Editor } from "./ui/Editor";
import { NotFound } from "./ui/Home";
import { My } from "./ui/My";
import { MyOfferView } from "./ui/MyOffer";
import { Customers } from "./ui/Customers";
import { Growth } from "./ui/Growth";
import { Weekly } from "./ui/Weekly";
import { Report } from "./ui/Report";
import { Payments } from "./ui/Payments";
import { ShopEdit } from "./ui/ShopEdit";

/** `parts`: the address after /tuan, the first being "my". */
export function MyPage({ parts, query }: { parts: string[]; query: URLSearchParams }) {
  const [, b, c, d] = parts;
  if (parts.length === 3 && b === "owner" && c === "growth") return <Growth />;
  if (parts.length === 3 && b === "owner" && c === "weekly") return <Weekly />;
  if (parts.length === 1) return <My />;
  if (parts.length === 2 && b === "apply") return <ApplyPage />;
  if (parts.length === 3 && b === "t" && OFFER_RE.test(c)) return <MyOfferView offerId={c} />;
  if (parts.length === 4 && b === "t" && OFFER_RE.test(c) && d === "edit") return <Editor slug={null} from={null} offerId={c} />;
  if (parts.length === 3 && b === "s" && SLUG_RE.test(c)) return <ShopEdit slug={c} />;
  if (parts.length === 4 && b === "s" && SLUG_RE.test(c) && d === "customers") return <Customers slug={c} />;
  if (parts.length === 4 && b === "s" && SLUG_RE.test(c) && d === "report") return <Report slug={c} />;
  if (parts.length === 4 && b === "s" && SLUG_RE.test(c) && d === "pay") return <Payments slug={c} />;
  if (parts.length === 3 && b === "new" && SLUG_RE.test(c)) {
    const from = query.get("from") ?? "";
    return <Editor slug={c} from={OFFER_RE.test(from) ? from : null} offerId={null} />;
  }
  return <NotFound />;
}

export function MyApp() {
  const [path, show] = useState(address);
  useLayoutEffect(() => navigate(show), []);
  const url = new URL(path, location.origin);
  return <MyPage key={path} parts={partsOf(url.pathname)} query={url.searchParams} />;
}
