// What a year's tax list calls each kind, the colour it has, and its sum: for the list itself (TaxTime.tsx) and for Ask.
import type { TaxGroup, TaxKind } from "../../../src/app/taxtime";
import type { Key } from "../i18n";
import { amountText } from "./common";

/** What each kind is called, and the category whose colour it has. */
export const TAX_NAME: Readonly<Record<TaxKind, Key>> = {
  rent: "taxRent", medical: "taxMedical", childcare: "taxChildcare", tuition: "taxTuition", donations: "taxDonations", rrsp: "taxRrsp", fhsa: "taxFhsa", moving: "taxMoving", dues: "taxDues", interest: "taxInterest", paid: "taxPaid",
};
export const TAX_COLOUR: Readonly<Record<TaxKind, string>> = {
  rent: "housing", medical: "health", childcare: "family", tuition: "education", donations: "gifts", rrsp: "investing", fhsa: "investing", moving: "transport", dues: "fees", interest: "interest", paid: "taxes",
};
export const taxSum = (group: TaxGroup): string => group.sums.filter((s) => s.amount !== 0).map((s) => amountText(s.amount, s.currency)).join(" + ") || "–";
