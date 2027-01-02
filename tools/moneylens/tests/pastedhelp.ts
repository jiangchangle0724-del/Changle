/** Cents as a bank's page prints them: "$1,187.60", "-$12.40". */
export const formatMoney = (cents: number): string => `${cents < 0 ? "-" : ""}$${(Math.abs(cents) / 100).toLocaleString("en-CA", { minimumFractionDigits: 2 })}`;
