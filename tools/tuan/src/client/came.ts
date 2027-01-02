// Which of a buyer's pages have their scripts here (ui/lazy.tsx). Each page is a script of its own and says so as it
// runs, so one the server put in the page before the app's own (scripts/build.mjs, src/server/worker.ts) is drawn at
// once, with the first frame.
export interface PageScripts {
  home: typeof import("./ui/Home");
  shops: typeof import("./ui/Shops");
  shop: typeof import("./ui/Shop");
  offer: Pick<typeof import("./ui/Offer"), "OfferView">;
  checkout: Pick<typeof import("./ui/Checkout"), "Checkout" | "Extra" | "extrasOf">;
  good: typeof import("./ui/GoodPage");
  order: typeof import("./ui/Order");
  me: typeof import("./ui/Me");
  privacy: typeof import("./ui/Privacy");
  book: typeof import("./ui/Book");
  line: typeof import("./ui/Line");
  custom: typeof import("./ui/Custom");
  table: typeof import("./ui/TableTop");
  present: typeof import("./ui/Present");
  party: typeof import("./ui/Party");
  sell: typeof import("./ui/Sell");
  hall: typeof import("./ui/Hall");
}
export type PageScript = keyof PageScripts;
/** …of the pages inside the app: 开店 and the halls' page each stand alone (main.tsx). */
export type AppPage = Exclude<PageScript, "sell" | "hall">;

const here: Partial<PageScripts> = {};
/** A page's script has run. */
export function came<K extends PageScript>(name: K, page: PageScripts[K]): void {
  here[name] = page;
}
export const script = <K extends PageScript>(name: K): PageScripts[K] | null => (here[name] as PageScripts[K] | undefined) ?? null;
