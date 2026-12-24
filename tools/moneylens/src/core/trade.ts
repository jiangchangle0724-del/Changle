/**
 * What kind of merchant the bank itself says a line's is, and the category that is.
 *
 * Some cards print it beside every purchase: a spending category of their own ("Restaurants"), or the trade the card
 * networks give each merchant ("Grocery Stores, Supermarkets", "Automated Fuel Dispensers": the same words at every
 * bank). A corner shop no dictionary knows is a grocer there. Kinds that cover two of our categories ("Retail and
 * Grocery", "Pay Television and Streaming") or say little file nothing: at most they are a guess for the person to take
 * (`maybeTrade`, app/hints.ts). tests/trade.test.ts goes through the networks' whole public list.
 */
import { fold } from "./text";

/** A trade as its words are compared: capitals, no accents, no "and". */
export const tradeWords = (trade: string): string => fold(trade.normalize("NFKD").replace(/\p{M}/gu, "")).replace(/ (?:AND|ET)(?= )/g, "");

/** Words with a space or an end on either side of them. */
export const wordsIn = (words: string): RegExp => new RegExp(`(?:^| )(?:${words})(?: |$)`);

/** What has a word of a kind below and is not that kind, or not only that. */
const OPEN = wordsIn("FINANCIAL INSTITUTIONS?|NON MEDICAL|UTILITY TRAILERS?|RENTAL LEASING|PAY TELEVISION|MEMBERSHIP CLUBS?|DANCE HALLS?|(?:TRAVEL|HOTELS?) ENTERTAINMENT|RETAIL GROCERY|HEALTH EDUCATION|FOOD DINING|BILLS SUBSCRIPTIONS");

/** The first that fits: a hotel's "Lodging" before "Restaurants", a utility's "Gas" before a pump's. */
const SURE = ([
  ["travel", "AIR ?LINES?|AIR CARRIERS?|AIRFARE|FLIGHTS?|HOTELS?|MOTELS?|LODGING|RESORTS?|TRAVEL|VACATION|CRUISES?|STEAMSHIP|TOUR OPERATORS?|CAMPGROUNDS?|(?:CAR|TRUCK|AUTO|AUTOMOBILE|VEHICLE|MOTOR HOME) RENTALS?|RENTAL CARS?|PASSENGER RAILWAYS?|VOYAGES?"],
  ["subscriptions", "SUBSCRIPTIONS?|STREAMING|DIGITAL GOODS(?! GAMES)|ABONNEMENTS?"],
  ["dining", "RESTAURANTS?|EATING PLACES?|FAST FOODS?|DINING|DRINKING PLACES?|CATERERS?|BARS?|COFFEE SHOPS?|CAFES?|RESTAURATION"],
  ["groceries", "GROCER(?:Y|IES|S)|SUPERMARKETS?|BAKER(?:Y|IES)|CONVENIENCE STORES?|FOOD STORES?|CONFECTIONERY|MEAT|DAIRY|(?:WAREHOUSE|WHOLESALE) CLUBS?|^EPICERIES?|SUPERMARCHES?"],
  ["utilities", "TELECOMM?|TELECOMMUNICATIONS?|(?:TELE)?PHONE|UTILIT(?:Y|IES)|ELECTRIC(?! RAZOR| VEHICLE)|^INTERNET|CABLE|SATELLITE|WIRELESS|FUEL (?:DEALERS?|OIL)"],
  ["transport", "SERVICE STATIONS?|FUEL|GAS|GASOLINE|PETROL(?:EUM)?|PARKING|TAXI ?CABS?|TAXIS?|LIMOUSINES?|TRANSIT|COMMUTER|TRANSPORT(?:S|ATION)?|TOLLS?|BUS LINES?|CAR WASH(?:ES)?|CAR TRUCK DEALERS?|AUTOMOTIVE|AUTO (?:BODY|SERVICE|REPAIR|PARTS)|TIRE|TOWING|(?:MOTOR|ELECTRIC) VEHICLE|MOTORCYCLE|STATIONS? SERVICE|ESSENCE|STATIONNEMENT"],
  ["health", "PHARMAC(?:Y|IES|IE)|DRUG ?STORES?|DRUGS|DOCTORS?|PHYSICIANS?|DENTISTS?|ORTHODONTISTS?|OPTICIANS?|OPTOMETRISTS?|OPTICAL|CHIROPRACTORS?|OSTEOPATHS?|PODIATRISTS?|HOSPITALS?|AMBULANCE|MEDICAL|DENTAL|HEALTH CARE|NURSING|FITNESS|^SANTE$"],
  ["insurance", "INSURANCE|ASSURANCES?"],
  ["education", "SCHOOLS?(?! SUPPLY)|COLLEGES?|UNIVERSIT(?:Y|IES)|EDUCATION(?:AL)?|TUITION"],
  ["family", "CHILD CARE|DAY ?CARE|BABYSITTING"],
  ["gifts", "CHARITABLE|CHARIT(?:Y|IES)|RELIGIOUS ORGANIZATIONS?|DONATIONS?|FLORISTS?"],
  ["entertainment", "ENTERTAINMENT|DIGITAL GOODS GAMES|MOTION PICTURES?|THEAT(?:ER|RE)S?|THEATRICAL|CINEMAS?|VIDEO GAMES?|AMUSEMENT|BOWLING|BILLIARDS?|GOLF|RECREATION|TOURIST ATTRACTIONS?|AQUARIUMS?|ORCHESTRAS?|LOTTER(?:Y|IES)|CASINOS?|DIVERTISSEMENTS?|LOISIRS"],
  ["taxes", "TAX PAYMENTS?|^TAXES$"],
  ["fees", "^FEES?|^INTEREST CHARGES?"],
  ["housing", "MORTGAGE|^RENT$"],
  ["shopping", "SHOPPING|(?:DEPARTMENT|VARIETY|DISCOUNT|RETAIL|BOOK|MUSIC) STORES?|CLOTHING|APPAREL|WEAR|SHOES?|ELECTRONICS?|HARDWARE|FURNITURE|FURNISHINGS?|HOME (?:IMPROVEMENT|SUPPLY)|LUMBER|GARDEN|APPLIANCES?|SPORTING GOODS|BICYCLE|CAMERA|CRAFT|TOYS?|HOBBY|COSMETICS?|JEWELRY|STATIONERY|LUGGAGE|FABRIC|PET SHOPS?|RAZOR|DUTY FREE|MERCHANDISE|VETEMENTS|MAGASINAGE"],
] as const).map(([category, words]) => [category, wordsIn(words)] as const);

/** The category a merchant's trade is, where it leaves no doubt. */
export function tradeOf(trade: string): string | null {
  const said = tradeWords(trade);
  return OPEN.test(said) ? null : (SURE.find(([, pattern]) => pattern.test(said))?.[0] ?? null);
}
