// The screens of an open vault that load when they are opened, the app's (App.tsx) and the demo's (Demo.tsx) alike. The
// build makes each of them a file of its own for the demo too, found by the import here (scripts/build-app.mjs).
import { screen } from "./screen";

// Transactions loads with its own script too (2026-12-20): search, swipes and running balances (C71)
// outgrew the first download. It is warmed first among the tabs, so the tab opens at once.
export const Ledger = screen(() => import("./Ledger"), "Ledger", (m) => m.Ledger, "ledgerTitle");
export const Import = screen(() => import("./Import"), "Import", (m) => m.Import, "importTitle");
export const Budgets = screen(() => import("./Budgets"), "Budgets", (m) => m.Budgets, "budgetsTitle");
export const More = screen(() => import("./More"), "More", (m) => m.More, "navMore");
export const Sort = screen(() => import("./Sort"), "Sort", (m) => m.Sort, "sortTitle");
export const Goals = screen(() => import("./Goals"), "Goals", (m) => m.Goals, "goalsTitle");
export const RulesNames = screen(() => import("./RulesNames"), "RulesNames", (m) => m.RulesNames, "rulesTitle");
export const Report = screen(() => import("./Report"), "Report", (m) => m.Report, "reportTitle");
export const Overview = screen(() => import("./Overview"), "Overview", (m) => m.Overview, "overviewTitle");
export const Review = screen(() => import("./Review"), "Review", (m) => m.Review, "reviewTitle");
export const Trips = screen(() => import("./Trips"), "Trips", (m) => m.Trips, "tripsTitle");
export const Privacy = screen(() => import("./Privacy"), "Privacy", (m) => m.Privacy, "privacyTitle");
export const Worth = screen(() => import("./WorthDetails"), "WorthDetails", (m) => m.Worth, null);
// (C77) the month's calendar opens inside the home, as the net worth details do
export const Coming = screen(() => import("./Coming"), "Coming", (m) => m.Coming, null);

/** Fetched once the home stands, so that they open at once. */
export const TABS = [Ledger, Import, Budgets, More, Worth];
/** Every one of them, those first. */
export const ALL = [...TABS, Overview, Coming, Sort, Review, Goals, Trips, Report, RulesNames, Privacy];
