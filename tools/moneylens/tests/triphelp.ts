/** An invented year of somebody in Vancouver who goes away six times (ACC-13). Every shop is made up; the towns are real. */
import { groupOf } from "../src/app/ledger";
import { openLedger } from "../src/app/relationships";
import { addDays } from "../src/core/dates";
import { newId } from "../src/core/ids";
import type { Txn } from "../src/core/model";
import { MemoryCache } from "../src/vault/memory";
import type { Store } from "../src/vault/sync";
import { testVault } from "./vaulthelp";

type Put = (day: string, cents: number, description: string, more?: Partial<Txn>) => string;
export type Book = { store: Store; card: string; put: Put };
/** A book with one card in it, and nothing on it yet. */
export async function emptyBook(): Promise<Book> {
  const store = await openLedger(await testVault(), new MemoryCache()), card = newId();
  store.add("account", "profile", { id: card, kind: "credit", name: "Card", currency: "CAD" });
  return { store, card, put: (day, cents, description, more = {}) => { const id = newId(); if (!store.add("txn", groupOf(card), { id, account: card, posted: day, amount: -cents, description, ...more }).ok) throw new Error("refused"); return id; } };
}

/** What goes on at home from one day to another, but for the days away: meals, groceries, a ride; web shops, a phone, a gym. */
export function atHome({ put }: Book, from: string, to: string, away: readonly (readonly [string, string])[] = [], town = "VANCOUVER BC"): void {
  const shops = ["VELVETSPOON MEAL", "DUSKFOG COFFEE", "SPROUTLAMP MARKET", "BAMBOOLIGHT NOODLES"], web = ["QUILLCRATE.CA TORONTO ON", "PAPERKITE BOOKS TORONTO ON", "WWW.EMBERWICK.COM SEATTLE WA", "STONESTEP ONLINE MISSISSAUGA ON"];
  for (let day = from, n = 0; day <= to; day = addDays(day, 1), n++) {
    const date = day.slice(8);
    if (date === "09") put(day, 1299, "RUFFLECLOUD 866-555-0142 ON", { category: "subscriptions" });
    if (date === "11") put(day, 6500, "GLOWTHREAD PHONE EDMONTON AB", { category: "utilities" });
    if (date === "15") put(day, 5500, `FERNSTEP GYM ${town}`, { category: "entertainment" });
    if (away.some(([a, b]) => day >= a && day <= b)) continue;
    if (n % 2 === 0) put(day, 1200 + (n * 37) % 900, `${shops[n % 4]} ${town}`, { category: n % 4 === 2 ? "groceries" : "dining" });
    if (n % 9 === 4) put(day, 2900 + n, web[(n / 9 | 0) % 4]!, { category: "shopping" });
  }
}

export const AWAY = [["2026-02-14", "2026-02-15"], ["2026-04-03", "2026-04-07"], ["2026-07-03", "2026-07-06"], ["2026-08-15", "2026-08-15"], ["2026-09-05", "2026-09-12"], ["2026-11-10", "2026-11-12"]] as const;
/** The year, whole. */
export async function aYear(): Promise<Book> {
  const book = await emptyBook(), { put } = book, eat = { category: "dining" }, room = { category: "travel" }, fuel = { category: "transport" }, yen = { foreign: { currency: "JPY", amount: -1000 } as never };
  atHome(book, "2026-01-02", "2026-12-30", AWAY);
  // a night in the mountains
  put("2026-02-14", 3800, "PINEHEARTH KITCHEN WHISTLER BC", eat); put("2026-02-14", 18900, "SNOWPIPE HOTEL WHISTLER BC", room); put("2026-02-15", 2200, "FROSTBUN BAKERY WHISTLER BC", eat);
  // to the Okanagan at Easter, by way of Hope and Merritt
  put("2026-04-03", 4400, "MOSSGATE DINER KELOWNA BC", eat); put("2026-04-03", 6100, "LANTERN GAS #114 HOPE BC", fuel); put("2026-04-04", 21000, "REEDWATER INN KELOWNA BC", room); put("2026-04-05", 4000, "GOLDBARREL TAPROOM PENTICTON BC", eat); put("2026-04-06", 3300, "DUSKFOG COFFEE KELOWNA BC", eat);
  put("2026-04-07", 5800, "LANTERN GAS #220 MERRITT BC", fuel);
  // to the sea in July: the room was paid for in June, the ferry at home on the way
  put("2026-06-10", 42000, "WAVELOFT RESORT TOFINO BC", room); put("2026-07-03", 2870, "TIDEGATE FERRIES WEST VANCOUVER BC", fuel); put("2026-07-03", 6400, "LANTERN GAS #031 PORT ALBERNI BC", fuel); put("2026-07-04", 5100, "TIDEBELL FISH HOUSE TOFINO BC", eat);
  put("2026-07-04", 1800, "SQ *FOGSPOON COFFEE Tofino BC", eat); put("2026-07-05", 9200, "KELPHOUSE RESTAURANT TOFINO BC", eat); put("2026-07-06", 3400, "SALTLARK BAKERY UCLUELET BC", eat); put("2026-07-05", 3480, "GLOWCAB RIDE", fuel);
  // over the border and back in a day
  put("2026-08-15", 2400, "GULLPIER CHOWDER SEATTLE WA", eat); put("2026-08-15", 1500, "DUSKFOG COFFEE SEATTLE WA", eat); put("2026-08-15", 14000, "TASSELPOUCH OUTLET TULALIP WA", { category: "shopping" });
  // and to Japan, its flight paid for in May
  put("2026-05-02", 134000, "KITEWING AIRLINES WINNIPEG MB", room);
  for (const [day, town] of [["05", "TOKYO"], ["06", "TOKYO"], ["07", "TOKYO"], ["09", "KYOTO"], ["10", "KYOTO"], ["12", "OSAKA"]]) { put(`2026-09-${day}`, 1800, `KOMOREBI NOODLES ${town} JPN`, { ...eat, ...yen }); put(`2026-09-${day}`, 900, `HOSHI RAIL ${town} JPN`, { ...fuel, ...yen }); }
  // three days in Toronto
  put("2026-11-10", 4100, "MAPLESHADE THAI TORONTO ON", eat); put("2026-11-11", 2600, "GRANARY HALL TORONTO ON", { category: "groceries" }); put("2026-11-12", 900, "DUSKFOG COFFEE YYZ MISSISSAUGA ON", eat); put("2026-11-10", 3300, "GLOWCAB RIDE", fuel);
  return book;
}

/** Alipay, in the same book. */
export function withAlipay({ store }: Book): Put {
  const app = newId();
  store.add("account", "profile", { id: app, kind: "chequing", name: "支付宝", currency: "CNY", wallet: "alipay" });
  return (day, cents, description, more = {}) => { const id = newId(); if (!store.add("txn", groupOf(app), { id, account: app, posted: day, amount: -cents, description, ...more }).ok) throw new Error("refused"); return id; };
}
/** Days in China: breakfast and a metro, and every third day a market. */
export function inChinaFor(pay: Put, from: string, to: string, metro: (day: string) => string): void {
  for (let day = from, n = 0; day <= to; day = addDays(day, 1), n++) {
    pay(day, 1500 + n * 10, ["晨露早点铺", "云朵面馆", "竹影小厨"][n % 3]!, { category: "dining" });
    if (n % 2) pay(day, 400, metro(day), { category: "transport" });
    if (n % 3 === 2) pay(day, 6200, "青禾生鲜", { category: "groceries" });
  }
}
