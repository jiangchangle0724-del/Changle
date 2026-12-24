/**
 * What kind of merchant the bank itself says a line's is, and the category that is.
 *
 * Some cards print it beside every purchase: a spending category of their own ("Restaurants"), or the trade the card
 * networks give each merchant ("Grocery Stores, Supermarkets", "Automated Fuel Dispensers": the same words at every
 * bank). A corner shop no dictionary knows is a grocer there. Words that cover two of our categories ("Retail and
 * Grocery", "Health and Education") file nothing; they are a guess for the person to take (`maybeTrade`).
 */
import { fold } from "./text";

/** Whole words of a trade, without accents. The first that fits: a hotel's "Lodging" before "Restaurants", a utility's "Gas" before a pump's. */
const TRADES = ([
  ["travel", "AIR ?LINES?|AIR CARRIERS?|AIRFARE|HOTELS?|MOTELS?|LODGING|RESORTS?|TRAVEL|CRUISES?|STEAMSHIP|(?:CAR|TRUCK|AUTO|AUTOMOBILE|VEHICLE|MOTOR HOME) RENTALS?|RENTAL CARS?|PASSENGER RAILWAYS?|VOYAGES?|HEBERGEMENT"],
  ["subscriptions", "SUBSCRIPTIONS?|STREAMING|DIGITAL GOODS|ABONNEMENTS?"],
  ["dining", "RESTAURANTS?|EATING PLACES?|FAST FOODS?|DINING|DRINKING PLACES?|CATERERS?|BARS?|COFFEE SHOPS?|CAFES?|RESTAURATION"],
  ["groceries", "GROCER(?:Y|IES|S)|SUPERMARKETS?|BAKER(?:Y|IES)|CONVENIENCE STORES?|FOOD STORES?|CONFECTIONERY|MEAT|DAIRY|WAREHOUSE CLUBS?|WHOLESALE CLUBS?|EPICERIES?|SUPERMARCHES?"],
  ["utilities", "TELECOMMUNICATIONS?|TELECOM|UTILIT(?:Y|IES)|ELECTRIC|INTERNET|CABLE|SATELLITE|WIRELESS|PHONE"],
  ["transport", "SERVICE STATIONS?|FUEL|GAS|GASOLINE|PETROL|PARKING|TAXI ?CABS?|TAXIS?|LIMOUSINES?|TRANSIT|COMMUTER|TRANSPORT|TRANSPORTATION|TOLLS?|BUS LINES?|CAR WASH(?:ES)?|AUTOMOTIVE|AUTO (?:BODY|SERVICE|REPAIR|PARTS)|TIRE|TOWING|STATIONS? SERVICE|ESSENCE|STATIONNEMENT"],
  ["health", "PHARMAC(?:Y|IES|IE)|DRUG ?STORES?|DRUGS|DOCTORS?|PHYSICIANS?|DENTISTS?|ORTHODONTISTS?|OPTICIANS?|OPTOMETRISTS?|OPTICAL|CHIROPRACTORS?|HOSPITALS?|MEDICAL|DENTAL|HEALTH CARE|NURSING|SANTE"],
  ["insurance", "INSURANCE|ASSURANCES?"],
  ["education", "SCHOOLS?(?! SUPPLY)|COLLEGES?|UNIVERSIT(?:Y|IES)|EDUCATION|EDUCATIONAL|TUITION"],
  ["family", "CHILD CARE|DAY ?CARE|BABYSITTING"],
  ["gifts", "CHARITABLE|CHARIT(?:Y|IES)|RELIGIOUS|DONATIONS?|FLORISTS?"],
  ["entertainment", "ENTERTAINMENT|MOTION PICTURES?|THEATERS?|THEATRES?|THEATRICAL|CINEMAS?|VIDEO GAMES?|AMUSEMENT|BOWLING|GOLF|RECREATION|MEMBERSHIP CLUBS?|TOURIST ATTRACTIONS?|AQUARIUMS?|MUSIC|FITNESS|DIVERTISSEMENTS?|LOISIRS"],
  ["taxes", "TAX PAYMENTS?"],
  ["shopping", "SHOPPING|DEPARTMENT STORES?|VARIETY STORES?|DISCOUNT STORES?|CLOTHING|APPAREL|SHOES?|BOOK STORES?|ELECTRONICS?|HARDWARE|FURNITURE|FURNISHINGS?|HOME IMPROVEMENT|HOME SUPPLY|APPLIANCES?|SPORTING GOODS|TOYS?|HOBBY|GIFT|COSMETICS?|JEWELRY|STATIONERY|LUGGAGE|PET SHOPS?|MERCHANDISE|RETAIL STORES?|VETEMENTS|MAGASINAGE"],
] as const).map(([category, words]) => [category, new RegExp(`(?:^| )(?:${words})(?: |$)`)] as const);

/** What the banks put two of our categories under, and the one that is likelier. */
const EITHER: Record<string, string> = {
  "RETAIL AND GROCERY": "groceries", "HOTEL ENTERTAINMENT AND RECREATION": "entertainment", "HEALTH AND EDUCATION": "health", "HOME AND OFFICE IMPROVEMENT": "shopping", "PERSONAL AND HOUSEHOLD EXPENSES": "shopping",
  "RECURRING BILL PAYMENTS": "subscriptions", "TRAVEL AND ENTERTAINMENT": "travel", "FOOD DINING": "dining", "FOOD DRINK": "dining", "HEALTH FITNESS": "health", RETAIL: "shopping", HOUSEHOLD: "shopping",
};

const words = (trade: string): string => fold(trade.normalize("NFKD").replace(/\p{M}/gu, ""));

/** The likelier category of a trade that covers two; null for any other. */
export const maybeTrade = (trade: string): string | null => EITHER[words(trade)] ?? null;

/** The category a merchant's trade is, where it leaves no doubt. */
export const tradeOf = (trade: string): string | null => (maybeTrade(trade) ? null : (TRADES.find(([, pattern]) => pattern.test(words(trade)))?.[0] ?? null));
