/**
 * Where the person has been, and what it took (ACC-13): found in the lines they have, with nothing to set up. A card's slip
 * says where the shop is (whereabouts.ts). Where most of the days are spent is home; a few days of restaurants, shops
 * and fuel somewhere else are a trip. What is bought on a website is no sign of being anywhere, though its line has a town
 * too, and neither is a flight or a room paid for months before: those are offered, for the trip that comes after them.
 * The person can say that one is no trip, and which lines are of it and which are not.
 */
import { merchantOf } from "../core/classify";
import { addDays, daysBetween, isDay, type Day } from "../core/dates";
import { newId } from "../core/ids";
import { summarize, type Entry } from "../core/analytics";
import { fold } from "../core/text";
import type { Store } from "../vault/sync";
import { BOOK, imports } from "./ledger";
import { sharesOf } from "./month";
import type { Share } from "./overview";
import { onceFor } from "./once";
import { rawOf, tellingOf } from "./onemoney";
import { queryIndex } from "./query";
import { LAND, PROVINCES, type Area } from "./towns";
import { counted, type Shown } from "./transactions";
import { inChina, whereOf, type Where } from "./whereabouts";

/** `spent` and what it was spent on, in one currency, the largest first; `days`: what each day of the trip took. */
export type Spent = { spent: number; shares: Share[] };
export type TripSum = Spent & { currency: string; days: Spent[] };
export type Trip = {
  /** One of its lines, the first that shows it: what it is known by. */
  id: string;
  from: Day; to: Day; days: number;
  /** Where: the one with the most days first. Of one country, its towns. */
  places: Area[];
  /** And on each of its days; where they set out from. */
  stops: Area[][]; home?: Area;
  /** The countries, for one away from Canada and the United States, in the order of `places`. */
  lands?: { zh: string; en: string }[];
  /** Newest first, as elsewhere. */
  lines: Shown[];
  sums: TripSum[];
  /** Paid before it, and may be for it: flights, rooms. */
  offered: Shown[];
};

/** Bought on a website, or from a company that has its office in that town: no sign that anybody was there. */
const ONLINE = new RegExp(`(?:^| )(?:${[
  "WWW|HTTP|HTTPS|AMZN|AMAZON|APPLE|GOOGLE|MICROSOFT|NETFLIX|SPOTIFY|PAYPAL|STEAM|STEAMGAMES|OPENAI|ANTHROPIC|GITHUB|ADOBE|CANVA|DROPBOX|ZOOM|AUDIBLE|DISNEY ?PLUS|TICKETMASTER|TICKETWEB|EVENTBRITE|STUBHUB|SHOPIFY",
  "ETSY|EBAY|TEMU|SHEIN|ALIEXPRESS|WAYFAIR|SSENSE|UBER|UBEREATS|UBERTRIP|LYFT|DOORDASH|SKIPTHEDISHES|SKIP THE DISHES|FANTUAN|HUNGRYPANDA|INSTACART|AIRBNB|EXPEDIA|HOTELS COM|BOOKING|AGODA|TRIP COM|CTRIP|KLOOK|VRBO|PRICELINE|HOPPER",
  "AIR ?CANADA|WESTJET|FLAIR|PORTER AIR\\w*|AIR TRANSAT|SUNWING|DELTA AIR|UNITED AIR\\w*|ALASKA AIR\\w*|AMERICAN AIR\\w*|CATHAY|EVA AIR|CHINA \\w+ AIR\\w*|AIR CHINA|TELUS|ROGERS|FIDO|KOODO|FREEDOM MOBILE|VIRGIN PLUS|PRESTO|COMPASS",
  // (parked, charged or rented by an app, wherever it was; and offices that everybody in the province pays)
  "HONK|HONKMOBILE|PAYBYPHONE|PARKMOBILE|INDIGO PARK|PRECISE PARKLINK|FLO|CHARGEPOINT|TESLA|ZIPCAR|TURO|LIME|BC PARKS|DISCOVER CAMPING|ICBC|BC HYDRO|SERVICE BC|CANADA POST",
].join("|")})(?= |$)|(?:^| )(?:1 )?8(?:00|33|44|55|66|77|88) \d{3} ?\d{4}(?= |$)`);
const SITE = /\.(?:COM|CA|NET|ORG|IO|AI|APP|CO)(?![A-Z0-9])/i;
/** A room for the night. Its slip has the town it is in, and it is often paid for long before. */
const LODGING = /(?:^| )(?:HOTELS?|INNS?|RESORTS?|LODGE|HOSTEL|MOTEL|SUITES|B AND B|BNB|MARRIOTT|HILTON|HYATT|SHERATON|WESTIN|FAIRMONT|HOLIDAY INN|BEST WESTERN|RAMADA|COAST HOTELS?|SANDMAN|CAMPGROUND|CABINS?|RYOKAN|APA HOTEL|TOYOKO INN|PARKS CANADA)(?= |$)/;
const AIRLINE = /机票|航空|(?:^| )(?:CHINA (?:EASTERN|SOUTHERN)|(?:XIAMEN|SICHUAN|HAINAN|BEIJING CAPITAL) AIR|AIR CANADA|AIRCANADA|WESTJET|FLAIR|PORTER|AIR TRANSAT|SUNWING|AIRLINES?|AIRWAYS|AIR LINES|CATHAY|EVA AIR|AIR CHINA|KOREAN AIR|ANA|LUFTHANSA|KLM)(?= |$)/;
/** Where companies that sell on the web have their offices, which their lines name: a day there takes more to believe. */
const OFFICES = new Set(["Greater Toronto", "Montréal", "Winnipeg", "Calgary", "Edmonton", "Ottawa", "San Francisco", "Silicon Valley", "New York", "Los Angeles", "London", "Singapore", "Hong Kong", "Amsterdam", "Dublin", "Luxembourg"]);
/** What a till writes, and a website does not: a shop's number, the mark of a card reader. */
const TILL = /^\W*(?:SQ|TST)\b|#\s?\d{2,}/i;
const AIRPORT = /(?:^| )(?:AIRPORT|YVR|YYZ|YYC|YEG|YUL|YYJ|YLW|SEATAC)(?= |$)/;
/** On the way to somewhere, but not in the town on its slip: that is where its office is. */
const FERRY = /(?:^| )(?:BCF|BCFERRIES|FERRIES|FERRY)(?= |$)/;

/** What somebody is spending where they are. The rest (rent, bills, subscriptions) goes on at home. */
const THERE = new Set(["dining", "groceries", "transport", "entertainment", "health"]), BESIDES = new Set(["shopping", "gifts", "other", "travel", "family"]);
/** Home, and a place near enough to it that an afternoon there is no trip. */
const NEAR: Record<string, readonly string[]> = { "Metro Vancouver": ["Abbotsford"], Abbotsford: ["Metro Vancouver"], "Greater Toronto": ["Hamilton", "Barrie", "Waterloo"], Hamilton: ["Greater Toronto", "Niagara"], Victoria: ["Sooke"], Nanaimo: ["Parksville", "Duncan"] };

/** Parts of the world that one trip goes round in. What a web shop's line says of a far one is not mixed up with days by the sea nearer home. */
const ZONES = new Map([["BC AB YT WA OR ID MT AK WY"], ["SK MB ND SD MN"], ["ON QC NY NJ PA MI OH VT NH MA CT RI DC MD DE VA WV"], ["NB NS PE NL ME"], ["CA NV AZ UT NM CO"], ["TX LA OK AR MS AL"], ["IL WI IA MO IN KS NE KY"], ["FL GA SC NC TN"], ["HI"]].flatMap(([zone]) => zone!.split(" ").map((part) => [part, zone!] as const)));
const zoneOf = (a: Area): string => ZONES.get(a.in) ?? (a.in.length === 2 ? a.in : "abroad");

/** Days on either side by which home is told: so somebody who moved had another home before. */
const AROUND = 75;
/** In the lines on so many days, at least, is a place home. */
const SETTLED = 4;
/** Nothing seen of somebody for so many days: the trip was over (further away, a few more: a day of rest, or of cash). */
const QUIET = 3, QUIET_ABROAD = 6;
/** Gone to so many times within `OFTEN_DAYS`: where they work, or a friend lives, and no trip. */
const OFTEN = 6, OFTEN_DAYS = 120;
/** A flight or a room is paid for this long before, at most, and its last bill comes so long after; what is as likely for something nearer by, not so long. */
const AHEAD = 300, SOON = 60, AFTER = 7;

/** Paid with Alipay or WeChat Pay by somebody at a table or on a bus; and what is paid with them from anywhere at all, or ahead. */
const TABLE = new Set(["dining", "groceries", "transport"]);
const ANYWHERE = /外卖|饿了么|跑腿|淘宝|天猫|京东|拼多多|抖音|线上|网上|网络|在线|商城|充值|会员|话费|12306|铁路|火车票|高铁票|机票|航空|携程|飞猪|同程|去哪儿|ETC|高速|加油卡|亲情|亲属|代付/;
/** On so many days, at least, in a row that no meal at home breaks. */
const WALLET_DAYS = 4;
/** Two statements so many days apart leave nothing out; and where no statement says its days, a card is known to be here while its lines are not further apart than this. */
const JOINT = 5, LINES_APART = 35;

type Seen = { row: Shown; day: Day; where: Where; key: string; category: string | null; who: string; strong: boolean; lodging: boolean };

/** How much these lines say that somebody was there: a place to eat or to fill up, one, and half for another day there; another shop, or one that nothing has filed, half; and a little more where a till says so, or the money is another country's. */
function weight(run: readonly Seen[], months: ReadonlyMap<string, number>): number {
  const shops = new Map<string, number>(), days = new Map<string, Set<Day>>();
  for (const s of run) {
    // (one that was paid by itself in that far town in three months or more sells on the web)
    if ((months.get(`${s.key}|${s.who}`) ?? 0) > 2) continue;
    const sure = (s.strong || s.lodging ? 1 : 0.5) + (TILL.test(s.row.txn.description) || AIRPORT.test(fold(s.row.txn.description)) ? 0.5 : 0) + (s.row.txn.foreign && s.row.txn.foreign.currency !== "USD" ? 0.5 : 0);
    shops.set(s.who, Math.max(shops.get(s.who) ?? 0, sure));
    if (s.strong) days.set(s.who, (days.get(s.who) ?? new Set()).add(s.day));
  }
  // (a room by itself is paid for from home; and one company alone, in a town nearer than another country, may have its office there)
  if (run.every((s) => s.lodging) || (shops.size < 2 && run.every((s) => zoneOf(s.where.area) !== "abroad"))) return 0;
  return [...shops].reduce((n, [who, w]) => n + w + Math.min(1, ((days.get(who)?.size ?? 1) - 1) / 2), 0);
}
/** Without the towns that only a web shop's line or two speaks of, in a run of days that was spent in others. */
function without(run: readonly Seen[], months: ReadonlyMap<string, number>): Seen[] {
  const of = new Map<string, Seen[]>();
  for (const s of run) of.set(s.key, [...(of.get(s.key) ?? []), s]);
  const real = new Set([...of].filter(([key, some]) => !OFFICES.has(key) || weight(some, months) >= 1.5).map(([key]) => key));
  return real.size && real.size < of.size ? run.filter((s) => real.has(s.key)) : [...run];
}
const keyOf = (w: Where): string => w.area.id;
/**
 * Alipay and WeChat Pay say nothing of where somebody was, and half of Vancouver's noodle shops take them too. But who eats
 * and rides on them day after day, and eats nothing at home meanwhile (`free`) by the card whose statements are here to tell
 * of those days (`shown`), is in China. Not where a card says that it was Tokyo.
 */
function inAnApp(apps: readonly Seen[], cards: readonly Seen[], free: (day: Day) => boolean, shown: (from: Day, to: Day) => boolean): Seen[] {
  const out: Seen[] = [], far = cards.filter((s) => zoneOf(s.where.area) === "abroad" && s.where.area.in !== "CHN");
  const elsewhere = (day: Day): boolean => {
    const before = far.filter((s) => s.day <= day && daysBetween(s.day, day) <= QUIET_ABROAD).at(-1), after = far.find((s) => s.day >= day && daysBetween(day, s.day) <= QUIET_ABROAD);
    return !!before && !!after && (before.day === day || before.where.area.in === after.where.area.in);
  };
  let group: Seen[] = [];
  const end = (): void => {
    if (new Set(group.map((s) => s.day)).size >= WALLET_DAYS && shown(group[0]!.day, group.at(-1)!.day)) out.push(...group);
    group = [];
  };
  for (const s of apps) {
    if (!free(s.day) || elsewhere(s.day)) continue;
    const last = group.at(-1);
    if (last && (daysBetween(last.day, s.day) > QUIET_ABROAD || Array.from({ length: Math.max(0, daysBetween(last.day, s.day) - 1) }, (_, i) => addDays(last.day, i + 1)).some((day) => !free(day)))) end();
    group.push(s);
  }
  if (group.length) end();
  return out;
}
const inCanada = (a: Area): boolean => PROVINCES.has(a.in);

export const tripsOf = (store: Store): readonly Trip[] => onceFor(store, `trips ${tellingOf(store)}`, () => find(store));

function find(store: Store): Trip[] {
  const index = queryIndex(store), wheres = new Map<string, Where | undefined>(), seen: Seen[] = [], apps: Seen[] = [], all: { row: Shown; day: Day; where?: Where; online: boolean; text: string }[] = [];
  for (const row of index.rows) {
    const { txn, account, classified } = row;
    if (account.closed || txn.pair !== undefined) continue;
    const kind = classified.category === null ? undefined : index.kinds.get(classified.category);
    if (kind !== undefined && kind !== "expense") continue;
    const text = fold(txn.description), at = `${txn.description}|${txn.memo ?? ""}|${txn.foreign?.currency ?? ""}`;
    if (!wheres.has(at)) wheres.set(at, whereOf(txn));
    const where = wheres.get(at), day = txn.date ?? txn.posted, online = ONLINE.test(text) || SITE.test(txn.description);
    // (said to be of no trip: it is not counted, and says all the same that somebody was there)
    if (txn.trip !== "no") all.push({ row, day, ...(where ? { where } : {}), online, text });
    if (account.wallet === "alipay" || account.wallet === "wechat") {
      const words = `${txn.description} ${txn.memo ?? ""}`, { category } = classified;
      if (!where && txn.amount < 0 && category !== null && TABLE.has(category) && !ANYWHERE.test(words)) { const there = inChina(txn.description); apps.push({ row, day, where: there, key: keyOf(there), category, who: fold(merchantOf(txn, classified)), strong: true, lodging: false }); }
      continue;
    }
    if (!where || online || txn.amount >= 0 || FERRY.test(text)) continue;
    const category = classified.category, lodging = LODGING.test(text), there = category === null || THERE.has(category);
    if (!there && !BESIDES.has(category!)) continue;
    seen.push({ row, day, where, key: keyOf(where), category, who: fold(merchantOf(txn, classified)), strong: category !== null && THERE.has(category), lodging });
  }
  if (!seen.length) return [];
  const sooner = (a: Seen, b: Seen): number => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.row.txn.id < b.row.txn.id ? -1 : 1);
  seen.sort(sooner);

  // ---- home: where the most days were spent, in the weeks around each day. Only a place in Canada can be
  const on = new Map<string, Day[]>();
  for (const s of seen) if (inCanada(s.where.area) && !s.lodging) { const days = on.get(s.key) ?? []; if (days.at(-1) !== s.day) days.push(s.day); on.set(s.key, days); }
  const first = (days: readonly Day[], from: Day): number => { let lo = 0, hi = days.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (days[mid]! < from) lo = mid + 1; else hi = mid; } return lo; };
  const daysIn = (key: string, from: Day, to: Day): number => { const days = on.get(key) ?? []; return first(days, addDays(to, 1)) - first(days, from); };
  const homes = new Map<Day, string | undefined>();
  const homeOn = (day: Day): string | undefined => {
    if (!homes.has(day)) {
      let best: string | undefined, most = SETTLED - 1;
      for (const key of on.keys()) { const n = daysIn(key, addDays(day, -AROUND), addDays(day, AROUND)); if (n > most) { most = n; best = key; } }
      homes.set(day, best);
    }
    return homes.get(day);
  };

  /** Are the statements here, from one day to another, of the card that they eat with at home? */
  const shown = (from: Day, to: Day): boolean => {
    const home = homeOn(from), by = new Map<string, number>();
    for (const s of seen) if (s.key === home && s.strong && s.day >= addDays(from, -AROUND) && s.day <= addDays(to, AROUND)) by.set(s.row.account.id, (by.get(s.row.account.id) ?? 0) + 1);
    const card = [...by].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (card === undefined) return false;
    let upTo = addDays(from, -1);
    for (const r of imports(store).filter((r) => r.account === card && isDay(r.from) && isDay(r.to)).sort((a, b) => (a.from! < b.from! ? -1 : 1))) if (r.from! <= addDays(upTo, JOINT) && r.to! > upTo) upTo = r.to!;
    if (upTo >= to) return true;
    const days = [...new Set(index.rows.filter((r) => r.account.id === card).map((r) => r.txn.posted))].sort(), i = days.findIndex((day) => day >= from), last = days.findIndex((day) => day >= to);
    return i > 0 && last >= i && days.slice(i, last + 1).every((day, n) => daysBetween(days[i + n - 1]!, day) <= LINES_APART);
  };
  const there = apps.length < WALLET_DAYS ? [] : inAnApp(apps.sort(sooner), seen, (day) => { const home = homeOn(day); return home !== undefined && !on.get(home)!.includes(day); }, shown);
  if (there.length) { seen.push(...there); seen.sort(sooner); }

  // ---- away: days near each other, somewhere else, with nothing bought at home between them
  const abroad = (s: Seen): boolean => LAND.has(s.where.area.in) || s.where.area.in === "EUR";
  const away = seen.filter((s) => { const home = homeOn(s.day); return home === undefined ? !inCanada(s.where.area) : s.key !== home; }), runs: Seen[][] = [], open = new Map<string, Seen[]>();
  /** Were days spent at home between these two? */
  const back = (from: Day, to: Day): number => { const home = homeOn(to); return home !== undefined && daysBetween(from, to) > 1 ? daysIn(home, addDays(from, 1), addDays(to, -1)) : 0; };
  const quiet = (a: Seen, b: Seen): number => (abroad(a) && abroad(b) ? QUIET_ABROAD : QUIET);
  for (const s of away) {
    const zone = zoneOf(s.where.area), run = open.get(zone), last = run?.at(-1), between = last ? back(last.day, s.day) : 0;
    if (run && last && daysBetween(last.day, s.day) <= quiet(last, s) && (between === 0 || (s.key === last.key && between < 2))) run.push(s);
    else { const next = [s]; runs.push(next); open.set(zone, next); }
  }
  const months = new Map<string, number>(), met = new Set<string>();
  for (const run of runs) for (const s of run) {
    const key = `${s.key}|${s.who}`, in1 = `${key}|${s.day.slice(0, 7)}`;
    if (!met.has(in1) && !run.some((o) => o.key === s.key && o.who !== s.who)) { met.add(in1); months.set(key, (months.get(key) ?? 0) + 1); }
  }
  const sound = runs.map((run) => without(run, months)).filter((run) => {
    const first = run[0]!.day, last = run.at(-1)!.day, home = homeOn(first), near = home === undefined ? undefined : NEAR[home], days = daysBetween(first, last) + 1;
    if (weight(run, months) < (run.every((s) => OFFICES.has(s.key) || !s.where.named) ? 2.5 : 2)) return false;
    // (somebody who goes on buying their lunch at home is at home)
    if (home !== undefined && days > 2 && daysIn(home, addDays(first, 1), addDays(last, -1)) > (days - 2) / 2) return false;
    return !near || days > 1 || run.some((s) => !near.includes(s.key) || s.lodging);
  }).sort((a, b) => (a[0]!.day < b[0]!.day ? -1 : a[0]!.day > b[0]!.day ? 1 : 0));
  // (from one part of the world straight on to the next is one trip)
  const real: Seen[][] = [];
  for (const run of sound) {
    const before = real.at(-1), last = before?.reduce((a, b) => (b.day > a.day ? b : a));
    if (before && last && daysBetween(last.day, run[0]!.day) <= quiet(last, run[0]!) && back(last.day, run[0]!.day) === 0) { before.push(...run); before.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.row.txn.id < b.row.txn.id ? -1 : 1)); }
    else real.push([...run]);
  }
  const word = new Map(store.list("notice").flatMap(({ trip, not }) => (typeof trip === "string" && not === true ? [[trip, true] as const] : [])));
  const kept = real.filter((run) => !run.some((s) => word.has(s.row.txn.id))
    && real.filter((other) => other[0]!.key === run[0]!.key && Math.abs(daysBetween(other[0]!.day, run[0]!.day)) <= OFTEN_DAYS / 2).length < OFTEN);

  /** In another province or state than home, and not the one next door that people drive to. */
  const farFrom = (home: string | undefined, run: readonly Seen[]): boolean => {
    const own = seen.find((s) => s.key === home)?.where.area.in;
    return run.some((s) => s.where.area.in !== own && !(own === "BC" && s.where.area.in === "WA"));
  };
  const areas = new Map(seen.map((s) => [s.key, s.where.area]));
  // ---- what each took
  const regular = regularOf(all.map((a) => a.row)), trips = kept.map((run) => ({ run, ids: new Set(run.map((s) => s.row.txn.id)), from: run[0]!.day, to: run.at(-1)!.day, keys: new Set(run.map((s) => s.key)), far: farFrom(homeOn(run[0]!.day), run), abroad: run.some(abroad), lines: [] as Shown[], offered: [] as Shown[] }));
  const onDay = new Map(trips.flatMap((t) => Array.from({ length: daysBetween(t.from, t.to) + 1 }, (_, i) => [addDays(t.from, i), t] as const)));
  for (const { row, day, where, online, text } of all) {
    const { txn, classified } = row, { category } = classified;
    const said = txn.trip === undefined ? undefined : trips.find((t) => t.ids.has(txn.trip!));
    if (said) { said.lines.push(row); continue; }
    // (offered for one, and it was not for that one: for the next, if there is one)
    const past = txn.trip?.startsWith(NOT) ? trips.find((t) => t.ids.has(txn.trip!.slice(NOT.length)))?.to ?? "" : "";
    const here = onDay.get(day);
    if (here) {
      const home = homeOn(day), edge = day === here.from || day === here.to;
      const spending = (category === null || THERE.has(category) || BESIDES.has(category)) && !(row.account.wallet && row.account.wallet !== "cash" && !here.abroad);
      const at = where && !online ? keyOf(where) : undefined;
      // (what is paid at home on the way out or back is of the trip where it is the airport's or the ferry's)
      const ours = at === undefined ? spending && !regular.has(txn.id) && !(online && category !== "transport" && category !== "dining" && category !== "travel") : (spending && here.keys.has(at)) || FERRY.test(text) || (at === home && edge && AIRPORT.test(text));
      if (ours && (category !== null || at !== undefined || row.account.kind === "credit")) here.lines.push(row);
      continue;
    }
    const ferry = FERRY.test(text);
    if (category !== "travel" && !ferry && !(where && !online && LODGING.test(text))) continue;
    // (a room in the very place, or the last of its bills: of it beyond doubt; the rest is offered for the next trip there is)
    const after = trips.find((t) => day > t.to && daysBetween(t.to, day) <= AFTER), flight = AIRLINE.test(text);
    // (nobody flies to the next town if there is a far one to come, or needs a room for an afternoon)
    const coming = (within: number, fits: (t: (typeof trips)[number]) => boolean) => trips.find((t) => t.from > day && t.from > past && daysBetween(day, t.from) <= within && fits(t));
    const next = flight ? coming(AHEAD, (t) => t.far) ?? coming(SOON, (t) => t.to > t.from) : ferry ? coming(SOON, () => true) : coming(AHEAD, (t) => t.to > t.from);
    const of = where && !online && !ferry ? trips.find((t) => t.keys.has(keyOf(where)) && ((t.from > day && daysBetween(day, t.from) <= AHEAD) || (day > t.to && daysBetween(t.to, day) <= AFTER))) : undefined;
    if (of && !past) of.lines.push(row);
    else { const for1 = (past ? undefined : after) ?? next; if (for1) for1.offered.push(row); }
  }
  return trips.map(({ run, from, to, lines, offered }) => {
    // (its days are those of its lines, of what was said to be of it and what was not)
    const days = lines.map(dayOf).filter((d) => d >= from && d <= to).sort(), signs = run.filter((s) => s.row.txn.trip !== "no");
    return told(index.kinds, signs.length ? signs : run, days[0] ?? from, days.at(-1) ?? to, lines, offered, areas.get(homeOn(from) ?? ""), run[0]!.row.txn.id);
  }).filter((t) => t.sums.some((s) => s.spent > 0)).reverse();
}

/** What is charged month after month at one price, wherever somebody is: a gym, a phone. */
function regularOf(rows: readonly Shown[]): Set<string> {
  const by = new Map<string, { months: Set<string>; ids: string[] }>();
  for (const { txn, classified } of rows) if (txn.amount < 0) {
    const key = `${fold(merchantOf(txn, classified))}|${txn.amount}`, of = by.get(key) ?? { months: new Set(), ids: [] };
    of.months.add(txn.posted.slice(0, 7)); of.ids.push(txn.id); by.set(key, of);
  }
  return new Set([...by.values()].filter((of) => of.months.size > 2 && of.months.size >= of.ids.length - 1).flatMap((of) => of.ids));
}

function told(kinds: ReadonlyMap<string, "expense" | "income" | "transfer">, run: readonly Seen[], from: Day, to: Day, lines: readonly Shown[], offered: readonly Shown[], home: Area | undefined, id: string): Trip {
  const places = new Map<string, { area: Area; days: Set<Day>; n: number; spent: number }>();
  for (const s of run) {
    const p = places.get(s.key) ?? { area: s.where.area, days: new Set<Day>(), n: 0, spent: 0 };
    p.days.add(s.day); p.n++; p.spent -= counted(s.row).amount; places.set(s.key, p);
  }
  // (a country said only by its money, beside its towns, says nothing more; nor does Europe, beside any of its places)
  const ranked = [...places.values()].sort((a, b) => b.days.size - a.days.size || b.n - a.n || b.spent - a.spent).map((p) => p.area), towns = ranked.filter((a) => (a.id === "EUR" ? ranked.length === 1 : a.id !== LAND.get(a.in)?.en || !ranked.some((b) => b !== a && b.in === a.in)));
  const days = daysBetween(from, to) + 1, lands = LAND.has(towns[0]!.in) ? [...new Set(towns.map((a) => a.in))].flatMap((code) => { const l = LAND.get(code); return l ? [{ zh: l.zh, en: l.en }] : []; }) : [];
  const kindOf = (id: string) => kinds.get(id), entries = lines.map((row): Entry => { const c = counted(row), { txn, classified } = row; return { posted: dayOf(row), amount: c.amount, currency: c.currency, category: classified.category, ...(c.splits ? { splits: c.splits } : {}), ...(txn.pair !== undefined ? { pair: txn.pair } : {}) } as Entry; });
  const spentIn = (some: readonly Entry[], currency: string): Spent => { const t = summarize(some, kindOf)[currency]; return { spent: t?.spending ?? 0, shares: sharesOf(t, kindOf) }; };
  const sums = [...new Set(entries.map((e) => e.currency))].map((currency): TripSum => ({
    currency, ...spentIn(entries, currency), days: Array.from({ length: days }, (_, i) => spentIn(entries.filter((e) => e.posted === addDays(from, i)), currency)),
  })).filter((s) => s.spent !== 0).sort((a, b) => b.spent - a.spent);
  const shown = new Set(towns.map((a) => a.id));
  const stops = Array.from({ length: days }, (_, i) => [...new Set(run.filter((s) => s.day === addDays(from, i) && shown.has(s.key)).map((s) => s.key))].map((key) => places.get(key)!.area));
  const order = (a: Shown, b: Shown): number => (a.txn.posted > b.txn.posted ? -1 : a.txn.posted < b.txn.posted ? 1 : a.txn.id < b.txn.id ? -1 : 1);
  return { id, from, to, days, places: towns, stops, ...(home ? { home } : {}), ...(lands.length ? { lands } : {}), lines: [...lines].sort(order), sums, offered: [...offered].sort(order) };
}

/** The day a line is of: the one it was bought on, where its statement says it. */
export const dayOf = ({ txn }: Shown): Day => txn.date ?? txn.posted;
/** What a line says that was offered for a trip and was not for that one; "no" alone: of no trip at all. */
const NOT = "not ";
/** The person's word on a line: of this trip; or, of one that was only offered, not of this one; or, of one that was counted, of none. */
export function countFor(store: Store, trip: Trip, row: Shown, yes: boolean): boolean {
  return rawOf(store).change(row.txn.id, { trip: yes ? trip.id : trip.offered.some((o) => o.txn.id === row.txn.id) ? NOT + trip.id : "no" }).ok;
}
/** Takes that back: what the line said before. */
export const countAgain = (store: Store, row: Shown): boolean => rawOf(store).change(row.txn.id, { trip: row.txn.trip }).ok;
/** "This is no trip." Gives the id of the note, to take it back by. */
export function noTrip(store: Store, trip: Trip): string | null {
  const id = newId();
  return rawOf(store).add("notice", BOOK, { id, trip: trip.id, not: true }).ok ? id : null;
}
export const tripAfterAll = (store: Store, id: string): boolean => rawOf(store).remove(id).ok;
