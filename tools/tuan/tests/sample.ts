// A group buy for the tests, with the rules of the plan's first sample (docs/tuan.md) as that shop
// really runs them: three pickup points; delivery to Vancouver and Burnaby from $98 of goods, on
// Fridays; to Richmond any day for $5, free from $68. The goods, prices and places are made up: a
// few counted things, and one sold by weight, by the half pound and no less than a pound.
import { lookOf } from "../src/engine/look";
import type { OfferBook } from "../src/engine/types";

/** A group buy as a merchant would send it (POST /tuan/api/my/shops/<slug>/offers). */
export const offerDoc = (closesAt: number) => ({
  title: "本周大米团 · 周五到货",
  note: "周三晚上截单，周五送货或自提。",
  closesAt,
  roster: "names",
  items: [
    { section: "米面", name: "五常大米 10kg", detail: "当季新米", price: 3800, unit: "bag", stock: 40_000 },
    { section: "米面", name: "东北珍珠米 15lb", price: 2250, unit: "bag" },
    { section: "米面", name: "黄小米 2lb", price: 880, unit: "pack", perBuyer: 2000 },
    { section: "蛋肉", name: "土鸡蛋 30 枚", price: 1350, unit: "box", stock: 10_000, allergens: "蛋" },
    { section: "蛋肉", name: "手切羊肉片", detail: "按磅称重", price: 1699, unit: "lb", least: 1000 },
  ],
  points: [
    { name: "温哥华西区", address: "下单后发具体门牌", hours: "周五 4–7pm" },
    { name: "大学区", address: "校区附近", hours: "周五 5–7pm" },
    { name: "本拿比", address: "铁道镇附近", hours: "周六 11am–1pm" },
  ],
  rules: [
    { label: "温哥华（Downtown 除外）", min: 9800, hours: "周五 6–9pm" },
    { label: "本拿比", min: 9800, hours: "周五 6–9pm" },
    { label: "列治文", fee: 500, freeFrom: 6800, hours: "每天 6–9pm" },
  ],
});

/** The same group buy as the server keeps it, for the tests of the rules alone. */
export function sampleBook(now: number): OfferBook {
  return {
    shop: { id: "sshop000001", slug: "rice-test", name: "大米团（测试）", kind: "leader", about: "", contact: "微信 rice-test", pay: "e-Transfer: pay@example.com", permit: "", status: "live", tagline: "", look: lookOf("{}") },
    offer: { id: "aaaa2222", shopId: "sshop000001", kind: "group", title: "本周大米团 · 周五到货", note: "", status: "open", closesAt: now + 86_400_000, roster: "names", arrived: null },
    items: [
      { id: "rice", section: "米面", name: "五常大米 10kg", variant: "", detail: "当季新米", photo: null, photos: [], price: 3800, compareAt: null, sale: null, multi: null, unit: "bag", step: 1000, least: 1000, stock: 40_000, perBuyer: null, case: null, sold: 0, allergens: "" },
      { id: "pearl", section: "米面", name: "东北珍珠米 15lb", variant: "", detail: "", photo: null, photos: [], price: 2250, compareAt: null, sale: null, multi: null, unit: "bag", step: 1000, least: 1000, stock: null, perBuyer: null, case: null, sold: 0, allergens: "" },
      { id: "millet", section: "米面", name: "黄小米 2lb", variant: "", detail: "", photo: null, photos: [], price: 880, compareAt: null, sale: null, multi: null, unit: "pack", step: 1000, least: 1000, stock: null, perBuyer: 2000, case: null, sold: 0, allergens: "" },
      { id: "eggs", section: "蛋肉", name: "土鸡蛋 30 枚", variant: "", detail: "", photo: null, photos: [], price: 1350, compareAt: null, sale: null, multi: null, unit: "box", step: 1000, least: 1000, stock: 10_000, perBuyer: null, case: null, sold: 0, allergens: "蛋" },
      { id: "lamb", section: "蛋肉", name: "手切羊肉片", variant: "", detail: "按磅称重", photo: null, photos: [], price: 1699, compareAt: null, sale: null, multi: null, unit: "lb", step: 500, least: 1000, stock: null, perBuyer: null, case: null, sold: 0, allergens: "" },
    ],
    points: [
      { id: "west", name: "温哥华西区", address: "", hours: "周五 4–7pm" },
      { id: "campus", name: "大学区", address: "", hours: "周五 5–7pm" },
      { id: "burnaby", name: "本拿比", address: "", hours: "周六 11am–1pm" },
    ],
    rules: [
      { id: "van", kind: "area", label: "温哥华（Downtown 除外）", min: 9800, fee: 0, freeFrom: null, hours: "周五 6–9pm" },
      { id: "bby", kind: "area", label: "本拿比", min: 9800, fee: 0, freeFrom: null, hours: "周五 6–9pm" },
      { id: "rmd", kind: "area", label: "列治文", min: 0, fee: 500, freeFrom: 6800, hours: "每天 6–9pm" },
    ],
    deals: [],
  };
}
